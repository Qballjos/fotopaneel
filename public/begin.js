import { zetVanScherm } from '/regels.js'
import { TALEN, nu, t } from '/taal.js'

// Het stappenplan van een nieuwe installatie. Een volgend scherm typt hier alleen de pincode.
const $ = id => document.getElementById(id)
const STAPPEN = { taal: t('Taal'), pin: t('Pincode'), homey: 'Homey', fotos: t('Foto\'s'), klaar: t('Klaar') }
let stap = '', pin = '', eerste = null, bezig = false, melding = '', code = null, gekozen = ''

async function vraag(pad, inhoud) {
  const r = await fetch(pad, { signal: AbortSignal.timeout(15_000), ...(inhoud && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(inhoud) }) })
  if (!r.ok) throw new Error(t(await r.text()))
  return r.json()
}
function knop(tekst, doe, soort = 'stil') {
  const b = document.createElement('button')
  b.type = 'button'; b.className = soort; b.append(tekst); b.onclick = doe
  return b
}

function toon() {
  const verbonden = code === 'verbonden', opTelefoon = t('Ga verder op je telefoon. Dit scherm gaat vanzelf door als het gelukt is.')
  const scan = t('Scan de code met de camera van je telefoon. Die moet op je eigen wifi zitten.'), opnieuw = () => knop(t('Nieuwe code'), maakCode, '')
  const [titel, uitleg, extra, ...keuzes] = {
    fout: [t('HomeyView kan nog niet beginnen'), ''],
    adres: [t('Open dit met het IP-adres'), t('Nu staat er {naam} in de adresbalk, en dat werkt alleen op deze computer. Typ het IP-adres van deze computer, bijvoorbeeld {adres}.', { naam: location.hostname, adres: `http://192.168.1.10:${location.port || 80}` }), '', knop(t('Toch hier verder'), () => ga('taal'))],
    taal: [t('Welkom bij HomeyView'), t('In een paar stappen staan je huis en je foto\'s op dit scherm.'), t('Welke taal spreek je?'), ...Object.entries(TALEN).map(([id, naam]) => knop(naam, () => kiesTaal(id), id === nu.taal ? '' : 'stil'))],
    pin: [eerste ? t('Typ de pincode nog een keer') : t('Kies een pincode'), t('Die heb je later nodig voor de instellingen en om een nieuw scherm toe te laten. Kies 4 tot 8 cijfers.')],
    nieuw: [t('Dit scherm is nieuw'), t('Typ de pincode van HomeyView. Daarna hoeft dat op dit scherm niet meer.')],
    homey: [verbonden ? t('Telefoon verbonden') : t('Koppel je Homey'), verbonden ? opTelefoon : code ? scan : t('De code is verlopen.'), '', ...(code ? [] : [opnieuw()]), knop(t('Later'), () => ga('fotos'))],
    fotos: [t('Welke foto\'s wil je zien?'), verbonden ? t('Kies op je telefoon je eigen foto\'s, of koppel Immich.') : code ? scan : t('Kies op je telefoon je eigen foto\'s, of koppel Immich. Daarvoor is een nieuwe code nodig.'), code === 'wacht' ? t('Kies op je telefoon je eigen foto\'s, of koppel Immich.') : '', ...(code ? [] : [opnieuw()]), knop(t('Nu niet, alleen een klok'), () => ga('klaar'))],
    klaar: [t('Klaar'), t('Tik op het scherm om je huis te bedienen. Je agenda, het thema en de rest vind je bij Instellingen.'), '', knop(t('Naar mijn scherm'), () => { sessionStorage.setItem('koppelen', 'gezien'); location.replace('/') }, '')],
  }[stap]
  $('titel').textContent = titel; $('uitleg').textContent = melding || uitleg; $('uitleg').classList.toggle('mis', Boolean(melding)); $('extra').textContent = extra ?? ''
  $('keuzes').replaceChildren(...keuzes)
  const namen = Object.keys(STAPPEN), n = namen.indexOf(stap)
  document.body.classList.toggle('los', n < 0)
  $('stappen').replaceChildren(...(n < 0 ? [] : namen.map((s, i) => {
    const li = document.createElement('li'), nr = document.createElement('i'), naam = document.createElement('span')
    nr.append(i < n ? '✓' : i + 1); naam.append(STAPPEN[s]); li.append(nr, naam); li.classList.toggle('af', i < n)
    if (i === n) li.setAttribute('aria-current', 'step')
    return li
  })))
  const typt = stap === 'pin' || stap === 'nieuw', metCode = ['homey', 'fotos'].includes(stap) && code === 'wacht'
  $('stippen').hidden = $('cijfers').hidden = !typt
  $('qr').hidden = $('link').hidden = !metCode
  $('stippen').textContent = '●'.repeat(pin.length) + '○'.repeat(Math.max(0, 4 - pin.length))
  $('stippen').setAttribute('aria-label', pin ? t('{n} cijfers ingevuld', { n: pin.length }) : t('Nog niets ingevuld'))
  $('cijfers').querySelector('[value=ok]').disabled = pin.length < 4 || bezig
}
function ga(naar) { stap = naar; melding = ''; toon() }

