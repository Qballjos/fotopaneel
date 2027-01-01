import assert from 'node:assert/strict'
import { test } from 'node:test'
import { standVan, voortgangVan, volgApparaten } from '../apparaten.js'
import { iemandBij, maakHuis } from '../huis.js'
import { maakHomey } from '../homey.js'
import { isVerlaten, vertrekdelen } from '../public/regels.js'
import { nepAntwoorden, nepApi } from './nephomey.js'

const MIN = 60_000
const app = (caps, waarden, meer = {}) => ({ id: 'a', naam: 'A', beschikbaar: true, caps, waarden, op: 0, ...meer })
const BOSCH = { deel: 'bshc_string.progress', rest: 'bshc_string.remaining_time', aan: 'onoff' }

test('voortgang: alleen bekende namen, en in rust ziet niets eruit als bezig', () => {
  assert.equal(voortgangVan({ measure_parity_progress: {}, measure_power: {} }), null)
  assert.deepEqual(voortgangVan({ progress: {}, onoff: {} }), { deel: 'progress', aan: 'onoff' })
  const s = (...a) => standVan(app(...a))
  assert.equal(s(BOSCH, { deel: '0%', rest: '170:00', aan: false }).stand, 'rust')
  assert.equal(s(BOSCH, { deel: '0%', rest: '170:00', aan: true }).stand, 'rust')
  assert.deepEqual(s(BOSCH, { deel: '45%', rest: '82:30', aan: true }), { stand: 'bezig', deel: 45, rest: 82 })
  assert.deepEqual(s(BOSCH, { deel: '3%', rest: 'Loading...', aan: true }), { stand: 'bezig', deel: 3, rest: null })
  assert.equal(s(BOSCH, { deel: null, rest: null, aan: true }).stand, 'rust')
  const PRINT = { deel: 'bambu_progress_percentage', rest: 'bambu_progress_time_remaining' }
  assert.equal(s(PRINT, { deel: 100, rest: '0 min' }).stand, 'rust')
  assert.equal(s(PRINT, { deel: 20, rest: '95 min' }).rest, 95)
  assert.equal(s({ staat: 'operational_state' }, { staat: 'running' }).stand, 'bezig')
  assert.equal(s({ staat: 'measure_applianceState' }, { staat: 'End Of Cycle' }).stand, 'rust')
  assert.equal(s({ rest: 'lg_remain_time' }, { rest: '2:50' }).stand, 'rust', 'uren of minuten is niet te zien')
  assert.equal(standVan(app(BOSCH, { deel: '45%' }, { beschikbaar: false })).stand, null)
})

test('klaar: één keer, niet bij het starten en niet als iemand hem stopt', () => {
  let nu = 10 * 60 * MIN
  const proef = (caps, ...standen) => {
    const klaar = [], begint = [], l = volgApparaten(a => klaar.push(a.id), a => begint.push(a.id), () => nu)
    for (const w of standen) { l.kijk([app(caps, w, { op: nu, ...w.meer })]); nu += MIN }
    return [klaar.length, begint.length]
  }
  const aan = true, loopt = { deel: '97%', rest: '4:00', aan }, op = { deel: null, rest: null, aan }
  assert.deepEqual(proef(BOSCH, loopt, op, op, op), [1, 1])
  assert.deepEqual(proef(BOSCH, op, op, op), [0, 0])
  assert.deepEqual(proef(BOSCH, loopt, op, loopt, loopt), [0, 1], 'de app herstartte')
  assert.deepEqual(proef(BOSCH, { deel: '40%', rest: '90:00', aan }, { ...op, aan: false }, { ...op, aan: false }), [0, 1], 'halverwege uitgezet')
  assert.deepEqual(proef(BOSCH, loopt, { ...op, meer: { beschikbaar: false } }, { ...op, meer: { beschikbaar: false } }), [0, 1])
  const STAAT = { staat: 'operational_state' }
  assert.deepEqual(proef(STAAT, { staat: 'running' }, { staat: 'stopped' }, { staat: 'stopped' }), [1, 1])
  assert.deepEqual(proef(STAAT, { staat: 'running' }, { staat: 'error' }, { staat: 'stopped' }, { staat: 'stopped' }), [0, 1])

  const l = volgApparaten(() => assert.fail('niet klaar'), () => {}, () => nu), vast = [app(BOSCH, { deel: '43%', rest: '80:00', aan }, { op: nu })]
  assert.deepEqual(l.bezig(vast), [{ id: 'a', naam: 'A', deel: 43, rest: 80, pauze: undefined }])
  l.kijk(vast); nu += 31 * MIN; l.kijk(vast); nu += MIN; l.kijk(vast)
  assert.deepEqual(l.bezig(vast), [], 'wat stil blijft staan is gestopt')
})

