// Het geluid van het scherm zelf, voor de wekker, de timer en het voorbeeld in de instellingen.

let audio = null
export const klinkt = () => audio?.state === 'running'
/** Van 0 tot 1. Elk scherm onthoudt zijn eigen stand. */
export const luid = () => Number(localStorage.getItem('volume') ?? .55)

/** Geluid mag in een browser pas na een tik; de timer starten is zo'n tik. */
export async function geluid() { try { audio ??= new AudioContext(); await audio.resume() } catch { /* dan alleen het scherm */ } }
export function toon() {
  if (!klinkt()) return
  for (const t of [0, .25, .5]) {
    const o = audio.createOscillator(), g = audio.createGain(), nu = audio.currentTime + t
    o.frequency.value = 880
    g.gain.setValueAtTime(luid() ** 2, nu); // kwadraat: zo klinkt halverwege ook half zo hard
    g.gain.exponentialRampToValueAtTime(.001, nu + .18)
    o.connect(g).connect(audio.destination); o.start(nu); o.stop(nu + .2)
  }
}
