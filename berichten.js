import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'

const DAG = 24 * 3600_000, MAX = 20, LENGTE = 120

/** Korte teksten die een flow in Homey op de schermen zet. Bewaard, zodat een update van de server ze niet wist. */
export function maakBerichten(map, nu = Date.now) {
  const bestand = `${map}/berichten.json`
  let lijst = []
  try {
    const l = JSON.parse(readFileSync(bestand, 'utf8'))
    if (!Array.isArray(l) || !l.every(b => Number.isFinite(b?.op) && typeof b.id === 'string' && typeof b.tekst === 'string')) throw new Error('onbekende inhoud')
    lijst = l
  } catch (e) {
    if (e.code !== 'ENOENT') console.error(`${bestand} is niet te lezen: ${e.message}`)
  }
  const vers = () => lijst.filter(b => nu() - b.op < DAG)
  function bewaar(nieuw) {
    mkdirSync(map, { recursive: true })
    writeFileSync(bestand + '.nieuw', JSON.stringify(nieuw))
    renameSync(bestand + '.nieuw', bestand)
    lijst = nieuw
  }
  return {
    /** Van de laatste dag, het nieuwste eerst. */
    get lijst() { return vers() },
    /** `klaar`: de tekst is de naam van een apparaat dat klaar is; elk scherm maakt er een zin van in zijn eigen taal. Geeft false als er niets te tonen is. Staat dezelfde tekst er al, dan komt de nieuwe ervoor in de plaats. */
    zet(ruw, klaar) {
      const tekens = [...ruw.replace(/[\p{Cc}\s]+/gu, ' ').trim()], tekst = tekens.length > LENGTE ? `${tekens.slice(0, LENGTE - 1).join('').trim()}…` : tekens.join('')
      if (!/[^\p{Z}\p{C}]/u.test(tekst)) return false
      const op = nu()
      bewaar([{ id: `bericht-${Math.max(op, ...lijst.map(b => Number(b.id.slice(8)) + 1 || 0))}`, tekst, op, klaar }, ...vers().filter(b => b.tekst !== tekst || b.klaar !== klaar)].slice(0, MAX))
      return true
    },
    gezien(id) { if (lijst.some(b => b.id === id)) bewaar(vers().filter(b => b.id !== id)) },
  }
}
