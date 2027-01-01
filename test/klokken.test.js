import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GETEKEND, lettersVan, tekenKlok, zinVan, zonstand } from '../public/klokken.js'
import { TALEN } from '../public/taal.js'

test('woorden: de zin klopt rond het hele, halve en volgende uur', () => {
  assert.deepEqual(['10:00', '10:15', '10:24', '10:30', '12:36', '12:45', '23:55', '01:00'].map(u => zinVan(u)), ['HET IS TIEN UUR', 'HET IS KWART OVER TIEN', 'HET IS TIEN VOOR HALF ELF', 'HET IS HALF ELF', 'HET IS VIJF OVER HALF EEN', 'HET IS KWART VOOR EEN', 'HET IS VIJF VOOR TWAALF', 'HET IS EEN UUR'])
})

test('elke klok tekent elk moment van de dag, liggend en staand, met en zonder weer en zon', () => {
  const uur = 3_600_000, nu = Date.UTC(2026, 5, 1)
  for (const id of Object.keys(GETEKEND)) for (let m = 0; m < 1440; m += 7) for (const staand of [false, true]) {
    const tijd = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, t = nu + m * 60_000
    for (const erbij of [{}, { zon: { op: nu + 5 * uur, onder: nu + 21 * uur }, beeld: ['zon', 'regen', 'sneeuw', 'wolk'][m % 4], weertekst: '<b>&' }]) {
      const svg = tekenKlok(id, { tijd, staand, nu: t, ...erbij })
      assert.doesNotMatch(svg, /NaN|undefined|Infinity|<b>/, `${id} ${tijd}`)
    }
  }
})

test('zonstand: dag, schemering en nacht, ook na middernacht en zonder zonsopkomst', () => {
  const nu = Date.UTC(2026, 5, 1, 0, 30), zon = { op: nu - 19 * 3_600_000, onder: nu - 3 * 3_600_000 }
  assert.deepEqual(zonstand('00:30', zon, nu), { dag: false, licht: 0, deel: 3 / 8 })
  assert.deepEqual([zonstand('13:30').licht, zonstand('07:00').licht, zonstand('03:00').licht], [1, .5, 0])
  assert.equal(zonstand('12:00', { op: 0, onder: 0 }, nu).dag, false)
})

test('woorden: elke taal heeft een kloppende zin voor elk moment, in een veld van 11 bij 10', () => {
  for (const taal of Object.keys(TALEN)) {
    assert.deepEqual(lettersVan(taal).map(r => r.length), Array(10).fill(11), taal)
    for (let m = 0; m < 1440; m++) assert.ok(zinVan(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, taal))
  }
  const zinnen = taal => ['01:00', '10:15', '10:25', '12:30', '13:30', '12:40', '00:00'].map(u => zinVan(u, taal))
  assert.deepEqual(zinnen('en'), ['IT IS ONE OCLOCK', 'IT IS A QUARTER PAST TEN', 'IT IS TWENTY FIVE PAST TEN', 'IT IS HALF PAST TWELVE', 'IT IS HALF PAST ONE', 'IT IS TWENTY TO ONE', 'IT IS TWELVE OCLOCK'])
  assert.deepEqual(zinnen('de'), ['ES IST EIN UHR', 'ES IST VIERTEL NACH ZEHN', 'ES IST FÜNF VOR HALB ELF', 'ES IST HALB EINS', 'ES IST HALB ZWEI', 'ES IST ZWANZIG VOR EINS', 'ES IST ZWÖLF UHR'])
  assert.deepEqual(zinnen('fr'), ['IL EST UNE HEURE', 'IL EST DIX HEURE S ET QUART', 'IL EST DIX HEURE S VINGT - CINQ', 'IL EST MIDI ET DEMI', 'IL EST UNE HEURE ET DEMI E', 'IL EST UNE HEURE MOINS VINGT', 'IL EST MINUIT'])
  assert.deepEqual(zinnen('es'), ['ES LA UNA', 'SON LA S DIEZ Y CUARTO', 'SON LA S DIEZ Y VEINTICINCO', 'SON LA S DOCE Y MEDIA', 'ES LA UNA Y MEDIA', 'ES LA UNA MENOS VEINTE', 'SON LA S DOCE'])
})
