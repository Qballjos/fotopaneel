import { fotoDatum, fotosAdres, fotosBijKlok, inRust, isNacht, kiesFoto, kiesPaar, kleurPagina, straksTekst, vanScherm, weergave, werktZichBij, wisselLicht } from './regels.js'
import { niemandHier, rustig, startMenu, tikMenu } from './menu.js'
import { cijferklok, wijzerplaat, wijzerstand } from './klok.js'
import { GETEKEND, tekenKlok } from './klokken.js'
import { dim } from './dimmer.js'
import { klokTekst, notatie, t, warmte } from './taal.js'

const VERVERS = 10 * 60_000, STATUS = 60_000, OPNIEUW = 5000, WEER_GELDIG = 2 * 60 * 60_000, OVERGANG = 1200
const $ = id => document.getElementById(id)
const wacht = ms => new Promise(klaar => setTimeout(klaar, Math.max(0, ms)))

let tijdzone, klok, datum, kort, dag
/** De tijdzone van de server geldt: een lijstje staat na uitpakken vaak op een andere. */
function zetTijdzone(zone) {
  if (klok && zone === tijdzone) return
  tijdzone = zone
  klok = new Intl.DateTimeFormat('nl', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  dag = new Intl.DateTimeFormat('sv', { timeZone: zone }) // 2026-12-29
  datum = new Intl.DateTimeFormat(notatie(), { timeZone: zone, weekday: 'long', day: 'numeric', month: 'long' })
  kort = new Intl.DateTimeFormat(notatie(), { timeZone: zone, weekday: 'short', day: 'numeric', month: 'long' }) // voor het smalle menu van Appie
}
zetTijdzone()

let fotos = [], status = { klok: 'foto', fotoSeconden: 30, nachtVan: '23:00', nachtTot: '07:00', weer: null }, statusTijd = 0

const nacht = () => isNacht(klok.format(new Date()), status.nachtVan, status.nachtTot)

function zet(id, tekst) {
  if ($(id).textContent !== tekst) $(id).textContent = tekst
}

const staand = matchMedia('(orientation: portrait)')
document.body.classList.toggle('lamp', Boolean(globalThis.android))
let geprobeerd = false, plaat = null, licht = false, getekend = '', vorige
/** Wat er in rust te zien is: de nachtklok, wijzers, je foto's of, zolang die er niet zijn, een kleurverloop. */
function stijl(tijd, nu, weer) {
  const donker = nacht(), eigen = !donker && Object.hasOwn(GETEKEND, status.klok) && status.klok, wijzers = !donker && status.klok === 'wijzers', metFoto = document.body.classList.contains('met-foto')
  const zetKlasse = (naam, aan) => document.body.classList.toggle(naam, aan)
  zetKlasse('nacht', donker); zetKlasse('wijzers', wijzers); zetKlasse('hoek', status.klok === 'hoek')
  zetKlasse('getekend', Boolean(eigen))
  zetKlasse('kleur', geprobeerd && !donker && !wijzers && !eigen && !metFoto)
  if (wijzers) {
    if (plaat !== staand.matches) { plaat = staand.matches; $('wijzers').querySelector('svg')?.remove(); $('wijzers').insertAdjacentHTML('afterbegin', wijzerplaat(plaat)) }
    const standen = wijzerstand(...tijd.split(':').map(Number), nu.getSeconds())
    document.querySelectorAll('#wijzers i').forEach((w, i) => { w.style.transform = `rotate(${standen[i]}deg)` })
    return
  }
  if (eigen) {
    const vorm = JSON.stringify([eigen, tijd, staand.matches, weer?.beeld, weer?.tekst, status.zon])
    if (getekend === vorm) return
    // Alleen van minuut op minuut klapt er een kaartje om, niet bij de eerste keer.
    $('glas').innerHTML = tekenKlok(eigen, { tijd, staand: staand.matches, zon: status.zon, nu: +nu, beeld: weer?.beeld, weertekst: weer?.tekst, vorige: getekend.startsWith(`["${eigen}"`) ? vorige : tijd })
    getekend = vorm; vorige = tijd
    return
  }
  const soort = donker ? 'nacht' : metFoto && licht ? 'donker' : 'glas'
  const vorm = tijd + soort + staand.matches
  if (getekend !== vorm) { getekend = vorm; $('glas').innerHTML = cijferklok(tijd, soort, staand.matches) }
}

function tik() {
  const nu = new Date()
  kleurPagina(status.thema, status.zon, +nu); dim(status.zon, undefined, !nacht() && niemandHier()) // de nachtklok is al donker, en moet te lezen blijven
  const tijd = klok.format(nu)
  zet('klok', klokTekst(tijd, true))
  const lang = datum.format(nu)
  zet('datum', lang); $('datum').dataset.kort = lang.length > 18 ? kort.format(nu) : lang
  const weer = nu - statusTijd < WEER_GELDIG ? status.weer : null
  stijl(tijd, nu, weer)
  // Een afspraak van uren geleden (de server is weg) hoort er niet meer te staan.
  const straks = inRust('straks') && status.straks?.begin > nu - 5 * 60_000 ? status.straks : null
  $('straks').hidden = !straks
  if (straks) {
    const [streep, titel, wanneer] = $('straks').children, zin = straksTekst(straks.begin, +nu, klok, datum)
    streep.style.background = straks.kleur
    if (titel.textContent !== straks.titel) titel.textContent = straks.titel
    if (wanneer.textContent !== zin) wanneer.textContent = zin
  }
  if (statusTijd) tikMenu(dag.format(nu), tijd, weer, status.zon) // eerder kan de tijdzone nog verkeerd zijn
  $('weer').hidden = !weer
  if (!weer) return
  zet('graden', `${Math.round(warmte(weer.graden))}°`)
  zet('weertekst', weer.tekst)
  const beeld = `./weer/${weer.beeld}.svg`
  if ($('weerbeeld').getAttribute('src') !== beeld) $('weerbeeld').src = beeld
}

async function haal(pad) {
  const r = await fetch(pad, { signal: AbortSignal.timeout(25_000) })
  // Na een nieuwe pincode kent de server dit scherm niet meer: dan terug naar het begin. Met een IP-lijst bestaat /api/begin niet.
  if (r.status === 403 && (await fetch('/api/begin').then(b => b.ok && b.json(), () => null))?.binnen === false) location.replace('/')
  if (!r.ok) throw new Error(`${pad} gaf ${r.status}`)
  return r.json()
}

/** Mislukt het, dan geldt wat er al was en volgt er een nieuwe poging. */
async function ververs(pad, neem, pauze) {
  for (;;) {
    const goed = await haal(pad).then(x => { neem(x); return true }, () => false)
    await wacht(goed ? pauze : OPNIEUW)
  }
}

async function laadPlaatje(src) {
  const img = new Image()
  img.src = src
  await Promise.race([img.decode(), wacht(20_000).then(() => { throw new Error('duurt te lang') })])
  return img
}

/** Eén keer vervagen op klein formaat: een CSS-filter over het hele scherm is te zwaar voor het lijstje. */
function vervaag(img, licht = .6) {
  const c = document.createElement('canvas'), g = c.getContext('2d')
  c.width = 160; c.height = 100
  const schaal = Math.max(c.width / img.naturalWidth, c.height / img.naturalHeight) * 1.2
  const b = img.naturalWidth * schaal, h = img.naturalHeight * schaal
  g.filter = `blur(5px) brightness(${licht}) saturate(1.3)`
  g.drawImage(img, (c.width - b) / 2, (c.height - h) / 2, b, h)
  g.getImageData(0, 0, 1, 1) // nu tekenen; anders stelt de browser het uit tot het beeld nodig is
  return c
}

async function maakBeeld(foto, tweede) {
  if (tweede) {
    const paar = document.createElement('div'), beelden = await Promise.all([tweede, foto].map(f => laadPlaatje(`/foto/${f.id}`)))
    for (const i of beelden) i.alt = t('Foto')
    paar.className = 'paar'; paar.append(...beelden)
    return [paar]
  }
  const pas = weergave(foto.breedte, foto.hoogte, staand.matches) === 'pas'
  const [groot, klein] = await Promise.all([laadPlaatje(`/foto/${foto.id}`), pas && laadPlaatje(`/foto/${foto.id}/klein`)])
  groot.className = pas ? 'pas' : ''
  groot.alt = t('Foto')
  return pas ? [vervaag(klein), groot] : [groot]
}

/** Is het deel achter de cijfers zo licht dat wit glas erop wegvalt? */
function isLicht(img) {
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })
  c.width = 16; c.height = 8
  g.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight * .8, 0, 0, 16, 8)
  const p = g.getImageData(0, 0, 16, 8).data
  let som = 0
  for (let i = 0; i < p.length; i += 4) som += p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11
  return som / 128 > 150
}

