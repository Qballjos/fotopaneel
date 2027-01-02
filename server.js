import { createHash, randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { isIP } from 'node:net'
import { dirname } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import { ipToegestaan, prijsdelen, weerbeeld } from './public/regels.js'
import { GETEKEND } from './public/klokken.js'
import { TALEN, kiesTaal, vertaal } from './public/taal.js'
import { zontijden } from './zon.js'
import { volgApparaten } from './apparaten.js'
import { SOORTEN, icoonAdres, iemandBij, kaart, opPlek, stroomNu, toegestaan, vanzelfOp } from './huis.js'
import { maakBerichten } from './berichten.js'
import { maakEnergie } from './energie.js'
import { luchtPerKamer, maakLuchtwacht } from './lucht.js'
import { leesPrijzen } from './prijs.js'
import { maakHomey } from './homey.js'
import { eerstvolgende, leesAgenda, maandAgenda } from './agenda.js'
import { APPWACHTWOORD, Melding, maakAccounts } from './accounts.js'
import { maakLosser } from './los.js'
import { MAX_FOTOS, maakEigen } from './eigen.js'
import { MAX_AGENDAS, maakKoppel, qrTekening, telefoonAdres, thuisadres, zoekHomey } from './koppel.js'
import { HARDWARE, stuurVideo } from './video.js'

const VERVERS = 10 * 60_000, OPNIEUW = 30_000, WEER_GELDIG = 2 * 60 * 60_000, WACHTTIJD = 10_000, MAX_ACCOUNTS = 10, BELTIJD = 30_000, BELKIJKEN = 5 * BELTIJD

// Eén aanmelding bij Google en Microsoft voor het hele product; leeg zolang die er niet is.
const PRODUCT = JSON.parse(readFileSync(new URL('product.json', import.meta.url)))

const SOORT = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', svg: 'image/svg+xml', ttf: 'font/ttf', webp: 'image/webp', apk: 'application/vnd.android.package-archive' }
const KLOKKEN = ['foto', 'hoek', 'kleur', 'wijzers', ...Object.keys(GETEKEND)], OP_THUIS = ['lamp', 'klimaat', 'camera', 'speaker', 'mood'], THEMAS = ['donker', 'licht', 'automatisch'], STIJLEN = ['homeyview', 'amethist', 'porselein', 'appie'], ACHTERGROND = /^(steen|blad|golf|boog|foto:[\w-]{1,80})$/
const BESTANDEN = Object.fromEntries([
  ['/', 'index.html'],
  ['/instellingen', 'instellingen.html'],
  ['/koppelen', 'koppelen.html'],
  ['/telefoon', 'telefoon.html'],
  ['/begin', 'begin.html'],
  ...['logo.svg', 'stijl.css', 'start.js', 'taal.js', ...Object.keys(TALEN).filter(t => t !== 'nl').map(t => `talen/${t}.js`), 'app.js', 'klok.js', 'klokken.js', 'regels.js', 'piep.js', 'schuif.js', 'dimmer.js', 'menu.js', 'menu.css', 'amethist.css', 'porselein.css', 'appie.css', 'appie.js', 'montserrat.ttf', 'instellingen.js', 'instellingen.css', 'koppelen.js', 'begin.js', 'telefoon.js', 'koppel.css', 'inter.ttf', 'homeyview.apk',
    ...['lamp', 'zonwering', 'klimaat', 'mood', 'flow', 'speaker', 'schakelaar', 'camera', 'timer', 'huis', 'kruis', 'omhoog', 'omlaag', 'stop', 'vorig', 'volgend', 'speel', 'pauze', 'schudden', 'herhaal', 'herhaal-een', 'volume', 'kast', 'instellen', 'terug', 'deur', 'batterij', 'bel', 'belstil', 'los', 'slaapt', 'stroom', 'golf', 'foto', 'taal', 'beweging', 'bericht', 'apparaat', 'lucht', ...['bel', 'belstil', 'blad', 'camera', 'flow', 'helder', 'huis', 'instellen', 'klimaat', 'lamp', 'mood', 'pauze', 'schakelaar', 'speaker', 'speel', 'stroom', 'timer', 'vlam', 'vlok', 'volgend', 'volume', 'vorig', 'zonwering'].map(b => `lijn/${b}`), ...['agenda', 'bel', 'blad', 'huis', 'instellen', 'kast', 'klimaat', 'lamp', 'maan', 'mood', 'pauze', 'plek', 'speaker', 'stroom', 'timer', 'vlam', 'vlok', 'volgend', 'volume', 'vorig', 'zon', 'helft', 'zonwering', 'camera-dicht', 'thuis-oranje'].map(b => `vol/${b}`)].map(b => `iconen/${b}.svg`), ...['zon', 'maan', 'half', 'wolk', 'regen', 'sneeuw', ...['zon', 'maan', 'half', 'halfmaan', 'wolk', 'regen', 'sneeuw'].map(b => `vol/${b}`)].map(b => `weer/${b}.svg`), ...['zon', 'half', 'wolk', 'regen', 'sneeuw', 'nacht', 'nachtwolk'].map(b => `weer/lucht-${b}.webp`), ...['licht', 'donker', 'licht-groot', 'donker-groot'].map(b => `achtergronden/rand-${b}.webp`), ...['steen', 'blad', 'golf', 'boog'].flatMap(b => ['licht', 'donker'].flatMap(k => [`achtergronden/${b}-${k}.webp`, `achtergronden/${b}-${k}-staand.webp`])),
    ...['homeyview-donker', 'homeyview-licht', 'amethist', 'porselein-donker', 'porselein-licht', 'appie-donker', 'appie-licht'].flatMap(b => Object.keys(TALEN).flatMap(t => [`themas/${t}/${b}.webp`, `themas/${t}/${b}-staand.webp`]))].map(b => ['/' + b, b]),
])

/** Verandert als de pagina's veranderen: open schermen laden zich dan zelf opnieuw. */
const VERSIE = Object.values(BESTANDEN).reduce((h, b) => h.update(readFileSync(new URL(`public/${b}`, import.meta.url))), createHash('sha256')).digest('hex').slice(0, 12)

/** Het land bij de tijdzone van de server, want daar staat het huis. Onbekend (UTC): Nederland. */
export function regioVan(zone) {
  const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'], zelfde = z => new Intl.DateTimeFormat('en', { timeZone: z }).resolvedOptions().timeZone
  for (const a of letters) for (const b of letters) {
    const l = new Intl.Locale('und', { region: a + b })
    if ((l.getTimeZones?.() ?? l.timeZones)?.some(z => z === zone || zelfde(z) === zelfde(zone))) return new Intl.Locale(Intl.getCanonicalLocales(`und-${a}${b}`)[0]).region // DD is nu DE
  }
  return 'NL'
}

if (!process.env.TZ) delete process.env.TZ // leeg ingevuld telt als niet ingevuld; anders is er geen geldige tijdzone
const zoneNu = () => Intl.DateTimeFormat().resolvedOptions().timeZone, regios = new Map()
const regioHier = () => { const z = zoneNu(); if (!regios.has(z)) regios.set(z, regioVan(z)); return regios.get(z) }
/** Een container zonder TZ staat op UTC. Dan geldt de tijdzone van het eerste scherm. */
function zetTijdzone(zone) {
  if (process.env.TZ || !/^(Etc\/)?(UTC|GMT|Unknown)$/.test(zoneNu()) || typeof zone !== 'string') return false
  try { new Intl.DateTimeFormat('en', { timeZone: zone }) } catch { return false }
  process.env.TZ = zone
  return true
}
export const BERICHTUITLEG = 'Houd de link ingedrukt en kopieer hem. Plak hem in Homey bij URL, in de kaart "Maak een HTTP-verzoek".'
const OP_SLOT = 'De instellingen zijn weer op slot. Ga terug en typ de pincode opnieuw.'
// Wat een onbekende telefoon mag openen, en alleen zolang er een koppelcode loopt.
const VOOR_TELEFOON = ['/telefoon', '/inloggen/google', '/telefoon.js', '/koppel.css', '/regels.js', '/taal.js', '/inter.ttf', '/montserrat.ttf', '/logo.svg', ...Object.keys(TALEN).filter(t => t !== 'nl').map(t => `/talen/${t}.js`)]
// Wat een nieuw scherm mag openen zolang het de pincode nog niet gaf. De kiosk-app haalt zijn update zonder sleutel op; die app is openbaar.
const VOOR_NIEUW = [...VOOR_TELEFOON.filter(p => !/telefoon|google/.test(p)), '/begin', '/begin.js', '/api/begin', '/homeyview.apk']
/** Eigen foto's hebben een naam die niet te raden is; foto's uit Immich krijgt een onbekende telefoon nooit. */
const EIGEN_FOTO = /^\/foto\/eigen-[\w-]+$/
const MAX_ICAL = 10_000_000, MAX_UPLOAD = 6_000_000
/** Een ingevuld adres. Bij Homey en Immich mag http:// ontbreken en /api erachter staan. */
const bronAdres = (t, agenda) => {
  let a = typeof t === 'string' && t.length <= 2000 ? t.trim().replace(/^webcal:/i, 'https:') : ''
  if (!agenda && a) a = (/^[a-z]+:\/\//i.test(a) ? a : `http://${a}`).replace(/\/+$/, '').replace(/\/api$/, '')
  return URL.canParse(a) && /^https?:$/.test(new URL(a).protocol) ? a : null
}

const tijd = t => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t)
const namen = l => Array.isArray(l) && l.length <= 500 && l.every(x => typeof x === 'string' && x.length > 0 && x.length <= 200)

/** Neemt alleen bekende velden over van de instelpagina. Geeft null als er iets niet klopt. */
export function controleerKeuzes(k) {
  const vink = v => v && namen(v.erbij) && namen(v.weg) ? { erbij: v.erbij, weg: v.weg } : null
  if (!k || !namen(k.albums) || !(Number.isInteger(k.fotoSeconden) && k.fotoSeconden >= 5 && k.fotoSeconden <= 3600)) return null
  if (!tijd(k.nachtVan) || !tijd(k.nachtTot) || !vink(k.huis) || typeof k.plaatsen !== 'object' || !k.plaatsen) return null
  // `thuis`: wat iemand zelf op het scherm Thuis van deze plek zet. Leeg of weg: het scherm kiest.
  const metThuis = v => { const goed = vink(v); return goed && v.thuis ? namen(v.thuis) ? { ...goed, thuis: v.thuis } : null : goed }
  const plaatsen = Object.entries(k.plaatsen).map(([id, v]) => [id, metThuis(v)])
  if (plaatsen.length > 500 || plaatsen.some(([id, v]) => !v || !/^[\w-]{1,64}$/.test(id) || id === '__proto__')) return null
  const klok = k.klok ?? 'foto' // bestanden van vóór de klokkeuze
  const thema = k.thema ?? 'donker', stijl = k.stijl ?? 'homeyview', achtergrond = k.achtergrond ?? 'steen', thuisUit = k.thuisUit ?? []
  if (!KLOKKEN.includes(klok) || !THEMAS.includes(thema) || !STIJLEN.includes(stijl) || !(typeof achtergrond === 'string' && ACHTERGROND.test(achtergrond)) || !Array.isArray(thuisUit) || !thuisUit.every(s => OP_THUIS.includes(s))) return null
  if (k.thuisCamera !== undefined && !(typeof k.thuisCamera === 'string' && /^[\w-]{1,64}$/.test(k.thuisCamera))) return null
  // Bestanden van vóór de taalkeuze waren altijd Nederlands. Null: de taal van de browser en de regio van de tijdzone.
  const taal = k.taal === undefined ? 'nl' : k.taal, regio = k.regio ?? null
  if (!(taal === null || (typeof taal === 'string' && Object.hasOwn(TALEN, taal))) || !(regio === null || (typeof regio === 'string' && /^[A-Z]{2}$/.test(regio)))) return null
  return { albums: k.albums, taal, regio, klok, stijl, thema, achtergrond, fotoSeconden: k.fotoSeconden, nachtVan: k.nachtVan, nachtTot: k.nachtTot, huis: vink(k.huis), thuisUit, thuisCamera: k.thuisCamera, plaatsen: Object.fromEntries(plaatsen) }
}

export function leesInstellingen(env) {
  const lijst = tekst => (tekst ?? '').split(',').map(s => s.trim()).filter(Boolean)
  const i = {
    immichUrl: env.IMMICH_URL?.replace(/\/+$/, ''), immichSleutel: env.IMMICH_API_KEY,
    homeyUrl: env.HOMEY_URL?.replace(/\/+$/, ''), homeySleutel: env.HOMEY_TOKEN,
    ips: lijst(env.TOEGESTANE_IPS), beheerIps: lijst(env.BEHEER_IPS ?? '127.0.0.1,::1'), naam: env.NAAM, gegevens: env.GEGEVENS || 'gegevens', videoHardware: env.VIDEO_HARDWARE || 'geen', albums: lijst(env.ALBUMS || 'Fotopaneel'),
    fotoSeconden: Number(env.FOTO_SECONDEN || 30), nachtVan: env.NACHT_VAN || '23:00', nachtTot: env.NACHT_TOT || '07:00',
    poort: Number(env.POORT || 8090), agendas: lijst(env.AGENDAS).map(a => a.replace(/^webcal:/i, 'https:')),
    ...PRODUCT,
  }
  const fout = Object.entries({
    // Homey en Immich mogen ontbreken (koppelen kan ook op het scherm), maar niet half ingevuld zijn.
    IMMICH_URL: i.immichUrl || !i.immichSleutel, IMMICH_API_KEY: i.immichSleutel || !i.immichUrl, HOMEY_URL: i.homeyUrl || !i.homeySleutel, HOMEY_TOKEN: i.homeySleutel || !i.homeyUrl,
    FOTO_SECONDEN: i.fotoSeconden >= 5, NACHT_VAN: tijd(i.nachtVan), NACHT_TOT: tijd(i.nachtTot), POORT: i.poort > 0, VIDEO_HARDWARE: Object.hasOwn(HARDWARE, i.videoHardware), AGENDAS: i.agendas.every(a => /^https?:$/.test(URL.canParse(a) && new URL(a).protocol)),
  }).filter(([, goed]) => !goed).map(([naam]) => naam)
  if (fout.length) throw new Error(`Ontbrekende of verkeerde instelling: ${fout.join(', ')}`)
  return i
}

/** Is het scherm al weg, dan moet het ophalen ook stoppen: anders loopt dat later op zijn tijdslimiet en valt de hele server om. */
const geefDoor = (r, res) => res.destroyed ? r.body.cancel() : pipeline(Readable.fromWeb(r.body), res)

export function maakServer(inst, haal = fetch, nu = Date.now, homey = null) {
  const uitEnv = { ...inst, agendas: inst.agendas ?? [] }, koppel = maakKoppel(inst.gegevens, nu), eigen = maakEigen(inst.gegevens)
  /** Wat op het scherm gekoppeld is gaat vóór .env; agenda's komen erbij. */
  function zetBronnen() {
    const { homey: h, immich: i, agendas: a } = koppel.data
    Object.assign(inst, {
      homeyUrl: h?.adres ?? uitEnv.homeyUrl, homeySleutel: h?.sleutel ?? uitEnv.homeySleutel,
      immichUrl: i?.adres ?? uitEnv.immichUrl, immichSleutel: i?.sleutel ?? uitEnv.immichSleutel,
      agendas: [...uitEnv.agendas, ...a.map(x => x.adres)],
    })
  }
  zetBronnen()
  const bestand = `${inst.gegevens}/keuzes.json`
  const standaard = { albums: inst.albums, taal: null, regio: null, klok: 'foto', stijl: 'homeyview', thema: 'automatisch', achtergrond: 'steen', fotoSeconden: inst.fotoSeconden, nachtVan: inst.nachtVan, nachtTot: inst.nachtTot, huis: { erbij: [], weg: [] }, thuisUit: [], plaatsen: {} }
  let keuzes = standaard
  try {
    keuzes = controleerKeuzes(JSON.parse(readFileSync(bestand, 'utf8')))
    if (!keuzes) throw new Error('onbekende inhoud')
  } catch (e) {
    // Een kapot bestand niet stil overschrijven bij de volgende keer opslaan.
    if (e.code !== 'ENOENT') throw new Error(`${bestand} is niet te lezen: ${e.message}`)
  }
  async function bewaar(nieuw) {
    await mkdir(dirname(bestand), { recursive: true })
    await writeFile(bestand + '.nieuw', JSON.stringify(nieuw, null, 2))
    await rename(bestand + '.nieuw', bestand)
    keuzes = nieuw
  }

  async function vraag(url, opties) {
    const r = await haal(url, { ...opties, signal: AbortSignal.timeout(WACHTTIJD) })
      .catch(e => { throw new Error(`${new URL(url).host} niet bereikt (${e.cause?.code ?? e.message})`) })
    if (!r.ok) throw new Error(`${new URL(url).pathname} gaf ${r.status}`)
    return r
  }
  const immich = (pad, inhoud) => vraag(inst.immichUrl + '/api' + pad, {
    headers: { 'x-api-key': inst.immichSleutel, 'content-type': 'application/json' },
    ...(inhoud && { method: 'POST', body: JSON.stringify(inhoud) }),
  })

  /** Onthoudt het laatste goede antwoord. Tegelijke vragen delen één poging. */
  function onthoud(naam, ophalen) {
    let laatste = null, volgende = 0, bezig = null
    const vraagOp = async () => {
      if (!bezig && nu() >= volgende) {
        bezig = ophalen()
          .then(waarde => { laatste = { waarde, tijd: nu() }; volgende = nu() + VERVERS })
          .catch(e => { volgende = nu() + OPNIEUW; console.error(`${naam} ophalen mislukt:`, e.message) })
          .finally(() => { bezig = null })
      }
      await bezig
      return laatste
    }
    vraagOp.vergeet = () => { volgende = 0 }
    vraagOp.nu = () => laatste?.waarde
    return vraagOp
  }

  const maakAlbum = naam => onthoud(`Album "${naam}"`, async () => {
    const alle = await (await immich('/albums')).json(), ids = alle.filter(a => a.albumName === naam).map(a => a.id)
    if (!ids.length) console.error(`Album "${naam}" niet gevonden in Immich`)
    const lijst = new Map()
    if (!ids.length) return lijst
    let cursor
    do {
      const { assets } = await (await immich('/search/metadata', {
        filter: { albumIds: { any: ids }, type: { eq: 'IMAGE' } }, withExif: true, size: 1000, ...(cursor && { cursor }),
      })).json()
      for (const a of assets.items) {
        const { city, state, country } = a.exifInfo ?? {}
        lijst.set(a.id, { id: a.id, breedte: a.width, hoogte: a.height, datum: a.localDateTime, plaats: city || state || country || '' })
      }
      cursor = assets.nextCursor
    } while (cursor)
    return lijst
  })
  let perAlbum = new Map()
  /** De foto's uit deze albums, of null als Immich nog nooit antwoordde. Elk scherm kiest zelf, dus elk album wordt apart onthouden. */
  async function fotosUit(namen) {
    if (!inst.immichUrl || !namen.length) return new Map()
    const l = await Promise.all(namen.map(naam => {
      if (!perAlbum.has(naam)) { if (perAlbum.size >= 500) perAlbum.clear(); perAlbum.set(naam, maakAlbum(naam)) }
      return perAlbum.get(naam)()
    }))
    return l.some(Boolean) ? new Map(l.flatMap(x => x ? [...x.waarde] : [])) : null
  }

  const los = maakLosser({
    map: `${inst.gegevens}/los`, ffmpeg: inst.ffmpeg,
    haalFoto: async id => eigen.lijst.has(id) ? eigen.lees(id) : Buffer.from(await (await immich(`/assets/${id}/thumbnail?size=preview`)).arrayBuffer()),
  })

  const maakWeer = () => onthoud('Weer', async () => {
    const w = await (await vraag(inst.homeyUrl + '/api/manager/weather/weather', { headers: { authorization: `Bearer ${inst.homeySleutel}` } })).json()
    if (!Number.isFinite(w.temperatureCelsius)) throw new Error('geen temperatuur in het antwoord')
    // De voorspelling zelf staat in de eenheid van de gebruiker, en noemt ook 's avonds vaak een dagicoon.
    const l = (await locatie())?.waarde, graden = g => Math.round(/F/.test(w.temperatureUnits) ? (g - 32) / 1.8 : g), dag = t => new Date(t).toLocaleDateString('sv')
    const beeld = (id, t) => { const b = weerbeeld(id), z = b === 'zon' && l && zontijden(l, t); return z && (t < z.op || t > z.onder) ? 'maan' : b }
    const lijst = (x, ...velden) => (Array.isArray(x) ? x : []).filter(f => ['time', ...velden].every(v => Number.isFinite(f?.[v])))
    return {
      graden: Math.round(w.temperatureCelsius), tekst: w.state ?? '', beeld: weerbeeld(w.iconId),
      uren: lijst(w.forecastHourly, 'temperature').map(f => ({ tijd: f.time * 1000, uur: new Date(f.time * 1000).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }), graden: graden(f.temperature), beeld: beeld(f.iconId, f.time * 1000) })),
      dagen: lijst([{ ...w, time: nu() / 1000 }, ...lijst(w.forecast).filter(f => dag(f.time * 1000) > dag(nu()))], 'temperatureMin', 'temperatureMax')
        .map(f => ({ dag: dag(f.time * 1000), min: graden(f.temperatureMin), max: graden(f.temperatureMax), beeld: weerbeeld(f.iconId) })),
    }
  })
  const maakLocatie = () => onthoud('Locatie', async () => {
    const { value } = await (await vraag(inst.homeyUrl + '/api/manager/geolocation/option/location', { headers: { authorization: `Bearer ${inst.homeySleutel}` } })).json()
    if (!Number.isFinite(value?.latitude) || !Number.isFinite(value?.longitude)) throw new Error('geen locatie in het antwoord')
    return value
  })
  /** Alleen bij een dynamisch contract dat in Homey is ingesteld, en als de sleutel Energie mag lezen. */
  const maakPrijs = () => {
    const dagen = new Map()
    const lees = pad => haal(`${inst.homeyUrl}/api/manager/energy/price/electricity/${pad}`, { headers: { authorization: `Bearer ${inst.homeySleutel}` }, signal: AbortSignal.timeout(WACHTTIJD) })
    return onthoud('Stroomprijs', async () => {
      const soort = await lees('type')
      if (soort.status === 403 || soort.status === 404) return null // zonder het recht, of een oudere Homey
      if (!soort.ok) throw new Error(`gaf ${soort.status}`)
      if (!/dynamic/.test(await soort.text())) return null
      const op = [0, 1].map(n => { const d = new Date(nu()); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv') })
      for (const d of dagen.keys()) if (!op.includes(d)) dagen.delete(d)
      // De prijzen van morgen komen pas in de middag; wat er is hoeft niet opnieuw.
      for (const d of op) if (!dagen.has(d)) { const r = await lees(`dynamic?date=${d}`), x = r.ok ? await r.json() : null; if (leesPrijzen([x])) dagen.set(d, x); else if (d === op[0]) throw new Error(`gaf ${r.status}, zonder prijzen voor vandaag`) }
      return leesPrijzen([...dagen.values()])
    })
  }
  /** Alleen de tijden gaan naar het scherm; de locatie blijft hier. Null als Homey ze niet geeft. */
  const zon = async () => { const l = inst.homeyUrl && await locatie(); return l && zontijden(l.waarde, nu()) }

  // Een iCal-link is zelf een sleutel: hij mag nooit in een foutmelding of antwoord staan.
  const maakAgendas = () => [...inst.agendas.map((adres, i) => onthoud(`Agenda ${i + 1}`, async () => {
    const r = await haal(adres, { signal: AbortSignal.timeout(WACHTTIJD) }).catch(e => { throw new Error(`niet bereikt (${e.cause?.code ?? e.name})`) })
    if (!r.ok) throw new Error(`gaf ${r.status}`)
    return leesAgenda(await leesHooguit(r, MAX_ICAL))
  })), ...koppel.data.accounts.flatMap(({ id, soort, agendas }) => agendas.filter(g => g.aan).map(g => onthoud(`Agenda van ${soort}`, () =>
    accounts.afspraken(koppel.data.accounts.find(a => a.id === id), g))))]
  const accounts = maakAccounts({
    haal, nu, lees: r => leesHooguit(r, MAX_ICAL), inlogdienst: inst.inlogdienst, microsoft: inst.microsoft,
    bewaar: (id, sleutel) => koppel.bewaar({ ...koppel.data, accounts: koppel.data.accounts.map(a => a.id === id ? { ...a, sleutel } : a) }),
  })
  // Na een andere koppeling opnieuw gemaakt: zo kan een antwoord dat nog onderweg is niet bij de nieuwe terechtkomen.
  let weer = maakWeer(), locatie = maakLocatie(), agendas = maakAgendas(), prijs = maakPrijs()

  async function leesHooguit(r, max) {
    let tekst = ''
    const lezer = new TextDecoder()
    for await (const deel of r.body) if ((tekst += lezer.decode(deel, { stream: true })).length > max) throw new Error('te groot')
    return tekst
  }

  /** Probeert een koppeling en zet de naam van een agenda in `uit`. Geeft een melding als hij niet werkt; adres, sleutel en antwoord blijven hier. */
  async function probeer(soort, adres, sleutel, uit) {
    const wat = { homey: 'Homey', immich: 'Immich', agenda: 'De agenda' }[soort]
    // Nooit een omleiding volgen met een sleutel erbij: die kan naar een ander adres gaan.
    const haalOp = pad => haal(adres + pad, soort === 'agenda' ? { signal: AbortSignal.timeout(WACHTTIJD) } : {
      redirect: 'error', signal: AbortSignal.timeout(WACHTTIJD), headers: soort === 'homey' ? { authorization: `Bearer ${sleutel}` } : { 'x-api-key': sleutel },
    })
    for (const pad of { homey: ['/api/manager/zones/zone', '/api/manager/devices/device'], immich: ['/api/albums'], agenda: [''] }[soort]) {
      let r
      try { r = await haalOp(pad) } catch { return `${wat} is niet bereikt. Controleer het adres.` }
      if (r.status === 401 || r.status === 403) return soort === 'agenda' ? 'Deze link vraagt om inloggen. Gebruik de geheime iCal-link.' : `${wat} weigert deze sleutel. Controleer de sleutel en zijn rechten.`
      try {
        if (!r.ok) throw new Error()
        const tekst = await leesHooguit(r, MAX_ICAL * 2)
        const goed = soort === 'agenda' ? leesAgenda(tekst) : JSON.parse(tekst)
        if (soort !== 'agenda' && (soort === 'immich') !== Array.isArray(goed)) throw new Error()
        uit.naam = goed.naam
      } catch { return soort === 'agenda' ? 'Achter deze link zit geen agenda.' : `Op dit adres antwoordt geen ${wat}.` }
    }
    return null
  }

  async function neemOver(soort, nieuw) {
    koppel.bewaar(nieuw)
    zetBronnen()
    if (soort === 'immich') perAlbum = new Map()
    if (soort === 'agenda') agendas = maakAgendas()
    if (soort === 'homey') { weer = maakWeer(); locatie = maakLocatie(); prijs = maakPrijs(); await homey?.opnieuw(Boolean(inst.homeyUrl)) }
  }

  // Zonder TOEGESTANE_IPS komt een scherm binnen met de pincode, en houdt het daarna een eigen sleutel.
  const metPin = !inst.ips.length, GEEN_BEGIN = 'Er is al iets gekoppeld, maar er is nog geen pincode. Stel er een in met de opdracht uit de handleiding, bij Pincode vergeten.'
  const houdToe = (res, sleutel) => res.appendHeader('set-cookie', `scherm=${sleutel}; Path=/; Max-Age=34560000; HttpOnly; SameSite=Lax`)
  if (koppel.data.tijdzone) zetTijdzone(koppel.data.tijdzone)
  const magPin = beheer => beheer || !(koppel.data.pin || inst.homeyUrl || inst.immichUrl || inst.agendas.length || koppel.data.accounts.length || eigen.lijst.size)
  const koppelStand = beheer => ({ pin: Boolean(koppel.data.pin), magPin: magPin(beheer), beheer, homey: Boolean(inst.homeyUrl), immich: Boolean(inst.immichUrl), fotos: eigen.lijst.size, agendas: agendas.length, ...koppel.stand })

  /** Klopt de pincode? Zo niet, dan is het antwoord al gegeven. */
  function pinGoed(pin, stop) {
    const uitslag = koppel.pinKlopt(pin)
    if (uitslag !== 'goed') stop(uitslag === 'dicht' ? 429 : 403, uitslag === 'dicht' ? 'Te vaak fout. Probeer het over een kwartier opnieuw.' : 'Deze pincode klopt niet')
    return uitslag === 'goed'
  }

  /** Het scherm vraagt met de pincode een QR-code. */
  function maakCode(req, { pin, nieuw }, beheer, { stop, json }) {
    if (typeof pin !== 'string' || !/^\d{4,8}$/.test(pin)) return stop(400, 'Een pincode heeft 4 tot 8 cijfers')
    if (nieuw || !koppel.data.pin) {
      if (!magPin(beheer)) return stop(403, 'De eerste pincode kies je op een beheeradres (BEHEER_IPS)')
      koppel.zetPin(pin)
    } else if (!pinGoed(pin, stop)) return
    const adres = telefoonAdres(req.headers.host)
    if (!adres) return stop(500, 'Deze server heeft geen adres in het thuisnetwerk')
    const link = `http://${adres}/telefoon`
    return json({ qr: qrTekening(`${link}#${koppel.nieuweCode().waarde}`), link, ...koppelStand(beheer) })
  }

  /** Opnieuw inloggen bij hetzelfde account vervangt het, met behoud van wat er aan en uit stond. */
  async function zetAccount(nieuw) {
    const oud = koppel.data.accounts.find(a => a.soort === nieuw.soort && a.naam === nieuw.naam)
    if (!oud && koppel.data.accounts.length >= MAX_ACCOUNTS) throw new Melding(`Er passen hoogstens ${MAX_ACCOUNTS} accounts op`)
    if (oud) { accounts.vergeet(oud.id); nieuw.agendas = nieuw.agendas.map(g => ({ ...g, aan: oud.agendas.find(o => o.id === g.id)?.aan ?? g.aan })) }
    await neemOver('agenda', { ...koppel.data, accounts: [...koppel.data.accounts.filter(a => a !== oud), nieuw] })
  }

  /** Alles wat de telefoon kan: beginnen, toevoegen, weghalen en klaar. Een beheeradres mag dit zonder code: daar kun je ook een nieuwe pincode kiezen. Een bewaarde sleutel komt nooit terug. */
  let zoekt = null // twee telefoons tegelijk: samen één zoektocht
  async function telefoon(req, pad, v, beheer, { stop, json }) {
    const ip = req.socket.remoteAddress
    const lijst = async extra => {
      const { homey: h, immich: i, agendas: a } = koppel.data
      return json({
        ...extra, thema: keuzes.thema, zon: keuzes.thema === 'automatisch' ? await zon() : null,
        homey: h ? 'hier' : inst.homeyUrl ? 'env' : null, immich: i ? 'hier' : inst.immichUrl ? 'env' : null,
        fotos: [...eigen.lijst.keys()],
        google: Boolean(inst.inlogdienst), microsoft: Boolean(inst.microsoft),
        accounts: koppel.data.accounts.map(({ id, soort, naam, agendas }) => ({ id, soort, naam, verlopen: accounts.verlopen.has(id), agendas: agendas.map(({ id, naam, aan }) => ({ id, naam, aan })) })),
        agendas: [...uitEnv.agendas.map((_, n) => ({ naam: `Agenda ${n + 1}` })), ...a.map(({ id, naam }) => ({ id, naam }))],
      })
    }
    if (pad === '/api/koppel/begin') {
      const s = koppel.begin(v.code, ip)
      return s ? lijst({ sleutel: s.sleutel }) : stop(403, 'Deze code is verlopen of al gebruikt. Maak op het scherm een nieuwe.')
    }
    const mag = () => beheer || koppel.magKoppelen(v.sessie, ip)
    const verlopen = () => stop(401, 'De tijd is om. Maak op het scherm een nieuwe code.')
    if (!mag()) return verlopen()
    if (pad === '/api/koppel/lijst') return lijst()
    if (pad === '/api/koppel/zoek') return json({ gevonden: await (zoekt ??= zoekHomey(telefoonAdres(req.headers.host), haal).finally(() => { zoekt = null })) })
    if (pad === '/api/koppel/klaar') { koppel.klaar(); return json({ klaar: true }) }
    if (pad === '/api/koppel/login') {
      const { soort } = v
      if (soort === 'google' && inst.inlogdienst) return json({ link: accounts.googleLink(req.headers.host) })
      try {
        let nieuw
        if (soort === 'apple') {
          const naam = typeof v.adres === 'string' ? v.adres.trim() : '', sleutel = typeof v.sleutel === 'string' ? v.sleutel.trim() : ''
          if (!/^[^\s:@]+@[^\s:@]+$/.test(naam) || naam.length > 200) return stop(400, 'Vul het e-mailadres van je Apple-account in')
          if (!APPWACHTWOORD.test(sleutel)) return stop(400, 'Dit is geen app-wachtwoord. Het ziet eruit als abcd-efgh-ijkl-mnop.')
          nieuw = await accounts.apple(naam, sleutel)
        } else if (soort === 'microsoft' && inst.microsoft) {
          if (!v.klaar) return json(await accounts.microsoftBegin())
          nieuw = await accounts.microsoftKlaar()
          if (!nieuw) return json({ wacht: true })
        } else return stop(400, 'Onbekende koppeling')
        if (!mag()) return verlopen()
        await zetAccount(nieuw)
        return lijst()
      } catch (e) {
        if (!(e instanceof Melding)) console.error(`Inloggen bij ${soort} mislukt:`, e.message)
        return stop(422, e instanceof Melding ? e.message : 'Dat is niet gelukt. Probeer het zo nog eens.')
      }
    }
    if (pad === '/api/koppel/vink' || (pad === '/api/koppel/weg' && v.soort === 'account')) {
      const a = koppel.data.accounts.find(a => a.id === v.id), rest = koppel.data.accounts.filter(x => x !== a)
      if (!a) return stop(404, 'Dit account staat er niet meer')
      if (pad.endsWith('weg')) accounts.vergeet(a.id)
      await neemOver('agenda', { ...koppel.data, accounts: pad.endsWith('weg') ? rest : koppel.data.accounts.map(x => x === a ? { ...a, agendas: a.agendas.map(g => g.id === v.agenda ? { ...g, aan: v.aan === true } : g) } : x) })
      return lijst()
    }
    if (pad === '/api/koppel/foto') {
      if (eigen.lijst.size >= MAX_FOTOS) return stop(422, `Er passen hoogstens ${MAX_FOTOS} foto's op`)
      if (typeof v.foto !== 'string' || !eigen.voegToe(Buffer.from(v.foto, 'base64'))) return stop(422, 'Dit is geen foto')
      return lijst()
    }
    if (pad === '/api/koppel/weg' && v.soort === 'foto') return eigen.haalWeg(v.id) ? lijst() : stop(404, 'Deze foto staat er niet meer')
    if (!['homey', 'immich', 'agenda'].includes(v.soort)) return stop(400, 'Onbekende koppeling')
    if (pad === '/api/koppel/weg') {
      await neemOver(v.soort, v.soort === 'agenda' ? { ...koppel.data, agendas: koppel.data.agendas.filter(a => a.id !== v.id) } : { ...koppel.data, [v.soort]: null })
      return lijst()
    }
    if (pad !== '/api/koppel/bewaar') return stop(404, 'Niet gevonden')
    const agenda = v.soort === 'agenda', adres = bronAdres(v.adres, agenda), sleutel = typeof v.sleutel === 'string' ? v.sleutel.trim() : '', uit = {}
    if (!adres) return stop(400, agenda ? 'Dit is geen link. Hij begint met https:// of webcal://' : 'Dit is geen adres, bijvoorbeeld 192.168.1.20')
    if (!agenda && !/^[\x21-\x7e]{1,4000}$/.test(sleutel)) return stop(400, 'Plak de hele sleutel, zonder spaties')
    const vol = () => agenda && (inst.agendas.includes(adres) ? 'Deze agenda staat er al' : koppel.data.agendas.length >= MAX_AGENDAS ? `Er passen hoogstens ${MAX_AGENDAS} agenda's op` : null)
    const melding = vol() || await probeer(v.soort, adres, sleutel, uit) || vol()
    if (melding) return stop(422, melding)
    if (!mag()) return verlopen() // de proef kan langer duren dan de tijd die er nog was
    await neemOver(v.soort, agenda ? { ...koppel.data, agendas: [...koppel.data.agendas, { id: randomUUID(), naam: uit.naam || `Agenda ${inst.agendas.length + 1}`, adres }] } : { ...koppel.data, [v.soort]: { adres, sleutel } })
    return lijst()
  }

  // De tellers worden elke minuut gelezen, ook als niemand kijkt: Homey geeft geen verbruik per uur door.
  const energie = maakEnergie(inst.gegevens, nu), meet = () => { if (homey?.bereikt) energie.meet(stroomNu(homey.huis).meters) }
  const berichten = maakBerichten(inst.gegevens, nu)
  const getoond = () => homey.huis.apparaten.filter(a => !keuzes.huis.weg.includes(a.id))
  const loop = volgApparaten(a => berichten.zet(a.naam, true), a => berichten.lijst.filter(b => b.klaar && b.tekst === a.naam).forEach(b => berichten.gezien(b.id)), nu)
  const luchtwacht = maakLuchtwacht(nu), lucht = () => luchtPerKamer(homey.huis.lucht.filter(a => !keuzes.huis.weg.includes(`lucht-${a.id}`)), homey.huis.plaatsen, nu())
  // Elke minuut ook de schermen: een bericht van een dag oud verdwijnt dan, en "nog 25 min" loopt af.
  const meting = setInterval(() => { meet(); if (homey?.bereikt) { loop.kijk(getoond()); luchtwacht.kijk(lucht()); prijs() } vertel() }, inst.minuut ?? 60_000).unref()
  const plekNamen = () => new Map(homey.huis.plaatsen.map(p => [p.id, p.naam]))

  const teZien = () => homey.huis.mensen.filter(m => !keuzes.huis.weg.includes(m.id))
  /** Stuurt steeds het hele beeld van een plek: klein genoeg, en na een onderbreking klopt alles vanzelf weer. */
  function volg(plek, metMensen, metBeweging, bij, res) {
    let wacht = null, vorige = ''
    const stuur = () => {
      wacht = null
      const zones = plekNamen()
      const tekst = JSON.stringify({
        gekoppeld: Boolean(inst.homeyUrl), bereikt: homey.bereikt, fouten: homey.fouten, leeg: homey.huis.leeg, bel: bel && { ...bel, ding: kaart(homey.huis.dingen.get(bel.id) ?? gebeld.ding, plek, zones) }, berichten: berichten.lijst, apparaten: loop.bezig(getoond()), lucht: luchtwacht.toon(lucht()), prijs: Boolean(prijsdelen(prijs.nu()?.uren ?? [], nu())),
        // Alleen of er iemand is, niet welke sensor het ziet.
        iemand: bij.length ? iemandBij(homey.huis, bij) : undefined,
        // Wie er thuis is gaat alleen naar een scherm dat het toont.
        kanMensen: teZien().length > 0, mensen: metMensen ? teZien().map(({ foto, ...m }) => ({ ...m, foto: Boolean(foto) })) : undefined, thuis: (Object.hasOwn(keuzes.plaatsen, plek ?? '') && keuzes.plaatsen[plek].thuis) || [], thuisUit: keuzes.thuisUit, thuisCamera: keuzes.thuisCamera, plek: homey.huis.plaatsen.find(p => p.id === plek) ?? null,
        plaatsen: homey.huis.plaatsen, // Een meter die even weg is houdt zijn scherm zolang er een grafiek is.
        // Waar iemand loopt gaat net als wie er thuis is alleen naar een scherm dat het toont.
        dingen: opPlek(homey.huis, plek, keuzes).filter(d => d.soort !== 'beweging' || metBeweging).filter(d => d.soort !== 'stroom' || d.beschikbaar || energie.heeft()).map(d => d.soort === 'stroom' ? { id: d.id, soort: d.soort, naam: d.naam, waar: '', beschikbaar: d.beschikbaar, waarden: {}, opties: {} } : kaart(d, plek, zones)),
      })
      if (tekst !== vorige) res.write(`data: {"nu":${Date.now()},${(vorige = tekst).slice(1)}\n\n`) // `nu`: de klok van een lijstje loopt vaak niet gelijk
    }
    const straks = () => { wacht ??= setTimeout(stuur, 50) }
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' })
    stuur()
    volgers.add(straks)
    const weg = homey.luister(straks), hartslag = setInterval(() => res.write('event: hart\ndata:\n\n'), 20_000)
    res.on('close', () => { weg(); volgers.delete(straks); clearInterval(hartslag); clearTimeout(wacht) })
  }
  const volgers = new Set(), vertel = () => { for (const straks of volgers) straks() }

  let bel = null, belKlaar = null, gebeld = null
  /** Deze camera, als een scherm hem mag bekijken: omdat hij aangevinkt is, of omdat er net bij wordt gebeld. */
  const teBekijken = id => homey?.bereikt && (opPlek(homey.huis, null, keuzes).find(d => d.id === id) ?? (gebeld?.ding.id === id && nu() < gebeld.tot ? homey.huis.dingen.get(id) : undefined))
  /** Komt dit verzoek van Homey, met de sleutel uit de link? Zo niet, dan is het antwoord al gegeven. */
  function vanHomey(req, wat, goed, stop) {
    const ip = req.socket.remoteAddress ?? '', thuis = inst.homeyUrl && new URL(inst.homeyUrl).hostname
    // Heeft Homey een naam, of is er geen IP-lijst (Docker Desktop verbergt het adres), dan is de sleutel samen met het eigen netwerk de grens.
    if (!thuis || !(isIP(thuis) && !metPin ? ipToegestaan(ip, [thuis]) : thuisadres(ip))) { console.error(`${wat} geweigerd: komt niet van het adres van Homey`); return stop(403, 'Geen toegang') }
    if (!goed) { console.error(`${wat} geweigerd: verkeerde sleutel`); return stop(403, 'Geen toegang') }
    if (req.method !== 'POST') return stop(405, 'Kies POST')
    return true
  }
  /** Een flow in Homey zet een tekst op de schermen. */
  async function bericht(req, sleutel, stop) {
    const goed = Boolean(koppel.data.bericht) && sleutel === koppel.data.bericht
    if (goed && req.method === 'GET' && thuisadres(req.socket.remoteAddress)) return 'uitleg'
    if (!vanHomey(req, 'Bericht', goed, stop)) return
    const tekst = await leesTekst(req, 10_000)
    if (!berichten.zet(tekst ?? '')) return stop(400, 'Typ je bericht bij Body')
    vertel()
    return stop(200, 'Het bericht staat op de schermen')
  }
  /** Een flow in Homey zegt dat er wordt aangebeld. Kan alleen een camera op de schermen tonen, verder niets. Die hoeft niet aangevinkt te zijn: dat gaat over het menu. */
  function aanbellen(req, sleutel, camera, stop) {
    if (!vanHomey(req, 'Aanbellen', Boolean(koppel.data.bel) && sleutel === koppel.data.bel, stop)) return
    const ding = homey.huis.dingen.get(camera)
    if (!ding?.video) { console.error('Aanbellen mislukt: Homey kent de camera uit de link niet'); return stop(404, 'Deze camera bestaat niet') }
    gebeld = { ding, tot: nu() + BELKIJKEN }
    const zet = b => { bel = b; vertel() }
    clearTimeout(belKlaar)
    belKlaar = setTimeout(zet, BELTIJD, null).unref()
    zet({ id: camera, nr: (bel?.nr ?? nu()) + 1 })
    return stop(200, 'Er wordt aangebeld')
  }

  async function leesTekst(req, max) {
    let tekst = ''
    for await (const deel of req.setEncoding('utf8')) if (tekst.length <= max) tekst += deel // wat te lang is wel uitlezen, anders komt het antwoord niet aan
    return tekst.length > max ? null : tekst
  }
  async function leesJson(req, max) {
    try { return JSON.parse(await leesTekst(req, max)) } catch { return null }
  }

  async function verander(req, res, pad, beheer, magInstellen, { stop, json, zetSlot }) {
    // Een andere website in de browser van een toegestaan apparaat mag hier niets kunnen.
    if (req.headers.origin !== `http://${req.headers.host}` || req.headers['content-type'] !== 'application/json') return stop(403, 'Geen toegang')
    const vraag = await leesJson(req, pad === '/api/koppel/foto' ? MAX_UPLOAD : 200_000)
    if (!vraag || typeof vraag !== 'object') return stop(400, 'Onleesbaar verzoek')
    if (pad === '/api/begin') {
      if (!metPin) return stop(404, 'Niet gevonden')
      if (typeof vraag.pin !== 'string' || !/^\d{4,8}$/.test(vraag.pin)) return stop(400, 'Een pincode heeft 4 tot 8 cijfers')
      if (koppel.data.pin) { if (!pinGoed(vraag.pin, stop)) return } else {
        if (!magPin(beheer)) return stop(403, GEEN_BEGIN)
        koppel.zetPin(vraag.pin)
        if (zetTijdzone(vraag.tijdzone)) koppel.bewaar({ ...koppel.data, tijdzone: vraag.tijdzone })
      }
      houdToe(res, koppel.laatToe())
      return json({ klaar: true })
    }
    if (pad === '/api/slot') {
      if (typeof vraag.pin !== 'string' || !/^\d{4,8}$/.test(vraag.pin)) return stop(400, 'Een pincode heeft 4 tot 8 cijfers')
      if (!koppel.data.pin) return stop(403, 'Er is nog geen pincode')
      if (!pinGoed(vraag.pin, stop)) return
      zetSlot(koppel.slotOpen(req.socket.remoteAddress))
      return json({ klaar: true })
    }
    if (pad === '/api/instellingen') {
      if (!magInstellen) return stop(403, OP_SLOT)
      const nieuw = controleerKeuzes(vraag)
      if (!nieuw) return stop(400, 'Ongeldige instelling')
      await bewaar(nieuw)
      vertel()
      return json({ klaar: true })
    }
    if (pad === '/api/koppelen') return maakCode(req, vraag, beheer, { stop, json })
    if (pad.startsWith('/api/koppel/')) return telefoon(req, pad, vraag, beheer, { stop, json })
    if (pad === '/api/bel') {
      if (!magInstellen) return stop(403, OP_SLOT)
      const adres = telefoonAdres(req.headers.host)
      return adres ? json({ link: `http://${adres}/aanbellen/${koppel.belSleutel()}/` }) : stop(500, 'Deze server heeft geen adres in het thuisnetwerk')
    }
    if (pad === '/api/bericht') {
      if (!magInstellen) return stop(403, OP_SLOT)
      const adres = telefoonAdres(req.headers.host), link = `http://${adres}/bericht/${koppel.berichtSleutel()}`
      if (!adres) return stop(500, 'Deze server heeft geen adres in het thuisnetwerk')
      if (typeof vraag.proef === 'string' && berichten.zet(vraag.proef)) vertel()
      return json({ link, qr: qrTekening(link) })
    }
    if (pad === '/api/gezien') { berichten.gezien(vraag.id); vertel(); return json({ klaar: true }) }
    if (!homey?.bereikt) return stop(503, 'Homey is niet bereikbaar')
    const dingen = opPlek(homey.huis, vraag.plek, keuzes)
    try {
      if (pad === '/api/opdracht') {
        const ding = toegestaan(dingen, vraag)
        if (!ding) return stop(403, 'Dit kan niet op deze plek')
        await homey.doe(ding, vraag.stand, vraag.waarde)
        return json({ klaar: true })
      }
      if (pad === '/api/video') {
        const ding = teBekijken(vraag.id)
        if (ding?.video?.type !== 'webrtc' || typeof vraag.offer !== 'string') return stop(403, 'Deze camera staat niet aan')
        return json({ antwoord: await homey.videoAntwoord(ding, vraag.offer) })
      }
    } catch (e) {
      console.error('Opdracht aan Homey mislukt:', e.message)
      return stop(502, 'Homey kon dit niet uitvoeren')
    }
    return stop(404, 'Niet gevonden')
  }

  async function antwoord(req, res) {
    const stop = (code, tekst) => { res.writeHead(code, { 'content-type': 'text/plain; charset=utf-8' }).end(tekst) }
    const json = inhoud => { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(inhoud)) }

    const stuurPlaatje = async (adres, bewaren) => {
      if (!/^\/api\/image\/[\w-]+$/.test(adres || '')) return stop(404, 'Geen plaatje')
      const r = await vraag(inst.homeyUrl + adres, { headers: { authorization: `Bearer ${inst.homeySleutel}` } }).catch(() => null)
      if (!r?.headers.get('content-type')?.startsWith('image/')) return stop(404, 'Geen plaatje')
      res.writeHead(200, { 'content-type': r.headers.get('content-type'), 'cache-control': bewaren })
      return geefDoor(r, res)
    }

    /** Het icoon dat een apparaat in Homey heeft. Tekeningen met veel details zijn op het scherm een zware vlek: dan het gewone icoon. */
    const stuurIcoon = async adres => {
      if (!/^\/api\/icon\/[\w-]+$/.test(adres || '')) return stop(404, 'Geen icoon')
      const r = await vraag(inst.homeyUrl + adres, { headers: { authorization: `Bearer ${inst.homeySleutel}` } }).catch(() => null)
      const svg = r?.headers.get('content-type')?.startsWith('image/svg+xml') ? Buffer.from(await r.arrayBuffer().catch(() => [])) : null
      if (!svg?.length || svg.length > 100_000) return stop(404, 'Geen icoon')
      // Een SVG kan code bevatten; los geopend mag die niets.
      res.writeHead(200, { 'content-type': 'image/svg+xml', 'cache-control': 'private, max-age=86400', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" }).end(svg)
    }

    /** Profielfoto's staan bij Athom, de maker van Homey. Alleen daar halen we ze op, en zonder sleutel. */
    const stuurGezicht = async adres => {
      const u = URL.canParse(adres) ? new URL(adres) : null
      if (u?.protocol !== 'https:' || !/(^|\.)athom\.com$/.test(u.hostname)) return stop(404, 'Geen foto')
      const r = await vraag(adres).catch(() => null), soort = r?.headers.get('content-type') ?? ''
      if (!/^image\/(png|jpeg|webp)$/.test(soort)) return stop(404, 'Geen foto')
      res.writeHead(200, { 'content-type': soort, 'cache-control': 'private, max-age=3600' })
      return geefDoor(r, res)
    }

    // Alleen het echte adres van de verbinding telt; X-Forwarded-For kan iedereen invullen.
    const beheer = ipToegestaan(req.socket.remoteAddress, inst.beheerIps ?? [])
    const pad = req.url.split('?')[0]
    // Een telefoon staat niet op de lijst. Alleen zolang er een koppelcode loopt, en alleen voor het koppelen, mag hij erbij.
    const alsTelefoon = () => koppel.stand.code && thuisadres(req.socket.remoteAddress) && (req.method === 'GET' ? VOOR_TELEFOON.includes(pad) || EIGEN_FOTO.test(pad) : req.method === 'POST' && pad.startsWith('/api/koppel/'))
    const [, belSleutel, belCamera] = pad.match(/^\/aanbellen\/([\w-]+)\/([\w-]+)$/) ?? []
    if (belCamera && homey) return aanbellen(req, belSleutel, belCamera, stop)
    const [, berichtSleutel] = pad.match(/^\/bericht\/([\w-]+)$/) ?? []
    if (berichtSleutel && homey) {
      if (await bericht(req, berichtSleutel, stop) !== 'uitleg') return
      // Een flow maak je op je telefoon. Die scant de QR-code en krijgt de link hier om te kopiëren; wie hem opent heeft hem al.
      const taal = kiesTaal((req.headers['accept-language'] ?? '').split(',')), woorden = taal === 'nl' ? {} : (await import(`./public/talen/${taal}.js`)).default
      const link = `http://${req.headers.host}${pad}`.replace(/[<&]/g, '')
      res.writeHead(200, { 'content-type': SOORT.html, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'" })
      return res.end(`<!doctype html><html lang="${taal}"><meta name="viewport" content="width=device-width"><title>HomeyView</title><style>body{margin:2rem 1.5rem;font:1.1rem/1.5 system-ui;background:#14121f;color:#fff}textarea{box-sizing:border-box;width:100%;padding:1rem;border:0;border-radius:1rem;font:inherit;background:#2b2938;color:#fff}</style><p>${vertaal(woorden, taal, BERICHTUITLEG)}</p><textarea readonly rows="4">${link}</textarea></html>`)
    }
    const sleutel = metPin && thuisadres(req.socket.remoteAddress) ? req.headers.cookie?.match(/(?:^|; )scherm=([\w-]+)/)?.[1] : null, bekend = koppel.kentScherm(sleutel)
    const binnen = beheer || bekend || ipToegestaan(req.socket.remoteAddress, inst.ips), nieuw = !binnen && !alsTelefoon()
    if (nieuw && !(metPin && thuisadres(req.socket.remoteAddress))) return stop(403, 'Geen toegang')
    // Alleen via een IP-adres: zo kan een website niet onder een eigen naam bij deze server komen (DNS-rebinding).
    const naam = (req.headers.host ?? '').replace(/:\d+$/, '').replace(/^\[(.*)\]$/, '$1')
    // Op de Raspberry Pi is er een naam om hem te vinden. Daarna telt het IP-adres, want een oud scherm en de QR-code kunnen niets met .local.
    if (inst.naam && req.method === 'GET' && naam.toLowerCase() === inst.naam.toLowerCase()) {
      const hier = req.socket.localAddress?.replace(/^::ffff:/, ''), poort = req.headers.host.match(/:\d+$/)?.[0] ?? ''
      const adres = isIP(hier) === 4 ? hier + poort : telefoonAdres(`localhost${poort}`)
      if (adres) return res.writeHead(302, { location: `http://${adres}${pad}`, 'cache-control': 'no-store' }).end()
    }
    if (naam !== 'localhost' && !isIP(naam)) return stop(403, 'Open deze pagina met het IP-adres van de server')
    if (nieuw && req.method === 'GET' && ['/', '/instellingen', '/koppelen', '/telefoon'].includes(pad)) return res.writeHead(303, { location: '/begin', 'cache-control': 'no-store' }).end()
    if (nieuw && !VOOR_NIEUW.includes(pad)) return stop(403, 'Geen toegang')
    res.setHeader('x-content-type-options', 'nosniff')
    res.setHeader('content-security-policy', "default-src 'self'; img-src 'self' blob:") // blob: de vervaagde achtergrond die een scherm zelf maakt
    res.setHeader('x-frame-options', 'SAMEORIGIN')
    // De pincode opent alleen de instellingen. Koppelen en een nieuwe pincode kiezen horen daar niet bij.
    const slot = req.headers.cookie?.match(/(?:^|; )slot=([\w-]+)/)?.[1], magInstellen = beheer || koppel.slotIsOpen(slot, req.socket.remoteAddress)
    const zetSlot = s => res.setHeader('set-cookie', `slot=${s}; Path=/; HttpOnly; SameSite=Strict`)
    if (req.method === 'POST') return verander(req, res, pad, beheer, magInstellen, { stop, json, zetSlot })
    if (req.method !== 'GET') return stop(405, 'Kan niet')
    if (pad === '/instellingen' && !magInstellen) return res.writeHead(303, { location: `/koppelen?slot${req.url.endsWith('?scherm') ? '' : '=huis'}`, 'cache-control': 'no-store' }).end()
    if (pad === '/api/instellingen' && !magInstellen) return stop(403, OP_SLOT)
    if (pad === '/' && slot) koppel.slotDicht(slot) // terug naar de foto's is weer op slot
    if (pad === '/' && bekend) houdToe(res, sleutel) // een browser bewaart een sleutel hoogstens 400 dagen
    if (pad === '/api/begin') return json({ pin: Boolean(koppel.data.pin), mag: metPin && magPin(beheer), binnen })

    if (pad === '/inloggen/google' && inst.inlogdienst) {
      const q = new URL(req.url, 'http://x').searchParams
      let mis = ''
      // Alleen wie hier net op Google tikte heeft de juiste state.
      try { await zetAccount(await accounts.googleKlaar(q.get('state'), q.get('code'))) } catch (e) { console.error('Inloggen bij google mislukt:', e.message); mis = '?mis' }
      return res.writeHead(303, { location: `/telefoon${mis}`, 'referrer-policy': 'no-referrer' }).end()
    }
    if (Object.hasOwn(BESTANDEN, pad)) {
      const naam = BESTANDEN[pad]
      let inhoud = await readFile(new URL(`public/${naam}`, import.meta.url))
      // Taal en regio staan al in de pagina: zo is er geen flits in een andere taal.
      if (naam.endsWith('.html')) {
        const taal = keuzes.taal ?? kiesTaal((req.headers['accept-language'] ?? '').split(','))
        inhoud = String(inhoud).replace('<html lang="nl">', `<html lang="${taal}" data-regio="${keuzes.regio ?? regioHier()}" data-stijl="${keuzes.stijl}" data-achtergrond="${keuzes.achtergrond}">`)
      }
      return res.writeHead(200, { 'content-type': SOORT[naam.split('.').pop()], 'cache-control': 'no-cache' }).end(inhoud)
    }
    if (pad === '/api/status') {
      const w = inst.homeyUrl ? await weer() : null
      const halen = agendas.map(a => a()) // alvast bijwerken, zodat het agendascherm meteen opent
      // Net gestart is er nog niets: even wachten, anders staat de volgende afspraak pas een minuut later op het scherm.
      if (agendas.some(a => !a.nu())) await Promise.race([Promise.all(halen), new Promise(klaar => setTimeout(klaar, 3000).unref())])
      return json({ versie: VERSIE, leeg: !inst.homeyUrl && !inst.immichUrl && !agendas.length && !eigen.lijst.size, fotos: eigen.versie, agenda: agendas.length > 0, straks: eerstvolgende(agendas.map(a => a.nu()), nu()), klok: keuzes.klok, stijl: keuzes.stijl, thema: keuzes.thema, achtergrond: keuzes.achtergrond, zon: await zon() || null, fotoSeconden: keuzes.fotoSeconden, nachtVan: keuzes.nachtVan, nachtTot: keuzes.nachtTot, tijdzone: Intl.DateTimeFormat().resolvedOptions().timeZone, weer: w && nu() - w.tijd < WEER_GELDIG ? w.waarde : null })
    }
    if (pad === '/api/agenda') {
      const maand = new URL(req.url, 'http://x').searchParams.get('maand') ?? undefined
      if (!agendas.length || (maand && !/^20\d\d-(0[1-9]|1[0-2])$/.test(maand))) return stop(404, 'Niet gevonden')
      return json({ ...maandAgenda((await Promise.all(agendas.map(a => a()))).map(a => a?.waarde), maand, nu()), inloggen: accounts.verlopen.size > 0 })
    }
    if (pad === '/api/energie') {
      if (!homey) return stop(404, 'Niet gevonden')
      meet()
      const { meters, ...stand } = stroomNu(homey.huis)
      prijs() // niet op wachten: de meter is belangrijker
      return json({ prijs: prijs.nu() ?? null, ...energie.overzicht(), ...stand, ...(!homey.bereikt && { w: null, zonW: null }), uur: new Date(nu()).getHours(), tijdzone: Intl.DateTimeFormat().resolvedOptions().timeZone })
    }
    if (pad === '/api/koppelen') return json(koppelStand(beheer))
    if (pad === '/api/huis') { const q = new URL(req.url, 'http://x').searchParams; return homey ? volg(q.get('plek'), q.has('mensen'), q.has('beweging'), q.get('bij')?.split(',').slice(0, 50) ?? [], res) : stop(503, 'Homey is niet ingesteld') }
    if (pad === '/api/instellingen') {
      if (inst.homeyUrl) await homey?.werkBij() // een net gemaakte flow moet meteen in de lijst staan
      const albums = inst.immichUrl ? await immich('/albums').then(r => r.json()).then(l => l.map(a => ({ naam: a.albumName, aantal: a.assetCount })).sort((a, b) => a.naam.localeCompare(b.naam)), () => null) : []
      const zones = homey && plekNamen()
      return json({
        zon: await zon(),
        keuzes, immich: Boolean(inst.immichUrl), eigenFotos: eigen.lijst.size, albums, mensen: (homey?.huis.mensen ?? []).map(({ id, naam }) => ({ id, naam })), bereikt: Boolean(homey?.bereikt), fouten: homey?.fouten ?? [], plaatsen: homey?.huis.plaatsen ?? [],
        vanzelf: Object.fromEntries((homey?.huis.plaatsen ?? []).map(p => [p.id, [...vanzelfOp(homey.huis, p.id)]])),
        dingen: [...(homey?.huis.dingen.values() ?? [])].map(d => ({ id: d.id, soort: d.soort, naam: d.naam, waar: zones.get(d.zone) ?? '', huis: Boolean(SOORTEN[d.soort].huis), vast: Boolean(SOORTEN[d.soort].vast), vanzelf: d.vanzelf, beschikbaar: d.beschikbaar, icoon: icoonAdres(d) })),
        apparaten: (homey?.huis.apparaten ?? []).map(a => ({ id: a.id, soort: 'apparaat', naam: a.naam, waar: zones.get(a.zone) ?? '', huis: true, vanzelf: true, icoon: icoonAdres(a) })),
        lucht: (homey?.huis.lucht ?? []).map(a => ({ id: `lucht-${a.id}`, soort: 'lucht', naam: a.naam, waar: zones.get(a.zone) ?? '', huis: true, vanzelf: true, icoon: icoonAdres(a) })),
      })
    }
    const [, speaker] = pad.match(/^\/hoes\/([\w-]+)$/) ?? []
    if (speaker) {
      return stuurPlaatje(homey?.huis.dingen.get(speaker)?.hoes, 'private, max-age=3600')
    }
    const [, wie] = pad.match(/^\/wie\/([\w-]+)$/) ?? []
    if (wie) return stuurGezicht(homey && teZien().find(m => m.id === wie)?.foto)
    const [, getekend] = pad.match(/^\/icoon\/([\w-]+)$/) ?? []
    if (getekend) return stuurIcoon((homey?.huis.dingen.get(getekend) ?? [...homey?.huis.apparaten ?? [], ...homey?.huis.lucht ?? []].find(a => a.id === getekend))?.icoon)
    const [, bekeken] = pad.match(/^\/camera\/([\w-]+)\/plaatje$/) ?? []
    if (bekeken) return stuurPlaatje(teBekijken(bekeken)?.plaatje, 'no-store')
    const [, camera] = pad.match(/^\/camera\/([\w-]+)$/) ?? []
    if (camera) {
      const ding = teBekijken(camera)
      if (!ding?.video || ding.video.type === 'webrtc') return stop(404, 'Deze camera staat niet aan')
      try {
        await stuurVideo(ding.id, await homey.videoAdres(ding), res, { programma: inst.ffmpeg, hardware: inst.videoHardware, stilte: inst.stilte })
      } catch (e) {
        console.error('Camera mislukt:', e.message)
        stop(502, 'Geen beeld van deze camera')
      }
      return
    }
    const [, id, soort] = pad.match(/^\/foto\/([\w-]+)\/?(klein|los)?$/) ?? []
    if (pad !== '/api/fotos' && !id) return stop(404, 'Niet gevonden')
    const zelf = eigen.lijst.get(id)
    if (zelf && soort !== 'los') {
      const jpeg = await eigen.lees(id).catch(() => null)
      if (!jpeg) return stop(404, 'Niet gevonden')
      return res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=86400' }).end(jpeg)
    }
    // Eigen foto's blijven te zien als Immich weg is.
    if (!id) {
      const vraag = new URL(req.url, 'http://x').searchParams, albums = vraag.has('album') ? [...new Set(vraag.getAll('album').filter(Boolean))] : keuzes.albums
      if (!namen(albums)) return stop(400, 'Onbekende keuze')
      const lijst = await fotosUit(albums)
      return lijst || eigen.lijst.size ? json([...eigen.lijst.values(), ...(lijst?.values() ?? [])]) : stop(503, 'Immich is nog niet bereikt')
    }
    // Alleen een foto uit een album dat een scherm toont.
    const inAlbum = () => [...perAlbum.values()].map(a => a.nu()?.get(id)).find(Boolean)
    const foto = zelf ?? inAlbum() ?? (await fotosUit(keuzes.albums) ? inAlbum() : null)
    if (foto === null) return stop(503, 'Immich is nog niet bereikt')
    if (!foto) return stop(404, 'Niet gevonden')
    if (soort === 'los') {
      const png = await los(foto).catch(e => { console.error('Losmaken mislukt:', e.message); return null })
      if (!png?.length) return res.writeHead(204, { 'cache-control': png ? 'private, max-age=86400' : 'no-store' }).end()
      return res.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'private, max-age=86400' }).end(png)
    }
    let r
    try {
      r = await immich(`/assets/${id}/thumbnail?size=${soort === 'klein' ? 'thumbnail' : 'preview'}`)
    } catch (e) {
      console.error('Foto ophalen mislukt:', e.message)
      return stop(502, 'Foto niet beschikbaar')
    }
    res.writeHead(200, { 'content-type': r.headers.get('content-type'), 'cache-control': 'private, max-age=86400' })
    await geefDoor(r, res)
  }

  const server = createServer((req, res) => antwoord(req, res).catch(e => {
    console.error('Verzoek mislukt:', e.message)
    if (res.headersSent) res.destroy()
    else res.writeHead(500).end()
  }))
  return server.on('close', () => clearInterval(meting))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let inst
  try { inst = leesInstellingen(process.env) } catch (e) { console.error(e.message); process.exit(1) }
  const { default: { HomeyAPI } } = await import('homey-api')
  const homey = maakHomey(() => HomeyAPI.createLocalAPI({ address: inst.homeyUrl, token: inst.homeySleutel }))
  let server
  try { server = maakServer(inst, fetch, Date.now, homey) } catch (e) { console.error(e.message); process.exit(1) }
  if (inst.homeyUrl) homey.werkBij()
  server.listen(inst.poort, () => console.log(`HomeyView draait op poort ${inst.poort}`))
}
