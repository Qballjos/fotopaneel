import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { get } from 'node:http'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { maakHomey } from '../homey.js'
import { nepAntwoorden, nepApi } from './nephomey.js'
import { maakServer, leesInstellingen } from '../server.js'

const ENV = {
  IMMICH_URL: 'http://immich', IMMICH_API_KEY: 'geheim-immich', HOMEY_URL: 'http://homey', HOMEY_TOKEN: 'geheim-homey',
  TOEGESTANE_IPS: '127.0.0.1, ::1', BEHEER_IPS: '',
}
const foto = (id, extra) => ({ id, width: 1600, height: 1200, localDateTime: '2023-10-14T08:12:00.000Z', originalPath: '/geheim/pad', exifInfo: { city: 'Sonoma', country: 'United States' }, ...extra })
const json = (inhoud, status = 200) => new Response(JSON.stringify(inhoud), { status })
const WEER = { temperatureCelsius: 6.8, state: 'Lichte regen', iconId: 'rain_light_day', city: 'Woonplaats' }

/** Start de echte server met nagemaakte antwoorden van Immich en Homey. */
async function start(t, { paginas = [[foto('a')]], albums = [{ id: 'album-1', albumName: 'Fotopaneel' }], env = {}, api, map = mkdtempSync(join(tmpdir(), 'fotopaneel-')) } = {}) {
  const s = { immich: true, homey: true, tijd: 1e12, verzoeken: [], paginas, albums }
  const haal = async (url, opties = {}) => {
    const { host, pathname, search } = new URL(url)
    const inhoud = opties.body && JSON.parse(opties.body)
    s.verzoeken.push({ pad: pathname + search, inhoud })
    if (host === 'api.athom.com') return new Response('gezicht', { headers: { 'content-type': s.gezicht ?? 'image/png' } })
    if (host === 'agenda') return s.ics ? new Response(s.ics) : json({}, 404)
    if (!s[host]) throw new Error('onbereikbaar')
    if (pathname === '/api/image/oprit') return new Response('oprit', { headers: { 'content-type': 'image/jpeg' } })
    if (pathname.startsWith('/api/icon/')) return new Response(pathname.endsWith('groot') ? 'x'.repeat(100_001) : '<svg/>', { headers: { 'content-type': pathname.endsWith('fout') ? 'text/html' : 'image/svg+xml' } })
    if (pathname.endsWith('/option/location')) return s.locatie ? json(s.locatie) : json({}, 403)
    if (pathname.includes('/price/electricity/')) return s.prijs?.(pathname.split('/').at(-1), new URL(url).searchParams.get('date')) ?? json({}, 403)
    if (host === 'homey') return json(s.weer ?? WEER)
    if (pathname === '/api/albums') return json(s.albums)
    if (pathname === '/api/search/metadata') {
      const n = Number(inhoud.cursor ?? 0)
      return json({ assets: { items: s.paginas[n], nextCursor: s.paginas[n + 1] ? String(n + 1) : null } })
    }
    if (pathname.endsWith('/thumbnail') && s.traag) return s.traag()
    if (pathname.endsWith('/thumbnail')) return new Response('plaatje', { headers: { 'content-type': 'image/jpeg' } })
    return json({}, 404)
  }
  const homey = api && maakHomey(async () => api)
  if (homey) await homey.werkBij()
  const inst = leesInstellingen({ ...ENV, GEGEVENS: map, ...env })
  if (env.FFMPEG) inst.ffmpeg = env.FFMPEG
  if (env.STILTE) inst.stilte = env.STILTE
  if (env.MINUUT) inst.minuut = env.MINUUT
  const server = maakServer(inst, haal, () => s.tijd, homey).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => { homey?.stop(); server.close(); server.closeAllConnections() })
  Object.assign(s, { poort: server.address().port, map })
  s.post = (pad, inhoud, headers) => s.get(pad, { method: 'POST', body: JSON.stringify(inhoud), headers: { 'content-type': 'application/json', origin: `http://127.0.0.1:${s.poort}`, ...headers } })
  s.get = (pad, opties) => fetch(`http://127.0.0.1:${server.address().port}${pad}`, opties)
  s.fotos = async () => { const r = await s.get('/api/fotos'); return [r.status, r.ok ? (await r.json()).map(f => f.id) : null] }
  return s
}

const ADRESSEN = ['/', '/stijl.css', '/start.js', '/app.js', '/regels.js', '/inter.ttf', '/weer/zon.svg', '/api/fotos', '/api/status', '/foto/a', '/foto/a/klein', '/foto/a/los', '/menu.js', '/instellingen', '/api/huis', '/api/instellingen', '/camera/x', '/icoon/x']

test('een adres buiten de IP-lijst krijgt nergens antwoord', async t => {
  const s = await start(t, { env: { TOEGESTANE_IPS: '192.168.1.29' } })
  for (const pad of [...ADRESSEN, '/bestaat-niet']) {
    assert.equal((await s.get(pad, { headers: { 'x-forwarded-for': '192.168.1.29' } })).status, 403, pad)
  }
  assert.equal(s.verzoeken.length, 0)
})

