import test from 'node:test'
import assert from 'node:assert/strict'
import { cameraZiet, isVerlaten, samenZien, vervaag, laatAfgaan, leesWekkers, sensordelen, isBleek, kleurVan, opWiel, schermkleur, vanWiel, anderStil, isStil, fotosAdres, fotosBijKlok, houVol, snoozeGaat, kiesPaar, schuifTijd, wekkerGaat, berichten, pasMensen, straksTekst, ipToegestaan, kiesFoto, isNacht, fotoDatum, weergave, weerbeeld, alsDeel, vanDeel, lampDeel, restTijd, speeltijd } from '../public/regels.js'

test('stil: met de knop, elke dag, en allebei door elkaar', () => {
  const om = t => Date.parse(`2026-12-31T${t}:00Z`), s = { elke: false, van: '22:00', tot: '07:00', hand: null }, uur = 3_600_000
  const hand = anderStil(s, '15:00', om('15:00'))
  assert.deepEqual(hand, { aan: true, tot: om('15:00') + 16 * uur })
  assert.equal(isStil({ ...s, hand }, '06:59', om('15:00') + 16 * uur - 1), true)
  assert.equal(isStil({ ...s, hand }, '07:00', om('15:00') + 16 * uur), false)
  assert.equal(anderStil({ ...s, hand }, '15:05', om('15:05')), null)
  const elke = { ...s, elke: true }
  assert.deepEqual(['21:59', '22:00', '03:00', '07:00'].map(t => isStil(elke, t, om(t))), [false, true, true, false])
  const open = anderStil(elke, '23:00', om('23:00')) // vannacht toch geluid, morgen weer stil
  assert.deepEqual(open, { aan: false, tot: om('23:00') + 8 * uur })
  assert.equal(isStil({ ...elke, hand: open }, '22:00', om('22:00') + 24 * uur), true)
  const eerder = { ...elke, hand: anderStil(elke, '20:00', om('20:00')) }
  assert.equal(anderStil(eerder, '20:05', om('20:05')), null) // vergissing: vanavond om 22:00 gewoon weer stil
  assert.equal(anderStil(s, '07:00', om('07:00')).tot, om('07:00') + 24 * uur)
})

test('IP-lijst laat alleen exacte adressen door', () => {
  assert.equal(ipToegestaan('::ffff:192.168.1.29', ['192.168.1.29']), true)
  assert.equal(ipToegestaan('::1', ['127.0.0.1', '::1']), true)
  assert.equal(ipToegestaan('192.168.1.2', ['192.168.1.29']), false)
  assert.equal(ipToegestaan('192.168.1.29', []), false)
  assert.equal(ipToegestaan(undefined, ['192.168.1.29']), false)
  assert.equal(ipToegestaan('', ['']), false)
})

const fotos = (...ids) => ids.map(id => ({ id }))

test('elke foto komt per ronde precies één keer', () => {
  const gezien = new Set(), lijst = fotos('a', 'b', 'c')
  assert.deepEqual([1, 2, 3].map(() => kiesFoto(lijst, gezien).id).sort(), ['a', 'b', 'c'])
})

test('nooit twee keer dezelfde foto achter elkaar, ook niet bij een nieuwe ronde', () => {
  for (const vast of [0, 0.5, 0.999]) {
    const gezien = new Set(), lijst = fotos('a', 'b', 'c')
    let vorige
    for (let i = 0; i < 30; i++) {
      const { id } = kiesFoto(lijst, gezien, () => vast)
      assert.notEqual(id, vorige)
      vorige = id
    }
  }
})

test('één foto blijft gewoon staan, een lege lijst geeft niets', () => {
  const gezien = new Set()
  assert.equal(kiesFoto(fotos('a'), gezien).id, 'a')
  assert.equal(kiesFoto(fotos('a'), gezien).id, 'a')
  assert.equal(kiesFoto([], gezien), null)
})

test('toegevoegde en verwijderde foto tijdens een ronde', () => {
  const gezien = new Set()
  kiesFoto(fotos('a'), gezien)
  assert.equal(kiesFoto(fotos('a', 'nieuw'), gezien).id, 'nieuw')
  assert.equal(kiesFoto(fotos('b'), gezien).id, 'b')
})

