import test from 'node:test'
import assert from 'node:assert/strict'
import { GELUIDEN, KEUZES, gekozen, kies, luid, zetLuid } from '../public/piep.js'

test('elke keuze heeft een geluid, en wekker, timer en alarm passen in de 2 seconden tot de herhaling', () => {
  for (const [soort, lijst] of Object.entries(KEUZES)) for (const g of lijst) {
    const { naam, tonen } = GELUIDEN[g]
    assert.ok(naam && (tonen.length || g === 'uit'), g)
    for (const [hoog, na, duur, sterk = 1] of tonen) {
      assert.ok(hoog >= 500 && duur > 0 && sterk > 0 && sterk <= 1, g)
      if (['wekker', 'klaar', 'alarm'].includes(soort)) assert.ok(na + duur <= 2, g)
    }
  }
  assert.ok(!KEUZES.wekker.includes('uit') && !KEUZES.klaar.includes('uit')) // een wekker zonder geluid is een vergissing
})

test('een onbekende bewaarde keuze valt terug op het eerste geluid', t => {
  const bewaard = new Map()
  globalThis.localStorage = { getItem: k => bewaard.get(k) ?? null, setItem: (k, v) => bewaard.set(k, v) }
  t.after(() => { delete globalThis.localStorage })
  assert.equal(gekozen('wekker'), 'piep')
  kies('wekker', 'vogels'); kies('bel', 'marimba')
  assert.deepEqual([gekozen('wekker'), gekozen('klaar'), gekozen('bel')], ['vogels', 'piep', 'dingdong'])
})

test('in de kiosk-app is er één volume: dat van Android', t => {
  const bewaard = new Map([['volume', '.2']])
  globalThis.localStorage = { getItem: k => bewaard.get(k) ?? null, setItem: (k, v) => bewaard.set(k, v) }
  let sterk = .8
  globalThis.android = { volume: () => sterk, zetVolume: w => { sterk = w } }
  t.after(() => { delete globalThis.localStorage; delete globalThis.android })
  zetLuid(.4)
  assert.deepEqual([luid(), bewaard.get('volume')], [.4, '.2'])
  delete globalThis.android
  zetLuid(.6)
  assert.equal(luid(), .6)
})
