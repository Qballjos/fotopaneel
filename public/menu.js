import { alsDeel, anderStil, berichten, houVol, inRust, isBleek, isStil, kleurVan, lampDeel, langOpen, maandrooster, metMensen, opWiel, pasMensen, restTijd, schermkleur, schuifDag, schuifMaand, schuifTijd, snoozeGaat, speeltijd, stilKeuze, vanDeel, vanScherm, vanWiel, wanneer, wekkerGaat, zetStilKeuze } from '/regels.js'
import { geluid, klinkt as magKlinken, luid, metLuidspreker, speel, stilte } from '/piep.js'
import { schuif, schuiftZelf } from '/schuif.js'

const TERUG = 30_000, ONGEVOELIG = 400, KIJKTIJD = 5 * 60_000, GEEN_BEELD = 25_000, STIL = 60_000, BELTIJD = 30_000, PLAATJE = 10_000, ACHTERSTAND = 1
const $ = id => document.getElementById(id)
const mooi = new Intl.NumberFormat('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const graden = g => `${mooi.format(g)}°`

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
const icoon = naam => el('img', { src: `/iconen/${naam}.svg`, alt: '' })
/** Het icoon dat dit apparaat in Homey heeft, in het wit; lukt dat niet, dan het gewone icoon. */
const eigenIcoon = (d, naam) => d.icoon ? el('img', { class: 'eigen', src: d.icoon, alt: '', onerror: e => { if (e.target.classList.contains('eigen')) { e.target.className = ''; e.target.src = `/iconen/${naam}.svg` } } }) : icoon(naam)
const knop = (naam, label, onclick, soort = 'rond') => el('button', { class: soort, 'aria-label': label, onclick }, icoon(naam))
const tekst = (e, t) => { if (e.textContent !== t) e.textContent = t }

const TABS = {
  thuis: ['Thuis', 'huis', 'linear-gradient(#5b5d70,#3b3d4a)'],
  lamp: ['Lampen', 'lamp', 'linear-gradient(#ffb020,#f07f00)'],
  zonwering: ['Zonwering', 'zonwering', 'linear-gradient(#2f94e0,#1b5fa8)'],
  klimaat: ['Klimaat', 'klimaat', 'linear-gradient(#ff8a3c,#f4511e)'],
  camera: ['Camera\'s', 'camera', 'linear-gradient(#247bd2,#25ace8)'],
  speaker: ['Muziek', 'speaker', 'linear-gradient(#8a4be0,#5e2bb8)'],
  schakelaar: ['Schakelaars', 'schakelaar', 'linear-gradient(#36b37e,#1f7a55)'],
  mood: ['Moods', 'mood', 'linear-gradient(35deg,#b801d4,#ff0046)'],
  flow: ['Flows', 'flow', 'linear-gradient(#4a6cf0,#2c45b8)'],
  stroom: ['Energie', 'stroom', 'linear-gradient(#f2b830,#d98a00)'],
  timer: ['Timer', 'timer', 'linear-gradient(#5c5c5e,#3c3c3e)'],
}
const ALARM = { alarm_smoke: 'Rook', alarm_co: 'Koolmonoxide', alarm_heat: 'Hitte', alarm_water: 'Waterlek' }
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
    meld(`${d.naam} reageert niet`)
    laatLos()
  }
}
const start = (d, klaar) => post('/api/opdracht', { id: d.id }).then(() => meld(klaar), () => meld(`${d.naam} lukte niet`))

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
 */
function perKamer(soort, inhoud, { klein, acties = [], alles } = {}) {
  const dingen = vanSoort(soort), rest = dingen.filter(d => !beeld.plaatsen.some(p => p.id === d.zone)), kleur = TABS[soort][2]
  const groepen = [...beeld.plaatsen.map(p => [p.id, p.naam, dingen.filter(d => d.zone === p.id)]), ['', 'Overig', rest]].filter(g => g[2].length)
  const met = groepen.length > 1 || beeld.plaatsen.some(p => p.ouder === plek)
  const alle = ['alles', 'Alles', dingen], rij = alles && groepen.length > 1 ? [alle, ...groepen] : groepen
  const [gekozen, naam, hier] = met ? rij.find(g => g[0] === kamer) ?? rij[0] : alle
  const vers = l => l.map(d => ding(d.id)).filter(d => d?.beschikbaar)
  // Een zonnescherm draai je niet blind uit: dat gaat alleen met zijn eigen knoppen.
  const samen = hier.filter(d => !d.scherm)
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
const aantalAan = aan => l => { const n = l.filter(aan).length; return n ? `${n} aan` : 'Uit' }
const schakel = aan => d => { if (d.opties.onoff && Boolean(stand(d, 'onoff')) !== aan) zet(d, 'onoff', aan) }
const AANUIT = [['Aan', schakel(true)], ['Uit', schakel(false)]]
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

function kolom(d0, { soort = '', pictogram, deel, zeg, bij, tik, sleepbaar, ring }) {
  const vul = el('div', { class: 'vul' }), cijfer = el('b')
  const vlak = el('div', { class: `kolom ${soort}`, tabindex: 0, role: sleepbaar ? 'slider' : 'button', 'aria-label': d0.naam, ...(sleepbaar && { 'aria-valuemin': 0, 'aria-valuemax': 100 }) }, vul, cijfer, ...(ring ? [] : [eigenIcoon(d0, pictogram)]))
  const nu = () => ding(d0.id) ?? d0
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
      const w = deel(d), t = d.beschikbaar ? zeg(d, w) : 'Weg'
      vul.style.transform = `translateY(${(soort === 'scherm' ? -w : 1 - w) * 100}%)`
      vul.hidden = soort === 'scherm' ? w >= 1 : w <= 0
      tekst(cijfer, t)
      vlak.classList.toggle('weg', !d.beschikbaar)
      if (ring) ring.disabled = !d.beschikbaar
      if (d.opties.kleur) {
        const k = kleurNu(d), rgb = k && schermkleur(k)
        if (rgb) vlak.style.setProperty('--lamp', `linear-gradient(rgb(${rgb}), rgb(${rgb.map(x => Math.round(x * .85))}))`); else vlak.style.removeProperty('--lamp')
        const bleek = Boolean(rgb) && isBleek(rgb) && w > 0
        vlak.classList.toggle('bleek', bleek)
        vlak.classList.toggle('vol', bleek && w > .88) // dan ligt ook het cijfer op de vulling
      }
      if (sleepbaar) { vlak.setAttribute('aria-valuenow', Math.round(w * 100)); vlak.setAttribute('aria-valuetext', t) }
      else vlak.setAttribute('aria-pressed', w > 0)
    },
  }
}

const procent = w => `${Math.round(w * 100)}%`
const lampkolom = (d, ring) => kolom(d, {
  ring, pictogram: 'lamp', deel: deelVan, sleepbaar: Boolean(d.opties.dim),
  zeg: (x, w) => !w ? 'Uit' : x.opties.dim ? procent(w) : 'Aan',
  bij: zetLamp, tik: x => x.opties.onoff && zet(x, 'onoff', !stand(x, 'onoff')),
})

// ---------- lampkleur ----------

let kleurlamp = null // de lamp waarvan de kleuren open staan
const kleurNu = d => eigen.get(sleutel(d, 'kleur')) ?? kleurVan(d.opties, d.waarden)
const STALEN = [['Rood', 0, .95], ['Oranje', .06, .9], ['Geel', .125, .85], ['Limoen', .2, .8], ['Groen', .35, .8], ['Turquoise', .46, .8], ['Lichtblauw', .56, .85], ['Blauw', .63, .95], ['Violet', .71, .8], ['Paars', .79, .85], ['Roze', .91, .8], ['Zachtroze', .96, .45]]
const kleurring = d => el('button', { class: `ring${d.opties.kleur.tint ? '' : ' wit'}`, 'aria-label': `Kleur van ${d.naam}`, onclick: () => { kleurlamp = d.id; werkBij() } }, eigenIcoon(d, 'lamp'))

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
  const punt = el('i'), wiel = el('div', { class: 'wiel', role: 'slider', tabindex: 0, 'aria-label': `Kleur van ${d0.naam}`, 'aria-valuemin': 0, 'aria-valuemax': 360 }, punt)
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
  const streep = el('div', { class: 'vul' }), vlak = el('div', { class: 'kolom warm', tabindex: 0, role: 'slider', 'aria-label': `Warmte van ${d0.naam}`, 'aria-valuemin': 0, 'aria-valuemax': 100 }, streep)
  schuif(vlak, { van: () => 1 - (kleurNu(ding(d0.id))?.wit ?? .5), tijdens: w => zet(ding(d0.id), 'kleur', { wit: 1 - w }), tik: () => zet(ding(d0.id), 'kleur', { wit: kleurNu(ding(d0.id))?.wit ?? .5 }) })
  kaarten.push({ id: d0.id, bij(d) {
    const { wit } = kleurNu(d) ?? {}
    streep.hidden = wit === undefined
    if (streep.hidden) return
    streep.style.transform = `translateY(${fijn(wit)})`
    vlak.setAttribute('aria-valuenow', Math.round((1 - wit) * 100)); vlak.setAttribute('aria-valuetext', `${Math.round(wit * 100)}% warm`)
  } })
  return el('div', { class: 'kolomvak' }, vlak, el('p', {}, el('span', {}, 'Wit')))
}

