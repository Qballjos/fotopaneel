import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { maakEnergie, overzicht } from '../energie.js'

const op = (dag, uur, minuut = 0) => new Date(2026, 11, dag, uur, minuut).getTime()
const rond = x => x && Object.fromEntries(Object.entries(x).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 1000) / 1000 : v]))
const map = () => mkdtempSync(join(tmpdir(), 'energie-'))

test('per minuut meten geeft per uur en per dag het juiste verbruik, ook na een herstart', () => {
  const m = map()
  let t = op(29, 10, 30), e = maakEnergie(m, () => t)
  // Elke minuut 0,01 kWh erbij; tussen 11 en 12 uur gaat er ook stroom terug.
  for (let i = 0; i <= 150; i++, t += 60_000) {
    if (i === 70) { e.bewaar(); e = maakEnergie(m, () => t) }
    e.meet([{ id: 'p1', van: 1000 + i / 100, naar: 500 + Math.min(60, Math.max(0, i - 30)) / 50 }, { id: 'dak', zon: 20 + i / 10 }])
  }
  t -= 60_000 // 13:00
  const o = e.overzicht()
  assert.deepEqual([10, 11, 12, 13].map(u => rond(o.uren[u])), [{ van: .3, naar: 0, zon: 3 }, { van: .6, naar: 1.2, zon: 6 }, { van: .6, naar: 0, zon: 6 }, null])
  assert.deepEqual(rond(o.dagen.at(-1)), { dag: '2026-12-29', van: 1.5, naar: 1.2, zon: 15 })
  assert.equal(o.dagen.length, 30)
  assert.equal(o.dagen[0].dag, '2026-11-30')
  assert.equal(o.sinds, op(29, 10, 30))
})

test('een gat, een nieuwe teller en middernacht geven nooit een verzonnen staaf', () => {
  const gat = overzicht({ p1: [{ t: op(29, 8), van: 10 }, { t: op(29, 9), van: 11 }, { t: op(29, 14), van: 15 }] }, op(29, 15))
  assert.deepEqual([gat.uren[8], gat.uren[9], gat.uren[13]], [{ van: 1 }, null, null])
  assert.equal(gat.dagen.at(-1).van, 5, 'binnen één dag telt het gat wel mee bij de dag')
  const nacht = overzicht({ p1: [{ t: op(27, 8), van: 10 }, { t: op(29, 9), van: 40 }] }, op(29, 15))
  assert.ok(nacht.dagen.every(d => d.van === undefined))
  const terug = overzicht({ p1: [{ t: op(29, 8), van: 25000 }, { t: op(29, 9), van: .2 }, { t: op(29, 10), van: 1.2 }, { t: op(29, 11), van: 25000 }] }, op(29, 15))
  assert.equal(terug.dagen.at(-1).van, 1)
  const middernacht = overzicht({ p1: [{ t: op(28, 23), van: 1 }, { t: op(29, 0), van: 2 }, { t: op(29, 1), van: 4 }] }, op(29, 15))
  assert.deepEqual(middernacht.dagen.slice(-2).map(d => d.van), [1, 2])
})

test('een teller die binnen het uur opnieuw begint kost alleen dat moment', () => {
  let t = op(29, 10)
  const e = maakEnergie(map(), () => t)
  for (const van of [100, 100.5, 0, .5, 1]) { e.meet([{ id: 'p1', van }]); t += 60_000 }
  assert.equal(e.overzicht().uren[10].van, 1.5)
})

test('zonder teller wordt er niets bewaard, en een kapot bestand houdt het paneel niet tegen', () => {
  const m = map(), leeg = maakEnergie(m)
  leeg.meet([{ id: 'p1', van: null }]); leeg.bewaar()
  assert.ok(!leeg.heeft() && !existsSync(join(m, 'energie.json')))
  for (const inhoud of ['{half', 'null', '{"p1":[{}]}']) {
    writeFileSync(join(m, 'energie.json'), inhoud)
    assert.ok(!maakEnergie(m).heeft())
    assert.ok(existsSync(join(m, 'energie.json.kapot')))
  }
})
