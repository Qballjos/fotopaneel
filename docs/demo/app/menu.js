import { alsDeel, anderStil, apparaatZin, berichten, cameraZiet, dimKeuze, houVol, inRust, isBleek, isStil, isVerlaten, kleurVan, laatAfgaan, lampDeel, langOpen, leesWekkers, maandrooster, metAchtergrond, metBeweging, metDeurbel, metMensen, naastElkaarLive, opWiel, pasMensen, prijsdelen, restTijd, samenZien, schermkleur, schuifDag, schuifMaand, schuifTijd, sensordelen, snoozeGaat, speeltijd, stijl, stilKeuze, vanDeel, vanScherm, vanWiel, vertrekdelen, wanneer, werktZichBij, zetCamera, zetStilKeuze } from './regels.js'
import { geluid, klinkt as magKlinken, luid, metLuidspreker, speel, stilte } from './piep.js'
import { draai, opRand, schuif, schuiftZelf } from './schuif.js'
import { klokTekst, notatie, nu as regio, t, warmte } from './taal.js'
import { agendablad, allesDicht, bladerAgenda, APPIE, dimkolom, glazen, knoppentegel, lampenblok, spelerblok, tegel as blokje, thuisAppie, warmteblok } from './appie.js'

const TERUG = 30_000, ONGEVOELIG = 400, KIJKTIJD = 5 * 60_000, GEEN_BEELD = 25_000, STIL = 60_000, BELTIJD = 30_000, PLAATJE = 10_000, ACHTERSTAND = 1
const $ = id => document.getElementById(id)
const mooi = new Intl.NumberFormat(notatie(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const graden = g => regio.fahrenheit ? buiten(g) : `${mooi.format(g)}°`
const kortUur = tijd => klokTekst(tijd).replace(/:\d\d (?=[AP]M)/, ' ') // "6 PM" past wel naast elkaar
const heelUur = u => kortUur(`${String(u).padStart(2, '0')}:00`)

/** Namen komen uit Homey en gaan altijd als tekst op het scherm, nooit als HTML. */
function el(tag, eigen = {}, ...kinderen) {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(eigen)) {
    if (v === undefined) continue
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v)
    else if (k === 'kleur') e.style.setProperty('--k', v)
    else e.setAttribute(k, v)
  }
  if (tag === 'button') e.type = 'button'
  e.append(...kinderen)
  return e
}
/** Het thema Amethist heeft dunne lijniconen; wat daar niet bij zit, is al een lijn. */
const LIJN = ['bel', 'belstil', 'blad', 'camera', 'flow', 'helder', 'huis', 'instellen', 'klimaat', 'lamp', 'mood', 'pauze', 'schakelaar', 'speaker', 'speel', 'stroom', 'timer', 'vlam', 'vlok', 'volgend', 'volume', 'vorig', 'zonwering']
/** Porselein en Appie hebben volle iconen. */
const VOL = ['agenda', 'bel', 'blad', 'huis', 'instellen', 'kast', 'klimaat', 'lamp', 'maan', 'mood', 'pauze', 'plek', 'speaker', 'stroom', 'timer', 'vlam', 'vlok', 'volgend', 'volume', 'vorig', 'zon', 'zonwering']
const amethist = () => stijl() === 'amethist', porselein = () => stijl() === 'porselein', appie = () => stijl() === 'appie'
const adres = naam => `./iconen/${amethist() && LIJN.includes(naam) ? 'lijn/' : (porselein() || appie()) && VOL.includes(naam) ? 'vol/' : ''}${naam}.svg`
const icoon = naam => el('img', { src: adres(naam), alt: '' })
/** Het icoon dat dit apparaat in Homey heeft, in het wit; lukt dat niet, dan het gewone icoon. */
const eigenIcoon = (d, naam) => d.icoon ? el('img', { class: 'eigen', src: d.icoon, alt: '', onerror: e => { if (e.target.classList.contains('eigen')) { e.target.className = ''; e.target.src = adres(naam) } } }) : icoon(naam)
const knop = (naam, label, onclick, soort = 'rond') => el('button', { class: soort, 'aria-label': label, onclick }, icoon(naam))
const tekst = (e, t) => { if (e.textContent !== t) e.textContent = t }

const TABS = {
  thuis: [t('Thuis'), 'huis', 'linear-gradient(#5b5d70,#3b3d4a)'],
  lamp: [t('Lampen'), 'lamp', 'linear-gradient(#ffb020,#f07f00)'],
  zonwering: [t('Zonwering'), 'zonwering', 'linear-gradient(#2f94e0,#1b5fa8)'],
  klimaat: [t('Klimaat'), 'klimaat', 'linear-gradient(#ff8a3c,#f4511e)'],
  speaker: [t('Muziek'), 'speaker', 'linear-gradient(#8a4be0,#5e2bb8)'],
  knoppen: [t('Knoppen'), 'schakelaar', 'linear-gradient(#36b37e,#1f7a55)'],
  veilig: [t('Beveiliging'), 'camera', 'linear-gradient(#247bd2,#25ace8)'],
  stroom: [t('Energie'), 'stroom', 'linear-gradient(#f2b830,#d98a00)'],
}
/** Welk scherm een soort apparaat bedient, als dat niet zijn eigen naam heeft. */
const BIJ = { camera: 'veilig', contact: 'veilig', beweging: 'veilig', mood: 'knoppen', flow: 'knoppen', schakelaar: 'knoppen' }
const SOORTKLEUR = { deur: 'linear-gradient(#ffb12e,#f08400)', flow: 'linear-gradient(#4a6cf0,#2c45b8)', schakelaar: 'linear-gradient(#36b37e,#1f7a55)', beweging: 'linear-gradient(#25ace8,#247bd2)' }
const ALARM = { alarm_smoke: t('Rook'), alarm_co: t('Koolmonoxide'), alarm_heat: t('Hitte'), alarm_water: t('Waterlek') }
const GLOED = ['rgb(255 157 28 / .64)', 'rgb(150 24 190 / .72)', 'rgb(64 138 220 / .74)', 'rgb(214 20 100 / .62)', 'rgb(40 150 105 / .68)', 'rgb(220 98 36 / .62)']
const MOODKLEUR = ['#ff9d1c,#ffd98a', '#2a0645,#c501e8', '#2f8df0,#a9dcff', '#b801d4,#ff0046 60%,#ff7f00', '#1f7a55,#8fe0b0', '#7a2d10,#ff8a3c']

let beeld = null, tab = 'thuis', kaarten = [], opbouw = '', achtergrond = () => null
let plek = null, open = false, wekker = null

// ---------- opdrachten ----------

/** Wat hier net is ingesteld, tot Homey het bevestigt. Zo verspringt een schuif niet tijdens het slepen. */
const eigen = new Map()
const sleutel = (d, stand) => `${d.id} ${stand}`
const stand = (d, s) => eigen.has(sleutel(d, s)) ? eigen.get(sleutel(d, s)) : d.waarden[s]
const standen = d => Object.fromEntries(Object.keys(d.waarden).map(s => [s, stand(d, s)]))

async function post(pad, inhoud) {
  const r = await fetch(pad, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plek, ...inhoud }), signal: AbortSignal.timeout(20_000) })
  if (!r.ok) throw new Error(await r.text())
  return r.json()
}

/** Per apparaat één opdracht tegelijk; daarna gaat alleen de laatste wens. Aan, uit en dimmen delen een rij: anders zet een late dimstand de lamp weer aan. */
const rijen = new Map()
const LICHT = ['onoff', 'dim']
const rij = s => LICHT.includes(s) ? LICHT : [s]

function zet(d, s, waarde, wacht = 0) {
  const k = `${d.id} ${rij(s)}`, e = rijen.get(k) ?? {}
  rijen.set(k, e)
  eigen.set(sleutel(d, s), waarde)
  Object.assign(e, { s, waarde, plek, nieuw: true })
  clearTimeout(e.weg)
  werkBij()
  if (!e.bezig) { clearTimeout(e.straks); e.straks = setTimeout(() => stuur(d, e), wacht) }
}
async function stuur(d, e) {
  const laatLos = () => { for (const s of rij(e.s)) eigen.delete(sleutel(d, s)); werkBij() }
  e.nieuw = false; e.bezig = true
  try {
    await post('/api/opdracht', { plek: e.plek, id: d.id, stand: e.s, waarde: e.waarde })
    if (e.nieuw) e.straks = setTimeout(() => stuur(d, e), 120)
    else { e.bezig = false; e.weg = setTimeout(laatLos, 1500) }
  } catch {
    e.bezig = false
    meld(t('{naam} reageert niet', { naam: d.naam }))
    laatLos()
  }
}
const start = (d, klaar) => post('/api/opdracht', { id: d.id }).then(() => meld(klaar), () => meld(t('{naam} lukte niet', { naam: d.naam })))

let meldtijd
function meld(t) {
  $('melding').textContent = t
  $('melding').classList.add('toon')
  clearTimeout(meldtijd)
  meldtijd = setTimeout(() => $('melding').classList.remove('toon'), 4000)
}

// ---------- kaarten: elk geeft { el, bij(d) } ----------

const ding = id => beeld.dingen.find(d => d.id === id)
const vanSoort = s => beeld.dingen.filter(d => d.soort === s).sort((a, b) => a.waar.localeCompare(b.waar) || a.naam.localeCompare(b.naam))
let kamer = null
/**
 * Een rij kamerknoppen met daaronder de gekozen kamer. In een kamer zelf vervalt de rij.
 * `klein`: tekst onder een kamernaam. `acties`: knoppen die de hele kamer bedienen. `alles`: ook een knop voor alle kamers samen.
 * `voor`: de acties gelden alleen voor deze soort, en niet voor alle kamers tegelijk: dan gaat ook de vriezer uit.
 */
function perKamer(soorten, inhoud, { klein, acties = [], alles, voor } = {}) {
  const dingen = soorten.flatMap(vanSoort), rest = dingen.filter(d => !beeld.plaatsen.some(p => p.id === d.zone)), kleur = TABS[tab][2]
  const groepen = [...beeld.plaatsen.map(p => [p.id, p.naam, dingen.filter(d => d.zone === p.id)]), ['', t('Overig'), rest]].filter(g => g[2].length)
  const met = groepen.length > 1 // één kamer valt er niet te kiezen
  const alle = ['alles', t('Alles'), dingen], rij = alles ? [alle, ...groepen] : groepen
  const [gekozen, naam, hier] = met ? rij.find(g => g[0] === kamer) ?? rij[0] : alle
  const vers = l => l.map(d => ding(d.id)).filter(d => d?.beschikbaar)
  // Een zonnescherm draai je niet blind uit: dat gaat alleen met zijn eigen knoppen.
  const samen = voor && met && gekozen === 'alles' ? [] : hier.filter(d => !d.scherm && (!voor || d.soort === voor))
  // Geen titel: het rondje onderaan zegt al waar je bent. De knoppen voor de hele kamer staan naast de kamers.
  const balk = (...links) => links.length || (acties.length && samen.length) ? [el('div', { class: 'balk' }, ...links, ...(acties.length && samen.length ? [el('div', { class: 'acties' }, ...acties.map(([label, doe]) =>
    el('button', { class: 'glasknop', 'aria-label': `${naam}: ${label}`, onclick: () => vers(samen).forEach(doe) }, label)))] : []))] : []
  if (!met) return [...balk(), inhoud(hier)]
  const knoppen = rij.map(([id, n, l]) => {
    const onder = klein && el('small')
    if (onder) kaarten.push({ id: `kamer-${id}`, bij() { tekst(onder, klein(vers(l))) } })
    return el('button', { 'aria-pressed': id === gekozen, kleur, onclick: () => { kamer = id; werkBij() } }, el('span', {}, n), ...(onder ? [onder] : []))
  })
  return [...balk(el('div', { class: `kamers${gekozen === 'alles' ? '' : ' een'}` }, ...knoppen)), inhoud(hier)]
}
const aantalAan = aan => l => { const n = l.filter(aan).length; return n ? t('{n} aan', { n }) : t('Uit') }
const schakel = aan => d => { if (d.opties.onoff && Boolean(stand(d, 'onoff')) !== aan) zet(d, 'onoff', aan) }
const AANUIT = [[t('Aan##knop'), schakel(true)], [t('Uit##knop'), schakel(false)]]
const scherm = open => d => {
  const { windowcoverings_set: deel, windowcoverings_closed: dicht, windowcoverings_state: knoppen } = d.opties, kant = open ? 'up' : 'down'
  if (deel) zet(d, 'windowcoverings_set', open ? deel.max : deel.min)
  else if (dicht) zet(d, 'windowcoverings_closed', !open)
  else if (knoppen?.keuzes.some(k => k.id === kant)) zet(d, 'windowcoverings_state', kant)
}
const deelVan = d => lampDeel(d.opties, standen(d))

function zetLamp(d, deel) {
  if (deel < .01) { if (d.opties.onoff) zet(d, 'onoff', false); return }
  zet(d, 'dim', vanDeel(d.opties.dim, deel)) // de server zet hem aan als hij uit was
  if (!stand(d, 'onoff')) { eigen.set(sleutel(d, 'onoff'), true); werkBij() }
}

// ---------- bouwstenen van het thema Amethist ----------

/** Een slanke schuif van links naar rechts. Alles verschuift of rekt alleen: dan hoeft het lijstje niets opnieuw te tekenen. */
function baan(naam, pictogram, { van, tijdens, klaar }) {
  const gloor = el('u'), vul = el('i'), bol = el('b'), cijfer = el('em')
  const vlak = el('div', { class: 'baan', role: 'slider', tabindex: 0, 'aria-label': naam, 'aria-valuemin': 0, 'aria-valuemax': 100 }, gloor, el('s', {}, vul), bol)
  schuif(vlak, { van, tijdens, klaar, liggend: true, tik: e => {
    if (!e) return // de Entertoets wijst niets aan
    const r = vlak.getBoundingClientRect(), w = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
    tijdens(w); klaar?.(w)
  } })
  return {
    el: el('div', { class: 'regel' }, icoon(pictogram), vlak, cijfer),
    bij(w, zin = procent(w)) {
      gloor.style.transform = `scaleX(${w})`; vul.style.transform = `translateX(${(w - 1) * 100}%)`; bol.style.transform = `translateX(${w * 100}%)`
      tekst(cijfer, zin); vlak.setAttribute('aria-valuenow', Math.round(w * 100)); vlak.setAttribute('aria-valuetext', zin)
    },
  }
}
/** Het rondje achter een icoon. In Amethist is het icoon een sjabloon dat elke kleur kan krijgen; `load` volgt ook een vervangen of teruggevallen icoon. */
function kuil(img, eigen = { class: 'kuil' }) {
  const i = el('i', eigen, img)
  img.addEventListener('load', () => i.style.setProperty('--teken', `url("${img.src}")`))
  return i
}
const wip = (naam, onclick) => el('button', { class: 'wip', role: 'switch', 'aria-label': naam, onclick })

/** Een apparaat als kaart. Omhoog en omlaag vegen over de kaart doet hetzelfde als het balkje. */
function tegel(d0, { soort = '', pictogram, deel, zeg, bij, tik, sleepbaar, ring, knoppen }) {
  const nu = () => ding(d0.id) ?? d0, schermpje = soort === 'scherm', zin = el('p', { class: 'zeg' })
  const balk = sleepbaar && baan(d0.naam, schermpje ? 'zonwering' : 'helder', { van: () => deel(nu()), tijdens: w => bij(nu(), w) })
  const aanuit = !knoppen && wip(d0.naam, () => tik?.(nu())), veeg = el('div', { class: 'veegvlak' })
  if (sleepbaar) { schuif(veeg, { van: () => deel(nu()), tijdens: w => bij(nu(), w), tik: () => tik?.(nu()) }); veeg.removeAttribute('tabindex') }
  else if (tik) veeg.addEventListener('click', () => tik(nu()))
  const kaart = el('section', { class: 'kaart tegeltje' }, veeg,
    el('div', { class: 'boven' }, kuil(eigenIcoon(d0, pictogram)), ...(ring ? [ring] : []), ...(knoppen ?? [aanuit])),
    el('h2', {}, d0.naam), el('p', { class: 'stil' }, d0.waar), balk ? balk.el : zin)
  return {
    id: d0.id, el: kaart,
    bij(d) {
      const w = deel(d), wat = d.beschikbaar ? zeg(d, w) : t('Weg##apparaat'), aan = d.beschikbaar && (schermpje ? w < .99 : w > 0)
      if (balk) balk.bij(w, wat); else tekst(zin, wat)
      kaart.classList.toggle('aan', aan); kaart.classList.toggle('weg', !d.beschikbaar)
      if (aanuit) aanuit.setAttribute('aria-checked', aan)
      if (ring) ring.disabled = !d.beschikbaar
      const k = d.opties.kleur && kleurNu(d), rgb = k && schermkleur(k)
      if (rgb) kaart.style.setProperty('--kl', rgb.join(' ')); else kaart.style.removeProperty('--kl')
    },
  }
}