/** Eén lamp: helderheid, wit en kleur. De schakelaar tussen stalen en wiel onthoudt elk scherm zelf. */
function kleurscherm(d) {
  const { tint, wit } = d.opties.kleur, wiel = localStorage.getItem('kleurkeuze') === 'wiel', licht = lampkolom({ ...d, naam: d.opties.dim ? 'Helderheid' : 'Aan en uit', waar: '' })
  kaarten.push(licht)
  const kant = (naam, waarde, aan) => el('button', { 'aria-pressed': aan, onclick: () => { localStorage.setItem('kleurkeuze', waarde); werkBij() } }, naam)
  return [
    el('div', { class: 'balk kleurbalk' }, el('button', { class: 'glasknop', 'aria-label': `Terug naar alle lampen, nu ${d.naam}`, onclick: () => { kleurlamp = null; werkBij() } }, icoon('terug'), el('span', {}, d.naam)),
      ...(tint ? [el('div', { class: 'wissel', role: 'group', 'aria-label': 'Kleur kiezen met' }, kant('Stalen', 'stalen', !wiel), kant('Wiel', 'wiel', wiel))] : [])),
    el('div', { class: `kleurblad${wit ? ' metwit' : ''}` }, licht.el, ...(wit ? [witkolom(d)] : []), ...(tint ? [el('div', { class: 'kaart' }, wiel ? kleurwiel(d) : stalen(d))] : [])),
  ]
}

/** Bij Homey is 1 helemaal open en 0 dicht. Het blauwe vlak is het doek: dat komt van boven. */
function schermkolom(d) {
  const { windowcoverings_set: schuifbaar, windowcoverings_state: knoppen, windowcoverings_closed: dicht } = d.opties
  if (schuifbaar) return kolom(d, {
    soort: 'scherm', pictogram: 'zonwering', sleepbaar: true, deel: x => alsDeel(schuifbaar, stand(x, 'windowcoverings_set') ?? schuifbaar.max),
    zeg: (x, w) => w >= .99 ? 'Open' : w <= .01 ? 'Dicht' : procent(w),
    bij: (x, w) => zet(x, 'windowcoverings_set', vanDeel(schuifbaar, w), 250),
    tik: x => zet(x, 'windowcoverings_set', alsDeel(schuifbaar, stand(x, 'windowcoverings_set')) > .5 ? schuifbaar.min : schuifbaar.max),
  })
  if (dicht) return kolom(d, {
    soort: 'scherm', pictogram: 'zonwering', deel: x => stand(x, 'windowcoverings_closed') ? 0 : 1,
    zeg: (x, w) => w ? 'Open' : 'Dicht', tik: x => zet(x, 'windowcoverings_closed', !stand(x, 'windowcoverings_closed')),
  })
  const doe = (waarde, naam, label) => knoppen?.keuzes.some(k => k.id === waarde) ? [knop(naam, `${d.naam} ${label}`, () => zet(d, 'windowcoverings_state', waarde))] : []
  const vlak = el('div', { class: 'kolom vast' }, el('div', { class: 'knoppen' }, ...doe('up', 'omhoog', 'omhoog'), ...doe('idle', 'stop', 'stoppen'), ...doe('down', 'omlaag', 'omlaag')), eigenIcoon(d, 'zonwering'))
  return { id: d.id, el: el('div', { class: 'kolomvak' }, vlak, el('p', {}, el('span', {}, d.naam), el('span', { class: 'stil' }, d.waar))), bij: x => vlak.classList.toggle('weg', !x.beschikbaar) }
}

function lampkaart() {
  const vul = el('div', { class: 'vul' }), groot = el('div', { class: 'groot' }), klein = el('div')
  const kop = el('div', { class: 'kop' }, el('h2', {}, 'Lampen'), icoon('lamp'))
  const vlak = el('div', { class: 'kaart lampkaart', tabindex: 0, role: 'button', 'aria-label': 'Lampen' }, vul, el('div', { class: 'in' }, kop, groot, klein))
  const brandt = () => vanSoort('lamp').filter(d => d.beschikbaar && deelVan(d) > 0)
  const gem = l => l.length ? l.reduce((s, d) => s + deelVan(d), 0) / l.length : 0
  let voorstel = null, groep = []
  const teken = () => {
    const l = brandt(), alle = vanSoort('lamp').filter(d => d.beschikbaar).length, w = voorstel ?? gem(l)
    vul.style.transform = `translateY(${(1 - w) * 100}%)`; vul.hidden = !w
    tekst(groot, w ? procent(w) : 'Uit')
    tekst(klein, l.length ? `${l.length} van ${alle} aan` : 'Alles is uit')
  }
  // Pas bij loslaten sturen: anders krijgt elke lamp tegelijk tientallen opdrachten. Wat uit is, blijft uit.
  schuif(vlak, {
    van: () => { groep = brandt().filter(d => d.opties.dim).map(d => [d, deelVan(d)]); return gem(brandt()) },
    tijdens: w => { if (groep.length) { voorstel = Math.max(.01, w); teken() } },
    klaar: w => {
      const was = groep.reduce((s, [, x]) => s + x, 0) / groep.length
      voorstel = null
      for (const [d, x] of groep) zetLamp(d, Math.min(1, Math.max(.01, x + Math.max(.01, w) - was)))
      teken()
    },
    tik: () => ga('lamp'),
  })
  return { id: 'lampen', el: vlak, bij: teken }
}

