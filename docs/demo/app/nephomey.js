// Een verzonnen huis, met de vorm van de echte antwoorden van Homey. Bewust andere namen en een andere indeling dan bij de maker.
const cap = (id, type, value, meer = {}) => [id, { id, type, value, getable: true, setable: true, ...meer }]
const lees = { setable: false }
const ding = (id, klasse, zone, caps = [], meer = {}) => ({ id, name: id, class: klasse, virtualClass: null, zone, available: true, capabilitiesObj: Object.fromEntries(caps), images: [], videos: [], ...meer })
const op = lijst => Object.fromEntries(lijst.map(x => [x.id, x]))
const getal = { min: 0, max: 1 }
const video = type => ({ videos: [{ type: 'camera', id: 'main', title: 'Live', videoObj: { id: `video-${type}`, type } }] })
const hand = { id: 'homey:manager:flow:programmatic_trigger' }, sensor = { id: 'homey:device:deur:alarm_contact_true' }

export const nepAntwoorden = () => structuredClone({
  zones: op([
    { id: 'huis', name: 'Villa', parent: null }, { id: 'onder', name: 'Parterre', parent: 'huis' }, { id: 'boven', name: 'Etage', parent: 'huis' },
    { id: 'salon', name: 'Salon', parent: 'onder' }, { id: 'kook', name: 'Kookhoek', parent: 'onder' },
  ]),
  devices: op([
    ding('lamp-salon', 'light', 'salon', [cap('onoff', 'boolean', true), cap('dim', 'number', 0.6, getal)], { name: 'Booglamp' }),
    ding('lamp-kook', 'light', 'kook', [cap('onoff', 'boolean', false), cap('dim', 'number', 0.3, getal)], { name: 'Kookeiland' }),
    ding('lamp-boven', 'light', 'boven', [cap('onoff', 'boolean', false)], { name: 'Overloop', available: false }),
    ding('stekkerlamp', 'socket', 'salon', [cap('onoff', 'boolean', false)], { name: 'Schemerlamp', virtualClass: 'light' }),
    ding('vriezer', 'socket', 'salon', [cap('onoff', 'boolean', true)], { name: 'Vriezer' }),
    ding('rolgordijn', 'blinds', 'boven', [cap('windowcoverings_set', 'number', 1, getal)], { name: 'Dakraam' }),
    ding('zonnescherm', 'sunshade', 'onder', [cap('windowcoverings_state', 'enum', 'idle', { values: [{ id: 'up', title: 'Omhoog' }, { id: 'idle', title: 'Stil' }, { id: 'down', title: 'Omlaag' }] })], { name: 'Terrasscherm' }),
    ding('klimaat', 'thermostat', 'salon', [cap('target_temperature', 'number', 19, { min: 5, max: 30 }), cap('measure_temperature', 'number', 18.4, lees), cap('thermostat_mode', 'enum', 'heat', { values: [{ id: 'heat', title: 'Verwarmen' }, { id: 'off', title: 'Uit' }] })], { name: 'Thermostaat' }),
    ding('speaker', 'speaker', 'salon', [cap('speaker_playing', 'boolean', true), cap('volume_set', 'number', 0.25, getal), cap('speaker_track', 'string', 'Een liedje', lees), cap('speaker_artist', 'string', 'Een artiest', lees), cap('speaker_next', 'boolean', null), cap('speaker_prev', 'boolean', null), cap('speaker_shuffle', 'boolean', false), cap('speaker_repeat', 'enum', 'none', { values: [{ id: 'none', title: 'Uit' }, { id: 'track', title: 'Nummer' }, { id: 'playlist', title: 'Lijst' }] }), cap('speaker_position', 'number', 84, lees), cap('speaker_duration', 'number', 221, lees)], { name: 'Boekenplank' }),
    ding('deur', 'sensor', 'onder', [cap('alarm_contact', 'boolean', true, lees)], { name: 'Achterdeur' }),
    ding('raam', 'sensor', 'boven', [cap('alarm_contact', 'boolean', false, lees)], { name: 'Slaapkamerraam' }),
    ding('beweging', 'sensor', 'salon', [cap('alarm_motion', 'boolean', true, lees)], { name: 'Bewegingsmelder' }),
    ding('aanwezig', 'sensor', 'kook', [cap('alarm_presence', 'boolean', false, lees)], { name: 'Aanwezigheid' }),
    ding('rookmelder', 'sensor', 'boven', [cap('alarm_smoke', 'boolean', false, lees)], { name: 'Rookmelder etage' }),
    ding('leksensor', 'sensor', 'kook', [cap('alarm_water', 'boolean', false, lees)], { name: 'Leksensor' }),
    ding('cam-rtsp', 'camera', 'onder', [], { name: 'Oprit', ...video('rtsp'), images: [{ type: 'camera', imageObj: { url: '/api/image/oprit' } }] }),
    ding('cam-webrtc', 'doorbell', 'onder', [], { name: 'Deurbel', ...video('webrtc') }),
    ding('wasmachine', 'washer', 'boven', [cap('progress', 'number', null, { ...lees, units: '%' }), cap('operational_state', 'enum', 'stopped', lees), cap('alarm_water', 'boolean', false, lees)], { name: 'Wasmachine' }),
    ding('vaatwasser', 'other', 'kook', [cap('onoff', 'boolean', false), cap('bshc_string.progress', 'string', '0%', lees), cap('bshc_string.remaining_time', 'string', '170:00', lees)], { name: 'Vaatwasser' }),
    ding('luchtmeter', 'sensor', 'boven', [cap('measure_humidity', 'number', 55, lees), cap('measure_co2', 'number', 700, lees)], { name: 'Luchtmeter' }),
    ding('slot', 'lock', 'onder', [cap('locked', 'boolean', true), cap('alarm_contact', 'boolean', false, lees)]),
    ding('garage', 'garagedoor', 'onder', [cap('garagedoor_closed', 'boolean', true), cap('windowcoverings_set', 'number', 0, getal)]),
    ding('alarm', 'homealarm', 'onder', [cap('onoff', 'boolean', false)]),
  ]),
  users: op([
    { id: 'eva', name: 'Eva de Vries', enabled: true, present: true, asleep: false, avatar: 'https://api.athom.com/user/eva' }, { id: 'sam', name: 'Sam', enabled: true, present: false, asleep: false, avatar: 'http://192.168.1.1/x' },
    { id: 'noor', name: 'Noor', enabled: true, present: true, asleep: true, avatar: null }, { id: 'oud', name: 'Oud', enabled: false, present: true, asleep: false, avatar: null },
  ]),
  moods: op([{ id: 'mood-onder', name: 'Parterre · Dineren', zone: 'onder' }, { id: 'mood-boven', name: 'Etage · Slapen', zone: 'boven' }]),
  flows: op([
    { id: 'flow-hand', name: 'Knop | Alles uit -> Lampen uit', enabled: true, broken: false, triggerable: true, trigger: hand },
    { id: 'flow-sensor', name: 'Deur open -> Lamp aan', enabled: true, broken: false, triggerable: true, trigger: sensor },
    { id: 'flow-uit', name: 'Uitgezet', enabled: false, broken: false, trigger: hand }, { id: 'flow-kapot', name: 'Kapot', enabled: true, broken: true, trigger: hand },
  ]),
  advanced: op([
    { id: 'flow-adv', name: 'Welterusten', enabled: true, broken: false, triggerable: false, cards: { a: { type: 'trigger', id: hand.id } } },
    { id: 'flow-adv-sensor', name: 'Beweging', enabled: true, broken: false, cards: { a: { type: 'trigger', id: sensor.id } } },
  ]),
})

