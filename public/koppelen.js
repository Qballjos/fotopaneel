import { kleurPagina, vanScherm } from '/regels.js'
import { schuiftZelf } from '/schuif.js'

const $ = id => document.getElementById(id)
const wacht = ms => new Promise(klaar => setTimeout(klaar, ms))
let stand = null, pin = '', eerste = null, nieuw = false, bezig = false, beurt = 0, einde = 0, aangeraakt = Date.now(), melding = ''

/** Deze pagina is ook het slot voor de instellingen. */
const slot = location.search === '?slot'
const kiest = () => nieuw || !stand.pin
/** Een code waarvan de tekening hier niet (meer) staat telt niet: dan kan er met de pincode een nieuwe komen. */
const loopt = () => slot ? null : stand.code === 'wacht' && !$('qr').firstChild ? null : stand.code
const tijd = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }

schuiftZelf(document)

function toon() {
  const code = loopt(), vraagPin = !code && (!kiest() || (stand.magPin && !slot))
  $('titel').textContent = code === 'verbonden' ? 'Telefoon verbonden' : code === 'wacht' ? 'Scan met je telefoon' : slot ? 'Instellingen' : 'Koppelen'
  $('uitleg').textContent = code === 'verbonden' ? 'Ga verder op je telefoon. Wat je daar toevoegt, staat hier meteen aan.'
    : code === 'wacht' ? 'Open de camera van je telefoon. Hij moet op je eigen wifi zitten.'
    : melding || (!vraagPin ? 'Er is nog geen pincode. Kies er een op de computer waarop je het paneel beheert: open daar Instellingen en dan Koppelen.'
      : slot ? 'Typ de pincode. Zo kan niet iedereen in huis de instellingen wijzigen. Het is dezelfde pincode als bij Koppelen.'
      : eerste ? 'Typ dezelfde pincode nog een keer.' : (stand.beheer ? 'Tik hieronder op wat je wilt toevoegen. Liever met je telefoon? ' : '') + (kiest() ? 'Kies een pincode van 4 tot 8 cijfers. Die is hierna nodig om iets te koppelen.' : 'Typ de pincode voor een QR-code.'))
  const agendas = `${stand.agendas} agenda${stand.agendas === 1 ? '' : '\'s'}`
  $('stand').replaceChildren(...[['Homey', stand.homey], ['Immich', stand.immich], [stand.fotos ? `${stand.fotos} eigen foto${stand.fotos === 1 ? '' : '\'s'}` : 'Eigen foto\'s', stand.fotos > 0], [stand.agendas ? agendas : 'Agenda', stand.agendas > 0]].map(([naam, aan]) => {
    const li = document.createElement('li'), s = document.createElement('small')
    s.append(aan ? naam.includes('foto') ? 'Toegevoegd' : 'Gekoppeld' : stand.beheer ? 'Toevoegen' : 'Nog niet'); li.classList.toggle('aan', aan)
    if (stand.beheer) { const a = document.createElement('a'); a.href = '/telefoon'; a.append(naam, s); li.append(a) } else li.append(naam, s)
    return li
  }))
  $('stand').hidden = slot
  $('pin').hidden = !vraagPin
  $('code').hidden = !code
  $('qr').hidden = $('link').hidden = code !== 'wacht'
  $('vink').hidden = code !== 'verbonden'
  $('vergeten').hidden = !stand.beheer || kiest()
  $('stippen').textContent = '●'.repeat(pin.length) + '○'.repeat(Math.max(0, 4 - pin.length))
  $('stippen').setAttribute('aria-label', pin ? `${pin.length} cijfers ingevuld` : 'Nog niets ingevuld')
  $('cijfers').querySelector('[value=ok]').disabled = pin.length < 4 || bezig
}

function loop() {
  if (stand?.code) $('over').textContent = `Nog ${tijd(einde - Date.now())} geldig`
}
const neem = s => { stand = s; einde = Date.now() + s.over; toon(); loop() }

async function vraag(inhoud, pad = '/api/koppelen') {
  const r = await fetch(pad, { signal: AbortSignal.timeout(10_000), ...(inhoud && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(inhoud) }) })
  if (!r.ok) throw new Error(await r.text())
  return r.json()
}

async function klaar() {
  if (kiest() && eerste === null) { eerste = pin; pin = ''; melding = ''; return toon() }
  if (kiest() && eerste !== pin) { eerste = null; pin = ''; melding = 'De twee pincodes zijn niet gelijk. Kies opnieuw.'; return toon() }
  bezig = true; beurt++; toon()
  try {
    if (slot) { await vraag({ pin }, '/api/slot'); return location.replace('/instellingen?scherm') }
    const s = await vraag({ pin, ...(nieuw && { nieuw }) })
    $('qr').innerHTML = s.qr; $('link').textContent = s.link
    melding = ''; nieuw = false
    neem(s)
  } catch (e) { melding = e.message }
  pin = ''; eerste = null; bezig = false
  toon()
}

function toets(t) {
  if ($('pin').hidden || bezig) return
  if (t === 'wis') pin = pin.slice(0, -1)
  else if (t === 'ok') { if (pin.length >= 4) return void klaar() } else if (pin.length < 8) pin += t
  toon()
}

$('cijfers').append(...[1, 2, 3, 4, 5, 6, 7, 8, 9, 'wis', 0, 'ok'].map(t => {
  const b = document.createElement('button')
  b.type = 'button'; b.value = t; b.append(t === 'wis' ? 'Wis' : t === 'ok' ? 'OK' : t)
  b.onclick = () => toets(t)
  return b
}))
$('vergeten').onclick = () => { nieuw = true; eerste = null; pin = ''; melding = ''; toon() }
addEventListener('keydown', e => {
  const t = /^\d$/.test(e.key) ? e.key : { Backspace: 'wis', Enter: 'ok' }[e.key]
  if (!t || (e.key === 'Enter' && e.target.matches('a, button'))) return
  e.preventDefault(); toets(t)
})
for (const s of ['pointerdown', 'keydown']) addEventListener(s, () => { aangeraakt = Date.now() }, { capture: true })

fetch('/api/status').then(r => r.json()).then(s => {
  const kleur = () => kleurPagina(vanScherm().thema ?? s.thema, s.zon, Date.now())
  kleur(); setInterval(kleur, 5000)
}).catch(() => {})
setInterval(loop, 1000)
for (;;) {
  try {
    const was = stand && loopt(), dit = beurt, s = await vraag()
    if (!bezig && dit === beurt) { // een antwoord van vóór de nieuwe code telt niet meer
      if (!s.code) $('qr').replaceChildren()
      if (was && !s.code) melding = was === 'verbonden' ? 'Klaar. Typ de pincode als je nog iets wilt koppelen.' : 'De code is verlopen. Typ de pincode voor een nieuwe.'
      neem(s)
      // Zolang er een code loopt blijft de pagina staan; daarna komen de foto's vanzelf terug.
      if (loopt()) aangeraakt = Date.now()
    }
  } catch (e) { if (!stand) $('uitleg').textContent = `Laden mislukt: ${e.message}` }
  if (Date.now() - aangeraakt > 60_000) location.replace('/')
  await wacht(2000)
}
