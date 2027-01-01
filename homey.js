import { SOORTEN, maakHuis } from './huis.js'

const VERVERS = 5 * 60_000, OPNIEUW = 30_000, SENSOR = ['contact', 'beweging']

/** `maakApi` geeft een verbinding van homey-api, of een nagemaakte in de testen. */
export function maakHomey(maakApi, { ververs = VERVERS, opnieuw = OPNIEUW } = {}) {
  let api = null, huis = { plaatsen: [], dingen: new Map(), leeg: [], mensen: [], apparaten: [], lucht: [] }, bereikt = false, fouten = [], wekker = null, bezig = null, dicht = false
  const luisteraars = new Set(), gekoppeld = new Map()
  const meld = () => { for (const fn of luisteraars) fn() }

  /** Houdt de speeltijd bij voor speakers die bij pauze of een nieuw nummer zelf niets doorgeven. */
  function hertel(d, c) {
    const w = d.waarden, nu = Date.now()
    if (!Number.isFinite(w.speaker_position) || !['speaker_playing', 'speaker_track', 'speaker_position'].includes(c)) return
    if (c === 'speaker_track') w.speaker_position = 0
    else if (c === 'speaker_playing' && w.speaker_playing) w.speaker_position += Math.max(0, nu - d.op) / 1000
    d.op = nu
  }

  const koppelStil = (sleutel, apparaat, caps, zoek) => void gekoppeld.set(sleutel, Object.entries(caps).map(([k, c]) => apparaat.makeCapabilityInstance(c, waarde => { const d = zoek(); if (d) d.waarden[k] = waarde })))
  /** Losse lijsten naast de dingen: van een apparaat dat ook een lamp of melder is, blijft die gewoon werken. */
  const STIL = ['apparaten', 'lucht'], stilVan = h => STIL.flatMap(l => h[l].map(a => ({ l, a, sleutel: `${l} ${a.id}` })))

  function koppel(apparaat, ding) {
    if (gekoppeld.has(ding.id)) return
    // Een meter meldt zich elke paar seconden. Die stand wordt alleen onthouden: anders krijgt elk scherm steeds het hele huis opnieuw.
    if (ding.caps) return koppelStil(ding.id, apparaat, ding.caps, () => huis.dingen.get(ding.id))
    const standen = SOORTEN[ding.soort].lees.filter(c => c in ding.waarden)
    gekoppeld.set(ding.id, standen.map(c => apparaat.makeCapabilityInstance(c, waarde => {
      const d = huis.dingen.get(ding.id)
      if (!d || d.waarden[c] === waarde) return
      if (d.soort === 'speaker') hertel(d, c)
      if (SENSOR.includes(d.soort)) d.op = Date.now()
      d.waarden[c] = waarde
      meld()
    })))
  }

  async function haalOp() {
    if (!api) {
      const dit = api = await maakApi()
      // Na een onderbreking kunnen standen verouderd zijn: dan alles opnieuw vragen.
      // Lukt dit niet, dan komt thuis of weg met de gewone verversing mee.
      dit.users.on('user.update', u => {
        const m = dit === api && huis.mensen.find(x => x.id === u.id)
        if (!m) return
        if (u.present !== undefined) m.thuis = u.present
        if (u.asleep !== undefined) m.slaapt = u.asleep
        meld()
      })
      dit.users.connect().catch(() => {})
      api.on?.('disconnect', () => { if (dit !== api) return; bereikt = false; meld(); plan(1000) })
    }
    const vers = { $cache: false, $updateCache: false }
    const [zones, devices] = await Promise.all([api.zones.getZones(vers), api.devices.getDevices(vers)])
    fouten = []
    // Een sleutel zonder recht voor moods of flows mag de rest niet tegenhouden.
    const los = (naam, vraag) => vraag.catch(e => { fouten.push(naam); console.error(`${naam} ophalen mislukt:`, e.message); return {} })
    const [moods, flows, advanced, users] = await Promise.all([
      los('Moods', api.moods.getMoods(vers)), los('Flows', api.flow.getFlows(vers)), los('Advanced flows', api.flow.getAdvancedFlows(vers)), los('Huisgenoten', api.users.getUsers(vers)),
    ])
    const vorig = huis
    huis = maakHuis({ zones, devices, moods, flows, advanced, users })
    // Sommige sensoren melden zich elk uur met dezelfde stand; dan staat de deur nog steeds even lang open en was de beweging niet net.
    for (const d of huis.dingen.values()) {
      const was = SENSOR.includes(d.soort) && vorig.dingen.get(d.id)
      if (was && Object.keys(d.waarden).every(c => was.waarden[c] === d.waarden[c])) d.op = Math.min(was.op || d.op, d.op)
    }
    const blijft = new Set([...huis.dingen.keys(), ...stilVan(huis).map(x => x.sleutel)])
    for (const [id, koppelingen] of gekoppeld) if (!blijft.has(id)) { koppelingen.forEach(k => k.destroy()); gekoppeld.delete(id) }
    for (const d of huis.dingen.values()) if (d.waarden) koppel(devices[d.id], d)
    for (const { l, a: { id, caps }, sleutel } of stilVan(huis)) if (!gekoppeld.has(sleutel)) koppelStil(sleutel, devices[id], caps, () => huis[l].find(a => a.id === id))
    bereikt = true
  }

  function plan(ms) {
    clearTimeout(wekker)
    if (!dicht) wekker = setTimeout(werkBij, ms).unref()
  }
  function werkBij() {
    return bezig ??= haalOp()
      .then(() => plan(ververs), e => { bereikt = false; console.error('Homey niet bereikt:', e.message); plan(opnieuw) })
      .finally(() => { bezig = null; meld() })
  }

  return {
    werkBij,
    get huis() { return huis },
    get bereikt() { return bereikt },
    get fouten() { return fouten },
    luister(fn) { luisteraars.add(fn); return () => luisteraars.delete(fn) },
    /** Na een andere koppeling: alles van de vorige Homey weg en opnieuw verbinden. Open schermen blijven luisteren. */
    async opnieuw(verbind) {
      while (bezig) await bezig
      clearTimeout(wekker)
      const oud = api
      for (const k of gekoppeld.values()) k.forEach(x => x.destroy())
      gekoppeld.clear()
      api = null; huis = { plaatsen: [], dingen: new Map(), leeg: [], mensen: [], apparaten: [], lucht: [] }; bereikt = false; fouten = []
      meld()
      try { await oud?.disconnect?.() } catch { /* de vorige Homey is misschien al weg */ }
      if (verbind) await werkBij()
    },
    stop() { dicht = true; clearTimeout(wekker); for (const k of gekoppeld.values()) k.forEach(x => x.destroy()); return api?.disconnect?.() },

    /** Voert een al goedgekeurde opdracht uit; zie `toegestaan` in huis.js. */
    async doe(ding, stand, waarde) {
      if (ding.soort === 'mood') return void await api.moods.setMood({ id: ding.id })
      if (ding.soort === 'flow') return void await (ding.geavanceerd ? api.flow.triggerAdvancedFlow({ id: ding.id }) : api.flow.triggerFlow({ id: ding.id }))
      const zet = async (c, w) => {
        await api.devices.setCapabilityValue({ deviceId: ding.id, capabilityId: c, value: w })
        if (c in ding.waarden && !/^speaker_(next|prev)$/.test(c) && ding.waarden[c] !== w) { if (ding.soort === 'speaker') hertel(ding, c); ding.waarden[c] = w }
      }
      const wasUit = ding.waarden.onoff === false // vóór het wachten: wie intussen 'uit' zegt, krijgt uit
      if (stand === 'kleur') {
        const wit = waarde.wit !== undefined
        // Tegelijk: Homey voegt tint en verzadiging dan samen tot één verandering van de lamp.
        await Promise.all(wit ? [zet('light_temperature', waarde.wit)] : [zet('light_hue', waarde.tint), zet('light_saturation', waarde.vol)])
        const soort = wit ? 'temperature' : 'color'
        if (ding.opties.kleur.stand && ding.waarden.light_mode !== soort) await zet('light_mode', soort)
      } else await zet(stand, waarde)
      if ((stand === 'kleur' || (stand === 'dim' && waarde > 0)) && wasUit) await zet('onoff', true) // niet elke lamp gaat vanzelf aan
      meld()
    },
    videoAntwoord: async (ding, offer) => (await api.videos.videoOffer({ id: ding.video.id, offer })).answerSdp,
    videoAdres: async ding => (await api.videos.getVideoUrl({ id: ding.video.id })).url,
  }
}
