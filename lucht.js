// Vocht en CO₂ per kamer, en wanneer je beter even kunt luchten.

const MIN = 60_000, OUD = 24 * 60 * MIN
/** Zo lang moet het mis zijn: na het douchen of koken zakt het meestal vanzelf. */
const GEDULD = 20 * MIN
/** Buiten is 90% vocht gewoon, en in een koelkast ook. */
const BUITEN = ['measure_rain', 'measure_rain_intensity', 'meter_rain', 'measure_wind_strength'], KOUD = /^(fridge|freezer|fridge_and_freezer)$/

/** Welke standen van dit apparaat over de lucht in de kamer gaan, of null. */
export function luchtVan(klasse, caps) {
  if (KOUD.test(klasse) || BUITEN.some(c => caps[c])) return null
  const l = Object.entries({ vocht: 'measure_humidity', co2: 'measure_co2' }).filter(([, c]) => caps[c])
  return l.length ? Object.fromEntries(l) : null
}

/** Per kamer de hoogste waarde. Een sensor die een dag niets liet horen telt niet mee. */
export function luchtPerKamer(lucht, plaatsen, nu) {
  const kamers = new Map()
  for (const { zone, beschikbaar, op, waarden } of lucht) {
    if (!beschikbaar || nu - op > OUD) continue
    const k = kamers.get(zone) ?? { id: zone, naam: plaatsen.find(p => p.id === zone)?.naam ?? '' }
    for (const [s, w] of Object.entries(waarden)) if (Number.isFinite(w)) k[s] = Math.max(k[s] ?? 0, s === 'co2' ? Math.round(w / 10) * 10 : Math.round(w))
    if (k.vocht || k.co2) kamers.set(zone, k)
  }
  return [...kamers.values()].sort((a, b) => a.naam.localeCompare(b.naam))
}

/** Houdt bij hoelang het ergens mis is. Hij stopt pas als het echt beter is, anders gaat de melding steeds aan en uit. */
export function maakLuchtwacht(nu = Date.now) {
  const sinds = new Map()
  return {
    /** Elke minuut, en alleen als Homey bereikbaar is. */
    kijk(kamers) {
      for (const id of sinds.keys()) if (!kamers.some(k => k.id === id)) sinds.delete(id)
      for (const { id, vocht = 0, co2 = 0 } of kamers) {
        if (vocht >= 70 || co2 >= 1200) { if (!sinds.has(id)) sinds.set(id, nu()) } else if (vocht < 65 && co2 < 1000) sinds.delete(id)
      }
    },
    toon: kamers => kamers.map(k => ({ ...k, luchten: nu() - (sinds.get(k.id) ?? Infinity) >= GEDULD || undefined })),
  }
}
