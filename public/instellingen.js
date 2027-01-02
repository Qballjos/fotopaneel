import { dimKeuze, duister, fotosAdres, fotosBijKlok, inRust, kleurPagina, metAchtergrond, metBeweging, metDeurbel, metMensen, naastElkaarLive, rustUit, stilKeuze, vanScherm, VAN_SCHERM, werktZichBij, zetCamera, zetDimKeuze, zetStilKeuze, zetVanScherm } from '/regels.js'
import { cijferklok, hoekvoorbeeld, wijzervoorbeeld } from '/klok.js'
import { GETEKEND, tekenKlok } from '/klokken.js'
import { GELUIDEN, KEUZES, gekozen, kies, luid, metLuidspreker, speel, zetLuid } from '/piep.js'
import { dim, metSensor, stand, zetStand } from '/dimmer.js'
import { schuif, schuiftZelf } from '/schuif.js'
import { TALEN, klokTekst, notatie, nu as geldt, t } from '/taal.js'

const $ = id => document.getElementById(id)
/** Uur en minuten van 00:00 tot 23:55. Het tijdvak van de browser volgt de taal van het apparaat, en toont op een Engels lijstje AM en PM. */
function tijdveld(id, tijd, bij) {
  const twee = n => String(n).padStart(2, '0'), nu = tijd.split(':')
  const vakken = [[t('Uur'), 24, 1], [t('Minuten'), 60, 5]].map(([naam, tot, stap], i) => {
    const s = document.createElement('select'), keuzes = Array.from({ length: tot / stap }, (_, n) => twee(n * stap))
    if (!keuzes.includes(nu[i])) keuzes.push(nu[i]) // een eerder gekozen 22:47 blijft staan
    s.append(...keuzes.sort().map(k => new Option(i || !geldt.uur12 ? k : klokTekst(`${k}:00`).replace(':00', ''), k)))
    s.value = nu[i]
    s.setAttribute('aria-label', naam)
    s.addEventListener('input', () => bij(vakken.map(v => v.value).join(':')))
    return s
  })
  $(id).replaceChildren(vakken[0], ':', vakken[1])
}
const KOP = {
  camera: t('Camera\'s'), contact: t('Deuren en ramen'), beweging: t('Beweging'), lamp: t('Lampen'), zonwering: t('Zonwering'), klimaat: t('Klimaat'),
  speaker: t('Muziek'), schakelaar: t('Stopcontacten'), mood: t('Moods'), flow: t('Flows'), mens: t('Huisgenoten'), apparaat: t('Huishoudapparaten'), lucht: t('Lucht##kamer'),
}
/** Geopend op het scherm zelf: Scherm en Thuis gelden dan voor dit apparaat en worden meteen bewaard. */
const HIER = location.search === '?scherm'
let alles, keuzes, gedeeld = {}, begin = {}, veranderd = false, soort = 'thuis'

function vink(naam, onder, aan, zet, icoon) {
  const l = document.createElement('label'), v = document.createElement('input'), t = document.createElement('span')
  v.type = 'checkbox'; v.checked = aan
  v.addEventListener('change', () => zet(v.checked))
  t.append(naam)
  if (onder) { const s = document.createElement('small'); s.append(onder); t.append(s) }
  l.append(v)
  if (icoon) { const i = document.createElement('img'); i.src = icoon; i.alt = ''; i.loading = 'lazy'; i.onerror = () => i.remove(); l.append(i) }
  l.append(t)
  return l
}

/** Alleen het verschil met wat vanzelf gebeurt wordt bewaard: zo verschijnt een nieuwe lamp later vanzelf. */
function groepen(vak, dingen, vanzelf, lees, maak) {
  vak.replaceChildren(...Object.entries(KOP).flatMap(([soort, kop]) => {
    const lijst = dingen.filter(d => d.soort === soort)
    if (!lijst.length) return []
    const h = document.createElement('h3'), div = document.createElement('div')
    h.append(kop); div.className = 'lijst'
    const aan = d => (vanzelf(d) || Boolean(lees()?.erbij.includes(d.id))) && !lees()?.weg.includes(d.id)
    div.append(...lijst.sort((a, b) => aan(b) - aan(a) || a.naam.localeCompare(b.naam)).map(d => vink(d.naam, d.waar, aan(d), ja => {
      const k = maak()
      k.erbij = k.erbij.filter(x => x !== d.id); k.weg = k.weg.filter(x => x !== d.id)
      if (ja !== vanzelf(d)) k[ja ? 'erbij' : 'weg'].push(d.id)
    }, d.icoon)))
    return [h, div]
  }))
}

const uitBijMuziek = d => d.soort === 'speaker' && keuzes.huis.weg.includes(d.id)

/** Wat zonder eigen vinkje op deze plek staat. */
function vanzelfHier(plek) {
  const vanzelf = new Set(alles.vanzelf[plek]), onder = new Set([plek])
  // Een vinkje bij een kamer telt ook voor de plekken erboven, net als in huis.js.
  const zelf = new Set(alles.dingen.filter(d => d.vanzelf).map(d => d.id))
  for (const p of alles.plaatsen) if (onder.has(p.ouder)) { onder.add(p.id); for (const id of keuzes.plaatsen[p.id]?.erbij ?? []) if (!zelf.has(id)) vanzelf.add(id) }
  return vanzelf
}

