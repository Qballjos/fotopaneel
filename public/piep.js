// Het geluid van het scherm zelf, voor de wekker, de timer, de deurbel en de voorbeelden in de instellingen.

let audio = null
export const klinkt = () => audio?.state === 'running'
/** Van 0 tot 1. Elk scherm onthoudt zijn eigen stand. */
export const luid = () => Number(localStorage.getItem('volume') ?? .55)

/** Geluid mag in een browser pas na een tik; de timer starten is zo'n tik. */
export async function geluid() { try { audio ??= new AudioContext(); await audio.resume() } catch { /* dan alleen het scherm */ } }
function noot(hoog, na, duur) {
  if (!klinkt()) return
  const o = audio.createOscillator(), g = audio.createGain(), nu = audio.currentTime + na
  o.frequency.value = hoog
  g.gain.setValueAtTime(luid() ** 2, nu) // kwadraat: zo klinkt halverwege ook half zo hard
  g.gain.exponentialRampToValueAtTime(.001, nu + duur)
  o.connect(g).connect(audio.destination); o.start(nu); o.stop(nu + duur + .02)
}
export const toon = () => { for (const na of [0, .25, .5]) noot(880, na, .18) }

export const metBel = () => localStorage.getItem('bel') !== 'uit'
/** Ding-dong. Mag de browser nog geen geluid geven, dan niet alsnog bij een tik van veel later. */
export async function bel() {
  const begin = Date.now()
  await geluid()
  if (Date.now() - begin < 2000) { noot(659, 0, 1.2); noot(523, .6, 1.8) }
}
