// Het thema Appie: links het menu, rechts vierkante glazen tegels en één groot vierkant vlak. De onderdelen komen uit menu.js.
import { AANUIT, agenda, agendaStuk, beeld, bewaarWekkers, bladerNaar, buiten, camerakaart, dag, dagnaam, deelVan, ding, DOET, donkerBuiten, duur, ECO, eigenIcoon, el, erbij, gaNaar, graden, hier, hoes, icoon, inWoorden, kaarten, kamer, kiesDag, kiesKamer, kiesSpeaker, kleurbare, kleurring, kleurscherm, klankvelden, knop, kortUur, LIVE, lampkolom, maand, meld, muziek, opnieuw, pauzeer, procent, rust, schakel, scherm, schermkolom, sensorvak, speaker, spelerknoppen, stand, standenVan, standknoppen, start, tekst, timerRest, vak, vanSoort, veegtGraden, wat, weer, weerplaat, wek, wekdagen, WEEK, wisWekker, zet, zetTimer, zetWekker } from './menu.js'
import { alsDeel, maandrooster, naastElkaarLive, restTijd, schuifDag, schuifMaand, vanDeel, vervaagDoek, wanneer } from './regels.js'
import { metLuidspreker } from './piep.js'
import { schuif } from './schuif.js'
import { klokTekst, t } from './taal.js'

const $ = id => document.getElementById(id)

/** Elke glazen tegel toont het stuk van de vervaagde achtergrond dat eronder ligt. Eerst alles meten, dan pas zetten. */
export function glazen() {
  const maten = [...$('vel').querySelectorAll('.glas-a, .kaart, .pil, .glasknop, .kamers button, .weekdagen button, .laag2')].map(e => {
    let x = 0, y = 0
    for (let o = e; o && o.id !== 'menu'; o = o.offsetParent) { x += o.offsetLeft; y += o.offsetTop }
    return [e, `${-x}px ${-y}px`]
  })
  for (const [e, plaats] of maten) if (e.style.getPropertyValue('--plaats') !== plaats) e.style.setProperty('--plaats', plaats)
}

// ---------- tegels ----------

/** Een vierkante tegel: een icoon, met de naam en de stand eronder. Wit betekent aan. */
export function tegel(naam, plaatje, { onclick, klein = el('small'), zeg = '', klas = '', kind = [] } = {}) {
  if (zeg) tekst(klein, zeg)
  return { klein, el: el(onclick ? 'button' : 'div', { class: `glas-a blok ${klas}`, onclick }, plaatje, el('p', {}, el('b', {}, naam), klein), ...kind) }
}
/** Een groot getal in plaats van een icoon. */
const getal = (groot, eenheid, naam, zeg, eigen = {}) => tegel(naam, el('strong', {}, groot, ...(eenheid ? [el('sub', {}, eenheid)] : [])), { zeg, ...eigen })

/** De hele tegel is de schuif: wit vult hem van onderen, of bij zonwering van boven. Alles wat op het wit ligt is een donkere kopie, zodat er alleen iets verschuift. */
function dimtegel(naam, label, plaatje, { klein = el('small'), klas = '', kind = [], ...veeg }) {
  const scherm = klas.includes('scherm'), zin2 = el('small'), kopie = el('div', { class: 'blok' }, plaatje(), el('p', {}, el('b', {}, naam), zin2)), licht = el('div', { class: 'licht', 'aria-hidden': true }, kopie)
  const vlak = el('div', { class: `glas-a blok dim veegvlak ${klas}`, role: 'slider', tabindex: 0, 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100 }, plaatje(), el('p', {}, el('b', {}, naam), klein), licht)
  if (veeg.tijdens) schuif(vlak, veeg)
  else {
    vlak.setAttribute('role', 'button')
    vlak.addEventListener('click', veeg.tik)
    vlak.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); veeg.tik() } })
  }
  return {
    el: kind.length ? el('div', { class: 'blokvak' }, vlak, ...kind) : vlak, vlak,
    bij(w, zin = procent(w)) {
      // De rand van het wit loopt nooit door de naam: die ligt er helemaal op of helemaal buiten.
      const deel = scherm ? 1 - w : w, weg = deel <= .01 ? '100%' : deel >= .99 ? '0%' : scherm ? `(100% - (100% - var(--naamrand)) * ${deel})` : `(100% - var(--naamrand)) * ${1 - w}`
      licht.style.transform = `translateY(calc(${weg} * ${scherm ? -1 : 1}))`; kopie.style.transform = `translateY(calc(${weg} * ${scherm ? 1 : -1}))`
      tekst(klein, zin); tekst(zin2, zin)
      if (veeg.tijdens) { vlak.setAttribute('aria-valuenow', Math.round(w * 100)); vlak.setAttribute('aria-valuetext', zin) } else vlak.setAttribute('aria-pressed', deel > 0)
    },
  }
}
/** Een lamp of een zonnescherm; het rondje rechtsboven opent de kleuren. */
export function dimkolom(d0, { soort, pictogram, deel, zeg, bij, tik, sleepbaar, ring }) {
  const nu = () => ding(d0.id) ?? d0
  const b = dimtegel(d0.naam, d0.naam, () => eigenIcoon(d0, pictogram), { klas: soort, kind: ring ? [ring] : [], tik: () => tik?.(nu()), ...(sleepbaar && { van: () => deel(nu()), tijdens: w => bij(nu(), w) }) })
  return { id: d0.id, el: b.el, bij(d) {
    b.bij(deel(d), d.beschikbaar ? zeg(d, deel(d)) : t('Weg##apparaat'))
    b.vlak.classList.toggle('weg', !d.beschikbaar)
    if (ring) ring.disabled = !d.beschikbaar
  } }
}
/** Een scherm dat alleen omhoog, stop en omlaag kent. */
export function knoppentegel(d, knoppen) {
  const e = tegel(d.naam, eigenIcoon(d, 'zonwering'), { klas: 'metknoppen', zeg: d.waar, kind: [el('div', { class: 'knoppen' }, ...knoppen)] }).el
  return { id: d.id, el: e, bij: x => e.classList.toggle('weg', !x.beschikbaar) }
}
export const lampenblok = (klein, veeg) => {
  const b = dimtegel(t('Lampen'), t('Lampen'), () => icoon('lamp'), veeg)
  return { el: b.el, bij: b.bij }
}

