import assert from 'node:assert/strict'
import { test } from 'node:test'
import { maakHuis } from '../huis.js'
import { luchtPerKamer, luchtVan, maakLuchtwacht } from '../lucht.js'
import { nepAntwoorden } from './nephomey.js'

const MIN = 60_000
const PLAATSEN = [{ id: 'bad', naam: 'Badkamer' }, { id: 'slaap', naam: 'Slaapkamer' }]
const meter = (zone, waarden, meer = {}) => ({ zone, waarden, op: 0, beschikbaar: true, ...meer })

test('lucht: buiten en in de koelkast telt niet, en een apparaat houdt zijn eigen soort', () => {
  assert.equal(luchtVan('sensor', { measure_temperature: {} }), null)
  assert.equal(luchtVan('sensor', { measure_humidity: {}, measure_rain: {} }), null)
  assert.equal(luchtVan('fridge', { measure_humidity: {} }), null)
  assert.deepEqual(luchtVan('sensor', { measure_co2: {} }), { co2: 'measure_co2' })
  const a = nepAntwoorden()
  a.devices.klimaat.capabilitiesObj.measure_humidity = { id: 'measure_humidity', type: 'number', value: 61, lastUpdated: 5 }
  const huis = maakHuis(a), l = huis.lucht.find(x => x.id === 'klimaat')
  assert.deepEqual([l.zone, l.waarden, l.op, huis.dingen.get('klimaat').soort], ['salon', { vocht: 61 }, 5, 'klimaat'])
})

test('lucht per kamer: de hoogste waarde, en een sensor die zwijgt telt niet mee', () => {
  const l = [meter('slaap', { vocht: 50.4, co2: 843 }), meter('slaap', { vocht: 58 }), meter('bad', { vocht: 80 }, { beschikbaar: false }), meter('bad', { vocht: null })]
  assert.deepEqual(luchtPerKamer(l, PLAATSEN, MIN), [{ id: 'slaap', naam: 'Slaapkamer', vocht: 58, co2: 840 }])
  assert.deepEqual(luchtPerKamer(l, PLAATSEN, 25 * 60 * MIN), [])
})

test('luchten: pas na twintig minuten, en weg als het echt beter is', () => {
  let nu = 1e12
  const w = maakLuchtwacht(() => nu), toon = (vocht, co2) => { const k = [{ id: 'bad', naam: 'Badkamer', vocht, co2 }]; w.kijk(k); return Boolean(w.toon(k)[0].luchten) }
  assert.equal(toon(75), false)
  nu += 19 * MIN; assert.equal(toon(72), false)
  nu += MIN; assert.equal(toon(68), true, 'tussen de grenzen blijft hij staan')
  assert.equal(toon(64), false)
  assert.equal(toon(50, 1250), false)
  nu += 20 * MIN; assert.equal(toon(50, 1100), true)
  w.kijk([]); assert.equal(toon(75), false, 'een kamer die weg was begint opnieuw')
})
