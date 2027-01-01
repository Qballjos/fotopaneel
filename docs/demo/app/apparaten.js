// Wasmachine, vaatwasser, oven of printer: hoe ver is hij, en is hij klaar?
// Homey heeft er twee vaste standen voor (`progress` en `operational_state`), maar veel apps gebruiken eigen namen.
// Alleen namen uit deze lijst tellen: zoeken op "progress" vindt ook de schijfcontrole van een server.

const DEEL = ['progress', 'bshc_string.progress', 'bambu_progress_percentage', 'printer_job_progress']
const REST = ['bshc_string.remaining_time', 'bambu_progress_time_remaining', 'printer_job_eta', 'remaining_time', 'measure_remaining_time', 'program_remaining_time', 'measure_washer_left_time', 'measure_timeToEnd', 'lg_remain_time']
const STAAT = ['operational_state', 'measure_applianceState', 'washer_job_state', 'dishwasher_job_state', 'lg_dish_washer_current_state', 'lg_dryer_current_state', 'lg_washtower_washer_current_state',
  'samsung_washer_current_job_state', 'samsung_dryer_current_job_state', 'samsung_dishwasher_current_job_state', 'washer_status', 'dryer_status', 'dishwasher_status']
const LOOPT = /^(running|run|active|in_progress|(pre_?)?wash(ing)?|rins(e|ing)|spin(ning)?|dry(ing)?|cooling)$/, PAUZE = /^paus(e|ed|ing)$/

const MIN = 60_000, STIL = 30 * MIN

/** Welke standen van dit apparaat iets over zijn voortgang zeggen, of null. */
export function voortgangVan(caps) {
  const eerste = l => l.find(c => caps[c]), gevonden = { deel: eerste(DEEL), rest: eerste(REST), staat: eerste(STAAT) }
  if (!Object.values(gevonden).some(Boolean)) return null
  return Object.fromEntries(Object.entries({ ...gevonden, aan: caps.onoff && 'onoff' }).filter(([, c]) => c))
}

function minuten(c, w, eenheid) {
  // Home Connect geeft minuten en seconden, zoals "170:00". Bij andere apps kan "2:50" ook uren zijn: dan liever niets.
  const ms = c === 'bshc_string.remaining_time' ? /^(\d+):\d\d$/ : /^(\d+) ?min$/
  const per = /^min/i.test(eenheid) ? 1 : /^(s|sec.*)$/i.test(eenheid) ? 1 / 60 : /^(h|hours?|uur)$/i.test(eenheid) ? 60 : NaN
  const n = typeof w === 'number' ? w * per : Number(String(w ?? '').match(ms)?.[1] ?? NaN)
  return Number.isFinite(n) ? Math.ceil(n) : null
}

/** `bezig`, `pauze`, `rust`, `stuk`, of null als we het niet weten. Met hoe ver hij is, van 0 tot 100, en de minuten die hij nog nodig heeft. */
export function standVan({ beschikbaar, caps, waarden: w, eenheid }) {
  if (!beschikbaar) return { stand: null }
  const getal = w.deel === null || w.deel === undefined ? NaN : Number(String(w.deel).replace(/ ?%$/, ''))
  const deel = Number.isFinite(getal) ? getal : null, rest = minuten(caps.rest, w.rest, eenheid)
  const staat = String(w.staat ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_')
  const stand = caps.staat && staat ? LOOPT.test(staat) ? 'bezig' : PAUZE.test(staat) ? 'pauze' : staat === 'error' ? 'stuk' : 'rust'
    : w.aan === false ? 'rust'
      // Een vaatwasser die uit staat zegt 0% en de duur van het gekozen programma; een printer blijft op 100% staan.
      : (caps.deel ? deel > 0 && deel < 100 : rest > 0) ? 'bezig' : 'rust'
  return { stand, deel, rest }
}

/**
 * Volgt de apparaten. `klaar` hoort welk apparaat klaar is, `begint` welk er weer aan begint.
 * shortcut: staat alleen in het geheugen, dus wat klaar is terwijl de server herstart wordt niet gemeld; bewaren als dat stoort.
 */
export function volgApparaten(klaar, begint, nu = Date.now) {
  const gevolgd = new Map()
  const kijk = a => {
    const s = standVan(a), vorm = `${s.deel} ${s.rest}`, v = gevolgd.get(a.id) ?? { vorm, sinds: a.op ?? 0 }
    if (v.vorm !== vorm && s.stand !== null) { v.vorm = vorm; v.sinds = nu() }
    gevolgd.set(a.id, v)
    // Zonder eigen stand is niet te zien dat iemand hem zelf stopte: dan blijft het laatste getal staan.
    return s.stand === 'bezig' && !a.caps.staat && nu() - v.sinds >= STIL ? { ...s, stand: 'rust' } : s
  }
  return {
    /** Elke minuut, en alleen als Homey bereikbaar is. */
    kijk(apparaten) {
      for (const a of apparaten) {
        const s = kijk(a), v = gevolgd.get(a.id)
        if (s.stand === null) continue
        if (s.stand === 'stuk') { v.liep = null; continue }
        if (s.stand !== 'rust') { if (!v.liep) begint(a); v.liep = { deel: s.deel, rest: s.rest }; v.stopt = false; continue }
        if (!v.liep) continue
        // Pas als hij een minuut later nog stil staat: een app die herstart is even alles kwijt.
        if (!v.stopt) { v.stopt = true; continue }
        const { deel, rest } = v.liep
        v.liep = null
        // Halverwege gestopt is niet klaar.
        if (s.deel === 100 || ((deel === null || deel >= 90) && (rest === null || rest <= 10))) klaar(a)
      }
    },
    /** Wat er nu loopt, voor op het scherm. */
    bezig: apparaten => apparaten.map(a => ({ a, s: kijk(a) })).filter(({ s }) => s.stand === 'bezig' || s.stand === 'pauze')
      .map(({ a, s }) => ({ id: a.id, naam: a.naam, deel: s.deel, rest: s.rest || null, pauze: s.stand === 'pauze' || undefined })),
  }
}
