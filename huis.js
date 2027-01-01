import { voortgangVan } from './apparaten.js'
import { luchtVan } from './lucht.js'

// Wat er in huis te zien en te bedienen valt. Hier staan nooit namen, merken of kamers uit een bepaald huis:
// alles wordt gevonden op soort apparaat en plaats in Homey, zoals in huispaneel.

const RAAM = new Set(['blinds', 'curtain', 'shutterblinds', 'windowcoverings'])
/** Meldingen die over alles heen komen. */
const ALARMEN = ['alarm_smoke', 'alarm_co', 'alarm_heat', 'alarm_water']
/** Homey kent beweging en aanwezigheid; welke een sensor geeft verschilt per merk. */
const BEWEGING = ['alarm_motion', 'alarm_presence', 'alarm_occupancy']
const NOOIT = new Set(['lock', 'garagedoor', 'homealarm'])

/**
 * `is`: hoort dit apparaat hierbij. `vanzelf`: verschijnt het zonder vinkje.
 * `huis`: staat los van de gekozen plek. `lees`: standen om te tonen. `bedien`: wat het scherm mag veranderen.
 * De volgorde telt: een apparaat hoort bij de eerste soort die past.
 */
export const SOORTEN = {
  // De meter van het hele huis en de zonnepanelen. Een stopcontact dat zijn eigen verbruik meet hoort hier niet bij.
  stroom: { huis: true, vast: true, vanzelf: () => true, is: (k, c, a) => Boolean(tellers(k, c, a)), lees: [], bedien: [] },
  rook: { huis: true, vast: true, vanzelf: () => true, is: (k, c) => c.alarm_smoke || (k === 'sensor' && ALARMEN.some(a => c[a])), lees: ALARMEN, bedien: [] },
  camera: { huis: true, vanzelf: () => false, is: (k, c, a) => camera(a), lees: [], bedien: [] },
  contact: { huis: true, vanzelf: () => true, is: (k, c) => k === 'sensor' && c.alarm_contact, lees: ['alarm_contact'], bedien: [] },
  // Alleen sensoren: een camera of lamp die ook beweging ziet, blijft een camera of lamp.
  beweging: { huis: true, vanzelf: () => true, is: (k, c) => k === 'sensor' && BEWEGING.some(b => c[b]), lees: BEWEGING, bedien: [] },
  lamp: { vanzelf: () => true, is: (k, c) => k === 'light' && c.onoff, lees: ['onoff', 'dim', 'light_hue', 'light_saturation', 'light_temperature', 'light_mode'], bedien: ['onoff', 'dim'] },
  // Een zonnescherm uitdraaien zonder naar buiten te kijken is niet altijd slim: pas na een vinkje.
  // Sommige melden zich als stopcontact, dus alleen wat zeker voor een raam hangt verschijnt vanzelf.
  zonwering: {
    vanzelf: k => RAAM.has(k), is: (k, c) => c.windowcoverings_set || c.windowcoverings_state || c.windowcoverings_closed,
    lees: ['windowcoverings_set', 'windowcoverings_state', 'windowcoverings_closed'], bedien: ['windowcoverings_set', 'windowcoverings_state', 'windowcoverings_closed'],
  },
  klimaat: {
    vanzelf: k => k === 'thermostat', is: (k, c) => c.target_temperature,
    lees: ['target_temperature', 'measure_temperature', 'thermostat_mode', 'nest_thermostat_mode', 'nest_thermostat_eco'],
    bedien: ['target_temperature', 'thermostat_mode', 'nest_thermostat_mode', 'nest_thermostat_eco'],
  },
  speaker: {
    vanzelf: () => true, is: (k, c) => k === 'speaker' && c.speaker_playing,
    lees: ['speaker_playing', 'volume_set', 'speaker_track', 'speaker_artist', 'speaker_next', 'speaker_prev', 'speaker_shuffle', 'speaker_repeat', 'speaker_position', 'speaker_duration'],
    bedien: ['speaker_playing', 'volume_set', 'speaker_next', 'speaker_prev', 'speaker_shuffle', 'speaker_repeat'],
  },
  // Aan een stopcontact kan ook een server of vriezer hangen.
  schakelaar: { vanzelf: () => false, is: (k, c) => k === 'socket' && c.onoff, lees: ['onoff'], bedien: ['onoff'] },
  mood: { vanzelf: () => true },
  flow: { vanzelf: () => false },
}