/** Zo zie je dat je hier omhoog en omlaag kunt vegen. */
const pijltjes = (x, boven, onder) => `<path class="pijltjes" stroke="currentColor" d="M${x - 15} ${boven}l15 -13 15 13M${x - 15} ${onder}l15 13 15 -13"/>`
/** De grote draaiknop, als tekening van 500 bij 500. `inhoud`: wat er in het midden komt. De gloed is een paar brede doorzichtige strepen: echt vervagen is te zwaar. */
const BOOG = 224
function schijf(inhoud) {
  const vak = el('div'), punt = (r, g) => { const h = (g - 90) * Math.PI / 180; return `${(250 + r * Math.cos(h)).toFixed(1)} ${(250 + r * Math.sin(h)).toFixed(1)}` }
  const boog = `d="M${punt(214, -BOOG / 2)}A214 214 0 1 1 ${punt(214, BOOG / 2)}" pathLength="100"`
  vak.innerHTML = `<svg class="schijf" viewBox="0 0 500 500" fill="none" stroke-linecap="round" aria-hidden="true"><defs>
<linearGradient id="g-boog" x1="0" y1="1" x2=".8" y2="0"><stop stop-color="#5a34e0"/><stop offset=".5" stop-color="#a884ff"/><stop offset=".85" stop-color="#fff"/></linearGradient>
<linearGradient id="g-ring" x1="0" y1="0" x2=".8" y2="1"><stop stop-color="#e8e0ff"/><stop offset=".3" stop-color="#7f5cf0"/><stop offset=".7" stop-color="#4b35a8"/><stop offset="1" stop-color="#8b68f5"/></linearGradient>
<radialGradient id="g-schaal"><stop offset=".72" stop-color="#0c0d12"/><stop offset=".9" stop-color="#0e0f15"/><stop offset="1" stop-color="#14151d"/></radialGradient>
<linearGradient id="g-rand" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#000"/><stop offset=".55" stop-color="#1c1d28"/><stop offset="1" stop-color="#3a3b50"/></linearGradient>
<linearGradient id="g-lens" x1=".1" y1="0" x2=".75" y2=".9"><stop stop-color="#8b86b4"/><stop offset=".22" stop-color="#37345a"/><stop offset=".5" stop-color="#15151f"/><stop offset="1" stop-color="#1a1730"/></linearGradient>
<radialGradient id="g-kern" cy=".35" r=".7"><stop stop-color="#111219"/><stop offset="1" stop-color="#0a0b0f"/></radialGradient></defs>
<circle cx="250" cy="250" r="240" fill="url(#g-schaal)" stroke="url(#g-rand)" stroke-width="3"/><path ${boog} stroke="#040406" stroke-width="13"/>
<g class="licht" stroke="#6b3dff"><path ${boog} stroke-width="52" stroke-opacity=".07"/><path ${boog} stroke-width="42" stroke-opacity=".1"/><path ${boog} stroke-width="32" stroke-opacity=".16"/><path ${boog} stroke-width="22" stroke-opacity=".3"/><path ${boog} stroke="url(#g-boog)" stroke-width="9"/></g>
<circle cx="250" cy="250" r="185" fill="#0e0f15" stroke="#fff" stroke-opacity=".09"/>
<g stroke-linecap="butt"><circle cx="250" cy="250" r="165" stroke="#a3a2b5" stroke-opacity=".7" stroke-width="9" pathLength="100" stroke-dasharray=".13 .87" stroke-dashoffset=".065"/><circle cx="250" cy="250" r="171" stroke="#fff" stroke-width="17" pathLength="100" stroke-dasharray=".26 24.74" stroke-dashoffset=".13"/></g>
<circle cx="250" cy="250" r="152" fill="url(#g-lens)" stroke="url(#g-ring)" stroke-width="4"/>${inhoud}
<g class="bol"><circle cx="250" cy="36" r="17" fill="#4a2bc2" stroke="#fff" stroke-width="6.500"/></g></svg>`
  const svg = vak.firstChild, licht = svg.querySelectorAll('.licht path'), bol = svg.querySelector('.bol')
  return { el: svg, bij(w) {
    for (const p of licht) p.setAttribute('stroke-dasharray', `${w * 100} 200`)
    bol.setAttribute('transform', `rotate(${(w - .5) * BOOG} 250 250)`)
  } }
}
const PIJL = pijltjes(250, 192, 334)
const KERN = '<circle cx="250" cy="250" r="118" fill="url(#g-kern)" stroke="#000" stroke-opacity=".5" stroke-width="2"/><path d="M250 112v14M112 250h14M388 250h-14M250 388v-14" stroke="#9b84e8" stroke-width="2.500"/>' + PIJL + '<text class="graad" x="250" y="263" text-anchor="middle"><tspan></tspan><tspan class="kl" dy="-20" dx="2">°</tspan></text><text class="binnen" x="250" y="306" text-anchor="middle"></text>'

/** De thermostaat in Porselein: een verzonken rondje met een boog van driekwart. */
const BOOGP = 270
function putje() {
  const vak = el('div'), boog = 'd="M91.600 408.400A224 224 0 1 1 408.400 408.400" pathLength="100"'
  vak.innerHTML = `<svg class="schijf" viewBox="0 0 500 500" fill="none" stroke-width="27" stroke-linecap="round"><path class="spoor" ${boog}/><path class="licht" ${boog}/><text class="graad" x="250" y="282" text-anchor="middle"><tspan></tspan><tspan>°</tspan></text><text class="binnen" x="250" y="338" text-anchor="middle"></text>${pijltjes(250, 128, 392)}</svg>`
  const svg = vak.firstChild, licht = svg.querySelector('.licht')
  return { el: svg, bij: w => licht.setAttribute('stroke-dasharray', `${w * 100} 200`) }
}
/** Waar de vulling niet komt zijn cijfer (`droog`) en icoon (`icoondroog`) in Porselein blauw in plaats van wit. Dat hangt ook af van hoe hoog de capsule is. */
function diepte(vlak, w = vlak.vulling) {
  if (!porselein()) return
  vlak.vulling = w
  const scherm = vlak.classList.contains('scherm'), rand = w * vlak.offsetHeight / parseFloat(getComputedStyle(document.documentElement).fontSize)
  // Een scherm hangt van boven naar beneden. Bij de rest schuiven cijfer en icoon mee omhoog zolang de rand er dwars doorheen zou lopen.
  const droog = scherm ? rand > 2.2 : rand < 2.9, icoondroog = scherm ? rand > 4.9 : rand < 6.3
  vlak.classList.toggle('droog', droog); vlak.classList.toggle('icoondroog', icoondroog)
  vlak.style.setProperty('--til', `${!scherm && droog ? Math.max(0, rand - 1.1) : 0}rem`)
  vlak.style.setProperty('--icoontil', `${!scherm && icoondroog ? Math.max(0, rand - (droog ? 1.8 : 3.45)) : 0}rem`)
}
const maten = new ResizeObserver(r => r.forEach(x => diepte(x.target)))
/** Een staande capsule in Porselein. `klein`: de tekst onder de naam. */
function capsule(naam, label, pictogram, klein, veeg) {
  const vul = el('div', { class: 'vul' }), cijfer = el('b')
  const vlak = el('div', { class: 'kolom', tabindex: 0, role: 'slider', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100 }, vul, cijfer, icoon(pictogram))
  klein.className = 'stil'
  maten.observe(vlak)
  schuif(vlak, veeg)
  return {
    el: el('div', { class: 'kolomvak' }, vlak, el('p', {}, el('span', {}, naam), klein)),
    bij(w, zin = procent(w)) {
      vul.style.transform = `translateY(${(1 - w) * 100}%)`; vul.hidden = !w; diepte(vlak, w)
      tekst(cijfer, zin); vlak.setAttribute('aria-valuenow', Math.round(w * 100)); vlak.setAttribute('aria-valuetext', zin)
    },
  }
}

function kolom(d0, { soort = '', pictogram, deel, zeg, bij, tik, sleepbaar, ring, hoog, knoppen }) {
  if (appie()) return dimkolom(d0, { soort, pictogram, deel, zeg, bij, tik, sleepbaar, ring })
  if (amethist() && !hoog) return tegel(d0, { soort, pictogram, deel, zeg, bij, tik, sleepbaar, ring, knoppen })
  const vul = el('div', { class: 'vul' }), cijfer = el('b')
  const vlak = el('div', { class: `kolom ${soort}`, tabindex: 0, role: sleepbaar ? 'slider' : 'button', 'aria-label': d0.naam, ...(sleepbaar && { 'aria-valuemin': 0, 'aria-valuemax': 100 }) }, vul, cijfer, ...(ring ? [] : [eigenIcoon(d0, pictogram)]))
  const nu = () => ding(d0.id) ?? d0
  if (porselein()) maten.observe(vlak)
  if (sleepbaar) schuif(vlak, { van: () => deel(nu()), tijdens: w => bij(nu(), w), tik: () => tik?.(nu()) })
  else {
    vlak.classList.add('vast')
    vlak.addEventListener('click', () => tik?.(nu()))
    vlak.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tik?.(nu()) } })
  }
  return {
    id: d0.id,
    el: el('div', { class: 'kolomvak' }, vlak, ...(ring ? [ring] : []), el('p', {}, el('span', {}, d0.naam), el('span', { class: 'stil' }, d0.waar))),
    bij(d) {
      const w = deel(d), zin = d.beschikbaar ? zeg(d, w) : t('Weg##apparaat')
      vul.style.transform = `translateY(${(soort === 'scherm' ? -w : 1 - w) * 100}%)`
      vul.hidden = soort === 'scherm' ? w >= 1 : w <= 0
      tekst(cijfer, zin)
      diepte(vlak, w)
      vlak.classList.toggle('weg', !d.beschikbaar)
      if (ring) ring.disabled = !d.beschikbaar
      if (d.opties.kleur) {
        const k = kleurNu(d), rgb = k && schermkleur(k)
        if (rgb) ring?.style.setProperty('--nu', `rgb(${rgb})`); else ring?.style.removeProperty('--nu')
        if (rgb) vlak.style.setProperty('--lamp', `linear-gradient(rgb(${rgb}), rgb(${rgb.map(x => Math.round(x * .85))}))`); else vlak.style.removeProperty('--lamp')
        const bleek = Boolean(rgb) && isBleek(rgb) && w > 0
        vlak.classList.toggle('bleek', bleek)
        vlak.classList.toggle('vol', bleek && w > .88) // dan ligt ook het cijfer op de vulling
      }
      if (sleepbaar) { vlak.setAttribute('aria-valuenow', Math.round(w * 100)); vlak.setAttribute('aria-valuetext', zin) }
      else vlak.setAttribute('aria-pressed', w > 0)
    },
  }
}

const procent = w => `${Math.round(w * 100)}%`
/** `hoog`: altijd de hoge kolom, voor naast het kleurwiel. */
const lampkolom = (d, ring, hoog) => kolom(d, {
  ring, hoog, pictogram: 'lamp', deel: deelVan, sleepbaar: Boolean(d.opties.dim),
  zeg: (x, w) => !w ? t('Uit') : x.opties.dim ? procent(w) : t('Aan'),
  bij: zetLamp, tik: x => x.opties.onoff && zet(x, 'onoff', !stand(x, 'onoff')),
})

// ---------- lampkleur ----------

let kleurlamp = null // de lamp waarvan de kleuren open staan
const kleurNu = d => eigen.get(sleutel(d, 'kleur')) ?? kleurVan(d.opties, d.waarden)
const STALEN = [[t('Rood'), 0, .95], [t('Oranje'), .06, .9], [t('Geel'), .125, .85], [t('Limoen'), .2, .8], [t('Groen'), .35, .8], [t('Turquoise'), .46, .8], [t('Lichtblauw'), .56, .85], [t('Blauw'), .63, .95], [t('Violet'), .71, .8], [t('Paars'), .79, .85], [t('Roze'), .91, .8], [t('Zachtroze'), .96, .45]]
const kleurring = d => el('button', { class: `ring${d.opties.kleur.tint ? '' : ' wit'}`, 'aria-label': t('Kleur van {naam}', { naam: d.naam }), onclick: () => { kleurlamp = d.id; werkBij() } }, eigenIcoon(d, 'lamp'))

function stalen(d0) {
  const knoppen = STALEN.map(([naam, tint, vol]) => {
    const b = el('button', { 'aria-label': naam, onclick: () => zet(ding(d0.id), 'kleur', { tint, vol }) })
    b.style.background = `rgb(${schermkleur({ tint, vol })})`
    return b
  })
  kaarten.push({ id: d0.id, bij(d) {
    const k = kleurNu(d) ?? {}
    // Een lamp rondt zijn kleur af, dus bijna gelijk telt ook.
    knoppen.forEach((b, i) => { const ver = Math.abs(k.tint - STALEN[i][1]); b.setAttribute('aria-pressed', Math.min(ver, 1 - ver) < .015 && Math.abs(k.vol - STALEN[i][2]) < .04) })
  } })
  return el('div', { class: 'stalen' }, ...knoppen)
}

function kleurwiel(d0) {
  const punt = el('i'), wiel = el('div', { class: 'wiel', role: 'slider', tabindex: 0, 'aria-label': t('Kleur van {naam}', { naam: d0.naam }), 'aria-valuemin': 0, 'aria-valuemax': 360 }, punt)
  let vinger = null
  const kies = e => { const r = wiel.getBoundingClientRect(), straal = r.width / 2; zet(ding(d0.id), 'kleur', vanWiel((e.clientX - r.left) / straal - 1, (e.clientY - r.top) / straal - 1)) }
  wiel.addEventListener('pointerdown', e => { if (e.button || vinger !== null) return; vinger = e.pointerId; wiel.setPointerCapture(vinger); kies(e) })
  wiel.addEventListener('pointermove', e => { if (e.pointerId === vinger) kies(e) })
  for (const s of ['pointerup', 'pointercancel']) wiel.addEventListener(s, e => { if (e.pointerId === vinger) vinger = null })
  // Opzij is een andere tint, omhoog en omlaag voller of bleker.
  wiel.addEventListener('keydown', e => {
    const [t, v] = { ArrowRight: [.02, 0], ArrowLeft: [-.02, 0], ArrowUp: [0, .05], ArrowDown: [0, -.05] }[e.key] ?? []
    if (t === undefined) return
    e.preventDefault()
    const { tint = 0, vol = 1 } = kleurNu(ding(d0.id)) ?? {}
    zet(ding(d0.id), 'kleur', { tint: (tint + t + 1) % 1, vol: Math.min(1, Math.max(0, vol + v)) })
  })
  kaarten.push({ id: d0.id, bij(d) {
    const k = kleurNu(d)
    punt.hidden = k?.tint === undefined
    if (punt.hidden) return
    const [x, y] = opWiel(k)
    punt.style.left = fijn((x + 1) / 2); punt.style.top = fijn((y + 1) / 2)
    punt.style.background = `rgb(${schermkleur(k)})`
    wiel.setAttribute('aria-valuenow', Math.round(k.tint * 360))
  } })
  return wiel
}
const fijn = w => `${(w * 100).toFixed(2)}%`

/** Koel boven, warm onder. De streep staat er alleen als de lamp wit geeft. */
function witkolom(d0) {
  const streep = el('div', { class: 'vul' }), vlak = el('div', { class: 'kolom warm', tabindex: 0, role: 'slider', 'aria-label': t('Warmte van {naam}', { naam: d0.naam }), 'aria-valuemin': 0, 'aria-valuemax': 100 }, streep)
  schuif(vlak, { van: () => 1 - (kleurNu(ding(d0.id))?.wit ?? .5), tijdens: w => zet(ding(d0.id), 'kleur', { wit: 1 - w }), tik: () => zet(ding(d0.id), 'kleur', { wit: kleurNu(ding(d0.id))?.wit ?? .5 }) })
  kaarten.push({ id: d0.id, bij(d) {
    const { wit } = kleurNu(d) ?? {}
    streep.hidden = wit === undefined
    if (streep.hidden) return
    streep.style.transform = `translateY(${fijn(wit)})`
    vlak.setAttribute('aria-valuenow', Math.round((1 - wit) * 100)); vlak.setAttribute('aria-valuetext', t('{n}% warm', { n: Math.round(wit * 100) }))
  } })
  return el('div', { class: 'kolomvak' }, vlak, el('p', {}, el('span', {}, t('Wit'))))
}

/** Eén lamp: helderheid, wit en kleur. De schakelaar tussen stalen en wiel onthoudt elk scherm zelf. */
function kleurscherm(d) {
  const { tint, wit } = d.opties.kleur, wiel = localStorage.getItem('kleurkeuze') === 'wiel', licht = lampkolom({ ...d, naam: d.opties.dim ? t('Helderheid') : t('Aan en uit'), waar: '' }, undefined, true)
  kaarten.push(licht)
  const kant = (naam, waarde, aan) => el('button', { 'aria-pressed': aan, onclick: () => { localStorage.setItem('kleurkeuze', waarde); werkBij() } }, naam)
  return [
    el('div', { class: 'balk kleurbalk' }, el('button', { class: 'glasknop', 'aria-label': t('Terug naar alle lampen, nu {naam}', { naam: d.naam }), onclick: () => { kleurlamp = null; werkBij() } }, icoon('terug'), el('span', {}, d.naam)),
      ...(tint ? [el('div', { class: 'wissel', role: 'group', 'aria-label': t('Kleur kiezen met') }, kant(t('Stalen'), 'stalen', !wiel), kant(t('Wiel'), 'wiel', wiel))] : [])),
    el('div', { class: `kleurblad${wit ? ' metwit' : ''}` }, licht.el, ...(wit ? [witkolom(d)] : []), ...(tint ? [el('div', { class: 'kaart' }, wiel ? kleurwiel(d) : stalen(d))] : [])),
  ]
}

/** Bij Homey is 1 helemaal open en 0 dicht. Het blauwe vlak is het doek: dat komt van boven. */
function schermkolom(d) {
  const { windowcoverings_set: schuifbaar, windowcoverings_state: knoppen, windowcoverings_closed: dicht } = d.opties
  // In Amethist staan de knoppen altijd op de kaart; een scherm met een stand kan daarnaast schuiven.
  const op = (naam, label, doe) => knop(naam, `${d.naam} ${label}`, doe)
  const heenEnWeer = [op('omhoog', t('omhoog'), () => scherm(true)(ding(d.id) ?? d)), op('omlaag', t('omlaag'), () => scherm(false)(ding(d.id) ?? d))]
  if (schuifbaar) return kolom(d, {
    knoppen: heenEnWeer,
    soort: 'scherm', pictogram: 'zonwering', sleepbaar: true, deel: x => alsDeel(schuifbaar, stand(x, 'windowcoverings_set') ?? schuifbaar.max),
    zeg: (x, w) => w >= .99 ? t('Open') : w <= .01 ? t('Dicht') : procent(w),
    bij: (x, w) => zet(x, 'windowcoverings_set', vanDeel(schuifbaar, w), 250),
    tik: x => zet(x, 'windowcoverings_set', alsDeel(schuifbaar, stand(x, 'windowcoverings_set')) > .5 ? schuifbaar.min : schuifbaar.max),
  })
  if (dicht) return kolom(d, {
    knoppen: heenEnWeer,
    soort: 'scherm', pictogram: 'zonwering', deel: x => stand(x, 'windowcoverings_closed') ? 0 : 1,
    zeg: (x, w) => w ? t('Open') : t('Dicht'), tik: x => zet(x, 'windowcoverings_closed', !stand(x, 'windowcoverings_closed')),
  })
  const doe = (waarde, naam, label) => knoppen?.keuzes.some(k => k.id === waarde) ? [knop(naam, `${d.naam} ${label}`, () => zet(d, 'windowcoverings_state', waarde))] : []
  const drie = [...doe('up', 'omhoog', t('omhoog')), ...doe('idle', 'stop', t('stoppen')), ...doe('down', 'omlaag', t('omlaag'))]
  if (appie()) return knoppentegel(d, drie)
  if (amethist()) return tegel(d, { pictogram: 'zonwering', deel: () => 0, zeg: () => '', knoppen: drie })
  const vlak = el('div', { class: 'kolom vast' }, el('div', { class: 'knoppen' }, ...drie), eigenIcoon(d, 'zonwering'))
  return { id: d.id, el: el('div', { class: 'kolomvak' }, vlak, el('p', {}, el('span', {}, d.naam), el('span', { class: 'stil' }, d.waar))), bij: x => vlak.classList.toggle('weg', !x.beschikbaar) }
}