test('toegestaan adres: alles werkt en geen antwoord bevat een sleutel of bestandspad', async t => {
  const s = await start(t, { env: { BEHEER_IPS: '127.0.0.1' } })
  for (const pad of ADRESSEN.filter(a => !['/api/huis', '/camera/x', '/icoon/x'].includes(a))) {
    const r = await s.get(pad)
    assert.equal(r.status, pad.endsWith('/los') ? 204 : 200, pad)
    assert.doesNotMatch(await r.text() + JSON.stringify([...r.headers]), /geheim|Woonplaats/, pad)
  }
})

test('elk bestand in public staat op de lijst van de server', async t => {
  const s = await start(t, {}), map = new URL('../public/', import.meta.url)
  const paden = readdirSync(map, { recursive: true, withFileTypes: true }).filter(b => b.isFile() && !/\.html$|licentie|^\./.test(b.name)).map(b => '/' + relative(fileURLToPath(map), join(b.parentPath, b.name)))
  assert.ok(paden.length > 100)
  for (const pad of paden) assert.equal((await s.get(pad)).status, 200, pad)
})

test('fotolijst: alle pagina\'s, juiste filter, juiste velden', async t => {
  const s = await start(t, { paginas: [[foto('a')], [foto('b', { exifInfo: { country: 'France' } }), foto('c', { exifInfo: undefined })]] })
  const lijst = await (await s.get('/api/fotos')).json()
  assert.deepEqual(lijst[0], { id: 'a', breedte: 1600, hoogte: 1200, datum: '2023-10-14T08:12:00.000Z', plaats: 'Sonoma' })
  assert.deepEqual(lijst.map(f => [f.id, f.plaats]), [['a', 'Sonoma'], ['b', 'France'], ['c', '']])
  assert.deepEqual(s.verzoeken.find(v => v.inhoud).inhoud.filter, { albumIds: { any: ['album-1'] }, type: { eq: 'IMAGE' } })
})

test('foto\'s: twee formaten, en een foto buiten het album wordt niet opgevraagd', async t => {
  const s = await start(t)
  await s.get('/foto/a'); await s.get('/foto/a/klein')
  assert.deepEqual(s.verzoeken.slice(-2).map(v => v.pad), ['/api/assets/a/thumbnail?size=preview', '/api/assets/a/thumbnail?size=thumbnail'])
  const aantal = s.verzoeken.length
  for (const pad of ['/foto/ander', '/foto/ander/klein', '/foto/..%2f..%2falbums', '/foto/']) assert.equal((await s.get(pad)).status, 404, pad)
  assert.equal(s.verzoeken.length, aantal)
})

test('Immich valt weg: laatste lijst blijft, en een nieuwe foto komt er later vanzelf bij', async t => {
  const s = await start(t)
  assert.deepEqual(await s.fotos(), [200, ['a']])
  s.immich = false; s.tijd += 11 * 60_000
  assert.deepEqual(await s.fotos(), [200, ['a']])
  assert.equal((await s.get('/foto/a')).status, 502)
  s.immich = true; s.paginas = [[foto('a'), foto('nieuw')]]; s.tijd += 29_000
  assert.deepEqual(await s.fotos(), [200, ['a']])
  s.tijd += 2_000
  assert.deepEqual(await s.fotos(), [200, ['a', 'nieuw']])
})

test('Immich nog nooit bereikt is iets anders dan een leeg album', async t => {
  const s = await start(t)
  s.immich = false
  assert.deepEqual(await s.fotos(), [503, null])
  assert.equal((await s.get('/foto/a')).status, 503)
  s.immich = true; s.tijd += 31_000
  assert.deepEqual(await s.fotos(), [200, ['a']])
  s.paginas = [[]]; s.tijd += 11 * 60_000
  assert.deepEqual(await s.fotos(), [200, []])
})

test('album bestaat niet: lege lijst, en nooit zoeken zonder album', async t => {
  const melding = t.mock.method(console, 'error', () => {})
  const s = await start(t, { albums: [{ id: 'x', albumName: 'Privé' }] })
  assert.deepEqual(await s.fotos(), [200, []])
  assert.equal(s.verzoeken.some(v => v.inhoud), false)
  assert.match(melding.mock.calls[0].arguments.join(' '), /Fotopaneel/)
})

test('elk scherm kiest zijn eigen albums', async t => {
  t.mock.method(console, 'error', () => {})
  const s = await start(t, { albums: [{ id: 'album-1', albumName: 'Fotopaneel' }, { id: 'album-2', albumName: 'Zee & zon' }] })
  const gevraagd = async q => { const vanaf = s.verzoeken.length, r = await s.get(`/api/fotos${q}`); return [(await r.json()).length, s.verzoeken.slice(vanaf).flatMap(v => v.inhoud?.filter.albumIds.any ?? [])] }
  assert.deepEqual(await gevraagd(''), [1, ['album-1']])
  assert.deepEqual(await gevraagd('?album=Zee+%26+zon'), [1, ['album-2']])
  assert.deepEqual(await gevraagd('?album=Fotopaneel&album=Zee+%26+zon'), [1, []], 'beide zijn al bekend, en een foto in twee albums telt één keer')
  assert.deepEqual(await gevraagd('?album='), [0, []])
  assert.equal((await s.get(`/api/fotos?album=${'x'.repeat(201)}`)).status, 400)
})

