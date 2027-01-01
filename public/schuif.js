/** Eerst 6 px bewegen, pas dan is het slepen; anders is het een tik.
 * Meer en minder is omhoog en omlaag; opzij is een veeg naar een ander scherm. Alleen een `liggend` balkje volgt de vinger opzij. `mag(e)`: telt deze aanraking? `rek`: hoeveel keer de hoogte van het vlak het hele bereik is. */
export function schuif(vlak, { van, tijdens, klaar, tik, rek = 1, liggend, mag }) {
  let begin = null, waarde = 0, sleept = false
  vlak.addEventListener('pointerdown', e => {
    if (e.button || begin || mag?.(e) === false) return
    begin = { id: e.pointerId, x: e.clientX, y: e.clientY, van: van() }; sleept = false
    vlak.setPointerCapture(e.pointerId)
  })
  vlak.addEventListener('pointermove', e => {
    if (begin?.id !== e.pointerId) return
    const omhoog = begin.y - e.clientY, rechts = e.clientX - begin.x, weg = liggend ? rechts : omhoog, opzij = Math.abs(liggend ? omhoog : rechts)
    if (!sleept && opzij > 10 && opzij > Math.abs(weg)) { begin = null; return } // een veeg, geen tik of schuif
    if (!sleept && Math.abs(weg) < 6) return
    sleept = true
    vlak.classList.add('sleep')
    waarde = Math.min(1, Math.max(0, begin.van + weg / ((liggend ? vlak.clientWidth : vlak.clientHeight) * rek)))
    tijdens(waarde)
  })
  const einde = e => {
    if (begin?.id !== e.pointerId) return
    begin = null
    vlak.classList.remove('sleep')
    if (sleept) klaar?.(waarde)
    else if (e.type === 'pointerup') tik?.(e)
  }
  vlak.addEventListener('pointerup', einde)
  vlak.addEventListener('pointercancel', einde)
  vlak.addEventListener('keydown', e => {
    const stap = { ArrowUp: .05, ArrowRight: .05, ArrowDown: -.05, ArrowLeft: -.05 }[e.key]
    if (stap) { e.preventDefault(); const w = Math.min(1, Math.max(0, van() + stap)); tijdens(w); klaar?.(w) }
    if ((e.key === 'Enter' || e.key === ' ') && tik) { e.preventDefault(); tik() }
  })
}

const midden = (vlak, e) => { const r = vlak.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1] }
/** Raakt de vinger de rand van een ronde knop? In het midden is het een gewone schuif. */
export const opRand = (vlak, e) => Math.hypot(...midden(vlak, e)) > .55
/** Draaien aan de rand van een ronde knop. `graden`: hoeveel het hele bereik is. Telt alleen wat je draait, dus aanraken verandert niets. */
export function draai(vlak, { van, tijdens, graden }) {
  let vast = null
  const hoek = e => { const [x, y] = midden(vlak, e); return Math.atan2(y, x) * 180 / Math.PI }
  vlak.addEventListener('pointerdown', e => {
    if (e.button || vast || !opRand(vlak, e)) return
    vast = { id: e.pointerId, hoek: hoek(e), van: van(), som: 0 }
    vlak.setPointerCapture(e.pointerId)
  })
  vlak.addEventListener('pointermove', e => {
    if (vast?.id !== e.pointerId) return
    const nu = hoek(e)
    vast.som += (nu - vast.hoek + 540) % 360 - 180; vast.hoek = nu
    if (!vast.sleept && Math.abs(vast.som) < 3) return
    vast.sleept = true
    tijdens(Math.min(1, Math.max(0, vast.van + vast.som / graden)))
  })
  for (const s of ['pointerup', 'pointercancel']) vlak.addEventListener(s, e => { if (vast?.id === e.pointerId) vast = null })
}

/** Een kwartslag gedraaid schuift een oudere browser de verkeerde kant op. Dan volgen lijsten en rijen in `binnen` hier de vinger. */
export function schuiftZelf(binnen) {
  if (window === top || !(Number(localStorage.getItem('draai')) % 180)) return
  document.body.classList.add('kwart') // zet in de stijl het schuiven van de browser zelf uit
  let v = null
  const past = (e, as) => as === 'y' ? e.scrollHeight > e.clientHeight + 1 && (e === document.scrollingElement || getComputedStyle(e).overflowY === 'auto') : e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'auto'
  binnen.addEventListener('pointerdown', e => { v = e.button ? null : { id: e.pointerId, doel: e.target, x: e.clientX, y: e.clientY } })
  document.addEventListener('pointermove', e => {
    if (v?.id !== e.pointerId) return
    const dx = e.clientX - v.x, dy = e.clientY - v.y
    if (!v.vak) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 12) return
      v.as = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      if (v.as === 'y' && v.doel.closest('.balk, .kolom, .lampkaart, .volume, .wiel, .klimaat svg, .schijf, .veegkaart, .baan, .veegvlak')) { v = null; return }
      for (v.vak = v.doel; v.vak && !past(v.vak, v.as);) v.vak = v.vak.parentElement
      if (!v.vak) { v = null; return }
    }
    if (v.as === 'x') v.vak.scrollLeft -= dx; else v.vak.scrollTop -= dy
    v.x = e.clientX; v.y = e.clientY
  })
  for (const s of ['pointerup', 'pointercancel']) document.addEventListener(s, () => { v = null })
}
