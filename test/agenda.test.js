import test from 'node:test'
import assert from 'node:assert/strict'
import { maandrooster, schuifMaand, wanneer } from '../public/regels.js'

process.env.TZ = 'Europe/Amsterdam'
const { leesAgenda, afspraken, eerstvolgende } = await import('../agenda.js')

const ZONE = `BEGIN:VTIMEZONE
TZID:W. Europe Standard Time
BEGIN:STANDARD
DTSTART:16010101T030000
TZOFFSETFROM:+0200
TZOFFSETTO:+0100
RRULE:FREQ=YEARLY;BYDAY=-1SU;BYMONTH=10
END:STANDARD
BEGIN:DAYLIGHT
DTSTART:16010101T020000
TZOFFSETFROM:+0100
TZOFFSETTO:+0200
RRULE:FREQ=YEARLY;BYDAY=-1SU;BYMONTH=3
END:DAYLIGHT
END:VTIMEZONE
`
const ics = (...a) => leesAgenda(`BEGIN:VCALENDAR
VERSION:2.0
${ZONE}${a.map(x => `BEGIN:VEVENT\n${x}\nEND:VEVENT\n`).join('')}END:VCALENDAR`.replace(/\n/g, '\r\n'))
const kort = (a, van, tot) => afspraken(a, van, tot).map(x => [x.titel, x.dag, x.van, x.tot])
const W = ';TZID=W. Europe Standard Time:'

test('een reeks houdt zijn tijd over de zomertijd heen, zonder de geschrapte keer', () => {
  const a = ics(`UID:1\nSUMMARY:Les\nDTSTART${W}20260320T100000\nDTEND${W}20260320T110000\nRRULE:FREQ=WEEKLY\nEXDATE${W}20260327T100000`)
  assert.deepEqual(kort(a, '2026-03-16', '2026-04-10'), [['Les', '2026-03-20', '10:00', '11:00'], ['Les', '2026-04-03', '10:00', '11:00'], ['Les', '2026-04-10', '10:00', '11:00']])
  assert.equal(afspraken(a, '2026-04-10', '2026-04-10')[0].reeks, true) // het scherm zet er een herhaalteken bij
})

test('een verplaatste keer staat alleen op zijn nieuwe dag, ook als hij van buiten het rooster komt', () => {
  const a = ics(`UID:1\nSUMMARY:Les\nDTSTART${W}20260105T100000\nDTEND${W}20260105T110000\nRRULE:FREQ=WEEKLY;COUNT=5`,
    `UID:1\nRECURRENCE-ID${W}20260202T100000\nSUMMARY:Les later\nDTSTART${W}20260114T150000\nDTEND${W}20260114T160000`)
  assert.deepEqual(kort(a, '2026-01-12', '2026-01-19'), [['Les later', '2026-01-14', '15:00', '16:00'], ['Les', '2026-01-12', '10:00', '11:00'], ['Les', '2026-01-19', '10:00', '11:00']])
  assert.deepEqual(kort(a, '2026-02-01', '2026-02-28'), [])
})

test('hele dagen eindigen op de dag ervoor; andere tijdzones worden omgerekend; geannuleerd valt weg', () => {
  const a = ics('UID:1\nSUMMARY:Weg\nDTSTART;VALUE=DATE:20261230\nDTEND;VALUE=DATE:20270102', 'UID:2\nSUMMARY:Bellen\nDTSTART:20261229T233000Z\nDTEND:20261230T000000Z',
    'UID:3\nSUMMARY:Niet\nSTATUS:CANCELLED\nDTSTART:20261230T100000Z\nDTEND:20261230T110000Z', 'UID:4\nSUMMARY:Kapot\nDTSTART:onzin')
  const l = afspraken(a, '2026-12-28', '2027-01-03')
  assert.deepEqual(l.map(x => [x.titel, x.dag, x.totDag, x.van]), [['Weg', '2026-12-30', '2027-01-01', null], ['Bellen', '2026-12-30', '2026-12-30', '00:30']])
  assert.deepEqual(kort(a, '2027-01-02', '2027-01-03'), [])
})