test('weer: afgerond, blijft bij een korte storing en verdwijnt na 2 uur', async t => {
  const s = await start(t), weer = async () => (await (await s.get('/api/status')).json()).weer
  const goed = { graden: 7, tekst: 'Lichte regen', beeld: 'regen', uren: [], dagen: [] }
  assert.deepEqual(await weer(), goed)
  s.homey = false; s.tijd += 60 * 60_000
  assert.deepEqual(await weer(), goed)
  s.tijd += 61 * 60_000
  assert.equal(await weer(), null)
  assert.deepEqual(await s.fotos(), [200, ['a']])
  s.homey = true; s.weer = {}; s.tijd += 60_000
  assert.equal(await weer(), null)
})

test('weersvoorspelling: vandaag en de dagen erna, in graden Celsius, zonder plaats en zonder kapotte regels', async t => {
  const s = await start(t), dag = 86_400
  const nu = s.tijd / 1000, f = (time, temperature, iconId, rest = {}) => ({ time, temperature, temperatureMin: temperature - 9, temperatureMax: temperature + 9, iconId, city: 'Woonplaats', ...rest })
  s.weer = { ...WEER, temperature: 44, temperatureMin: 41, temperatureMax: 50, temperatureUnits: '°F', forecast: [f(nu, 0, 'snow_day'), f(nu + dag, 50, 'clear_day'), f(nu + 2 * dag, 50, 'x', { temperatureMin: null })], forecastHourly: [f(nu + 3600, 50, 'rain_light_day'), { time: 'x' }, null] }
  const w = (await (await s.get('/api/status')).json()).weer, dagVan = t => new Date(t * 1000).toLocaleDateString('sv')
  assert.deepEqual(w.dagen, [{ dag: dagVan(nu), min: 5, max: 10, beeld: 'regen' }, { dag: dagVan(nu + dag), min: 5, max: 15, beeld: 'zon' }])
  assert.deepEqual(w.uren.map(({ graden, beeld }) => [graden, beeld]), [[10, 'regen']])
  assert.doesNotMatch(JSON.stringify(w), /Woonplaats/)
})

test('status geeft de instellingen door', async t => {
  const s = await start(t, { env: { FOTO_SECONDEN: '10', NACHT_VAN: '22:00' } })
  const { weer, versie, fotos, ...rest } = await (await s.get('/api/status')).json()
  assert.match(versie, /^[0-9a-f]{12}$/)
  assert.deepEqual(rest, { leeg: false, agenda: false, straks: null, klok: 'foto', stijl: 'homeyview', fotoSeconden: 10, nachtVan: '22:00', nachtTot: '07:00', thema: 'automatisch', achtergrond: 'steen', zon: null, tijdzone: Intl.DateTimeFormat().resolvedOptions().timeZone }); assert.ok(fotos)
})

test('getekende klok: is te kiezen en krijgt zontijden, ook zonder automatisch thema', async t => {
  const s = await start(t, { env: BEHEER })
  const { keuzes } = await (await s.get('/api/instellingen')).json()
  s.locatie = { value: { latitude: 52.3676, longitude: 4.9041 } }; s.tijd += 60_000
  assert.equal((await s.post('/api/instellingen', { ...keuzes, klok: 'egel', thema: 'donker' })).status, 200)
  const status = await (await s.get('/api/status')).json()
  assert.equal(status.klok, 'egel'); assert.ok(status.zon?.op < status.zon?.onder)
})

test('zon: het scherm krijgt tijden, nooit de locatie, en zonder locatie blijft het donker', async t => {
  const s = await start(t, { env: BEHEER })
  await s.post('/api/instellingen', KEUZES)
  assert.equal((await (await s.get('/api/status')).json()).zon, null)
  s.locatie = { value: { latitude: 52.3676, longitude: 4.9041 } }; s.tijd += 60_000
  const tekst = await (await s.get('/api/status')).text()
  assert.ok(JSON.parse(tekst).zon.op < JSON.parse(tekst).zon.onder)
  assert.doesNotMatch(tekst, /52\.36|4\.90/)
})

test('onbekend adres en andere methodes', async t => {
  const s = await start(t)
  for (const pad of ['/.env', '/server.js', '/..%2f.env', '//', '/weer/']) assert.equal((await s.get(pad)).status, 404, pad)
  assert.equal((await s.get('/api/fotos', { method: 'POST' })).status, 403)
  assert.equal((await s.get('/api/fotos', { method: 'DELETE' })).status, 405)
})

test('verkeerde instellingen: niet starten en zeggen welke', () => {
  for (const naam of ['IMMICH_API_KEY', 'HOMEY_TOKEN', 'IMMICH_URL', 'HOMEY_URL']) {
    assert.throws(() => leesInstellingen({ ...ENV, [naam]: '' }), new RegExp(naam))
  }
  assert.throws(() => leesInstellingen({ ...ENV, NACHT_VAN: '9:00' }), /NACHT_VAN/)
  assert.throws(() => leesInstellingen({ ...ENV, FOTO_SECONDEN: 'veel' }), /FOTO_SECONDEN/)
})