function lampkaart() {
  const vul = el('div', { class: 'vul' }), groot = el('div', { class: 'groot' }), klein = el('div')
  const brandt = () => vanSoort('lamp').filter(d => d.beschikbaar && deelVan(d) > 0)
  const gem = l => l.length ? l.reduce((s, d) => s + deelVan(d), 0) / l.length : 0
  let voorstel = null, groep = []
  const teken = () => {
    const l = brandt(), alle = vanSoort('lamp').filter(d => d.beschikbaar).length, w = voorstel ?? gem(l)
    if (balk) { balk.bij(w, w ? procent(w) : t('Uit')); vlak.classList.toggle('aan', w > 0); aanuit?.setAttribute('aria-checked', w > 0) }
    else { vul.style.transform = `translateY(${(1 - w) * 100}%)`; vul.hidden = !w; tekst(groot, w ? procent(w) : t('Uit')) }
    tekst(klein, l.length ? t('{n} van {alle} aan', { n: l.length, alle }) : t('Alles is uit'))
  }
  // Pas bij loslaten sturen: anders krijgt elke lamp tegelijk tientallen opdrachten. Wat uit is, blijft uit.
  const veeg = {
    van: () => { groep = brandt().filter(d => d.opties.dim).map(d => [d, deelVan(d)]); return gem(brandt()) },
    tijdens: w => { if (groep.length) { voorstel = Math.max(.01, w); teken() } },
    klaar: w => {
      const was = groep.reduce((s, [, x]) => s + x, 0) / groep.length
      voorstel = null
      for (const [d, x] of groep) zetLamp(d, Math.min(1, Math.max(.01, x + Math.max(.01, w) - was)))
      teken()
    },
  }
  let vlak, balk, aanuit
  if (appie()) { balk = lampenblok(klein, { ...veeg, tik: () => ga('lamp') }); vlak = balk.el } else if (porselein()) {
    balk = capsule(t('Lampen'), t('Lampen'), 'lamp', klein, { ...veeg, tik: () => ga('lamp') })
    vlak = balk.el
  } else if (amethist()) {
    const naar = el('div', { class: 'veegvlak', tabindex: 0, role: 'button', 'aria-label': t('Lampen') })
    balk = baan(t('Helderheid'), 'helder', veeg)
    aanuit = wip(t('Alle lampen'), () => { const aan = !brandt().length; for (const d of vanSoort('lamp')) if (d.beschikbaar) schakel(aan)(d) })
    vlak = el('section', { class: 'kaart tegeltje' }, naar, el('div', { class: 'boven' }, kuil(icoon('lamp')), aanuit), el('h2', {}, t('Lampen')), klein, balk.el)
    klein.className = 'stil'
    schuif(naar, { ...veeg, tik: () => ga('lamp') })
  } else {
    const kop = el('div', { class: 'kop' }, el('h2', {}, t('Lampen')), icoon('lamp'))
    vlak = el('div', { class: 'kaart lampkaart', tabindex: 0, role: 'button', 'aria-label': t('Lampen') }, vul, el('div', { class: 'in' }, kop, groot, klein))
    schuif(vlak, { ...veeg, tik: () => ga('lamp') })
  }
  return { id: 'lampen', el: vlak, bij: teken }
}

const ECO = 'nest_thermostat_eco'
/**
 * Maakt een thermostaat een schuif. Op Thuis telt de hele kaart; in een lijst alleen de tekening, want daar schuift de kaart zelf de lijst.
 * `mag(e)`: of een aanraking van de tekening meetelt.
 */
function veegtGraden(d0, kaart, svg, o, uitgebreid, mag = () => true) {
  const s = 'target_temperature', nu = () => ding(d0.id) ?? d0
  const van = () => alsDeel(o, stand(nu(), s) ?? o.min)
  // In Eco weigert de thermostaat een andere temperatuur; daar doet vegen niets.
  const tijdens = w => { if (stand(nu(), ECO) !== true) zet(nu(), s, Math.min(o.max, Math.max(o.min, Math.round((o.min + w * (o.max - o.min)) * 2) / 2)), 700) }
  for (const [k, v] of Object.entries({ role: 'slider', tabindex: 0, 'aria-label': t('Temperatuur van {naam}', { naam: d0.naam }), 'aria-valuemin': o.min, 'aria-valuemax': o.max })) svg.setAttribute(k, v)
  kaart.classList.toggle('veegkaart', !uitgebreid)
  schuif(uitgebreid ? svg : kaart, { rek: uitgebreid ? 3 : 2, van, tijdens, mag: e => !e.target.closest('button') && mag(e) })
  return { van, tijdens, bij(d) {
    const w = stand(d, s), vast = stand(d, ECO) === true
    svg.setAttribute('aria-disabled', vast)
    if (Number.isFinite(w)) { svg.setAttribute('aria-valuenow', w); svg.setAttribute('aria-valuetext', graden(w)) }
  } }
}
const DOET = { heat: 'vlam', cool: 'vlok' }
/** De standen als knoppen naast elkaar, als het er weinig genoeg zijn om te passen; anders null en blijft het een keuzelijst. */
function standknoppen(d0) {
  const [m, ...meer] = standenVan(d0), l = d0.opties[m]?.keuzes
  if (!l || meer.length || l.length > 3) return null
  const knoppen = l.map(k => [k.id, el('button', { onclick: () => zet(ding(d0.id), m, k.id) }, k.naam)])
  return { el: el('div', { class: 'standrij', role: 'group', 'aria-label': t('Stand van {naam}', { naam: d0.naam }) }, ...knoppen.map(k => k[1])), bij: d => { for (const [id, k] of knoppen) k.setAttribute('aria-pressed', stand(d, m) === id) } }
}
/** `alleen`: de enige thermostaat op zijn scherm. Die is groot, met zijn standen als knoppen naast elkaar als dat past. */
function klimaatkaart(d0, uitgebreid, alleen) {
  const s = 'target_temperature', o = d0.opties[s]
  if (appie()) return warmteblok(d0)
  if (stijl() === 'amethist' || porselein()) return draaikaart(d0, uitgebreid, alleen)
  const vak = el('div')
  vak.innerHTML = '<svg viewBox="0 0 250 236" fill="none" stroke-width="16" stroke-linecap="round"><defs><linearGradient id="portal" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#b801d4"/><stop offset=".55" stop-color="#ff0046"/><stop offset="1" stop-color="#ff7f00"/></linearGradient></defs><path d="M54 196A100 100 0 1 1 196 196" stroke="#fff" stroke-opacity=".13"/><path class="boog" d="M54 196A100 100 0 1 1 196 196" stroke="url(#portal)" pathLength="100"/><text x="128" y="144" text-anchor="middle" stroke="none"></text>' + pijltjes(125, 82, 168) + '</svg>'
  const svg = vak.firstChild, boog = svg.querySelector('.boog'), cijfer = svg.querySelector('text'), nu = el('div', { class: 'stil' })
  const rij = alleen ? standknoppen(d0) : null
  const keuzes = !uitgebreid || rij ? [] : standenVan(d0).map(m => [m, el('select', { 'aria-label': t('Stand van {naam}', { naam: d0.naam }), onchange: e => zet(ding(d0.id), m, e.target.value) }, ...d0.opties[m].keuzes.map(k => el('option', { value: k.id }, k.naam)))])
  const kaart = el('div', { class: `kaart klimaat${alleen ? ' alleen' : ''}` }, svg,
    el('div', { class: 'naam' }, el('h2', {}, d0.naam), nu),
    el('div', { class: 'stand' }, ...keuzes.map(k => k[1])), ...(rij ? [rij.el] : []),
    ...(uitgebreid && d0.opties[ECO] ? [el('button', { class: 'glasknop ecoaan', onclick: () => zet(ding(d0.id), ECO, true) }, t('Zet Eco aan'))] : []),
    ...(o ? [el('button', { class: 'glasknop ecouit', onclick: () => zet(ding(d0.id), ECO, false) }, t('Zet Eco uit'))] : []))
  const veeg = o && veegtGraden(d0, kaart, svg, o, uitgebreid)
  return {
    id: d0.id, el: kaart,
    bij(d) {
      const doel = stand(d, s), meet = d.waarden.measure_temperature, eco = stand(d, ECO) === true
      kaart.classList.toggle('eco', eco); veeg?.bij(d)
      tekst(cijfer, Number.isFinite(doel) ? graden(doel) : '–')
      boog.setAttribute('stroke-dasharray', `${alsDeel(o ?? { min: 5, max: 30 }, doel ?? 0) * 100} 200`)
      tekst(nu, !d.beschikbaar ? t('Niet bereikbaar') : [Number.isFinite(meet) ? t('Nu {w}', { w: graden(meet) }) : d.waar, eco && t('Eco')].filter(Boolean).join(' · '))
      kaart.classList.toggle('weg', !d.beschikbaar)
      rij?.bij(d)
      for (const [m, keuze] of keuzes) if (keuze.value !== stand(d, m)) keuze.value = stand(d, m) ?? ''
    },
  }
}

/** De thermostaat in Amethist en Porselein. Veeg omhoog of omlaag, of draai aan de rand. */
function draaikaart(d0, uitgebreid, alleen) {
  const s = 'target_temperature', o = d0.opties[s], nu = () => ding(d0.id) ?? d0, knopje = porselein() ? putje() : schijf(KERN)
  const [cijfer] = knopje.el.querySelectorAll('tspan'), binnen = knopje.el.querySelector('.binnen'), teken = icoon('klimaat'), status = el('p', { class: 'status' })
  const standen = ['thermostat_mode', 'nest_thermostat_mode'].filter(m => d0.opties[m]?.keuzes?.length)
  const rij = alleen ? standknoppen(d0) : null, keuzes = !uitgebreid || rij ? [] : standenVan(d0).map(m => [m, el('select', { 'aria-label': t('Stand van {naam}', { naam: d0.naam }), onchange: e => zet(nu(), m, e.target.value) }, ...d0.opties[m].keuzes.map(k => el('option', { value: k.id }, k.naam)))])
  const eco = d0.opties[ECO] && knop('blad', t('Eco'), () => zet(nu(), ECO, stand(nu(), ECO) !== true))
  const kaart = el('section', { class: `kaart ${porselein() ? 'putkaart' : 'draaikaart'}` }, kuil(teken), knopje.el,
    el('div', { class: 'voet' }, el('h2', {}, d0.naam), status, ...keuzes.map(k => k[1]), ...(rij ? [rij.el] : [])), el('div', { class: 'zij' }, ...(eco ? [eco] : [])))
  const veeg = o && veegtGraden(d0, kaart, knopje.el, o, uitgebreid, e => !knopje.el.contains(e.target) || !opRand(knopje.el, e))
  if (o) draai(knopje.el, { ...veeg, graden: porselein() ? BOOGP : BOOG })
  return {
    id: d0.id, el: kaart,
    bij(d) {
      const doel = stand(d, s), meet = d.waarden.measure_temperature, inEco = stand(d, ECO) === true, m = standen[0], mode = m && stand(d, m)
      knopje.bij(alsDeel(o ?? { min: 5, max: 30 }, doel ?? 0))
      kaart.classList.toggle('zonderboog', !Number.isFinite(doel))
      cijfer.textContent = Number.isFinite(doel) ? graden(doel).replace('°', '') : '–'
      binnen.textContent = Number.isFinite(meet) ? t('binnen {w}', { w: graden(meet) }) : ''
      // Kun je de stand hier kiezen, dan zegt de keuzeknop hem al.
      tekst(status, (rij || keuzes.length) && d.beschikbaar && !inEco ? '' : !d.beschikbaar ? t('Niet bereikbaar') : inEco ? t('Eco') : d0.opties[m]?.keuzes.find(k => k.id === mode)?.naam ?? d.waar)
      kaart.dataset.doet = !d.beschikbaar ? '' : inEco ? 'eco' : mode in DOET ? mode : ''
      zetIcoon(teken, inEco ? 'blad' : DOET[mode] ?? 'klimaat')
      kaart.classList.toggle('vast', inEco); veeg?.bij(d)
      eco?.setAttribute('aria-pressed', inEco)
      kaart.classList.toggle('weg', !d.beschikbaar)
      rij?.bij(d)
      for (const [k, keuze] of keuzes) if (keuze.value !== stand(d, k)) keuze.value = stand(d, k) ?? ''
    },
  }
}

/** Vorige, speel of pauze, volgende: alleen wat deze speaker kan. */
function spelerknoppen(d0) {
  const o = d0.opties, speel = icoon('speel')
  const druk = (s, naam, label) => o[s] ? [knop(naam, label, () => post('/api/opdracht', { id: d0.id, stand: s, waarde: true }).catch(() => meld(t('{naam} reageert niet', { naam: d0.naam }))), '')] : []
  const speelknop = el('button', { class: 'speel', onclick: () => { const d = ding(d0.id); zet(d, 'speaker_playing', !stand(d, 'speaker_playing')) } }, speel)
  return {
    el: el('div', { class: 'knoppen' }, ...druk('speaker_prev', 'vorig', t('Vorige')), ...(o.speaker_playing ? [speelknop] : []), ...druk('speaker_next', 'volgend', t('Volgende'))),
    bij(d) {
      const aan = stand(d, 'speaker_playing')
      zetIcoon(speel, aan ? 'pauze' : 'speel')
      speelknop.setAttribute('aria-label', aan ? t('Pauze') : t('Speel'))
    },
  }
}
const zetIcoon = (img, naam) => { const src = adres(naam); if (img.getAttribute('src') !== src) img.src = src }
const wat = d => !d.beschikbaar ? t('Niet bereikbaar') : d.waarden.speaker_track || (stand(d, 'speaker_playing') ? t('Speelt') : t('Stil'))

/** Albumhoes met het muziekicoon eronder, voor als er geen hoes is. `klaar(img)` bij een nieuwe hoes, `klaar(null)` zonder. */
function hoes(klaar = () => {}) {
  const plaat = el('img', { class: 'plaat', alt: '' })
  let nu = ''
  plaat.hidden = true
  plaat.addEventListener('load', () => { plaat.hidden = false; klaar(plaat) })
  plaat.addEventListener('error', () => { plaat.hidden = true; klaar(null) })
  return {
    el: el('div', { class: 'hoes' }, icoon('speaker'), plaat),
    bij(d) {
      const adres = d.hoes && d.waarden.speaker_track ? `/hoes/${d.id}?${encodeURIComponent(d.waarden.speaker_track)}` : ''
      if (adres === nu) return
      nu = adres; plaat.hidden = true; klaar(null)
      if (adres) plaat.src = adres; else plaat.removeAttribute('src')
    },
  }
}

/** De volumebalk staat altijd in beeld. Null bij een speaker die geen volume heeft. */
function volumebalk(d0) {
  const o = d0.opties.volume_set, nu = () => ding(d0.id) ?? d0
  if (!o) return null
  if (porselein()) {
    const c = capsule(t('Volume'), t('Volume van {naam}', { naam: d0.naam }), 'volume', el('span', {}, d0.naam), { van: () => alsDeel(o, stand(nu(), 'volume_set') ?? 0), tijdens: w => zet(nu(), 'volume_set', vanDeel(o, w)) })
    return { id: d0.id, el: c.el, bij: d => c.bij(alsDeel(o, stand(d, 'volume_set') ?? 0)) }
  }
  if (amethist()) {
    const b = baan(t('Volume van {naam}', { naam: d0.naam }), 'volume', { van: () => alsDeel(o, stand(nu(), 'volume_set') ?? 0), tijdens: w => zet(nu(), 'volume_set', vanDeel(o, w)) })
    return { el: b.el, bij: d => b.bij(alsDeel(o, stand(d, 'volume_set') ?? 0)) }
  }
  const vul = el('div', { class: 'vul' })
  const balk = el('div', { class: 'volume', role: 'slider', tabindex: 0, 'aria-orientation': 'vertical', 'aria-label': t('Volume van {naam}', { naam: d0.naam }), 'aria-valuemin': 0, 'aria-valuemax': 100 }, vul, icoon('volume'))
  schuif(balk, { van: () => alsDeel(o, stand(nu(), 'volume_set') ?? 0), tijdens: w => zet(nu(), 'volume_set', vanDeel(o, w)) })
  return { el: balk, bij(d) { const v = alsDeel(o, stand(d, 'volume_set') ?? 0); vul.style.transform = `translateY(${(1 - v) * 100}%)`; balk.setAttribute('aria-valuenow', Math.round(v * 100)) } }
}

/** Hoe ver het nummer is: een balk met de tijden eronder. `bij` geeft het deel dat gespeeld is, of null. */
function voortgang() {
  const vol = el('i'), lijn = el('div', { class: 'lijn' }, vol), gespeeld = el('span'), over = el('span'), tijden = el('div', { class: 'tijden' }, gespeeld, over)
  return { delen: [lijn, tijden], bij(d) {
    const w = d.waarden, s = d.beschikbaar && w.speaker_track ? speeltijd({ ...w, speaker_playing: stand(d, 'speaker_playing') }, d.op, Date.now() - verschil) : null
    lijn.hidden = tijden.hidden = s === null
    if (s === null) return null
    vol.style.width = `${s / w.speaker_duration * 100}%`; tekst(gespeeld, restTijd(Math.floor(s) * 1000)); tekst(over, `−${restTijd((w.speaker_duration - Math.floor(s)) * 1000)}`)
    return s / w.speaker_duration
  } }
}

function speelkaart(d0) {
  if (appie()) return spelerblok(d0)
  const volume = volumebalk(d0), ver = porselein() && voortgang(), titel = el('h2'), wie = el('p', { class: 'stil' }), knoppen = spelerknoppen(d0), beeld = hoes()
  const open = () => { speaker = d0.id; ga('speaker') }, veegt = amethist() && d0.opties.volume_set
  const naar = el('button', { class: `naar${veegt ? ' veegvlak' : ''}`, 'aria-label': t('Muziek openen'), ...(!veegt && { onclick: open }) })
  // In Amethist doet omhoog en omlaag over de kaart hetzelfde als het balkje.
  if (veegt) schuif(naar, { van: () => alsDeel(veegt, stand(ding(d0.id) ?? d0, 'volume_set') ?? 0), tijdens: w => zet(ding(d0.id) ?? d0, 'volume_set', vanDeel(veegt, w)), tik: open })
  const kaart = el('div', { class: 'kaart speler' }, beeld.el, el('div', { class: 'in' }, titel, wie), knoppen.el, naar, ...(ver ? ver.delen : volume ? [volume.el] : []))
  return {
    id: d0.id, el: kaart, ...(ver && volume && { volume }), // in Porselein staat het volume als capsule naast de kaart
    bij(d) {
      const { speaker_track: nummer, speaker_artist: artiest } = d.waarden
      tekst(titel, nummer || d.naam)
      tekst(wie, nummer && d.beschikbaar ? [artiest, d.naam].filter(Boolean).join(' · ') : wat(d))
      knoppen.bij(d); beeld.bij(d); ver ? ver.bij(d) : volume?.bij(d)
      kaart.classList.toggle('weg', !d.beschikbaar)
    },
  }
}