test('nacht over middernacht, overdag en uitgeschakeld', () => {
  const nacht = t => isNacht(t, '23:00', '07:00')
  assert.deepEqual(['22:59', '23:00', '00:00', '06:59', '07:00'].map(nacht), [false, true, true, true, false])
  assert.equal(isNacht('13:30', '13:00', '14:00'), true)
  assert.equal(isNacht('14:00', '13:00', '14:00'), false)
  assert.equal(isNacht('08:00', '08:00', '08:00'), false)
})

test('fotodatum wordt niet naar een andere tijdzone omgerekend', () => {
  assert.equal(fotoDatum('2016-12-31T23:59:00.000Z'), '31 december 2016')
  assert.equal(fotoDatum('kapot'), '')
  assert.equal(fotoDatum(null), '')
})

test('alleen gewone liggende foto\'s vullen het scherm', () => {
  for (const [b, h] of [[3840, 2160], [1600, 1200]]) assert.equal(weergave(b, h), 'vul')
  assert.deepEqual([weergave(1200, 1600, true), weergave(1600, 1200, true)], ['vul', 'pas'])
  for (const [b, h] of [[1620, 2160], [1000, 1000], [5000, 1000], [null, null], [100, 0]]) assert.equal(weergave(b, h), 'pas')
})

test('weerbeeld volgt huispaneel', () => {
  const gevallen = { rain_light_night: 'regen', thunder_day: 'regen', snow_day: 'sneeuw', clear_night: 'maan', clear_day: 'zon', clouds_heavy_day: 'wolk', clouds_light_day: 'half', iets_nieuws: 'wolk' }
  for (const [id, beeld] of Object.entries(gevallen)) assert.equal(weerbeeld(id), beeld)
  assert.equal(weerbeeld(undefined), 'wolk')
})

test('schuiven rekenen in het bereik van het apparaat zelf', () => {
  const o = { min: 5, max: 30 }
  assert.equal(alsDeel(o, 17.5), .5)
  assert.equal(vanDeel(o, .5), 17.5)
  assert.equal(vanDeel({ min: 0, max: 1 }, .333), .33)
  assert.equal(alsDeel({ min: 1, max: 1 }, 1), 0)
})

test('lamp: uit is 0, zonder dimmer is aan 1, en aan is nooit 0', () => {
  const o = { onoff: {}, dim: { min: 0, max: 1 } }
  assert.equal(lampDeel(o, { onoff: false, dim: .8 }), 0)
  assert.equal(lampDeel({ onoff: {} }, { onoff: true }), 1)
  assert.equal(lampDeel(o, { onoff: true, dim: 0 }), .01)
  assert.equal(lampDeel(o, { onoff: true, dim: null }), 1)
})

test('resttijd van de timer', () => {
  assert.deepEqual([61_000, 59_001, 0, -5].map(restTijd), ['1:01', '1:00', '0:00', '0:00'])
})

test('speeltijd: telt door tijdens het spelen, staat stil bij pauze en verdwijnt als hij niet te vertrouwen is', () => {
  const nummer = { speaker_position: 60, speaker_duration: 200, speaker_playing: true }
  assert.equal(speeltijd(nummer, 1000, 11_000), 70)
  assert.equal(speeltijd({ ...nummer, speaker_playing: false }, 1000, 11_000), 60)
  assert.equal(speeltijd(nummer, 5000, 1000), 60) // klok van het scherm loopt achter
  assert.equal(speeltijd(nummer, 1000, 400_000), null)
  assert.equal(speeltijd({ ...nummer, speaker_position: null }, 1000, 2000), null)
  assert.equal(speeltijd({ ...nummer, speaker_duration: null }, 1000, 2000), null)
})