const chevron = omhoog => `<svg viewBox="0 0 58 26" aria-hidden="true"><path d="${omhoog ? 'M5 21L29 6L53 21' : 'M5 5L29 20L53 5'}"/></svg>`
/** De thermostaat. Omhoog of omlaag vegen verandert de temperatuur; de pijltjes wijzen dat aan. */
export function warmteblok(d0, paneel) {
  const s = 'target_temperature', o = d0.opties[s], cijfer = el('div', { class: 'graden' }), onder = el('small')
  const kaart = paneel || el('section', { class: 'glas-a warmte' })
  const pijl = (kant, h) => { const e = el('span', { class: `pijl ${kant}` }); e.innerHTML = chevron(h); return e }
  kaart.append(cijfer, pijl('neer', false), el('p', { class: 'naam' }, el('b', {}, d0.naam), onder), pijl('op', true))
  const veeg = o && veegtGraden(d0, kaart, cijfer, o, false)
  return { id: d0.id, el: kaart, soort: 'klimaat', bij(d) {
    const doel = stand(d, s), meet = d.waarden.measure_temperature, heeft = Number.isFinite(doel), eco = stand(d, ECO) === true
    veeg?.bij(d); kaart.classList.toggle('vast', eco || !o); kaart.classList.toggle('weg', !d.beschikbaar)
    tekst(cijfer, (heeft ? graden(doel) : Number.isFinite(meet) ? graden(meet) : '–').replace('°', ''))
    tekst(onder, !d.beschikbaar ? t('Niet bereikbaar') : [eco ? t('Eco') : d.waar, heeft && Number.isFinite(meet) && graden(meet)].filter(Boolean).join(' • '))
  } }
}

/** De hoes vult de tegel. Een tik opent Muziek; rechtsonder staat speel of pauze. */
export function spelerblok(d0) {
  const plaat = hoes(), titel = el('b'), wie = el('small'), knoppen = spelerknoppen(d0)
  const e = el('section', { class: 'glas-a blok speler' }, plaat.el, el('button', { class: 'naar', 'aria-label': t('Muziek openen'), onclick: () => { gaNaar('speaker'); kiesSpeaker(d0.id) } }), el('p', {}, titel, wie), knoppen.el)
  return { id: d0.id, el: e, bij(d) {
    const { speaker_track: nummer, speaker_artist: artiest } = d.waarden
    tekst(titel, nummer || d.naam); tekst(wie, nummer && d.beschikbaar ? artiest || d.naam : wat(d))
    knoppen.bij(d); plaat.bij(d); e.classList.toggle('weg', !d.beschikbaar)
  } }
}

/** Een klok met wijzers. Een tik opent de wekkers. */
function klokblok() {
  const streep = [...Array(60).keys()].map(m => `<path d="M100 4V${m % 5 ? 8 : 10}" stroke-width="${m % 5 ? 1.1 : 2.2}" transform="rotate(${m * 6} 100 100)"/>`).join('')
    + [...Array(12).keys()].map(u => `<text x="${100 + 74 * Math.sin((u + 1) * Math.PI / 6)}" y="${108.5 - 74 * Math.cos((u + 1) * Math.PI / 6)}">${u + 1}</text>`).join('')
  const wijzer = punt => `<g><path d="M100 100V80" stroke-width="2.600"/><path d="M100 80V${punt}" stroke-width="8.400"/></g>`
  const e = el('button', { class: 'glas-a', onclick: () => gaNaar('wekker') })
  e.innerHTML = `<svg viewBox="0 0 200 200" aria-hidden="true">${streep}${wijzer(63)}${wijzer(42)}<g><path d="M100 114V14" stroke-width="1.600"/></g><circle cx="100" cy="100" r="4.600"/></svg>`
  const [uur, minuut, seconde] = e.querySelectorAll('g')
  const loop = () => {
    const [u, m] = (hier.tijd || '10:09').split(':').map(Number), s = new Date().getSeconds()
    uur.setAttribute('transform', `rotate(${u * 30 + m / 2} 100 100)`); minuut.setAttribute('transform', `rotate(${m * 6} 100 100)`); seconde.setAttribute('transform', `rotate(${s * 6} 100 100)`)
    e.setAttribute('aria-label', `${klokTekst(hier.tijd || '10:09')}, ${t('Wekkers')}`)
  }
  const elke = setInterval(loop, 1000)
  return { id: 'klok', el: el('div', { class: 'klokblok' }, e), bij: loop, stop: () => clearInterval(elke) }
}
function buitenblok() {
  const graad = el('strong'), b = tegel(t('Buiten'), graad, { onclick: () => gaNaar('weer') })
  return { id: 'buiten', el: b.el, bij() { if (weer) { tekst(graad, buiten(weer.graden)); tekst(b.klein, weer.tekst) } } }
}

// ---------- Thuis ----------

/** Twaalf vakken: de thermostaat neemt er vier, de rest één. Wat leeg blijft vult het weer, en daarna worden camera en muziek breder.
 * Een brede tegel past altijd, want elke rij naast en onder de grote heeft een even aantal vakken. */
export function thuisAppie(lijst, knoppen) {
  const klok = klokblok(), groot = lijst.find(k => k.soort === 'klimaat') ?? lijst.find(k => k.el.matches('.camera, .speler')) ?? klok
  const rest = [klok, ...lijst].filter(k => k !== groot)
  groot.el.classList.add('v2')
  let leeg = 8 - rest.length - knoppen.length
  if (leeg > 0 && weer) { rest.push(buitenblok()); leeg-- }
  for (const k of [...rest.filter(k => k.el.matches('.camera')), ...rest.filter(k => k.el.matches('.speler')), ...knoppen, ...lijst.filter(k => k !== groot && !k.el.matches('.camera, .speler'))]) if (leeg-- > 0) k.el.classList.add('b2')
  return [vak('thuis', [groot, ...rest, ...knoppen])]
}

// ---------- een vlak met tegels ernaast ----------

const metVlak = (vlak, tegels) => [el('div', { class: 'metvlak' }, vlak, el('div', { class: `naastvlak${tegels.length > 3 ? ' veel' : ''}` }, ...tegels))]
const kaart = k => { kaarten.push(k); return k.el }
const rondknop = (naam, label, onclick, klas = '') => knop(naam, label, onclick, `bol ${klas}`)
const TEKEN = { kruis: 'M5 5L19 19M19 5L5 19', erbij: 'M12 4V20M4 12H20', goed: 'M4.5 12.500L10 18L20 6.500' }
function bol(teken, label, onclick, klas = '') {
  const b = el('button', { class: `bol ${klas}`, 'aria-label': label, onclick })
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${TEKEN[teken]}"/></svg>`
  return b
}