const BEHEER = { BEHEER_IPS: '127.0.0.1' }
const KEUZES = { taal: 'de', regio: 'AT', thuisUit: ['mood'], thuisCamera: 'cam-webrtc', albums: ['Fotopaneel'], klok: 'wijzers', stijl: 'amethist', thema: 'automatisch', achtergrond: 'foto:een-2', fotoSeconden: 20, nachtVan: '22:00', nachtTot: '06:00', huis: { erbij: ['cam-rtsp', 'cam-webrtc'], weg: [] }, plaatsen: { salon: { erbij: ['flow-hand', 'flow-adv'], weg: [], thuis: ['lamp', 'cam-rtsp', 'flow-hand'] } } }

/** Leest de live stroom; `volgende()` geeft steeds het volgende beeld. */
async function volg(t, s, plek) {
  const r = await s.get(`/api/huis?plek=${plek}`), lezer = r.body.pipeThrough(new TextDecoderStream()).getReader()
  t.after(() => lezer.cancel().catch(() => {}))
  let rest = ''
  return async () => {
    for (;;) {
      const eind = rest.indexOf('\n\n')
      if (eind >= 0) {
        const bericht = rest.slice(0, eind)
        rest = rest.slice(eind + 2)
        if (bericht.startsWith('data: ')) return JSON.parse(bericht.slice(6))
      } else rest += (await lezer.read()).value
    }
  }
}

test('live standen: eerst alles, daarna elke wijziging', async t => {
  const api = nepApi(), s = await start(t, { api }), volgende = await volg(t, s, 'salon')
  const eerst = await volgende()
  assert.equal(eerst.plek.naam, 'Salon')
  assert.deepEqual(eerst.plaatsen.map(p => [p.naam, p.diep]), [['Villa', 0], ['Etage', 1], ['Parterre', 1], ['Kookhoek', 2], ['Salon', 2]])
  assert.equal(eerst.dingen.find(d => d.id === 'lamp-salon').waarden.dim, 0.6)
  api.meld('lamp-salon', 'dim', 0.2)
  assert.equal((await volgende()).dingen.find(d => d.id === 'lamp-salon').waarden.dim, 0.2)
})

test('opdrachten: uitvoeren, weigeren en een fout van Homey melden', async t => {
  const api = nepApi(), s = await start(t, { api, env: BEHEER })
  const opdracht = async o => (await s.post('/api/opdracht', { plek: 'salon', ...o })).status
  assert.equal(await opdracht({ id: 'lamp-salon', stand: 'dim', waarde: 0.5 }), 200)
  assert.equal(await opdracht({ id: 'mood-onder' }), 200)
  assert.equal(await opdracht({ id: 'flow-hand' }), 403, 'een flow zonder vinkje start niet')
  assert.equal(await opdracht({ id: 'lamp-boven', stand: 'onoff', waarde: true }), 403)
  assert.equal((await s.post('/api/instellingen', KEUZES)).status, 200)
  assert.equal(await opdracht({ id: 'flow-hand' }), 200)
  assert.equal(await opdracht({ id: 'flow-adv' }), 200)
  assert.deepEqual(api.gedaan, [['lamp-salon', 'dim', 0.5], ['mood', 'mood-onder'], ['flow', 'flow-hand'], ['advanced', 'flow-adv']])
  api.stuk = true
  assert.equal(await opdracht({ id: 'lamp-salon', stand: 'onoff', waarde: false }), 502)
})

test('dimmen zet een lamp die uit staat aan', async t => {
  const api = nepApi(), s = await start(t, { api })
  await s.post('/api/opdracht', { plek: 'kook', id: 'lamp-kook', stand: 'dim', waarde: 0.8 })
  assert.deepEqual(api.gedaan, [['lamp-kook', 'dim', 0.8], ['lamp-kook', 'onoff', true]])
})

test('een andere website kan niets sturen of lezen', async t => {
  const api = nepApi(), s = await start(t, { api, env: BEHEER })
  const o = { plek: 'salon', id: 'lamp-salon', stand: 'onoff', waarde: false }
  assert.equal((await s.post('/api/opdracht', o, { origin: 'http://kwaad.example' })).status, 403)
  assert.equal((await s.post('/api/opdracht', o, { 'content-type': 'text/plain' })).status, 403)
  assert.equal((await s.post('/api/instellingen', KEUZES, { origin: 'http://kwaad.example' })).status, 403)
  const [r] = await once(get({ port: s.poort, host: '127.0.0.1', path: '/api/fotos', headers: { host: 'kwaad.example' } }), 'response')
  r.resume()
  assert.equal(r.statusCode, 403)
  assert.deepEqual(api.gedaan, [])
})

