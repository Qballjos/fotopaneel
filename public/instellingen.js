import { fotosBijKlok, kleurPagina } from '/regels.js'
import { cijferklok, hoekvoorbeeld, wijzervoorbeeld } from '/klok.js'
import { GETEKEND, tekenKlok } from '/klokken.js'
import { bel, geluid, luid, metBel, toon as piep } from '/piep.js'
import { schuif } from '/schuif.js'

const $ = id => document.getElementById(id)
const KOP = {
  camera: 'Camera\'s', contact: 'Deuren en ramen', lamp: 'Lampen', zonwering: 'Zonwering', klimaat: 'Klimaat',
  speaker: 'Muziek', schakelaar: 'Stopcontacten', mood: 'Moods', flow: 'Flows', mens: 'Huisgenoten',
}
let alles, keuzes, veranderd = false, soort = 'thuis'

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
    b.type = 'button'; b.append(KOP[s] ?? 'Op Thuis'); b.setAttribute('aria-pressed', !zoek && s === soort)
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
    if (naam === 'Kaarten' && dingen.some(d => d.soort === 'lamp')) lijst.unshift({ id: 'lamp', naam: 'Alle lampen' })
    if (!lijst.length) return []
    const h = document.createElement('h4'), div = document.createElement('div'), gekozen = k?.thuis ?? [], vol = lijst.filter(d => gekozen.includes(d.id)).length >= 4
    h.append(naam); div.className = 'lijst'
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