let warmte = null // de thermostaat die open staat
const luchttegel = k => getal(k.vocht || k.co2, k.vocht ? '%' : '', k.naam, k.luchten ? t('Tijd om te luchten') : k.vocht && k.co2 ? t('{n} ppm CO₂', { n: k.co2 }) : k.vocht ? t('Luchtvochtigheid') : t('ppm CO₂'), { klas: k.luchten ? 'wit' : '' }).el
function klimaat() {
  const alle = vanSoort('klimaat'), lucht = [...beeld.lucht ?? []].sort((a, b) => Boolean(b.luchten) - Boolean(a.luchten))
  // Nieuwe metingen vervangen alleen hun eigen tegels; het grote vlak blijft staan, ook onder je vinger.
  let meters = lucht.map(luchttegel)
  const vorm = l => JSON.stringify(l)
  let was = vorm(beeld.lucht)
  if (lucht.length) kaarten.push({ id: 'lucht', bij() { if (vorm(beeld.lucht) !== was) {
    was = vorm(beeld.lucht)
    const nieuw = [...beeld.lucht ?? []].sort((a, b) => Boolean(b.luchten) - Boolean(a.luchten)).map(luchttegel)
    if (nieuw.length !== meters.length) return void setTimeout(opnieuw)
    meters.forEach((m, i) => m.replaceWith(nieuw[i])); meters = nieuw
  } } })
  if (!alle.length) return [el('div', { class: 'vierkanten' }, ...meters)]
  const d0 = alle.find(d => d.id === warmte) ?? alle.find(d => d.beschikbaar) ?? alle[0], kop = el('p', { class: 'doel' }), vlak = el('section', { class: 'vlak warmte' }, kop)
  const binnen = el('p', { class: 'meet' }), blok = warmteblok(d0, vlak), rij = standknoppen(d0), eco = d0.opties[ECO] && el('button', { onclick: () => { const d = ding(d0.id); zet(d, ECO, stand(d, ECO) !== true) } }, t('Eco'))
  const keuzes = rij ? [] : standenVan(d0).map(m => [m, el('select', { 'aria-label': t('Stand van {naam}', { naam: d0.naam }), onchange: e => zet(ding(d0.id), m, e.target.value) }, ...d0.opties[m].keuzes.map(k => el('option', { value: k.id }, k.naam)))])
  const voet = rij?.el ?? el('div', { class: 'standrij' }, ...keuzes.map(k => k[1]))
  if (eco) voet.append(eco)
  vlak.append(binnen)
  if (voet.children.length) {
    const open = rondknop('klimaat', t('Stand van {naam}', { naam: d0.naam }), () => open.setAttribute('aria-expanded', vlak.classList.toggle('metstanden')), 'rechtsonder')
    open.setAttribute('aria-expanded', false); vlak.append(voet, open)
  }
  const standen = ['thermostat_mode', 'nest_thermostat_mode'].filter(m => d0.opties[m]?.keuzes?.length)
  kaarten.push({ id: d0.id, bij(d) {
    blok.bij(d); rij?.bij(d)
    const m = standen[0], nu = m && stand(d, m), inEco = stand(d, ECO) === true, doet = inEco ? 'eco' : !Number.isFinite(stand(d, 'target_temperature')) || nu === 'off' ? 'uit' : DOET[nu] === 'vlok' ? 'koel' : 'warm'
    vlak.dataset.doet = doet
    const meet = d.waarden.measure_temperature, vocht = beeld.lucht?.find(k => k.id === d.zone)?.vocht, zegt = [Number.isFinite(meet) && graden(meet), vocht && `${vocht}%`].join()
    if (binnen.dataset.was !== zegt) { binnen.dataset.was = zegt; binnen.replaceChildren(...(d.beschikbaar ? [...(Number.isFinite(meet) ? [icoon('klimaat'), graden(meet)] : []), ...(vocht ? [icoon('lucht'), `${vocht}%`] : [])] : [])) }
    tekst(kop, doet === 'eco' ? t('Eco') : doet === 'uit' ? d.opties[m]?.keuzes.find(k => k.id === nu)?.naam ?? t('Binnen') : doet === 'koel' ? t('Koelen naar') : nu === 'heat' || !m ? t('Verwarmen naar') : t('Ingesteld op'))
    eco?.setAttribute('aria-pressed', inEco)
    for (const [k, keuze] of keuzes) if (keuze.value !== stand(d, k)) keuze.value = stand(d, k) ?? ''
  } })
  const andere = alle.filter(d => d !== d0).map(d => {
    const groot = el('strong'), b = tegel(d.naam, groot, { onclick: () => { warmte = d.id; opnieuw() } })
    return kaart({ id: d.id, el: b.el, bij(x) { const g = stand(x, 'target_temperature') ?? x.waarden.measure_temperature; tekst(groot, Number.isFinite(g) ? graden(g) : '–'); tekst(b.klein, x.beschikbaar ? [x.waar, Number.isFinite(x.waarden.measure_temperature) && graden(x.waarden.measure_temperature)].filter(Boolean).join(' • ') : t('Niet bereikbaar')) } })
  })
  return metVlak(vlak, vul([...andere, ...meters]))
}
const timertegel = () => { const b = tegel(t('Timer'), icoon('timer'), { onclick: () => gaNaar('timer') }); return kaart({ id: 'timer', el: b.el, bij() { tekst(b.klein, timerRest() ? restTijd(timerRest()) : t('Uit')) } }) }
/** Nooit een lege kolom naast het vlak. */
function vul(tegels) {
  if (!tegels.length) tegels.push(datumtegel())
  if (tegels.length < 3 && weer) tegels.push(kaart(buitenblok()))
  if (tegels.length < 3) tegels.push(kaart(klokblok()))
  return tegels
}

// ---------- de Woning-schermen: een licht blad met kamers en brede tegels ----------

