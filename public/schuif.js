/** Eerst 6 px bewegen, pas dan is het slepen; anders is het een tik.
 * Meer en minder is altijd omhoog en omlaag; opzij is een veeg naar een ander scherm. `rek`: hoeveel keer de hoogte van het vlak het hele bereik is. */
export function schuif(vlak, { van, tijdens, klaar, tik, rek = 1 }) {
  let begin = null, waarde = 0, sleept = false
  vlak.addEventListener('pointerdown', e => {
    if (e.button || begin) return
    begin = { id: e.pointerId, x: e.clientX, y: e.clientY, van: van() }; sleept = false
    vlak.setPointerCapture(e.pointerId)
  })
  vlak.addEventListener('pointermove', e => {
    if (begin?.id !== e.pointerId) return
    const weg = begin.y - e.clientY, opzij = Math.abs(e.clientX - begin.x)
    if (!sleept && opzij > 10 && opzij > Math.abs(weg)) { begin = null; return } // een veeg, geen tik of schuif
    if (!sleept && Math.abs(weg) < 6) return
    sleept = true
    vlak.classList.add('sleep')
    waarde = Math.min(1, Math.max(0, begin.van + weg / (vlak.clientHeight * rek)))
    tijdens(waarde)
  })
  const einde = e => {
    if (begin?.id !== e.pointerId) return
    begin = null
    vlak.classList.remove('sleep')
    if (sleept) klaar?.(waarde)
    else if (e.type === 'pointerup') tik?.()
  }
  vlak.addEventListener('pointerup', einde)
  vlak.addEventListener('pointercancel', einde)
  vlak.addEventListener('keydown', e => {
    const stap = { ArrowUp: .05, ArrowRight: .05, ArrowDown: -.05, ArrowLeft: -.05 }[e.key]
    if (stap) { e.preventDefault(); const w = Math.min(1, Math.max(0, van() + stap)); tijdens(w); klaar?.(w) }
    if ((e.key === 'Enter' || e.key === ' ') && tik) { e.preventDefault(); tik() }
  })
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
      if (v.as === 'y' && v.doel.closest('.balk, .kolom, .lampkaart, .volume, .wiel, .klimaat svg')) { v = null; return }
      for (v.vak = v.doel; v.vak && !past(v.vak, v.as);) v.vak = v.vak.parentElement
      if (!v.vak) { v = null; return }
    }
    if (v.as === 'x') v.vak.scrollLeft -= dx; else v.vak.scrollTop -= dy
    v.x = e.clientX; v.y = e.clientY
  })
  for (const s of ['pointerup', 'pointercancel']) document.addEventListener(s, () => { v = null })
}