/** De sprekendste tint van een hoes. Een gewoon gemiddelde wordt bijna altijd modderbruin. */
function tint(img) {
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })
  c.width = c.height = 12
  g.drawImage(img, 0, 0, 12, 12)
  const p = g.getImageData(0, 0, 12, 12).data
  let x = 0, y = 0, kleurig = 0
  for (let i = 0; i < p.length; i += 4) {
    const [r, gr, b] = [p[i], p[i + 1], p[i + 2]], sterk = (Math.max(r, gr, b) - Math.min(r, gr, b)) / 255
    const hoek = Math.atan2(Math.sqrt(3) * (gr - b), 2 * r - gr - b)
    x += Math.cos(hoek) * sterk ** 2; y += Math.sin(hoek) * sterk ** 2; kleurig += sterk
  }
  return [Math.round(Math.atan2(y, x) * 180 / Math.PI), Math.round(Math.min(74, kleurig / 144 * 200))]
}

let speaker = null, blad = false

/** Hoes in het midden met de titel over de hoek, in één vlak met de tint van de hoes. */
function muziek() {
  const alle = vanSoort('speaker'), eerste = alle.filter(d => d.beschikbaar)
  const d0 = alle.find(d => d.id === speaker) ?? eerste.find(d => stand(d, 'speaker_playing')) ?? eerste[0] ?? alle[0], o = d0.opties
  speaker = d0.id
  const nu = () => ding(d0.id) ?? d0, titel = el('h2'), wie = el('p'), knoppen = spelerknoppen(d0)
  const scherm = el('div', { class: 'muziek' })
  const beeld = hoes(img => { const [h, s] = img ? tint(img) : [265, 55]; scherm.style.setProperty('--h', h); scherm.style.setProperty('--s', `${s}%`) })
  const ver = voortgang()
  const schud = o.speaker_shuffle && knop('schudden', t('Willekeurige volgorde'), () => zet(nu(), 'speaker_shuffle', !stand(nu(), 'speaker_shuffle')), 'extra')
  const standen = ['none', 'playlist', 'track'].filter(k => o.speaker_repeat?.keuzes?.some(x => x.id === k))
  const herhaal = standen.length > 1 && knop('herhaal', t('Herhalen'), () => zet(nu(), 'speaker_repeat', standen[(standen.indexOf(stand(nu(), 'speaker_repeat')) + 1) % standen.length]), 'extra')

  const volume = volumebalk(d0), rijen = alle.map(d => {
    const klein = el('small'), plaat = hoes()
    return { d, klein, plaat, el: el('button', { class: 'rij-speaker', 'aria-current': d.id === d0.id, onclick: () => { speaker = d.id; opbouw = ''; werkBij() } }, plaat.el, el('span', {}, el('b', {}, d.naam), klein)) }
  })
  const lijst = el('div', { class: 'blad' }, el('div', { class: 'speakers' }, ...rijen.map(r => r.el)))
  const kies = el('button', { class: 'glas', 'aria-label': t('Andere speaker kiezen, nu {naam}', { naam: d0.naam }), onclick: () => { blad = true; toonBlad() } }, eigenIcoon(d0, 'kast'), el('span', {}, d0.naam))
  const toonBlad = () => { lijst.hidden = !blad; kies.setAttribute('aria-expanded', blad) }
  toonBlad()
  // Naast het paneel tikken sluit het alleen; anders raak je per ongeluk een knop eronder.
  scherm.addEventListener('click', e => { if (blad && !lijst.contains(e.target) && !kies.contains(e.target)) { e.stopPropagation(); e.preventDefault(); blad = false; toonBlad() } }, true)
  const rond = amethist() && schijf('') // de hoes ligt in de draaiknop en de boog is het nummer
  scherm.append(el('div', { class: 'vlak' }), ...(rond ? [rond.el] : []), beeld.el, kies, el('div', { class: 'titel' }, titel, wie), ...ver.delen,
    el('div', { class: 'onderaan' }, schud || el('span'), knoppen.el, herhaal || el('span')), ...(volume ? [volume.el] : []), lijst)

  kaarten.push({
    id: d0.id,
    bij(d) {
      const w = d.waarden, nummer = d.beschikbaar && w.speaker_track, deel = ver.bij(d)
      tekst(titel, nummer || d.naam); tekst(wie, nummer ? w.speaker_artist || '' : wat(d))
      if (rond) { rond.bij(deel ?? 0); scherm.classList.toggle('zonderboog', deel === null) }
      knoppen.bij(d); beeld.bij(d)
      schud && schud.setAttribute('aria-pressed', Boolean(stand(d, 'speaker_shuffle')))
      if (herhaal) { const h = stand(d, 'speaker_repeat'); herhaal.setAttribute('aria-pressed', h === 'track' || h === 'playlist'); zetIcoon(herhaal.firstChild, h === 'track' ? 'herhaal-een' : 'herhaal') }
      volume?.bij(d)
      for (const r of rijen) { const x = ding(r.d.id); if (x) { tekst(r.klein, x.waar && !x.naam.includes(x.waar) ? `${x.waar} · ${wat(x)}` : wat(x)); r.plaat.bij(x) } }
      scherm.classList.toggle('stuk', !d.beschikbaar)
    },
  })
  return scherm
}

/** `beeld`: speel meteen af in de kaart. Niet bij WebRTC: dat maakt een deurbel op batterij elke keer wakker. */
function camerakaart(d, beeld) {
  const uitleg = el('span', { class: 'stil' }, t('Tik voor live beeld'))
  const kaart = el('button', { class: 'kaart camera', onclick: () => { film = d; over(); herstart() } }, el('i', {}, eigenIcoon(d, 'camera')), el('span', {}, el('h2', {}, d.naam), uitleg))
  let stop = () => {}, plaat = el('span', { hidden: '' }), elke = null, begonnen = false
  // Pas beeld halen als het menu open is.
  const start = () => {
    if (begonnen) return
    begonnen = true
    if (d.plaatje) {
      kaart.prepend(plaat)
      const ververs = async () => {
        const nieuw = el('img', { class: 'plaatje', alt: '', src: `/camera/${d.id}/plaatje?${Date.now()}` })
        try { await nieuw.decode() } catch { return }
        plaat.replaceWith(nieuw); plaat = nieuw; kaart.classList.add('beeld')
      }
      ververs(); elke = setInterval(ververs, PLAATJE)
    }
    if (beeld && !d.live) {
      const video = el('video', { playsinline: '', autoplay: '', disableremoteplayback: '' })
      video.addEventListener('playing', () => { kaart.classList.add('beeld', 'live'); tekst(uitleg, t('Live')) })
      const wacht = setTimeout(() => { kaart.querySelector('i').before(video); stop = verbind(d, video, () => { stop(); video.remove(); kaart.classList.remove('live'); kaart.classList.toggle('beeld', plaat.tagName === 'IMG'); tekst(uitleg, t('Tik voor live beeld')) }) }, 500)
      stop = () => clearTimeout(wacht)
    }
  }
  return { id: d.id, el: kaart, bij() {}, start, stop: () => { clearInterval(elke); stop() } }
}

function pil(d, kleur, pictogram, onclick, stand2) {
  const klein = el('small')
  if (appie()) { const b = blokje(d.naam, eigenIcoon(d, pictogram || 'mood'), { onclick, klein }); if (!klein.textContent) tekst(klein, d.soort === 'flow' ? t('Flow') : t('Mood')); return { id: d.id, el: b.el, bij(x) { stand2?.(x, b.el, klein); b.el.classList.toggle('weg', !x.beschikbaar) } } }
  if (amethist() || porselein()) pictogram ||= 'mood'
  const e = el('button', { class: 'pil', onclick }, pictogram ? kuil(eigenIcoon(d, pictogram), { kleur }) : el('i', { kleur }), el('span', {}, el('span', {}, d.naam), klein))
  return { id: d.id, el: e, bij(x) { stand2?.(x, e, klein); e.classList.toggle('weg', !x.beschikbaar) } }
}
function moodpil(d, i) {
  const k = pil(d, `linear-gradient(35deg,${MOODKLEUR[i % MOODKLEUR.length]})`, '', () => start(d, t('{naam} staat aan', { naam: d.naam })))
  k.el.style.setProperty('--gloed', GLOED[i % GLOED.length])
  return k
}
const flowpil = d => pil(d, SOORTKLEUR.flow, 'flow', () => start(d, t('{naam} gestart', { naam: d.naam })))
const schakelpil = d => pil(d, SOORTKLEUR.schakelaar, 'schakelaar', () => { const x = ding(d.id); if (x.opties.onoff) zet(x, 'onoff', !stand(x, 'onoff')) },
  (x, e, klein) => { e.setAttribute('aria-pressed', Boolean(stand(x, 'onoff'))); tekst(klein, !x.beschikbaar ? t('Weg##apparaat') : stand(x, 'onoff') ? t('Aan') : t('Uit')) })

// ---------- schermen ----------

const vak = (klasse, lijst) => { kaarten.push(...lijst); return el('div', { class: klasse }, ...lijst.map(k => k.el)) }
/** Bij meer dan zes steekt er een halve uit beeld: zo is te zien dat vegen kan. */
const kolommen = maak => dingen => vak(`${amethist() ? 'raster' : 'kolommen'}${dingen.length > 6 ? ' meer' : ''}`, dingen.map(maak))
const lijst = maak => dingen => vak('lijst', dingen.map(maak))

const kop = (naam, ...rest) => el('div', { class: 'kop' }, el('h1', {}, naam), ...rest)
const leeg = t => el('p', { class: 'leeg' }, t)

let agenda = null, maand = '', dag = '', agendaStuk = false, agendaVraag = 0
async function haalAgenda() {
  const deze = ++agendaVraag
  agendaStuk = false
  const a = await fetch(`/api/agenda${maand ? `?maand=${maand}` : ''}`).then(r => r.ok ? r.json() : null).catch(() => null)
  if (deze !== agendaVraag) return
  if (a) { agenda = a; maand = a.maand; dag ||= a.vandaag } else agendaStuk = true
  werkBij()
}
function bladerNaar(m) { maand = m; dag = m === agenda.vandaag.slice(0, 7) ? agenda.vandaag : `${m}-01`; haalAgenda(); werkBij() }
const kiesDag = d => { if (d.slice(0, 7) !== maand) bladerNaar(d.slice(0, 7)); dag = d; opnieuw() }
const inWoorden = (d, vorm) => new Intl.DateTimeFormat(notatie(), { timeZone: 'UTC', ...vorm }).format(new Date(d))

function maandkaart() {
  const { vandaag, afspraken } = agenda, begin = `${maand}-01`
  return el('div', { class: 'kaart maand' },
    el('div', { class: 'bladeren' }, el('h1', {}, el('b', {}, inWoorden(begin, { month: 'long' })), ` ${maand.slice(0, 4)}`),
      knop('terug', t('Vorige maand'), () => bladerNaar(schuifMaand(maand, -1)), 'eerder'), knop('terug', t('Volgende maand'), () => bladerNaar(schuifMaand(maand, 1)), 'verder')),
    el('div', { class: 'rooster' }, ...WEEK.map(d => el('small', {}, dagnaam(d, 'short'))), ...maandrooster(maand).map(d => {
      const n = afspraken.filter(a => a.dag <= d && a.totDag >= d).length
      return el('button', {
        class: [d.slice(0, 7) !== maand && 'buiten', d === vandaag && 'vandaag', n && 'bezet'].filter(Boolean).join(' '), 'aria-pressed': d === dag,
        'aria-label': `${inWoorden(d, { weekday: 'long', day: 'numeric', month: 'long' })}, ${t('{n} afspraak|{n} afspraken', { n })}`,
        onclick: () => { if (d.slice(0, 7) === maand) { dag = d; werkBij() } else { bladerNaar(d.slice(0, 7)); dag = d; werkBij() } },
      }, el('span', {}, String(Number(d.slice(8)))))
    })))
}

/** De gekozen dag en wat er in de twee weken erna komt. */
function dagkaart() {
  const { vandaag, afspraken, gemist, inloggen } = agenda, morgen = schuifDag(vandaag, 1)
  const op = d => afspraken.filter(a => a.dag <= d && a.totDag >= d)
  const dagen = Array.from({ length: 14 }, (_, i) => schuifDag(dag, i)).filter((d, i) => i === 0 || (dag === vandaag && i === 1) || op(d).length)
  const naam = d => d === vandaag ? t('Vandaag') : d === morgen ? t('Morgen') : inWoorden(d, { weekday: 'long', day: 'numeric', month: 'long' })
  return el('div', { class: 'kaart dagen' },
    ...(agenda.maand !== maand ? [el('p', { class: 'stil' }, agendaStuk ? t('De agenda is nu niet bereikbaar.') : t('Laden…'))] : dagen.flatMap(d => [
      el('h2', { class: d === vandaag ? 'nu' : '' }, naam(d)),
      ...(op(d).length ? op(d).map(a => {
        const e = el('div', { class: 'afspraak' }, el('b', {}, a.titel), el('span', {}, [wanneer(a, d), a.plaats].filter(Boolean).join(' · ')))
        e.style.setProperty('--a', a.kleur); e.style.background = `${a.kleur}33`
        return e
      }) : [el('p', { class: 'stil' }, t('Geen afspraken'))]),
    ])),
    ...(inloggen ? [el('p', { class: 'stil' }, t('Log opnieuw in bij Instellingen, Koppelen.'))] : gemist ? [el('p', { class: 'stil' }, gemist === 1 ? t('Eén agenda is niet bereikbaar.') : t('{n} agenda\'s zijn niet bereikbaar.', { n: gemist }))] : []))
}

const WEEK = Array.from({ length: 7 }, (_, i) => (regio.weekbegin + i) % 7), dagnaam = (d, vorm = 'long') => inWoorden(Date.UTC(2023, 0, 1 + d), { weekday: vorm }) // 1 januari 2023 was een zondag

/** Waar het geluid vandaan komt. Niet elk scherm heeft een luidspreker: dan speelt een flow in Homey het af. Alleen flows die bij deze plek staan. */
function klankkeuze(soort) {
  const velden = klankvelden(soort)
  if (!velden) return el('p', { class: 'stil klanktip' }, t('Heeft dit scherm geen geluid? Laat dan een speaker in huis klinken met een flow uit Homey. Hoe dat moet staat bij Instellingen, Geluid.'))
  return el('div', { class: 'klank' }, ...velden.map(({ naam, keuze }) => el('label', {}, el('span', {}, naam), keuze)))
}
/** De twee keuzelijsten: het geluid zelf en wat er na Stop of Klaar gebeurt. Null zonder flows om uit te kiezen. */
function klankvelden(soort) {
  const flows = beeld ? vanSoort('flow') : [], k = klank[soort]
  if (!flows.length && !k.flow && !k.naStop) return null
  const veld = (wat, naam, leeg) => {
    const was = k[wat], lijst = was && !flows.some(d => d.id === was.id) ? [was, ...flows] : flows
    const s = el('select', { 'aria-label': naam, onchange: () => {
      const d = lijst.find(x => x.id === s.value)
      k[wat] = d && d !== was ? { id: d.id, naam: d.naam, plek } : d
      localStorage.setItem('klank', JSON.stringify(klank)); tips()
    } }, el('option', { value: '' }, leeg), ...lijst.map(d => el('option', { value: d.id }, d.naam)))
    s.value = was?.id ?? ''
    return { naam, keuze: s }
  }
  return [veld('flow', t('Geluid'), metLuidspreker() ? t('Dit scherm') : t('Geen geluid')), veld('naStop', soort === 'wekker' ? t('Bij Stop') : t('Bij Klaar'), t('Geen flow'))]
}

/** Op welke dagen een wekker gaat. Een rij dagen achter elkaar wordt "maandag t/m vrijdag". */
function wekdagen({ dagen, klaar }, vorm = 'long') {
  const ja = WEEK.filter(d => dagen.includes(d)), naam = d => dagnaam(d, vorm)
  if (!ja.length) return klaar === hier.dag ? t('morgen, één keer') : t('vandaag, één keer')
  if (ja.length === 7) return t('elke dag')
  return ja.length > 2 && WEEK.indexOf(ja.at(-1)) - WEEK.indexOf(ja[0]) === ja.length - 1 ? t('{van} t/m {tot}', { van: naam(ja[0]), tot: naam(ja.at(-1)) }) : ja.map(naam).join(', ')
}
function wekkerscherm() {
  const knopAan = el('button', { class: 'portal', onclick: () => wek.snooze ? (bewaarWekkers({ snooze: null }), tips(), werkBij()) : zetWekker({ aan: !wek.lijst[welke].aan }) })
  const weg = el('button', { class: 'glasknop', onclick: () => { wisWekker(welke); welke = 0; werkBij() } }, t('Verwijderen'))
  const cijfers = (naam, stap, van, max) => {
    const getal = el('strong'), schuifOp = erbij => zetWekker({ tijd: schuifTijd(wek.lijst[welke].tijd, erbij) })
    // Vegen over het cijfer kan ook: omhoog is later.
    schuif(getal, { rek: 2, van: () => van() / max, tijdens: w => { const erbij = Math.round(w * max / (stap % 60 || 1)) * (stap % 60 || 1) - van(); if (erbij) schuifOp(stap === 60 ? erbij * 60 : erbij) } })
    return { getal, el: el('div', {}, knop('omhoog', t('{naam} later', { naam }), () => schuifOp(stap)), getal, knop('omlaag', t('{naam} eerder', { naam }), () => schuifOp(-stap))) }
  }
  const uur = cijfers(t('Uur'), 60, () => Number(wek.lijst[welke].tijd.slice(0, 2)), 23), minuut = cijfers(t('Minuten'), 5, () => Number(wek.lijst[welke].tijd.slice(3)), 55)
  const dagdeel = el('small', { class: 'dagdeel' })
  const dagen = WEEK.map(d => el('button', { 'aria-label': dagnaam(d), onclick: () => { const nu = wek.lijst[welke].dagen; zetWekker({ dagen: nu.includes(d) ? nu.filter(x => x !== d) : [...nu, d] }) } }, dagnaam(d, 'short')))
  const keuzes = wek.lijst.map((_, i) => { const tijd = el('span'), klein = el('small'); return { tijd, klein, el: el('button', { 'aria-pressed': i === welke, kleur: 'var(--portal)', onclick: () => { welke = i; werkBij() } }, tijd, klein) } })
  kaarten.push({ id: 'wekker', bij() {
    const { tijd, dagen: gekozen, aan } = wek.lijst[welke], [getal, half = ''] = klokTekst(tijd).split(' ')
    tekst(uur.getal, getal.split(':')[0]); tekst(minuut.getal, tijd.slice(3)); tekst(dagdeel, half); dagdeel.hidden = !half; tekst(knopAan, wek.snooze ? t('Snooze uit') : aan ? t('Zet uit') : t('Zet aan'))
    dagen.forEach((b, i) => b.setAttribute('aria-pressed', gekozen.includes(WEEK[i])))
    keuzes.forEach((k, i) => { const w = wek.lijst[i]; tekst(k.tijd, klokTekst(w.tijd)); tekst(k.klein, w.aan ? wekdagen(w, 'short') : t('Uit')) })
  } })
  const erbij = el('button', { 'aria-label': t('Nieuwe wekker'), onclick: () => { welke = wek.lijst.length; bewaarWekkers({ lijst: leesWekkers({ lijst: [...wek.lijst, {}] }).lijst }); werkBij() } }, el('span', {}, '+'))
  return [el('div', { class: 'wek' }, el('div', { class: 'kamers wekkers' }, ...keuzes.map(k => k.el), erbij), el('div', { class: 'cijfers' }, uur.el, el('b', {}, ':'), minuut.el, dagdeel), el('div', { class: 'weekdagen' }, ...dagen), klankkeuze('wekker'),
    el('div', { class: 'acties' }, knopAan, ...(wek.lijst.length > 1 ? [weg] : [])))]
}