/** Zelfde vorm als homey-api. Onthoudt wat er bediend is; `api.stuk` laat opdrachten mislukken, `api.traag` vertraagt ze. */
export function nepApi(antwoorden = nepAntwoorden()) {
  const luisteraars = new Map()
  const api = {
    gedaan: [], stuk: false, traag: 0, videoOffer: 'v=0 antwoord',
    on() {}, async disconnect() {}, async destroy() {},
    zones: { getZones: async () => antwoorden.zones },
    devices: {
      getDevices: async () => Object.fromEntries(Object.values(structuredClone(antwoorden.devices)).map(d => [d.id, {
        ...d, makeCapabilityInstance: (c, fn) => { luisteraars.set(`${d.id} ${c}`, fn); return { destroy() {} } },
      }])),
      async setCapabilityValue({ deviceId, capabilityId, value }) {
        if (api.traag) await new Promise(r => setTimeout(r, api.traag))
        if (api.stuk) throw new Error('apparaat reageert niet')
        api.gedaan.push([deviceId, capabilityId, value])
        api.meld(deviceId, capabilityId, value)
      },
    },
    users: { getUsers: async () => antwoorden.users, connect: async () => {}, on: (_, fn) => { api.mens = fn } },
    moods: { getMoods: async () => antwoorden.moods, setMood: async ({ id }) => { api.gedaan.push(['mood', id]) } },
    flow: {
      getFlows: async () => antwoorden.flows, getAdvancedFlows: async () => antwoorden.advanced,
      triggerFlow: async ({ id }) => { api.gedaan.push(['flow', id]) }, triggerAdvancedFlow: async ({ id }) => { api.gedaan.push(['advanced', id]) },
    },
    videos: {
      videoOffer: async ({ id, offer }) => { api.gedaan.push(['video', id, offer]); return { answerSdp: api.videoOffer, streamId: 's' } },
      getVideoUrl: async ({ id }) => ({ url: `rtsp://nergens/${id}` }),
    },
    /** Doet alsof iemand anders het apparaat bedient. */
    meld(id, c, value) { antwoorden.devices[id].capabilitiesObj[c].value = value; luisteraars.get(`${id} ${c}`)?.(value) },
  }
  return api
}