function perPlek() {
  const plek = $('plek').value, zoek = $('zoek').value.trim().toLowerCase(), vanzelf = vanzelfHier(plek)
  const dingen = alles.dingen.filter(d => !d.huis && !uitBijMuziek(d)), opThuis = !zoek && soort === 'thuis'
  // Eén soort tegelijk, zodat het op het scherm past. Zoeken gaat door alle soorten heen.
  $('soorten').replaceChildren(...['thuis', ...Object.keys(KOP).filter(s => dingen.some(d => d.soort === s))].map(s => {
    const b = document.createElement('button')
    b.type = 'button'; b.append(KOP[s] ?? t('Startscherm')); b.setAttribute('aria-pressed', !zoek && s === soort)
    b.onclick = () => { soort = s; $('zoek').value = ''; perPlek(); $('perplek').scrollTop = 0 }
    if (!zoek && s === soort) requestAnimationFrame(() => b.scrollIntoView({ block: 'nearest', inline: 'nearest' }))
    return b
  }))
  $('thuis').hidden = $('thuisuitleg').hidden = !opThuis
  $('dingen').hidden = $('uitleg').hidden = opThuis
  groepen($('dingen'), dingen.filter(d => zoek ? `${d.naam} ${d.waar}`.toLowerCase().includes(zoek) : d.soort === soort),
    d => vanzelf.has(d.id), () => keuzes.plaatsen[plek], () => keuzes.plaatsen[plek] ??= { erbij: [], weg: [] })
  thuis()
}

const VAKKEN = [['Kaarten', ['klimaat', 'camera', 'speaker']], ['Knoppen', ['mood', 'flow', 'schakelaar']]]
/** De keuze voor het scherm Thuis, alleen uit wat op deze plek staat. */
function thuis() {
  const plek = $('plek').value, vanzelf = vanzelfHier(plek), k = keuzes.plaatsen[plek]
  const hier = d => { const keuze = d.huis ? keuzes.huis : k; return ((d.huis ? d.vanzelf : vanzelf.has(d.id)) || Boolean(keuze?.erbij.includes(d.id))) && !keuze?.weg.includes(d.id) }
  const dingen = alles.dingen.filter(d => hier(d) && !uitBijMuziek(d))
  $('thuis').replaceChildren(...VAKKEN.flatMap(([naam, soorten]) => {
    const lijst = soorten.flatMap(s => dingen.filter(d => d.soort === s))
    if (naam === 'Kaarten' && dingen.some(d => d.soort === 'lamp')) lijst.unshift({ id: 'lamp', naam: t('Alle lampen') })
    if (!lijst.length) return []
    const h = document.createElement('h4'), div = document.createElement('div'), gekozen = k?.thuis ?? [], vol = lijst.filter(d => gekozen.includes(d.id)).length >= 4
    h.append(t(naam)); div.className = 'lijst'
    div.append(...lijst.map(d => {
      const l = vink(d.naam, [KOP[d.soort], d.waar].filter(Boolean).join(' · '), gekozen.includes(d.id), ja => {
        const p = keuzes.plaatsen[plek] ??= { erbij: [], weg: [] }
        p.thuis = (p.thuis ?? []).filter(x => x !== d.id).concat(ja ? d.id : [])
        thuis()
      }, d.icoon)
      l.firstChild.disabled = vol && !gekozen.includes(d.id)
      return l
    }))
    return [h, div]
  }))
}

/** Welke camera op Thuis staat, gekozen aan het beeld van nu. */
function thuisCameras() {
  const lijst = alles.dingen.filter(d => d.soort === 'camera' && keuzes.huis.erbij.includes(d.id)).sort((a, b) => a.naam.localeCompare(b.naam))
  const nu = lijst.find(d => d.id === keuzes.thuisCamera) ?? lijst.find(d => d.beschikbaar) ?? lijst[0] // zelfde keuze als het scherm
  $('thuisCamera').hidden = keuzes.thuisUit.includes('camera')
  $('geenCamera').hidden = lijst.length > 0
  $('cameras').replaceChildren(...lijst.map(d => {
    const l = document.createElement('label'), v = document.createElement('input'), beeld = document.createElement('span'), i = document.createElement('img')
    v.type = 'radio'; v.name = 'camera'; v.checked = d === nu
    v.addEventListener('change', () => { keuzes.thuisCamera = d.id })
    i.loading = 'lazy'; i.src = `/camera/${d.id}/plaatje`; i.alt = ''; i.onerror = () => i.remove()
    beeld.className = 'voorbeeld camera'; beeld.append(i)
    l.append(v, beeld, d.naam)
    return l
  }))
}

const STIJLEN = { homeyview: 'HomeyView', amethist: t('Amethist'), porselein: t('Porselein'), appie: 'Appie' }
const KLEUREN = { donker: t('Donker'), licht: t('Licht'), automatisch: t('Met de zon mee') }
/** Het echte menu van een verzonnen huis, in dit thema en deze taal. */
const themabeeld = (stijl, dag) => `/themas/${geldt.taal}/${stijl}${stijl === 'amethist' ? '' : dag ? '-licht' : '-donker'}${HIER && matchMedia('(orientation: portrait)').matches ? '-staand' : ''}.webp`
const voorbeelden = () => document.querySelectorAll('#stijl img')