/** Welke tellers van dit apparaat het scherm nodig heeft: { rol, caps }, of null als het geen meter of omvormer is. */
function tellers(k, c, a) {
  const e = naam => a.energyObj?.[naam] ?? a.energy?.[naam], eerste = (...l) => l.find(x => x && c[x])
  const caps = l => Object.fromEntries(Object.entries({ w: 'measure_power', ...l }).filter(([, x]) => c[x]))
  if (k === 'solarpanel') return { rol: 'zon', caps: caps({ zon: eerste(e('meterPowerExportedCapability'), 'meter_power') }) }
  if (!e('cumulative')) return null
  const naar = eerste(e('cumulativeExportedCapability'), 'meter_power.exported', 'meter_power.returned')
  // Naast een teller voor teruglevering is de kale meter_power vaak het verschil, dus geen verbruik.
  return { rol: 'net', caps: caps({ van: eerste(e('cumulativeImportedCapability'), 'meter_power.imported', 'meter_power.consumed', !naar && 'meter_power'), naar }) }
}

/** Wat de meters nu zeggen. Staan er meer meters van het hele huis in Homey, dan telt de eerste die bereikbaar is; panelen tellen op. */
export function stroomNu(huis) {
  const bereikbaar = [...huis.dingen.values()].filter(d => d.soort === 'stroom' && d.beschikbaar), net = bereikbaar.find(d => d.rol === 'net'), zon = bereikbaar.filter(d => d.rol === 'zon')
  const vol = l => l.map(d => d.waarden.w).filter(Number.isFinite)
  return {
    meters: [...(net ? [net] : []), ...zon].map(({ id, waarden: { w, ...tel } }) => ({ id, ...tel })),
    w: net?.waarden.w ?? null, zonW: vol(zon).length ? vol(zon).reduce((a, b) => a + Math.abs(b), 0) : null, // een stopcontact met panelen telt negatief
    net: Boolean(net), naar: Boolean(net && 'naar' in net.waarden), zon: zon.length > 0,
  }
}

const camera = a => a.videos?.find(v => v.type === 'camera' && v.videoObj?.id)?.videoObj

/** Vanaf wanneer de speeltijd telt. Een speaker die bij een nieuw nummer geen plaats doorgeeft, begint dan bij 0. */
function telling(caps, waarden) {
  if (!Number.isFinite(waarden.speaker_position)) return
  const toen = c => Date.parse(caps[c]?.lastUpdated) || 0
  if (toen('speaker_track') > toen('speaker_position') + 5000) waarden.speaker_position = 0
  return Math.max(toen('speaker_position'), toen('speaker_track'), toen('speaker_playing'))
}

const laatste = delen => delen.map(s => s.trim()).filter(Boolean).at(-1)
/** "Beneden | Lampen aan -> Alles aan" wordt "Lampen aan". */
export const flownaam = naam => laatste(naam.split(/->|=>|→/).find(s => s.trim())?.split('|') ?? []) ?? naam
/** "Beneden · Eten" wordt "Eten". */
export const moodnaam = naam => laatste(naam.split(/ [·|-] /)) ?? naam

const metDeHand = kaart => kaart?.type === 'start' || Boolean(kaart?.id?.includes(':programmatic_trigger'))