const ECO = 'nest_thermostat_eco'
function klimaatkaart(d0, uitgebreid) {
  const s = 'target_temperature', o = d0.opties[s]
  const vak = el('div')
  vak.innerHTML = '<svg viewBox="0 0 250 236" fill="none" stroke-width="16" stroke-linecap="round" aria-hidden="true"><defs><linearGradient id="portal" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#b801d4"/><stop offset=".55" stop-color="#ff0046"/><stop offset="1" stop-color="#ff7f00"/></linearGradient></defs><path d="M54 196A100 100 0 1 1 196 196" stroke="#fff" stroke-opacity=".13"/><path class="boog" d="M54 196A100 100 0 1 1 196 196" stroke="url(#portal)" pathLength="100"/><text x="128" y="144" text-anchor="middle" stroke="none"></text></svg>'
  const svg = vak.firstChild, boog = svg.querySelector('.boog'), cijfer = svg.querySelector('text'), nu = el('div', { class: 'stil' })
  const stap = plus => () => {
    const d = ding(d0.id), w = stand(d, s)
    if (Number.isFinite(w)) zet(d, s, Math.min(o.max, Math.max(o.min, Math.round(w * 2) / 2 + plus)), 700)
  }
  const keuzes = !uitgebreid ? [] : ['thermostat_mode', 'nest_thermostat_mode'].filter(m => d0.opties[m]?.keuzes?.length > 1)
    .map(m => [m, el('select', { 'aria-label': `Stand van ${d0.naam}`, onchange: e => zet(ding(d0.id), m, e.target.value) }, ...d0.opties[m].keuzes.map(k => el('option', { value: k.id }, k.naam)))])
  const kaart = el('div', { class: 'kaart klimaat' }, svg,
    el('div', { class: 'naam' }, el('h2', {}, d0.naam), nu),
    el('div', { class: 'stand' }, ...keuzes.map(k => k[1])),
    ...(uitgebreid && d0.opties[ECO] ? [el('button', { class: 'glasknop ecoaan', onclick: () => zet(ding(d0.id), ECO, true) }, 'Zet Eco aan')] : []),
    ...(o ? [el('button', { class: 'glasknop ecouit', onclick: () => zet(ding(d0.id), ECO, false) }, 'Zet Eco uit'), el('div', { class: 'pm' }, el('button', { class: 'rond', 'aria-label': 'Kouder', onclick: stap(-.5) }, '−'), el('button', { class: 'rond', 'aria-label': 'Warmer', onclick: stap(.5) }, '+'))] : []))
  // In Eco weigert de thermostaat een andere temperatuur; daar doet vegen niets.
  if (o) schuif(svg, { rek: 3, van: () => alsDeel(o, stand(ding(d0.id), s) ?? o.min), tijdens: w => { const d = ding(d0.id); if (stand(d, ECO) !== true) zet(d, s, Math.min(o.max, Math.max(o.min, Math.round((o.min + w * (o.max - o.min)) * 2) / 2)), 700) } })
  return {
    id: d0.id, el: kaart,
    bij(d) {
      const doel = stand(d, s), meet = d.waarden.measure_temperature, eco = stand(d, ECO) === true
      kaart.classList.toggle('eco', eco) // in Eco weigert de thermostaat een andere temperatuur
      tekst(cijfer, Number.isFinite(doel) ? graden(doel) : '–')
      boog.setAttribute('stroke-dasharray', `${alsDeel(o ?? { min: 5, max: 30 }, doel ?? 0) * 100} 200`)
      tekst(nu, !d.beschikbaar ? 'Niet bereikbaar' : [Number.isFinite(meet) ? `Nu ${graden(meet)}` : d.waar, eco && 'Eco'].filter(Boolean).join(' · '))
      kaart.classList.toggle('weg', !d.beschikbaar)
      for (const [m, keuze] of keuzes) if (keuze.value !== stand(d, m)) keuze.value = stand(d, m) ?? ''
    },
  }
}

/** Vorige, speel of pauze, volgende: alleen wat deze speaker kan. */
function spelerknoppen(d0) {
  const o = d0.opties, speel = icoon('speel')
  const druk = (s, naam, label) => o[s] ? [knop(naam, label, () => post('/api/opdracht', { id: d0.id, stand: s, waarde: true }).catch(() => meld(`${d0.naam} reageert niet`)), '')] : []
  const speelknop = el('button', { onclick: () => { const d = ding(d0.id); zet(d, 'speaker_playing', !stand(d, 'speaker_playing')) } }, speel)
  return {
    el: el('div', { class: 'knoppen' }, ...druk('speaker_prev', 'vorig', 'Vorige'), ...(o.speaker_playing ? [speelknop] : []), ...druk('speaker_next', 'volgend', 'Volgende')),
    bij(d) {
      const aan = stand(d, 'speaker_playing')
      zetIcoon(speel, aan ? 'pauze' : 'speel')
      speelknop.setAttribute('aria-label', aan ? 'Pauze' : 'Speel')
    },
  }
}
const zetIcoon = (img, naam) => { const src = `/iconen/${naam}.svg`; if (img.getAttribute('src') !== src) img.src = src }
const wat = d => !d.beschikbaar ? 'Niet bereikbaar' : d.waarden.speaker_track || (stand(d, 'speaker_playing') ? 'Speelt' : 'Stil')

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
  const vul = el('div', { class: 'vul' })
  const balk = el('div', { class: 'volume', role: 'slider', tabindex: 0, 'aria-orientation': 'vertical', 'aria-label': `Volume van ${d0.naam}`, 'aria-valuemin': 0, 'aria-valuemax': 100 }, vul, icoon('volume'))
  schuif(balk, { van: () => alsDeel(o, stand(nu(), 'volume_set') ?? 0), tijdens: w => zet(nu(), 'volume_set', vanDeel(o, w)) })
  return { el: balk, bij(d) { const v = alsDeel(o, stand(d, 'volume_set') ?? 0); vul.style.transform = `translateY(${(1 - v) * 100}%)`; balk.setAttribute('aria-valuenow', Math.round(v * 100)) } }
}