/** In het menu staat onder elk onderdeel wat er nu gekozen is. */
function watNu() {
  const aan = soort => alles.dingen.filter(d => d.soort === soort && (soort === 'speaker' ? !uitBijMuziek(d) : keuzes.huis.erbij.includes(d.id))).length
  const nu = {
    uiterlijk: keuzes.stijl === 'amethist' ? STIJLEN.amethist : `${STIJLEN[keuzes.stijl]}, ${KLEUREN[keuzes.thema].toLocaleLowerCase(geldt.taal)}`,
    klokdeel: document.querySelector('[name=klok]:checked')?.parentElement.lastChild.textContent,
    fotodeel: [alles.eigenFotos && t('Eigen foto\'s'), ...keuzes.albums].filter(Boolean).join(', ') || t('Nog geen foto\'s'),
    helder: t('Nachtklok vanaf {tijd}', { tijd: klokTekst(keuzes.nachtVan) }),
    geluid: !HIER ? t('Kies je op het scherm zelf') : metLuidspreker() ? t('Volume {n}%', { n: Math.round(luid() * 100) }) : t('Geen luidspreker'),
    opthuis: t('{n} onderdeel|{n} onderdelen', { n: 5 - keuzes.thuisUit.length }),
    taaldeel: TALEN[geldt.taal],
    apparaat: globalThis.android ? 'Android' : t(innerWidth > innerHeight ? 'Liggend' : 'Staand'),
    overal: t('{n} camera|{n} camera\'s', { n: aan('camera') }), muziekdeel: t('{n} speaker|{n} speakers', { n: aan('speaker') }), perplek: '',
  }
  for (const s of document.querySelectorAll('[data-nu]')) s.textContent = nu[s.dataset.nu]
}

