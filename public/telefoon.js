import { kleurPagina } from '/regels.js'
import { t } from '/taal.js'

const $ = id => document.getElementById(id)
// De code werkt één keer. Hij gaat uit de adresbalk; de sessie overleeft een herlading als je intussen een link gaat kopiëren.
const code = location.hash.slice(1), mis = { '?mis': t('Het inloggen bij Google is niet gelukt. Probeer het opnieuw.') }[location.search]
history.replaceState(null, '', location.pathname)
let sessie = sessionStorage.getItem('sessie'), beurt = 0, inloggen = {}

async function stuur(pad, inhoud) {
  let r
  try {
    r = await fetch(`/api/koppel/${pad}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessie, ...inhoud }), signal: AbortSignal.timeout(60_000) })
  } catch { throw new Error(t('Het scherm is niet bereikt. Zit je telefoon op je eigen wifi?')) }
  if (r.ok) return r.json()
  const tekst = r.status === 403 && pad !== 'begin' ? t('De tijd is om. Maak op het scherm een nieuwe code.') : t(await r.text())
  if (r.status === 401 || r.status === 403) dicht(tekst)
  throw new Error(tekst)
}

function dicht(tekst) {
  sessionStorage.removeItem('sessie')
  $('alles').hidden = true
  $('uitleg').textContent = tekst
}

/** Een account met zijn agenda's; elk vinkje werkt meteen. */
function accountblok({ id, soort, naam, verlopen, agendas }) {
  const blok = document.createElement('fieldset'), kop = document.createElement('legend'), b = document.createElement('button'), uitslag = document.querySelector('#agenda > .uitslag')
  kop.append(`${{ google: 'Google', apple: 'Apple', microsoft: 'Outlook' }[soort]} · ${naam}`)
  b.type = 'button'; b.className = 'stil'; b.append(t('Verwijder')); b.setAttribute('aria-label', t('Verwijder {naam}', { naam }))
  b.onclick = () => weg(b, 'account', { id }, uitslag)
  blok.append(kop, ...(verlopen ? [t('Log opnieuw in om deze agenda\'s te blijven zien.')] : []), ...agendas.map(g => {
    const l = document.createElement('label'), v = document.createElement('input')
    v.type = 'checkbox'; v.checked = g.aan
    v.onchange = () => doe(v, uitslag, v.checked ? t('{naam} staat op je scherm', { naam: g.naam }) : t('{naam} staat uit', { naam: g.naam }), () => stuur('vink', { id, agenda: g.id, aan: v.checked })).then(goed => { if (!goed) v.checked = !v.checked })
    l.append(v, g.naam)
    return l
  }), b)
  return blok
}

function fotovak(id, n) {
  const li = document.createElement('li'), i = document.createElement('img'), b = document.createElement('button')
  li.dataset.id = id
  i.loading = 'lazy'; i.src = `/foto/${id}`; i.alt = t('Eigen foto {n}', { n })
  b.type = 'button'; b.className = 'stil'; b.append(t('Verwijder')); b.setAttribute('aria-describedby', i.id = `foto-${id}`)
  b.onclick = () => weg(b, 'foto', { id }, document.querySelector('#fotos .uitslag'))
  li.append(i, b)
  return li
}

/** Verkleint op het apparaat zelf. Zo blijven plaats en andere gegevens uit het bestand hier. */
async function verklein(bestand) {
  const beeld = await createImageBitmap(bestand), schaal = Math.min(1, 1920 / Math.max(beeld.width, beeld.height))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(beeld.width * schaal)); c.height = Math.max(1, Math.round(beeld.height * schaal))
  c.getContext('2d').drawImage(beeld, 0, 0, c.width, c.height)
  beeld.close()
  return c.toDataURL('image/jpeg', .85).split(',')[1]
}

let kleurklok
function toon(l) {
  const kleur = () => kleurPagina(l.thema, l.zon, Date.now())
  kleur(); clearInterval(kleurklok); kleurklok = setInterval(kleur, 5000)
  $('uitleg').textContent = t('Wat je hier opslaat werkt meteen. Een bewaarde sleutel is niet terug te lezen.')
  $('accounts').replaceChildren(...l.accounts.map(accountblok))
  inloggen = { google: l.google, microsoft: l.microsoft }
  $('agendas').replaceChildren(...l.agendas.map(({ id, naam }) => {
    const li = document.createElement('li')
    li.append(naam)
    if (id) {
      const b = document.createElement('button')
      b.type = 'button'; b.className = 'stil'; b.append(t('Verwijder')); b.setAttribute('aria-label', t('Verwijder {naam}', { naam }))
      b.onclick = () => weg(b, 'agenda', { id })
      li.append(b)
    } else { const s = document.createElement('small'); s.append(t('Uit .env')); li.append(s) }
    return li
  }))
  document.querySelector('#fotos small').textContent = l.fotos.length || ''
  // Wat er al staat blijft staan: anders laden alle foto's na elke wijziging opnieuw.
  const oud = new Map([...$('eigen').children].map(li => [li.dataset.id, li]))
  $('eigen').replaceChildren(...l.fotos.map((id, n) => oud.get(id) ?? fotovak(id, n + 1)).reverse())
  for (const soort of ['homey', 'immich']) {
    const f = document.querySelector(`[data-soort=${soort}]`)
    f.querySelector('h2 small').textContent = { hier: t('Gekoppeld'), env: t('Gekoppeld via .env') }[l[soort]] ?? t('Nog niet gekoppeld')
    f.querySelector('.weg').hidden = l[soort] !== 'hier'
  }
  // Zonder Homey is er nog niets te bedienen: die staat dan vooraan, met de uitleg open.
  if (!l.homey && $('alles').hidden) { const h = document.querySelector('[data-soort=homey]'); $('alles').prepend(h); h.querySelector('details').open = true }
  const was = $('alles').hidden
  $('alles').hidden = false
  if (was && !l.homey) zoekHomey()
}

/** Vult het adres van Homey zelf in; wie al typt houdt zijn eigen tekst. */
async function zoekHomey() {
  const vak = document.querySelector('[data-soort=homey] [name=adres]')
  $('zoek').textContent = t('Homey zoeken in je netwerk…')
  const { gevonden } = await stuur('zoek').catch(() => ({ gevonden: [] }))
  $('homeys').replaceChildren(...gevonden.map(a => new Option(a, a)))
  if (gevonden.length === 1 && !vak.value) vak.value = gevonden[0]
  $('zoek').textContent = gevonden.length > 1 ? t('Meer dan één Homey gevonden: {adressen}. Vul in welke je wilt koppelen.', { adressen: gevonden.join(', ') }) : gevonden.length ? t('Homey gevonden op {adres}. Nu alleen de sleutel nog.', { adres: gevonden[0] }) : t('Homey niet gevonden. Vul het adres zelf in.')
}

async function doe(knop, uitslag, tekst, werk) {
  knop.disabled = true; uitslag.className = 'uitslag'; uitslag.textContent = t('Even controleren…')
  try { toon(await werk()); uitslag.classList.add('goed'); uitslag.textContent = tekst; return true } catch (e) { uitslag.classList.add('fout'); uitslag.textContent = e.message } finally { knop.disabled = false }
}
/** De eerste tik vraagt om zekerheid, de tweede doet het. */
function weg(knop, soort, extra, uitslag = document.querySelector(`[data-soort=${soort}] .uitslag`) ?? document.querySelector('#agenda > .uitslag')) {
  const was = knop.textContent
  if (was !== t('Zeker weten?')) { knop.textContent = t('Zeker weten?'); setTimeout(() => { knop.textContent = was }, 4000); return }
  doe(knop, uitslag, t('Weggehaald'), () => stuur('weg', { soort, ...extra }))
}

for (const f of document.querySelectorAll('form')) {
  const { soort } = f.dataset
  f.addEventListener('submit', async e => {
    e.preventDefault()
    const v = Object.fromEntries(new FormData(f))
    if (await doe(f.querySelector('button:not([type])'), f.querySelector('.uitslag') ?? document.querySelector('#agenda > .uitslag'), soort === 'apple' ? t('Gelukt. Vink aan wat je wilt zien.') : soort === 'agenda' ? t('De agenda staat op je scherm') : soort === 'immich' ? t('Gekoppeld. Kies nu je albums op het scherm bij Instellingen, Scherm.') : t('Gekoppeld'), () => stuur(soort === 'apple' ? 'login' : 'bewaar', { soort, ...v }))) { f.reset(); open(null) }
  })
  const w = f.querySelector('.weg')
  if (w) w.onclick = () => weg(w, soort)
}
// Na het plakken gaat het vanzelf verder.
// Zolang het product niet bij Google en Microsoft is aangemeld kan iedereen zijn agenda met een link toevoegen.
const WEGEN = {
  google: { naam: t('Google Agenda'), link: 'https://accounts.google.com/ServiceLogin?service=cl&continue=https://calendar.google.com/calendar/u/0/r/settings', tip: t('Tik links onderaan op je agenda en veeg helemaal naar beneden. Kopieer “Secret address in iCal format” (geheim adres).') },
  // iCloud Agenda werkt niet in de browser van een telefoon; op een iPhone opent de app zelf.
  apple: /iPhone/.test(navigator.userAgent)
    ? { naam: t('de app Agenda'), link: 'calshow:', tip: t('Tik op Agenda\'s, dan op de i naast je agenda. Zet “Openbare agenda” aan, tik op “Deel link” en kopieer hem. Wie de link heeft kan de agenda lezen.') }
    : { naam: t('iCloud Agenda'), link: 'https://www.icloud.com/calendar/', tip: t('Zet bij het delen van je agenda “Openbare agenda” aan en kopieer de link. Wie de link heeft kan de agenda lezen.') },
  microsoft: { naam: 'Outlook', link: 'https://outlook.live.com/calendar/0/options/calendar/SharedCalendars', tip: t('Publiceer je agenda en kopieer de ICS-link. Wie de link heeft kan de agenda lezen.') },
  anders: {},
}
/** Toont wat er bij een leverancier hoort en stopt het wachten op een vorige. */
function open(wat) {
  beurt++
  for (const b of $('kies').children) b.setAttribute('aria-expanded', b.value === wat)
  const weg = !inloggen[wat] && WEGEN[wat]
  document.querySelector('[data-soort=agenda]').hidden = !weg
  $('besloten').hidden = wat !== 'apple'; $('microsoft').hidden = true
  if (!weg) return
  $('open').hidden = $('tip').hidden = !weg.link
  $('open').textContent = t('1. Open {naam}', { naam: weg.naam }); $('tip').textContent = weg.tip ?? ''
  $('plak').textContent = weg.link ? t('2. Kom terug en plak hier de link') : t('Plak hier de iCal-link')
  if (!weg.link) return $('open').removeAttribute('href')
  $('open').href = weg.link
  // Een app openen in een nieuw tabblad laat een leeg tabblad achter.
  $('open').target = weg.link.startsWith('http') ? '_blank' : '_self'
}
$('kies').onclick = async e => {
  const { value } = e.target, uitslag = document.querySelector('#agenda > .uitslag')
  if (!value) return
  open(value); uitslag.textContent = ''
  if (!inloggen[value]) return
  const deze = beurt
  try {
    const l = await stuur('login', { soort: value })
    if (value === 'google') return location.assign(l.link)
    if (deze !== beurt) return
    $('mscode').value = l.code; $('microsoft').hidden = false
    const a = $('microsoft').querySelector('a')
    a.href = l.link
    // Op een gewoon http-adres bestaat navigator.clipboard niet.
    a.onclick = () => { $('mscode').select(); document.execCommand('copy') }
    for (;;) {
      await new Promise(klaar => setTimeout(klaar, l.wacht * 1000))
      if (deze !== beurt) return
      const s = await stuur('login', { soort: value, klaar: true })
      if (deze !== beurt) return
      if (!s.wacht) { open(null); toon(s); uitslag.className = 'uitslag goed'; uitslag.textContent = t('Gelukt. Vink aan wat je wilt zien.'); return }
    }
  } catch (x) { if (deze === beurt) { open(null); uitslag.className = 'uitslag fout'; uitslag.textContent = x.message } }
}
document.querySelector('[data-soort=agenda] input').addEventListener('paste', e => setTimeout(() => e.target.form.requestSubmit()))
const fotoknop = document.querySelector('#fotos > button')
fotoknop.onclick = () => $('kiesfotos').click()
$('kiesfotos').onchange = async () => {
  const bestanden = [...$('kiesfotos').files], uitslag = document.querySelector('#fotos .uitslag'), mis = []
  $('kiesfotos').value = ''
  if (!bestanden.length) return
  let goed = 0, reden = ''
  fotoknop.disabled = true; uitslag.className = 'uitslag'
  for (const [n, bestand] of bestanden.entries()) {
    uitslag.textContent = t('Foto {n} van {alle}…', { n: n + 1, alle: bestanden.length })
    let foto
    try { foto = await verklein(bestand) } catch { mis.push(bestand.name); continue }
    // Weigert de server er een, dan heeft de rest ook geen zin.
    try { toon(await stuur('foto', { foto })); goed++ } catch (e) { reden = e.message; break }
  }
  fotoknop.disabled = false
  uitslag.classList.add(mis.length || reden ? 'fout' : 'goed')
  uitslag.textContent = [goed && t('{n} foto toegevoegd. Binnen een minuut op je scherm.|{n} foto\'s toegevoegd. Binnen een minuut op je scherm.', { n: goed }), mis.length && t('Niet te lezen: {namen}. Kies een JPEG, PNG of WebP.', { namen: mis.join(', ') }), reden].filter(Boolean).join(' ')
}
$('klaar').onclick = async () => { if (!sessie) return location.replace('/'); await stuur('klaar').catch(() => {}); dicht(t('Klaar. Je kunt deze pagina sluiten.')) }

try {
  if (code) {
    const l = await stuur('begin', { code })
    sessie = l.sleutel; sessionStorage.setItem('sessie', sessie)
    toon(l)
  } else toon(await stuur('lijst')) // een beheeradres mag zonder code
  if (mis) { const u = document.querySelector('#agenda > .uitslag'); u.classList.add('fout'); u.textContent = mis }
} catch (e) { $('uitleg').textContent = sessie || code ? e.message : t('Scan de QR-code op het scherm om te beginnen.') }