function speelkaart(d0) {
  const volume = volumebalk(d0), titel = el('h2'), wie = el('p', { class: 'stil' }), knoppen = spelerknoppen(d0), beeld = hoes()
  const naar = el('button', { class: 'naar', 'aria-label': 'Muziek openen', onclick: () => { speaker = d0.id; ga('speaker') } })
  const kaart = el('div', { class: 'kaart speler' }, beeld.el, el('div', { class: 'in' }, titel, wie), knoppen.el, naar, ...(volume ? [volume.el] : []))
  return {
    id: d0.id, el: kaart,
    bij(d) {
      const { speaker_track: nummer, speaker_artist: artiest } = d.waarden
      tekst(titel, nummer || d.naam)
      tekst(wie, nummer && d.beschikbaar ? [artiest, d.naam].filter(Boolean).join(' · ') : wat(d))
      knoppen.bij(d); beeld.bij(d); volume?.bij(d)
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
  const vol = el('i'), lijn = el('div', { class: 'lijn' }, vol), gespeeld = el('span'), over = el('span'), tijden = el('div', { class: 'tijden' }, gespeeld, over)
  const schud = o.speaker_shuffle && knop('schudden', 'Willekeurige volgorde', () => zet(nu(), 'speaker_shuffle', !stand(nu(), 'speaker_shuffle')), 'extra')
  const standen = ['none', 'playlist', 'track'].filter(k => o.speaker_repeat?.keuzes?.some(x => x.id === k))
  const herhaal = standen.length > 1 && knop('herhaal', 'Herhalen', () => zet(nu(), 'speaker_repeat', standen[(standen.indexOf(stand(nu(), 'speaker_repeat')) + 1) % standen.length]), 'extra')

  const volume = volumebalk(d0), rijen = alle.map(d => {
    const klein = el('small'), plaat = hoes()
    return { d, klein, plaat, el: el('button', { class: 'rij-speaker', 'aria-current': d.id === d0.id, onclick: () => { speaker = d.id; opbouw = ''; werkBij() } }, plaat.el, el('span', {}, el('b', {}, d.naam), klein)) }
  })
  const lijst = el('div', { class: 'blad' }, el('div', { class: 'speakers' }, ...rijen.map(r => r.el)))
  const kies = el('button', { class: 'glas', 'aria-label': `Andere speaker kiezen, nu ${d0.naam}`, onclick: () => { blad = true; toonBlad() } }, eigenIcoon(d0, 'kast'), el('span', {}, d0.naam))
  const toonBlad = () => { lijst.hidden = !blad; kies.setAttribute('aria-expanded', blad) }
  toonBlad()
  // Naast het paneel tikken sluit het alleen; anders raak je per ongeluk een knop eronder.
  scherm.addEventListener('click', e => { if (blad && !lijst.contains(e.target) && !kies.contains(e.target)) { e.stopPropagation(); e.preventDefault(); blad = false; toonBlad() } }, true)
  scherm.append(el('div', { class: 'vlak' }), beeld.el, kies, el('div', { class: 'titel' }, titel, wie), lijn, tijden,
    el('div', { class: 'onderaan' }, schud || el('span'), knoppen.el, herhaal || el('span')), ...(volume ? [volume.el] : []), lijst)

  kaarten.push({
    id: d0.id,
    bij(d) {
      const w = d.waarden, nummer = d.beschikbaar && w.speaker_track, s = nummer ? speeltijd({ ...w, speaker_playing: stand(d, 'speaker_playing') }, d.op, Date.now() - verschil) : null
      tekst(titel, nummer || d.naam); tekst(wie, nummer ? w.speaker_artist || '' : wat(d))
      lijn.hidden = tijden.hidden = s === null
      if (s !== null) { vol.style.width = `${s / w.speaker_duration * 100}%`; tekst(gespeeld, restTijd(Math.floor(s) * 1000)); tekst(over, `−${restTijd((w.speaker_duration - Math.floor(s)) * 1000)}`) }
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
  const uitleg = el('span', { class: 'stil' }, 'Tik voor live beeld')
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
      video.addEventListener('playing', () => { kaart.classList.add('beeld', 'live'); tekst(uitleg, 'Live') })
      const wacht = setTimeout(() => { kaart.querySelector('i').before(video); stop = verbind(d, video, () => { stop(); video.remove(); kaart.classList.remove('live'); kaart.classList.toggle('beeld', plaat.tagName === 'IMG'); tekst(uitleg, 'Tik voor live beeld') }) }, 500)
      stop = () => clearTimeout(wacht)
    }
  }
  return { id: d.id, el: kaart, bij() {}, start, stop: () => { clearInterval(elke); stop() } }
}

function pil(d, kleur, pictogram, onclick, stand2) {
  const klein = el('small')
  const e = el('button', { class: 'pil', onclick }, el('i', { kleur }, ...(pictogram ? [eigenIcoon(d, pictogram)] : [])), el('span', {}, el('span', {}, d.naam), klein))
  return { id: d.id, el: e, bij(x) { stand2?.(x, e, klein); e.classList.toggle('weg', !x.beschikbaar) } }
}
const moodpil = (d, i) => pil(d, `linear-gradient(35deg,${MOODKLEUR[i % MOODKLEUR.length]})`, '', () => start(d, `${d.naam} staat aan`))
const flowpil = d => pil(d, TABS.flow[2], 'flow', () => start(d, `${d.naam} gestart`))
const schakelpil = d => pil(d, TABS.schakelaar[2], 'schakelaar', () => { const x = ding(d.id); if (x.opties.onoff) zet(x, 'onoff', !stand(x, 'onoff')) },
  (x, e, klein) => { e.setAttribute('aria-pressed', Boolean(stand(x, 'onoff'))); tekst(klein, !x.beschikbaar ? 'Weg' : stand(x, 'onoff') ? 'Aan' : 'Uit') })

// ---------- schermen ----------

const vak = (klasse, lijst) => { kaarten.push(...lijst); return el('div', { class: klasse }, ...lijst.map(k => k.el)) }
/** Bij meer dan zes steekt er een halve uit beeld: zo is te zien dat vegen kan. */
const kolommen = maak => dingen => vak(dingen.length > 6 ? 'kolommen meer' : 'kolommen', dingen.map(maak))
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
const inWoorden = (d, vorm) => new Intl.DateTimeFormat('nl-NL', { timeZone: 'UTC', ...vorm }).format(new Date(d))

function maandkaart() {
  const { vandaag, afspraken } = agenda, begin = `${maand}-01`
  return el('div', { class: 'kaart maand' },
    el('div', { class: 'bladeren' }, el('h1', {}, el('b', {}, inWoorden(begin, { month: 'long' })), ` ${maand.slice(0, 4)}`),
      knop('terug', 'Vorige maand', () => bladerNaar(schuifMaand(maand, -1)), 'eerder'), knop('terug', 'Volgende maand', () => bladerNaar(schuifMaand(maand, 1)), 'verder')),
    el('div', { class: 'rooster' }, ...['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'].map(d => el('small', {}, d)), ...maandrooster(maand).map(d => {
      const n = afspraken.filter(a => a.dag <= d && a.totDag >= d).length
      return el('button', {
        class: [d.slice(0, 7) !== maand && 'buiten', d === vandaag && 'vandaag', n && 'bezet'].filter(Boolean).join(' '), 'aria-pressed': d === dag,
        'aria-label': `${inWoorden(d, { weekday: 'long', day: 'numeric', month: 'long' })}, ${n} ${n === 1 ? 'afspraak' : 'afspraken'}`,
        onclick: () => { if (d.slice(0, 7) === maand) { dag = d; werkBij() } else { bladerNaar(d.slice(0, 7)); dag = d; werkBij() } },
      }, el('span', {}, String(Number(d.slice(8)))))
    })))
}

/** De gekozen dag en wat er in de twee weken erna komt. */
function dagkaart() {
  const { vandaag, afspraken, gemist, inloggen } = agenda, morgen = schuifDag(vandaag, 1)
  const op = d => afspraken.filter(a => a.dag <= d && a.totDag >= d)
  const dagen = Array.from({ length: 14 }, (_, i) => schuifDag(dag, i)).filter((d, i) => i === 0 || (dag === vandaag && i === 1) || op(d).length)
  const naam = d => d === vandaag ? 'Vandaag' : d === morgen ? 'Morgen' : inWoorden(d, { weekday: 'long', day: 'numeric', month: 'long' })
  return el('div', { class: 'kaart dagen' },
    ...(agenda.maand !== maand ? [el('p', { class: 'stil' }, agendaStuk ? 'De agenda is nu niet bereikbaar.' : 'Laden…')] : dagen.flatMap(d => [
      el('h2', { class: d === vandaag ? 'nu' : '' }, naam(d)),
      ...(op(d).length ? op(d).map(a => {
        const e = el('div', { class: 'afspraak' }, el('b', {}, a.titel), el('span', {}, [wanneer(a, d), a.plaats].filter(Boolean).join(' · ')))
        e.style.setProperty('--a', a.kleur); e.style.background = `${a.kleur}33`
        return e
      }) : [el('p', { class: 'stil' }, 'Geen afspraken')]),
    ])),
    ...(inloggen ? [el('p', { class: 'stil' }, 'Log opnieuw in bij Instellingen, Koppelen.')] : gemist ? [el('p', { class: 'stil' }, gemist === 1 ? 'Eén agenda is niet bereikbaar.' : `${gemist} agenda's zijn niet bereikbaar.`)] : []))
}

const WEEK = [1, 2, 3, 4, 5, 6, 0], dagnaam = (d, vorm = 'long') => inWoorden(Date.UTC(2023, 0, 1 + d), { weekday: vorm }) // 1 januari 2023 was een zondag

/** Waar het geluid vandaan komt. Niet elk scherm heeft een luidspreker: dan speelt een flow in Homey het af. Alleen flows die bij deze plek staan. */
function klankkeuze(soort) {
  const flows = beeld ? vanSoort('flow') : [], k = klank[soort]
  if (!flows.length && !k.flow && !k.naStop) return el('p', { class: 'stil klanktip' }, 'Heeft dit scherm geen geluid? Laat dan een speaker in huis klinken met een flow uit Homey. Hoe dat moet staat bij Instellingen, Geluid.')
  const keuze = (wat, naam, leeg) => {
    const was = k[wat], lijst = was && !flows.some(d => d.id === was.id) ? [was, ...flows] : flows
    const s = el('select', { 'aria-label': naam, onchange: () => {
      const d = lijst.find(x => x.id === s.value)
      k[wat] = d && d !== was ? { id: d.id, naam: d.naam, plek } : d
      localStorage.setItem('klank', JSON.stringify(klank)); tips()
    } }, el('option', { value: '' }, leeg), ...lijst.map(d => el('option', { value: d.id }, d.naam)))
    s.value = was?.id ?? ''
    return el('label', {}, el('span', {}, naam), s)
  }
  return el('div', { class: 'klank' }, keuze('flow', 'Geluid', metLuidspreker() ? 'Dit scherm' : 'Geen geluid'), keuze('naStop', soort === 'wekker' ? 'Bij Stop' : 'Bij Klaar', 'Geen flow'))
}

function wekkerscherm() {
  const knopAan = el('button', { class: 'portal', onclick: () => wek.snooze ? (bewaarWekker({ snooze: null }), tips(), werkBij()) : zetWekker({ aan: !wek.aan }) }), uitleg = el('p', { class: 'stil' })
  const cijfers = (naam, stap, van, max) => {
    const getal = el('strong')
    // Vegen over het cijfer kan ook: omhoog is later.
    schuif(getal, { rek: 2, van: () => van() / max, tijdens: w => { const erbij = Math.round(w * max / (stap % 60 || 1)) * (stap % 60 || 1) - van(); if (erbij) zetWekker({ tijd: schuifTijd(wek.tijd, stap === 60 ? erbij * 60 : erbij) }) } })
    return { getal, el: el('div', {}, knop('omhoog', `${naam} later`, () => zetWekker({ tijd: schuifTijd(wek.tijd, stap) })), getal, knop('omlaag', `${naam} eerder`, () => zetWekker({ tijd: schuifTijd(wek.tijd, -stap) }))) }
  }
  const uur = cijfers('Uur', 60, () => Number(wek.tijd.slice(0, 2)), 23), minuut = cijfers('Minuten', 5, () => Number(wek.tijd.slice(3)), 55)
  const dagen = WEEK.map(d => el('button', { class: 'dag', 'aria-label': dagnaam(d), onclick: () => zetWekker({ dagen: wek.dagen.includes(d) ? wek.dagen.filter(x => x !== d) : [...wek.dagen, d] }) }, dagnaam(d, 'short')))
  kaarten.push({ id: 'wekker', bij() {
    tekst(uur.getal, wek.tijd.slice(0, 2)); tekst(minuut.getal, wek.tijd.slice(3)); tekst(knopAan, wek.snooze ? 'Snooze uit' : wek.aan ? 'Zet uit' : 'Zet aan')
    dagen.forEach((b, i) => b.setAttribute('aria-pressed', wek.dagen.includes(WEEK[i])))
    const wanneer = wek.dagen.length === 7 ? 'elke dag' : wek.dagen.length ? `elke ${WEEK.filter(d => wek.dagen.includes(d)).map(d => dagnaam(d)).join(', ')}` : `${wek.klaar === hier.dag ? 'morgen' : 'vandaag'}, één keer`
    tekst(uitleg, wek.snooze ? `Gaat om ${wek.snooze.tijd} weer af.` : wek.aan ? `Gaat af om ${wek.tijd}: ${wanneer}.` : 'De wekker staat uit.')
  } })
  return [el('div', { class: `wek` }, el('div', { class: 'cijfers' }, uur.el, el('b', {}, ':'), minuut.el), el('div', { class: 'weekdagen' }, ...dagen), klankkeuze('wekker'), knopAan, uitleg)]
}

const weerplaat = beeld => el('img', { src: `/weer/${beeld}.svg`, alt: '' })
function weerscherm() {
  const dagen = weer.dagen.filter(d => d.dag >= hier.dag), uren = weer.uren.filter(u => u.tijd > Date.now() - 60 * 60_000).slice(0, 6) // meer past er niet naast elkaar
  const laagst = Math.min(...dagen.map(d => d.min)), breedte = Math.max(...dagen.map(d => d.max)) - laagst || 1
  return el('div', { class: 'weerblad' },
    el('div', { class: 'kaart nu' }, weerplaat(weer.beeld), el('strong', {}, `${weer.graden}°`), el('p', {}, weer.tekst)),
    ...(uren.length ? [el('div', { class: 'kaart uren' }, ...uren.map(u => el('p', {}, el('small', {}, u.uur), weerplaat(u.beeld), el('b', {}, `${u.graden}°`))))] : []),
    ...(dagen.length ? [el('div', { class: 'kaart week' }, ...dagen.map(d => {
      const balk = el('i')
      balk.style.left = procent((d.min - laagst) / breedte); balk.style.right = procent(1 - (d.max - laagst) / breedte)
      return el('p', {}, el('b', {}, d.dag === hier.dag ? 'Vandaag' : inWoorden(d.dag, { weekday: 'long' })), weerplaat(d.beeld), el('span', { class: 'stil' }, `${d.min}°`), el('span', { class: 'reeks' }, balk), el('span', {}, `${d.max}°`))
    }))] : []))
}

// ---------- energie ----------

let periode = 'dag', energie = null
const kwh = n => n.toLocaleString('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
/** Een rond getal voor de lijnen in de grafiek: ongeveer vier op de hele hoogte. */
function rondeStap(bereik) {
  const ruw = bereik / 4, macht = 10 ** Math.floor(Math.log10(ruw))
  return [1, 2, 5, 10].map(n => n * macht).find(n => n >= ruw)
}
function energiescherm() {
  const tegels = el('div', { class: 'tegels' }), uitleg = el('p'), vlak = el('div', { class: 'grafiek', role: 'img' }), as = el('div', { class: 'as' })
  const keuzes = [['dag', 'Dag'], ['week', 'Week'], ['maand', 'Maand']].map(([id, naam]) => el('button', { class: 'glasknop', onclick: () => { periode = id; gekozen = -1; vul() }, 'data-periode': id }, naam))
  let gekozen = -1, punten = [], vorige = ''
  const tegel = (merk, naam, getal, eenheid, onder) => el('div', { class: 'kaart tegel' }, el('p', {}, ...(merk ? [el('i', { class: merk })] : []), naam), el('strong', {}, getal, el('small', {}, eenheid)), el('p', {}, onder))
  const watt = w => Math.round(Math.abs(w)).toLocaleString('nl-NL')

  function vul() {
    for (const k of keuzes) k.setAttribute('aria-pressed', k.dataset.periode === periode)
    if (!energie) return tekst(uitleg, 'Laden…')
    const e = energie, dagen = e.dagen.slice(periode === 'week' ? -7 : -30), vak = periode === 'dag' ? e.dagen.slice(-1) : dagen
    const som = r => vak.reduce((n, d) => n + (d[r] ?? 0), 0), had = r => e.dagen.some(d => d[r] !== undefined)
    const metNet = e.net || had('van'), metNaar = e.naar || had('naar'), metZon = e.zon || had('zon')
    // Begon het meten pas in deze periode, dan staat dat erbij: anders lijkt het verbruik te laag.
    const vandaag = e.dagen.at(-1).dag, begin = new Date(e.sinds), hier = { timeZone: e.tijdzone }, beginDag = begin.toLocaleDateString('sv', hier) // de tijdzone van het huis, niet van het apparaat
    const sinds = beginDag < vak[0].dag ? { dag: 'Vandaag', week: 'Laatste 7 dagen', maand: 'Laatste 30 dagen' }[periode]
      : `Sinds ${beginDag === vandaag ? begin.toLocaleTimeString('nl-NL', { ...hier, hour: '2-digit', minute: '2-digit' }) : inWoorden(beginDag, { day: 'numeric', month: 'short' })}`
    tegels.replaceChildren(
      ...(metNet ? [e.w === null ? tegel('', 'Nu', '–', '', 'Meter niet bereikbaar') : tegel('', 'Nu', watt(e.w), 'W', e.w < 0 ? 'Naar het net' : 'Van het net'), tegel('van', 'Van het net', kwh(som('van')), 'kWh', sinds)] : []),
      ...(metNaar ? [tegel('naar', 'Teruggeleverd', kwh(som('naar')), 'kWh', sinds)] : []),
      ...(metZon ? [tegel(metNet ? '' : 'naar', 'Zonnepanelen', kwh(som('zon')), 'kWh', e.zonW === null ? sinds : `Nu ${watt(e.zonW)} W`)] : []))
    // Zonder meter van het huis laat de grafiek de opbrengst van de panelen zien.
    const op = metNet ? 'van' : 'zon'
    punten = (periode === 'dag' ? e.uren.map((x, u) => ({ ...x, heel: `${u}:00 tot ${u + 1}:00`, kort: u % 6 ? '' : `${u}:00` }))
      : dagen.map((d, i) => ({ ...d, heel: inWoorden(d.dag, { weekday: 'long', day: 'numeric', month: 'long' }), kort: periode === 'week' ? inWoorden(d.dag, { weekday: 'short' }) : i % 7 === 1 ? inWoorden(d.dag, { day: 'numeric', month: 'short' }) : '' })))
      .map(p => ({ ...p, hoog: p[op] ?? 0, laag: metNet ? p.naar ?? 0 : 0 }))
    const top = Math.max(.1, ...punten.map(p => p.hoog)), diep = Math.max(0, ...punten.map(p => p.laag)), bereik = top + diep, stap = rondeStap(bereik)
    const lijnen = []
    for (let v = -Math.floor(diep / stap); v <= Math.floor(top / stap); v++) {
      const lijn = el('u', { class: v ? '' : 'nul' }, el('span', {}, `${(Math.abs(v) * stap).toLocaleString('nl-NL', { maximumFractionDigits: 2 })}${v === Math.floor(top / stap) ? ' kWh' : ''}`))
      lijn.style.top = procent((top - v * stap) / bereik); lijnen.push(lijn)
    }
    const staaf = (soort, n, vanaf) => { const neer = metNet && soort === 'naar', s = el('i', { class: `${soort} ${neer ? 'neer' : 'op'}` }); s.style.height = procent(n / bereik); s.style[neer ? 'top' : 'bottom'] = procent(vanaf); return s }
    vlak.replaceChildren(...lijnen, el('div', { class: 'staven' }, ...punten.map((p, i) => el('div', { class: i === gekozen ? 'gekozen' : '' }, ...(p.hoog ? [staaf(metNet ? 'van' : 'naar', p.hoog, diep / bereik)] : []), ...(p.laag ? [staaf('naar', p.laag, top / bereik)] : [])))))
    as.replaceChildren(...punten.map(p => el('span', {}, p.kort)))
    const zegt = p => `${p.heel}: ${kwh(p.hoog)} kWh ${metNet ? 'van het net' : 'opgewekt'}${metNaar ? `, ${kwh(p.laag)} terug` : ''}`
    const leegte = !punten.some(p => p.hoog || p.laag)
    vlak.setAttribute('aria-label', leegte ? 'Nog geen grafiek' : punten.filter(p => p.hoog || p.laag).map(zegt).join('. '))
    if (gekozen >= 0) tekst(uitleg, zegt(punten[gekozen]))
    else if (leegte) tekst(uitleg, 'De grafiek vult zich vanaf nu vanzelf.')
    else uitleg.replaceChildren(...(metNet ? [el('i', { class: 'van' }), 'Van het net'] : [el('i', { class: 'naar' }), 'Opgewekt']), ...(metNaar ? [el('i', { class: 'naar' }), 'Terug naar het net'] : []))
  }
  vlak.addEventListener('click', e => {
    if (!energie) return
    const r = vlak.getBoundingClientRect(), langs = (e.clientX - r.left) / r.width
    const i = Math.min(punten.length - 1, Math.max(0, Math.floor(langs * punten.length)))
    gekozen = i === gekozen ? -1 : i; vul()
  })
  const haal = async () => {
    const e = await fetch('/api/energie').then(r => r.ok ? r.json() : null).catch(() => null), nieuw = JSON.stringify(e)
    if (!e) return void (energie || tekst(uitleg, 'Het verbruik is nu niet bekend.'))
    if (nieuw !== vorige) { vorige = nieuw; energie = e; vul() }
  }
  const elke = setInterval(haal, 5000)
  kaarten.push({ id: 'stroom', bij() {}, stop: () => clearInterval(elke) })
  vul(); haal()
  return [el('div', { class: 'energie' }, tegels, el('div', { class: 'kaart verloop' }, el('div', { class: 'balk' }, uitleg, el('div', { class: 'acties' }, ...keuzes)), vlak, as))]
}

function thuisIndeling(lijst, knoppen) {
  if (!lijst.length && !knoppen.length) return [leeg(beeld.thuisUit.length ? 'Hier staat niets, want in de instellingen is bij Thuis bijna alles uitgezet. Onderaan vind je alles nog wel.' : 'Hier is nog niets te bedienen. Zet apparaten bij deze plek op de instelpagina van HomeyView, of kies een andere plek.')]
  if (lijst.length % 2) (lijst.find(k => k.el.classList.contains('camera')) ?? lijst.at(-1)).el.classList.add('breed')
  return [el('div', { class: 'thuis' }, vak(`kaarten${lijst.length < 3 ? ' weinig' : ''}`, lijst), ...(knoppen.length ? [vak('rij', knoppen)] : []))]
}

const SCHERM = {
  agenda: () => !document.body.classList.contains('met-agenda') ? [leeg('Er is nog geen agenda.'), el('button', { class: 'portal', onclick: () => { location.href = '/koppelen' } }, 'Agenda toevoegen')] : agenda ? [el('div', { class: 'agenda' }, maandkaart(), dagkaart())] : [leeg(agendaStuk ? 'De agenda is nu niet bereikbaar.' : 'Laden…')],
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
  lamp: () => kleurbare() ? kleurscherm(kleurbare()) : perKamer('lamp', kolommen(d => lampkolom(d, d.opties.kleur && kleurring(d))), { klein: aantalAan(d => deelVan(d) > 0), acties: AANUIT, alles: true }),
  zonwering: () => perKamer('zonwering', kolommen(schermkolom), { acties: [['Open', scherm(true)], ['Dicht', scherm(false)]], alles: true }),
  klimaat: () => perKamer('klimaat', lijst(d => klimaatkaart(d, true))),
  camera: () => [vak('lijst', vanSoort('camera').map(d => camerakaart(d)))],
  speaker: () => [muziek()],
  schakelaar: () => perKamer('schakelaar', lijst(schakelpil), { klein: aantalAan(d => stand(d, 'onoff')), acties: AANUIT }),
  mood: () => perKamer('mood', lijst(moodpil)),
  flow: () => perKamer('flow', lijst(flowpil)),
  weer: () => weer ? [weerscherm()] : [leeg('Het weer is nu niet bekend.')],
  wekker: wekkerscherm,
  stroom: energiescherm,
  timer() {
    const rest = el('strong'), stop = el('button', { class: 'portal', onclick: () => { zetTimer(0); werkBij() } }, 'Stop')
    const erbij = m => el('button', { class: 'tijd', onclick: () => { zetTimer(Math.max(eind, Date.now()) + m * 60_000); geluid(); werkBij() } }, `+${m} min`)
    kaarten.push({ id: 'timer', bij() { tekst(rest, restTijd(eind ? eind - Date.now() : 0)); stop.hidden = !eind } })
    return [el('div', { class: 'timer' }, rest, el('div', {}, ...[1, 5, 10, 30].map(erbij)), klankkeuze('klaar'), stop)]
  },
  plekken() {
    const vast = localStorage.getItem('plek'), anders = beeld.plek && beeld.plek.id !== vast
    const vastmaken = el('button', { class: 'portal', onclick: () => { localStorage.setItem('plek', plek); meld(`Dit scherm hoort nu bij ${beeld.plek.naam}`); ga('thuis') } }, 'Vaste plek maken')
    const plekknop = (p, klasse) => el('button', {
      class: klasse, 'aria-current': p.id === plek, onclick() { if (!beeld.plek) localStorage.setItem('plek', p.id); tab = 'thuis'; kies(p.id) },
    }, el('span', {}, p.naam), ...(p.id === vast ? [el('span', { class: 'stil' }, 'Vaste plek')] : []))
    const laag = (links, rechts) => el('section', { class: 'laag2' }, links, el('div', {}, ...rechts))
    // Als een doorsnede van het huis: elke verdieping een rij, met haar kamers ernaast. Losse kamers staan bij het huis zelf.
    const onder = id => beeld.plaatsen.filter(p => p.ouder === id), alles = id => onder(id).flatMap(p => [p, ...alles(p.id)])
    const ids = new Set(beeld.plaatsen.map(p => p.id)), rijen = beeld.plaatsen.filter(p => !ids.has(p.ouder)).flatMap(huis => {
      const lagen = onder(huis.id).filter(p => onder(p.id).length)
      return [laag(plekknop(huis, 'etage'), onder(huis.id).filter(p => !lagen.includes(p)).map(p => plekknop(p, 'kamer'))),
        ...lagen.map(p => laag(plekknop(p, 'etage'), alles(p.id).map(k => plekknop(k, 'kamer'))))]
    })
    return [
      kop(beeld.plek ? 'Kies een plek' : 'Waar staat dit scherm?', el('div', { class: 'acties' }, ...(anders ? [vastmaken] : []))),
      el('div', { class: 'plekken' }, ...rijen),
    ]
  },
}

const kleurbare = () => { const d = kleurlamp && ding(kleurlamp); return d?.opties.kleur && d.beschikbaar ? d : null }

/** Tijd, datum en weer links zijn elk een knop naar hun eigen scherm. */
const LOS = { wekker: 'wekker', agenda: 'agenda', weer: 'weerknop' }
function naarLos(t) {
  if (t === 'agenda') { maand = dag = ''; agenda = null; haalAgenda() }
  ga(t)
}
function ga(naar) { tab = naar; blad = false; kleurlamp = null; opbouw = ''; werkBij() }

/** Bouwt alleen opnieuw op als er iets bijkomt of verdwijnt; anders krijgen de bestaande kaarten hun nieuwe stand.
 * Ook als het menu dicht is: het staat onzichtbaar klaar, want pas na een tik maken en tekenen duurt op een lijstje een seconde. */
function ruimOp() { for (const k of kaarten) k.stop?.(); kaarten = [] }
function werkBij() {
  if (film) return
  const soorten = beeld ? new Set(beeld.dingen.map(d => d.soort)) : new Set()
  const tabs = Object.keys(TABS).filter(t => t === 'thuis' || t === 'timer' || soorten.has(t))
  if (tab !== 'plekken' && !LOS[tab] && !tabs.includes(tab)) tab = 'thuis'
  const kan = beeld?.bereikt && verbonden, toon = LOS[tab] || tab === 'timer' ? tab : !kan ? 'weg' : !beeld.plek && tab !== 'camera' ? 'plekken' : tab
  const speelt = toon === 'thuis' && beeld.dingen.filter(d => d.soort === 'speaker' && d.waarden.speaker_playing).map(d => d.id)
  const vorm = JSON.stringify([toon, kamer, kleurlamp, localStorage.getItem('kleurkeuze'), beeld?.thuis, beeld?.thuisUit, beeld?.thuisCamera, toon === 'agenda' && [maand, dag, agenda, agendaStuk], toon === 'weer' && [weer, hier.dag, new Date().getHours()], plek, speelt, tabs, localStorage.getItem('plek'), toon === 'plekken' && [beeld.plaatsen, beeld.kanMensen], beeld?.dingen.map(d => [d.id, d.naam, d.waar, d.beschikbaar, d.opties])])
  if (vorm !== opbouw) {
    opbouw = vorm; ruimOp()
    $('vel').replaceChildren(...toon === 'weg' ? [kop('Geen verbinding'), leeg('Homey is nu niet bereikbaar. Het paneel probeert het vanzelf opnieuw; de foto\'s lopen gewoon door.')] : SCHERM[toon]())
    $('dok').replaceChildren(...tabs.map(t => el('button', { 'data-tab': t, 'aria-current': t === toon, onclick: () => ga(t) }, el('i', { kleur: TABS[t][2] }, icoon(TABS[t][1])), el('span', {}, TABS[t][0]))))
    document.querySelector('.kamers [aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }
  for (const t in LOS) $(LOS[t]).setAttribute('aria-pressed', toon === t)
  for (const k of kaarten) { k.bij(beeld?.dingen.find(d => d.id === k.id)); if (open) k.start?.() }
  tekst($('dok').querySelector('[data-tab=timer] span'), eind ? restTijd(eind - Date.now()) : 'Timer')
  tekst($('pleknaam'), beeld?.plek?.naam ?? 'Kies een plek')
  $('plek').hidden = !kan
  tekst($('zin'), kan && beeld.plek ? zin() : '')
}

function zin() {
  const lampen = vanSoort('lamp').filter(d => d.beschikbaar), aan = lampen.filter(d => deelVan(d) > 0).length
  const meet = vanSoort('klimaat').map(d => d.waarden.measure_temperature).find(Number.isFinite)
  const deuren = vanSoort('contact').filter(d => d.beschikbaar), los = deuren.filter(d => d.waarden.alarm_contact)
  return [
    lampen.length && (aan ? `${aan} ${aan === 1 ? 'lamp' : 'lampen'} aan` : 'Alle lampen uit'),
    meet !== undefined && `${graden(meet)} binnen`,
    deuren.length && (los.length > 2 ? `${los.length} deuren of ramen open` : los.length ? `${los.map(d => d.naam).join(' en ')} open` : 'Alles is dicht'),
  ].filter(Boolean).join('\n')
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
  open = false; film = null; belFilm = false; clearTimeout(belEinde); blad = false; speaker = null; kamer = null; kleurlamp = null; ruimOp(); over()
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
      const zegt = m.thuis === true ? m.slaapt ? 'Slaapt' : 'Thuis' : m.thuis === false ? 'Weg' : 'Onbekend'
      const rond = el('i', { kleur: `linear-gradient(135deg,${KLEUR[lijst.indexOf(m) % KLEUR.length]})` }, [...m.naam][0].toUpperCase())
      if (m.foto) rond.append(el('img', { alt: '', src: `/wie/${m.id}`, onerror: e => e.target.remove() }))
      return el('p', { 'data-stand': zegt, role: 'img', 'aria-label': `${m.naam}: ${zegt}` }, rond, el('b', {}, m.naam), el('small', {}, zegt))
    }), ...(meer ? [el('p', { class: 'meer' }, el('i', {}, `+${meer}`))] : []))
  }
}

const stilNu = () => isStil(stilKeuze(), hier.tijd, Date.now())
/** Het belletje in het menu: stil tot de eindtijd, of juist weer geluid. */
function toonStil() {
  const stil = stilNu()
  $('stil').hidden = !metLuidspreker()
  if ($('stil').getAttribute('aria-pressed') === String(stil)) return
  $('stil').setAttribute('aria-pressed', stil); zetIcoon($('stil').firstChild, stil ? 'belstil' : 'bel')
}
function wisselStil() {
  zetStilKeuze({ hand: anderStil(stilKeuze(), hier.tijd, Date.now()) })
  toonStil(); tips()
  meld(stilNu() ? `Deurbel en meldingen zijn stil tot ${stilKeuze().tot}` : 'Deurbel en meldingen maken weer geluid')
}

let gemeld = null
/** Een nieuwe melding klinkt één keer. Niet voor wat er bij het openen al stond, en 's nachts niet. */
function meldGeluid() {
  if (!verbonden || !beeld?.bereikt) return
  const nu = [...inRust('deuren') ? langOpen(vanSoort('contact'), Date.now() - verschil).map(d => d.id) : [], ...inRust('batterijen') ? beeld.leeg : []]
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
  if (Date.now() - contact > STIL) lijst.push(['los', verbonden ? 'Geen verbinding met Homey' : 'Geen verbinding met de server'])
  if (eind) lijst.push(['los tijd', `Timer ${restTijd(eind - Date.now())}`])
  if (metLuidspreker() && stilKeuze().hand && stilNu()) lijst.push(['los dempt', `Stil tot ${stilKeuze().tot}`])
  if (wek.snooze) lijst.push(['los bel', `De wekker gaat om ${wek.snooze.tijd} weer af`])
  if ((wek.aan || wek.snooze) && !klank.wekker.flow && (!metLuidspreker() || !luid() || !magKlinken())) lijst.push(['los bel', !metLuidspreker() ? 'De wekker heeft geen geluid: kies er een flow bij' : luid() ? 'Tik op het scherm, anders heeft de wekker geen geluid' : 'Het volume staat op nul: de wekker geeft geen geluid'])
  const vorm = JSON.stringify(lijst)
  if ($('tips').dataset.vorm === vorm) return
  $('tips').dataset.vorm = vorm
  $('tips').replaceChildren(...lijst.map(([soort, r]) => el('p', { class: soort }, icoon({ deuren: 'deur', batterijen: 'batterij', los: 'los', 'los bel': 'bel', 'los dempt': 'belstil', 'los tijd': 'timer' }[soort]), r)))
}

let belNr = 0, belEinde = null
/** Er wordt aangebeld: de camera komt vanzelf in beeld en gaat vanzelf weer weg. */
function belt() {
  const bel = beeld.bel, d = bel && beeld.dingen.find(x => x.id === bel.id)
  if (!d || bel.nr === belNr) return
  belNr = bel.nr; belFilm = true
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
  if (film) { ruimOp(); opbouw = '' } // niet twee keer beeld van dezelfde camera ophalen
  stopFilm?.(); stopFilm = null
  if (piep) stilte()
  clearInterval(piep); clearTimeout(stil); piep = null
  const o = $('over'), dicht = (t, fn) => el('button', { class: 'weg-ermee', onclick: e => { e.stopPropagation(); fn(); over(); werkBij(); herstart() } }, t)
  o.className = wat.split(' ')[0]
  o.hidden = !wat
  if (nieuw.length) {
    film = null; belFilm = false; clearTimeout(belEinde)
    o.replaceChildren(el('strong', { role: 'alert' }, [...new Set(nieuw.map(a => a.wat))].map((w, i) => i ? w.toLowerCase() : w).join(' en ')), el('p', {}, [...new Set(nieuw.map(({ d }) => d.waar ? `${d.naam}, ${d.waar}` : d.naam))].join(' en ')), dicht('Melding sluiten', () => nieuw.forEach(a => gezien.add(a.id))))
    // Altijd op volle sterkte, en na een tijd stil: is er niemand thuis, dan hebben alleen de buren er last van.
    speel('alarm', true); piep = setInterval(() => speel('alarm', true), 2000)
    stil = setTimeout(() => { clearInterval(piep); stilte() }, KLINKT.wekker)
  } else if (gaatAf) {
    const wekt = gaatAf === 'wekker'
    o.replaceChildren(el('strong', { role: 'alert' }, wekt ? klinkt.tijd : 'Tijd is om'), klankregel, ...(wekt ? [dicht(`Nog ${SNOOZE} minuten`, snooze)] : []), dicht(wekt ? 'Stop' : 'Klaar', () => { gaatAf = ''; klankStop() }))
    // Met een flow piept het scherm alleen zolang die nog niet gestart is.
    const soort = gaatAf
    geluid(); if (!klank[soort].flow) speel(soort)
    piep = setInterval(() => { if (!klinkt?.loopt) speel(soort) }, 2000)
    // Is er niemand thuis, dan komen na de wekker de foto's terug; anders zou hij morgen niet meer afgaan.
    stil = setTimeout(() => { clearInterval(piep); klankStop(); if (wekt) { gaatAf = ''; over(); werkBij() } }, KLINKT[gaatAf] - (Date.now() - (klinkt?.sinds ?? Date.now())))
  } else if (film) speelAf(film, o)
  else o.replaceChildren()
}

/** Bewaard op het scherm: de instellingen openen of herladen mag een timer niet wissen. */
function zetTimer(t) { eind = t; localStorage.setItem('timer', t) }

/** Eén wekker per scherm. Alles wordt meteen bewaard, want het menu sluit vanzelf. */
let wek = { tijd: '07:00', dagen: [], aan: false, klaar: '', ...JSON.parse(localStorage.getItem('wekker')) }, hier = { dag: '', tijd: '' }, weer = null
function bewaarWekker(nieuw) { wek = { ...wek, ...nieuw }; localStorage.setItem('wekker', JSON.stringify(wek)) }
/** Een tijd die vandaag al voorbij is, geldt pas morgen. */
function zetWekker(nieuw) { bewaarWekker(nieuw); bewaarWekker({ klaar: hier.tijd >= wek.tijd ? hier.dag : '' }); geluid(); werkBij() }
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
  if (soort === 'wekker') bewaarWekker({ snooze: null })
  klinkt = { soort, loopt: false, sinds: Date.now(), tijd: hier.tijd }
  klink()
}
function klink() {
  const dit = klinkt, { soort } = dit, { flow } = klank[soort], naam = soort === 'wekker' ? 'Wekker' : ''
  gaatAf = soort; tekst(klankregel, naam); onthoud(dit)
  if (flow && !dit.loopt) klankrij = klankrij.then(() => houVol(startFlow(flow), () => klinkt === dit, wachtKlank, () => tekst(klankregel, `Geen geluid: de flow ${flow.naam} start niet`)))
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
  klankrij = klankrij.then(() => houVol(startFlow(naStop), () => nog-- > 0, wachtKlank)).then(goed => { if (!klinkt) onthoud(); if (!goed) meld(`${naStop.naam} lukte niet`) })
}
function snooze() {
  bewaarWekker({ snooze: { om: Date.now() + SNOOZE * 60_000, tijd: schuifTijd(hier.tijd, SNOOZE) } })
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
export function tikMenu(dag, tijd, nieuwWeer) {
  hier = { dag, tijd }; weer = nieuwWeer
  if (wekkerGaat(wek, dag, tijd)) { bewaarWekker({ klaar: dag, aan: wek.dagen.length > 0 }); gaAf('wekker') }
  else if (wek.snooze && Date.now() >= wek.snooze.om) {
    if (snoozeGaat(wek.snooze, Date.now())) gaAf('wekker')
    else bewaarWekker({ snooze: null })
  }
  toonStil()
  if (LOS[tab]) werkBij()
}
export const rustig = () => !open && !overNu && !eind

function speelAf(d, o) {
  const video = el('video', { playsinline: '', autoplay: '', disableremoteplayback: '' }), uitleg = el('div', { class: 'uitleg' }, 'Verbinden…')
  const live = el('b', { hidden: '' }, 'Live')
  video.addEventListener('playing', () => { uitleg.hidden = true; live.hidden = false })
  o.replaceChildren(video, uitleg, el('p', { class: 'titel' }, d.naam, live), ...(belFilm ? [el('p', { class: 'belt', role: 'alert' }, icoon('bel'), 'Er wordt aangebeld')] : []), knop('kruis', 'Sluiten', e => { e.stopPropagation(); filmDicht() }, 'rond sluit'))
  stopFilm = verbind(d, video, () => {
    uitleg.hidden = false; live.hidden = true
    uitleg.replaceChildren(el('p', {}, 'Geen beeld van deze camera'), el('button', { class: 'weg-ermee', onclick: () => { overNu = ''; over(); herstart() } }, 'Opnieuw proberen'))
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
    if (tab === 'agenda') return agenda && (() => bladerNaar(schuifMaand(maand, stap)))
    const tabs = [...$('dok').children].map(b => b.dataset.tab), i = tabs.indexOf(tab)
    return i >= 0 && tabs[i + stap] && (() => ga(tabs[i + stap]))
  }
  const speel = (van, naar, duur) => { if (!rustig.matches) vel.animate([van, naar], { duration: duur, easing: 'ease-out' }) }
  document.addEventListener('pointerdown', e => {
    // Wat zelf opzij schuift, houdt zijn eigen beweging.
    veeg = e.button || overNu || (open && (!vel.contains(e.target) || e.target.closest('.kamers, .meer, .blad, .wiel'))) ? null : { id: e.pointerId, x: e.clientX, y: e.clientY, bezig: false }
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

let bron = null, verbonden = false, hart = null, verschil = 0

function kies(nieuw) { plek = nieuw; volg() }
/** Wat dit scherm zelf koos voor Thuis gaat voor. */
const pasThuis = () => { const { thuisUit, thuisCamera } = vanScherm(); return { ...(thuisUit && { thuisUit }), ...(thuisCamera && { thuisCamera }) } }
function volg() {
  bron?.close(); clearTimeout(hart)
  const leeft = () => { clearTimeout(hart); hart = setTimeout(() => { verbonden = false; werkBij(); volg() }, STIL) }
  const deze = bron = new EventSource(`/api/huis?${new URLSearchParams({ ...(plek && { plek }), ...(metMensen() && { mensen: '' }) })}`)
  leeft()
  deze.addEventListener('hart', leeft)
  deze.onmessage = e => { beeld = { ...JSON.parse(e.data), ...pasThuis() }; verschil = Date.now() - beeld.nu; verbonden = true; leeft(); belt(); werkBij(); over(); tips() }
  deze.onerror = () => {
    verbonden = false; werkBij(); tips()
    if (deze.readyState === EventSource.CLOSED) setTimeout(() => { if (bron === deze) volg() }, 10_000)
  }
}

export function startMenu(maakAchtergrond, volgendeFoto) {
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
  document.addEventListener('pointerdown', () => { if (eind || wek.aan) geluid() }, { passive: true }) // na herladen mag geluid pas weer na een tik
  document.addEventListener('contextmenu', e => e.preventDefault()) // lang indrukken op Android
  // Is dit geen beheeradres, dan vraagt de server eerst de pincode. Zonder verbinding blijft het menu staan.
  $('stil').addEventListener('click', wisselStil)
  $('instellen').addEventListener('click', () => fetch('/api/koppelen').then(() => { location.href = '/instellingen?scherm' }, () => {}))
  for (const t in LOS) $(LOS[t]).addEventListener('click', () => tab === t ? ga('thuis') : naarLos(t))
  if (wek.aan) geluid() // lukt alleen als de browser geluid zonder tik toestaat; anders staat het bij de tips
  setInterval(tips, 10_000)
  // Wie bij de deurbel het scherm aanraakt, wil langer kijken.
  $('over').addEventListener('pointerdown', () => { if (belFilm) { clearTimeout(belEinde); belEinde = setTimeout(filmDicht, 4 * BELTIJD) } })
  $('plek').addEventListener('click', () => ga(tab === 'plekken' ? 'thuis' : 'plekken'))
  setInterval(() => {
    if (!eind && tab !== 'speaker') return
    if (eind && Date.now() >= eind && !gaatAf) { zetTimer(0); gaAf('klaar') }
    werkBij(); tips()
  }, 500)
  kies(localStorage.getItem('plek'))
  klinkVerder()
}