test('rustscherm: een deur pas na tien minuten, veel deuren samengevat, en batterijen', () => {
  const nu = 1e12, deur = (naam, min, open = true) => ({ naam, beschikbaar: true, waarden: { alarm_contact: open }, op: nu - min * 60_000 })
  assert.deepEqual(berichten([deur('Voordeur', 9), deur('Raam', 700, false)], [], nu), { deuren: [], batterijen: [] })
  assert.deepEqual(berichten([deur('Voordeur', 12), deur('Raam', 130)], ['Knop'], nu), { deuren: ['Voordeur al 12 min open', 'Raam al 2 uur open'], batterijen: ['Batterij Knop bijna leeg'] })
  assert.deepEqual(berichten([1, 2, 3].map(n => deur(`Raam ${n}`, 5000)), ['a', 'b'], nu), { deuren: ['3 deuren of ramen open'], batterijen: ['2 batterijen bijna leeg'] })
})

test('sensoren: wat open staat of beweegt eerst, per kamer, en zonder bekende tijd geen verzonnen tijd', () => {
  const nu = 1e12, min = 60_000, d = (id, soort, zone, waarden, op, beschikbaar = true) => ({ id, soort, naam: id, zone, waarden, op, beschikbaar })
  const [deuren, beweging] = sensordelen([
    d('Voordeur', 'contact', 'hal', { alarm_contact: false }, nu), d('Achterdeur', 'contact', 'hal', { alarm_contact: true }, nu - 12 * min), d('Zolderraam', 'contact', 'hal', { alarm_contact: true }, nu - 50 * 60 * min),
    d('Schuur', 'contact', 'hal', { alarm_contact: true }, nu, false), d('Kelder', 'contact', 'hal', { alarm_contact: null }, nu),
    d('a', 'beweging', 'hal', { alarm_motion: false }, nu - 4 * min), d('b', 'beweging', 'hal', { alarm_presence: true }, nu), d('c', 'beweging', 'kook', { alarm_motion: false }, nu - 3 * 60 * min), d('Los', 'beweging', null, { alarm_motion: null }, 0), d('e', 'beweging', 'bad', { alarm_motion: true }, nu, false),
  ], [{ id: 'hal', naam: 'Hal' }, { id: 'kook', naam: 'Keuken' }, { id: 'bad', naam: 'Bad' }], nu, '00:05')
  const kort = l => l.map(x => `${x.naam}: ${x.zegt}`)
  assert.deepEqual(kort(deuren.nu), ['Achterdeur: Open sinds 23:53', 'Zolderraam: Al 2 dagen open'])
  assert.deepEqual(kort(deuren.rust), ['Kelder: Onbekend', 'Schuur: Weg', 'Voordeur: Dicht'])
  assert.deepEqual(kort(beweging.nu), ['Hal: Nu beweging'])
  assert.deepEqual(kort(beweging.rust), ['Keuken: 3 uur geleden', 'Bad: Weg', 'Los: Geen beweging'])
  assert.deepEqual(sensordelen([], [], nu, '00:05'), [])
})

test('afspraak bij de klok: aftellen in het laatste uur, en morgen heet morgen', () => {
  const f = o => new Intl.DateTimeFormat('nl-NL', { timeZone: 'Europe/Amsterdam', ...o }), t = f({ hour: '2-digit', minute: '2-digit' }), d = f({ day: 'numeric', month: 'long' })
  const nu = Date.parse('2026-12-29T14:05:00+01:00'), over = min => straksTekst(nu + min * 60_000, nu, t, d)
  assert.deepEqual([-2, 1, 25, 61, 900].map(over), ['Nu, 14:03', 'Over 1 minuut, 14:06', 'Over 25 minuten, 14:30', '15:06', 'Morgen, 05:05'])
})

test('huisgenoten: past het niet, dan is de laatste plaats voor de rest', () => {
  assert.deepEqual([pasMensen([1, 2], 2), pasMensen([1, 2, 3, 4], 3), pasMensen([], 3)], [[[1, 2], 0], [[1, 2], 2], [[], 0]])
})