test('een wasmachine met lekmelder houdt zijn alarm, en zijn voortgang loopt live mee', async () => {
  const api = nepApi(), homey = maakHomey(async () => api)
  await homey.werkBij()
  try {
    assert.equal(homey.huis.dingen.get('wasmachine').soort, 'rook')
    const was = () => homey.huis.apparaten.find(a => a.id === 'wasmachine')
    api.meld('wasmachine', 'operational_state', 'running'); api.meld('wasmachine', 'progress', 30)
    assert.deepEqual(was().waarden, { deel: 30, staat: 'running' })
    await homey.werkBij()
    api.meld('wasmachine', 'progress', 31)
    assert.equal(was().waarden.deel, 31, 'ook na het verversen')
    api.meld('wasmachine', 'alarm_water', true)
    assert.equal(homey.huis.dingen.get('wasmachine').waarden.alarm_water, true)
  } finally { homey.stop() }
})

test('niemand bij het scherm: bij twijfel blijft het aan', () => {
  const huis = maakHuis(nepAntwoorden())
  assert.equal(iemandBij(huis, ['beweging', 'aanwezig']).nu, true)
  assert.equal(iemandBij(huis, ['aanwezig']).nu, false)
  for (const ids of [[], ['bestaat-niet'], ['aanwezig', 'bestaat-niet'], ['deur']]) assert.equal(iemandBij(huis, ids), null)
  huis.dingen.get('aanwezig').beschikbaar = false
  assert.equal(iemandBij(huis, ['aanwezig']), null)
  const nu = 100 * MIN, weg = { nu: false, op: nu - 20 * MIN }
  assert.equal(isVerlaten(15, weg, 0, nu), true)
  for (const a of [[0, weg, 0], [30, weg, 0], [15, null, 0], [15, { ...weg, nu: true }, 0], [15, weg, nu - MIN]]) assert.equal(isVerlaten(...a, nu), false)
})

test('weggaan: het hele huis, en een sensor die zwijgt is niet dicht', () => {
  const d = (soort, naam, waarden, beschikbaar = true) => ({ soort, naam, waar: '', waarden, beschikbaar })
  const u = vertrekdelen([
    d('contact', 'open', { alarm_contact: true }), d('contact', 'dicht', { alarm_contact: false }), d('contact', 'leeg', { alarm_contact: null }), d('contact', 'weg', { alarm_contact: false }, false),
    d('lamp', 'aan', { onoff: true }), d('lamp', 'uit', { onoff: false }), d('schakelaar', 'vriezer', { onoff: true }), d('speaker', 'speelt', { speaker_playing: true }),
    d('klimaat', 'warm', { target_temperature: 21, thermostat_mode: 'heat' }), d('klimaat', 'uit', { target_temperature: 21, thermostat_mode: 'off' }), d('klimaat', 'eco', { target_temperature: 21, nest_thermostat_eco: true }),
  ])
  const namen = l => l.map(x => x.naam)
  assert.deepEqual([u.deuren, namen(u.open), namen(u.onbekend), namen(u.aan), namen(u.warm)], [4, ['open'], ['leeg', 'weg'], ['aan', 'speelt'], ['warm']])
})