test('instellingen: alleen op een beheeradres, zonder sleutels, en bewaard na herstart', async t => {
  const lijstje = await start(t, { api: nepApi() })
  assert.equal((await lijstje.get('/instellingen', { redirect: 'manual' })).headers.get('location'), '/koppelen?slot=huis')
  for (const r of [await lijstje.get('/api/instellingen'), await lijstje.post('/api/instellingen', KEUZES)]) assert.equal(r.status, 403)

  const s = await start(t, { api: nepApi(), env: BEHEER })
  const tekst = await (await s.get('/api/instellingen')).text()
  assert.ok(!tekst.includes('geheim'))
  assert.ok(JSON.parse(tekst).dingen.some(d => d.id === 'flow-hand'))
  for (const fout of [{}, null, { ...KEUZES, fotoSeconden: 1 }, { ...KEUZES, nachtVan: '25:00' }, { ...KEUZES, albums: 'x' }, { ...KEUZES, klok: 'koekoek' }, { ...KEUZES, thema: 'roze' }, { ...KEUZES, stijl: 'roze' }, { ...KEUZES, achtergrond: 'roze' }, { ...KEUZES, achtergrond: 'foto:"><b>' }, { ...KEUZES, taal: 'constructor' }, { ...KEUZES, regio: 'nl' }, { ...KEUZES, thuisCamera: '../x' }, { ...KEUZES, plaatsen: { salon: { erbij: [], weg: [], thuis: [1] } } }, { ...KEUZES, plaatsen: { 'a b': { erbij: [], weg: [] } } }, { ...KEUZES, huis: { erbij: [1], weg: [] } }]) {
    assert.equal((await s.post('/api/instellingen', fout)).status, 400, JSON.stringify(fout))
  }
  assert.equal((await s.post('/api/instellingen', { ...KEUZES, IMMICH_URL: 'http://kwaad' })).status, 200)
  assert.deepEqual(JSON.parse(readFileSync(join(s.map, 'keuzes.json'), 'utf8')), KEUZES)
  const opnieuw = await start(t, { api: nepApi(), map: s.map })
  const { fotoSeconden, klok } = await (await opnieuw.get('/api/status')).json()
  assert.deepEqual([fotoSeconden, klok], [20, 'wijzers'])
})

test('een kapot instellingenbestand wordt niet stil overschreven', async t => {
  const map = mkdtempSync(join(tmpdir(), 'fotopaneel-'))
  writeFileSync(join(map, 'keuzes.json'), '{half')
  await assert.rejects(start(t, { map }), /niet te lezen/)
})

test('icoon van een apparaat: alleen een kleine SVG van Homey zelf', async t => {
  const a = nepAntwoorden(), zet = (id, url) => { a.devices[id].iconObj = { url } }
  zet('lamp-salon', '/api/icon/lamp'); zet('klimaat', '/api/icon/groot'); zet('speaker', '/api/icon/fout'); zet('rolgordijn', '/api/manager/users')
  const s = await start(t, { api: nepApi(a) }), r = await s.get('/icoon/lamp-salon?lamp')
  assert.deepEqual([r.status, await r.text(), r.headers.get('content-security-policy').includes('sandbox')], [200, '<svg/>', true])
  for (const id of ['klimaat', 'speaker', 'rolgordijn', 'zonnescherm', 'bestaat-niet']) assert.equal((await s.get(`/icoon/${id}`)).status, 404, id)
  assert.ok(!s.verzoeken.some(v => v.pad === '/api/manager/users'))
})

/** Namaak-ffmpeg: een kop en één stuk beeld met deze tekst erin. */
const mp4 = tekst => `printf '\\000\\000\\000\\010moov\\000\\000\\000\\010moof\\000\\000\\000\\0${(8 + tekst.length).toString(8)}mdat${tekst}'\n`
const inhoud = t => t.split('mdat')[1]

test('video: alleen aangevinkte camera\'s, rechtstreeks of omgezet', async t => {
  const map = mkdtempSync(join(tmpdir(), 'fotopaneel-')), ffmpeg = join(map, 'ffmpeg')
  writeFileSync(ffmpeg, '#!/bin/sh\n' + mp4('beeld'), { mode: 0o755 })
  const api = nepApi(), s = await start(t, { api, env: { ...BEHEER, FFMPEG: ffmpeg } })
  const offer = () => s.post('/api/video', { plek: 'salon', id: 'cam-webrtc', offer: 'v=0' })
  assert.equal((await offer()).status, 403)
  for (const pad of ['/camera/cam-rtsp', '/camera/cam-rtsp/plaatje']) assert.equal((await s.get(pad)).status, 404)
  await s.post('/api/instellingen', KEUZES)
  assert.deepEqual(await (await offer()).json(), { antwoord: 'v=0 antwoord' })
  const lezer = (await s.get('/api/huis?plek=salon')).body.getReader()
  const huisbeeld = JSON.parse(Buffer.from((await lezer.read()).value).toString().slice(6))
  assert.deepEqual([huisbeeld.thuis, huisbeeld.thuisCamera], [KEUZES.plaatsen.salon.thuis, 'cam-webrtc'])
  await lezer.cancel()
  const plaatje = await s.get('/camera/cam-rtsp/plaatje')
  assert.deepEqual([await plaatje.text(), plaatje.headers.get('cache-control')], ['oprit', 'no-store'])
  assert.equal((await s.get('/camera/cam-webrtc/plaatje')).status, 404)
  const r = await s.get('/camera/cam-rtsp')
  assert.deepEqual([r.status, r.headers.get('content-type'), inhoud(await r.text())], [200, 'video/mp4', 'beeld'])
  writeFileSync(ffmpeg, '#!/bin/sh\necho fout >&2\nexit 1\n', { mode: 0o755 })
  assert.equal((await s.get('/camera/cam-rtsp')).status, 502)
  writeFileSync(ffmpeg, '#!/bin/sh\ncase "$*" in *vaapi*) echo geen kaart >&2; exit 1;; esac\n' + mp4('processor'), { mode: 0o755 })
  const h = await start(t, { api, map: s.map, env: { FFMPEG: ffmpeg, VIDEO_HARDWARE: 'vaapi' } })
  assert.equal(inhoud(await (await h.get('/camera/cam-rtsp')).text()), 'processor', 'zonder werkende hardware toch beeld')
  assert.equal((await s.get('/camera/cam-webrtc')).status, 404)
})