function kiesTaal(id) {
  zetVanScherm({ taal: id })
  if (id === nu.taal) return ga('pin')
  sessionStorage.setItem('begin', 'pin'); location.reload() // de woorden worden bij het laden gekozen
}

async function maakCode() {
  try {
    const s = await vraag('/api/koppelen', { pin: gekozen })
    $('qr').innerHTML = s.qr; $('link').textContent = s.link; code = s.code; melding = ''
  } catch (e) { melding = e.message }
  toon()
}

async function klaar() {
  if (stap === 'pin' && eerste === null) { eerste = pin; pin = ''; melding = ''; return toon() }
  if (stap === 'pin' && eerste !== pin) { eerste = null; pin = ''; melding = t('De twee pincodes zijn niet gelijk. Kies opnieuw.'); return toon() }
  bezig = true; toon()
  try {
    await vraag('/api/begin', { pin, tijdzone: Intl.DateTimeFormat().resolvedOptions().timeZone })
    if (stap === 'nieuw') return location.replace('/')
    gekozen = pin; ga('homey'); await maakCode()
  } catch (e) { melding = e.message }
  pin = ''; eerste = null; bezig = false; toon()
}
function toets(c) {
  if ($('cijfers').hidden || bezig) return
  if (c === 'wis') pin = pin.slice(0, -1)
  else if (c === 'ok') { if (pin.length >= 4) return void klaar() } else if (pin.length < 8) pin += c
  toon()
}
$('cijfers').append(...[1, 2, 3, 4, 5, 6, 7, 8, 9, 'wis', 0, 'ok'].map(c => { const b = knop(c === 'wis' ? t('Wis') : c === 'ok' ? 'OK' : c, () => toets(c)); b.value = c; return b }))
addEventListener('keydown', e => {
  const c = /^\d$/.test(e.key) ? e.key : { Backspace: 'wis', Enter: 'ok' }[e.key]
  if (!c || (e.key === 'Enter' && e.target.matches('button'))) return
  e.preventDefault(); toets(c)
})

/** Kijkt of de telefoon al iets koppelde, en gaat dan naar de volgende stap. */
async function kijk() {
  if (!['homey', 'fotos'].includes(stap) || bezig) return
  const s = await vraag('/api/koppelen').catch(() => null)
  if (!s || !['homey', 'fotos'].includes(stap)) return
  if (stap === 'homey' && s.homey) return ga('fotos')
  if (stap === 'fotos' && (s.fotos || s.immich)) return ga('klaar')
  if (s.code !== code) { code = s.code; toon() }
}

try {
  const s = await vraag('/api/begin'), lokaal = /^(localhost|127\.)/.test(location.hostname)
  const verder = sessionStorage.getItem('begin'); sessionStorage.removeItem('begin')
  if (s.binnen && s.pin) location.replace('/')
  else if (s.pin) ga('nieuw')
  else if (!s.mag) { ga('fout'); melding = t('Er is al iets gekoppeld, maar er is nog geen pincode. Stel er een in met de opdracht uit de handleiding, bij Pincode vergeten.'); toon() }
  else ga(verder ?? (lokaal ? 'adres' : 'taal'))
} catch (e) { stap = 'fout'; melding = t('Laden mislukt: {fout}', { fout: e.message }); toon() }
setInterval(kijk, 2000)