const KLEUR = { lamp: '#f7c52f', zonwering: '#4db8ea', mood: '#f5953a', schakelaar: '#46c07a', flow: '#7a7ff0', deur: '#4cc4ae', beweging: '#a97df0' }
/** Een apparaat op het blad: links het ronde icoon, daarnaast naam en stand. Wit betekent aan. Met `schakel` is het icoon een eigen knop. */
function hap(naam, plaatje, { kleur, tik, schakelt, label, zeg = '', aan = false } = {}) {
  const klein = el('small'), rond = el(schakelt ? 'button' : 'span', { class: 'rondje', ...(schakelt && { onclick: schakelt, 'aria-label': label }) }, plaatje)
  const e = el('div', { class: 'hap' }, el(tik ? 'button' : 'div', { class: 'hapnaam', ...(tik && { onclick: tik }) }, el('b', {}, naam), klein), rond)
  e.style.setProperty('--k', kleur)
  const zet = (a, zin, weg) => { e.classList.toggle('aan', Boolean(a)); tekst(klein, zin); e.classList.toggle('weg', Boolean(weg)); if (schakelt) rond.setAttribute('aria-pressed', Boolean(a)) }
  zet(aan, zeg)
  return { el: e, zet }
}
const groep = (kop, happen, onclick) => el('section', {}, ...(kop ? [el('h2', {}, onclick ? el('button', { onclick }, kop, el('span', { class: 'pijltje' })) : kop)] : []), el('div', { class: 'happen' }, ...happen))
/** Het blad zelf. Bij één kamer staat zijn naam in het midden, met links de weg terug. */
function huisvlak(titel, knoppen, ...inhoud) {
  const k = kamer && beeld.plaatsen.find(p => p.id === kamer)
  return el('section', { class: `vlak huis${k ? ' een' : ''}` }, el('div', { class: 'rol' },
    ...(k ? [terugknop(t('Alle kamers'), () => kiesKamer(null)), el('h1', {}, k.naam)] : [el('h1', {}, titel)]), ...(knoppen.length ? [el('div', { class: 'pillen' }, ...knoppen)] : []), ...inhoud))
}
function terugknop(label, onclick) {
  const b = el('button', { class: 'terugknop', 'aria-label': label, onclick })
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4.500L7.500 12L15 19.500"/></svg>'
  return b
}
/** Per kamer een kop met tegels; een tik op de kop laat alleen die kamer zien. */
function kamers(titel, soorten, maak, { acties = [], voor, telt } = {}) {
  const dingen = soorten.flatMap(vanSoort), alle = [...beeld.plaatsen.map(p => [p.id, p.naam, dingen.filter(d => d.zone === p.id)]), ['', t('Overig'), dingen.filter(d => !beeld.plaatsen.some(p => p.id === d.zone))]].filter(g => g[2].length)
  if (kamer && !alle.some(g => g[0] === kamer)) kiesAlles()
  const toon = kamer ? alle.filter(g => g[0] === kamer) : alle, hier = toon.flatMap(g => g[2]), vers = l => l.map(d => ding(d.id)).filter(d => d?.beschikbaar)
  const samen = voor && !kamer && alle.length > 1 ? [] : hier.filter(d => !d.scherm && (!voor || d.soort === voor)) // een zonnescherm draai je niet blind uit
  const aantal = telt && el('span', { class: 'telt' }, telt.icoon())
  if (aantal) { const n = el('b'); aantal.append(n); aantal.style.setProperty('--k', telt.kleur); kaarten.push({ id: 'telt', bij() { tekst(n, String(vers(hier).filter(telt.aan).length)) } }) }
  const pillen = [...(aantal ? [aantal] : []), ...(samen.length ? acties.map(([label, doe]) => el('button', { onclick: () => vers(samen).forEach(doe) }, label)) : [])]
  return huisvlak(titel, pillen, ...toon.map(([id, naam, l]) => groep(kamer ? '' : naam, l.map(d => kaart(maak(d))), !kamer && id && alle.length > 1 ? () => kiesKamer(id) : null)))
}
const kiesAlles = () => setTimeout(() => kiesKamer(null))

let bediend = null // het apparaat waarvan de grote schuif naast het blad staat
/** Naast het blad staat de grote schuif van één apparaat; een tik op een ander apparaat wisselt alleen die kolom. */
function bediening(soort, kolom, aan) {
  const naast = el('div', { class: 'naastvlak' })
  let eigen = []
  const kies = id => {
    const d = ding(id)
    if (!d) return
    bediend = id
    for (const k of eigen) { k.stop?.(); kaarten.splice(kaarten.indexOf(k), 1) }
    const k = kolom(d), klok = klokblok()
    k.el.classList.add('h2'); eigen = [k, klok]; kaarten.push(...eigen)
    naast.replaceChildren(k.el, klok.el)
    for (const x of eigen) x.bij(d)
    for (const h of document.querySelectorAll('.hap[data-id]')) h.toggleAttribute('data-open', h.dataset.id === id)
  }
  const alle = vanSoort(soort).filter(d => !kamer || d.zone === kamer), eerst = alle.find(d => d.id === bediend) ?? alle.find(d => d.beschikbaar && aan(d)) ?? alle.find(d => d.beschikbaar) ?? alle[0]
  return { naast, kies, begin: () => { if (eerst) kies(eerst.id) } }
}
function bladMet(soort, titel, kolom, aan, tegelvan, opties) {
  const b = bediening(soort, kolom, aan)
  const blad = kamers(titel, [soort], d => { const k = tegelvan(d, () => b.kies(d.id)); k.el.dataset.id = d.id; return k }, opties)
  b.begin()
  for (const h of blad.querySelectorAll('.hap[data-id]')) h.toggleAttribute('data-open', h.dataset.id === bediend)
  return [el('div', { class: 'metvlak' }, blad, b.naast)]
}
function lampen() {
  if (kleurbare()) return kleurscherm(kleurbare())
  const aan = d => deelVan(d) > 0
  return bladMet('lamp', t('Lampen'), d => lampkolom(d, d.opties.kleur && kleurring(d)), aan, (d, tik) => {
    const h = hap(d.naam, eigenIcoon(d, 'lamp'), { kleur: KLEUR.lamp, tik, label: d.naam, schakelt: () => { const x = ding(d.id); if (x.opties.onoff) zet(x, 'onoff', !stand(x, 'onoff')); tik() } })
    return { id: d.id, el: h.el, bij(x) { const w = deelVan(x); h.zet(x.beschikbaar && w > 0, !x.beschikbaar ? t('Niet bereikbaar') : !w ? t('Uit') : x.opties.dim ? procent(w) : t('Aan'), !x.beschikbaar) } }
  }, { acties: AANUIT, telt: { icoon: () => icoon('lamp'), kleur: KLEUR.lamp, aan } })
}
const schermOpen = d => { const o = d.opties.windowcoverings_set; return o ? alsDeel(o, stand(d, 'windowcoverings_set') ?? o.max) : d.opties.windowcoverings_closed ? Number(!stand(d, 'windowcoverings_closed')) : null }
function zonwering() {
  return bladMet('zonwering', t('Zonwering'), schermkolom, d => schermOpen(d) !== 1, (d, tik) => {
    const weet = schermOpen(d) !== null, h = hap(d.naam, eigenIcoon(d, 'zonwering'), { kleur: KLEUR.zonwering, tik, label: d.naam, ...(weet && { schakelt: () => { const x = ding(d.id); scherm(schermOpen(x) < .5)(x); tik() } }) })
    return { id: d.id, el: h.el, bij(x) { const w = schermOpen(x); h.zet(x.beschikbaar && w > .01, !x.beschikbaar ? t('Niet bereikbaar') : w === null ? '' : w >= .99 ? t('Open') : w <= .01 ? t('Dicht') : t('{w} open', { w: procent(w) }), !x.beschikbaar) } }
  }, { acties: [[t('Open##knop'), scherm(true)], [t('Dicht##knop'), scherm(false)]] })
}
function knoppen() {
  const maak = d => {
    const wissel = d.soort === 'schakelaar', doe = wissel ? () => { const x = ding(d.id); if (x.opties.onoff) schakel(!stand(x, 'onoff'))(x) } : () => start(d, d.soort === 'mood' ? t('{naam} staat aan', { naam: d.naam }) : t('{naam} gestart', { naam: d.naam }))
    const h = hap(d.naam, eigenIcoon(d, d.soort), { kleur: KLEUR[d.soort], tik: doe })
    h.el.classList.toggle('bont', !wissel)
    return { id: d.id, el: h.el, bij(x) { const aan = wissel && stand(x, 'onoff'); h.zet(x.beschikbaar && aan, !x.beschikbaar ? t('Niet bereikbaar') : wissel ? aan ? t('Aan') : t('Uit') : d.soort === 'mood' ? t('Mood') : t('Flow'), !x.beschikbaar); if (wissel) h.el.firstChild.setAttribute('aria-pressed', Boolean(aan)) } }
  }
  return metVlak(kamers(t('Knoppen'), ['mood', 'schakelaar', 'flow'], maak, { acties: AANUIT, voor: 'schakelaar' }), vul([]))
}

