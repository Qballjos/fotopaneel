import { kleurPagina } from '/regels.js'

const $ = id => document.getElementById(id)
// De code werkt één keer. Hij gaat uit de adresbalk; de sessie overleeft een herlading als je intussen een link gaat kopiëren.
const code = location.hash.slice(1), mis = { '?mis': 'Het inloggen bij Google is niet gelukt. Probeer het opnieuw.' }[location.search]
history.replaceState(null, '', location.pathname)
let sessie = sessionStorage.getItem('sessie'), beurt = 0, inloggen = {}

async function stuur(pad, inhoud) {
  let r
  try {
    r = await fetch(`/api/koppel/${pad}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessie, ...inhoud }), signal: AbortSignal.timeout(60_000) })
  } catch { throw new Error('Het scherm is niet bereikt. Zit je telefoon op je eigen wifi?') }
  if (r.ok) return r.json()
  const tekst = r.status === 403 && pad !== 'begin' ? 'De tijd is om. Maak op het scherm een nieuwe code.' : await r.text()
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
  b.type = 'button'; b.className = 'stil'; b.append('Verwijder'); b.setAttribute('aria-label', `Verwijder ${naam}`)
  b.onclick = () => weg(b, 'account', { id }, uitslag)
  blok.append(kop, ...(verlopen ? ['Log opnieuw in om deze agenda\'s te blijven zien.'] : []), ...agendas.map(g => {
    const l = document.createElement('label'), v = document.createElement('input')
    v.type = 'checkbox'; v.checked = g.aan
    v.onchange = () => doe(v, uitslag, v.checked ? `${g.naam} staat op je scherm` : `${g.naam} staat uit`, () => stuur('vink', { id, agenda: g.id, aan: v.checked })).then(goed => { if (!goed) v.checked = !v.checked })
    l.append(v, g.naam)
    return l
  }), b)
  return blok
}

let kleurklok
function toon(l) {
  const kleur = () => kleurPagina(l.thema, l.zon, Date.now())
  kleur(); clearInterval(kleurklok); kleurklok = setInterval(kleur, 5000)
  $('uitleg').textContent = 'Wat je hier opslaat werkt meteen. Een bewaarde sleutel is niet terug te lezen.'
  $('accounts').replaceChildren(...l.accounts.map(accountblok))
  inloggen = { google: l.google, microsoft: l.microsoft }
  $('agendas').replaceChildren(...l.agendas.map(({ id, naam }) => {
    const li = document.createElement('li')
    li.append(naam)
    if (id) {
      const b = document.createElement('button')
      b.type = 'button'; b.className = 'stil'; b.append('Verwijder'); b.setAttribute('aria-label', `Verwijder ${naam}`)
      b.onclick = () => weg(b, 'agenda', { id })
      li.append(b)
    } else { const s = document.createElement('small'); s.append('Uit .env'); li.append(s) }
    return li
  }))
  for (const soort of ['homey', 'immich']) {
    const f = document.querySelector(`[data-soort=${soort}]`)
    f.querySelector('h2 small').textContent = { hier: 'Gekoppeld', env: 'Gekoppeld via .env' }[l[soort]] ?? 'Nog niet gekoppeld'
    f.querySelector('.weg').hidden = l[soort] !== 'hier'
  }
  $('alles').hidden = false
}

async function doe(knop, uitslag, tekst, werk) {
  knop.disabled = true; uitslag.className = 'uitslag'; uitslag.textContent = 'Even controleren…'
  try { toon(await werk()); uitslag.classList.add('goed'); uitslag.textContent = tekst; return true } catch (e) { uitslag.classList.add('fout'); uitslag.textContent = e.message } finally { knop.disabled = false }
}
/** De eerste tik vraagt om zekerheid, de tweede doet het. */
function weg(knop, soort, extra, uitslag = document.querySelector(`[data-soort=${soort}] .uitslag`) ?? document.querySelector('#agenda > .uitslag')) {
  const was = knop.textContent
  if (was !== 'Zeker weten?') { knop.textContent = 'Zeker weten?'; setTimeout(() => { knop.textContent = was }, 4000); return }
  doe(knop, uitslag, 'Weggehaald', () => stuur('weg', { soort, ...extra }))
}

for (const f of document.querySelectorAll('form')) {
  const { soort } = f.dataset
  f.addEventListener('submit', async e => {
    e.preventDefault()
    const v = Object.fromEntries(new FormData(f))
    if (await doe(f.querySelector('button:not([type])'), f.querySelector('.uitslag') ?? document.querySelector('#agenda > .uitslag'), soort === 'apple' ? 'Gelukt. Vink aan wat je wilt zien.' : soort === 'agenda' ? 'De agenda staat op je scherm' : soort === 'immich' ? 'Gekoppeld. Kies nu je albums op het scherm bij Instellingen, Scherm.' : 'Gekoppeld', () => stuur(soort === 'apple' ? 'login' : 'bewaar', { soort, ...v }))) { f.reset(); open(null) }
  })
  const w = f.querySelector('.weg')
  if (w) w.onclick = () => weg(w, soort)
}
// Na het plakken gaat het vanzelf verder.
// Zolang het product niet bij Google en Microsoft is aangemeld kan iedereen zijn agenda met een link toevoegen.
const WEGEN = {
  google: { naam: 'Google Agenda', link: 'https://accounts.google.com/ServiceLogin?service=cl&continue=https://calendar.google.com/calendar/u/0/r/settings', tip: 'Tik links onderaan op je agenda en veeg helemaal naar beneden. Kopieer “Secret address in iCal format” (geheim adres).' },
  // iCloud Agenda werkt niet in de browser van een telefoon; op een iPhone opent de app zelf.
  apple: /iPhone/.test(navigator.userAgent)
    ? { naam: 'de app Agenda', link: 'calshow:', tip: 'Tik op Agenda\'s, dan op de i naast je agenda. Zet “Openbare agenda” aan, tik op “Deel link” en kopieer hem. Wie de link heeft kan de agenda lezen.' }
    : { naam: 'iCloud Agenda', link: 'https://www.icloud.com/calendar/', tip: 'Zet bij het delen van je agenda “Openbare agenda” aan en kopieer de link. Wie de link heeft kan de agenda lezen.' },
  microsoft: { naam: 'Outlook', link: 'https://outlook.live.com/calendar/0/options/calendar/SharedCalendars', tip: 'Publiceer je agenda en kopieer de ICS-link. Wie de link heeft kan de agenda lezen.' },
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
  $('open').textContent = `1. Open ${weg.naam}`; $('tip').textContent = weg.tip ?? ''
  $('plak').textContent = weg.link ? '2. Kom terug en plak hier de link' : 'Plak hier de iCal-link'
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
      if (!s.wacht) { open(null); toon(s); uitslag.className = 'uitslag goed'; uitslag.textContent = 'Gelukt. Vink aan wat je wilt zien.'; return }
    }
  } catch (x) { if (deze === beurt) { open(null); uitslag.className = 'uitslag fout'; uitslag.textContent = x.message } }
}
document.querySelector('[data-soort=agenda] input').addEventListener('paste', e => setTimeout(() => e.target.form.requestSubmit()))
$('klaar').onclick = async () => { if (!sessie) return location.replace('/'); await stuur('klaar').catch(() => {}); dicht('Klaar. Je kunt deze pagina sluiten.') }

try {
  if (code) {
    const l = await stuur('begin', { code })
    sessie = l.sleutel; sessionStorage.setItem('sessie', sessie)
    toon(l)
  } else toon(await stuur('lijst')) // een beheeradres mag zonder code
  if (mis) { const u = document.querySelector('#agenda > .uitslag'); u.classList.add('fout'); u.textContent = mis }
} catch (e) { $('uitleg').textContent = sessie || code ? e.message : 'Scan de QR-code op het scherm om te beginnen.' }