test('Homey onbereikbaar: foto\'s werken, bedienen niet', async t => {
  const api = nepApi()
  api.zones.getZones = async () => { throw new Error('weg') }
  const s = await start(t, { api })
  assert.deepEqual(await s.fotos(), [200, ['a']])
  assert.equal((await (await volg(t, s, 'salon'))()).bereikt, false)
  assert.equal((await s.post('/api/opdracht', { plek: 'salon', id: 'lamp-salon', stand: 'onoff', waarde: true })).status, 503)
})

test('een sleutel zonder recht op flows houdt de lampen niet tegen', async t => {
  const api = nepApi()
  api.flow.getFlows = api.flow.getAdvancedFlows = async () => { throw new Error('Missing Scopes') }
  const beeld = await (await volg(t, await start(t, { api }), 'salon'))()
  assert.ok(beeld.bereikt && beeld.dingen.some(d => d.id === 'lamp-salon'))
  assert.deepEqual(beeld.fouten, ['Flows', 'Advanced flows'])
})

test('wie "uit" zegt terwijl het dimmen nog loopt, krijgt uit', async t => {
  const api = nepApi(), s = await start(t, { api })
  api.traag = 100
  const dim = s.post('/api/opdracht', { plek: 'salon', id: 'lamp-salon', stand: 'dim', waarde: .2 })
  await new Promise(r => setTimeout(r, 40))
  await Promise.all([dim, s.post('/api/opdracht', { plek: 'salon', id: 'lamp-salon', stand: 'onoff', waarde: false })])
  assert.deepEqual(api.gedaan.at(-1), ['lamp-salon', 'onoff', false])
})

test('zonder Immich: starten, lege fotolijst en geen verzoeken; half ingevuld is een fout', async t => {
  const s = await start(t, { env: { IMMICH_URL: '', IMMICH_API_KEY: '', BEHEER_IPS: '127.0.0.1' } })
  assert.deepEqual(await s.fotos(), [200, []])
  const i = await (await s.get('/api/instellingen')).json()
  assert.deepEqual([i.immich, i.albums], [false, []])
  assert.equal(s.verzoeken.some(v => v.pad.startsWith('/api/albums')), false)
  assert.throws(() => leesInstellingen({ ...ENV, IMMICH_API_KEY: '' }), /IMMICH_API_KEY/)
})

test('losmaken: alleen voor fotos uit de lijst; mislukt het, dan niets onthouden', async t => {
  const s = await start(t)
  await s.fotos()
  for (const id of ['onbekend', '..%2f..%2fkwaad', '%2e%2e']) assert.equal((await s.get(`/foto/${id}/los`)).status, 404, id)
  assert.ok(!s.verzoeken.some(v => v.pad.includes('/thumbnail')))
  const r = await s.get('/foto/a/los')
  assert.deepEqual([r.status, r.headers.get('cache-control')], [204, 'no-store'])
  assert.ok(!existsSync(join(s.map, 'los')))
})

test('de volgende afspraak staat al in het eerste antwoord na het starten', async t => {
  const s = await start(t, { env: { AGENDAS: 'https://agenda/x' } }), over = new Date(s.tijd + 3_600_000).toISOString().replace(/[-:]|\.\d+/g, '')
  s.ics = `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:1\r\nDTSTART:${over}\r\nSUMMARY:Tandarts\r\nEND:VEVENT\r\nEND:VCALENDAR`
  assert.equal((await (await s.get('/api/status')).json()).straks?.titel, 'Tandarts')
})

test('de agenda komt op het scherm, de geheime link nergens', async t => {
  const fouten = [], log = console.error
  console.error = (...a) => fouten.push(a.join(' '))
  t.after(() => { console.error = log })
  const s = await start(t, { env: { AGENDAS: 'webcal://agenda/geheim-1, https://agenda/geheim-2' } })
  const lees = async () => (await s.get('/api/agenda?maand=2026-12')).json()
  assert.equal((await lees()).gemist, 2)
  assert.ok(fouten.some(f => f.includes('Agenda 1')) && !fouten.join().includes('geheim'), fouten.join())
  s.tijd += 60_000
  s.ics = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:1\r\nSUMMARY:Kerst\r\nDTSTART;VALUE=DATE:20261225\r\nDTEND;VALUE=DATE:20261227\r\nEND:VEVENT\r\nEND:VCALENDAR'
  const a = await lees()
  assert.deepEqual([a.gemist, a.afspraken.map(x => [x.titel, x.dag, x.totDag, x.van])], [0, [['Kerst', '2026-12-25', '2026-12-26', null], ['Kerst', '2026-12-25', '2026-12-26', null]]])
  assert.ok(!JSON.stringify([a, await (await s.get('/api/status')).json()]).includes('geheim'))
  assert.equal((await s.get('/api/agenda?maand=2026-13')).status, 404)
  assert.equal((await (await start(t)).get('/api/agenda')).status, 404)
  assert.equal((await (await start(t, { env: { AGENDAS: 'https://agenda/x', TOEGESTANE_IPS: '192.168.1.29' } })).get('/api/agenda')).status, 403)
  assert.throws(() => leesInstellingen({ ...ENV, AGENDAS: 'geheim' }), e => /AGENDAS/.test(e.message) && !/geheim/.test(e.message))
})