function toon() {
  const metFotoklok = alles.immich || alles.eigenFotos > 0
  $('eigen').textContent = alles.eigenFotos ? `Eigen foto's (${alles.eigenFotos}) ›` : 'Foto\'s toevoegen ›'
  if (location.search === '?scherm') $('eigen').href = '/koppelen' // kiezen doe je op je telefoon, na de QR-code
  const bekend = new Map((alles.albums ?? []).map(a => [a.naam, a.aantal]))
  $('albums').replaceChildren(...[...new Set([...bekend.keys(), ...keuzes.albums])].map(a => vink(a, bekend.has(a) ? `${bekend.get(a) ?? 0} foto's en video's` : alles.albums ? 'Niet gevonden in Immich' : '', keuzes.albums.includes(a), ja => {
    keuzes.albums = keuzes.albums.filter(x => x !== a).concat(ja ? a : [])
  })))
  $('fotouitleg').textContent = !alles.immich ? alles.eigenFotos ? 'Het scherm toont de foto\'s die je zelf hebt toegevoegd.' : 'Er zijn nog geen foto\'s, dus het scherm toont alleen de klok. Voeg ze hieronder zelf toe, of koppel Immich.'
    : bekend.size ? 'Kies welke albums op het scherm komen. Je eigen foto\'s staan er altijd bij.' : 'Er zijn nog geen albums. Maak er een in Immich.'
  const gekozenKlok = () => document.querySelector('[name=klok]:checked')?.value
  const staand = location.search === '?scherm' && matchMedia('(orientation: portrait)').matches, cijfers = cijferklok('10:09', 'glas', staand)
  const klokken = [...(metFotoklok ? [['foto', 'Cijfers op je foto\'s', cijfers], ['hoek', 'Tijd in de hoek', hoekvoorbeeld(staand)]] : []), ['kleur', 'Cijfers op kleur', cijfers], ['wijzers', 'Wijzers', wijzervoorbeeld(10, 9, 36, staand)],
    ...Object.entries(GETEKEND).map(([id, [naam]]) => [id, naam, tekenKlok(id, { tijd: '10:09', staand, beeld: id === 'egel' ? 'regen' : 'half' })])]
  $('klok').append(...klokken.map(([id, naam, tekening]) => {
    const l = document.createElement('label'), v = document.createElement('input'), beeld = document.createElement('span')
    v.type = 'radio'; v.name = 'klok'; v.value = id
    v.checked = id === (!metFotoklok && ['foto', 'hoek'].includes(keuzes.klok) ? 'kleur' : keuzes.klok)
    beeld.className = `voorbeeld ${id}`; beeld.innerHTML = tekening
    l.append(v, beeld, naam)
    return l
  }))
  $('klok').classList.toggle('staand', staand)
  // Een eigen foto in het voorbeeld; lukt dat niet, dan blijft de getekende achtergrond.
  if (metFotoklok) fetch('/api/fotos').then(r => r.json()).then(l => {
    for (const soort of ['foto', 'hoek']) {
      const vak = document.querySelector(`.voorbeeld.${soort}`), [f] = fotosBijKlok(l, soort, staand)
      if (!f) continue
      const i = document.createElement('img')
      i.src = `/foto/${f.id}/klein`; i.alt = ''; i.onerror = () => i.remove()
      vak.prepend(i)
    }
  }).catch(() => {})
  const bijKlok = () => {
    const metFotos = ['foto', 'hoek'].includes(gekozenKlok())
    $('albums').hidden = !alles.immich || !metFotos
    $('perFoto').hidden = !metFotoklok || !metFotos
    $('fotouitleg').hidden = $('eigen').hidden = metFotoklok && !metFotos
    $('liggend').hidden = gekozenKlok() !== 'foto'
  }
  const bijThema = () => {
    kleurPagina(keuzes.thema, alles.zon, Date.now())
    $('themauitleg').hidden = keuzes.thema !== 'automatisch' || Boolean(alles.zon)
  }
  $('thema').value = keuzes.thema ??= 'donker'
  $('thema').addEventListener('change', () => { keuzes.thema = $('thema').value; bijThema() })
  bijThema()
  setInterval(bijThema, 5000)
  $('klok').addEventListener('change', () => { keuzes.klok = gekozenKlok(); bijKlok() })
  bijKlok()
  for (const v of ['fotoSeconden', 'nachtVan', 'nachtTot']) {
    $(v).value = keuzes[v]
    $(v).addEventListener('input', () => { keuzes[v] = v === 'fotoSeconden' ? $(v).valueAsNumber : $(v).value })
  }
  $('thuisSoorten').replaceChildren(...['lamp', 'klimaat', 'camera', 'speaker', 'mood'].map(s => vink(KOP[s], '', !keuzes.thuisUit.includes(s), ja => {
    keuzes.thuisUit = keuzes.thuisUit.filter(x => x !== s).concat(ja ? [] : s)
    thuisCameras()
  })))
  thuisCameras()
  groepen($('huis'), [...alles.dingen.filter(d => d.huis && !d.vast), ...alles.mensen.map(m => ({ ...m, soort: 'mens', waar: '', vanzelf: true }))], d => d.vanzelf, () => keuzes.huis, () => keuzes.huis)
  const speakers = alles.dingen.filter(d => d.soort === 'speaker').sort((a, b) => a.waar.localeCompare(b.waar) || a.naam.localeCompare(b.naam))
  $('geenSpeakers').hidden = speakers.length > 0
  $('speakers').replaceChildren(...speakers.map(d => vink(d.naam, d.waar, !uitBijMuziek(d), ja => {
    keuzes.huis.weg = keuzes.huis.weg.filter(x => x !== d.id).concat(ja ? [] : d.id)
    perPlek()
  }, d.icoon)))
  $('huis').addEventListener('change', () => { thuis(); thuisCameras() })
  $('bel').onclick = async () => {
    const cameras = alles.dingen.filter(d => d.soort === 'camera' && keuzes.huis.erbij.includes(d.id)), p = document.createElement('p')
    try {
      if (!cameras.length) throw new Error('Vink eerst een camera aan en sla dat op.')
      const r = await fetch('/api/bel', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
      if (!r.ok) throw new Error(await r.text())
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
    !alles.albums && 'Immich is niet bereikbaar, dus de albums ontbreken.', !alles.bereikt && 'Homey is niet bereikbaar, dus apparaten kunnen ontbreken.',
    alles.fouten.length && `De Homey-sleutel mag dit niet lezen: ${alles.fouten.join(', ')}.`,
  ].filter(Boolean)
  $('stand').textContent = mis.join(' ') || 'Kies wat er op je schermen staat.'
  $('form').hidden = false
}

function toonDeel(id) {
  for (const b of $('delen').querySelectorAll('button')) { b.setAttribute('aria-current', b.value === id); $(b.value).hidden = b.value !== id }
}
$('delen').addEventListener('click', e => { if (e.target.value) toonDeel(e.target.value) })
toonDeel('rust')
// Een fout ingevuld veld kan in een deel staan dat niet te zien is.
$('form').addEventListener('invalid', e => toonDeel(e.target.closest('section').id), true)

const zetVeranderd = ja => { veranderd = ja; $('knop').disabled = !ja; if (ja) $('bewaard').textContent = 'Nog niet opgeslagen' }
$('form').addEventListener('input', e => { if (e.target.id !== 'zoek' && e.target.id !== 'plek') zetVeranderd(true) })
$('form').addEventListener('submit', async e => {
  e.preventDefault()
  $('knop').disabled = true
  try {
    const r = await fetch('/api/instellingen', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(keuzes) })
    if (!r.ok) throw new Error(await r.text())
    zetVeranderd(false)
    $('bewaard').textContent = 'Opgeslagen'
  } catch (fout) {
    zetVeranderd(true)
    $('bewaard').textContent = `Opslaan mislukt: ${fout.message}`
  }
})
// Het volume hoort bij het scherm waar je voor staat; op een telefoon zou je alleen die telefoon instellen.
if (location.search === '?scherm') {
  let stand = luid()
  const laatZien = () => { $('volume').firstElementChild.style.height = `${stand * 100}%`; $('volume').setAttribute('aria-valuenow', Math.round(stand * 100)) }
  schuif($('volume'), { van: () => stand, tijdens(w) { stand = w; laatZien() }, klaar() { localStorage.setItem('volume', stand); geluid().then(piep) } })
  laatZien()
  $('belkeuze').append(vink('Bel bij aanbellen', 'Alleen op dit scherm', metBel(), ja => { localStorage.setItem('bel', ja ? 'aan' : 'uit'); if (ja) bel() }))
  $('belkeuze').addEventListener('input', e => e.stopPropagation()) // is al bewaard, dus Opslaan hoeft niet
} else { $('volume').hidden = true; $('volumeuitleg').textContent = 'Dit stel je in op het scherm zelf: tik daar in het menu op Instellingen en kies Geluid.' }

// Geopend vanaf het scherm zelf: na een tijd zonder aanraking komen de foto's terug.
if (location.search === '?scherm') {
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
  if (!r.ok) throw new Error(await r.text())
  alles = await r.json(); keuzes = alles.keuzes
  toon(); zetVeranderd(false)
} catch (e) { $('stand').textContent = `Laden mislukt: ${e.message}` }
