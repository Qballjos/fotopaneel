// Het Nederlands staat in index.html; talen.js heeft de rest. Links en code blijven staan, alleen de tekst verandert.
const taal = document.documentElement.lang, kolom = ['en', 'de', 'fr', 'es'].indexOf(taal), kies = document.getElementById('taal')
if (kolom >= 0) {
  const woorden = await import('./talen.js').then(m => m.default, () => ({}))
  const kaal = s => s.replace(/\s+/g, ' ').trim(), t = s => woorden[kaal(s)]?.[kolom] ?? s
  document.title = t(document.title)
  for (const naam of ['alt', 'aria-label', 'content']) for (const e of document.querySelectorAll(`[${naam}]`)) e.setAttribute(naam, t(e.getAttribute(naam)))
  for (const e of document.querySelectorAll('h1, h2, h3, p, li, dt, dd, .knop:not(select)')) {
    const delen = [...e.children], nl = [...e.childNodes].map(n => n.nodeType === 3 ? n.data : `{${n.textContent}}`).join('')
    e.replaceChildren(...t(nl).split(/[{}]/).map((s, i) => { if (i % 2) delen[(i - 1) / 2].textContent = s; return i % 2 ? delen[(i - 1) / 2] : s }))
  }
}
// Elke taal heeft zijn eigen schermbeelden; op het nachtscherm staan alleen cijfers.
const beeld = naam => `beeld/${kolom >= 0 && naam !== 'nacht' ? `${taal}/` : ''}${naam}.webp`
if (kolom >= 0) for (const i of document.querySelectorAll('img.scherm')) i.src = beeld(i.getAttribute('src').match(/([\w-]+)\.webp/)[1])
if (kolom >= 0) for (const a of document.querySelectorAll('[data-en]')) a.href = a.dataset.en // de handleiding is er in het Nederlands en het Engels
const video = document.getElementById('video')
if (kolom >= 0) { video.src = `beeld/${taal}/installeren.mp4`; video.poster = `beeld/${taal}/installeren.webp` }
document.documentElement.classList.add('klaar')
kies.value = taal
kies.addEventListener('change', () => {
  try { localStorage.setItem('homeyview-taal', kies.value) } catch { /* dan alleen in het adres */ }
  location.search = `?taal=${kies.value}`
})

// De cijfers zijn dezelfde hartlijnen als in public/klok.js. Kopie, want deze map staat los op GitHub Pages.
const B = 188, R = 94, H = 538, kap = (x, y, om = 1) => `A${R} ${R} 0 0 ${om} ${x} ${y}`
const VORM = [
  `M0 ${R}${kap(B, R)}V${H - R}${kap(0, H - R)}Z`, `M44 58L124 0V${H}`, `M0 ${R}${kap(B, R)}V194C${B} 334 0 355 0 ${H}H${B}`,
  `M0 ${R}${kap(B, R)}V159${kap(R, 253)}H70H${R}${kap(B, 347)}V${H - R}${kap(0, H - R)}`, `M144 ${H}V0L0 377H194`,
  `M180 0H8V226C30 199 60 194 ${R} 194${kap(B, 288)}V${H - R}${kap(0, H - R)}`, `M${B} ${R}${kap(0, R, 0)}V${H - R}${kap(B, H - R, 0)}V309${kap(0, 309, 0)}`,
  `M0 0H${B}C${B} 161 60 323 60 ${H}`, `M${R} 253A86 86 0 0 1 8 167V86A86 86 0 0 1 180 86V167A86 86 0 0 1 ${R} 253${kap(B, 347)}V${H - R}${kap(0, H - R)}V347${kap(R, 253)}Z`,
  `M0 ${H - R}${kap(B, H - R, 0)}V${R}${kap(0, R, 0)}V229${kap(B, 229, 0)}`,
]
const klok = document.getElementById('klok')
let vorige = ''
function tik() {
  const tijd = new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })
  if (tijd === vorige) return
  vorige = tijd
  const paden = [...tijd.replace(':', '')].map((c, i) => `<path transform="translate(${[33, 303, 689, 959][i]} 32)" d="${VORM[c]}"/>`).join('')
  const lijn = (dik, kleur) => `<g fill="none" stroke="${kleur}" stroke-width="${dik}" stroke-linecap="round" stroke-linejoin="round">${paden}</g>`
  const masker = (id, inhoud) => `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="1180" height="602">${inhoud}</mask>`
  klok.innerHTML = `<svg viewBox="0 0 1180 602" aria-hidden="true"><defs><linearGradient id="rand" x2=".25" y2="1"><stop stop-color="#fff" stop-opacity=".95"/><stop offset=".45" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity=".8"/></linearGradient>${masker('heel', lijn(62, '#fff'))}${masker('omtrek', lijn(62, '#fff') + lijn(57, '#000'))}</defs><rect width="1180" height="602" fill="#fff" fill-opacity=".3" mask="url(#heel)"/><rect width="1180" height="602" fill="url(#rand)" mask="url(#omtrek)"/></svg>`
}
tik(); setInterval(tik, 1000)

for (const b of document.querySelectorAll('[data-kopieer]')) b.addEventListener('click', async () => {
  const was = b.textContent
  await navigator.clipboard.writeText(document.getElementById(b.dataset.kopieer).textContent)
  b.textContent = '✓'; setTimeout(() => { b.textContent = was }, 1500)
})

// De demo is het echte scherm. Met een muis start hij vanzelf; op een telefoon pas na een tik, anders blijf je er met je vinger in hangen.
const demo = document.getElementById('demo'), adres = keuze => `demo/app/?${new URLSearchParams({ taal, ...keuze })}`
function start(keuze) {
  const kader = demo.querySelector('iframe') ?? document.createElement('iframe')
  kader.src = adres(keuze); kader.title = 'HomeyView'
  demo.replaceChildren(kader)
}
for (const a of document.querySelectorAll('a[href="demo/app/"]')) a.href = adres()
demo.querySelector('.knop').addEventListener('click', e => { e.preventDefault(); start() })
for (const a of document.querySelectorAll('[data-stijl]')) a.addEventListener('click', () => start({ ...a.dataset, open: '' })) // het thema zie je in het menu
if (matchMedia('(pointer: fine)').matches) new IntersectionObserver(([x], kijker) => { if (x.isIntersecting) { kijker.disconnect(); if (!demo.querySelector('iframe')) start() } }, { rootMargin: '300px' }).observe(demo)
