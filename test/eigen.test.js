import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { jpegMaat } from '../eigen.js'
import { leesInstellingen, maakServer } from '../server.js'

/** Kleinste kop van een JPEG: een APP0-blok en daarna de maten. */
const jpeg = (b, h) => Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 2, 0xff, 0xc0, 0, 11, 8, h >> 8, h & 255, b >> 8, b & 255, 1, 1, 0x11, 0, 0xff, 0xd9])

/** Het scherm (en beheer) praat via 127.0.0.1; de telefoon via ::1 staat op geen enkele lijst. */
async function start(t, { map = mkdtempSync(join(tmpdir(), 'eigen-')), immich, beheer = '127.0.0.1' } = {}) {
  t.mock.method(console, 'error', () => {})
  const inst = leesInstellingen({ TOEGESTANE_IPS: '127.0.0.1', BEHEER_IPS: beheer, GEGEVENS: map, ...(immich && { IMMICH_URL: 'http://immich', IMMICH_API_KEY: 'geheim' }) })
  const server = maakServer(inst, async url => {
    if (immich === 'weg') throw new Error('onbereikbaar')
    return Response.json(url.endsWith('/albums') ? [{ id: 'x', albumName: 'Fotopaneel' }] : { assets: { items: [{ id: 'uit-immich', width: 4, height: 3 }], nextCursor: null } })
  }).listen(0, '::')
  await once(server, 'listening')
  t.after(() => { server.close(); server.closeAllConnections() })
  const via = host => async (pad, inhoud) => {
    const basis = `http://${host}:${server.address().port}`
    const r = await fetch(basis + pad, inhoud && { method: 'POST', body: JSON.stringify(inhoud), headers: { 'content-type': 'application/json', origin: basis } })
    const bytes = Buffer.from(await r.arrayBuffer())
    return { status: r.status, bytes, json: r.headers.get('content-type')?.includes('json') ? JSON.parse(bytes) : null }
  }
  const scherm = via('127.0.0.1')
  return { map, scherm, telefoon: via('[::1]'), voeg: b => scherm('/api/koppel/foto', { foto: b.toString('base64') }), ids: async () => (await scherm('/api/fotos')).json?.map(f => f.id) }
}

test('maten komen uit de JPEG zelf', () => {
  assert.deepEqual(jpegMaat(jpeg(1920, 1080)), { breedte: 1920, hoogte: 1080 })
  for (const b of [Buffer.alloc(0), Buffer.from('<svg/>'), jpeg(10, 10).subarray(0, 12), jpeg(0, 10), Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])]) assert.equal(jpegMaat(b), null)
})

test('zonder Immich: toevoegen, tonen, bewaren na een herstart en weghalen', async t => {
  const s = await start(t)
  const leeg = (await s.scherm('/api/status')).json
  assert.equal(leeg.leeg, true)
  const r = await s.voeg(jpeg(1920, 1080))
  assert.equal(r.status, 200)
  const [id] = r.json.fotos
  assert.deepEqual((await s.scherm('/api/fotos')).json, [{ id, breedte: 1920, hoogte: 1080, plaats: '' }])
  for (const pad of [`/foto/${id}`, `/foto/${id}/klein`]) assert.deepEqual((await s.scherm(pad)).bytes, jpeg(1920, 1080))
  const vol = (await s.scherm('/api/status')).json
  assert.equal(vol.leeg, false); assert.notEqual(vol.fotos, leeg.fotos)
  assert.equal((await s.scherm('/api/instellingen')).json.eigenFotos, 1)

  mkdirSync(join(s.map, 'los')); writeFileSync(join(s.map, 'los', `${id}.png`), '')
  writeFileSync(join(s.map, 'fotos', 'vreemd.jpg'), 'x'); writeFileSync(join(s.map, 'fotos', `${id}.jpg.nieuw`), 'x')
  const later = await start(t, { map: s.map })
  assert.deepEqual(await later.ids(), [id])
  assert.equal((await later.scherm(`/foto/${id}/los`)).status, 204)
  assert.deepEqual((await later.scherm('/api/koppel/weg', { soort: 'foto', id })).json.fotos, [])
  assert.notEqual((await later.scherm('/api/status')).json.fotos, vol.fotos)
  assert.deepEqual(readdirSync(join(s.map, 'los')), [])
  assert.ok(!readdirSync(join(s.map, 'fotos')).includes(`${id}.jpg`))
  assert.equal((await later.scherm(`/foto/${id}`)).status, 404)
})

test('naast Immich, en ook als Immich niet te bereiken is', async t => {
  const s = await start(t, { immich: 'goed' })
  await s.voeg(jpeg(800, 600))
  const ids = await s.ids()
  assert.equal(ids.length, 2); assert.match(ids[0], /^eigen-800x600-/); assert.equal(ids[1], 'uit-immich')
  const weg = await start(t, { immich: 'weg' })
  assert.equal((await weg.scherm('/api/fotos')).status, 503)
  await weg.voeg(jpeg(800, 600))
  assert.equal((await weg.ids()).length, 1)
})

test('geen foto, te groot of een vreemd nummer verandert niets', async t => {
  const s = await start(t)
  await s.voeg(jpeg(4, 3))
  for (const foto of [undefined, 7, '', Buffer.from('<svg onload=x>').toString('base64')]) assert.equal((await s.scherm('/api/koppel/foto', { foto })).status, 422)
  assert.equal((await s.voeg(Buffer.concat([jpeg(4, 3), Buffer.alloc(5_000_000)]))).status, 400)
  for (const id of ['../sleutels', 'eigen-4x3', undefined]) assert.equal((await s.scherm('/api/koppel/weg', { soort: 'foto', id })).status, 404)
  assert.equal((await s.ids()).length, 1)
})

test('een telefoon mag alleen met een lopende code, en ziet nooit foto\'s uit Immich', async t => {
  const s = await start(t, { immich: 'goed' })
  const id = (await s.voeg(jpeg(4, 3))).json.fotos[0], foto = jpeg(4, 3).toString('base64')
  assert.equal((await s.telefoon('/api/koppel/foto', { foto })).status, 403)
  assert.equal((await s.telefoon(`/foto/${id}`)).status, 403)
  await s.scherm('/api/koppelen', { pin: '1234' }) // nu loopt er een code, maar deze telefoon heeft hem niet
  assert.equal((await s.telefoon('/api/koppel/foto', { foto })).status, 401)
  assert.equal((await s.telefoon('/api/koppel/weg', { soort: 'foto', id })).status, 401)
  assert.equal((await s.telefoon(`/foto/${id}`)).status, 200)
  for (const pad of ['/foto/uit-immich', `/foto/${id}/los`, '/api/fotos']) assert.equal((await s.telefoon(pad)).status, 403, pad)
  assert.equal((await s.ids()).length, 2)
})

test('een scherm zonder beheer kan niets toevoegen of een eerste pincode kiezen als er al foto\'s zijn', async t => {
  const eerst = await start(t)
  await eerst.voeg(jpeg(4, 3))
  const s = await start(t, { map: eerst.map, beheer: '192.0.2.1' })
  assert.equal((await s.voeg(jpeg(4, 3))).status, 401)
  assert.equal((await s.scherm('/api/koppelen', { pin: '1234' })).status, 403)
})
