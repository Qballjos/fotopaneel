import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { get } from 'node:http'
import { mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { maakHomey } from '../homey.js'
import { telefoonAdres, thuisadres, zoekHomey } from '../koppel.js'
import { nepApi } from './nephomey.js'
import { maakInlogdienst, paneel } from '../inlogdienst/server.js'
import { nepLeveranciers } from './nepleveranciers.js'
import { leesInstellingen, maakServer } from '../server.js'

const ICS = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nX-WR-CALNAME:Gezin\r\nBEGIN:VEVENT\r\nUID:1\r\nSUMMARY:Tandarts\r\nDTSTART:20260901T100000\r\nDTEND:20260901T110000\r\nEND:VEVENT\r\nEND:VCALENDAR'
const VOL = { HOMEY_URL: 'http://homey', HOMEY_TOKEN: 'geheim-homey', IMMICH_URL: 'http://immich', IMMICH_API_KEY: 'geheim-immich' }

/** Het scherm praat via 127.0.0.1, de telefoon via ::1 en die staat op geen enkele lijst. */
async function start(t, { env = {}, beheer = '127.0.0.1', product = {}, map = mkdtempSync(join(tmpdir(), 'koppel-')) } = {}) {
  const s = { tijd: 1e12, map, verbonden: [], logs: [], verzoeken: [] }
  s.lev = nepLeveranciers()
  const haal = async (url, o = {}) => {
    const lev = String(url).startsWith(product.inlogdienst) ? await fetch(url, o) : await s.lev.haal(url, o)
    if (lev) return lev
    const u = new URL(url), json = (x, status = 200) => new Response(JSON.stringify(x), { status })
    s.verzoeken.push({ url: String(url), headers: o.headers, redirect: o.redirect })
    if (s.traag && u.host === 'nieuw') s.tijd += s.traag
    if (u.host === 'weg') throw new Error('onbereikbaar')
    if (u.host === 'agenda') return u.pathname === '/geheim.ics' ? new Response(ICS) : u.pathname === '/dicht' ? json({}, 403) : new Response('<html>')
    const sleutel = o.headers?.authorization?.slice(7) ?? o.headers?.['x-api-key']
    if (!sleutel?.startsWith('geheim')) return json({}, 401)
    if (u.pathname === '/api/albums') return json([{ id: `album-${u.host}`, albumName: 'Fotopaneel' }])
    if (u.pathname === '/api/search/metadata') return json({ assets: { items: [{ id: `foto-${u.host}`, width: 4, height: 3 }], nextCursor: null } })
    if (u.pathname.startsWith('/api/manager/')) return json({ temperatureCelsius: 5 })
    return json({}, 404)
  }
  const inst = leesInstellingen({ TOEGESTANE_IPS: '127.0.0.1', BEHEER_IPS: beheer, GEGEVENS: map, ...env })
  Object.assign(inst, { inlogdienst: null, microsoft: null }, product)
  const homey = maakHomey(async () => { s.verbonden.push(inst.homeyUrl); return nepApi() })
  if (inst.homeyUrl) await homey.werkBij()
  const server = maakServer(inst, haal, () => s.tijd, homey).listen(0, '::')
  await once(server, 'listening')
  t.mock.method(console, 'error', (...x) => { s.logs.push(x.join(' ')) })
  t.after(() => { homey.stop(); server.close(); server.closeAllConnections() })
  const via = host => async (pad, inhoud) => {
    const basis = `http://${host}:${server.address().port}`
    const r = await fetch(basis + pad, inhoud && { method: 'POST', body: JSON.stringify(inhoud), headers: { 'content-type': 'application/json', origin: basis } })
    const tekst = await r.text()
    return { status: r.status, tekst, json: r.headers.get('content-type')?.includes('json') ? JSON.parse(tekst) : null }
  }
  s.vraag = (pad, inhoud, headers, host = '127.0.0.1') => {
    const basis = `http://${host}:${server.address().port}`
    return fetch(basis + pad, { redirect: 'manual', headers: { ...headers, ...(inhoud && { 'content-type': 'application/json', origin: basis }) }, ...(inhoud && { method: 'POST', body: JSON.stringify(inhoud) }) })
  }
  s.basis6 = `http://[::1]:${server.address().port}`
  s.scherm = via('127.0.0.1'); s.telefoon = via('[::1]')
  // De code staat alleen in de tekening; voor de test vangen we hem af bij het maken.
  s.code = async (pin = '1234') => {
    const r = await s.scherm('/api/koppelen', { pin })
    assert.equal(r.status, 200, r.tekst)
    return leesQr(r.json.qr, r.json.link)
  }
  s.koppel = async pin => { const { sleutel } = (await s.telefoon('/api/koppel/begin', { code: await s.code(pin) })).json; return (pad, x) => s.telefoon(`/api/koppel/${pad}`, { sessie: sleutel, ...x }) }
  return s
}

/** Leest de tekening terug: een kleine lezer voor bytes, genoeg om te bewijzen dat link en code erin staan. */
function leesQr(svg, link) {
  const n = Number(svg.match(/viewBox="0 0 (\d+)/)[1]) - 8, d = new Set([...svg.matchAll(/M(\d+) (\d+)h/g)].map(m => `${m[1] - 4},${m[2] - 4}`))
  const aan = (x, y) => d.has(`${x},${y}`)
  const versie = (n - 17) / 4, info = [0, 1, 2, 3, 4, 5].map(y => aan(8, y)), bits = info.concat([aan(8, 7), aan(8, 8), aan(7, 8)])
  const formaat = bits.reduce((w, b, i) => w | (b ? 1 << i : 0), 0) | ([5, 4, 3, 2, 1, 0].reduce((w, x, i) => w | (aan(x, 8) ? 1 << (9 + i) : 0), 0))
  const masker = ((formaat ^ 0x5412) >> 10) & 7
  const om = [(i, j) => (i + j) % 2, i => i % 2, (i, j) => j % 3, (i, j) => (i + j) % 3, (i, j) => ((i >> 1) + Math.floor(j / 3)) % 2, (i, j) => (i * j) % 2 + (i * j) % 3, (i, j) => ((i * j) % 2 + (i * j) % 3) % 2, (i, j) => ((i * j) % 3 + (i + j) % 2) % 2][masker]
  const midden = n - 7, vast = (x, y) => (x < 9 && y < 9) || (x < 9 && y > n - 9) || (x > n - 9 && y < 9) || x === 6 || y === 6 || (Math.abs(x - midden) < 3 && Math.abs(y - midden) < 3)
  const stroom = []
  for (let x = n - 1, op = true; x > 0; x -= 2, op = !op) {
    if (x === 6) x--
    for (let k = 0; k < n; k++) for (const kx of [x, x - 1]) { const y = op ? n - 1 - k : k; if (!vast(kx, y)) stroom.push(Number(aan(kx, y) !== (om(y, kx) === 0))) }
  }
  const byte = i => parseInt(stroom.slice(i * 8, i * 8 + 8).join(''), 2)
  // Blokken met gegevens bij niveau M: versie 4 = 2×32, versie 5 = 2×43.
  const per = { 3: [44], 4: [32, 32], 5: [43, 43] }[versie]
  const blok = per.map(() => [])
  for (let i = 0, k = 0; k < per[0]; k++) for (let b = 0; b < per.length; b++) blok[b].push(byte(i++))
  const alles = blok.flat().map(b => b.toString(2).padStart(8, '0')).join('')
  assert.equal(alles.slice(0, 4), '0100')
  const lengte = parseInt(alles.slice(4, 12), 2)
  const tekst = Array.from({ length: lengte }, (_, i) => String.fromCharCode(parseInt(alles.slice(12 + i * 8, 20 + i * 8), 2))).join('')
  assert.equal(tekst.split('#')[0], link)
  return tekst.split('#')[1]
}

test('een onbekende telefoon komt er alleen in met een lopende code, en dan alleen bij het koppelen', async t => {
  const s = await start(t, { beheer: '192.168.1.29' }), dicht = ['/', '/koppelen', '/instellingen', '/api/status', '/api/huis', '/api/fotos', '/api/koppelen', '/api/instellingen', '/api/agenda', '/app.js']
  for (const pad of [...dicht, '/telefoon', '/telefoon.js']) assert.equal((await s.telefoon(pad)).status, 403, pad)
  assert.equal((await s.telefoon('/api/koppel/begin', { code: 'x' })).status, 403)
  const code = await s.code()
  assert.equal((await s.telefoon('/telefoon')).status, 200)
  for (const pad of dicht) assert.equal((await s.telefoon(pad)).status, 403, pad)
  for (const pad of ['/api/opdracht', '/api/instellingen', '/api/koppelen', '/api/video']) assert.equal((await s.telefoon(pad, { pin: '1234' })).status, 403, pad)
  assert.equal((await s.telefoon('/api/koppel/begin', { code: 'verkeerd' })).status, 403)
  assert.equal((await s.telefoon('/api/koppel/lijst', {})).status, 401)
  const { sleutel } = (await s.telefoon('/api/koppel/begin', { code })).json
  assert.equal((await s.telefoon('/api/koppel/begin', { code })).status, 403, 'een code werkt één keer')
  assert.equal((await s.telefoon('/api/koppel/lijst', { sessie: sleutel })).status, 200)
  assert.equal((await s.scherm('/api/koppel/lijst', { sessie: sleutel })).status, 401, 'een ander apparaat met dezelfde sessie')
  assert.equal((await s.scherm('/api/koppelen')).json.code, 'verbonden')
  s.tijd += 15 * 60_000
  assert.equal((await s.telefoon('/api/koppel/lijst', { sessie: sleutel })).status, 403)
  const laat = await s.code()
  s.tijd += 5 * 60_000
  assert.equal((await s.scherm('/api/koppel/begin', { code: laat })).status, 403)
})

test('de pincode opent de instellingen op het scherm zelf, en verder niets', async t => {
  const s = await start(t, { beheer: '192.168.1.29' }), pinnen = async (pin, h) => s.vraag('/api/slot', { pin }, h)
  assert.equal((await pinnen('1234')).status, 403, 'nog geen pincode')
  await s.code('1234')
  const dicht = await s.vraag('/instellingen'); assert.deepEqual([dicht.status, dicht.headers.get('location')], [303, '/koppelen?slot=huis'])
  for (const pin of ['9999', 1234, '12']) assert.notEqual((await pinnen(pin)).status, 200)
  const open = async () => { const r = await pinnen('1234'); assert.equal(r.status, 200); assert.match(r.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/); return { cookie: r.headers.get('set-cookie').split(';')[0] } }
  const mag = async h => (await s.vraag('/api/instellingen', undefined, h)).status
  let h = await open()
  assert.equal((await s.vraag('/instellingen', undefined, h)).status, 200)
  assert.equal((await s.vraag('/api/instellingen', {}, h)).status, 400, 'opslaan mag, deze keuze is ongeldig')
  assert.deepEqual([await mag(), await mag({ cookie: 'slot=x' }), await mag(h)], [403, 403, 200])
  assert.equal((await s.vraag('/api/instellingen', undefined, h, '[::1]')).status, 403, 'een ander apparaat met dezelfde sleutel')
  // Sleutels toevoegen of een nieuwe pincode kiezen hoort er niet bij.
  assert.equal((await s.vraag('/api/koppel/lijst', {}, h)).status, 401)
  assert.equal((await s.vraag('/api/koppelen', { pin: '5555', nieuw: true }, h)).status, 403)
  s.tijd += 14 * 60_000; assert.equal(await mag(h), 200)
  s.tijd += 14 * 60_000; assert.equal(await mag(h), 200, 'wie bezig is houdt hem open')
  s.tijd += 15 * 60_000; assert.equal(await mag(h), 403)
  h = await open(); await s.vraag('/', undefined, h); assert.equal(await mag(h), 403, 'terug naar de foto\'s doet het slot dicht')
  for (let i = 0; i < 5; i++) await pinnen('0000')
  assert.equal((await pinnen('1234')).status, 429)
})

test('klaar of een nieuwe code stuurt de telefoon weg', async t => {
  const s = await start(t), een = await s.koppel()
  await s.code()
  assert.equal((await een('lijst')).status, 401)
  const twee = await s.koppel()
  assert.equal((await twee('klaar')).status, 200)
  assert.equal((await twee('lijst')).status, 403)
})

test('pincode: na vijf fouten dicht, en de eerste op een gekoppeld paneel alleen vanaf een beheeradres', async t => {
  const s = await start(t, { env: VOL })
  for (const pin of ['123', '123456789', 'abcd', 1234, null]) assert.equal((await s.scherm('/api/koppelen', { pin })).status, 400)
  await s.code()
  for (let i = 0; i < 4; i++) assert.equal((await s.scherm('/api/koppelen', { pin: '9999' })).status, 403)
  assert.equal((await s.scherm('/api/koppelen', { pin: '9999' })).status, 429)
  assert.equal((await s.scherm('/api/koppelen', { pin: '1234' })).status, 429)
  s.tijd += 15 * 60_000
  await s.code()
  await s.code().then(() => s.scherm('/api/koppelen', { pin: '5678', nieuw: true })).then(r => assert.equal(r.status, 200, 'vergeten: opnieuw kiezen op een beheeradres'))
  assert.equal((await s.scherm('/api/koppelen', { pin: '1234' })).status, 403)

  const gast = await start(t, { env: VOL, beheer: '' })
  assert.equal((await gast.scherm('/api/koppelen')).json.magPin, false)
  assert.equal((await gast.scherm('/api/koppelen', { pin: '1234' })).status, 403)
  const leeg = await start(t, { beheer: '' })
  await leeg.code()
  assert.equal((await leeg.scherm('/api/koppelen', { pin: '5678', nieuw: true })).status, 403)
})

test('een leeg paneel start, koppelt zonder herstart en onthoudt alles', async t => {
  const s = await start(t)
  assert.equal((await s.scherm('/api/status')).json.leeg, true)
  assert.deepEqual((await s.scherm('/api/fotos')).json, [])
  assert.deepEqual(s.verzoeken, [])
  const doe = await s.koppel()
  assert.equal((await doe('bewaar', { soort: 'homey', adres: 'homey/', sleutel: ' geheim-h ' })).json.homey, 'hier')
  assert.equal((await doe('bewaar', { soort: 'immich', adres: 'http://immich/api', sleutel: 'geheim-i' })).json.immich, 'hier')
  const r = await doe('bewaar', { soort: 'agenda', adres: 'webcal://agenda/geheim.ics' })
  assert.deepEqual(r.json.agendas.map(a => a.naam), ['Gezin'])
  assert.doesNotMatch(r.tekst, /geheim[-.]/)
  assert.deepEqual(s.verbonden, ['http://homey'])
  assert.ok((await s.scherm('/api/instellingen')).json.bereikt)
  assert.deepEqual((await s.scherm('/api/fotos')).json.map(f => f.id), ['foto-immich'])
  assert.equal((await s.scherm('/api/agenda?maand=2026-09')).json.afspraken[0].titel, 'Tandarts')
  for (const v of s.verzoeken.filter(v => !JSON.stringify(v).includes('geolocation')).slice(0, 3)) assert.equal(v.redirect, 'error', 'een sleutel gaat nooit mee naar een ander adres')
  assert.equal(statSync(join(s.map, 'sleutels.json')).mode & 0o777, 0o600)
  assert.doesNotMatch(readFileSync(join(s.map, 'sleutels.json'), 'utf8'), /1234"/)

  const na = await start(t, { map: s.map })
  assert.equal((await na.scherm('/api/koppelen')).json.agendas, 1)
  assert.deepEqual(na.verbonden, [])
  for (const pad of ['/api/status', '/api/koppelen', '/api/instellingen']) assert.doesNotMatch((await na.scherm(pad)).tekst, /geheim/, pad)
})

test('wat niet werkt verandert niets, en geen melding of log verraadt een sleutel of link', async t => {
  const s = await start(t, { env: VOL }), doe = await s.koppel(), voor = readFileSync(join(s.map, 'sleutels.json'), 'utf8')
  for (const [x, status, tekst] of [
    [{ soort: 'homey', adres: 'weg', sleutel: 'geheim-1' }, 422, /niet bereikt/], [{ soort: 'homey', adres: 'nieuw', sleutel: 'onzin' }, 422, /weigert/],
    [{ soort: 'homey', adres: 'nieuw' }, 400, /sleutel/], [{ soort: 'immich', adres: 'file:///etc/passwd', sleutel: 'geheim-1' }, 400, /adres/],
    [{ soort: 'agenda', adres: 'https://agenda/geheim-fout' }, 422, /geen agenda/], [{ soort: 'agenda', adres: 'https://agenda/dicht' }, 422, /inloggen/],
    [{ soort: 'pin' }, 400, /Onbekend/], [{ soort: '__proto__' }, 400, /Onbekend/],
  ]) {
    const r = await doe('bewaar', x)
    assert.equal(r.status, status, JSON.stringify(x)); assert.match(r.tekst, tekst); assert.doesNotMatch(r.tekst, /geheim[-.]/)
  }
  assert.equal(readFileSync(join(s.map, 'sleutels.json'), 'utf8'), voor)
  assert.deepEqual(s.verbonden, ['http://homey'])
  s.traag = 16 * 60_000
  assert.equal((await doe('bewaar', { soort: 'homey', adres: 'nieuw', sleutel: 'geheim-1' })).status, 401, 'de tijd liep af tijdens de proef')
  assert.equal(readFileSync(join(s.map, 'sleutels.json'), 'utf8'), voor)
  assert.doesNotMatch(s.logs.join('\n'), /geheim/)
})

test('vervangen en weghalen: daarna geldt .env weer', async t => {
  const s = await start(t, { env: { ...VOL, AGENDAS: 'https://agenda/geheim.ics' } }), doe = await s.koppel()
  assert.deepEqual((await doe('lijst')).json.homey, 'env')
  assert.equal((await doe('bewaar', { soort: 'agenda', adres: 'https://agenda/geheim.ics' })).status, 422)
  await s.scherm('/api/fotos')
  await doe('bewaar', { soort: 'immich', adres: 'nieuw', sleutel: 'geheim-2' })
  assert.deepEqual((await s.scherm('/api/fotos')).json.map(f => f.id), ['foto-nieuw'])
  await doe('bewaar', { soort: 'homey', adres: 'nieuw', sleutel: 'geheim-2' })
  assert.equal((await doe('weg', { soort: 'homey' })).json.homey, 'env')
  assert.deepEqual(s.verbonden, ['http://homey', 'http://nieuw', 'http://homey'])
  await doe('weg', { soort: 'immich' })
  assert.deepEqual((await s.scherm('/api/fotos')).json.map(f => f.id), ['foto-immich'])
})

test('een kapot sleutelbestand houdt de start tegen zonder de inhoud te tonen', async t => {
  const map = mkdtempSync(join(tmpdir(), 'koppel-'))
  writeFileSync(join(map, 'sleutels.json'), 'geheim{')
  await assert.rejects(start(t, { map }), e => /niet te lezen/.test(e.message) && !/geheim/.test(e.message))
})

test('adressen: alleen het eigen netwerk, en nooit localhost in de QR-code', () => {
  for (const ip of ['192.168.1.5', '::ffff:10.0.0.4', '172.20.1.1', '::1', 'fd12:3::4', 'fe80::1']) assert.ok(thuisadres(ip), ip)
  for (const ip of ['8.8.8.8', '172.32.0.1', '::ffff:1.2.3.4', '2a02:a400::1', '', undefined]) assert.ok(!thuisadres(ip), ip)
  const net = { vpn: [{ family: 'IPv4', internal: false, address: '10.8.0.2' }], en0: [{ family: 'IPv4', internal: false, address: '192.168.1.9' }], lo: [{ family: 'IPv4', internal: true, address: '127.0.0.1' }] }
  assert.equal(telefoonAdres('localhost:8090', net), '192.168.1.9:8090')
  assert.equal(telefoonAdres('192.168.1.30:8090', net), '192.168.1.30:8090')
  assert.equal(telefoonAdres('localhost:8090', {}), null)
})

test('bericht: alleen Homey met de juiste sleutel, schoon op het scherm, en Gezien haalt het overal weg', async t => {
  const s = await start(t, { env: VOL })
  assert.equal((await s.telefoon('/bericht/x', {})).status, 403)
  assert.equal((await s.telefoon('/api/bericht', {})).status, 403)
  assert.equal((await s.telefoon('/api/gezien', { id: 'x' })).status, 403)
  const { link, qr } = (await s.scherm('/api/bericht', {})).json, pad = new URL(link).pathname
  assert.match(qr, /^<svg/)
  assert.equal((await s.scherm('/api/bericht', {})).json.link, link, 'de link blijft dezelfde')
  const stuur = (waar, body) => fetch(new URL(waar, link).href.replace(/\/\/[^:/]+/, '//127.0.0.1'), { method: 'POST', body })
  const beeld = async (vraag = '') => {
    const r = await fetch(new URL('/api/huis' + vraag, link).href.replace(/\/\/[^:/]+/, '//127.0.0.1')), l = r.body.getReader(), x = JSON.parse(Buffer.from((await l.read()).value).toString().slice(6))
    await l.cancel()
    return x
  }
  const teksten = async () => (await beeld()).berichten.map(b => b.tekst)
  assert.equal((await stuur(pad + 'x', 'nee')).status, 403)
  assert.equal((await stuur(pad, ' \n\u200b ')).status, 400, 'een leeg bericht')
  assert.equal((await stuur(pad, 'x'.repeat(20_000))).status, 400)
  assert.deepEqual(await teksten(), [])
  assert.equal((await stuur(pad, 'De was\r\n is  klaar <b>👨‍👩‍👧</b>')).status, 200)
  await stuur(pad, 'a'.repeat(300))
  await stuur(pad, 'De was is klaar <b>👨‍👩‍👧</b>')
  const nu = await teksten()
  assert.deepEqual([nu.length, nu[0], nu[1].length], [2, 'De was is klaar <b>👨‍👩‍👧</b>', 120], 'nieuwste eerst, en dezelfde tekst niet dubbel')
  const uitleg = await s.telefoon(pad)
  assert.equal(uitleg.status, 200, 'de telefoon die de QR-code scant ziet de link')
  assert.doesNotMatch(s.logs.join('\n'), new RegExp(link.split('/')[4]))
  assert.equal(JSON.parse(readFileSync(`${s.map}/berichten.json`)).length, 2, 'bewaard voor na een herstart')
  await s.scherm('/api/gezien', { id: (await beeld()).berichten[0].id })
  assert.equal((await teksten()).length, 1)
  await s.scherm('/api/bericht', { proef: 'Proef' })
  assert.equal((await teksten())[0], 'Proef')
  s.tijd += 24 * 3600_000
  assert.deepEqual(await teksten(), [], 'na een dag vanzelf weg')
  // Waar iemand loopt gaat alleen naar een scherm dat erom vraagt.
  const soorten = async v => new Set((await beeld(v)).dingen.map(d => d.soort)).has('beweging')
  assert.deepEqual([await soorten(''), await soorten('?beweging=')], [false, true])
})

test('deurbel: alleen Homey met de juiste sleutel, ook voor een camera die niet in het menu staat', async t => {
  const s = await start(t, { env: VOL }), bel = pad => s.telefoon(pad, {}) // de "telefoon" staat op geen enkele lijst, net als Homey
  assert.equal((await bel('/aanbellen/x/cam-webrtc')).status, 403)
  assert.equal((await s.telefoon('/api/bel', {})).status, 403)
  const { link } = (await s.scherm('/api/bel', {})).json, pad = new URL(link).pathname
  assert.equal((await s.scherm('/api/bel', {})).json.link, link, 'de link blijft dezelfde')
  const kijk = async () => (await s.scherm('/api/video', { id: 'cam-webrtc', offer: 'v=0' })).status
  assert.equal(await kijk(), 403, 'zonder vinkje niet te bekijken')
  for (const fout of ['/aanbellen/x/cam-webrtc', '/aanbellen/undefined/cam-webrtc']) assert.equal((await bel(fout)).status, 403)
  assert.equal((await bel(pad + 'lamp-salon')).status, 404)
  assert.equal((await s.telefoon(pad + 'cam-webrtc')).status, 405, 'alleen openen in een browser doet niets')
  const beeld = async () => {
    const r = await fetch(new URL('/api/huis', link).href.replace(/\/\/[^:/]+/, '//127.0.0.1')), l = r.body.getReader(), x = JSON.parse(Buffer.from((await l.read()).value).toString().slice(6))
    await l.cancel()
    assert.ok(!x.dingen.some(d => d.id === 'cam-webrtc'), 'niet tussen de camera\'s')
    return x.bel
  }
  assert.equal(await beeld(), null)
  assert.equal((await bel(pad + 'cam-webrtc')).status, 200)
  const een = await beeld()
  assert.deepEqual([een.id, een.ding.naam, een.ding.live], ['cam-webrtc', 'Deurbel', true])
  assert.notEqual(await kijk(), 403, 'wel zolang er wordt gebeld')
  s.tijd += 151_000
  assert.equal(await kijk(), 403, 'en daarna niet meer')
  await bel(pad + 'cam-webrtc')
  assert.notEqual((await beeld()).nr, een.nr, 'nog een keer bellen telt opnieuw')
  assert.doesNotMatch(s.logs.join('\n'), new RegExp(link.split('/')[4]))
  const opnieuw = await start(t, { env: VOL, map: s.map })
  assert.equal((await opnieuw.telefoon(pad + 'cam-webrtc', {})).status, 200, 'na een herstart werkt de link nog')
  const ander = await start(t, { env: { ...VOL, HOMEY_URL: 'http://192.168.9.9' }, map: s.map })
  assert.equal((await ander.telefoon(pad + 'cam-webrtc', {})).status, 403, 'niet het adres van Homey')
})

test('een beheeradres koppelt zonder code, een ander adres nooit', async t => {
  const agenda = { soort: 'agenda', adres: 'https://agenda/geheim.ics' }
  const s = await start(t, { env: VOL })
  assert.deepEqual((await s.scherm('/api/koppel/bewaar', agenda)).json.agendas.map(a => a.naam), ['Gezin'])
  assert.equal((await s.telefoon('/api/koppel/lijst', {})).status, 403)
  const gewoon = await start(t, { env: VOL, beheer: '192.168.1.29' })
  assert.equal((await gewoon.scherm('/api/koppel/bewaar', agenda)).status, 401)
})

const NU = Date.parse('2026-09-01T06:00:00Z')
const titels = async s => (await s.scherm('/api/agenda?maand=2026-09')).json.afspraken.filter(a => a.dag === '2026-09-01').map(a => `${a.titel}${a.van ? '' : ' heel'}`).sort()

test('Apple: inloggen met een app-wachtwoord, aanvinken en weghalen', async t => {
  const s = await start(t, { product: { microsoft: 'm' } }); s.tijd = NU
  const login = x => s.scherm('/api/koppel/login', { soort: 'apple', adres: 'ik@voorbeeld.nl', sleutel: 'abcd-efgh-ijkl-mnop', ...x })
  assert.equal((await login({ sleutel: 'MijnEchteWachtwoord1' })).status, 400)
  assert.equal(s.lev.verzoeken.length, 0, 'een gewoon wachtwoord gaat nergens heen')
  assert.match((await login({ sleutel: 'aaaa-aaaa-aaaa-aaaa' })).tekst, /weigert/)
  const r = await login()
  assert.deepEqual(r.json.accounts[0].agendas.map(a => [a.naam, a.aan]), [['Thuis & werk', true]], 'zonder Herinneringen')
  assert.doesNotMatch(r.tekst, /abcd-/)
  assert.deepEqual(await titels(s), ['Kapper', 'Sport later'])
  assert.equal((await login()).json.accounts.length, 1, 'opnieuw inloggen geeft geen dubbel account')
  const [a] = (await s.scherm('/api/koppel/lijst', {})).json.accounts
  await s.scherm('/api/koppel/vink', { id: a.id, agenda: a.agendas[0].id, aan: false })
  assert.equal((await s.scherm('/api/status')).json.agenda, false)
  assert.equal((await login()).json.accounts[0].agendas[0].aan, false, 'opnieuw inloggen houdt de vinkjes')
  assert.deepEqual((await s.scherm('/api/koppel/weg', { soort: 'account', id: (await s.scherm('/api/koppel/lijst', {})).json.accounts[0].id })).json.accounts, [])
})

test('Google: een telefoon logt in via de echte inlogdienst, en de state werkt één keer', async t => {
  let lev
  const inst = { id: 'g', geheim: 'geheim-app' }, dienst = maakInlogdienst(inst, (...x) => lev.haal(...x)).listen(0, '127.0.0.1')
  await once(dienst, 'listening'); t.after(() => { dienst.close(); dienst.closeAllConnections() })
  const inlogdienst = `http://127.0.0.1:${dienst.address().port}`
  const s = await start(t, { product: { inlogdienst }, beheer: '192.168.1.29' }); lev = s.lev; s.tijd = NU
  const doe = await s.koppel(), volg = async url => { const r = await fetch(url, { redirect: 'manual' }); return new URL(r.headers.get('location')) }
  /** Van de knop, langs de dienst en Google, terug naar het paneel. */
  const inloggen = async (code = 'goed', state) => {
    const bijGoogle = await volg((await doe('login', { soort: 'google' })).json.link), v = bijGoogle.searchParams
    assert.equal(bijGoogle.origin, 'https://accounts.google.com'); assert.equal(v.get('scope'), 'https://www.googleapis.com/auth/calendar.readonly')
    const terug = await volg(`${inlogdienst}/terug?${new URLSearchParams({ state: state ?? v.get('state'), code })}`)
    assert.equal(terug.hostname, '[::1]', 'terug naar het paneel waar je begon')
    await s.telefoon(terug.pathname + terug.search)
    return v.get('state')
  }
  const lijst = async () => (await doe('lijst')).json
  const oud = await inloggen('fout')
  await inloggen('goed', oud)
  assert.deepEqual((await lijst()).accounts, [], 'een gebruikte state telt niet meer')
  await inloggen()
  const [a] = (await lijst()).accounts
  assert.deepEqual(a.agendas.map(g => [g.naam, g.aan]), [['Eigen', true], ['Feestdagen', false], ['Gezin', true]])
  assert.deepEqual(await titels(s), ['Vakantie heel', 'Zwemles'])
  assert.equal((await s.scherm('/api/agenda?maand=2030-01')).json.gemist, 2, 'te ver weg is onbekend, niet leeg')
  s.tijd += 2 * 3600_000
  assert.equal((await s.scherm('/api/agenda?maand=2026-09')).json.inloggen, false, 'vernieuwen gaat via de dienst')
  s.lev.geweigerd = true; s.tijd += 2 * 3600_000
  assert.equal((await s.scherm('/api/agenda?maand=2026-09')).json.inloggen, true)
  assert.doesNotMatch(s.logs.join(), /geheim|g-toegang/)
  assert.equal((await s.telefoon('/inloggen/google?state=x&code=x')).status, 403, 'zonder lopende code komt een telefoon er niet in')
  const na = await start(t, { map: s.map, beheer: '192.168.1.29' })
  assert.equal((await na.scherm('/api/koppelen')).json.magPin, false, 'met een account is het paneel niet meer leeg')
})

test('de inlogdienst stuurt alleen naar een paneel in een thuisnetwerk', async t => {
  const state = host => `${'a'.repeat(22)}.${Buffer.from(host).toString('base64url')}`
  for (const h of ['192.168.1.5:8090', 'localhost:8090', '[fd00::1]:8090', '10.0.0.1']) assert.equal(paneel(state(h)), `http://${h}`)
  for (const h of ['8.8.8.8', '10.kwaad.nl', 'kwaad.nl', '192.168.1.5@kwaad.nl', '192.168.1.5/x', '172.32.0.1', '']) assert.equal(paneel(state(h)), null, h)
  assert.equal(paneel('x'), null); assert.equal(paneel(null), null)
  const dienst = maakInlogdienst({ id: 'g', geheim: 'geheim-app', adres: 'https://x' }, () => assert.fail('mag niet naar Google')).listen(0, '127.0.0.1')
  await once(dienst, 'listening'); t.after(() => { dienst.close(); dienst.closeAllConnections() })
  const u = `http://127.0.0.1:${dienst.address().port}`
  for (const [pad, body] of [[`/begin?state=${state('kwaad.nl')}&bewijs=${'a'.repeat(43)}`], [`/terug?state=${state('kwaad.nl')}&code=x`], ['/sleutel', 'grant_type=client_credentials'], ['/sleutel', 'grant_type=refresh_token'], ['/sleutel', 'grant_type=__proto__']]) assert.equal((await fetch(u + pad, { redirect: 'manual', ...(body && { method: 'POST', body }) })).status, 400, pad)
})

test('Outlook: wacht op de code, en bewaart de sleutel die Microsoft telkens vervangt', async t => {
  const s = await start(t, { product: { microsoft: 'm' } }); s.tijd = NU; s.lev.ingelogd = false
  const login = klaar => s.scherm('/api/koppel/login', { soort: 'microsoft', klaar })
  const begin = await login()
  assert.equal(begin.json.code, 'ABCD1234'); assert.doesNotMatch(begin.tekst, /geheim/)
  assert.deepEqual((await login(true)).json, { wacht: true })
  s.lev.ingelogd = true
  assert.deepEqual((await login(true)).json.accounts[0].agendas.map(g => g.naam), ['Werk', 'Verjaardagen'])
  assert.deepEqual(await titels(s), ['Overleg', 'Vrij heel'])
  s.tijd += 2 * 3600_000; await titels(s)
  assert.equal(s.lev.vernieuwd, 2, 'twee agenda\'s delen één aanvraag')
  assert.match(readFileSync(join(s.map, 'sleutels.json'), 'utf8'), /geheim-m2/)
})

test('zonder aanmelding bij Google of Microsoft zijn die knoppen er niet', async t => {
  const s = await start(t), l = (await s.scherm('/api/koppel/lijst', {})).json
  assert.deepEqual([l.google, l.microsoft], [false, false])
  for (const soort of ['google', 'microsoft', '__proto__']) assert.equal((await s.scherm('/api/koppel/login', { soort })).status, 400)
})

test('zonder IP-lijst: het eerste scherm kiest de pincode, een volgend scherm typt hem', async t => {
  const s = await start(t, { env: { TOEGESTANE_IPS: '', ...VOL }, beheer: '' })
  const begin = (pin, h) => s.vraag('/api/begin', { pin }, h), koek = r => r.headers.get('set-cookie')?.split(';')[0]
  // Homey staat al in .env en er is geen pincode: een onbekende mag er dan geen kiezen.
  assert.equal((await begin('1234')).status, 403)

  const n = await start(t, { env: { TOEGESTANE_IPS: '' }, beheer: '' }), vraag = (pin, h) => n.vraag('/api/begin', { pin }, h)
  const naar = await n.vraag('/')
  assert.deepEqual([naar.status, naar.headers.get('location')], [303, '/begin'])
  assert.deepEqual((await Promise.all(['/begin', '/begin.js', '/koppel.css', '/homeyview.apk', '/api/status', '/api/koppelen', '/api/instellingen', '/app.js', '/instellingen.js', '/api/fotos'].map(p => n.vraag(p)))).map(r => r.status), [200, 200, 200, 200, 403, 403, 403, 403, 403, 403])
  assert.equal((await n.vraag('/api/koppelen', { pin: '1234' })).status, 403)
  assert.equal((await vraag('12')).status, 400)
  const eerste = await vraag('1234'), a = koek(eerste)
  assert.equal(eerste.status, 200)
  assert.match(eerste.headers.get('set-cookie'), /HttpOnly; SameSite=Lax/)
  assert.ok(!readFileSync(join(n.map, 'sleutels.json'), 'utf8').includes(a.split('=')[1]), 'alleen de hash staat op schijf')
  assert.equal((await n.vraag('/api/status', null, { cookie: a })).status, 200)
  assert.equal((await n.vraag('/api/status', null, { cookie: 'scherm=verzonnen' })).status, 403)
  // Een tweede scherm kan de pincode niet vervangen, alleen kennen.
  assert.equal((await vraag('9999')).status, 403)
  const b = koek(await vraag('1234'))
  assert.notEqual(a, b)
  assert.equal((await n.vraag('/api/status', null, { cookie: b })).status, 200)
  // Een toegelaten scherm heeft voor de instellingen nog steeds de pincode nodig.
  const slot = await n.vraag('/instellingen', null, { cookie: a })
  assert.deepEqual([slot.status, slot.headers.get('location')], [303, '/koppelen?slot=huis'])
  for (let i = 0; i < 5; i++) await vraag('0000')
  assert.equal((await vraag('1234')).status, 429)
  // Een nieuwe pincode zet elk scherm buiten, ook na opnieuw starten.
  execFileSync(process.execPath, ['pincode.js', '5678'], { cwd: new URL('..', import.meta.url), env: { ...process.env, GEGEVENS: n.map } })
  const na = await start(t, { env: { TOEGESTANE_IPS: '' }, beheer: '', map: n.map })
  assert.equal((await na.vraag('/api/status', null, { cookie: a })).status, 403)
  assert.equal((await na.vraag('/api/begin', { pin: '5678' })).status, 200)
})

test('met een IP-lijst blijft alles zo streng als het was', async t => {
  const s = await start(t, { env: { TOEGESTANE_IPS: '192.168.1.29' }, beheer: '' })
  for (const pad of ['/', '/begin', '/begin.js', '/api/begin']) assert.equal((await s.vraag(pad)).status, 403, pad)
  assert.equal((await s.vraag('/api/begin', { pin: '1234' })).status, 403)
})

test('Homey zoeken: alleen in het eigen blok, en alleen wat zich als Homey meldt', async t => {
  const gevraagd = []
  const haal = async url => {
    gevraagd.push(url)
    const { hostname } = new URL(url)
    if (hostname === '192.168.7.20') return new Response('pong', { headers: { 'x-homey-id': 'abc' } })
    if (hostname === '192.168.7.30') return new Response('router')
    throw new Error('niemand')
  }
  assert.deepEqual(await zoekHomey('192.168.7.5:8090', haal), ['192.168.7.20'])
  assert.equal(gevraagd.length, 254)
  for (const host of ['8.8.8.8:80', '127.0.0.1:8090', 'localhost', null]) assert.deepEqual(await zoekHomey(host, haal), [], String(host))
  assert.equal(gevraagd.length, 254)
  const s = await start(t)
  assert.equal((await s.scherm('/api/koppel/zoek', { sessie: 'x' })).status, 200, 'een beheeradres mag zoeken')
  assert.equal((await s.telefoon('/api/koppel/zoek', { sessie: 'x' })).status, 403)
})

test('een bericht: zonder IP-lijst mag elk adres in huis met de sleutel, met een IP-lijst alleen Homey', async t => {
  for (const [ips, goed] of [['', 200], ['127.0.0.1', 403]]) {
    const s = await start(t, { env: { TOEGESTANE_IPS: ips, HOMEY_URL: 'http://192.168.1.20', HOMEY_TOKEN: 'geheim-homey' } })
    const { json: { link } } = await s.scherm('/api/bericht', {}), pad = new URL(link).pathname
    const stuur = p => fetch(s.basis6 + p, { method: 'POST', body: 'De was is klaar' }).then(r => r.status)
    assert.deepEqual([await stuur(pad), await stuur(pad.replace(/.$/, c => c === 'x' ? 'y' : 'x'))], [goed, 403], `lijst "${ips}"`)
  }
})

test('op de Raspberry Pi wijst de naam door naar het IP-adres; een andere naam blijft geweigerd', async t => {
  const s = await start(t, { env: { TOEGESTANE_IPS: '', NAAM: 'homeyview.local' }, beheer: '' }), { port } = new URL(s.basis6)
  const vraag = host => new Promise((klaar, mis) => get({ host: '127.0.0.1', port, path: '/', headers: { host } }, r => { r.resume(); klaar([r.statusCode, r.headers.location]) }).on('error', mis))
  assert.deepEqual(await vraag(`HomeyView.local:${port}`), [302, `http://127.0.0.1:${port}/`])
  assert.deepEqual(await vraag('homeyview.local'), [302, 'http://127.0.0.1/'])
  for (const host of ['homeyview.local.example.com', 'example.com']) assert.equal((await vraag(host))[0], 403, host)
})