test('wekker: gaat één keer per dag af, ook iets te laat, en alleen op de gekozen dagen', () => {
  const w = { aan: true, tijd: '07:00', dagen: [], klaar: '' }, di = '2026-12-29'
  assert.deepEqual(['06:59', '07:00', '07:59', '08:00'].map(t => wekkerGaat(w, di, t)), [false, true, true, false])
  assert.equal(wekkerGaat({ ...w, aan: false }, di, '07:00'), false)
  assert.equal(wekkerGaat({ ...w, klaar: di }, di, '07:00'), false)
  assert.equal(wekkerGaat({ ...w, klaar: '2026-12-28' }, di, '07:00'), true)
  assert.deepEqual([[2], [0, 1]].map(dagen => wekkerGaat({ ...w, dagen }, di, '07:00')), [true, false])
  assert.equal(wekkerGaat({ ...w, tijd: '00:00' }, di, '00:00'), true)
  assert.deepEqual([schuifTijd('23:55', 5), schuifTijd('00:00', -5), schuifTijd('00:30', -60)], ['00:00', '23:55', '23:30'])
})

test('paar: een staande foto krijgt een andere staande naast zich, liefst een nieuwe', () => {
  const f = (id, breedte, hoogte) => ({ id, breedte, hoogte }), a = f('a', 3, 4), b = f('b', 3, 4), c = f('c', 3, 4), land = f('l', 4, 3), gezien = new Set(['a', 'b'])
  assert.equal(kiesPaar([a, b, land], land, gezien), null)
  assert.equal(kiesPaar([a, land, f('x', null, null), f('smal', 1, 5)], a, gezien), null)
  assert.equal(kiesPaar([a, b, c, land], a, gezien), c)
  assert.ok(gezien.has('c'))
  assert.equal(kiesPaar([a, b, land], a, gezien), b) // alles al geweest: dan een oude, en de ronde begint niet opnieuw
  assert.equal(gezien.size, 3)
})

test('de hoge cijfers krijgen alleen fotos in de richting van het scherm', () => {
  const lijst = [['l', 1600, 1200], ['s', 1200, 1600], ['v', 1000, 1000], ['x', null, null]].map(([id, breedte, hoogte]) => ({ id, breedte, hoogte })), ids = (...a) => fotosBijKlok(lijst, ...a).map(f => f.id).join('')
  assert.deepEqual([ids('foto', false), ids('foto', true), ids('hoek', false)], ['l', 's', 'lsvx'])
})

test('flow voor geluid: blijft proberen tot het lukt, en stopt zodra er op Stop is getikt', async () => {
  let n = 0, mis = 0
  const doe = async () => { if (++n < 3) throw new Error('Homey is weg') }
  assert.equal(await houVol(doe, () => true, async () => {}, () => mis++), true)
  assert.deepEqual([n, mis], [3, 2])
  let gestopt = false
  assert.equal(await houVol(async () => { throw new Error() }, () => !gestopt, async () => { gestopt = true }), false)
})

test('wekkers: de ene wekker van vroeger blijft staan, en twee op dezelfde tijd gaan samen af', () => {
  const di = '2026-12-29', oud = { tijd: '06:30', dagen: [2], aan: true, klaar: '2026-12-28', snooze: { om: 5, tijd: '06:40' } }
  assert.deepEqual(leesWekkers(oud), { lijst: [{ tijd: '06:30', dagen: [2], aan: true, klaar: '2026-12-28' }], snooze: { om: 5, tijd: '06:40' } })
  assert.deepEqual(leesWekkers(null), { lijst: [{ tijd: '07:00', dagen: [], aan: false, klaar: '' }], snooze: null })
  assert.deepEqual(leesWekkers({ lijst: [], snooze: null }), leesWekkers(null))
  const lijst = [leesWekkers(oud).lijst[0], { tijd: '06:30', dagen: [], aan: true, klaar: '' }, { tijd: '09:00', dagen: [], aan: true, klaar: di }], na = laatAfgaan(lijst, di, '06:30')
  assert.deepEqual(na.map(w => [w.aan, w.klaar]), [[true, di], [false, di], [true, di]])
  assert.equal(laatAfgaan(na, di, '06:31'), null)
})

