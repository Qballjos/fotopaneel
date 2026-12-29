import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'

const UUR = 3600_000, DAGEN = 30, REEKSEN = ['van', 'naar', 'zon'], MAX = 500 // meer kWh dan dit tussen twee standen is een andere teller
const dagVan = t => new Date(t).toLocaleDateString('sv')

/**
 * Rekent tellerstanden om naar verbruik. `standen`: per meter een lijst { t, van?, naar?, zon? }, oud naar nieuw.
 * Alleen standen van opeenvolgende uren geven een staaf per uur. Na een gat telt het verbruik mee bij de dag als het om één dag gaat, en anders niet:
 * het paneel weet dan niet wanneer het was.
 */
export function overzicht(standen, nu) {
  const vandaag = dagVan(nu), uren = Array(24).fill(null), dagen = new Map(), d = new Date(nu)
  for (let i = DAGEN - 1; i >= 0; i--) dagen.set(dagVan(new Date(d.getFullYear(), d.getMonth(), d.getDate() - i, 12)), null)
  const tel = (vak, r, n) => { vak[r] = (vak[r] ?? 0) + n; return vak }
  for (const lijst of Object.values(standen)) {
    for (const [i, b] of lijst.entries()) {
      const a = lijst[i - 1]
      if (!a) continue
      const dag = dagVan(a.t), aansluitend = Math.floor(b.t / UUR) - Math.floor(a.t / UUR) <= 1
      if (!dagen.has(dag) || (!aansluitend && dagVan(b.t) !== dag)) continue
      for (const r of REEKSEN) {
        const n = b[r] - a[r]
        if (!(n >= 0 && n <= MAX)) continue // een nieuwe of teruggezette teller
        dagen.set(dag, tel(dagen.get(dag) ?? {}, r, n))
        if (aansluitend && dag === vandaag) { const u = new Date(a.t).getHours(); uren[u] = tel(uren[u] ?? {}, r, n) }
      }
    }
  }
  return { sinds: Math.min(...Object.values(standen).map(l => l[0]?.t ?? Infinity), nu), uren, dagen: [...dagen].map(([dag, x]) => ({ dag, ...x })) }
}

/** Bewaart van elke meter de eerste stand van elk uur. De laatste stand staat er steeds achter, dus na een herstart gaat er niets verloren. */
export function maakEnergie(map, nu = Date.now) {
  const bestand = `${map}/energie.json`
  let standen = {}, bewaard = 0
  try {
    standen = JSON.parse(readFileSync(bestand, 'utf8'))
    if (!standen || !Object.values(standen).every(l => Array.isArray(l) && l.every(s => Number.isFinite(s?.t)))) throw new Error('onbekende inhoud')
  } catch (e) {
    standen = {}
    // Een grafiek is geen reden om niet te starten; het oude bestand blijft bewaard.
    if (e.code !== 'ENOENT') { console.error(`${bestand} is niet te lezen, de grafiek begint opnieuw:`, e.message); try { renameSync(bestand, bestand + '.kapot') } catch { /* dan blijft het staan */ } }
  }
  function bewaar() {
    if (!Object.keys(standen).length) return
    try {
      mkdirSync(map, { recursive: true })
      writeFileSync(bestand + '.nieuw', JSON.stringify(standen))
      renameSync(bestand + '.nieuw', bestand)
      bewaard = nu()
    } catch (e) { console.error('Energie bewaren mislukt:', e.message) }
  }
  return {
    bewaar,
    heeft: () => Object.keys(standen).length > 0,
    overzicht: () => overzicht(standen, nu()),
    /** `meters`: { id, van?, naar?, zon? } in kWh, alleen van meters die nu bereikbaar zijn. */
    meet(meters) {
      const t = nu()
      for (const { id, ...waarden } of meters) {
        const stand = { t }
        for (const r of REEKSEN) if (Number.isFinite(waarden[r])) stand[r] = waarden[r]
        if (Object.keys(stand).length < 2) continue
        const lijst = standen[id] ??= [], voor = lijst.at(-2), laatste = lijst.at(-1)
        // De laatste stand schuift mee tot er een nieuw uur begint; dan blijft hij staan als begin van dat uur.
        const zelfdeUur = voor && laatste && Math.floor(voor.t / UUR) === Math.floor(laatste.t / UUR) && Math.floor(laatste.t / UUR) === Math.floor(t / UUR)
        const terug = laatste && REEKSEN.some(r => stand[r] < laatste[r])
        if (zelfdeUur && !terug) lijst[lijst.length - 1] = stand
        else lijst.push(stand, ...(terug ? [stand] : [])) // een teller die opnieuw begint krijgt meteen een nieuw beginpunt
        while (lijst[0].t < t - (DAGEN + 1) * 24 * UUR) lijst.shift()
      }
      for (const id in standen) if (!(standen[id].at(-1)?.t > t - (DAGEN + 1) * 24 * UUR)) delete standen[id]
      if (t - bewaard >= 5 * 60_000) bewaar()
    },
  }
}