/** Zet wie er op de foto staat vóór de cijfers. De server rekent dit één keer uit; de foto wacht er niet op. */
async function zetLos(img, foto, nogZichtbaar) {
  if (staand.matches) return // shortcut: de server weet alleen waar de cijfers liggend staan; pas aan als dit staand ook moet
  try {
    const r = await fetch(`/foto/${foto.id}/los`, { signal: AbortSignal.timeout(90_000) })
    if (r.status !== 200) return
    const masker = await createImageBitmap(await r.blob())
    if (!nogZichtbaar()) return
    const c = document.createElement('canvas'), g = c.getContext('2d')
    c.width = img.naturalWidth; c.height = img.naturalHeight; c.className = img.className
    g.drawImage(img, 0, 0)
    g.globalCompositeOperation = 'destination-in'
    g.drawImage(masker, 0, 0, c.width, c.height)
    masker.close()
    $('los').replaceChildren(c)
    c.getBoundingClientRect() // anders springt hij in beeld in plaats van op te komen
    $('los').classList.add('zichtbaar')
  } catch { /* dan staan de cijfers gewoon over de foto */ }
}

let zachteFoto = null // de zichtbare foto, vervaagd voor achter het menu
let door = false // iemand veegde: de volgende foto hoeft niet op zijn beurt te wachten
/** Hoogstens twee foto's tegelijk: de zichtbare en de volgende. */
async function voorstelling() {
  let [voor, achter] = document.querySelectorAll('.laag')
  const gezien = new Set()
  let zichtbaar = null, sinds = 0
  const uit = () => nacht() || !['foto', 'hoek'].includes(status.klok)
  const losWeg = () => { $('los').classList.remove('zichtbaar'); $('los').replaceChildren() }
  const leeg = () => {
    for (const l of [voor, achter]) { l.classList.remove('zichtbaar', 'klaar'); l.replaceChildren() }
    document.body.classList.remove('met-foto')
    losWeg()
    zet('fotodatum', ''); zet('plaats', '')
    zichtbaar = zachteFoto = null
    tik()
  }
  for (;;) {
    const past = fotosBijKlok(fotos, status.klok, staand.matches)
    if ((uit() || !past.length) && zichtbaar) leeg()
    const foto = uit() ? null : kiesFoto(past, gezien)
    if (!foto || foto.id === zichtbaar) { await wacht(1000); continue }
    // Twee staande foto's vullen samen een liggend scherm. Datum en plaats rechtsonder horen bij de rechter.
    const tweede = staand.matches ? null : kiesPaar(past, foto, gezien)
    try {
      achter.replaceChildren(...await maakBeeld(foto, tweede).catch(e => { if (!tweede) throw e; return maakBeeld(foto) }))
    } catch {
      await wacht(5000) // de vorige blijft intussen staan
      continue
    }
    // Vooraf uitrekenen en klaarzetten: tijdens de overgang laat elk extra werk het beeld op een lijstje schokken.
    const wordtLicht = [...achter.querySelectorAll('img')].some(isLicht), wordtZacht = vervaag(achter.querySelector('img'), 1)
    achter.classList.add('klaar')
    while (zichtbaar && !uit() && !door && Date.now() - sinds < status.fotoSeconden * 1000) await wacht(100)
    if (uit()) { leeg(); continue }
    losWeg()
    voor.style.zIndex = 0; achter.style.zIndex = 1 // de nieuwe komt over de oude heen, anders wordt het halverwege donker
    achter.classList.add('zichtbaar')
    document.body.classList.add('met-foto')
    zet('fotodatum', fotoDatum(foto.datum)); zet('plaats', foto.plaats)
    zichtbaar = foto.id; zachteFoto = wordtZacht; sinds = Date.now(); door = false
    const img = achter.querySelector('img')
    licht = wordtLicht; tik()
    const los = !achter.querySelector('.paar') && status.klok === 'foto'
    ;[voor, achter] = [achter, voor]
    await wacht(OVERGANG + 100)
    achter.classList.remove('zichtbaar', 'klaar')
    achter.replaceChildren()
    // shortcut: bij twee foto's en bij de kleine klok staat niemand vóór de cijfers; de server rekent met één liggend beeld.
    if (los) zetLos(img, foto, () => zichtbaar === foto.id && Date.now() - sinds < status.fotoSeconden * 1000)
  }
}

