import test from 'node:test'
import assert from 'node:assert/strict'
import { flownaam, maakHuis, moodnaam, opPlek, toegestaan, vanzelfOp } from '../huis.js'
import { maakHomey } from '../homey.js'
import { nepAntwoorden, nepApi } from './nephomey.js'
import { stroomNu } from '../huis.js'

const huis = maakHuis(nepAntwoorden())
const op = (plek, keuzes) => opPlek(huis, plek, keuzes).map(d => d.id).sort()
const los = lijst => lijst.filter(id => !['rookmelder', 'leksensor', 'deur', 'raam', 'beweging', 'aanwezig', 'wasmachine'].includes(id))

test('elk niveau werkt: kamer, verdieping en huis', () => {
  assert.deepEqual(los(op('salon')), ['klimaat', 'lamp-salon', 'mood-onder', 'speaker', 'stekkerlamp'])
  assert.deepEqual(los(op('onder')), ['klimaat', 'lamp-kook', 'lamp-salon', 'mood-onder', 'speaker', 'stekkerlamp'])
  assert.deepEqual(los(op('huis')), ['klimaat', 'lamp-boven', 'lamp-kook', 'lamp-salon', 'mood-boven', 'mood-onder', 'rolgordijn', 'speaker', 'stekkerlamp'])
})

test('stopcontact, zonnescherm, camera en flow komen er alleen met een vinkje op', () => {
  const zonder = op('huis')
  for (const id of ['vriezer', 'zonnescherm', 'cam-rtsp', 'cam-webrtc', 'flow-hand', 'flow-adv']) assert.ok(!zonder.includes(id), id)
  const met = op('salon', { plaatsen: { salon: { erbij: ['vriezer', 'flow-hand', 'lamp-boven'], weg: ['speaker'] } } })
  for (const id of ['vriezer', 'flow-hand', 'lamp-boven']) assert.ok(met.includes(id), id)
  assert.ok(!met.includes('speaker'))
})

test('camera, deur en rook horen bij het hele huis, op elke plek', () => {
  assert.ok(op('salon').includes('speaker'))
  for (const plek of ['salon', 'huis']) assert.ok(!op(plek, { huis: { erbij: [], weg: ['speaker'] } }).includes('speaker'), 'uitgezet bij Muziek')
  const keuzes = { huis: { erbij: ['cam-rtsp'], weg: ['deur', 'rookmelder'] } }
  for (const plek of ['salon', 'boven', 'huis', null, 'bestaat-niet']) {
    const ids = op(plek, keuzes)
    assert.ok(ids.includes('cam-rtsp') && !ids.includes('deur'), String(plek))
    assert.ok(ids.includes('rookmelder'), 'een rookmelder kun je niet uitzetten')
  }
})

test('beweging en aanwezigheid: van elk merk sensor, maar een camera blijft een camera', () => {
  const a = nepAntwoorden(), alarm = { alarm_motion: { id: 'alarm_motion', type: 'boolean', value: true } }
  Object.assign(a.devices['cam-rtsp'].capabilitiesObj, alarm); Object.assign(a.devices['lamp-salon'].capabilitiesObj, alarm)
  const { dingen } = maakHuis(a)
  assert.deepEqual(['beweging', 'aanwezig', 'cam-rtsp', 'lamp-salon'].map(id => dingen.get(id).soort), ['beweging', 'beweging', 'camera', 'lamp'])
  assert.equal(toegestaan([...dingen.values()], { id: 'beweging', stand: 'alarm_motion', waarde: false }), null, 'alleen om te zien')
})

test('sloten, garagedeuren, alarm en sensorflows bestaan niet voor het paneel', () => {
  for (const id of ['slot', 'garage', 'alarm', 'flow-sensor', 'flow-uit', 'flow-kapot', 'flow-adv-sensor']) assert.ok(!huis.dingen.has(id), id)
})

