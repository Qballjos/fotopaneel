// Draait een lijstje zijn beeld niet zelf mee, dan staat het hele paneel hier een slag gedraaid in een kader.
// In dat kader kloppen aanraking, maten en de staande indeling vanzelf.
const slag = Number(localStorage.getItem('draai')) || 0
if (slag && window === top) {
  const kader = document.createElement('iframe'), kwart = slag % 180
  kader.src = '/'
  kader.title = 'HomeyView'
  kader.allow = 'autoplay; ambient-light-sensor'
  Object.assign(kader.style, { position: 'fixed', left: '50%', top: '50%', border: 0, width: kwart ? '100vh' : '100vw', height: kwart ? '100vw' : '100vh', transform: `translate(-50%, -50%) rotate(${slag}deg)` })
  document.body.replaceChildren(kader)
} else {
  document.body.classList.toggle('kwart', window !== top && slag % 180 !== 0)
  import('/app.js')
}