const buiten = g => `${Math.round(warmte(g))}°`
const weerplaat = beeld => el('img', { src: `./weer/${beeld}.svg`, alt: '' })
/** De grote tekening van Porselein; bij donker schijnt de maan. */
const weerkunst = (beeld, donker) => `./weer/vol/${beeld === 'half' && donker ? 'halfmaan' : beeld}.svg`
function weerscherm() {
  const dagen = weer.dagen.filter(d => d.dag >= hier.dag), uren = weer.uren.filter(u => u.tijd > Date.now() - 60 * 60_000).slice(0, 6) // meer past er niet naast elkaar
  const laagst = Math.min(...dagen.map(d => d.min)), breedte = Math.max(...dagen.map(d => d.max)) - laagst || 1
  return el('div', { class: 'weerblad' },
    el('div', { class: 'kaart nu' }, porselein() ? el('img', { class: 'kunst', alt: '', src: weerkunst(weer.beeld) }) : weerplaat(weer.beeld), el('strong', {}, buiten(weer.graden)), el('p', {}, weer.tekst)),
    ...(uren.length ? [el('div', { class: 'kaart uren' }, ...uren.map(u => el('p', {}, el('small', {}, kortUur(u.uur)), weerplaat(u.beeld), el('b', {}, buiten(u.graden)))))] : []),
    ...(dagen.length ? [el('div', { class: 'kaart week' }, ...dagen.map(d => {
      const balk = el('i')
      balk.style.left = procent((d.min - laagst) / breedte); balk.style.right = procent(1 - (d.max - laagst) / breedte)
      return el('p', {}, el('b', {}, d.dag === hier.dag ? t('Vandaag') : inWoorden(d.dag, { weekday: 'long' })), weerplaat(d.beeld), el('span', { class: 'stil' }, buiten(d.min)), el('span', { class: 'reeks' }, balk), el('span', {}, buiten(d.max)))
    }))] : []))
}

// ---------- energie ----------

