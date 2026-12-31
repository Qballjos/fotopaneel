// Een fotolijst is geen monitor: dit legt een doorzichtige laag over het beeld die het donkerder en warmer maakt.
// De lamp achter het scherm kan een webpagina niet bedienen; die stel je op het scherm zelf in.
import { duister } from '/regels.js'

// Een scherm met een muis is een computer: gedimd is die niet te lezen.
const BEGIN = globalThis.matchMedia?.('(pointer: fine)').matches ? { dag: 1, avond: 1, warmte: 0 } : { dag: .53, avond: .23, warmte: .24 }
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
/** De kleur waar het beeld mee vermenigvuldigd wordt. Ook helemaal omlaag blijft het scherm te bedienen. */
export const dimkleur = (licht, warmte) => [1, 1 - .2 * warmte, 1 - .5 * warmte].map(k => Math.round(255 * k * (.2 + .8 * licht)))

let lux = null, laag = null
// Alleen via https of localhost, en in Chrome nu nog achter een vlag. Zonder toestemming blijft het bij de zon.
try {
  const sensor = new AmbientLightSensor({ frequency: 1 })
  sensor.onreading = () => { lux = lux === null ? sensor.illuminance : lux * .8 + sensor.illuminance * .2 } // een schaduw telt niet meteen mee
  sensor.onerror = () => { lux = null }
  sensor.start()
} catch { /* geen lichtsensor */ }
export const metSensor = () => lux !== null

/** `n`: hoe donker het om het scherm is; laat weg voor nu. */
export function dim(zon, n = schemer(lux, zon, Date.now())) {
  if (!laag) { laag = document.createElement('div'); laag.id = 'dimmer'; document.body.append(laag) }
  const warmte = stand('warmte'), [r, g, b] = dimkleur(stand('dag') * (1 - n) + stand('avond') * n, warmte)
  // Zonder warmte volstaat gewoon zwart; dat is voor een traag scherm lichter werk dan vermenigvuldigen.
  laag.style.mixBlendMode = warmte ? 'multiply' : 'normal'
  laag.style.background = warmte ? `rgb(${r} ${g} ${b})` : `rgb(0 0 0 / ${(1 - r / 255).toFixed(3)})`
}
