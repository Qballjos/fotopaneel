// De server van de demo, in de browser zelf: een verzonnen huis, zonder Homey, Immich of netwerk.
// Het scherm en de regels voor het huis zijn de echte; die zet demo.mjs in app/.
import { maakHomey } from './app/homey.js'
import { kaart, opPlek, toegestaan } from './app/huis.js'
import { volgApparaten } from './app/apparaten.js'
import { luchtPerKamer } from './app/lucht.js'
import { nepApi } from './app/nephomey.js'
import woorden from './woorden.js'

const vraag = new URLSearchParams(location.search), taal = ['en', 'de', 'fr', 'es', 'nl'].find(t => t === vraag.get('taal')) ?? 'nl', kolom = ['en', 'de', 'fr', 'es'].indexOf(taal)
const w = s => kolom < 0 ? s : woorden[s][kolom]
const land = navigator.language.match(new RegExp(`^${taal}-([A-Z]{2})$`))?.[1] // een Nederlander met een Engelse browser wil geen AM en PM
const bewaar = (k, v) => { try { localStorage.setItem(k, v) } catch { /* dan de standaard */ } }
bewaar('scherm', JSON.stringify({ taal, regio: land ?? { en: 'GB', de: 'DE', fr: 'FR', es: 'ES', nl: 'NL' }[taal], stijl: vraag.get('stijl') ?? 'homeyview', thema: vraag.get('thema') ?? 'donker', achtergrond: vraag.get('achtergrond') ?? 'steen', klok: 'foto', albums: null }))
for (const [k, v] of Object.entries({ plek: 'huis', beweging: 'aan', 'beeld-dag': 1, 'beeld-avond': 1, 'beeld-warmte': 0 })) bewaar(k, v)
Number.prototype.unref = function () { return this } // homey.js is voor Node, waar setTimeout een ding met unref geeft