test('snooze: gaat af op tijd en tot een uur te laat', () => {
  const om = 1_000_000
  assert.deepEqual([om - 1, om, om + 3_599_999, om + 3_600_000].map(nu => snoozeGaat({ om }, nu)), [false, true, true, false])
})

test('het adres van de foto\'s: zelf gekozen albums, bewust geen, of die van de server', () => {
  assert.deepEqual([fotosAdres({}), fotosAdres({ albums: [] }), fotosAdres({ albums: ['Zee & zon', 'b'] })], ['/api/fotos', '/api/fotos?album=', '/api/fotos?album=Zee+%26+zon&album=b'])
})

test('lampkleur: de stand van de lamp bepaalt of het kleur of wit is', () => {
  const o = { kleur: { tint: true, wit: true } }, alles = { light_hue: .6, light_saturation: .9, light_temperature: .2 }
  assert.deepEqual(kleurVan(o, { ...alles, light_mode: 'color' }), { tint: .6, vol: .9 })
  assert.deepEqual(kleurVan(o, { ...alles, light_mode: 'temperature' }), { wit: .2 })
  assert.deepEqual(kleurVan(o, { light_temperature: .2 }), { wit: .2 })
  assert.equal(kleurVan(o, { light_hue: null, light_mode: 'color' }), null)
  assert.equal(kleurVan({}, alles), null)
})

test('kleurwiel: een plek en een kleur horen bij elkaar, en buiten de rand blijft het de rand', () => {
  for (const k of [{ tint: 0, vol: 1 }, { tint: .25, vol: .5 }, { tint: .9, vol: .3 }]) {
    const t = vanWiel(...opWiel(k))
    assert.ok(Math.abs(t.tint - k.tint) < 1e-9 && Math.abs(t.vol - k.vol) < 1e-9)
  }
  assert.deepEqual(vanWiel(3, 0), { tint: .25, vol: 1 })
  const [r, g, b] = schermkleur({ tint: 0, vol: 1 })
  assert.ok(r > 200 && g < 100 && b < 100)
  assert.deepEqual(schermkleur({ tint: .4, vol: 0 }), [255, 255, 255])
  assert.ok(isBleek(schermkleur({ wit: .5 })) && !isBleek(schermkleur({ tint: .65, vol: 1 })))
})

test('vervagen: een effen vlak blijft gelijk, een harde rand wordt een verloop', () => {
  const beeld = f => Uint8ClampedArray.from({ length: 40 * 9 * 4 }, (_, i) => i % 4 === 3 ? 255 : f((i >> 2) % 40))
  assert.deepEqual(vervaag(beeld(() => 120), 40, 9, 3), beeld(() => 120))
  const rij = [...vervaag(beeld(x => x < 20 ? 0 : 255), 40, 9, 3)].filter((_, i) => i % 4 === 0).slice(0, 40)
  assert.equal(rij[0], 0); assert.equal(rij[39], 255)
  assert.ok(rij.every((w, i) => !i || (w >= rij[i - 1] && w - rij[i - 1] < 60)), rij.join())
})

test('dimmen als er niemand is: elke gekozen bron telt mee, en een zwijgende bron houdt het scherm aan', t => {
  t.after(() => { delete globalThis.android })
  const nu = 10 * 60_000, ziet = ms => { globalThis.android = { gezien: () => ms }; return cameraZiet(nu) }
  assert.deepEqual([ziet(-1), ziet(-2), ziet(-3)], [null, null, null])
  delete globalThis.android
  assert.equal(cameraZiet(nu), null)
  assert.deepEqual(ziet(1000), { nu: false, op: nu - 1000 })
  assert.deepEqual([samenZien([]), samenZien([ziet(0), null]), samenZien([undefined])], [null, null, null])
  assert.deepEqual(samenZien([{ nu: true, op: 5 }, { nu: false, op: 9 }]), { nu: true, op: 9 })
  const leeg = (ms, aangeraakt = 0) => isVerlaten(5, samenZien([ziet(ms)]), aangeraakt, nu)
  assert.deepEqual([leeg(5 * 60_000), leeg(4 * 60_000), leeg(-3), leeg(6 * 60_000, nu - 1000)], [true, false, false, false])
})
