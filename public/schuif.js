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