test('een inlogpagina is geen agenda', () => { for (const t of ['<html>', '', 'BEGIN:VEVENT\r\nEND:VEVENT']) assert.throws(() => leesAgenda(t), /geen geldige/) })

test('het maandrooster telt hele weken vanaf maandag', () => {
  const r = maandrooster('2026-12')
  assert.deepEqual([r[0], r.at(-1), r.length], ['2026-11-30', '2027-01-03', 35])
  assert.equal(maandrooster('2027-02').length, 28)
  assert.deepEqual([schuifMaand('2026-12', 1), schuifMaand('2026-01', -1)], ['2027-01', '2025-12'])
})

test('een afspraak over meer dagen zegt per dag wanneer hij is', () => {
  const a = { dag: '2026-12-29', totDag: '2026-12-31', van: '22:00', tot: '02:00' }
  assert.deepEqual(['2026-12-29', '2026-12-30', '2026-12-31'].map(d => wanneer(a, d)), ['Vanaf 22:00', 'Hele dag', 'Tot 02:00'])
})

test('eerstvolgende: geen hele dagen, niets van gisteren of overmorgen, en vlak na het begin nog even', () => {
  const a = ics(`UID:1\nSUMMARY:Vrij\nDTSTART;VALUE=DATE:20261229\nDTEND;VALUE=DATE:20261230`, `UID:2\nSUMMARY:Tandarts\nDTSTART:20261229T133000Z\nDTEND:20261229T140000Z`, `UID:3\nSUMMARY:Ontbijt\nDTSTART:20261230T070000Z\nDTEND:20261230T080000Z`)
  const om = t => eerstvolgende([undefined, a], Date.parse(t))?.titel
  assert.deepEqual(['2026-12-29T12:00Z', '2026-12-29T13:34Z', '2026-12-29T13:36Z', '2026-12-30T09:00Z', '2026-12-27T12:00Z'].map(om), ['Tandarts', 'Tandarts', 'Ontbijt', undefined, undefined])
})

test('een lange reeks slaat het verleden over en geeft precies hetzelfde als vanaf het begin tellen', () => {
  const regels = ['FREQ=DAILY', 'FREQ=DAILY;INTERVAL=3', 'FREQ=DAILY;BYDAY=MO,WE', 'FREQ=WEEKLY', 'FREQ=WEEKLY;INTERVAL=2', 'FREQ=WEEKLY;INTERVAL=3;BYDAY=SU,TU,FR', 'FREQ=WEEKLY;INTERVAL=2;WKST=SU;BYDAY=SU,MO']
  const tijden = [[`${W}20160106T233000`, `${W}20160107T013000`], [`${W}20160327T023000`, `${W}20160327T033000`], [':20160106T233000Z', ':20160107T003000Z'], [';VALUE=DATE:20160106', ';VALUE=DATE:20160110']]
  for (const regel of regels) for (const [b, eind] of tijden) {
    // Met COUNT telt de agenda alles vanaf de eerste keer; dat is hier de controle.
    const maak = meer => ics(`UID:1\nSUMMARY:Les\nDTSTART${b}\nDTEND${eind}\nRRULE:${regel}${meer}\nEXDATE${W}20260330T233000`)
    for (const [van, tot] of [['2016-01-01', '2016-02-15'], ['2026-03-20', '2026-04-20'], ['2026-10-20', '2026-10-31'], ['2026-12-31', '2026-12-31']]) {
      assert.deepEqual(afspraken(maak(''), van, tot), afspraken(maak(';COUNT=9999'), van, tot), `${regel} ${b} ${van}`)
    }
  }
})

test('een reeks die voorbij is blijft voorbij', () => {
  const a = ics(`UID:1\nSUMMARY:Les\nDTSTART${W}20160106T100000\nDTEND${W}20160106T110000\nRRULE:FREQ=WEEKLY;UNTIL=20260114T090000Z`)
  assert.deepEqual(kort(a, '2026-01-08', '2026-02-28'), [['Les', '2026-01-14', '10:00', '11:00']])
  assert.deepEqual(kort(a, '2026-06-01', '2026-06-30'), [])
})