function toon() {
  const metFotoklok = alles.immich || alles.eigenFotos > 0
  $('eigen').textContent = alles.eigenFotos ? t('Eigen foto\'s ({n}) ›', { n: alles.eigenFotos }) : t('Foto\'s toevoegen ›')
  if (HIER) $('eigen').href = '/koppelen' // kiezen doe je op je telefoon, na de QR-code
  const bekend = new Map((alles.albums ?? []).map(a => [a.naam, a.aantal]))
  $('albums').replaceChildren(...[...new Set([...bekend.keys(), ...keuzes.albums])].map(a => vink(a, bekend.has(a) ? t('{n} foto\'s en video\'s', { n: bekend.get(a) ?? 0 }) : alles.albums ? t('Niet gevonden in Immich') : '', keuzes.albums.includes(a), ja => {
    keuzes.albums = keuzes.albums.filter(x => x !== a).concat(ja ? a : [])
  })))
  $('fotouitleg').textContent = !alles.immich ? alles.eigenFotos ? t('Het scherm toont de foto\'s die je zelf hebt toegevoegd.') : t('Er zijn nog geen foto\'s, dus het scherm toont alleen de klok. Voeg ze hieronder zelf toe, of koppel Immich.')
    : bekend.size ? t('Kies welke albums op het scherm komen. Je eigen foto\'s staan er altijd bij.') : t('Er zijn nog geen albums. Maak er een in Immich.')
  const gekozenKlok = () => document.querySelector('[name=klok]:checked')?.value
  const staand = HIER && matchMedia('(orientation: portrait)').matches, cijfers = cijferklok('10:09', 'glas', staand)
  const klokken = [...(metFotoklok ? [['foto', t('Cijfers op je foto\'s'), cijfers], ['hoek', t('Tijd in de hoek'), hoekvoorbeeld(staand)]] : []), ['kleur', t('Cijfers op kleur'), cijfers], ['wijzers', t('Wijzers'), wijzervoorbeeld(10, 9, 36, staand)],
    ...Object.entries(GETEKEND).map(([id, [naam]]) => [id, t(naam), tekenKlok(id, { tijd: '10:09', staand, beeld: id === 'egel' ? 'regen' : 'half' })])]
  $('klok').append(...klokken.map(([id, naam, tekening]) => {
    const l = document.createElement('label'), v = document.createElement('input'), beeld = document.createElement('span')
    v.type = 'radio'; v.name = 'klok'; v.value = id
    v.checked = id === (!metFotoklok && ['foto', 'hoek'].includes(keuzes.klok) ? 'kleur' : keuzes.klok)
    beeld.className = `voorbeeld ${id}`; beeld.innerHTML = tekening; beeld.setAttribute('aria-hidden', true)
    l.append(v, beeld, naam)
    return l
  }))
  $('klok').classList.toggle('staand', staand)
  // Een eigen foto in het voorbeeld; lukt dat niet, dan blijft de getekende achtergrond.
  if (metFotoklok) fetch(HIER ? fotosAdres(keuzes) : '/api/fotos').then(r => r.json()).then(l => {
    for (const soort of ['foto', 'hoek']) {
      const vak = document.querySelector(`.voorbeeld.${soort}`), [f] = fotosBijKlok(l, soort, staand)
      if (!f) continue
      const i = document.createElement('img')
      i.src = `/foto/${f.id}/klein`; i.alt = ''; i.onerror = () => i.remove()
      vak.prepend(i)
    }
    const [f] = fotosBijKlok(l, 'foto', staand) // dezelfde foto ligt wazig achter de instellingen
    if (f) { $('waas').src = `/foto/${f.id}/klein`; $('waas').hidden = false }
  }).catch(() => {})
  const bijKlok = () => {
    const metFotos = ['foto', 'hoek'].includes(gekozenKlok())
    $('albums').hidden = !alles.immich || !metFotos
    $('perFoto').hidden = !metFotoklok || !metFotos
    $('fotouitleg').hidden = $('eigen').hidden = metFotoklok && !metFotos
    $('zonderfoto').hidden = !metFotoklok || metFotos
    $('liggend').hidden = gekozenKlok() !== 'foto'
  }
  // De namen van de talen staan in hun eigen taal: zo vind je de jouwe ook terug als het scherm op een andere staat.
  const landen = new Intl.DisplayNames(notatie(), { type: 'region' }), letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']
  const regios = letters.flatMap(a => letters.map(b => a + b)).filter(c => landen.of(c) !== c && Intl.getCanonicalLocales(`und-${c}`)[0] === `und-${c}` && !['EU', 'EZ', 'UN', 'XA', 'XB', 'ZZ', 'QO'].includes(c))
  $('taal').replaceChildren(new Option(t('Automatisch'), ''), ...Object.entries(TALEN).map(([id, naam]) => new Option(naam, id)))
  $('regio').replaceChildren(new Option(t('Automatisch, waar het huis staat'), ''), ...regios.map(c => [landen.of(c), c]).sort((a, b) => a[0].localeCompare(b[0], geldt.taal)).map(([naam, c]) => new Option(naam, c)))
  for (const k of ['taal', 'regio']) {
    $(k).value = keuzes[k] ?? ''
    $(k).addEventListener('change', () => { keuzes[k] = $(k).value || null; if (HIER) setTimeout(() => location.reload()) }) // eerst bewaren
  }
  let bijGrond = () => {}
  const bijThema = () => {
    kleurPagina(keuzes.thema, alles.zon, Date.now())
    const donker = keuzes.stijl === 'amethist', dag = duister(keuzes.thema, alles.zon, Date.now()) < .5
    $('kleuren').hidden = donker
    $('stijlnaam').textContent = STIJLEN[keuzes.stijl]
    for (const s of Object.keys(STIJLEN)) $(`stijl-${s}`).hidden = keuzes.stijl !== s
    // Alleen wat verandert, want dit loopt elke vijf seconden mee met de zon.
    for (const [i, s] of [[$('voorbeeld'), keuzes.stijl], ...Object.keys(STIJLEN).map((s, n) => [voorbeelden()[n], s])]) { const src = themabeeld(s, dag); if (i.getAttribute('src') !== src) i.src = src }
    bijGrond(dag)
    $('themauitleg').hidden = donker || keuzes.thema !== 'automatisch' || Boolean(alles.zon)
  }
  keuzes.stijl ??= 'homeyview'; keuzes.thema ??= 'donker'
  $('uiterlijk').classList.toggle('staand', staand)
  $('stijl').append(...Object.entries(STIJLEN).map(([id, naam]) => {
    const l = document.createElement('label'), v = document.createElement('input'), beeld = document.createElement('span'), i = document.createElement('img')
    v.type = 'radio'; v.name = 'stijl'; v.value = id; v.checked = id === keuzes.stijl
    i.alt = ''; beeld.className = 'voorbeeld'; beeld.append(i)
    l.append(v, beeld, naam)
    return l
  }))
  $('stijl').addEventListener('change', e => { keuzes.stijl = e.target.value; setTimeout(bijThema) }) // eerst bewaren
  for (const v of document.querySelectorAll('[name=thema]')) v.checked = v.value === keuzes.thema
  $('kleuren').addEventListener('change', e => { keuzes.thema = e.target.value; bijThema() })
  keuzes.achtergrond ??= 'steen'
  const staat = staand ? '-staand' : ''
  const grondkeuze = (naam, id, tekst) => {
    const l = document.createElement('label'), v = document.createElement('input'), beeld = document.createElement('span'), i = document.createElement('img')
    v.type = 'radio'; v.name = naam; v.value = id; i.alt = ''; i.loading = 'lazy'; i.onerror = () => i.remove(); beeld.className = 'voorbeeld'; beeld.append(i)
    l.append(v, beeld, tekst)
    return [l, i, v]
  }
  const gronden = { steen: t('Steen'), blad: t('Blad'), golf: t('Golf'), boog: t('Boog'), foto: t('Eigen foto') }
  const rij = Object.entries(gronden).map(([id, naam]) => [id, ...grondkeuze('grond', id, naam)])
  $('gronden').append(...rij.map(r => r[1]))
  let fotos = null
  const haalFotos = async () => {
    fotos ??= (async () => (await (await fetch(HIER ? fotosAdres(keuzes) : '/api/fotos')).json()).slice(0, 60))().catch(() => [])
    return Array.isArray(fotos = await fotos) ? fotos : []
  }
  bijGrond = async dag => {
    const eigen = keuzes.achtergrond.startsWith('foto:')
    $('grondvak').hidden = keuzes.stijl !== 'appie'
    if ($('grondvak').hidden) return
    for (const [id, , i, v] of rij) {
      v.checked = id === (eigen ? 'foto' : keuzes.achtergrond)
      const src = id !== 'foto' ? `/achtergronden/${id}-${dag ? 'licht' : 'donker'}${staat}.webp` : eigen ? `/foto/${keuzes.achtergrond.slice(5)}/klein` : ''
      if (src && i.getAttribute('src') !== src) i.src = src
    }
    $('grondfotos').hidden = !eigen
    if (eigen) await bouwFotos()
  }
  const bouwFotos = async () => {
    const lijst = await haalFotos()
    if (!$('grondfotos').children.length) $('grondfotos').append(...lijst.map((f, n) => {
      const [l, i, v] = grondkeuze('grondfoto', `foto:${f.id}`, '')
      i.src = `/foto/${f.id}/klein`; v.checked = v.value === keuzes.achtergrond; v.setAttribute('aria-label', t('Eigen foto {n}', { n: n + 1 }))
      return l
    }))
  }
  $('gronden').addEventListener('change', async e => {
    $('geengrond').hidden = true
    if (e.target.value !== 'foto') { keuzes.achtergrond = e.target.value; for (const v of document.querySelectorAll('[name=grondfoto]')) v.checked = false; return void setTimeout(bijThema) } // eerst bewaren
    await bouwFotos()
    const eerste = $('grondfotos').querySelector('input')
    if (eerste) eerste.click()
    else { $('geengrond').hidden = false; bijThema() }
  })
  $('grondfotos').addEventListener('change', e => { keuzes.achtergrond = e.target.value; setTimeout(bijThema) })
  bijThema()
  setInterval(bijThema, 5000)
  $('klok').addEventListener('change', () => { keuzes.klok = gekozenKlok(); bijKlok() })
  bijKlok()
  $('fotoSeconden').value = keuzes.fotoSeconden
  $('fotoSeconden').addEventListener('input', () => { keuzes.fotoSeconden = $('fotoSeconden').valueAsNumber })
  for (const v of ['nachtVan', 'nachtTot']) tijdveld(v, keuzes[v], t => { keuzes[v] = t })
  $('thuisSoorten').replaceChildren(...Object.entries({ lamp: '#ffb12e, #f08400', klimaat: '#ff8f4a, #f4532b', camera: '#25ace8, #247bd2', speaker: '#8a4be0, #5e2bb8', mood: '#d10a9e, #f0127a' }).map(([s, kleur]) => {
    const l = vink(KOP[s], '', !keuzes.thuisUit.includes(s), ja => {
      keuzes.thuisUit = keuzes.thuisUit.filter(x => x !== s).concat(ja ? [] : s)
      thuisCameras()
    }, `/iconen/${s}.svg`), rond = document.createElement('i')
    rond.style.setProperty('--k', `linear-gradient(${kleur})`); rond.append(l.querySelector('img')); l.prepend(rond)
    return l
  }))
  thuisCameras()
  const camsAan = alles.dingen.filter(d => d.soort === 'camera' && keuzes.huis.erbij.includes(d.id)).length
  if (HIER && alles.dingen.some(d => d.soort === 'camera')) {
    $('bewegingdeel').hidden = false
    $('beweging').append(vink(t('Deurbel in beeld'), t('Uit: dit scherm laat niets zien of horen als er wordt gebeld.'), metDeurbel(), ja => localStorage.setItem('deurbel', ja ? 'aan' : 'uit')))
  }
  if (HIER && camsAan > 1) {
    $('bewegingdeel').hidden = false
    $('beweging').append(vink(t('Camera\'s naast elkaar live'), t('Anders zie je een foto die zichzelf ververst, en live beeld na een tik. Hoogstens drie tegelijk; hapert het beeld, zet dit dan uit.'), naastElkaarLive(), ja => localStorage.setItem('live', ja ? 'aan' : 'uit')))
  }
  if (HIER && alles.dingen.some(d => d.soort === 'beweging')) {
    $('bewegingdeel').hidden = false
    $('beweging').append(vink(t('Beweging tonen'), t('In het menu, bij Beveiliging. Bezoek ziet dan ook in welke kamer iemand loopt.'), metBeweging(), ja => localStorage.setItem('beweging', ja ? 'aan' : 'uit')))
  }
  const bewegers = alles.dingen.filter(d => d.soort === 'beweging').sort((a, b) => a.waar.localeCompare(b.waar) || a.naam.localeCompare(b.naam))
  const metCamera = HIER && globalThis.android?.heeftCamera?.()
  if (HIER && (bewegers.length || metCamera)) {
    const na = $('verlatenNa'), toon = () => { $('verlatenBij').hidden = na.value === '0' }
    $('verlatendeel').hidden = false; na.value = dimKeuze().na; toon()
    na.onchange = () => { zetDimKeuze({ na: Number(na.value) }); toon(); zetCamera(true) }
    if (metCamera) {
      const stand = document.createElement('p'), vak = vink(t('Camera van dit scherm'), t('Ziet beweging, geen gezichten. Het beeld blijft in dit scherm en wordt niet bewaard.'), dimKeuze().camera, ja => { zetDimKeuze({ camera: ja }); zetCamera(true); laatZien() }, '/iconen/camera.svg')
      const laatZien = () => {
        const ms = android.gezien()
        stand.hidden = !dimKeuze().camera
        stand.textContent = ms === -2 ? t('De camera heeft geen toestemming. Geef die bij de Android-instellingen, Apps, HomeyView.') : ms === -3 ? t('De camera ziet alleen zwart. Is het schuifje dicht? Zolang dat zo is, dimt dit scherm niet.')
          : ms < 0 ? t('De camera start, of is in gebruik door een andere app.') : t('Laatste beweging: {n} seconde geleden|Laatste beweging: {n} seconden geleden', { n: Math.round(ms / 1000) })
      }
      $('verlatenBij').lastElementChild.append(vak); $('verlatenBij').append(stand)
      zetCamera(); laatZien(); setInterval(laatZien, 1000)
    }
    $('verlatenBij').lastElementChild.append(...bewegers.map(d => vink(d.naam, d.waar, dimKeuze().sensoren.includes(d.id), ja => zetDimKeuze({ sensoren: dimKeuze().sensoren.filter(x => x !== d.id).concat(ja ? d.id : []) }), d.icoon)))
  }
  $('apparaatuitleg').hidden = !alles.apparaten.length
  $('luchtuitleg').hidden = !alles.lucht.length
  groepen($('huis'), [...alles.apparaten, ...alles.lucht, ...alles.dingen.filter(d => d.huis && !d.vast), ...alles.mensen.map(m => ({ ...m, soort: 'mens', waar: '', vanzelf: true }))], d => d.vanzelf, () => keuzes.huis, () => keuzes.huis)
  const speakers = alles.dingen.filter(d => d.soort === 'speaker').sort((a, b) => a.waar.localeCompare(b.waar) || a.naam.localeCompare(b.naam))
  $('geenSpeakers').hidden = speakers.length > 0
  $('speakers').replaceChildren(...speakers.map(d => vink(d.naam, d.waar, !uitBijMuziek(d), ja => {
    keuzes.huis.weg = keuzes.huis.weg.filter(x => x !== d.id).concat(ja ? [] : d.id)
    perPlek()
  }, d.icoon)))
  $('huis').addEventListener('change', () => { thuis(); thuisCameras() })
  $('bel').onclick = async () => {
    const cameras = alles.dingen.filter(d => d.soort === 'camera').sort((a, b) => a.naam.localeCompare(b.naam)), p = document.createElement('p')
    try {
      if (!cameras.length) throw new Error(t('Homey kent nog geen camera met livebeeld.'))
      const r = await fetch('/api/bel', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
      if (!r.ok) throw new Error(t(await r.text()))
      const { link } = await r.json()
      $('bellen').replaceChildren(...cameras.map(d => {
        const l = document.createElement('label'), v = document.createElement('input')
        v.readOnly = true; v.value = link + d.id; v.onfocus = () => v.select()
        l.append(d.naam, v)
        return l
      }))
    } catch (e) { p.append(e.message); $('bellen').replaceChildren(p) }
  }
  $('dingen').addEventListener('change', thuis)
  $('plek').replaceChildren(...alles.plaatsen.map(p => new Option('\u2003'.repeat(p.diep) + p.naam, p.id)))
  // Begin bij de plek van dit scherm: een keuze voor Thuis geldt alleen daar.
  const hier = localStorage.getItem('plek')
  if (alles.plaatsen.some(p => p.id === hier)) $('plek').value = hier
  $('plek').addEventListener('change', perPlek)
  $('zoek').addEventListener('input', perPlek)
  perPlek()
  const mis = [
    !alles.albums && t('Immich is niet bereikbaar, dus de albums ontbreken.'), !alles.bereikt && t('Homey is niet bereikbaar, dus apparaten kunnen ontbreken.'),
    alles.fouten.length && t('De Homey-sleutel mag dit niet lezen: {wat}.', { wat: alles.fouten.map(f => t(f)).join(', ') }),
  ].filter(Boolean)
  $('stand').textContent = mis.join(' ')
  if (!HIER) { $('wie').textContent = t('Nieuw scherm'); for (const p of document.querySelectorAll('.voorwie')) p.hidden = false }
  watNu()
  for (const s of ['input', 'change']) $('form').addEventListener(s, () => setTimeout(watNu), true)
  $('form').hidden = false
}

/** De link komt pas als iemand dit deel opent. */
async function berichtlink(proef) {
  try {
    const r = await fetch('/api/bericht', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ proef }) })
    if (!r.ok) throw new Error(t(await r.text()))
    const { link, qr } = await r.json()
    $('berichtadres').value = link; $('berichtqr').innerHTML = qr
    if (proef) $('berichtzegt').textContent = t('Verstuurd. Het staat nu op je schermen.')
  } catch (e) { $('berichtzegt').textContent = e.message }
}
$('berichtadres').onfocus = () => $('berichtadres').select()
$('proef').onclick = () => berichtlink(t('Dit is een proefbericht'))
$('kopieer').onclick = () => {
  $('berichtadres').select()
  // Het nieuwe klembord werkt alleen met https, en het paneel draait thuis op http.
  $('berichtzegt').textContent = document.execCommand('copy') ? t('Gekopieerd') : t('Kopiëren lukt hier niet. Selecteer de link en kopieer hem zelf.')
}