// ---------- het huis ----------
const MIN = 60_000, UUR = 60 * MIN, DAG = 24 * UUR, nu = Date.now
const cap = (id, value, meer = {}) => [id, { id, type: typeof value, value, getable: true, setable: true, ...meer }]
const deel = { min: 0, max: 1 }, lees = (geleden = 0) => ({ setable: false, lastUpdated: new Date(nu() - geleden).toISOString() })
const ding = (id, klasse, zone, naam, caps = [], meer = {}) => ({ id, name: w(naam), class: klasse, virtualClass: null, zone, available: true, capabilitiesObj: Object.fromEntries(caps), images: [], videos: [], ...meer })
const lamp = (id, zone, naam, aan, dim, kleur) => ding(id, 'light', zone, naam, [cap('onoff', aan), cap('dim', dim, deel), ...kleur ? [cap('light_hue', kleur[0], deel), cap('light_saturation', kleur[1], deel), cap('light_temperature', .6, deel), cap('light_mode', kleur[1] ? 'color' : 'temperature', { type: 'enum', values: [{ id: 'color' }, { id: 'temperature' }] })] : []])
const speaker = (id, naam, speelt, volume) => ding(id, 'speaker', id, naam, [cap('speaker_playing', speelt), cap('volume_set', volume, deel), cap('speaker_track', w('Een liedje'), lees()), cap('speaker_artist', w('Een artiest'), lees()), cap('speaker_next', false), cap('speaker_prev', false), cap('speaker_position', 62, lees()), cap('speaker_duration', 214, lees())], { images: [{ type: 'media', imageObj: { url: `/api/image/${id}` } }] })
const sensor = (id, zone, naam, c, value, geleden) => ding(id, 'sensor', zone, naam, [cap(c, value, lees(geleden))])
const keuze = (...l) => ({ type: 'enum', values: l.map(([id, titel]) => ({ id, title: w(titel) })) }), op = l => Object.fromEntries(l.map(x => [x.id, x]))
const huis = {
  zones: op([['huis', 'Thuis', null], ['onder', 'Beneden', 'huis'], ['boven', 'Boven', 'huis'], ['woon', 'Woonkamer', 'onder'], ['keuken', 'Keuken', 'onder'], ['slaap', 'Slaapkamer', 'boven'], ['bad', 'Badkamer', 'boven']].map(([id, naam, parent]) => ({ id, name: w(naam), parent }))),
  devices: op([
    lamp('booglamp', 'woon', 'Booglamp', true, .6, [.07, 0]), lamp('schemer', 'woon', 'Schemerlamp', true, .35, [.91, .8]), lamp('kast', 'woon', 'Boekenkast', true, .8), lamp('leeslamp', 'woon', 'Leeslamp', false, .5),
    lamp('eiland', 'keuken', 'Kookeiland', true, 1), lamp('tafel', 'keuken', 'Eettafel', false, .45), lamp('nacht', 'slaap', 'Nachtlampje', false, .2, [.07, 0]), lamp('spiegel', 'bad', 'Spiegel', false, 1),
    ding('thermostaat', 'thermostat', 'woon', 'Thermostaat', [cap('target_temperature', 20.5, { min: 5, max: 30, step: .5 }), cap('measure_temperature', 19.8, lees()), cap('thermostat_mode', 'heat', keuze(['heat', 'Verwarmen'], ['off', 'Uit']))]),
    speaker('woon', 'Woonkamer', true, .3), speaker('keuken', 'Keuken', false, .2),
    ding('dakraam', 'blinds', 'slaap', 'Dakraam', [cap('windowcoverings_set', .4, deel)]), ding('gordijn', 'curtain', 'woon', 'Gordijn', [cap('windowcoverings_set', 1, deel)]),
    ding('terras', 'sunshade', 'onder', 'Terrasscherm', [cap('windowcoverings_state', 'idle', keuze(['up', 'Omhoog'], ['idle', 'Stil'], ['down', 'Omlaag']))]),
    ding('vriezer', 'socket', 'keuken', 'Vriezer', [cap('onoff', true)]), ding('koffie', 'socket', 'keuken', 'Koffie', [cap('onoff', false)]),
    ding('vaatwasser', 'dishwasher', 'keuken', 'Vaatwasser', [cap('progress', 78, lees()), cap('remaining_time', 25, { ...lees(), units: 'min' })]),
    sensor('achterdeur', 'onder', 'Achterdeur', 'alarm_contact', true, 12 * MIN), sensor('voor', 'onder', 'Voordeur', 'alarm_contact', false, 2 * UUR), sensor('keukenraam', 'keuken', 'Keukenraam', 'alarm_contact', false, 5 * UUR), sensor('slaapraam', 'slaap', 'Slaapkamerraam', 'alarm_contact', false, 8 * UUR),
    sensor('lucht-bad', 'bad', 'Badkamer', 'measure_humidity', 74, 0), sensor('lucht-woon', 'woon', 'Woonkamer', 'measure_humidity', 48, 0), ding('lucht-slaap', 'sensor', 'slaap', 'Slaapkamer', [cap('measure_humidity', 55, lees()), cap('measure_co2', 860, lees())]),
    sensor('loop-woon', 'woon', 'Woonkamer', 'alarm_motion', true, 0), sensor('loop-keuken', 'keuken', 'Keuken', 'alarm_motion', false, 4 * MIN), sensor('loop-boven', 'boven', 'Boven', 'alarm_motion', false, 95 * MIN),
    ding('camera', 'camera', 'onder', 'Voordeur', [], { videos: [{ type: 'camera', id: 'main', title: 'Live', videoObj: { id: 'camera', type: 'rtsp' } }], images: [{ type: 'camera', imageObj: { url: '/api/image/camera' } }] }),
    ding('meter', 'sensor', 'huis', 'Thuis', [cap('measure_power', 0, lees()), cap('meter_power.imported', 1, lees()), cap('meter_power.exported', 1, lees())], { energyObj: { cumulative: true, cumulativeImportedCapability: 'meter_power.imported', cumulativeExportedCapability: 'meter_power.exported' } }),
  ]),
  users: {}, advanced: {},
  moods: op([['film', 'Film', 'onder'], ['helder', 'Helder', 'onder'], ['rustig', 'Rustig', 'onder']].map(([id, naam, zone]) => ({ id, name: w(naam), zone }))),
  flows: op([{ id: 'uit', name: w('Alles uit'), enabled: true, broken: false, triggerable: true, trigger: { id: 'homey:manager:flow:programmatic_trigger' } }]),
}
const keuzes = { huis: { erbij: ['camera'], weg: [] }, plaatsen: { huis: { erbij: ['vriezer', 'koffie', 'uit'], weg: [] } } }
const api = nepApi(huis), homey = maakHomey(async () => api, { ververs: DAG })
// Een mood, een flow en "volgende" doen hier ook echt iets.
const lampen = ['booglamp', 'schemer', 'kast', 'leeslamp', 'eiland', 'tafel', 'nacht', 'spiegel'], zetLampen = l => l.forEach((d, i) => { api.meld(lampen[i], 'onoff', d > 0); if (d) api.meld(lampen[i], 'dim', d) })
api.moods.setMood = async ({ id }) => zetLampen({ film: [.1, .25, .15, 0, 0, 0], helder: [1, 1, 1, 1, 1, 1], rustig: [.35, .3, .4, 0, .2, .3] }[id])
api.flow.triggerFlow = async () => zetLampen(lampen.map(() => 0))
const NUMMERS = ['Een liedje', 'Nog een liedje', 'Het laatste liedje'].map(w), zetStand = api.devices.setCapabilityValue
api.devices.setCapabilityValue = async o => {
  const stap = { speaker_next: 1, speaker_prev: 2 }[o.capabilityId]
  if (!stap) return zetStand(o)
  api.meld(o.deviceId, 'speaker_track', NUMMERS[(NUMMERS.indexOf(huis.devices[o.deviceId].capabilitiesObj.speaker_track.value) + stap) % 3])
}
const klaar = homey.werkBij(), loop = volgApparaten(() => {}, () => {})