let periode = 'dag', energie = null
const kwh = n => n.toLocaleString(notatie(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })
/** Een rond getal voor de lijnen in de grafiek: ongeveer vier op de hele hoogte. */
function rondeStap(bereik) {
  const ruw = bereik / 4, macht = 10 ** Math.floor(Math.log10(ruw))
  return [1, 2, 5, 10].map(n => n * macht).find(n => n >= ruw)
}
function energiescherm() {
  const tegels = el('div', { class: 'tegels' }), uitleg = el('p'), vlak = el('div', { class: 'grafiek', role: 'img' }), as = el('div', { class: 'as' })
  const keuzes = [['dag', t('Dag')], ['week', t('Week')], ['maand', t('Maand')], ['prijs', t('Prijs')]].map(([id, naam]) => el('button', { class: 'glasknop', onclick: () => { periode = id; gekozen = -1; vul() }, 'data-periode': id }, naam))
  let gekozen = -1, punten = [], vorige = ''
  const tegel = (merk, naam, getal, eenheid, onder) => el('div', { class: 'kaart tegel' }, el('p', {}, ...(merk ? [el('i', { class: merk })] : []), naam), el('strong', {}, getal, el('small', {}, eenheid)), el('p', {}, onder))
  const watt = w => Math.round(Math.abs(w)).toLocaleString(notatie())

  /** De grafiek zelf: staven omhoog en omlaag vanaf de nullijn. */
  function teken(eenheid, kleur, neerkleur) {
    const top = Math.max(.1, ...punten.map(p => p.hoog)), diep = Math.max(0, ...punten.map(p => p.laag)), bereik = top + diep, stap = rondeStap(bereik)
    const lijnen = []
    for (let v = -Math.floor(diep / stap); v <= Math.floor(top / stap); v++) {
      const lijn = el('u', { class: v ? '' : 'nul' }, el('span', {}, eenheid(v * stap + 0, v === Math.floor(top / stap))))
      lijn.style.top = procent((top - v * stap) / bereik); lijnen.push(lijn)
    }
    const staaf = (soort, n, vanaf, neer) => { const s = el('i', { class: `${soort} ${neer ? 'neer' : 'op'}` }); s.style.height = procent(n / bereik); s.style[neer ? 'top' : 'bottom'] = procent(vanaf); return s }
    vlak.replaceChildren(...lijnen, el('div', { class: 'staven' }, ...punten.map((p, i) => el('div', { class: i === gekozen ? 'gekozen' : '' }, ...(p.hoog ? [staaf(kleur(p), p.hoog, diep / bereik)] : []), ...(p.laag ? [staaf(neerkleur, p.laag, top / bereik, true)] : [])))))
    as.replaceChildren(...punten.map(p => el('span', {}, p.kort)))
  }
  const prijzen = e => e?.prijs && prijsdelen(e.prijs.uren, Date.now() - verschil)
  /** Wat stroom kost vanaf nu, tot zover de prijzen bekend zijn. */
  function vulPrijs({ prijs: { munt, kaal }, tijdzone }, p) {
    const geld = n => n.toLocaleString(notatie(), munt ? { style: 'currency', currency: munt } : { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    const uurVan = ms => Number(new Date(ms).toLocaleTimeString('nl', { timeZone: tijdzone, hour: '2-digit', hourCycle: 'h23' }).slice(0, 2)), dagVan = ms => new Date(ms).toLocaleDateString('sv', { timeZone: tijdzone })
    const vanTot = (van, n = 1) => `${dagVan(van) === dagVan(p.komt[0].van) ? '' : `${t('Morgen')}, `}${t('{van} tot {tot}', { van: heelUur(uurVan(van)), tot: heelUur(uurVan(van + n * 3_600_000)) })}`
    const g = p.goedkoop
    tegels.replaceChildren(tegel('', t('Nu'), geld(p.nu), '', t('Per kWh')),
      ...(g ? [tegel('naar', t('Goedkoopste 3 uur'), geld(g.reduce((n, u) => n + u.prijs, 0) / 3), '', vanTot(g[0].van, 3))] : []), tegel('van', t('Duurste uur'), geld(p.duur.prijs), '', vanTot(p.duur.van)))
    if (punten.length !== p.komt.length) gekozen = -1 // een uur verder wijst hij een andere staaf aan
    punten = p.komt.map(u => ({ ...u, hoog: Math.max(0, u.prijs), laag: Math.max(0, -u.prijs), heel: vanTot(u.van), kort: uurVan(u.van) % 6 ? '' : heelUur(uurVan(u.van)) }))
    teken(w => geld(w), u => g?.some(x => x.van === u.van) ? 'naar' : 'van', 'naar')
    const zegt = u => `${u.heel}: ${geld(u.prijs)}`
    vlak.setAttribute('aria-label', punten.map(zegt).join('. '))
    tekst(uitleg, gekozen >= 0 ? zegt(punten[gekozen]) : kaal ? t('Per kWh, zonder belasting en kosten') : t('Per kWh, met belasting en kosten'))
  }

  function vul() {
    const duur = prijzen(energie), meter = energie && (energie.net || energie.zon || energie.dagen.some(d => d.van !== undefined || d.zon !== undefined))
    const toon = duur && !meter ? 'prijs' : periode === 'prijs' && !duur ? 'dag' : periode
    for (const k of keuzes) { k.setAttribute('aria-pressed', k.dataset.periode === toon); k.hidden = k.dataset.periode === 'prijs' ? !duur : Boolean(energie) && !meter }
    if (!energie) return tekst(uitleg, t('Laden…'))
    if (toon === 'prijs') return vulPrijs(energie, duur)
    vulMeter(energie, toon)
  }
  function vulMeter(e, periode) {
    const dagen = e.dagen.slice(periode === 'week' ? -7 : -30), vak = periode === 'dag' ? e.dagen.slice(-1) : dagen
    const som = r => vak.reduce((n, d) => n + (d[r] ?? 0), 0), had = r => e.dagen.some(d => d[r] !== undefined)
    const metNet = e.net || had('van'), metNaar = e.naar || had('naar'), metZon = e.zon || had('zon')
    // Begon het meten pas in deze periode, dan staat dat erbij: anders lijkt het verbruik te laag.
    const vandaag = e.dagen.at(-1).dag, begin = new Date(e.sinds), hier = { timeZone: e.tijdzone }, beginDag = begin.toLocaleDateString('sv', hier) // de tijdzone van het huis, niet van het apparaat
    const sinds = beginDag < vak[0].dag ? { dag: t('Vandaag'), week: t('Laatste 7 dagen'), maand: t('Laatste 30 dagen') }[periode]
      : t('Sinds {wanneer}', { wanneer: beginDag === vandaag ? klokTekst(begin.toLocaleTimeString('nl', { ...hier, hour: '2-digit', minute: '2-digit' })) : inWoorden(beginDag, { day: 'numeric', month: 'short' }) })
    tegels.replaceChildren(
      ...(metNet ? [e.w === null ? tegel('', t('Nu'), '–', '', t('Meter niet bereikbaar')) : tegel('', t('Nu'), watt(e.w), 'W', e.w < 0 ? t('Naar het net') : t('Van het net')), tegel('van', t('Van het net'), kwh(som('van')), 'kWh', sinds)] : []),
      ...(metNaar ? [tegel('naar', t('Teruggeleverd'), kwh(som('naar')), 'kWh', sinds)] : []),
      ...(metZon ? [tegel(metNet ? '' : 'naar', t('Zonnepanelen'), kwh(som('zon')), 'kWh', e.zonW === null ? sinds : t('Nu {w}', { w: `${watt(e.zonW)} W` }))] : []))
    // Zonder meter van het huis laat de grafiek de opbrengst van de panelen zien.
    const op = metNet ? 'van' : 'zon'
    punten = (periode === 'dag' ? e.uren.map((x, u) => ({ ...x, heel: t('{van} tot {tot}', { van: heelUur(u), tot: heelUur((u + 1) % 24) }), kort: u % 6 ? '' : heelUur(u) }))
      : dagen.map((d, i) => ({ ...d, heel: inWoorden(d.dag, { weekday: 'long', day: 'numeric', month: 'long' }), kort: periode === 'week' ? inWoorden(d.dag, { weekday: 'short' }) : i % 7 === 1 ? inWoorden(d.dag, { day: 'numeric', month: 'short' }) : '' })))
      .map(p => ({ ...p, hoog: p[op] ?? 0, laag: metNet ? p.naar ?? 0 : 0 }))
    teken((w, hoogste) => `${Math.abs(w).toLocaleString(notatie(), { maximumFractionDigits: 2 })}${hoogste ? ' kWh' : ''}`, () => metNet ? 'van' : 'naar', 'naar')
    const zegt = p => `${p.heel}: ${metNet ? t('{w} kWh van het net', { w: kwh(p.hoog) }) : t('{w} kWh opgewekt', { w: kwh(p.hoog) })}${metNaar ? t(', {w} terug', { w: kwh(p.laag) }) : ''}`
    const leegte = !punten.some(p => p.hoog || p.laag)
    vlak.setAttribute('aria-label', leegte ? t('Nog geen grafiek') : punten.filter(p => p.hoog || p.laag).map(zegt).join('. '))
    if (gekozen >= 0) tekst(uitleg, zegt(punten[gekozen]))
    else if (leegte) tekst(uitleg, t('De grafiek vult zich vanaf nu vanzelf.'))
    else uitleg.replaceChildren(...(metNet ? [el('i', { class: 'van' }), t('Van het net')] : [el('i', { class: 'naar' }), t('Opgewekt')]), ...(metNaar ? [el('i', { class: 'naar' }), t('Terug naar het net')] : []))
  }
  vlak.addEventListener('click', e => {
    if (!energie) return
    const r = vlak.getBoundingClientRect(), langs = (e.clientX - r.left) / r.width
    const i = Math.min(punten.length - 1, Math.max(0, Math.floor(langs * punten.length)))
    gekozen = i === gekozen ? -1 : i; vul()
  })
  const haal = async () => {
    const e = await fetch('/api/energie').then(r => r.ok ? r.json() : null).catch(() => null), nieuw = JSON.stringify(e)
    if (!e) return void (energie || tekst(uitleg, t('Het verbruik is nu niet bekend.')))
    if (nieuw !== vorige) { vorige = nieuw; energie = e; vul() }
  }
  const elke = setInterval(haal, 5000)
  kaarten.push({ id: 'stroom', bij() {}, stop: () => clearInterval(elke) })
  vul(); haal()
  return [el('div', { class: 'energie' }, tegels, el('div', { class: `kaart verloop${appie() ? ' huis' : ''}` }, ...(appie() ? [el('h1', {}, t('Energie'))] : []), el('div', { class: 'balk' }, uitleg, el('div', { class: 'acties' }, ...keuzes)), vlak, as))]
}

/** Houdt een vak bij met wat de sensoren zeggen; `maak` krijgt de delen en geeft wat erin komt. */
function sensorvak(klasse, maak) {
  const vak = el('div', { class: klasse })
  let was = ''
  const vul = () => {
    const delen = sensordelen(beeld.dingen, beeld.plaatsen, Date.now() - verschil, hier.tijd || '00:00'), vorm = JSON.stringify(delen)
    if (vorm === was) return
    was = vorm
    vak.replaceChildren(...maak(Object.fromEntries(delen.map(d => [d.soort, d])), vak))
  }
  const elke = setInterval(vul, 5000) // "4 min geleden" loopt door
  kaarten.push({ id: klasse, bij: vul, stop: () => clearInterval(elke) })
  return vak
}
const sensorpil = (d, pictogram, kleur, onclick) => el(onclick ? 'button' : 'div', { class: `pil nu${kleur ? '' : ' stil'}`, ...(onclick && { onclick }) }, kuil(eigenIcoon(d, pictogram), { kleur: kleur ?? 'rgb(var(--inkt) / .16)' }), el('span', {}, el('span', {}, d.naam), el('small', {}, d.zegt)))

/** Deuren, ramen en beweging van het hele huis: wat open staat of beweegt groot, de rest in een rustige lijst. Alleen om te zien. */
function sensorscherm(soorten = ['contact', 'beweging']) {
  const DEEL = { contact: [t('Deuren en ramen'), 'deur', SOORTKLEUR.deur, n => t('{n} open', { n }), t('Alles is dicht')], beweging: [t('Beweging'), 'beweging', SOORTKLEUR.beweging, n => t('{n} kamer|{n} kamers', { n }), t('Geen beweging')] }
  return sensorvak('sensoren', (delen, vak) => {
    const zien = soorten.map(s => delen[s]).filter(Boolean)
    vak.classList.toggle('een', zien.length < 2)
    return zien.map(({ soort, nu, rust }) => {
      const [naam, pictogram, kleur, telt, niets] = DEEL[soort]
      return el('section', {}, el('h2', {}, naam, el('small', {}, nu.length ? telt(nu.length) : niets)),
        ...(nu.length ? [el('div', { class: 'groot' }, ...nu.map(d => sensorpil(d, pictogram, kleur)))] : []),
        ...(rust.length ? [el('div', { class: 'kaart rust' }, ...rust.map(d => el('p', {}, el('b', {}, d.naam), el('span', {}, d.zegt))))] : []))
    })
  })
}
/** Eén rij onder de camera's. Steekt er een uit beeld, dan kun je hem opzij vegen. */
const strook = maak => sensorvak('strook', (delen, vak) => { const l = maak(delen); vak.classList.toggle('meer', l.length > 3); return l })

/** Hoeveel camera's er tegelijk live mogen: de server zet er voor het hele huis niet meer om. */
const LIVE = 3
let deurlijst = false
function veiligscherm() {
  const cams = vanSoort('camera'), n = cams.length, sensoren = beeld.dingen.some(d => d.soort === 'contact' || d.soort === 'beweging')
  if (!n) return [sensorscherm()]
  if (deurlijst) return [el('div', { class: 'balk' }, el('div', { class: 'acties' }, el('button', { class: 'glasknop', onclick: () => { deurlijst = false; werkBij() } }, t('Camera\'s')))), sensorscherm()]
  // Eén camera speelt meteen; van meer camera's alleen als dit scherm dat aankan. Een deurbel op batterij wacht altijd op een tik.
  const live = n === 1 || naastElkaarLive() ? cams.filter(d => !d.live).slice(0, LIVE) : []
  const beelden = vak(`cams n${Math.min(n, 5)}${n > 4 ? ' meer' : ''}`, cams.map(d => camerakaart(d, live.includes(d))))
  if (!sensoren) return [el('div', { class: 'veilig' }, beelden)]
  if (n === 1) {
    const deuren = beeld.dingen.some(d => d.soort === 'contact'), beweging = beeld.dingen.some(d => d.soort === 'beweging')
    return [el('div', { class: `veilig${deuren ? ' naastdeur' : ''}` }, beelden, ...(deuren ? [sensorscherm(['contact'])] : []),
      ...(beweging ? [strook(({ beweging: b }) => b ? [...b.nu.map(d => sensorpil(d, 'beweging', SOORTKLEUR.beweging)), ...b.rust.map(d => sensorpil(d, 'beweging'))] : [])] : []))]
  }
  if (n < 3) return [el('div', { class: 'veilig' }, beelden, sensorscherm())]
  // Hier is plek voor één rij: een enkele deur heet bij zijn naam, meer worden geteld. Een tik geeft de hele lijst.
  const alles = () => { deurlijst = true; werkBij() }
  const samen = (l, telt, zegt, pictogram, kleur) => !l?.length ? [] : [sensorpil(l.length === 1 && telt ? l[0] : { naam: telt ? telt(l.length) : t('{n} dicht', { n: l.length }), zegt }, pictogram, kleur, alles)]
  return [el('div', { class: 'veilig' }, beelden, strook(({ contact: c, beweging: b }) => [
    ...samen(c?.nu, n => t('{n} open', { n }), t('Deuren en ramen'), 'deur', SOORTKLEUR.deur),
    ...samen(c?.rust.filter(d => !d.dicht), n => t('{n} onbekend', { n }), t('Deuren en ramen'), 'deur'),
    ...samen(c?.rust.filter(d => d.dicht), null, t('Deuren en ramen'), 'deur'),
    ...(b ? b.nu.length ? samen(b.nu, n => t('{n} kamer|{n} kamers', { n }), t('Beweging'), 'beweging', SOORTKLEUR.beweging) : [sensorpil({ naam: t('Geen beweging'), zegt: t('Beweging') }, 'beweging', null, alles)] : []),
  ]))]
}

/** Vocht en CO₂ per kamer; waar je beter kunt luchten staat vooraan. Null als niets dat meet. */
function luchtvak() {
  if (!beeld.lucht?.length) return null
  const vak = el('section', { class: 'lucht', 'aria-label': t('Lucht##kamer') }), getal = (n, eenheid) => el('strong', {}, String(n), el('small', {}, eenheid))
  let was = ''
  kaarten.push({ id: 'lucht', bij() {
    const vorm = JSON.stringify(beeld.lucht)
    if (vorm === was) return
    was = vorm
    vak.replaceChildren(...[...beeld.lucht].sort((a, b) => Boolean(b.luchten) - Boolean(a.luchten)).map(k => el('div', { class: 'kaart' },
      el('p', {}, el('b', {}, k.naam), ...(k.luchten ? [el('em', {}, t('Luchten'))] : [])), el('div', {}, ...(k.vocht ? [getal(`${k.vocht}%`, t('vocht'))] : []), ...(k.co2 ? [getal(k.co2, 'ppm')] : [])))))
  } })
  return vak
}
function klimaatscherm() {
  const lucht = luchtvak()
  if (!vanSoort('klimaat').length) { lucht.classList.add('los'); return [lucht] }
  return perKamer(['klimaat'], l => {
    if (l.length === 1 && metBlad(l[0])) return klimaatblad(l[0], lucht)
    const kaart = vak('lijst', l.map(d => klimaatkaart(d, true, l.length === 1)))
    return lucht ? el('div', { class: 'naast' }, kaart, lucht) : kaart
  })
}

/** Moods als vlakken, met de schakelaars en flows eronder. */
function knoppenblad(hier) {
  const van = s => hier.filter(d => d.soort === s), met = (k, zegt) => { tekst(k.el.querySelector('small'), zegt); return k }
  const moods = van('mood').map((d, i) => met(moodpil(d, i), d.waar)), rest = [...van('schakelaar').map(schakelpil), ...van('flow').map(d => met(flowpil(d), t('Flow')))]
  return el('div', { class: 'knoppenblad' }, ...(moods.length ? [vak('sferen', moods)] : []), ...(rest.length ? [vak('drie', rest)] : []))
}

/** Het hele huis op één blad voor wie weggaat: wat open staat, en wat met één tik uit kan. Stopcontacten niet: daar kan een vriezer aan hangen. */
function vertrekscherm() {
  const blad = el('div', { class: 'sensoren' })
  let was = ''
  const rij = (naam, zegt) => el('p', {}, el('b', {}, naam), el('span', {}, zegt)), kaart = l => l.length ? [el('div', { class: 'kaart rust' }, ...l)] : []
  const nuAan = d => stand(d, d.soort === 'lamp' ? 'onoff' : 'speaker_playing')
  const allesUit = () => { for (const d of vertrekdelen(beeld.dingen).aan) { const s = d.soort === 'lamp' ? 'onoff' : 'speaker_playing'; if (nuAan(d) && d.opties[s]) zet(d, s, false) } }
  const vul = () => {
    const d = vertrekdelen(beeld.dingen), aan = d.aan.filter(nuAan), loopt = inRust('apparaten') ? beeld.apparaten ?? [] : []
    const vorm = JSON.stringify([d.open, d.onbekend, aan.map(x => x.id), d.warm, loopt, d.deuren])
    if (vorm === was) return
    was = vorm
    const over = [...d.onbekend.map(x => rij(x.naam, t('Niet na te gaan'))), ...d.warm.map(x => rij(x.naam, graden(x.waarden.target_temperature))), ...loopt.map(a => el('p', {}, el('b', {}, apparaatZin(a))))]
    const dicht = !d.deuren ? t('Geen sensoren in Homey') : d.onbekend.length ? t('Verder is alles dicht') : t('Alles is dicht')
    blad.replaceChildren(
      el('section', {}, el('h2', {}, t('Deuren en ramen'), el('small', {}, d.open.length ? t('{n} open', { n: d.open.length }) : dicht)),
        ...(d.open.length ? [el('div', { class: 'groot' }, ...d.open.map(x => el('div', { class: 'pil nu' }, kuil(eigenIcoon(x, 'deur'), { kleur: SOORTKLEUR.deur }), el('span', {}, el('span', {}, x.naam), el('small', {}, x.waar || t('Open##stand'))))))] : []), ...kaart(over)),
      el('section', {}, el('h2', {}, t('Lampen en muziek'), el('small', {}, aan.length ? t('{n} aan', { n: aan.length }) : t('Alles is uit'))),
        ...(aan.length ? [el('button', { class: 'portal', onclick: allesUit }, t('Alles uit'))] : []), ...kaart(aan.map(x => rij(x.naam, x.waar)))))
  }
  kaarten.push({ id: 'vertrek', bij: vul })
  // Een flow als "Ik ga weg" kan meer dan dit blad; hier staan alleen flows die iemand zelf heeft aangevinkt.
  const knoppen = [...vanSoort('flow').map(flowpil), ...vanSoort('mood').map(moodpil)].slice(0, 4)
  return [blad, ...(knoppen.length ? [vak('rij', knoppen)] : [])]
}
/** Voor het vertrekblad kijkt het scherm even naar het hele huis; daarna weer naar zijn eigen plek. */
let plekVoor = null
const heelHuis = () => beeld?.plaatsen.find(p => !p.ouder)?.id

/** Links de brede kaarten met de knoppen eronder, rechts de thermostaat met de capsules voor licht en geluid. */
function thuisPorselein(lijst, knoppen) {
  const klimaat = lijst.filter(k => k.el.classList.contains('putkaart')), breed = lijst.filter(k => k.el.matches('.speler, .camera'))
  const capsules = [...lijst.filter(k => k.el.classList.contains('kolomvak')), ...breed.flatMap(k => k.volume ?? [])]
  const namen = klimaat.length > 1 ? ' metnaam' : '' // bij één thermostaat is wel duidelijk welke
  if (!breed.length && klimaat.length) breed.push(klimaat.shift())
  const rij = knoppen.length ? [vak('rij', knoppen)] : [], naast = breed.length < 2 || !rij.length // met twee kaarten links is er onderaan alleen plaats voor een rij
  const rechts = [...(klimaat.length ? [vak('putten', klimaat)] : []), ...(capsules.length ? [vak('capsules', capsules)] : [])]
  const links = [...(breed.length ? [vak('breed', breed)] : []), ...(naast ? rij : [])]
  return [el('div', { class: `thuis${naast ? '' : ' metrij'}${namen}` }, ...(links.length ? [el('div', { class: 'kant' }, ...links)] : []), ...(rechts.length ? [el('div', { class: 'kant smal' }, ...rechts)] : []), ...(naast ? [] : rij))]
}

/** Eén thermostaat in Porselein: groot, met zijn standen ernaast als knoppen. */
const standenVan = d => ['thermostat_mode', 'nest_thermostat_mode'].filter(m => d.opties[m]?.keuzes?.length > 1)
const metBlad = d => porselein() && standenVan(d).length < 2 && standenVan(d).every(m => d.opties[m].keuzes.length < 5)
function klimaatblad(d0, lucht) {
  const knop = (naam, pictogram, s, waarde) => pil({ id: d0.id, naam }, '', pictogram, () => { const x = ding(d0.id); zet(x, s, s === ECO ? stand(x, s) !== true : waarde) }, (x, e) => e.setAttribute('aria-pressed', stand(x, s) === waarde))
  const standen = standenVan(d0).flatMap(m => d0.opties[m].keuzes.map(k => knop(k.naam, DOET[k.id] ?? 'klimaat', m, k.id)))
  const binnen = el('b'), buitenNu = el('b'), rij = (naam, b) => el('p', {}, naam, b)
  const meet = { id: d0.id, el: el('section', { class: 'kaart meet' }, rij(t('Binnen'), binnen), ...(weer ? [rij(t('Buiten'), buitenNu)] : [])), bij(d) {
    const w = d.waarden.measure_temperature
    tekst(binnen, Number.isFinite(w) ? graden(w) : '–'); if (weer) tekst(buitenNu, buiten(weer.graden))
  } }
  const zij = vak('standen', [...standen, ...(d0.opties[ECO] ? [knop(t('Eco'), 'blad', ECO, true)] : []), meet])
  if (lucht) zij.append(lucht)
  return el('div', { class: 'klimaatblad' }, vak('groot', [draaikaart(d0)]), zij)
}

function thuisIndeling(lijst, knoppen) {
  if (!lijst.length && !knoppen.length) return [leeg(beeld.thuisUit.length ? t('Hier staat niets, want in de instellingen is bij Startscherm bijna alles uitgezet. Onderaan vind je alles nog wel.') : t('Hier is nog niets te bedienen. Zet apparaten bij deze plek op de instelpagina van HomeyView, of kies een andere plek.'))]
  if (appie()) return thuisAppie(lijst, knoppen)
  if (porselein()) return thuisPorselein(lijst, knoppen)
  const klimaat = amethist() && lijst.find(k => k.el.classList.contains('draaikaart'))
  // De thermostaat is de grootste en staat vooraan; de rest komt ernaast, of staand eronder.
  if (klimaat) lijst = [klimaat, ...lijst.filter(k => k !== klimaat)]
  if ((lijst.length - Boolean(klimaat)) % 2) (lijst.find(k => k.el.classList.contains('camera')) ?? lijst.at(-1)).el.classList.add('breed')
  return [el('div', { class: 'thuis' }, vak(`kaarten${lijst.length < 3 ? ' weinig' : ''}${klimaat ? ` metdraai n${lijst.length}` : ''}`, lijst), ...(knoppen.length ? [vak('rij', knoppen)] : []))]
}

const SCHERM = {
  agenda: () => !document.body.classList.contains('met-agenda') ? [leeg(t('Er is nog geen agenda.')), el('button', { class: 'portal', onclick: () => { location.href = '/koppelen' } }, t('Agenda toevoegen'))] : agenda ? appie() ? agendablad() : [el('div', { class: 'agenda' }, maandkaart(), dagkaart())] : [leeg(agendaStuk ? t('De agenda is nu niet bereikbaar.') : t('Laden…'))],
  thuis() {
    const zelf = beeld.thuis.map(id => id === 'lamp' ? vanSoort('lamp').length && { soort: 'lamp' } : ding(id)).filter(Boolean)
    if (zelf.length) {
      const live = zelf.find(d => d.soort === 'camera') // één camera speelt meteen af; de andere tonen een voorbeeld
      const kaart = { lamp: lampkaart, klimaat: d => klimaatkaart(d), camera: d => camerakaart(d, d === live), speaker: speelkaart }, pil = { mood: moodpil, flow: flowpil, schakelaar: schakelpil }
      const maak = van => Object.keys(van).flatMap(s => zelf.filter(d => d.soort === s)).slice(0, 4).map((d, i) => van[d.soort](d, i))
      return thuisIndeling(maak(kaart), maak(pil))
    }
    const toont = s => beeld.thuisUit.includes(s) ? [] : vanSoort(s)
    const eerste = (s, goed = () => true) => { const l = toont(s).filter(d => d.beschikbaar); return l.find(goed) ?? l[0] }
    // Op naam, net als in de instellingen: zo toont elk scherm dezelfde, waar het ook hangt.
    const cameras = toont('camera').sort((a, b) => a.naam.localeCompare(b.naam)), camera = cameras.find(d => d.id === beeld.thuisCamera) ?? cameras.find(d => d.beschikbaar) ?? cameras[0]
    const klimaat = eerste('klimaat'), speaker = eerste('speaker', d => d.waarden.speaker_playing)
    const lijst = [toont('lamp').length && lampkaart(), klimaat && klimaatkaart(klimaat), camera && camerakaart(camera, true), speaker && speelkaart(speaker)].filter(Boolean)
    const moods = toont('mood').slice(0, 4).map(moodpil)
    return thuisIndeling(lijst, moods)
  },
  lamp: () => kleurbare() ? kleurscherm(kleurbare()) : perKamer(['lamp'], kolommen(d => lampkolom(d, d.opties.kleur && kleurring(d))), { klein: aantalAan(d => deelVan(d) > 0), acties: AANUIT, alles: true }),
  zonwering: () => perKamer(['zonwering'], kolommen(schermkolom), { acties: [[t('Open##knop'), scherm(true)], [t('Dicht##knop'), scherm(false)]], alles: true }),
  klimaat: klimaatscherm,
  speaker: () => [muziek()],
  knoppen: () => perKamer(['mood', 'schakelaar', 'flow'], knoppenblad, { klein: l => { const s = l.filter(d => d.soort === 'schakelaar'); return s.length ? aantalAan(d => stand(d, 'onoff'))(s) : '' }, acties: AANUIT, alles: true, voor: 'schakelaar' }),
  veilig: veiligscherm,
  weer: () => weer ? [weerscherm()] : [leeg(t('Het weer is nu niet bekend.'))],
  wekker: wekkerscherm,
  stroom: energiescherm,
  vertrek: () => beeld.plek?.id === heelHuis() ? vertrekscherm() : [leeg(t('Laden…'))],
  timer() {
    const rest = el('strong'), stop = el('button', { class: 'portal', onclick: () => { zetTimer(0); werkBij() } }, t('Stop')), pauze = el('button', { class: 'glasknop', onclick: pauzeer })
    const onder = el('div', { class: 'onder' }, pauze, stop)
    kaarten.push({ id: 'timer', bij() { tekst(rest, restTijd(timerRest())); onder.hidden = !timerRest(); tekst(pauze, rust ? t('Verder') : t('Pauze')) } })
    return [el('div', { class: 'timer' }, rest, el('div', {}, ...[1, 5, 10, 30].map(m => el('button', { class: 'tijd', onclick: () => erbij(m) }, t('+{n} min', { n: m })))), klankkeuze('klaar'), onder)]
  },
  plekken() {
    const vast = localStorage.getItem('plek'), anders = beeld.plek && beeld.plek.id !== vast
    const vastmaken = el('button', { class: 'portal', onclick: () => { localStorage.setItem('plek', plek); meld(t('Dit scherm hoort nu bij {naam}', { naam: beeld.plek.naam })); ga('thuis') } }, t('Vaste plek maken'))
    const plekknop = (p, klasse) => el('button', {
      class: klasse, 'aria-current': p.id === plek, onclick() { if (!beeld.plek) localStorage.setItem('plek', p.id); tab = 'thuis'; kies(p.id) },
    }, el('span', {}, p.naam), ...(p.id === vast ? [el('span', { class: 'stil' }, t('Vaste plek'))] : []))
    const laag = (links, rechts) => el('section', { class: 'laag2' }, links, el('div', {}, ...rechts))
    // Als een doorsnede van het huis: elke verdieping een rij, met haar kamers ernaast. Losse kamers staan bij het huis zelf.
    const onder = id => beeld.plaatsen.filter(p => p.ouder === id), alles = id => onder(id).flatMap(p => [p, ...alles(p.id)])
    const ids = new Set(beeld.plaatsen.map(p => p.id)), rijen = beeld.plaatsen.filter(p => !ids.has(p.ouder)).flatMap(huis => {
      const lagen = onder(huis.id).filter(p => onder(p.id).length)
      return [laag(plekknop(huis, 'etage'), onder(huis.id).filter(p => !lagen.includes(p)).map(p => plekknop(p, 'kamer'))),
        ...lagen.map(p => laag(plekknop(p, 'etage'), alles(p.id).map(k => plekknop(k, 'kamer'))))]
    })
    return [
      kop(beeld.plek ? t('Kies een plek') : t('Waar staat dit scherm?'), el('div', { class: 'acties' }, ...(anders ? [vastmaken] : []))),
      el('div', { class: 'plekken' }, ...rijen),
    ]
  },
}

const kleurbare = () => { const d = kleurlamp && ding(kleurlamp); return d?.opties.kleur && d.beschikbaar ? d : null }

/** Tijd, datum en weer links zijn elk een knop naar hun eigen scherm. */
const LOS = { wekker: 'wekker', agenda: 'agenda', weer: 'weerknop', vertrek: 'zin', timer: 'timerknop' }
function naarLos(t) {
  if (t === 'agenda') { maand = dag = ''; agenda = null; haalAgenda() }
  ga(t)
}
const gaNaar = t => LOS[t] ? naarLos(t) : ga(t)
function ga(naar) {
  if (naar === 'vertrek' && plek !== heelHuis()) { plekVoor = plek; kies(heelHuis()) }
  else if (naar !== 'vertrek' && plekVoor) { const terug = plekVoor; plekVoor = null; kies(terug) }
  if (appie()) kamer = null // daar is één kamer een blad dieper, geen keuze die blijft staan
  tab = naar; blad = false; kleurlamp = null; deurlijst = false; welke = 0; allesDicht(); opbouw = ''; werkBij()
}

/** Bouwt alleen opnieuw op als er iets bijkomt of verdwijnt; anders krijgen de bestaande kaarten hun nieuwe stand.
 * Ook als het menu dicht is: het staat onzichtbaar klaar, want pas na een tik maken en tekenen duurt op een lijstje een seconde. */
function ruimOp() { for (const k of kaarten) k.stop?.(); kaarten = [] }
function werkBij() {
  if (film) return
  const soorten = new Set((beeld?.dingen ?? []).map(d => BIJ[d.soort] ?? d.soort))
  if (beeld?.lucht?.length) soorten.add('klimaat') // ook zonder thermostaat
  if (beeld?.prijs) soorten.add('stroom') // ook zonder meter
  const tabs = Object.keys(TABS).filter(t => t === 'thuis' || soorten.has(t))
  if (tab !== 'plekken' && !LOS[tab] && !tabs.includes(tab)) tab = 'thuis'
  const kan = beeld?.bereikt && verbonden, toon = LOS[tab] && tab !== 'vertrek' ? tab : !kan ? 'weg' : !beeld.plek && tab !== 'veilig' ? 'plekken' : tab
  const speelt = toon === 'thuis' && beeld.dingen.filter(d => d.soort === 'speaker' && d.waarden.speaker_playing).map(d => d.id)
  const vorm = JSON.stringify([stijl(), toon, toon === 'vertrek' && beeld.plek.id, kamer, kleurlamp, deurlijst, Boolean(beeld?.lucht?.length), localStorage.getItem('kleurkeuze'), beeld?.thuis, beeld?.thuisUit, beeld?.thuisCamera, toon === 'agenda' && [maand, dag, agenda, agendaStuk], toon === 'weer' && [weer, hier.dag, new Date().getHours()], toon === 'wekker' && [welke, wek.lijst.length], appie() && Boolean(weer), plek, speelt, tabs, localStorage.getItem('plek'), toon === 'plekken' && [beeld.plaatsen, beeld.kanMensen], beeld?.dingen.map(d => [d.id, d.naam, d.waar, d.beschikbaar, d.opties])])
  if (vorm !== opbouw) {
    opbouw = vorm; ruimOp()
    $('vel').replaceChildren(...toon === 'weg' ? [kop(t('Geen verbinding')), leeg(t('Homey is nu niet bereikbaar. Het paneel probeert het vanzelf opnieuw; de foto\'s lopen gewoon door.'))] : (appie() && APPIE[toon] || SCHERM[toon])())
    $('dok').replaceChildren(...tabs.map(t => el('button', { 'data-tab': t, 'aria-current': t === toon, onclick: () => ga(t) }, kuil(icoon(TABS[t][1]), { kleur: TABS[t][2] }), el('span', {}, TABS[t][0]))))
    document.querySelector('.kamers [aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }
  zetIcoon($('instellen').firstElementChild, 'instellen')
  $('agendaknop').setAttribute('aria-pressed', toon === 'agenda'); $('wekkerknop').setAttribute('aria-pressed', toon === 'wekker'); $('plekknop').setAttribute('aria-pressed', toon === 'plekken')
  for (const t in LOS) $(LOS[t]).setAttribute('aria-pressed', toon === t)
  for (const k of kaarten) { k.bij(beeld?.dingen.find(d => d.id === k.id)); if (open) k.start?.() }
  zetIcoon($('timerknop').firstElementChild, 'timer'); $('timerknop').firstElementChild.hidden = Boolean(timerRest())
  tekst($('timerknop').lastElementChild, timerRest() ? restTijd(timerRest()) : '')
  $('timerknop').setAttribute('aria-label', `${t('Timer')}${timerRest() ? ` ${restTijd(timerRest())}` : ''}`)
  tekst($('pleknaam'), beeld?.plek?.naam ?? t('Kies een plek'))
  $('plek').hidden = !kan
  const regels = kan && beeld.plek ? [...zin(), [t('Ga je weg?'), 'weggaan']] : [], was = JSON.stringify(regels)
  if ($('zin').dataset.was !== was) { $('zin').dataset.was = was; $('zin').replaceChildren(...regels.map(([zegt, let_]) => el('span', { class: let_ === 'weggaan' ? let_ : let_ ? 'let' : '' }, zegt))); $('zin').hidden = !regels.length }
}

function zin() {
  const lampen = vanSoort('lamp').filter(d => d.beschikbaar), aan = lampen.filter(d => deelVan(d) > 0).length
  const meet = vanSoort('klimaat').map(d => d.waarden.measure_temperature).find(Number.isFinite)
  const deuren = vanSoort('contact').filter(d => d.beschikbaar), los = deuren.filter(d => d.waarden.alarm_contact)
  return [
    lampen.length && [aan ? t('{n} lamp aan|{n} lampen aan', { n: aan }) : t('Alle lampen uit')],
    meet !== undefined && [t('{w} binnen', { w: graden(meet) })],
    deuren.length && [(los.length > 2 ? t('{n} deuren of ramen open', { n: los.length }) : los.length ? t('{naam} open', { naam: los.map(d => d.naam).join(t(' en ')) }) : t('Alles is dicht')), los.length > 0],
  ].filter(Boolean)
}

// ---------- openen en sluiten ----------

function herstart() {
  clearTimeout(wekker)
  if (open) wekker = setTimeout(terug, film ? KIJKTIJD : TERUG)
}
/** Terug naar de foto's, maar een lopende timer blijft in beeld tot hij is afgelopen. */
function terug() {
  if (!eind) return sluit()
  if (film) filmDicht()
  if (tab !== 'timer') ga('timer')
  herstart()
}
function opent(naar = 'thuis') {
  open = true; tab = 'thuis'
  const c = achtergrond()
  $('zacht').replaceChildren(...(c ? [c] : []))
  if (LOS[naar]) naarLos(naar); else werkBij()
  document.body.classList.add('open')
  // Een dubbele tik mag niet meteen een lamp raken die onder de vinger verschijnt.
  setTimeout(() => { $('menu').inert = !open }, ONGEVOELIG)
  herstart()
}
function sluit() {
  open = false; film = null; belFilm = false; clearTimeout(belEinde); blad = false; speaker = null; kamer = null; kleurlamp = null; plekVoor = null; allesDicht(); ruimOp(); over()
  tab = 'thuis'; opbouw = ''; setTimeout(() => { if (!open) werkBij() }, 500) // na het uitfaden
  clearTimeout(wekker)
  $('menu').inert = true
  document.body.classList.remove('open')
  const vast = localStorage.getItem('plek')
  if (vast && vast !== plek) kies(vast)
}

// ---------- over alles heen: rook, timer, camera ----------

const KLEUR = ['#ff9d1c,#ff0046', '#36b37e,#1f7a55', '#25ace8,#2c45b8', '#b801d4,#5e2bb8', '#ff7f00,#b33a00', '#2f94e0,#12507f']
const staand = matchMedia('(orientation: portrait)')
/** Rondjes voor wie er thuis is. Zonder verbinding niets: een oude stand zou iemand thuis tonen die weg is. */
function mensen() {
  const lijst = verbonden && beeld.bereikt && metMensen() && beeld.mensen || []
  const vorm = JSON.stringify([lijst, staand.matches])
  if ($('mensen').dataset.vorm === vorm) return
  $('mensen').dataset.vorm = vorm
  for (const [vak, plaats] of [['mensen', staand.matches ? 4 : 6], ['wie', staand.matches ? 6 : 8]]) {
    const [toon, meer] = pasMensen(lijst, plaats)
    $(vak).replaceChildren(...toon.map(m => {
      const zegt = m.thuis === true ? m.slaapt ? t('Slaapt') : t('Thuis') : m.thuis === false ? t('Weg') : t('Onbekend')
      const rond = el('i', { kleur: `linear-gradient(135deg,${KLEUR[lijst.indexOf(m) % KLEUR.length]})` }, [...m.naam][0].toUpperCase())
      if (m.foto) rond.append(el('img', { alt: '', src: `/wie/${m.id}`, onerror: e => e.target.remove() }))
      return el('p', { 'data-stand': m.thuis === true ? m.slaapt ? 'slaapt' : 'thuis' : m.thuis === false ? 'weg' : 'onbekend', role: 'img', 'aria-label': `${m.naam}: ${zegt}` }, rond, el('b', {}, m.naam), el('small', {}, zegt))
    }), ...(meer ? [el('p', { class: 'meer' }, el('i', {}, `+${meer}`))] : []))
  }
}

const stilNu = () => isStil(stilKeuze(), hier.tijd, Date.now())
/** Het belletje in het menu: stil tot de eindtijd, of juist weer geluid. */
function toonStil() {
  const stil = stilNu()
  $('stil').hidden = !metLuidspreker()
  zetIcoon($('stil').firstChild, stil ? 'belstil' : 'bel')
  if ($('stil').getAttribute('aria-pressed') !== String(stil)) $('stil').setAttribute('aria-pressed', stil)
}
function wisselStil() {
  zetStilKeuze({ hand: anderStil(stilKeuze(), hier.tijd, Date.now()) })
  toonStil(); tips()
  meld(stilNu() ? t('Deurbel en meldingen zijn stil tot {tijd}', { tijd: klokTekst(stilKeuze().tot) }) : t('Deurbel en meldingen maken weer geluid'))
}

/** Berichten van een flow in Homey, als dit scherm ze toont. */
const teLezen = () => verbonden ? (beeld?.berichten ?? []).filter(b => inRust(b.klaar ? 'apparaten' : 'berichten')).map(b => b.klaar ? { ...b, tekst: t('{naam} is klaar', { naam: b.tekst }) } : b) : []
function berichtGezien(b) {
  beeld.berichten = beeld.berichten.filter(x => x.id !== b.id); tips()
  post('/api/gezien', { id: b.id }).catch(() => meld(t('{naam} lukte niet', { naam: t('Gezien') }))) // het volgende beeld van de server zet hem dan terug
}
/** Eén tegelijk, het nieuwste eerst: zo blijft de klok te lezen. */
function berichtkaart(b, meer, knop = t('Gezien'), doe = () => berichtGezien(b)) {
  const klik = e => { e.stopPropagation(); doe() } // anders gaat ook het menu open
  return el('article', { class: 'bericht' }, el('i', {}, icoon(b.icoon ?? (b.klaar ? 'apparaat' : 'bericht'))), el('div', {}, el('b', {}, b.tekst), el('small', {}, el('span', {}, b.om), ...(meer ? [el('span', {}, t('nog {n} bericht|nog {n} berichten', { n: meer }))] : []))),
    el('button', { onclick: klik, onkeydown: e => e.stopPropagation() }, knop))
}
/** Een scherm zonder root kan de nieuwe app niet zelf installeren: daar moet iemand op tikken. */
const appkaart = versie => berichtkaart({ icoon: 'omlaag', tekst: t('Nieuwe app voor dit scherm'), om: t('Versie {versie}', { versie }) }, 0, t('Installeren'), () => android.installeer())

let gemeld = null
/** Een nieuwe melding klinkt één keer. Niet voor wat er bij het openen al stond, en 's nachts niet. */
function meldGeluid() {
  if (!verbonden || !beeld?.bereikt) return
  const nu = [...inRust('deuren') ? langOpen(vanSoort('contact'), Date.now() - verschil).map(d => d.id) : [], ...inRust('batterijen') ? beeld.leeg : [], ...teLezen().map(b => b.id)]
  if (gemeld && nu.some(x => !gemeld.includes(x)) && !overNu && !document.body.classList.contains('nacht') && !stilNu()) speel('melding')
  gemeld = nu
}

let contact = Date.now()
/** De regels rechtsonder op het rustscherm. Zonder verbinding weten we niets, en komen ook alarmen en de deurbel niet door: dat staat er dan. */
function tips() {
  mensen(); meldGeluid()
  if (verbonden && (beeld.bereikt || !beeld.gekoppeld)) contact = Date.now()
  const b = verbonden && beeld?.bereikt ? berichten(vanSoort('contact'), beeld.leeg, Date.now() - verschil) : { deuren: [], batterijen: [] }
  const lijst = Object.entries(b).flatMap(([soort, regels]) => inRust(soort) ? regels.map(r => [soort, r]) : [])
  const loopt = verbonden && beeld?.bereikt && inRust('apparaten') ? beeld.apparaten ?? [] : []
  lijst.push(...(loopt.length > 2 ? [t('{n} apparaten bezig', { n: loopt.length })] : loopt.map(apparaatZin)).map(r => ['apparaat', r]))
  const bedompt = verbonden && beeld?.bereikt && inRust('lucht') ? (beeld.lucht ?? []).filter(k => k.luchten) : []
  lijst.push(...(bedompt.length > 2 ? [t('{n} kamers: tijd om te luchten', { n: bedompt.length })] : bedompt.map(k => t('{naam}: tijd om te luchten', { naam: k.naam }))).map(r => ['lucht', r]))
  if (Date.now() - contact > STIL) lijst.push(['los', verbonden ? t('Geen verbinding met Homey') : t('Geen verbinding met de server')])
  if (timerRest()) lijst.push(['los tijd', rust ? t('Timer op pauze, nog {tijd}', { tijd: restTijd(rust) }) : t('Timer {tijd}', { tijd: restTijd(timerRest()) })])
  if (metLuidspreker() && stilKeuze().hand && stilNu()) lijst.push(['los dempt', t('Stil tot {tijd}', { tijd: klokTekst(stilKeuze().tot) })])
  if (wek.snooze) lijst.push(['los bel', t('De wekker gaat om {tijd} weer af', { tijd: klokTekst(wek.snooze.tijd) })])
  if ((metWekker() || wek.snooze) && !klank.wekker.flow && (!metLuidspreker() || !luid() || !magKlinken())) lijst.push(['los bel', !metLuidspreker() ? t('De wekker heeft geen geluid: kies er een flow bij') : luid() ? t('Tik op het scherm, anders heeft de wekker geen geluid') : t('Het volume staat op nul: de wekker geeft geen geluid')])
  const [brief, ...rest] = teLezen(), om = brief && hier.tijd && klokTekst(schuifTijd(hier.tijd, Math.floor(brief.op / 60_000) - Math.floor((Date.now() - verschil) / 60_000)))
  const app = !brief && werktZichBij() && globalThis.android?.nieuweApp?.()
  const vorm = JSON.stringify([lijst, brief?.id, om, rest.length, app])
  if ($('tips').dataset.vorm === vorm) return
  $('tips').dataset.vorm = vorm
  $('tips').classList.toggle('metbericht', Boolean(brief || app))
  $('tips').replaceChildren(...lijst.map(([soort, r]) => el('p', { class: soort }, icoon({ deuren: 'deur', batterijen: 'batterij', apparaat: 'apparaat', lucht: 'lucht', los: 'los', 'los bel': 'bel', 'los dempt': 'belstil', 'los tijd': 'timer' }[soort]), r)), ...(brief ? [berichtkaart({ ...brief, om: om || '' }, rest.length)] : app ? [appkaart(app)] : []))
}

let belNr = 0, belEinde = null
/** Er wordt aangebeld: de camera komt vanzelf in beeld en gaat vanzelf weer weg. */
function belt() {
  const bel = beeld.bel, d = bel && (beeld.dingen.find(x => x.id === bel.id) ?? bel.ding) // de deurbel hoeft niet in het menu te staan
  if (!d || bel.nr === belNr) return
  belNr = bel.nr
  if (!metDeurbel()) return
  belFilm = true
  if (!stilNu()) speel('bel')
  if (film?.id !== d.id) overNu = '' // ook als er al een andere camera open stond
  film = d
  clearTimeout(belEinde); belEinde = setTimeout(filmDicht, BELTIJD)
  herstart()
}
function filmDicht() { clearTimeout(belEinde); belFilm = false; film = null; over(); werkBij(); herstart() }

let film = null, belFilm = false, stopFilm = null, eind = Number(localStorage.getItem('timer')) || 0, gaatAf = '', stil = null, gezien = new Set(), overNu = '', piep = null

function over() {
  const alarm = (beeld?.dingen ?? []).filter(d => d.soort === 'rook').flatMap(d => Object.keys(ALARM).filter(c => d.waarden[c]).map(c => ({ id: `${d.id} ${c}`, wat: ALARM[c], d })))
  gezien = new Set([...gezien].filter(id => alarm.some(a => a.id === id)))
  const nieuw = alarm.filter(a => !gezien.has(a.id))
  const wat = nieuw.length ? `alarm ${nieuw.map(a => a.id)}` : gaatAf || (film ? `film ${film.id}${belFilm ? ' bel' : ''}` : '')
  if (wat === overNu) return
  overNu = wat
  // Een camera die iemand zelf opende staat al in beeld. Is het voorbij, dan gaat de andere app weer open.
  if (!wat) globalThis.android?.terug?.()
  else if (!film || belFilm) globalThis.android?.naarVoren?.()
  if (film) { ruimOp(); opbouw = '' } // niet twee keer beeld van dezelfde camera ophalen
  stopFilm?.(); stopFilm = null
  if (piep) stilte()
  clearInterval(piep); clearTimeout(stil); piep = null
  const o = $('over'), dicht = (t, fn) => el('button', { class: 'weg-ermee', onclick: e => { e.stopPropagation(); fn(); over(); werkBij(); herstart() } }, t)
  o.className = wat.split(' ')[0]
  o.hidden = !wat
  if (nieuw.length) {
    film = null; belFilm = false; clearTimeout(belEinde)
    o.replaceChildren(el('strong', { role: 'alert' }, [...new Set(nieuw.map(a => a.wat))].map((w, i) => i ? w.toLowerCase() : w).join(t(' en '))), el('p', {}, [...new Set(nieuw.map(({ d }) => d.waar ? `${d.naam}, ${d.waar}` : d.naam))].join(t(' en '))), dicht(t('Melding sluiten'), () => nieuw.forEach(a => gezien.add(a.id))))
    // Altijd op volle sterkte, en na een tijd stil: is er niemand thuis, dan hebben alleen de buren er last van.
    speel('alarm', true); piep = setInterval(() => speel('alarm', true), 2000)
    stil = setTimeout(() => { clearInterval(piep); stilte() }, KLINKT.wekker)
  } else if (gaatAf) {
    const wekt = gaatAf === 'wekker', [cijfers, dagdeel] = (wekt ? klokTekst(klinkt.tijd) : '').split(' ')
    o.replaceChildren(el('strong', { role: 'alert' }, ...(wekt ? [cijfers, ...(dagdeel ? [' ', el('small', {}, dagdeel)] : [])] : [t('Tijd is om')])), klankregel, ...(wekt ? [dicht(t('Nog {n} minuten', { n: SNOOZE }), snooze)] : []), dicht(wekt ? t('Stop') : t('Klaar'), () => { gaatAf = ''; klankStop() }))
    // Met een flow piept het scherm alleen zolang die nog niet gestart is.
    const soort = gaatAf
    geluid(); if (!klank[soort].flow) speel(soort)
    piep = setInterval(() => { if (!klinkt?.loopt) speel(soort) }, 2000)
    // Is er niemand thuis, dan komen na de wekker de foto's terug; anders zou hij morgen niet meer afgaan.
    stil = setTimeout(() => { clearInterval(piep); klankStop(); if (wekt) { gaatAf = ''; over(); werkBij() } }, KLINKT[gaatAf] - (Date.now() - (klinkt?.sinds ?? Date.now())))
  } else if (film) speelAf(film, o)
  else o.replaceChildren()
}

/** Op pauze is `eind` nul en staat in `rust` wat er nog over is; `duur` is de hele tijd. Bewaard op het scherm: de instellingen openen of herladen mag een timer niet wissen. */
let { rust = 0, duur = 0 } = JSON.parse(localStorage.getItem('timerstand')) ?? {}
const timerRest = () => rust || (eind && Math.max(1, eind - Date.now())) // tot hij echt afgaat is hij niet klaar
function zetTimer(rest, opPauze = false) {
  duur = rest && Math.max(timerRest() && duur, rest)
  eind = opPauze ? 0 : rest && Date.now() + rest; rust = opPauze ? rest : 0
  localStorage.setItem('timer', eind); localStorage.setItem('timerstand', JSON.stringify({ rust, duur }))
}
function erbij(m) { zetTimer(timerRest() + m * 60_000, rust > 0); geluid(); werkBij() }
function pauzeer() { zetTimer(timerRest(), !rust); geluid(); werkBij() }

/** De wekkers van dit scherm; `welke` staat open. Alles wordt meteen bewaard, want het menu sluit vanzelf. */
let wek = leesWekkers(JSON.parse(localStorage.getItem('wekker'))), welke = 0, hier = { dag: '', tijd: '' }, weer = null, donkerBuiten = false
const metWekker = () => wek.lijst.some(w => w.aan)
function bewaarWekkers(nieuw) { wek = { ...wek, ...nieuw }; localStorage.setItem('wekker', JSON.stringify(wek)) }
/** Een tijd die vandaag al voorbij is, geldt pas morgen. */
function zetWekker(nieuw, nr = welke) {
  const w = { ...wek.lijst[nr], ...nieuw }
  w.klaar = hier.tijd >= w.tijd ? hier.dag : ''
  bewaarWekkers({ lijst: wek.lijst.map((x, i) => i === nr ? w : x) }); geluid(); werkBij()
}
const wisWekker = nr => bewaarWekkers(leesWekkers({ ...wek, lijst: wek.lijst.filter((_, i) => i !== nr) }))
/** Per scherm: welke flow het geluid geeft bij de wekker en bij de timer, en welke het weer stopt. */
const klank = { wekker: {}, klaar: {}, ...JSON.parse(localStorage.getItem('klank')) }
const klankregel = el('p'), wachtKlank = () => new Promise(klaar => setTimeout(klaar, 5000))
let klinkt = null, klankrij = Promise.resolve()
const startFlow = f => () => post('/api/opdracht', { id: f.id, plek: f.plek })
const SNOOZE = 10, KLINKT = { wekker: 10 * 60_000, klaar: 60_000 }
/** Staat ook op het scherm bewaard: na herladen moet de muziek nog te stoppen zijn. */
const onthoud = k => k ? localStorage.setItem('klinkt', JSON.stringify(k)) : localStorage.removeItem('klinkt')
/** Wekker of timer gaat af. De flow blijft geprobeerd worden tot hij start of iemand hem stopt. */
function gaAf(soort) {
  klankStop()
  if (soort === 'wekker') bewaarWekkers({ snooze: null })
  klinkt = { soort, loopt: false, sinds: Date.now(), tijd: hier.tijd }
  klink()
}
function klink() {
  const dit = klinkt, { soort } = dit, { flow } = klank[soort], naam = soort === 'wekker' ? t('Wekker') : ''
  gaatAf = soort; tekst(klankregel, naam); onthoud(dit)
  if (flow && !dit.loopt) klankrij = klankrij.then(() => houVol(startFlow(flow), () => klinkt === dit, wachtKlank, () => tekst(klankregel, t('Geen geluid: de flow {naam} start niet', { naam: flow.naam }))))
    .then(goed => { dit.loopt = goed; if (goed && klinkt === dit) { tekst(klankregel, naam); onthoud(dit) } })
  over()
}
/** In dezelfde rij als het starten: anders begint de muziek alsnog nadat hij is stopgezet. */
function klankStop() {
  const dit = klinkt, naStop = dit && klank[dit.soort].naStop
  klinkt = null
  if (!naStop) return dit && onthoud()
  onthoud({ ...dit, stopt: true })
  let nog = 5
  klankrij = klankrij.then(() => houVol(startFlow(naStop), () => nog-- > 0, wachtKlank)).then(goed => { if (!klinkt) onthoud(); if (!goed) meld(t('{naam} lukte niet', { naam: naStop.naam })) })
}
function snooze() {
  bewaarWekkers({ snooze: { om: Date.now() + SNOOZE * 60_000, tijd: schuifTijd(hier.tijd, SNOOZE) } })
  gaatAf = ''; klankStop(); tips()
}
/** Na herladen: ga verder waar hij was, of stop de muziek als het intussen te lang duurt. */
function klinkVerder() {
  klinkt = JSON.parse(localStorage.getItem('klinkt'))
  if (!klinkt) return
  if (klinkt.stopt || Date.now() - klinkt.sinds >= KLINKT[klinkt.soort]) klankStop()
  else klink()
}
/** Elke seconde, met dag en tijd in de tijdzone van de server. */
export function tikMenu(dag, tijd, nieuwWeer, zon) {
  if (!hier.tijd) setTimeout(tips) // een bericht dat er al stond krijgt nu zijn tijd
  hier = { dag, tijd }; weer = nieuwWeer; donkerBuiten = zon ? Date.now() < zon.op || Date.now() > zon.onder : weer?.beeld === 'maan'
  const na = laatAfgaan(wek.lijst, dag, tijd)
  if (na) { bewaarWekkers({ lijst: na }); gaAf('wekker') }
  else if (wek.snooze && Date.now() >= wek.snooze.om) {
    if (snoozeGaat(wek.snooze, Date.now())) gaAf('wekker')
    else bewaarWekkers({ snooze: null })
  }
  toonStil()
  const donker = !document.body.classList.contains('dag'), kunst = $('weerkunst')
  kunst.hidden = !porselein() || !weer
  if (!kunst.hidden && kunst.getAttribute('src') !== weerkunst(weer.beeld, donker)) kunst.src = weerkunst(weer.beeld, donker)
  $('zonmaan').setAttribute('aria-checked', donker)
  if (LOS[tab]) werkBij()
}
export const rustig = () => !open && !overNu && !eind

function speelAf(d, o) {
  const video = el('video', { playsinline: '', autoplay: '', disableremoteplayback: '' }), uitleg = el('div', { class: 'uitleg' }, t('Verbinden…'))
  const live = el('b', { hidden: '' }, t('Live'))
  video.addEventListener('playing', () => { uitleg.hidden = true; live.hidden = false })
  o.replaceChildren(video, uitleg, el('p', { class: 'titel' }, d.naam, live), ...(belFilm ? [el('p', { class: 'belt', role: 'alert' }, icoon('bel'), t('Er wordt aangebeld'))] : []), knop('kruis', t('Sluiten'), e => { e.stopPropagation(); filmDicht() }, 'rond sluit'))
  stopFilm = verbind(d, video, () => {
    uitleg.hidden = false; live.hidden = true
    uitleg.replaceChildren(el('p', {}, t('Geen beeld van deze camera')), el('button', { class: 'weg-ermee', onclick: () => { overNu = ''; over(); herstart() } }, t('Opnieuw proberen')))
  })
}

/** Haalt live beeld op. Geeft een functie die alles weer sluit; `mis` wordt hoogstens één keer aangeroepen. */
function verbind(d, video, mis) {
  let pc = null, dood = false, bijhouden
  const stop = () => {
    if (dood) return
    dood = true
    clearTimeout(wacht); clearInterval(bijhouden); pc?.close()
    video.style.opacity = 0; video.srcObject = null; video.removeAttribute('src'); video.load() // anders blijft de server beeld sturen
  }
  const fout = () => { if (!dood) { stop(); mis() } }
  const wacht = setTimeout(fout, GEEN_BEELD)
  video.muted = true
  video.style.opacity = 0 // een WebView toont anders zijn eigen grote afspeelknop tot er beeld is
  video.addEventListener('playing', () => { clearTimeout(wacht); video.style.opacity = '' })
  video.addEventListener('error', fout)
  video.addEventListener('ended', fout)
  if (!d.live) {
    video.src = `/camera/${d.id}`
    // De speler bewaart zelf een paar seconden en haalt die nooit in. Iets sneller spelen houdt het beeld bij de tijd.
    bijhouden = setInterval(() => { if (video.buffered.length) video.playbackRate = video.buffered.end(video.buffered.length - 1) - video.currentTime > ACHTERSTAND ? 1.25 : 1 }, 250)
    return stop
  }
  ;(async () => {
    pc = new RTCPeerConnection()
    // Volgorde geluid, beeld, gegevens: sommige deurbellen weigeren een andere.
    pc.addTransceiver('audio', { direction: 'recvonly' })
    pc.addTransceiver('video', { direction: 'recvonly' })
    pc.createDataChannel('gegevens')
    pc.ontrack = e => { video.srcObject = e.streams[0] ?? new MediaStream([e.track]) }
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') fout() }
    await pc.setLocalDescription()
    await new Promise(klaar => { pc.onicegatheringstatechange = () => pc.iceGatheringState === 'complete' && klaar(); setTimeout(klaar, 2000) })
    if (dood) return
    const { antwoord } = await post('/api/video', { id: d.id, offer: pc.localDescription.sdp })
    if (!dood) await pc.setRemoteDescription({ type: 'answer', sdp: antwoord })
  })().catch(fout)
  return stop
}

// ---------- vegen ----------

/** Opzij vegen gaat naar het volgende scherm of, in de agenda, de volgende maand. Opzij vegen over een foto geeft de volgende foto; het menu opent alleen met een tik. */
function vegen(volgendeFoto) {
  const vel = $('vel'), rustig = matchMedia('(prefers-reduced-motion: reduce)')
  let veeg = null, net = false
  const doel = stap => {
    if (tab === 'agenda') return agenda && (() => appie() ? bladerAgenda(stap) : bladerNaar(schuifMaand(maand, stap)))
    const tabs = [...$('dok').children].map(b => b.dataset.tab), i = tabs.indexOf(tab)
    return i >= 0 && tabs[i + stap] && (() => ga(tabs[i + stap]))
  }
  const speel = (van, naar, duur) => { if (!rustig.matches) vel.animate([van, naar], { duration: duur, easing: 'ease-out' }) }
  document.addEventListener('pointerdown', e => {
    // Wat zelf opzij schuift, houdt zijn eigen beweging.
    veeg = e.button || overNu || (open && (!vel.contains(e.target) || e.target.closest('.kamers, .meer, .blad, .wiel, .baan, .schijf'))) ? null : { id: e.pointerId, x: e.clientX, y: e.clientY, bezig: false }
  })
  document.addEventListener('pointermove', e => {
    if (veeg?.id !== e.pointerId) return
    const dx = e.clientX - veeg.x, dy = e.clientY - veeg.y
    if (!open) { veeg.bezig ||= Math.hypot(dx, dy) > 60; return }
    if (!veeg.bezig) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 12) return
      if (Math.abs(dx) < Math.abs(dy) * 1.5) { veeg = null; return }
      veeg.bezig = true
    }
    vel.style.transform = `translateX(${doel(dx < 0 ? 1 : -1) ? dx : dx / 5}px)`
  })
  const los = e => {
    if (veeg?.id !== e.pointerId) return
    const { bezig, x } = veeg, dx = e.clientX - x, kant = dx < 0 ? 1 : -1, verder = open && doel(kant)
    veeg = null
    if (!bezig) return
    net = true; setTimeout(() => { net = false }, 50) // de klik die een muis hierna nog geeft telt niet
    if (!open) { if (e.type === 'pointerup' && Math.abs(dx) > 60) volgendeFoto(); return }
    const was = vel.style.transform
    vel.style.transform = ''
    if (e.type !== 'pointerup' || !verder || Math.abs(dx) < vel.clientWidth * .12) return speel({ transform: was }, { transform: 'none' }, 160)
    verder()
    speel({ transform: `translateX(${kant * 30}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }, 220)
  }
  document.addEventListener('pointerup', los)
  document.addEventListener('pointercancel', los)
  document.addEventListener('click', e => { if (net) { e.stopPropagation(); e.preventDefault() } }, true)
}

// ---------- verbinding ----------

/** Is er al een tijd niemand bij dit scherm? Zonder verbinding weten we dat niet, en blijft het aan. */
let aangeraakt = Date.now()
export function niemandHier() {
  if (!verbonden || !beeld?.bereikt || open || overNu) return false
  const { na, sensoren, camera } = dimKeuze(), nu = Date.now()
  return isVerlaten(na, samenZien([...(sensoren.length ? [beeld.iemand && { ...beeld.iemand, op: beeld.iemand.op + verschil }] : []), ...(camera ? [cameraZiet(nu)] : [])]), aangeraakt, nu)
}

let bron = null, verbonden = false, hart = null, verschil = 0

function kies(nieuw) { plek = nieuw; volg() }
/** Wat dit scherm zelf koos voor Thuis gaat voor. */
const pasThuis = () => { const { thuisUit, thuisCamera } = vanScherm(); return { ...(thuisUit && { thuisUit }), ...(thuisCamera && { thuisCamera }) } }
function volg() {
  bron?.close(); clearTimeout(hart)
  const leeft = () => { clearTimeout(hart); hart = setTimeout(() => { verbonden = false; werkBij(); volg() }, STIL) }
  const deze = bron = new EventSource(`/api/huis?${new URLSearchParams({ ...(plek && { plek }), ...(metMensen() && { mensen: '' }), ...(metBeweging() && { beweging: '' }), ...(dimKeuze().na && dimKeuze().sensoren.length && { bij: dimKeuze().sensoren.join() }) })}`)
  leeft()
  deze.addEventListener('hart', leeft)
  deze.onmessage = e => { beeld = { ...JSON.parse(e.data), ...pasThuis() }; verschil = Date.now() - beeld.nu; verbonden = true; leeft(); belt(); werkBij(); over(); tips() }
  deze.onerror = () => {
    verbonden = false; werkBij(); tips()
    if (deze.readyState === EventSource.CLOSED) setTimeout(() => { if (bron === deze) volg() }, 10_000)
  }
}

/** Licht en donker wisselen in Porselein: het andere uiterlijk groeit als een cirkel uit de schuif. Dat is een kopie; het echte menu wisselt pas als de kopie alles bedekt. */
let wisselt = false
function lichtWissel(klaar) {
  if (wisselt) return
  const schuifje = $('zonmaan'), straal = Math.hypot(innerWidth, innerHeight), naarDonker = document.body.classList.contains('dag'), h = schuifje.offsetHeight
  if (!schuifje.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return klaar()
  const r = schuifje.getBoundingClientRect(), x = naarDonker ? r.right - h / 2 : r.left + h / 2, y = r.top + h / 2
  const echt = ['zacht', 'klok', 'onder', 'menu'].map($), kopie = el('div', { class: document.body.className, 'aria-hidden': 'true' }, ...echt.map(e => e.cloneNode(true)))
  kopie.classList.toggle('dag', !naarDonker); kopie.id = 'kopie'; kopie.inert = wisselt = true
  const kunst = kopie.querySelector('#weerkunst')
  if (weer) kunst.src = weerkunst(weer.beeld, naarDonker)
  document.body.append(kopie)
  echt.forEach((e, i) => { const van = e.querySelectorAll('*'), naar = kopie.children[i].querySelectorAll('*'); van.forEach((v, j) => { if (v.scrollLeft) naar[j].scrollLeft = v.scrollLeft; if (v.scrollTop) naar[j].scrollTop = v.scrollTop }) })
  const weg = () => { klaar(); kopie.remove(); wisselt = false }
  kopie.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${straal}px at ${x}px ${y}px)` }], { duration: 650, easing: 'ease-in', fill: 'forwards' }).finished.then(weg, weg)
}

export function startMenu(maakAchtergrond, volgendeFoto, wissel) {
  zetCamera(); globalThis.android?.blijf?.(metAchtergrond())
  achtergrond = maakAchtergrond
  vegen(volgendeFoto)
  schuiftZelf($('vel'))
  document.addEventListener('click', e => {
    if (!open) { if (!overNu) opent(e.target.closest?.('#datum') ? 'agenda' : e.target.closest?.('#weer') ? 'weer' : e.target.closest?.('#klok') ? 'wekker' : 'thuis') } else if (e.target.id === 'menu') sluit()
  })
  document.addEventListener('keydown', e => {
    if (!open && !overNu && (e.key === 'Enter' || e.key === ' ')) opent()
    else if (open && e.key === 'Escape') sluit()
  })
  for (const s of ['pointerdown', 'pointermove', 'keydown', 'change']) document.addEventListener(s, herstart, { passive: true })
  document.addEventListener('pointerdown', () => { if (eind || metWekker()) geluid() }, { passive: true }) // na herladen mag geluid pas weer na een tik
  new MutationObserver(l => { if (appie() && l.some(m => [...m.addedNodes].some(n => n.nodeType === 1))) glazen() }).observe($('vel'), { childList: true, subtree: true })
  new ResizeObserver(() => { if (appie()) glazen() }).observe($('vel'))
  for (const s of ['pointerdown', 'keydown']) document.addEventListener(s, () => { aangeraakt = Date.now() }, { passive: true })
  document.addEventListener('contextmenu', e => e.preventDefault()) // lang indrukken op Android
  // Is dit geen beheeradres, dan vraagt de server eerst de pincode. Zonder verbinding blijft het menu staan.
  $('stil').addEventListener('click', wisselStil)
  $('instellen').addEventListener('click', () => fetch('/api/koppelen').then(() => { location.href = '/instellingen?scherm' }, () => {}))
  for (const t in LOS) $(LOS[t]).addEventListener('click', () => tab === t ? ga('thuis') : naarLos(t))
  if (metWekker()) geluid() // lukt alleen als de browser geluid zonder tik toestaat; anders staat het bij de tips
  setInterval(tips, 10_000)
  // Wie bij de deurbel het scherm aanraakt, wil langer kijken.
  $('over').addEventListener('pointerdown', () => { if (belFilm) { clearTimeout(belEinde); belEinde = setTimeout(filmDicht, 4 * BELTIJD) } })
  for (const id of ['plek', 'plekknop']) $(id).addEventListener('click', () => ga(tab === 'plekken' ? 'thuis' : 'plekken'))
  for (const t of ['agenda', 'wekker']) $(`${t}knop`).addEventListener('click', () => $(LOS[t]).click())
  $('zonmaan').addEventListener('click', () => lichtWissel(wissel))
  setInterval(() => {
    if (!eind && tab !== 'speaker' && !(open && porselein() && tab === 'thuis')) return // daar loopt een nummer
    if (eind && Date.now() >= eind && !gaatAf) { zetTimer(0); gaAf('klaar') }
    werkBij(); tips()
  }, 500)
  kies(localStorage.getItem('plek'))
  klinkVerder()
}

// Het thema Appie (appie.js) bouwt zijn eigen schermen met dezelfde onderdelen.
/** Alles opnieuw opbouwen, als er in Appie iets anders open staat. */
const opnieuw = () => { opbouw = ''; werkBij() }
const kiesKamer = id => { kamer = id; opnieuw() }
const kiesSpeaker = id => { speaker = id; opnieuw() }
export { AANUIT, agenda, agendaStuk, bladerNaar, dag, deelVan, kamer, kiesDag, kiesKamer, kleurbare, kleurring, kleurscherm, lampkolom, maand, scherm, schermkolom, schakel, start, beeld, bewaarWekkers, buiten, camerakaart, dagnaam, ding, DOET, donkerBuiten, duur, ECO, eigenIcoon, el, erbij, gaNaar, graden, hier, hoes, icoon, inWoorden, kaarten, kiesSpeaker, klankvelden, knop, kortUur, LIVE, meld, muziek, opnieuw, pauzeer, procent, rust, sensorvak, speaker, spelerknoppen, stand, standenVan, standknoppen, tekst, timerRest, vak, vanSoort, veegtGraden, wat, weer, weerplaat, wek, wekdagen, WEEK, wisWekker, zet, zetTimer, zetWekker }