/** Maakt één overzicht van de antwoorden van Homey. */
export function maakHuis({ zones, devices, moods = {}, flows = {}, advanced = {}, users = {} }) {
  const plaatsen = []
  const zet = (ouder, diep) => Object.values(zones).filter(z => (zones[z.parent] ? z.parent : null) === ouder)
    .sort((a, b) => a.name.localeCompare(b.name))
    .forEach(z => { plaatsen.push({ id: z.id, naam: z.name.trim(), ouder, diep }); if (diep < 8) zet(z.id, diep + 1) })
  zet(null, 0)

  const dingen = new Map(), leeg = [], apparaten = [], lucht = []
  for (const a of Object.values(devices)) {
    const klasse = a.virtualClass || a.class, caps = a.capabilitiesObj ?? {}
    if (NOOIT.has(klasse) || NOOIT.has(a.class)) continue
    // Een percentage zegt meer dan het alarm; niet elk apparaat geeft het.
    const batterij = caps.measure_battery?.value
    if (Number.isFinite(batterij) ? batterij <= 10 : caps.alarm_battery?.value === true) leeg.push(a.name.trim())
    // Staat los van de soort: een wasmachine met een lekmelder moet zijn alarm houden.
    const voortgang = voortgangVan(caps)
    if (voortgang) apparaten.push({
      id: a.id, naam: a.name.trim(), zone: a.zone, icoon: a.iconObj?.url ?? undefined, beschikbaar: a.available !== false, caps: voortgang, eenheid: caps[voortgang.rest]?.units,
      waarden: Object.fromEntries(Object.entries(voortgang).map(([k, c]) => [k, caps[c].value ?? null])), op: Math.max(0, ...['deel', 'rest'].map(k => Date.parse(caps[voortgang[k]]?.lastUpdated) || 0)),
    })
    const standen = luchtVan(klasse, caps)
    if (standen) lucht.push({
      id: a.id, naam: a.name.trim(), zone: a.zone, beschikbaar: a.available !== false, caps: standen, icoon: a.iconObj?.url ?? undefined,
      waarden: Object.fromEntries(Object.entries(standen).map(([k, c]) => [k, caps[c].value ?? null])), op: Math.max(...Object.values(standen).map(c => +new Date(caps[c].lastUpdated ?? NaN) || 0)),
    })
    // Een lamp met een hittealarm blijft een lamp; wat verder nergens bij hoort en alarm kan geven is een melder.
    const soort = Object.keys(SOORTEN).find(s => SOORTEN[s].is?.(klasse, caps, a)) ?? (ALARMEN.some(c => caps[c]) ? 'rook' : null)
    if (!soort) continue
    const { lees, bedien, vanzelf } = SOORTEN[soort]
    const opties = {}, waarden = {}
    for (const c of lees) {
      if (!caps[c]) continue
      waarden[c] = caps[c].value ?? null
      if (bedien.includes(c) && caps[c].setable) {
        const { type, min, max, values } = caps[c]
        opties[c] = type === 'number' ? { type, min: min ?? 0, max: max ?? 1 } : type === 'enum' ? { type, keuzes: values?.map(v => ({ id: v.id, naam: v.title })) ?? [] } : { type }
      }
    }
    // Tint en verzadiging horen bij elkaar, en kleur sluit wit uit: daarom één stand `kleur` in plaats van vier losse.
    const zetbaar = c => caps[c]?.setable === true, tint = zetbaar('light_hue') && zetbaar('light_saturation'), wit = zetbaar('light_temperature')
    if (soort === 'lamp' && (tint || wit)) opties.kleur = { type: 'kleur', tint, wit, stand: zetbaar('light_mode') }
    const meter = soort === 'stroom' ? tellers(klasse, caps, a) : {}
    for (const [k, c] of Object.entries(meter.caps ?? {})) waarden[k] = caps[c].value ?? null
    dingen.set(a.id, { ...meter, id: a.id, soort, naam: a.name.trim(), zone: a.zone, vanzelf: vanzelf(klasse), beschikbaar: a.available !== false, scherm: klasse === 'sunshade' || a.class === 'sunshade', icoon: a.iconObj?.url ?? undefined, opties, waarden, video: soort === 'camera' ? camera(a) : null, plaatje: soort === 'camera' ? a.images?.find(i => i.imageObj?.url)?.imageObj.url : null, op: soort === 'speaker' ? telling(caps, waarden) : soort === 'contact' ? Date.parse(caps.alarm_contact.lastUpdated) || Date.now() : soort === 'beweging' ? Math.max(...lees.map(c => Date.parse(caps[c]?.lastUpdated) || 0)) : undefined, hoes: soort === 'speaker' ? a.images?.find(i => i.type === 'media')?.imageObj?.url : null })
  }
  for (const m of Object.values(moods)) dingen.set(m.id, { id: m.id, soort: 'mood', naam: moodnaam(m.name), zone: m.zone, vanzelf: true, beschikbaar: true })
  for (const [lijst, geavanceerd] of [[flows, false], [advanced, true]]) {
    for (const f of Object.values(lijst)) {
      // `triggerable` van Homey zegt dit niet: dat staat ook aan bij flows die op een sensor starten.
      const start = geavanceerd ? Object.values(f.cards ?? {}).some(metDeHand) : metDeHand(f.trigger)
      if (f.enabled && !f.broken && start) dingen.set(f.id, { id: f.id, soort: 'flow', naam: flownaam(f.name), zone: null, vanzelf: false, beschikbaar: true, geavanceerd })
    }
  }
  const mensen = Object.values(users).filter(u => u.enabled !== false && u.name)
    .map(u => ({ id: u.id, naam: u.name.trim().split(/\s+/)[0], thuis: u.present, slaapt: u.asleep, foto: u.avatar })).sort((a, b) => a.naam.localeCompare(b.naam))
  return { plaatsen, dingen, leeg, mensen, apparaten, lucht }
}

/** Is er iemand bij deze bewegingssensoren? Ontbreekt er één of zwijgt hij, dan weten we het niet: null. */
export function iemandBij(huis, ids) {
  const l = ids.map(id => huis.dingen.get(id)), ziet = d => Object.values(d.waarden)
  if (!l.length || !l.every(d => d?.soort === 'beweging' && d.beschikbaar && ziet(d).some(w => typeof w === 'boolean'))) return null
  return { nu: l.some(d => ziet(d).includes(true)), op: Math.max(...l.map(d => d.op ?? 0)) }
}