// ---------- weer, agenda en energie, steeds rond vandaag ----------
const begin = (n = 0) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d }, dag = d => d.toLocaleDateString('sv')
const beeldOm = u => u < 6 || u > 21 ? 'maan' : u % 7 < 2 ? 'half' : 'zon', graden = u => Math.round(17 + 5 * Math.sin((u - 9) / 12 * Math.PI))
function weer() {
  const heel = Math.ceil(nu() / UUR) * UUR, u = new Date().getHours()
  return {
    graden: graden(u), tekst: w('Zonnig'), beeld: u < 6 || u > 21 ? 'maan' : 'zon',
    uren: Array.from({ length: 24 }, (_, i) => { const d = new Date(heel + i * UUR), h = d.getHours(); return { tijd: +d, uur: `${String(h).padStart(2, '0')}:00`, graden: graden(h), beeld: beeldOm(h) } }),
    dagen: [[13, 23, 'zon'], [14, 24, 'zon'], [15, 22, 'half'], [13, 18, 'regen'], [12, 19, 'wolk'], [14, 23, 'zon'], [15, 25, 'zon']].map(([min, max, beeld], i) => ({ dag: dag(begin(i)), min, max, beeld })),
  }
}
const AFSPRAKEN = [['Tandarts', 0, 0, '14:30', '15:00', '#0a84ff'], ['Eten met Sam', 0, 0, '18:30', '21:00', '#30d158'], ['Papier aan de straat', 1, 1, null, null, '#ff9f0a'], ['Weekend weg', 3, 5, null, null, '#30d158'], ['Papier aan de straat', 15, 15, null, null, '#ff9f0a'], ...[-20, -13, -6, 1, 8, 15, 22].map(n => ['Boodschappen', n, n, '10:00', '11:00', '#0a84ff', true])]
  .map(([titel, n, tot, van, totUur, kleur, reeks]) => ({ titel: w(titel), plaats: '', dag: dag(begin(n)), totDag: dag(begin(tot)), van, tot: totUur, kleur, reeks })).sort((a, b) => a.dag.localeCompare(b.dag) || (a.van ?? '').localeCompare(b.van ?? ''))