// ---------- Beveiliging ----------


const sensorrijen = ({ contact: c, beweging: b }) => [[t('Deuren en ramen'), c, 'deur', KLEUR.deur], [t('Beweging'), b, 'beweging', KLEUR.beweging]].filter(r => r[1]).map(([kop, deel, pictogram, kleur]) =>
  groep(kop, [...deel.nu.map(d => hap(d.naam, eigenIcoon(d, pictogram), { kleur, zeg: d.zegt, aan: true }).el), ...deel.rust.map(d => hap(d.naam, eigenIcoon(d, pictogram), { kleur, zeg: d.zegt }).el)]))
function veilig() {
  const cams = vanSoort('camera'), n = cams.length, sensoren = beeld.dingen.some(d => d.soort === 'contact' || d.soort === 'beweging')
  const live = n === 1 || naastElkaarLive() ? cams.filter(d => !d.live).slice(0, LIVE) : []
  return metVlak(huisvlak(t('Beveiliging'), [],
    ...(n ? [el('h2', {}, t('Camera\'s')), vak('camblad', cams.map(d => camerakaart(d, live.includes(d))))] : []),
    ...(sensoren ? [sensorvak('sensorrijen', sensorrijen)] : [])), vul([]))
}

// ---------- Muziek ----------

function muziekscherm() {
  const scherm = muziek(), d0 = ding(speaker), vlak = scherm.querySelector('.vlak'), plaat = scherm.querySelector(':scope > .hoes .plaat'), alle = vanSoort('speaker'), o = d0.opties.volume_set
  // Achter de hoes ligt dezelfde hoes, heel klein getekend en vervaagd.
  const kleur = () => {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 48
    g.drawImage(plaat, -12, -12, 72, 72)
    vlak.replaceChildren(vervaagDoek(c, 5, .62, 1.15))
  }
  plaat.addEventListener('load', kleur)
  plaat.addEventListener('error', () => vlak.replaceChildren())
  scherm.classList.add('glas-a')
  scherm.prepend(vlak)
  scherm.querySelector(':scope > .glas').remove(); scherm.querySelector(':scope > .blad').remove()
  scherm.append(el('p', { class: 'wie' }, eigenIcoon(d0, 'kast'), el('span', {}, d0.naam)))
  const tegels = alle.length > 1 ? alle.map(d => {
    const b = tegel(d.naam, eigenIcoon(d, 'kast'), { onclick: () => kiesSpeaker(d.id) })
    b.el.setAttribute('aria-current', d.id === d0.id)
    return kaart({ id: d.id, el: b.el, bij(x) { const speelt = x.beschikbaar && stand(x, 'speaker_playing'); b.el.classList.toggle('wit', Boolean(speelt)); tekst(b.klein, !x.beschikbaar ? t('Niet bereikbaar') : speelt ? t('Speelt') : t('Stil')) } })
  }) : []
  if (o && alle.length === 1) { // plaats genoeg: dan is het volume een hoge tegel
    scherm.querySelector(':scope > .volume')?.remove()
    const nu = () => ding(d0.id) ?? d0, b = dimtegel(t('Volume'), t('Volume van {naam}', { naam: d0.naam }), () => icoon('volume'), { klas: 'h2', van: () => alsDeel(o, stand(nu(), 'volume_set') ?? 0), tijdens: w => zet(nu(), 'volume_set', vanDeel(o, w)) })
    tegels.push(kaart({ id: d0.id, el: b.el, bij: d => b.bij(alsDeel(o, stand(d, 'volume_set') ?? 0)) }), kaart(klokblok()))
  } else if (o) {
    const open = rondknop('volume', t('Volume'), () => open.setAttribute('aria-expanded', scherm.classList.toggle('metvolume')), 'luid')
    open.setAttribute('aria-expanded', false); scherm.append(open)
  }
  return metVlak(scherm, alle.length === 1 && o ? tegels : vul(tegels))
}