function eronder(huis, plek) {
  const ids = new Set([plek])
  for (const p of huis.plaatsen) if (ids.has(p.ouder)) ids.add(p.id) // ouders staan altijd eerder in de lijst
  return ids
}

/** Zones waarvan de moods bij deze plek horen: die van de plek zelf, anders van het gebied erboven, anders die eronder. */
function moodzones(huis, plek) {
  const heeft = id => [...huis.dingen.values()].some(d => d.soort === 'mood' && d.zone === id)
  for (let p = huis.plaatsen.find(x => x.id === plek); p; p = huis.plaatsen.find(x => x.id === p.ouder)) if (heeft(p.id)) return new Set([p.id])
  return eronder(huis, plek)
}

/** ID's die zonder vinkjes op deze plek staan. */
export function vanzelfOp(huis, plek) {
  const zones = eronder(huis, plek), moods = moodzones(huis, plek)
  return new Set([...huis.dingen.values()]
    .filter(d => d.vanzelf && !SOORTEN[d.soort].huis && (d.soort === 'mood' ? moods : zones).has(d.zone)).map(d => d.id))
}

const gekozen = (vanzelf, keuze, id) => (vanzelf || Boolean(keuze?.erbij?.includes(id))) && !keuze?.weg?.includes(id)

/** Wat er op een plek te zien en te bedienen is. Zonder geldige plek alleen wat voor het hele huis geldt. */
export function opPlek(huis, plek, keuzes = {}) {
  const bestaat = huis.plaatsen.some(p => p.id === plek)
  const vanzelf = bestaat ? vanzelfOp(huis, plek) : new Set()
  const keuze = Object.hasOwn(keuzes.plaatsen ?? {}, plek ?? '') ? keuzes.plaatsen[plek] : undefined
  // Een vinkje bij een kamer telt ook voor de verdieping en het huis erboven. De diepste plek wint.
  const gevinkt = new Map(), onder = bestaat ? eronder(huis, plek) : new Set()
  for (const p of huis.plaatsen) if (onder.has(p.id)) for (const id of keuzes.plaatsen?.[p.id]?.erbij ?? []) gevinkt.set(id, p.id)
  return [...huis.dingen.values()].filter(d => {
    const s = SOORTEN[d.soort]
    if (s.vast) return true
    if (d.soort === 'speaker' && keuzes.huis?.weg?.includes(d.id)) return false // uitgezet bij Muziek geldt op elke plek
    return s.huis ? gekozen(d.vanzelf, keuzes.huis, d.id) : bestaat && gekozen(vanzelf.has(d.id) || (!d.vanzelf && gevinkt.has(d.id)), keuze, d.id)
  }).map(d => d.soort === 'flow' ? { ...d, zone: gevinkt.get(d.id) } : d) // Homey geeft een flow geen kamer mee
}

/** Met het nummer van Homey erachter: een ander icoon in Homey is dan ook hier meteen anders. */
export const icoonAdres = d => d.icoon && `/icoon/${d.id}?${d.icoon.split('/').at(-1)}`
/** Wat een scherm van een ding te weten krijgt. `zones`: naam per plek. */
export const kaart = (d, plek, zones) => ({
  id: d.id, soort: d.soort, naam: d.naam, zone: d.zone ?? undefined, waar: d.zone && d.zone !== plek ? zones.get(d.zone) ?? '' : '',
  beschikbaar: d.beschikbaar, opties: d.opties, waarden: d.waarden, live: d.video ? d.video.type === 'webrtc' : undefined, op: d.op, hoes: d.hoes ? true : undefined, plaatje: d.plaatje ? true : undefined, scherm: d.scherm || undefined, icoon: icoonAdres(d),
})

/** Is deze opdracht toegestaan op deze plek? Geeft het ding terug, en anders null. */
export function toegestaan(dingen, { id, stand, waarde } = {}) {
  const d = dingen.find(x => x.id === id)
  if (!d) return null
  if (d.soort === 'mood' || d.soort === 'flow') return stand === undefined ? d : null
  if (typeof stand !== 'string' || !Object.hasOwn(d.opties, stand)) return null
  const o = d.opties[stand], deel = x => Number.isFinite(x) && x >= 0 && x <= 1
  const goed = o.type === 'number' ? Number.isFinite(waarde) && waarde >= o.min && waarde <= o.max
    : o.type === 'enum' ? o.keuzes.some(k => k.id === waarde)
      : o.type === 'kleur' ? Boolean(waarde) && (waarde.wit === undefined ? o.tint && deel(waarde.tint) && deel(waarde.vol) : o.wit && deel(waarde.wit))
        : o.type === 'boolean' && typeof waarde === 'boolean'
  return goed ? d : null
}