test('video: vijf schermen delen één omzetting, en die stopt met de laatste kijker', async t => {
  const map = mkdtempSync(join(tmpdir(), 'fotopaneel-')), ffmpeg = join(map, 'ffmpeg'), telt = join(map, 'telt')
  writeFileSync(ffmpeg, `#!/bin/sh\necho $$ >> ${telt}\n${mp4('beeld')}exec sleep 60\n`, { mode: 0o755 })
  const s = await start(t, { api: nepApi(), env: { ...BEHEER, FFMPEG: ffmpeg } })
  await s.post('/api/instellingen', KEUZES)
  const lezers = await Promise.all(Array.from({ length: 5 }, async () => (await s.get('/camera/cam-rtsp')).body.getReader()))
  const later = (await s.get('/camera/cam-rtsp')).body.getReader()
  for (const l of [...lezers, later]) assert.equal(Buffer.from((await l.read()).value).toString().split('mdat')[1], 'beeld')
  const pids = readFileSync(telt, 'utf8').trim().split('\n')
  assert.equal(pids.length, 1)
  const leeft = () => { try { process.kill(Number(pids[0]), 0); return true } catch { return false } }
  await Promise.all(lezers.map(l => l.cancel())); await new Promise(r => setTimeout(r, 200))
  assert.ok(leeft(), 'er kijkt nog iemand')
  await later.cancel()
  for (let n = 0; n < 50 && leeft(); n++) await new Promise(r => setTimeout(r, 50))
  assert.ok(!leeft())
})

test('video: een vastgelopen camera sluit, en de volgende kijker krijgt nieuw beeld', async t => {
  const map = mkdtempSync(join(tmpdir(), 'fotopaneel-')), ffmpeg = join(map, 'ffmpeg'), telt = join(map, 'telt')
  writeFileSync(ffmpeg, `#!/bin/sh\necho x >> ${telt}\n${mp4('beeld')}exec sleep 60\n`, { mode: 0o755 })
  const s = await start(t, { api: nepApi(), env: { ...BEHEER, FFMPEG: ffmpeg, STILTE: 500 } })
  await s.post('/api/instellingen', KEUZES)
  for (const keer of [1, 2]) {
    assert.equal(inhoud(await (await s.get('/camera/cam-rtsp')).text()), 'beeld')
    assert.equal(readFileSync(telt, 'utf8').trim().split('\n').length, keer)
  }
})

test('huisgenoten: alleen naar een scherm dat erom vraagt, zonder adres, en wie uitgevinkt is ontbreekt', async t => {
  const api = nepApi(), s = await start(t, { api, env: BEHEER })
  const zonder = await (await volg(t, s, 'salon'))()
  assert.deepEqual([zonder.kanMensen, 'mensen' in zonder], [true, false])
  const volgende = await volg(t, s, 'salon&mensen')
  assert.deepEqual((await volgende()).mensen, [
    { id: 'eva', naam: 'Eva', thuis: true, slaapt: false, foto: true }, { id: 'noor', naam: 'Noor', thuis: true, slaapt: true, foto: false }, { id: 'sam', naam: 'Sam', thuis: false, slaapt: false, foto: true }])
  api.mens({ id: 'eva', present: false })
  assert.equal((await volgende()).mensen[0].thuis, false)
  const foto = await s.get('/wie/eva')
  assert.deepEqual([foto.status, await foto.text()], [200, 'gezicht'])
  assert.equal((await s.get('/wie/sam')).status, 404, 'alleen foto\'s van Athom')
  s.gezicht = 'image/svg+xml'
  assert.equal((await s.get('/wie/eva')).status, 404)
  s.gezicht = undefined
  await s.post('/api/instellingen', { ...KEUZES, huis: { erbij: [], weg: ['eva'] } })
  assert.deepEqual((await volgende()).mensen.map(m => m.id), ['noor', 'sam'])
  assert.equal((await s.get('/wie/eva')).status, 404)
})

test('huisgenoten: zonder leesrecht werkt de rest gewoon', async t => {
  const api = nepApi()
  api.users.getUsers = api.users.connect = async () => { throw new Error('geen recht') }
  const s = await start(t, { api })
  const b = await (await volg(t, s, 'salon&mensen'))()
  assert.deepEqual([b.bereikt, b.mensen, b.fouten], [true, [], ['Huisgenoten']])
})