// ---------- timer en wekkers ----------

/** Een rad van getallen: veeg omhoog of omlaag, of tik op het volgende of vorige. */
function rad(naam, aantal, stap, van, zetOp, toon) {
  const cijfers = [el('span'), el('strong'), el('span')], hoeveel = aantal / stap, op = i => ((i % hoeveel) + hoeveel) % hoeveel * stap
  const e = el('div', { class: 'cijferrad veegvlak', role: 'slider', tabindex: 0, 'aria-label': naam, 'aria-valuemin': 0, 'aria-valuemax': aantal - stap }, ...cijfers)
  let begin = 0
  schuif(e, { rek: hoeveel / 4, van: () => { begin = van() / stap; return .5 }, tijdens: w => zetOp(op(begin + Math.round((w - .5) * hoeveel))), tik: x => { if (!x) return; const r = e.getBoundingClientRect(), y = (x.clientY - r.top) / r.height; if (y < .3) zetOp(op(van() / stap - 1)); else if (y > .7) zetOp(op(van() / stap + 1)) } })
  return { el: e, bij() { const i = Math.round(van() / stap); cijfers.forEach((c, n) => tekst(c, toon(op(i + n - 1)))); e.setAttribute('aria-valuenow', van()); e.setAttribute('aria-valuetext', toon(van())) } }
}
const twee = n => String(n).padStart(2, '0')

/** Een tegel waar de keuzelijst van het apparaat onzichtbaar overheen ligt. */
function klanktegels(soort) {
  const velden = klankvelden(soort), iconen = ['volume', 'flow']
  const uitleg = () => meld(t('Laat een speaker klinken met een flow uit Homey. Hoe dat moet staat bij Instellingen, Geluid.'))
  if (!velden) return [[t('Geluid'), 'volume', metLuidspreker() ? t('Dit scherm') : t('Geen geluid')], [soort === 'wekker' ? t('Bij Stop') : t('Bij Klaar'), 'flow', t('Geen flow')]].map(([naam, i, zeg]) => tegel(naam, icoon(i), { zeg, onclick: uitleg }).el)
  return velden.map(({ naam, keuze }, i) => {
    const zegt = () => keuze.selectedOptions[0]?.textContent ?? '', b = tegel(naam, icoon(iconen[i]), { zeg: zegt(), klas: 'metkeuze', kind: [keuze] })
    keuze.addEventListener('change', () => tekst(b.klein, zegt()))
    return b.el
  })
}

let eigenTijd = null // minuten, als iemand zelf een tijd kiest
function timer() {
  if (timerRest()) return timerLoopt()
  const start = m => { eigenTijd = null; erbij(m); opnieuw() }
  let inhoud
  if (eigenTijd === null) {
    inhoud = [el('h1', {}, t('Timer')), bol('erbij', t('Andere tijd'), () => { eigenTijd = 25; opnieuw() }, 'rechtsboven'),
      el('div', { class: 'tijden-a' }, ...[1, 3, 5, 10, 15, 20, 30, 45, 60].map(m => el('button', { 'aria-label': t('{n} min', { n: m }), onclick: () => start(m) }, el('b', {}, String(m)), t('min'))))]
  } else {
    const uren = rad(t('Uur'), 12, 1, () => Math.floor(eigenTijd / 60), u => { eigenTijd = u * 60 + eigenTijd % 60; alles() }, String), minuten = rad(t('Minuten'), 60, 1, () => eigenTijd % 60, m => { eigenTijd = eigenTijd - eigenTijd % 60 + m; alles() }, twee)
    const alles = () => { uren.bij(); minuten.bij() }
    alles()
    inhoud = [el('div', { class: 'raden' }, uren.el, el('b', {}, ':'), minuten.el), bol('kruis', t('Sluiten'), () => { eigenTijd = null; opnieuw() }, 'linksonder'), bol('goed', t('Start'), () => { if (eigenTijd) start(eigenTijd) }, 'rechtsonder vol')]
  }
  kaarten.push({ id: 'timer', bij() { if (timerRest()) setTimeout(opnieuw) } })
  const eerste = wek.lijst.filter(w => w.aan).sort((a, b) => a.tijd.localeCompare(b.tijd))[0]
  return metVlak(el('section', { class: 'vlak zwart' }, ...inhoud), [...klanktegels('klaar'), tegel(t('Wekkers'), icoon('bel'), { zeg: eerste ? klokTekst(eerste.tijd) : t('Uit'), onclick: () => gaNaar('wekker') }).el])
}
function timerLoopt() {
  const ring = el('div', { class: 'ring60' }), tijd = el('strong'), heel = el('span'), pauze = rondknop('pauze', t('Pauze'), () => { pauzeer(); toon() }, 'rechtsonder vol')
  ring.innerHTML = `<svg viewBox="0 0 600 600" aria-hidden="true">${[...Array(60).keys()].map(i => `<path d="M300 20V52" transform="rotate(${i * 6} 300 300)"/>`).join('')}</svg>`
  const strepen = [...ring.querySelectorAll('path')]
  let was = -1
  const toon = () => {
    if (!timerRest()) return void setTimeout(opnieuw)
    const weg = 60 - Math.ceil(timerRest() / duur * 60)
    if (weg !== was) { was = weg; strepen.forEach((s, i) => s.classList.toggle('leeg', i < weg)) }
    tekst(tijd, restTijd(timerRest())); tekst(heel, t('{n} min', { n: Math.round(duur / 60_000) }))
    pauze.firstChild.src = icoon(rust ? 'speel' : 'pauze').src; pauze.setAttribute('aria-label', rust ? t('Verder') : t('Pauze'))
  }
  kaarten.push({ id: 'timer', bij: toon })
  return metVlak(el('section', { class: 'vlak zwart' }, ring, el('div', { class: 'midden' }, tijd, heel), bol('kruis', t('Stop'), () => { zetTimer(0); opnieuw() }, 'linksonder'), pauze),
    [1, 5, 10].map(m => getal(`+${m}`, '', t('{n} minuut|{n} minuten', { n: m }).replace(/^\d+\s*/, ''), t('erbij'), { onclick: () => erbij(m) }).el))
}