test('opdrachten: alleen wat er staat, met een geldige waarde', () => {
  const salon = opPlek(huis, 'salon')
  const mag = o => Boolean(toegestaan(salon, o))
  assert.ok(mag({ id: 'lamp-salon', stand: 'onoff', waarde: true }))
  assert.ok(mag({ id: 'lamp-salon', stand: 'dim', waarde: 0.4 }))
  assert.ok(mag({ id: 'klimaat', stand: 'target_temperature', waarde: 19.5 }))
  assert.ok(mag({ id: 'klimaat', stand: 'thermostat_mode', waarde: 'heat' }))
  assert.ok(mag({ id: 'mood-onder' }))
  for (const fout of [
    { id: 'lamp-boven', stand: 'onoff', waarde: true }, { id: 'lamp-salon', stand: 'dim', waarde: 7 }, { id: 'lamp-salon', stand: 'dim', waarde: '0.4' },
    { id: 'lamp-salon', stand: 'dim', waarde: NaN }, { id: 'lamp-salon', stand: 'onoff', waarde: 1 }, { id: 'lamp-salon', stand: 'constructor', waarde: true },
    { id: 'klimaat', stand: 'measure_temperature', waarde: 20 }, { id: 'klimaat', stand: 'thermostat_mode', waarde: 'bakken' },
    { id: 'vriezer', stand: 'onoff', waarde: false }, { id: 'flow-hand' }, { id: 'slot', stand: 'locked', waarde: false }, { id: 'mood-onder', stand: 'x', waarde: 1 }, {}, undefined,
  ]) assert.ok(!mag(fout), JSON.stringify(fout))
})

const kleurhuis = () => {
  const h = nepAntwoorden(), c = (id, value, setable = true) => [id, { id, type: 'number', value, getable: true, setable }]
  Object.assign(h.devices['lamp-salon'].capabilitiesObj, Object.fromEntries([c('light_hue', .1), c('light_saturation', .5), c('light_temperature', .3), c('light_mode', 'temperature')]))
  Object.assign(h.devices['lamp-kook'].capabilitiesObj, Object.fromEntries([c('light_temperature', .3), c('light_hue', .3, false)]))
  return h
}
test('lampkleur: alleen wat de lamp kan, en alleen geldige waarden', () => {
  const alle = opPlek(maakHuis(kleurhuis()), 'onder'), mag = (id, waarde) => Boolean(toegestaan(alle, { id, stand: 'kleur', waarde }))
  assert.ok(mag('lamp-salon', { tint: 0, vol: 1 }) && mag('lamp-salon', { wit: 1 }) && mag('lamp-kook', { wit: 0 }))
  for (const w of [null, undefined, 1, {}, { tint: .5 }, { tint: 2, vol: 1 }, { tint: '0', vol: 1 }, { wit: -1 }, { wit: null }]) assert.ok(!mag('lamp-salon', w), JSON.stringify(w))
  assert.ok(!mag('lamp-kook', { tint: .5, vol: 1 }) && !mag('stekkerlamp', { wit: 1 }))
  assert.ok(!toegestaan(alle, { id: 'lamp-salon', stand: 'light_hue', waarde: .5 }))
})

test('lampkleur: Homey krijgt de kleur, daarna de stand, en een lamp die uit was gaat aan', async t => {
  const h = kleurhuis(); h.devices['lamp-salon'].capabilitiesObj.onoff.value = false
  const api = nepApi(h), homey = maakHomey(async () => api)
  t.after(() => homey.stop())
  await homey.werkBij()
  const lamp = homey.huis.dingen.get('lamp-salon')
  await homey.doe(lamp, 'kleur', { tint: .6, vol: .9 })
  assert.deepEqual(api.gedaan.splice(0), [['lamp-salon', 'light_hue', .6], ['lamp-salon', 'light_saturation', .9], ['lamp-salon', 'light_mode', 'color'], ['lamp-salon', 'onoff', true]])
  await homey.doe(lamp, 'kleur', { wit: .8 })
  assert.deepEqual(api.gedaan.splice(0), [['lamp-salon', 'light_temperature', .8], ['lamp-salon', 'light_mode', 'temperature']])
  await homey.doe(homey.huis.dingen.get('lamp-kook'), 'kleur', { wit: .1 })
  assert.deepEqual(api.gedaan, [['lamp-kook', 'light_temperature', .1], ['lamp-kook', 'onoff', true]])
})

test('namen worden kort', () => {
  assert.equal(flownaam('AB | Beneden | Lampen aan -> Alles aan'), 'Lampen aan')
  assert.equal(flownaam('Weg'), 'Weg')
  assert.equal(flownaam('-> |'), '-> |')
  assert.equal(moodnaam('Beneden · Eten'), 'Eten')
  assert.equal(moodnaam('Woon-eetkamer'), 'Woon-eetkamer')
})