function straks() {
  const [eerste] = AFSPRAKEN.filter(a => a.van).map(a => ({ titel: a.titel, kleur: a.kleur, begin: +new Date(`${a.dag}T${a.van}`) })).filter(a => a.begin > nu()).sort((a, b) => a.begin - b.begin)
  return eerste ?? null
}
function energie() {
  const u = new Date().getHours()
  const uur = (h, n) => { const zon = h > 7 && h < 20 ? Math.sin((h - 7) / 13 * Math.PI) * (1.3 + Math.sin(n * 1.7) * .7) : 0, thuis = .25 + (h > 16 && h < 23 ? 1.1 : h > 5 && h < 9 ? .6 : 0); return { van: Math.max(0, thuis - zon), naar: Math.max(0, zon - thuis), zon } }
  const som = n => Array.from({ length: n ? 24 : u + 1 }, (_, h) => uur(h, n)).reduce((a, b) => ({ van: a.van + b.van, naar: a.naar + b.naar, zon: a.zon + b.zon })), net = uur(u, 0)
  // Goedkoop in de nacht en als de zon schijnt, duur rond het eten.
  const prijs = { munt: 'EUR', kaal: false, uren: Array.from({ length: 48 }, (_, i) => { const h = i % 24; return { van: +begin() + i * UUR, prijs: .27 - .07 * Math.exp(-((h - 3) ** 2) / 8) - .13 * Math.exp(-((h - 13) ** 2) / 9) + .12 * Math.exp(-((h - 19) ** 2) / 5) + (i > 23 ? .01 : 0) } }) }
  return { prijs, sinds: +begin(-30), uren: Array.from({ length: 24 }, (_, h) => h <= u ? uur(h, 0) : null), dagen: Array.from({ length: 31 }, (_, i) => ({ dag: dag(begin(i - 30)), ...som(30 - i) })), w: Math.round((net.van - net.naar) * 1000), zonW: Math.round(net.zon * 1000), uur: u, tijdzone: Intl.DateTimeFormat().resolvedOptions().timeZone }
}

// ---------- wat het scherm aan de server vraagt ----------
const FOTOS = [['rots', 1920, 1200, 'In de bergen', '2025-07-14'], ['meer', 1920, 1200, 'In de bergen', '2025-08-02'], ['toren', 1920, 1200, 'Bretagne', '2024-09-21'], ['strand', 1200, 1798, 'Aan zee', '2025-05-11'], ['bloem', 1200, 1800, 'In de bergen', '2025-06-08']].map(([id, breedte, hoogte, plaats, datum]) => ({ id, breedte, hoogte, datum: `${datum}T10:00:00.000Z`, plaats: w(plaats) }))
let berichten = [{ id: 'bericht-1', tekst: w('De was is klaar'), op: nu() - 3 * MIN }]
const schermen = new Set(), vertel = () => { for (const s of schermen) s() }
const GET = {
  '/api/status': () => ({ versie: 'demo', leeg: false, fotos: 'demo', agenda: true, straks: straks(), klok: 'foto', stijl: 'homeyview', thema: 'donker', achtergrond: 'steen', zon: { op: +begin() + 6 * UUR, onder: +begin() + 21.5 * UUR }, fotoSeconden: 30, nachtVan: '00:00', nachtTot: '00:00', tijdzone: Intl.DateTimeFormat().resolvedOptions().timeZone, weer: weer() }),
  '/api/fotos': () => FOTOS, '/api/energie': energie,
  '/api/agenda': q => ({ maand: q.get('maand') ?? dag(begin()).slice(0, 7), vandaag: dag(begin()), afspraken: AFSPRAKEN, gemist: 0, inloggen: false }),
}
const POST = {
  '/api/gezien': ({ id }) => { berichten = berichten.filter(b => b.id !== id); vertel(); return { klaar: true } },
  async '/api/opdracht'(v) {
    await klaar
    const d = toegestaan(opPlek(homey.huis, v.plek, keuzes), v)
    if (!d) return null
    await homey.doe(d, v.stand, v.waarde)
    return { klaar: true }
  },
}
const echt = window.fetch.bind(window)
window.fetch = async (adres, opties = {}) => {
  const url = new URL(adres, location.href), los = url.pathname.match(/^\/foto\/(\w+)\/los$/)
  if (los) return ['rots', 'meer'].includes(los[1]) ? echt(`../beeld/${los[1]}-los.webp`) : new Response(null, { status: 204 })
  const doe = url.pathname.startsWith('/api/') && (opties.method === 'POST' ? POST : GET)[url.pathname]
  if (!doe) return url.pathname.startsWith('/api/') ? new Response('', { status: 404 }) : echt(adres, opties)
  const uit = await doe(opties.method === 'POST' ? JSON.parse(opties.body) : url.searchParams)
  return uit ? Response.json(uit) : new Response('', { status: 403 })
}

