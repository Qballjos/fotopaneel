// Dynamische stroomprijzen uit Homey Energy, per uur.

const UUR = 3600_000
const getal = x => typeof x === 'number' && Number.isFinite(x)

/** Homey geeft de prijs van de beurs per tijdvak, en alleen van de hele dag wat die met belasting en kosten is. Daaruit volgt de toeslag. */
function metKosten(d, waarden) {
  const laag = Math.min(...waarden), hoog = Math.max(...waarden), gemiddeld = waarden.reduce((a, b) => a + b, 0) / waarden.length
  const { lowestPriceWithUserCosts: l, highestPriceWithUserCosts: h, averagePriceWithUserCosts: g } = d
  if (![l, h].every(getal)) return null
  const keer = hoog - laag > 1e-6 ? (h - l) / (hoog - laag) : 1, reken = w => l + (w - laag) * keer
  // Klopt het gemiddelde niet, dan is de toeslag ingewikkelder dan dit en is de kale prijs eerlijker.
  return keer >= 0 && (!getal(g) || Math.abs(reken(gemiddeld) - g) < .005) ? reken : null
}

/** Maakt van de antwoorden van Homey één lijst uren. `kaal`: zonder belasting en kosten. Null als er geen prijzen zijn. */
export function leesPrijzen(antwoorden) {
  const dagen = antwoorden.flat().map(d => ({ d, vakken: (Array.isArray(d?.pricesPerInterval) ? d.pricesPerInterval : []).map(v => ({ van: Date.parse(v?.periodStart), prijs: v?.value })).filter(v => getal(v.van) && getal(v.prijs)) })).filter(x => x.vakken.length)
  if (!dagen.length) return null
  const reken = dagen.map(({ d, vakken }) => metKosten(d, vakken.map(v => v.prijs))), kaal = reken.some(r => !r), uren = new Map()
  dagen.forEach(({ vakken }, i) => {
    // Kwartieren worden uren. Homey noemt elk kwartier soms twee keer.
    for (const [van, prijs] of new Map(vakken.map(v => [v.van, v.prijs]))) {
      const u = Math.floor(van / UUR) * UUR
      uren.set(u, [...uren.get(u) ?? [], kaal ? prijs : reken[i](prijs)])
    }
  })
  return { munt: /^[A-Z]{3}$/.exec(dagen[0].d.priceUnit ?? '')?.[0] ?? null, kaal, uren: [...uren].sort((a, b) => a[0] - b[0]).map(([van, l]) => ({ van, prijs: Math.round(l.reduce((a, b) => a + b, 0) / l.length * 1e5) / 1e5 })) }
}