test('een zonnescherm dat zich als stopcontact meldt, komt er ook alleen met een vinkje op', () => {
  const a = nepAntwoorden()
  a.devices.zonnescherm.class = 'socket'
  const h = maakHuis(a)
  assert.equal(h.dingen.get('zonnescherm').soort, 'zonwering')
  assert.equal(vanzelfOp(h, 'onder').has('zonnescherm'), false)
  assert.equal(vanzelfOp(h, 'boven').has('rolgordijn'), true)
})

test('een speaker die bij een nieuw nummer geen plaats doorgeeft, begint bij 0', () => {
  const a = nepAntwoorden(), c = a.devices.speaker.capabilitiesObj
  c.speaker_position.lastUpdated = '2026-01-01T10:00:00Z'; c.speaker_track.lastUpdated = '2026-01-01T10:05:00Z'
  const d = maakHuis(a).dingen.get('speaker')
  assert.deepEqual([d.waarden.speaker_position, d.op], [0, Date.parse('2026-01-01T10:05:00Z')])
})

test('pauze houdt de speeltijd vast, een nieuw nummer zet hem op 0', async t => {
  const api = nepApi(), homey = maakHomey(async () => api)
  t.after(() => homey.stop())
  await homey.werkBij()
  const d = homey.huis.dingen.get('speaker')
  d.op = Date.now() - 10_000
  await homey.doe(d, 'speaker_playing', false)
  assert.equal(Math.round(d.waarden.speaker_position), 94)
  api.meld('speaker', 'speaker_track', 'Volgend liedje')
  assert.equal(d.waarden.speaker_position, 0)
})

test('een vinkje bij een kamer telt ook voor de plekken erboven', () => {
  const keuzes = { plaatsen: { salon: { erbij: ['flow-hand', 'vriezer', 'lamp-boven'], weg: [] } } }
  const onder = opPlek(huis, 'onder', keuzes)
  assert.equal(onder.find(d => d.id === 'flow-hand').zone, 'salon')
  assert.ok(onder.some(d => d.id === 'vriezer'))
  assert.ok(!onder.some(d => d.id === 'lamp-boven'), 'wat vanzelf bij een andere kamer hoort, verhuist niet mee')
  assert.ok(!op('boven', keuzes).includes('flow-hand'))
  assert.ok(!op('onder', { plaatsen: { ...keuzes.plaatsen, onder: { erbij: [], weg: ['flow-hand'] } } }).includes('flow-hand'))
})

test('Eco van een Nest-thermostaat is te schakelen', () => {
  const nest = structuredClone(huis.dingen.get('klimaat'))
  nest.opties.nest_thermostat_eco = { type: 'boolean' }
  assert.ok(toegestaan([nest], { id: 'klimaat', stand: 'nest_thermostat_eco', waarde: false }))
  assert.ok(!toegestaan([nest], { id: 'klimaat', stand: 'nest_thermostat_eco', waarde: 'uit' }))
})

test('een zonnescherm is herkenbaar, zodat "Dicht" voor een hele kamer het overslaat', () => {
  assert.deepEqual(['zonnescherm', 'rolgordijn'].map(id => huis.dingen.get(id).scherm), [true, false])
})