/** De stroom met het huis: bij elke verandering het hele beeld, net als de server. */
window.EventSource = class extends EventTarget {
  static CLOSED = 2
  readyState = 1
  constructor(adres) {
    super()
    const plek = new URL(adres, location.href).searchParams.get('plek')
    let wacht
    const stuur = () => {
      const zones = new Map(homey.huis.plaatsen.map(p => [p.id, p.naam]))
      this.onmessage?.({ data: JSON.stringify({
        nu: nu(), gekoppeld: true, bereikt: true, fouten: [], leeg: [], bel: null, berichten, apparaten: loop.bezig(homey.huis.apparaten), prijs: true,
        lucht: luchtPerKamer(homey.huis.lucht, homey.huis.plaatsen, nu()).map(k => ({ ...k, luchten: k.vocht >= 70 || undefined })), kanMensen: false, thuis: [], thuisUit: [], plek: homey.huis.plaatsen.find(p => p.id === plek) ?? null, plaatsen: homey.huis.plaatsen,
        dingen: opPlek(homey.huis, plek, keuzes).map(d => d.soort === 'stroom' ? { id: d.id, soort: d.soort, naam: d.naam, waar: '', beschikbaar: true, waarden: {}, opties: {} } : kaart(d, plek, zones)),
      }) })
    }
    const straks = () => { clearTimeout(wacht); wacht = setTimeout(stuur, 50) }
    const weg = homey.luister(straks), hart = setInterval(() => this.dispatchEvent(new Event('hart')), 20_000)
    schermen.add(straks); klaar.then(straks)
    this.close = () => { weg(); schermen.delete(straks); clearInterval(hart); clearTimeout(wacht); this.readyState = 2 }
  }
}

// Foto's, hoezen en camerabeeld staan hier als gewone bestanden.
const hoes = ([x, y, z]) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600"><rect width="600" height="600" fill="${x}"/><circle cx="390" cy="230" r="150" fill="${z}"/><path d="M0 420Q150 300 300 420T600 420V600H0z" fill="${y}"/></svg>`)}`
const HOEZEN = { woon: hoes(['#e4472b', '#2a1a5e', '#ffd166']), keuken: hoes(['#0f7a6c', '#0b2239', '#f4f1de']) }
const bestand = s => { const [, soort, id, rest] = String(s).match(/^\/(foto|hoes|camera)\/([\w-]+)(\/plaatje)?/) ?? []; return !soort ? s : soort === 'hoes' ? HOEZEN[id] : soort === 'foto' ? `../beeld/${id}.webp` : `../beeld/deur.${rest ? 'webp' : 'mp4'}` }
for (const soort of [HTMLImageElement, HTMLMediaElement]) {
  const { get, set } = Object.getOwnPropertyDescriptor(soort.prototype, 'src'), zet = soort.prototype.setAttribute
  Object.defineProperty(soort.prototype, 'src', { get, set(s) { if (soort === HTMLMediaElement) this.loop = true; set.call(this, bestand(s)) } })
  soort.prototype.setAttribute = function (naam, s) { zet.call(this, naam, naam === 'src' ? bestand(s) : s) }
}
// Instellen en koppelen gaat over een eigen scherm.
document.head.append(Object.assign(document.createElement('style'), { textContent: '#instellen { display: none !important } @media (orientation: landscape) { .porselein #knoppen { grid-template-columns: 1fr 1fr !important } .porselein #knoppen .rond { grid-column: auto !important } }' }))
if (vraag.has('open')) { const wacht = setInterval(() => { if (document.body.classList.contains('met-foto')) { clearInterval(wacht); document.body.click() } }, 200) }