let zetting = null // de wekker die iemand aan het zetten is: pas bij het vinkje telt hij
function wekker() {
  if (zetting) return wekkerZetten()
  const rijen = wek.lijst.map((w, nr) => [w, nr]).sort(([a], [b]) => a.tijd.localeCompare(b.tijd)).map(([w, nr]) => {
    const aan = el('button', { class: 'wip-a', role: 'switch', 'aria-label': klokTekst(w.tijd), 'aria-checked': w.aan, onclick: () => { zetWekker({ aan: !w.aan }, nr); opnieuw() } })
    return el('div', { class: `wekrij${w.aan ? '' : ' uit'}` }, el('button', { class: 'open', onclick: () => { zetting = { nr, ...w }; opnieuw() } }, el('b', {}, klokTekst(w.tijd).split(' ')[0], el('i', {}, klokTekst(w.tijd).split(' ')[1] ?? '')), el('small', {}, wek.lijst[nr].aan || w.dagen.length ? wekdagen(w) : t('Eén keer'))), aan)
  })
  const was = JSON.stringify(wek)
  kaarten.push({ id: 'wekker', bij() { if (JSON.stringify(wek) !== was) setTimeout(opnieuw) } })
  const snooze = wek.snooze && el('button', { class: 'snooze', onclick: () => { bewaarWekkers({ snooze: null }); opnieuw() } }, t('Gaat om {tijd} weer af.', { tijd: klokTekst(wek.snooze.tijd) }), el('b', {}, t('Snooze uit')))
  return metVlak(el('section', { class: 'vlak zwart' }, el('h1', {}, t('Wekkers')), bol('erbij', t('Nieuwe wekker'), () => { zetting = { nr: wek.lijst.length, tijd: '07:00', dagen: [] }; opnieuw() }, 'rechtsonder oranje'), el('div', { class: 'wekrijen' }, ...(snooze ? [snooze] : []), ...rijen)),
    [...klanktegels('wekker'), timertegel()])
}
function wekkerZetten() {
  const nieuw = zetting.nr === wek.lijst.length, zin = el('p', { class: 'welke' }), half = el('small', { class: 'half' })
  const alles = () => {
    uren.bij(); minuten.bij()
    tekst(half, klokTekst(zetting.tijd).split(' ')[1] ?? '')
    dagen.forEach((b, i) => b.setAttribute('aria-pressed', zetting.dagen.includes(WEEK[i])))
    tekst(zin, wekdagen({ ...zetting, klaar: hier.tijd >= zetting.tijd ? hier.dag : '' }))
  }
  const deel = (i, n) => { const d = zetting.tijd.split(':'); d[i] = twee(n); zetting.tijd = d.join(':'); alles() }
  const uren = rad(t('Uur'), 24, 1, () => Number(zetting.tijd.slice(0, 2)), n => deel(0, n), n => klokTekst(`${twee(n)}:00`).split(':')[0]), minuten = rad(t('Minuten'), 60, 5, () => Number(zetting.tijd.slice(3)), n => deel(1, n), twee)
  const dagen = WEEK.map(d => el('button', { 'aria-label': dagnaam(d), onclick: () => { zetting.dagen = zetting.dagen.includes(d) ? zetting.dagen.filter(x => x !== d) : [...zetting.dagen, d]; alles() } }, dagnaam(d, 'short')))
  const klaar = () => { zetting = null; opnieuw() }
  alles()
  const bewaar = () => { const { nr, tijd, dagen } = zetting; if (nieuw) bewaarWekkers({ lijst: [...wek.lijst, { klaar: '' }] }); zetWekker({ tijd, dagen, aan: true }, nr); klaar() }
  return metVlak(el('section', { class: 'vlak zwart' }, el('div', { class: 'raden metdagen' }, uren.el, el('b', {}, ':'), minuten.el, half), el('div', { class: 'dagen-a' }, ...dagen), zin, bol('kruis', t('Annuleren'), klaar, 'linksonder'), bol('goed', t('Zet aan'), bewaar, 'rechtsonder vol')),
    nieuw || wek.lijst.length === 1 ? klanktegels('wekker').concat(kaart(klokblok())) : [...klanktegels('wekker'), tegel(t('Verwijderen'), icoon('kruis'), { zeg: t('Deze wekker'), onclick: () => { wisWekker(zetting.nr); klaar() } }).el])
}
/** Het menu gaat dicht of naar een ander scherm: dan staat er niets meer half open. */
export const allesDicht = () => { bediend = null; maandOpen = false; zetting = null; eigenTijd = null; warmte = null }

// ---------- weer ----------

function weerblad() {
  if (!weer) return [el('p', { class: 'leeg' }, t('Het weer is nu niet bekend.'))]
  const dagen = weer.dagen.filter(d => d.dag >= hier.dag).slice(0, 7), uren = weer.uren.filter(u => u.tijd > Date.now() - 60 * 60_000).slice(0, 6), [nu] = dagen
  const lucht = donkerBuiten ? ['zon', 'maan', 'half'].includes(weer.beeld) ? 'nacht' : 'nachtwolk' : weer.beeld === 'maan' ? 'zon' : weer.beeld
  const tijd = el('time')
  kaarten.push({ id: 'weertijd', bij() { tekst(tijd, klokTekst(hier.tijd || '00:00', true)) } })
  const vlak = el('section', { class: `vlak lucht-a ${lucht}` }, el('div', { class: 'boven' }, el('p', {}, el('b', {}, weerplaat(weer.beeld), weer.tekst), ...(nu ? [el('small', {}, t('Hoogst {max}, laagst {min}', { max: buiten(nu.max), min: buiten(nu.min) }))] : [])), tijd),
    el('strong', {}, buiten(weer.graden)), el('div', { class: 'uren-a' }, ...uren.map((u, i) => el('p', {}, el('small', {}, i ? kortUur(u.uur) : t('Nu')), weerplaat(u.beeld), el('b', {}, buiten(u.graden))))))
  const week = el('div', { class: 'glas-a week-a' }, ...dagen.map(d => el('p', {}, weerplaat(d.beeld), el('span', {}, el('b', {}, d.dag === hier.dag ? t('Vandaag') : inWoorden(d.dag, { weekday: 'long' })), el('small', {}, el('strong', {}, buiten(d.max)), ` ${buiten(d.min)}`)))))
  return metVlak(vlak, dagen.length ? [week] : vul([]))
}

// ---------- agenda ----------