/** Een nieuw paneel zonder koppelingen opent één keer zelf de koppelpagina. */
function eersteKeer(s) {
  if (!s.leeg || sessionStorage.getItem('koppelen')) return
  sessionStorage.setItem('koppelen', 'gezien')
  location.href = '/koppelen'
}

tik()
setInterval(tik, 1000)
const neemFotos = l => { fotos = l; if (!l.length) geprobeerd = true }
ververs(fotosAdres(), neemFotos, VERVERS)
let versie = null, appBekeken = false
/** Na een update draait dit scherm nog de oude pagina, en misschien de oude kiosk-app. Bijwerken kan alleen als niemand het gebruikt. */
function bijgewerkt(s) {
  versie ??= s.versie
  if (!werktZichBij() || !rustig()) return
  if (s.versie !== versie) return top.location.reload()
  // Een nieuwe app verandert ook de versie, dus één keer kijken na elk herladen is genoeg.
  if (!appBekeken) { appBekeken = true; globalThis.android?.werkBij?.() }
}
ververs('/api/status', s => { bijgewerkt(s); if (statusTijd && s.fotos !== status.fotos) haal(fotosAdres()).then(neemFotos, () => {}); status = { ...s, ...vanScherm() }; Object.assign(document.documentElement.dataset, { stijl: s.stijl, achtergrond: s.achtergrond }); statusTijd = Date.now(); zetTijdzone(s.tijdzone); document.body.classList.toggle('met-agenda', Boolean(s.agenda)); tik(); eersteKeer(s) }, STATUS)
setTimeout(() => { geprobeerd = true }, 5000)
voorstelling()
startMenu(() => zachteFoto, () => { door = true }, () => { wisselLicht(status.thema); status = { ...status, ...vanScherm() }; kleurPagina(status.thema, status.zon, Date.now()) })
