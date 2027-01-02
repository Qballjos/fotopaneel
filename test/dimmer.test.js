import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
// In de browser staan de bestanden in de hoofdmap.
registerHooks({ resolve: (pad, c, verder) => verder(pad === '/regels.js' ? new URL('../public/regels.js', import.meta.url).href : pad, c) })
const { bijgesteld, dimkleur, lampstand, restlicht, schemer } = await import('../public/dimmer.js')

test('de lichtsensor gaat voor de zon, en de zon voor de klok', () => {
  const nu = new Date(2026, 5, 1, 13).getTime(), zon = { op: nu - 6e7 / 3, onder: nu + 6e7 / 3 }
  assert.deepEqual([schemer(5, zon, nu), schemer(200, zon, nu), schemer(0, zon, nu), schemer(9999, zon, nu)], [1, 0, 1, 0])
  assert.ok(schemer(30, zon, nu) > .4 && schemer(30, zon, nu) < .6)
  assert.equal(schemer(null, zon, nu), 0)
  assert.equal(schemer(null, { op: nu - 9e7, onder: nu - 5e7 }, nu), 1)
  assert.deepEqual([13, 21, 3].map(u => schemer(null, null, new Date(2026, 5, 1, u).getTime())), [0, 1, 1])
})

test('een lichtsensor die te weinig ziet is bij te stellen; zonder bijstelling verandert er niets', () => {
  assert.deepEqual([bijgesteld(7, 0), bijgesteld(null, 1), bijgesteld(5, 1)], [7, null, 200])
  assert.equal(schemer(bijgesteld(5, 1), null, 0), 0)
})

test('dimmen maakt nooit helemaal zwart, en warmte haalt vooral blauw weg', () => {
  assert.deepEqual(dimkleur(1, 0), [255, 255, 255])
  assert.deepEqual(dimkleur(0, 0), [51, 51, 51])
  assert.deepEqual(dimkleur(1, 1), [255, 204, 128])
})

test('de lamp gaat nooit helemaal uit en loopt op tot vol', () => {
  assert.equal(lampstand(1), 1)
  assert.ok(lampstand(0) > .01 && lampstand(0) < lampstand(.23) && lampstand(.23) < lampstand(.53))
  // Kan de lamp zo laag, dan blijft de laag doorzichtig; anders maakt de laag het af, maar nooit zwart.
  assert.deepEqual(dimkleur(restlicht(.15, .08), 0), [255, 255, 255])
  assert.ok(dimkleur(restlicht(.04, .08), 0)[0] < 200 && dimkleur(restlicht(lampstand(0), .08), 0)[0] > 100)
})
