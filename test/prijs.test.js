import assert from 'node:assert/strict'
import { test } from 'node:test'
import { leesPrijzen } from '../prijs.js'
import { prijsdelen } from '../public/regels.js'

const UUR = 3600_000, BEGIN = Date.parse('2026-03-02T23:00:00Z')
const dag = (prijzen, stap = UUR, meer = {}) => ({ priceUnit: 'EUR', pricesPerInterval: prijzen.map((value, i) => ({ periodStart: new Date(BEGIN + i * stap).toISOString(), value })), ...meer })

test('prijzen: kwartieren worden uren, ook als Homey ze dubbel noemt', () => {
  const d = dag([.1, .2, .3, .4, .5, .5, .5, .5], UUR / 4)
  d.pricesPerInterval.push(...structuredClone(d.pricesPerInterval), { periodStart: 'onzin', value: 1 }, { periodStart: new Date(BEGIN).toISOString(), value: null })
  assert.deepEqual(leesPrijzen([d, null]), { munt: 'EUR', kaal: true, uren: [{ van: BEGIN, prijs: .25 }, { van: BEGIN + UUR, prijs: .5 }] })
  for (const leeg of [null, {}, { pricesPerInterval: [] }, []]) assert.equal(leesPrijzen([leeg]), null)
  assert.equal(leesPrijzen([{ ...dag([1]), priceUnit: 'cent/kWh' }]).munt, null)
})

test('prijzen: belasting en kosten tellen mee, en anders staat erbij dat ze ontbreken', () => {
  const kosten = (l, h, g) => ({ lowestPriceWithUserCosts: l, highestPriceWithUserCosts: h, averagePriceWithUserCosts: g })
  const p = leesPrijzen([dag([-.1, 0, .2], UUR, kosten(.029, .392, .1903333))]) // 21% btw en 15 cent
  assert.deepEqual([p.kaal, p.uren.map(u => u.prijs)], [false, [.029, .15, .392]])
  assert.equal(leesPrijzen([dag([.1, .1], UUR, kosten(.25, .25, .25))]).uren[0].prijs, .25)
  assert.equal(leesPrijzen([dag([-.1, 0, .2], UUR, kosten(.029, .392, .3))]).kaal, true, 'het gemiddelde klopt niet')
  assert.deepEqual(leesPrijzen([dag([.1, .2], UUR, kosten(.2, .3, .25)), { ...dag([]), pricesPerInterval: [{ periodStart: new Date(BEGIN + 24 * UUR).toISOString(), value: .1 }] }]).uren.map(u => u.prijs), [.1, .2, .1], 'twee dagen door elkaar: allebei kaal')
})

test('prijs: nu, de goedkoopste drie uur achter elkaar en het duurste uur', () => {
  const uren = [.3, .1, .4, .2, .2, .2, .5].map((prijs, i) => ({ van: BEGIN + i * UUR, prijs }))
  const p = prijsdelen(uren, BEGIN + 1.5 * UUR)
  assert.deepEqual([p.nu, p.goedkoop.map(u => u.van), p.duur.prijs, p.komt.length], [.1, [3, 4, 5].map(i => BEGIN + i * UUR), .5, 6])
  assert.equal(prijsdelen(uren.filter((_, i) => i !== 3), BEGIN).goedkoop.every((u, i) => u.van === BEGIN + i * UUR), true, 'een gat breekt het blok')
  assert.equal(prijsdelen(uren, BEGIN + 6 * UUR).goedkoop, null)
  assert.equal(prijsdelen(uren, BEGIN + 7 * UUR), null, 'prijzen van gisteren zeggen niets over nu')
  assert.equal(prijsdelen(uren, BEGIN - 1), null)
})