function toonDeel(id) {
  if (id === 'berichtdeel' && !$('berichtadres').value) berichtlink()
  for (const b of $('delen').querySelectorAll('button')) { b.setAttribute('aria-current', b.value === id); $(b.value).hidden = b.value !== id }
  history.replaceState(null, '', `#${id}`) // na herladen, zoals bij een andere taal, sta je weer hier
}
$('delen').addEventListener('click', e => { const b = e.target.closest('button'); if (b) toonDeel(b.value) })
toonDeel(document.querySelector(`#delen button[value="${CSS.escape(location.hash.slice(1))}"]`)?.value ?? 'uiterlijk')
schuiftZelf(document)
// Een fout ingevuld veld kan in een deel staan dat niet te zien is.
$('form').addEventListener('invalid', e => toonDeel(e.target.closest('section').id), true)

/** De balk met Opslaan is er alleen als er iets op te slaan valt. */
const zetVeranderd = ja => { veranderd = ja; $('knop').disabled = !ja; $('voet').hidden = !ja; if (ja) $('bewaard').textContent = t('Nog niet opgeslagen') }
$('form').addEventListener('input', e => { if (e.target.id !== 'zoek' && e.target.id !== 'plek') zetVeranderd(true) })
$('form').addEventListener('submit', async e => {
  e.preventDefault()
  $('knop').disabled = true
  try {
    const r = await fetch('/api/instellingen', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...keuzes, ...gedeeld }) })
    if (!r.ok) throw new Error(t(await r.text()))
    zetVeranderd(false)
    $('bewaard').textContent = t('Opgeslagen'); $('voet').hidden = false
    setTimeout(() => { $('voet').hidden = !veranderd }, 3000)
  } catch (fout) {
    zetVeranderd(true)
    $('bewaard').textContent = t('Opslaan mislukt: {fout}', { fout: fout.message })
  }
})
// Het volume hoort bij het scherm waar je voor staat; op een telefoon zou je alleen die telefoon instellen.
if (HIER) {
  let terug
  const nuDim = () => dim(alles?.zon)
  $('beeld').hidden = false
  $('beeld').firstElementChild.append(...[['dag', t('Overdag'), 0], ['avond', t("'s Avonds"), 1], ['warmte', t('Warme kleuren')], ...(metSensor() ? [['sensor', t('Lichtsensor')]] : [])].map(([soort, naam, n]) => {
    const vak = document.createElement('div'), balk = document.createElement('div'), vul = document.createElement('i'), t = document.createElement('b')
    balk.className = 'balk'; balk.tabIndex = 0; t.append(naam)
    for (const [k, w] of Object.entries({ role: 'slider', 'aria-orientation': 'vertical', 'aria-label': naam, 'aria-valuemin': 0, 'aria-valuemax': 100 })) balk.setAttribute(k, w)
    const laatZien = () => { vul.style.transform = `translateY(${(1 - stand(soort)) * 100}%)`; balk.setAttribute('aria-valuenow', Math.round(stand(soort) * 100)) }
    // Tijdens het schuiven zie je die stand, ook als het nu nog geen avond is.
    schuif(balk, { van: () => stand(soort), tijdens(w) { clearTimeout(terug); zetStand(soort, w); laatZien(); dim(alles?.zon, n) }, klaar() { terug = setTimeout(nuDim, 2000) } })
    laatZien(); balk.append(vul); vak.append(balk, t)
    return vak
  }))
  $('beelduitleg').textContent = `${globalThis.android ? t("Overdag en 's Avonds regelen via Android de lamp van dit scherm. Warme kleuren legt HomeyView over het beeld; het is meteen bewaard.") : t('Veeg omhoog of omlaag voor de helderheid en de kleur van dit scherm; het is meteen bewaard.')} ${metSensor() ? t('De lichtsensor van dit scherm kiest zelf tussen overdag en \'s avonds. Is het overdag te donker, veeg dan Lichtsensor omhoog.') : t('Rond zonsondergang gaat het vloeiend over in \'s avonds.')}${globalThis.android ? '' : ' ' + t('Nog te fel? Zet dan ook de helderheid in de instellingen van het scherm zelf lager.')}`
  nuDim(); setInterval(nuDim, 60_000)

  $('naarApparaat').hidden = $('rustdeel').hidden = false
  if (globalThis.android) {
    $('zelfdraaien').hidden = true; $('androiddeel').hidden = $('vanAndroid').hidden = false
    $('naarAndroid').onclick = () => android.instellingen()
    if (android.blijf) $('achter').append(vink(t('Ook als een andere app open is'), t('De wekker, de timer, de deurbel en een alarm komen dan toch in beeld. HomeyView blijft op de achtergrond werken; dat kost wat stroom.'), metAchtergrond(), ja => {
      localStorage.setItem('achtergrond-app', ja ? 'aan' : 'uit'); android.blijf(ja)
      if (ja && !android.magNaarVoren()) android.vraagNaarVoren() // Android 10 en nieuwer vraagt hier apart toestemming voor
    }))
  }
  const gedraaid = Number(localStorage.getItem('draai')) || 0, breed = top.innerWidth > top.innerHeight
  $('hangt').append(...[[0, ''], [90, ''], [270, ' andersom'], [180, ' andersom']].map(([slag, om]) => {
    const l = vink(t((breed === !(slag % 180) ? 'Liggend' : 'Staand') + om), '', slag === gedraaid, () => {
      localStorage.setItem('draai', slag)
      zetVeranderd(false); top.location.href = '/' // het draaien begint bij het openen van het paneel
    })
    Object.assign(l.querySelector('input'), { type: 'radio', name: 'draai', checked: slag === gedraaid })
    return l
  }))
  $('inrust').append(...[['straks', t('Volgende afspraak')], ['deuren', t('Wat open staat')], ['batterijen', t('Lege batterijen')], ['berichten', t('Berichten van Homey')], ['apparaten', t('Hoe ver huishoudapparaten zijn')], ['lucht', t('Tijd om te luchten')]].map(([id, naam]) =>
    vink(naam, '', inRust(id), ja => localStorage.setItem('rustUit', ja ? rustUit().filter(x => x !== id) : [...rustUit(), id]))),
  vink(t('Huisgenoten'), t('Ook in het menu'), metMensen(), ja => localStorage.setItem('mensen', ja ? 'aan' : 'uit')))
  $('bijwerken').append(vink(t('Dit scherm werkt zichzelf bij'), t('Als niemand het gebruikt') + (globalThis.android?.versie ? `. Kiosk-app ${android.versie()}` : ''), werktZichBij(), ja => localStorage.setItem('bijwerken', ja ? 'ja' : 'nee')))
  for (const deel of ['uiterlijk', 'klokdeel', 'fotodeel', 'helder', 'opthuis', 'taaldeel', 'apparaat'].map($)) {
    deel.addEventListener('input', e => e.stopPropagation()) // is meteen bewaard, dus Opslaan hoeft niet
    deel.addEventListener('change', () => {
      if (deel.querySelector(':invalid')) return
      const anders = VAN_SCHERM.filter(k => JSON.stringify(keuzes[k]) !== JSON.stringify(begin[k]))
      for (const k of anders) begin[k] = keuzes[k]
      zetVanScherm(Object.fromEntries(anders.map(k => [k, keuzes[k]])))
    })
  }
  let hard
  const laatZien = () => { $('volume').firstElementChild.style.transform = `translateY(${(1 - hard) * 100}%)`; $('volume').setAttribute('aria-valuenow', Math.round(hard * 100)) }
  schuif($('volume'), { van: () => hard, tijdens(w) { hard = w; laatZien() }, klaar() { zetLuid(hard); lees(); watNu(); speel('wekker') } })
  const lees = () => { hard = luid(); laatZien() }
  lees(); addEventListener('focus', lees) // terug uit Android kan het volume anders zijn
  const SOORT = { wekker: t('Wekker'), klaar: t('Timer'), bel: t('Deurbel'), melding: t('Melding'), alarm: t('Alarm') }
  const UITLEG = {
    wekker: t('Kies je bij de wekker op het scherm een flow, dan klinkt die in plaats van dit geluid.'),
    klaar: t('Kies je bij de timer op het scherm een flow, dan klinkt die in plaats van dit geluid.'),
    bel: t('Klinkt als de camera van de deurbel vanzelf in beeld komt. Zet daarvoor de link bij Camera\'s en deuren in een flow.'),
    melding: t("Klinkt één keer als een deur of raam 10 minuten open staat of een batterij bijna leeg is, en bij een bericht van Homey. 's Nachts niet, en alleen voor meldingen die op het scherm aan staan."),
    alarm: t('Voor rook, koolmonoxide, hitte en water. Klinkt altijd op volle sterkte, tot iemand de melding sluit en hooguit 10 minuten. Dit voorbeeld klinkt op het volume hierboven. Vertrouw op het geluid van de melder zelf.'),
  }
  const klanken = soort => {
    $('klanksoorten').replaceChildren(...Object.keys(SOORT).map(s => {
      const b = document.createElement('button')
      b.type = 'button'; b.append(SOORT[s]); b.setAttribute('aria-pressed', s === soort); b.onclick = () => klanken(s)
      return b
    }))
    $('klankuitleg').textContent = UITLEG[soort]
    $('klanken').replaceChildren(...KEUZES[soort].map(g => {
      const l = vink(t(GELUIDEN[g].naam), '', false, () => {}), knop = l.querySelector('input')
      knop.type = 'radio'; knop.name = 'geluid'; knop.checked = gekozen(soort) === g
      knop.addEventListener('click', () => { kies(soort, g); speel(soort) }) // ook wie nog eens tikt hoort het voorbeeld
      return l
    }))
  }
  klanken('wekker')
  $('elkestil').append(vink(t('Elke dag stil'), '', stilKeuze().elke, ja => zetStilKeuze({ elke: ja, hand: null })))
  for (const [id, k] of [['stilVan', 'van'], ['stilTot', 'tot']]) tijdveld(id, stilKeuze()[k], t => zetStilKeuze({ [k]: t, hand: null }))
  for (const d of ['elkestil', 'stiltijden']) $(d).addEventListener('input', e => e.stopPropagation()) // is al bewaard, dus Opslaan hoeft niet
  const toonKeuzes = () => { $('metgeluid').hidden = !metLuidspreker(); $('viahomey').open = !metLuidspreker() }
  $('luidspreker').append(vink(t('Dit scherm heeft een luidspreker'), '', metLuidspreker(), ja => { localStorage.setItem('luidspreker', ja ? 'ja' : 'nee'); toonKeuzes() }))
  $('luidspreker').addEventListener('input', e => e.stopPropagation())
  toonKeuzes()
  $('klanken').addEventListener('input', e => e.stopPropagation()) // is al bewaard, dus Opslaan hoeft niet
} else { $('metgeluid').hidden = true; $('luidspreker').className = ''; $('luidspreker').textContent = t('De geluiden van een scherm kies je op dat scherm zelf: tik daar in het menu op Instellingen en kies Geluid.') }

