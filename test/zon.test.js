import { test } from 'node:test'
import assert from 'node:assert/strict'
import { zontijden } from '../zon.js'
import { duister, themakleuren } from '../public/regels.js'

const bijna = (ms, tijd) => assert.ok(Math.abs(ms - Date.parse(tijd)) < 5 * 60_000, `${new Date(ms).toISOString()} is niet ${tijd}`)

test('zontijden kloppen op een paar minuten, ook na middernacht en aan de andere kant van de wereld', () => {
  const amsterdam = { latitude: 52.3676, longitude: 4.9041 }
  for (const nu of ['2024-06-20T00:30Z', '2024-06-20T12:00Z', '2024-06-20T22:00Z']) {
    const z = zontijden(amsterdam, Date.parse(nu))
    bijna(z.op, '2024-06-20T03:18Z'); bijna(z.onder, '2024-06-20T20:06Z')
  }
  const sydney = zontijden({ latitude: -33.8688, longitude: 151.2093 }, Date.parse('2024-06-20T02:00Z'))
  bijna(sydney.op, '2024-06-19T21:00Z'); bijna(sydney.onder, '2024-06-20T06:54Z')
})

test('poolnacht is donker en pooldag is licht', () => {
  const tromso = { latitude: 69.65, longitude: 18.96 }, bij = t => duister('automatisch', zontijden(tromso, Date.parse(t)), Date.parse(t))
  assert.deepEqual([bij('2024-12-21T11:00Z'), bij('2024-06-21T23:00Z')], [1, 0])
})

test('thema: vast, of vloeiend rond de zon', () => {
  const uur = 3_600_000, zon = { op: 8 * uur, onder: 17 * uur }, bij = u => duister('automatisch', zon, u * uur)
  assert.deepEqual([3, 8, 12, 16.5, 16.75, 17, 17.5, 23].map(bij), [1, .5, 0, 0, .25, .5, 1, 1])
  assert.deepEqual([duister('licht', null, 0), duister('donker', zon, 12 * uur), duister(undefined, zon, 12 * uur), duister('automatisch', null, 12 * uur)], [0, 1, 1, 1])
})

test('tekst blijft leesbaar op de waas, in elke stap van de overgang', () => {
  const helder = k => { const [r, g, b] = k.split(' ').map(x => { x /= 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4 }); return .2126 * r + .7152 * g + .0722 * b }
  for (let n = 0; n <= 1; n += 1 / 240) {
    const k = themakleuren(n), [a, b] = [helder(k.inkt), helder(k.waas)].sort((x, y) => y - x), contrast = (a + .05) / (b + .05)
    assert.ok(contrast >= 4, `${n.toFixed(3)}: ${contrast.toFixed(2)}`)
  }
})