/** Een tegel zoals het icoon van een agenda: de weekdag in rood, met de dag groot eronder. Een tik opent vandaag. */
function datumtegel() {
  const week = el('small'), groot = el('strong'), e = el('button', { class: 'glas-a blok datum-a', 'aria-label': t('Agenda'), onclick: () => { maandOpen = false; if (agenda) kiesDag(agenda.vandaag); gaNaar('agenda') } }, week, groot)
  const d = () => hier.dag || new Date().toLocaleDateString('sv')
  return kaart({ id: 'datum', el: e, bij() { tekst(week, inWoorden(d(), { weekday: 'long' })); tekst(groot, String(Number(d().slice(8)))) } })
}
/** Mengt een kleur met zwart of wit: dit scherm kent color-mix niet altijd. */
const meng = (kleur, naar, deel) => `rgb(${[1, 3, 5].map(i => Math.round(parseInt(kleur.slice(i, i + 2), 16) * (1 - deel) + naar * deel)).join()})`
let maandOpen = false // de hele maand, of de week met de afspraken van één dag
/** Opzij vegen: een week verder, of een maand als die openstaat. */
export const bladerAgenda = n => maandOpen ? bladerNaar(schuifMaand(maand, n)) : kiesDag(schuifDag(dag, n * 7))
export function agendablad() {
  const { vandaag, afspraken, gemist, inloggen } = agenda, jaar = maand.slice(0, 4), naam = inWoorden(`${maand}-01`, { month: 'long' }), titel = jaar === vandaag.slice(0, 4) ? naam : `${naam} ${jaar}`
  const op = d => afspraken.filter(a => a.dag <= d && a.totDag >= d), klaar = agenda.maand === maand
  const letters = el('div', { class: 'letters' }, ...WEEK.map(d => el('small', {}, dagnaam(d, 'narrow'))))
  const dagknop = (d, klik) => el('button', { class: [d.slice(0, 7) !== maand && 'buiten', [0, 6].includes(new Date(d).getUTCDay()) && 'vrij', d === vandaag && 'vandaag', maandOpen && op(d).length && 'bezet'].filter(Boolean).join(' '), 'aria-pressed': d === dag,
    'aria-label': `${inWoorden(d, { weekday: 'long', day: 'numeric', month: 'long' })}, ${t('{n} afspraak|{n} afspraken', { n: op(d).length })}`, onclick: klik }, el('span', {}, String(Number(d.slice(8)))))
  let inhoud
  if (maandOpen) {
    const rooster = el('div', { class: 'dagen7 maandvak' }, ...maandrooster(maand).map(d => dagknop(d, () => { maandOpen = false; kiesDag(d) })))
    // Omhoog of omlaag bladert ook, zoals bij Apple; opzij vegen regelt het menu.
    let van = null
    rooster.addEventListener('pointerdown', e => { van = e })
    rooster.addEventListener('pointerup', e => { const weg = van ? e.clientY - van.clientY : 0, opzij = van ? Math.abs(e.clientX - van.clientX) : 0; van = null; if (Math.abs(weg) > Math.max(50, opzij)) bladerNaar(schuifMaand(maand, weg < 0 ? 1 : -1)) })
    const week = el('button', { class: 'weekknop', 'aria-label': t('Week'), onclick: () => { maandOpen = false; opnieuw() } })
    week.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6H4.010M9 6H20M4 12H4.010M9 12H20M4 18H4.010M9 18H20"/></svg>'
    inhoud = [el('h1', {}, titel), letters, rooster, week]
  } else {
    const begin = schuifDag(dag, -((new Date(dag).getUTCDay() - WEEK[0] + 7) % 7)), strook = el('div', { class: 'dagen7' }, ...Array.from({ length: 7 }, (_, i) => schuifDag(begin, i)).map(d => dagknop(d, () => kiesDag(d))))
    const afspraak = a => {
      const heel = !a.van && !a.tot, e = el('div', { class: `afspraak-a${heel ? ' heel' : ''}` })
      e.innerHTML = heel ? '' : '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.500"/><path d="M12 7V12L15.500 14"/></svg>'
      const klokje = e.firstChild, kop = el('b', {}, a.titel), kleur = /^#[0-9a-f]{6}$/i.test(a.kleur) ? a.kleur : '#0a84ff'
      if (heel) e.append(el('i', {}, el('img', { src: './iconen/vol/agenda.svg', alt: '' })), kop, el('small', {}, t('Hele dag')))
      else e.append(el('i'), el('span', {}, kop, el('small', {}, klokje, [wanneer(a, dag), a.plaats].filter(Boolean).join(' · '))))
      if (a.reeks) e.insertAdjacentHTML('beforeend', '<svg class="reeks" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11V10A3.500 3.500 0 0 1 7.500 6.500H19M16 3L19.500 6.500L16 10M20 13V14A3.500 3.500 0 0 1 16.500 17.500H5M8 14L4.500 17.500L8 21"/></svg>')
      e.style.setProperty('--a', kleur); e.style.setProperty('--licht', meng(kleur, 255, .84)); e.style.setProperty('--lichtinkt', meng(kleur, 0, .56)); e.style.setProperty('--donker', meng(kleur, 0, .74)); e.style.setProperty('--donkerinkt', meng(kleur, 255, .5))
      return e
    }
    const lijst = klaar ? op(dag).map(afspraak) : []
    inhoud = [terugknop(t('Maand'), () => { maandOpen = true; opnieuw() }), el('h1', {}, titel), letters, strook, el('div', { class: 'afspraken-a' }, ...lijst,
      ...(!klaar ? [el('p', {}, agendaStuk ? t('De agenda is nu niet bereikbaar.') : t('Laden…'))] : lijst.length ? [] : [el('p', {}, t('Geen afspraken'))]),
      ...(inloggen ? [el('p', { class: 'mis' }, t('Log opnieuw in bij Instellingen, Koppelen.'))] : gemist ? [el('p', { class: 'mis' }, gemist === 1 ? t('Eén agenda is niet bereikbaar.') : t('{n} agenda\'s zijn niet bereikbaar.', { n: gemist }))] : []))]
  }
  return metVlak(el('section', { class: `vlak agenda-a${maandOpen ? ' maandzicht' : ''}` }, ...inhoud), vul([timertegel()]))
}

/** De schermen die in Appie anders zijn opgebouwd; de rest is het gewone scherm met een andere stijl. */
export const APPIE = { lamp: lampen, zonwering, knoppen, klimaat, veilig, speaker: muziekscherm, timer, wekker, weer: weerblad }