// Geopend vanaf het scherm zelf: na een tijd zonder aanraking komen de foto's terug.
if (HIER) {
  document.body.classList.add('scherm')
  let wekker
  const herstart = () => { clearTimeout(wekker); wekker = setTimeout(() => { veranderd = false; location.replace('/') }, 3 * 60_000) }
  const timer = Number(localStorage.getItem('timer')) // loopt hij af, dan hoort het paneel dat te tonen
  if (timer) setTimeout(() => { if (!veranderd) location.replace('/') }, Math.max(0, timer - Date.now()))
  for (const s of ['pointerdown', 'keydown', 'input', 'scroll']) addEventListener(s, herstart, { passive: true, capture: true })
  herstart()
}
addEventListener('beforeunload', e => { if (veranderd) e.preventDefault() })

try {
  const r = await fetch('/api/instellingen')
  if (!r.ok) throw new Error(t(await r.text()))
  alles = await r.json(); keuzes = alles.keuzes
  if (HIER) {
    // De keuzes van dit scherm mogen bij Opslaan niet die van alle schermen worden.
    gedeeld = Object.fromEntries(VAN_SCHERM.map(k => [k, keuzes[k]]))
    keuzes = { ...keuzes, ...vanScherm() }
    begin = Object.fromEntries(VAN_SCHERM.map(k => [k, keuzes[k]]))
  }
  toon(); zetVeranderd(false)
} catch (e) { $('stand').textContent = t('Laden mislukt: {fout}', { fout: e.message }) }
