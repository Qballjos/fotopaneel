import ICAL from 'ical.js'
import { maandrooster, schuifDag } from './public/regels.js'

const KLEUREN = ['#0a84ff', '#30d158', '#ff9f0a', '#bf5af2', '#ff453a', '#64d2ff']
const twee = n => String(n).padStart(2, '0')
/** Dag en tijd in de tijdzone van de server; die geldt ook op het scherm. */
const dagVan = d => `${d.getFullYear()}-${twee(d.getMonth() + 1)}-${twee(d.getDate())}`
const tijdVan = d => `${twee(d.getHours())}:${twee(d.getMinutes())}`
const datum = t => t.isDate ? new Date(t.year, t.month - 1, t.day) : t.toJSDate()

/** Leest een iCal-bestand. Gooit een fout als het geen agenda is, bijvoorbeeld een inlogpagina. */
export function leesAgenda(tekst) {
  let bron
  try { bron = new ICAL.Component(ICAL.parse(tekst)) } catch { throw new Error('geen geldige iCal-agenda') }
  if (bron.name !== 'vcalendar') throw new Error('geen geldige iCal-agenda')
  const reeksen = [], los = [], gewijzigd = new Map()
  for (const c of bron.getAllSubcomponents('vevent')) {
    try {
      const e = new ICAL.Event(c, { exceptions: [] })
      if (!e.startDate) continue
      if (e.isRecurrenceException()) {
        if (!gewijzigd.has(e.uid)) gewijzigd.set(e.uid, new Set())
        gewijzigd.get(e.uid).add(datum(e.recurrenceId).getTime())
        los.push(e)
      } else (e.isRecurring() ? reeksen : los).push(e)
    } catch { /* één kapotte afspraak mag de rest niet tegenhouden */ }
  }
  const kleur = String(bron.getFirstPropertyValue('x-apple-calendar-color') ?? '').slice(0, 7)
  const naam = String(bron.getFirstPropertyValue('x-wr-calname') ?? bron.getFirstPropertyValue('name') ?? '').trim().slice(0, 40)
  return { naam, kleur: /^#[0-9a-f]{6}$/i.test(kleur) ? kleur : null, reeksen, los, gewijzigd }
}

const DAG = 86_400_000
/**
 * Waar het tellen van een reeks mag beginnen. Een reeks per dag of week die al jaren loopt slaat het verleden over, in hele stappen,
 * zodat om de week ook om de week blijft. Met COUNT moet elke keer meetellen; per maand of jaar zijn het er weinig.
 */
function beginBij(e, van) {
  const regels = e.component.getAllProperties('rrule').map(p => p.getFirstValue()), [{ freq, interval, count } = {}] = regels
  const stap = { DAILY: 1, WEEKLY: 7 }[freq] * interval
  if (regels.length !== 1 || !stap || count) return
  const eerste = datum(e.startDate), duur = Math.max(0, datum(e.endDate) - eerste)
  const over = Math.floor((van - eerste - duur - 2 * DAG) / DAG / stap) // twee dagen speling voor zomertijd en tijdzones
  if (!(over > 0)) return
  const begin = e.startDate.clone()
  begin.adjust(over * stap, 0, 0, 0)
  return begin
}

/** Alle afspraken van een agenda die tussen twee dagen vallen, die dagen meegerekend. */
export function afspraken({ reeksen, los, gewijzigd, vast = [], kleur }, eerste, laatste, nummer = 0) {
  const uit = [], van = new Date(`${eerste}T00:00`), tot = new Date(`${schuifDag(laatste, 1)}T00:00`)
  const zet = (titel, plaats, b, eind, heel, reeks) => {
    if (b >= tot || (eind > b ? eind <= van : b < van)) return
    // Het einde telt zelf niet mee: een hele dag eindigt op de dag erna.
    uit.push({ titel: titel || 'Bezet', plaats: plaats || '', dag: dagVan(b), totDag: dagVan(eind > b ? new Date(eind - 1) : b), van: heel ? null : tijdVan(b), tot: heel ? null : tijdVan(eind), kleur: kleur ?? KLEUREN[nummer % KLEUREN.length], ...(reeks && { reeks }) })
  }
  const neem = (e, begin, einde, reeks) => {
    if (String(e.component.getFirstPropertyValue('status')).toUpperCase() !== 'CANCELLED') zet(e.summary, e.location, datum(begin), datum(einde), begin.isDate, reeks)
  }
  // Van Google en Microsoft: reeksen zijn daar al uitgeschreven. Een hele dag is een datum, geen moment.
  for (const v of vast) zet(v.titel, v.plaats, ...[v.begin, v.eind].map(d => new Date(v.heel ? `${d}T00:00` : d)), v.heel)
  for (const e of los) try { neem(e, e.startDate, e.endDate) } catch { /* kapotte afspraak overslaan */ }
  for (const e of reeksen) {
    try {
      const it = e.iterator(beginBij(e, van)), anders = gewijzigd.get(e.uid)
      // shortcut: 20.000 keer is met COUNT 54 jaar elke dag. Verhogen als een reeks per uur nodig is.
      for (let n = 0, t; n < 20_000 && (t = it.next()); n++) {
        const begin = datum(t)
        if (begin >= tot) break
        if (anders?.has(begin.getTime())) continue
        const { startDate, endDate } = e.getOccurrenceDetails(t)
        neem(e, startDate, endDate, true)
      }
    } catch { /* kapotte reeks overslaan */ }
  }
  return uit
}

/** De eerstvolgende afspraak met een tijd, tot een dag vooruit. Vijf minuten na het begin schuift hij door. */
export function eerstvolgende(agendas, nu) {
  const vandaag = dagVan(new Date(nu))
  return agendas.flatMap((a, i) => a ? afspraken(a, vandaag, schuifDag(vandaag, 1), i) : [])
    .filter(a => a.van).map(a => ({ titel: a.titel, kleur: a.kleur, begin: new Date(`${a.dag}T${a.van}`).getTime() }))
    .filter(a => a.begin > nu - 5 * 60_000 && a.begin <= nu + 86_400_000).sort((a, b) => a.begin - b.begin)[0] ?? null
}

/** Wat het scherm voor één maand nodig heeft: het rooster en de twee weken erna. */
export function maandAgenda(agendas, maand, nu) {
  const vandaag = dagVan(new Date(nu))
  maand ??= vandaag.slice(0, 7)
  const rooster = maandrooster(maand), laatste = schuifDag(rooster.at(-1), 14)
  // Een account geeft een beperkte tijd terug; een maand daarbuiten is niet leeg maar onbekend.
  agendas = agendas.map(a => a?.tot && (new Date(rooster[0]) < a.van || new Date(laatste) > a.tot) ? null : a)
  const lijst = agendas.flatMap((a, i) => a ? afspraken(a, rooster[0], laatste, i) : [])
    .sort((a, b) => a.dag.localeCompare(b.dag) || (a.van ?? '').localeCompare(b.van ?? '') || a.titel.localeCompare(b.titel))
  return { maand, vandaag, afspraken: lijst, gemist: agendas.filter(a => !a).length }
}