test('energie: de meter vult de grafiek, is niet te bedienen, en stuurt niet steeds het hele huis', async t => {
  const a = nepAntwoorden(), g = value => ({ type: 'number', value, getable: true, setable: true })
  a.devices.p1 = { ...structuredClone(a.devices.deur), id: 'p1', name: 'Meter', available: false, energyObj: { cumulative: true }, capabilitiesObj: { measure_power: g(300), 'meter_power.imported': g(10), 'meter_power.exported': g(4) } }
  const zonder = await start(t, { api: nepApi(structuredClone(a)) }), v0 = await volg(t, zonder, 'salon')
  assert.ok(!(await v0()).dingen.some(d => d.soort === 'stroom'), 'zonder bereikbare meter en zonder grafiek is er geen energiescherm')
  a.devices.p1.available = true
  const api = nepApi(a), s = await start(t, { api }), haal = async () => (await s.get('/api/energie')).json()
  const volgende = await volg(t, s, 'salon')
  assert.deepEqual((await volgende()).dingen.filter(d => d.soort === 'stroom'), [{ id: 'p1', soort: 'stroom', naam: 'Meter', waar: '', beschikbaar: true, waarden: {}, opties: {} }])
  await haal()
  api.meld('p1', 'meter_power.imported', 10.5); api.meld('p1', 'measure_power', -120)
  s.tijd += 60_000
  const e = await haal()
  assert.deepEqual([e.w, e.dagen.at(-1).van, e.dagen.at(-1).naar, e.uren.filter(Boolean).length], [-120, .5, 0, 1])
  assert.equal((await s.post('/api/opdracht', { plek: 'salon', id: 'p1', stand: 'measure_power', waarde: 1 })).status, 403)
  api.meld('deur', 'alarm_contact', false)
  assert.equal((await volgende()).dingen.find(d => d.id === 'deur').waarden.alarm_contact, false, 'het eerstvolgende bericht is de deur, niet de meter')
})

test('stroomprijs: alleen met een dynamisch contract en het recht, en morgen komt er vanzelf bij', async t => {
  const s = await start(t, { api: nepApi() }), dag = n => { const d = new Date(s.tijd); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv') }
  const prijs = async () => { await s.get('/api/energie'); await new Promise(r => setTimeout(r, 50)); return (await (await s.get('/api/energie')).json()).prijs }
  const vragen = () => s.verzoeken.filter(v => v.pad.includes('dynamic?')).map(v => v.pad.split('date=')[1])
  assert.equal(await prijs(), null, 'zonder recht')
  s.tijd += 11 * 60_000; s.prijs = () => json('fixed')
  assert.equal(await prijs(), null)
  assert.deepEqual(vragen(), [])
  let bekend = [dag(0)]
  s.prijs = (wat, d) => json(wat === 'type' ? 'dynamic' : { priceUnit: 'EUR', pricesPerInterval: bekend.includes(d) ? [{ periodStart: `${d}T12:00:00Z`, value: .2 }] : [] })
  s.tijd += 11 * 60_000
  assert.equal((await prijs()).uren.length, 1)
  bekend = [dag(0), dag(1)]; s.tijd += 11 * 60_000
  assert.equal((await prijs()).uren.length, 2)
  s.tijd += 11 * 60_000; await prijs()
  assert.deepEqual(vragen(), [dag(0), dag(1), dag(1)], 'wat er is wordt niet opnieuw gevraagd')
})

test('gaat het scherm weg voordat de foto er is, dan stopt het ophalen ook', async t => {
  const s = await start(t)
  await s.fotos()
  const weg = new AbortController(), gestopt = new Promise(klaar => {
    s.traag = async () => {
      weg.abort()
      await new Promise(k => setTimeout(k, 100)) // de server merkt eerst dat het scherm weg is
      return new Response(new ReadableStream({ cancel: () => klaar(true) }), { headers: { 'content-type': 'image/jpeg' } })
    }
  })
  await assert.rejects(s.get('/foto/a', { signal: weg.signal }))
  assert.equal(await Promise.race([gestopt, new Promise(k => setTimeout(k, 1000, false))]), true)
})

test('een apparaat dat loopt staat op het scherm, en is het klaar dan komt er één bericht', async t => {
  const api = nepApi(), s = await start(t, { api, env: { MINUUT: 20 } })
  const beeld = async q => { const c = new AbortController(), r = await s.get(`/api/huis?${q}`, { signal: c.signal }), { value } = await r.body.getReader().read(); c.abort(); return JSON.parse(new TextDecoder().decode(value).slice(6)) }
  const wacht = ms => new Promise(r => setTimeout(r, ms)), berichten = async () => (await beeld('plek=salon')).berichten.map(b => [b.tekst, b.klaar])
  const eerst = await beeld('plek=salon')
  assert.deepEqual([eerst.apparaten, eerst.iemand], [[], undefined])
  api.meld('wasmachine', 'operational_state', 'running'); api.meld('wasmachine', 'progress', 98)
  assert.deepEqual((await beeld('plek=salon')).apparaten, [{ id: 'wasmachine', naam: 'Wasmachine', deel: 98, rest: null }])
  await wacht(60)
  api.meld('wasmachine', 'operational_state', 'stopped'); api.meld('wasmachine', 'progress', null)
  await wacht(150)
  assert.deepEqual(await berichten(), [['Wasmachine', true]])
  api.meld('wasmachine', 'operational_state', 'running')
  await wacht(60)
  assert.deepEqual(await berichten(), [], 'een nieuwe was haalt het bericht weg')
  // Het scherm hoort of er iemand is, maar niet welke sensor dat zag.
  const bij = await beeld('plek=boven&bij=aanwezig')
  assert.equal(bij.iemand.nu, false)
  assert.ok(!bij.dingen.some(d => d.soort === 'beweging'))
  assert.equal((await beeld('plek=boven&bij=bestaat-niet')).iemand, null)
})
