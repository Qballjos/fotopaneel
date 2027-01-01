// Draait het paneel met een verzonnen huis, zonder Homey: node --env-file=.env naspelen.js
import { nepLeveranciers } from './test/nepleveranciers.js'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { leesInstellingen, maakServer } from './server.js'
import { maakHomey } from './homey.js'
import { nepAntwoorden, nepApi } from './test/nephomey.js'

const a = nepAntwoorden()
for (const [i, naam] of ['Schemerlamp', 'Eettafel', 'Boekenkast', 'Aanrecht', 'Een lamp met een erg lange naam', 'Vensterbank'].entries()) {
  a.devices[`extra-${i}`] = { ...structuredClone(a.devices['lamp-salon']), id: `extra-${i}`, name: naam, zone: i % 2 ? 'kook' : 'salon' }
  a.devices[`extra-${i}`].capabilitiesObj.dim.value = [.25, .45, .8, .3, 1, .6][i]
}
// Vier lampen met kleur en wit, één met alleen wit.
for (const [id, waarden] of [['lamp-salon', { light_hue: .91, light_saturation: .8, light_temperature: .5, light_mode: 'color' }], ['extra-0', { light_hue: 0, light_saturation: 0, light_temperature: .7, light_mode: 'temperature' }], ['extra-2', { light_hue: .56, light_saturation: .85, light_temperature: .5, light_mode: 'color' }], ['extra-4', { light_hue: .2, light_saturation: .8, light_temperature: .5, light_mode: 'color' }], ['extra-3', { light_temperature: .2 }]]) {
  for (const [c, value] of Object.entries(waarden)) a.devices[id].capabilitiesObj[c] = { id: c, type: c === 'light_mode' ? 'enum' : 'number', value, getable: true, setable: true }
}
for (const naam of ['Film', 'Helder', 'Rustig']) a.moods[naam] = { id: naam, name: `Parterre · ${naam}`, zone: 'onder' }
a.devices.klimaat.capabilitiesObj.nest_thermostat_eco = { id: 'nest_thermostat_eco', type: 'boolean', value: true, getable: true, setable: true }
Object.assign(a.devices.speaker.capabilitiesObj.speaker_position, { lastUpdated: new Date().toISOString() })
a.devices.speaker.capabilitiesObj.speaker_duration.value = 900
// Verzonnen hoezen, zodat het afspeelscherm iets te tonen heeft.
const KLEUREN = [['#e4472b', '#2a1a5e', '#ffd166'], ['#0f7a6c', '#0b2239', '#f4f1de'], ['#4456e0', '#12123a', '#ff8fa3']]
for (const [i, naam] of ['Kookhoek', 'Slaapkamer', 'Een speaker met een erg lange naam', 'Badkamer', 'Zolder'].entries()) {
  const d = a.devices[`speaker-${i}`] = { ...structuredClone(a.devices.speaker), id: `speaker-${i}`, name: naam }
  const zet = (c, value) => { d.capabilitiesObj[c].value = value }
  zet('speaker_playing', false)
  if (i === 1) { zet('speaker_track', 'Een nummer met een titel die echt veel te lang is voor één regel'); zet('speaker_position', null) } else if (i) zet('speaker_track', null)
}
for (const [i, id] of ['speaker', 'speaker-0', 'speaker-1'].entries()) a.devices[id].images = [{ type: 'media', imageObj: { url: `/api/image/hoes-${i}` } }]
const hoes = ([x, y, z]) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600"><rect width="600" height="600" fill="${x}"/><circle cx="390" cy="230" r="150" fill="${z}"/><path d="M0 420Q150 300 300 420T600 420V600H0z" fill="${y}"/><path d="M0 500Q150 400 300 500T600 500V600H0z" fill="${x}" opacity=".55"/></svg>`
// Verzonnen iconen: zwart zoals in Homey, met een andere verhouding, en een die ontbreekt.
const ICONEN = { hang: ['0 0 24 24', 'M11 2h2v7c4 0 7 3 7 7H4c0-4 3-7 7-7zM9 18h6a3 3 0 0 1-6 0z'], staand: ['0 0 12 30', 'M3 2h6l3 10H7v14h3v2H2v-2h3V12H0z'], koelkast: ['0 0 24 24', 'M6 2h12v8H6zM6 12h12v10H6z'], scherm: ['0 0 40 20', 'M2 2h36v4H2zM4 8h32l4 10H0z'] }
for (const [id, i] of [['extra-0', 'hang'], ['extra-1', 'staand'], ['extra-2', 'weg'], ['extra-4', 'hang'], ['vriezer', 'koelkast'], ['zonnescherm', 'scherm'], ['speaker', 'koelkast']]) if (a.devices[id]) a.devices[id].iconObj = { url: `/api/icon/${i}` }
let leveranciers
const haal = async (url, opties) => {
  const lev = await leveranciers.haal(url, opties)
  if (lev) return lev
  // Om het koppelen te proberen: adres "homey-proef" of "immich-proef" met sleutel "goed", en agenda https://agenda-proef/
  const proef = String(url).match(/^https?:\/\/(homey|immich|agenda)-proef(\/.*)$/)
  if (proef) {
    if (proef[1] === 'agenda') return new Response(`BEGIN:VCALENDAR\r\nVERSION:2.0\r\n${afspraak('Uit de proef', `:${dag(0)}T200000`, `:${dag(0)}T210000`)}END:VCALENDAR`)
    if ((opties.headers.authorization ?? opties.headers['x-api-key']).split(' ').at(-1) !== 'goed') return Response.json({}, { status: 401 })
    if (proef[1] === 'immich') return Response.json(proef[2] === '/api/albums' ? [] : { assets: { items: [], nextCursor: null } })
    if (!proef[2].includes('/weather')) return Response.json({})
    return Response.json({ temperatureCelsius: 8, state: 'Bewolkt', iconId: 'cloudy' })
  }
  if (String(url).endsWith('/option/location')) return Response.json({ value: { latitude: 52.3676, longitude: 4.9041 } })
  if (String(url) === 'https://api.athom.com/verzonnen') return new Response(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAIAAABvFaqvAAAACXBIWXMAAAABAAAAAQBPJcTWAAAANklEQVR4nGPUnXyPgRqAhSqmjBpErkEX7NoJajM4VEnYIPLAqEGjBo0YgzDzEZkGkQdGDSIMAJ73Bmc6JmHzAAAAAElFTkSuQmCC', 'base64'), { headers: { 'content-type': 'image/png' } })
  const teken = ICONEN[String(url).match(/\/api\/icon\/(\w+)$/)?.[1]]
  if (teken) return new Response(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${teken[0]}"><path d="${teken[1]}"/></svg>`, { headers: { 'content-type': 'image/svg+xml' } })
  const nr = String(url).match(/^https:\/\/agenda\/(\d)$/)?.[1]
  if (nr) return new Response(`BEGIN:VCALENDAR\r\nVERSION:2.0\r\n${AGENDAS[nr].join('')}END:VCALENDAR`)
  const i = String(url).endsWith('/oprit') ? 1 : String(url).match(/\/api\/image\/hoes-(\d)$/)?.[1]
  return i ? new Response(hoes(KLEUREN[i]), { headers: { 'content-type': 'image/svg+xml' } }) : fetch(url, opties)
}
const dag = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv').replaceAll('-', '') }
const afspraak = (titel, van, tot, extra = '') => `BEGIN:VEVENT\r\nUID:${titel}\r\nSUMMARY:${titel}\r\nDTSTART${van}\r\nDTEND${tot}\r\n${extra}END:VEVENT\r\n`
const AGENDAS = [
  [afspraak('Tandarts', `:${dag(0)}T143000`, `:${dag(0)}T150000`, 'LOCATION:Dorpsstraat 1\r\n'), afspraak('Boodschappen', `:${dag(-13)}T100000`, `:${dag(-13)}T110000`, 'RRULE:FREQ=WEEKLY\r\n')],
  [afspraak('Eten met Sam', `:${dag(0)}T183000`, `:${dag(0)}T210000`), afspraak('Weekend weg met een erg lange omschrijving die niet past', `;VALUE=DATE:${dag(3)}`, `;VALUE=DATE:${dag(6)}`)],
  [afspraak('Papier aan de straat', `;VALUE=DATE:${dag(1)}`, `;VALUE=DATE:${dag(2)}`, 'RRULE:FREQ=WEEKLY;INTERVAL=2\r\n')],
]
a.users.tim = { id: 'tim', name: 'Tim', enabled: true, present: true, asleep: false, avatar: null }
for (const u of Object.values(a.users)) u.avatar = ['eva', 'sam'].includes(u.id) ? 'https://api.athom.com/verzonnen' : null
// Iets om op het rustscherm te melden.
a.devices.deur.capabilitiesObj.alarm_contact.lastUpdated = new Date(Date.now() - 12 * 60_000).toISOString()
for (const [i, naam] of ['Voordeur', 'Keukenraam', 'Badkamerraam', 'Schuur'].entries()) a.devices[`deur-${i}`] = { ...structuredClone(a.devices.raam), id: `deur-${i}`, name: naam }
Object.assign(a.devices.aanwezig.capabilitiesObj.alarm_presence, { lastUpdated: new Date(Date.now() - 4 * 60_000).toISOString() })
Object.assign(a.devices.beweging.capabilitiesObj.alarm_motion, { lastUpdated: new Date().toISOString() })
a.devices.gang = { ...structuredClone(a.devices.aanwezig), id: 'gang', zone: 'boven' }
a.devices.gang.capabilitiesObj.alarm_presence.lastUpdated = new Date(Date.now() - 95 * 60_000).toISOString()
a.devices.rolgordijn.capabilitiesObj.measure_battery = { id: 'measure_battery', type: 'number', value: 6 }
// Een meter, zonnepanelen en een maand aan verzonnen tellerstanden. STROOM=nieuw: net aangesloten, STROOM=geen: niets.
const getal = value => ({ type: 'number', value, getable: true, setable: false }), gegevens = mkdtempSync(join(tmpdir(), 'naspelen-'))
if (process.env.STROOM !== 'geen') {
  const lijst = { meter: [], dak: [] }, stand = { van: 1000, naar: 500, zon: 2000 }
  const begin = new Date(); begin.setDate(begin.getDate() - 30); begin.setMinutes(0, 0, 0)
  for (let t = begin.getTime(); t <= Date.now(); t += 3600_000) {
    lijst.meter.push({ t, van: stand.van, naar: stand.naar }); lijst.dak.push({ t, zon: stand.zon })
    const u = new Date(t).getHours(), zon = Math.max(0, Math.sin((u - 7) / 10 * Math.PI)) * (u > 7 && u < 17 ? 1 : 0) * (1 + Math.sin(t / 864e5) * .7), huis = .25 + (u > 16 && u < 23 ? 1.1 : u > 5 && u < 9 ? .6 : 0)
    stand.zon += zon; stand[huis > zon ? 'van' : 'naar'] += Math.abs(huis - zon)
  }
  if (process.env.STROOM !== 'nieuw') writeFileSync(join(gegevens, 'energie.json'), JSON.stringify(lijst))
  a.devices.meter = { ...structuredClone(a.devices.deur), id: 'meter', name: 'Slimme meter', energyObj: { cumulative: true, cumulativeImportedCapability: 'meter_power.imported', cumulativeExportedCapability: 'meter_power.exported' }, capabilitiesObj: { measure_power: getal(412), 'meter_power.imported': getal(stand.van), 'meter_power.exported': getal(stand.naar) } }
  a.devices.dak = { ...structuredClone(a.devices.deur), id: 'dak', name: 'Dak', class: 'solarpanel', capabilitiesObj: { measure_power: getal(0), meter_power: getal(stand.zon) } }
}
const api = nepApi(a), homey = maakHomey(async () => api)
const basis = leesInstellingen(process.env)
if (basis.homeyUrl) await homey.werkBij()
leveranciers = nepLeveranciers(new Date().toLocaleDateString('sv').slice(0, 8) + '15')
const inst = { ...basis, inlogdienst: 'https://inloggen.proef', microsoft: 'proef', agendas: (basis.homeyUrl ? [0, 1, 2] : []).map(i => `https://agenda/${i}`), gegevens }
maakServer(inst, haal, Date.now, homey).listen(8095, process.env.LUISTER || '127.0.0.1', () => console.log('Naspelen op http://localhost:8095'))
// Op de opdrachtregel: "rook aan", "rook uit", "lek aan", "stuk", "heel", "traag 300", "gedaan"
process.stdin.setEncoding('utf8').on('data', t => {
  const [w, x] = t.trim().split(' ')
  if (w === 'mens') api.mens({ id: x, ...JSON.parse(t.trim().split(' ')[2]) })
  if (w === 'lek') api.meld('leksensor', 'alarm_water', x === 'aan')
  if (w === 'rook') api.meld('rookmelder', 'alarm_smoke', x === 'aan')
  if (w === 'stuk' || w === 'heel') api.stuk = w === 'stuk'
  if (w === 'traag') api.traag = Number(x)
  if (w === 'zet') { const [, id, c, v] = t.trim().split(' '); api.meld(id, c, JSON.parse(v)) }
  if (w === 'gedaan') console.log(JSON.stringify(api.gedaan.splice(0)))
})