test('batterijen: het percentage telt, anders het alarm; en een deur houdt zijn tijd bij verversen', async t => {
  const a = nepAntwoorden(), cap = (id, value, lastUpdated) => ({ id, type: 'x', value, getable: true, setable: false, lastUpdated })
  Object.assign(a.devices.rolgordijn.capabilitiesObj, { measure_battery: cap('measure_battery', 80), alarm_battery: cap('alarm_battery', true) })
  Object.assign(a.devices['lamp-kook'].capabilitiesObj, { measure_battery: cap('measure_battery', 10) })
  Object.assign(a.devices.rookmelder.capabilitiesObj, { alarm_battery: cap('alarm_battery', true) })
  a.devices.slot.capabilitiesObj.measure_battery = cap('measure_battery', 1)
  const toen = Date.now() - 3_600_000
  a.devices.deur.capabilitiesObj.alarm_contact.lastUpdated = new Date(toen).toISOString()
  const api = nepApi(a), homey = maakHomey(async () => api)
  t.after(() => homey.stop())
  await homey.werkBij()
  assert.deepEqual(homey.huis.leeg.sort(), ['Kookeiland', 'Rookmelder etage'])
  a.devices.deur.capabilitiesObj.alarm_contact.lastUpdated = new Date().toISOString()
  await homey.werkBij()
  assert.equal(homey.huis.dingen.get('deur').op, toen)
  api.meld('deur', 'alarm_contact', false)
  assert.ok(homey.huis.dingen.get('deur').op > toen)
  assert.equal(homey.huis.dingen.get('beweging').op, 0, 'zonder tijd uit Homey is niet bekend wanneer')
  api.meld('beweging', 'alarm_motion', false)
  assert.ok(homey.huis.dingen.get('beweging').op > toen)
})

test('alarm: elke melder voor water, CO of hitte telt mee, maar een lamp met hittealarm blijft een lamp', () => {
  const a = nepAntwoorden(), alarm = (id, c) => { a.devices[id].capabilitiesObj[c] = { id: c, type: 'boolean', value: true } }
  alarm('lamp-salon', 'alarm_heat'); alarm('deur', 'alarm_water'); alarm('slot', 'alarm_co')
  a.devices.melder = { ...a.devices.rookmelder, id: 'melder', class: 'other', capabilitiesObj: { alarm_co: { id: 'alarm_co', type: 'boolean', value: true } } }
  const { dingen } = maakHuis(a), soort = id => dingen.get(id)?.soort
  assert.deepEqual(['lamp-salon', 'deur', 'slot', 'melder', 'leksensor'].map(soort), ['lamp', 'rook', undefined, 'rook', 'rook'])
  assert.deepEqual(dingen.get('melder').waarden, { alarm_co: true })
})

test('meters: alleen die van het hele huis en de zonnepanelen, met de juiste tellers', () => {
  const met = (id, meer, caps) => ({ id, name: id, class: 'sensor', virtualClass: null, zone: 'salon', available: true, images: [], videos: [], ...meer, capabilitiesObj: Object.fromEntries(Object.entries(caps).map(([c, value]) => [c, { id: c, type: 'number', value }])) })
  const nu = (...l) => { const a = nepAntwoorden(); for (const d of l) a.devices[d.id] = d; return stroomNu(maakHuis(a)) }
  const oud = met('oud', { available: false, energyObj: { cumulative: true, cumulativeImportedCapability: 'meter_power.consumed', cumulativeExportedCapability: 'meter_power.returned' } }, { measure_power: 256, meter_power: 10, 'meter_power.consumed': 25, 'meter_power.returned': 15 })
  const p1 = met('p1', { energy: { cumulative: true } }, { measure_power: -900, meter_power: -4, 'meter_power.imported': 1, 'meter_power.exported': 5 })
  const dak = met('dak', { class: 'solarpanel' }, { measure_power: 1500, meter_power: 70 }), plug = met('plug', { class: 'socket', virtualClass: 'solarpanel' }, { measure_power: -200, meter_power: 3 })
  const stopcontact = met('wasmachine', { class: 'socket', energyObj: { cumulative: null, meterPowerImportedCapability: 'meter_power' } }, { measure_power: 2000, meter_power: 9 })
  assert.deepEqual(nu(stopcontact), { meters: [], w: null, zonW: null, net: false, naar: false, zon: false })
  assert.deepEqual(nu(oud).meters, [], 'een onbereikbare meter telt niet mee')
  assert.deepEqual(nu(oud, p1, dak, plug), { meters: [{ id: 'p1', van: 1, naar: 5 }, { id: 'dak', zon: 70 }, { id: 'plug', zon: 3 }], w: -900, zonW: 1700, net: true, naar: true, zon: true })
  assert.deepEqual(nu({ ...oud, available: true }).meters, [{ id: 'oud', van: 25, naar: 15 }], 'niet het verschil')
  assert.deepEqual(nu(met('klem', { energyObj: { cumulative: true } }, { measure_power: 5, meter_power: 8 })), { meters: [{ id: 'klem', van: 8 }], w: 5, zonW: null, net: true, naar: false, zon: false })
})
