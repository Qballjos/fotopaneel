// Een fotolijst is geen monitor. In de kiosk-app (`android`) regelt dit de lamp van het scherm zelf; een gewone browser kan dat niet, daar ligt er een donkere laag over het beeld.
// Warme kleuren zijn altijd een laag: daar heeft Android geen knop voor die op elk scherm werkt.
import { duister } from './regels.js'

// Een scherm met een muis is een computer: gedimd is die niet te lezen.
const BEGIN = globalThis.matchMedia?.('(pointer: fine)').matches ? { dag: 1, avond: 1, warmte: 0, sensor: 0 } : { dag: .53, avond: .23, warmte: .24, sensor: 0 }
/** Van 0 tot 1. Elk scherm onthoudt zijn eigen stand. */
export const stand = soort => Number(localStorage.getItem(`beeld-${soort}`) ?? BEGIN[soort])
export const zetStand = (soort, w) => localStorage.setItem(`beeld-${soort}`, w)

/** Hoe donker het om het scherm heen is, van 0 tot 1: van de lichtsensor, anders van de zon, anders van de klok. */
export function schemer(lux, zon, nu) {
  if (lux !== null) return Math.min(1, Math.max(0, 1 - Math.log10(Math.max(lux, 1) / 5) / Math.log10(40))) // 5 lux is avond, 200 lux een lichte kamer
  if (zon) return duister('automatisch', zon, nu)
  const uur = new Date(nu).getHours()
  return +(uur < 8 || uur >= 20)
}
/** Een sensor achter donker glas geeft overdag soms maar 5 lux. Met deze stand telt dat toch als dag. */
export const bijgesteld = (lux, stand) => lux === null ? null : lux * 40 ** stand
/** De kleur waar het beeld mee vermenigvuldigd wordt. Ook helemaal omlaag blijft het scherm te bedienen. */
export const dimkleur = (licht, warmte) => [1, 1 - .2 * warmte, 1 - .5 * warmte].map(k => Math.round(255 * k * (.2 + .8 * licht)))

/** De lamp loopt niet recht: van 1 naar 23% lijkt net zo'n stap als van 23% naar bijna uit. Zo ziet een stand er hetzelfde uit als met de laag. */
export const lampstand = licht => Math.exp(-4 * (1 - licht))
/** Android laat de lamp niet onder zijn eigen ondergrens zakken; wat er dan nog af moet doet de laag, met deze stand voor `dimkleur`. */
export const restlicht = (wil, laagst) => (Math.min(1, wil / laagst) ** (1 / 2.2) - .2) / .8

let lux = null, laag = null, lamp = null
// Een schaduw telt niet meteen mee.
const meet = nieuw => { lux = lux === null ? nieuw : lux * .8 + nieuw * .2 }
if (globalThis.android?.lux() >= 0) { meet(android.lux()); setInterval(() => meet(android.lux()), 1000) }
// Alleen via https of localhost, en in Chrome nu nog achter een vlag. Zonder toestemming blijft het bij de zon.
try {
  const sensor = new AmbientLightSensor({ frequency: 1 })
  sensor.onreading = () => meet(sensor.illuminance)
  sensor.onerror = () => { lux = null }
  sensor.start()
} catch { /* geen lichtsensor */ }
export const metSensor = () => lux !== null

/** `n`: hoe donker het om het scherm is; laat weg voor nu. `verlaten`: er is niemand, dus zo donker als het kan. */
export function dim(zon, n = schemer(bijgesteld(lux, stand('sensor')), zon, Date.now()), verlaten = false) {
  if (!laag) { laag = document.createElement('div'); laag.id = 'dimmer'; document.body.append(laag) }
  let licht = verlaten ? 0 : stand('dag') * (1 - n) + stand('avond') * n
  if (globalThis.android) {
    const { classList: b } = document.body
    if (b.contains('nacht') && !b.contains('open')) licht = Math.min(stand('avond'), .23)
    if (document.querySelector('#over.alarm:not([hidden])')) licht = 1
    if (lamp !== licht) android.lamp(lampstand(lamp = licht))
    licht = restlicht(lampstand(licht), android.laagsteLamp())
  }
  const warmte = stand('warmte'), [r, g, b] = dimkleur(licht, warmte)
  // Zonder warmte volstaat gewoon zwart; dat is voor een traag scherm lichter werk dan vermenigvuldigen.
  laag.style.mixBlendMode = warmte ? 'multiply' : 'normal'
  laag.style.background = warmte ? `rgb(${r} ${g} ${b})` : `rgb(0 0 0 / ${(1 - r / 255).toFixed(3)})`
}
