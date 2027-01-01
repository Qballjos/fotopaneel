// Het geluid van het scherm zelf. Alles wordt hier gemaakt uit losse tonen: geen bestanden, dus ook geen rechten van anderen.

/** Elke toon: hoogte in Hz, begin en duur in seconden, sterkte, golfvorm en de hoogte waar hij heen glijdt. Onder 500 Hz hoor je weinig op een klein luidsprekertje. */
const reeks = (hoogtes, stap, duur, ...rest) => hoogtes.map((h, i) => [h, i * stap, duur, ...rest])
export const GELUIDEN = {
  piep: { naam: 'Piep', tonen: reeks([880, 880, 880], .25, .18) },
  digitaal: { naam: 'Digitaal', tonen: [0, .8].flatMap(b => [0, .12, .24, .36].map(t => [2000, b + t, .08, .4, 'square'])) },
  belletjes: { naam: 'Belletjes', tonen: reeks([1047, 1319, 1568, 2093], .16, .9, .6) },
  marimba: { naam: 'Marimba', tonen: reeks([784, 988, 1175, 988, 784, 1175], .17, .35, .9, 'triangle') },
  ochtend: { naam: 'Ochtend', tonen: reeks([523, 659, 784], .4, 1.1, .6) },
  vogels: { naam: 'Vogels', tonen: [0, .28, 1, 1.14, 1.28].flatMap(b => [[2500, b, .1, .5, 'sine', 3400], [3300, b + .1, .1, .4, 'sine', 2600]]) },
  gong: { naam: 'Gong', tonen: [[587, 0, 1.9, .6], [1174, 0, 1.2, .2], [1620, 0, .7, .2]] },
  dingdong: { naam: 'Ding-dong', tonen: [[659, 0, 1.2], [523, .6, 1.3]] },
  winkelbel: { naam: 'Winkelbel', tonen: [0, .22].flatMap(b => [[1760, b, 1, .5], [2637, b, .6, .3]]) },
  drieklank: { naam: 'Drieklank', tonen: reeks([784, 659, 523], .45, 1, .8) },
  zoemer: { naam: 'Zoemer', tonen: [0, .45].map(b => [520, b, .35, .4, 'square']) },
  ping: { naam: 'Ping', tonen: [[1319, 0, .9, .7], [2637, 0, .4, .2]] },
  druppel: { naam: 'Druppel', tonen: [[700, 0, .12, .8, 'sine', 1500], [900, .16, .14, .6, 'sine', 1900]] },
  tweeklank: { naam: 'Tweeklank', tonen: reeks([988, 1319], .14, .5, .6) },
  sirene: { naam: 'Sirene', tonen: [[650, 0, 1, .9, 'sawtooth', 1500], [1500, 1, 1, .9, 'sawtooth', 650]] },
  hooglaag: { naam: 'Hoog-laag', tonen: reeks([960, 770, 960, 770], .5, .5, .9, 'sawtooth') },
  melder: { naam: 'Rookmelder', tonen: reeks([3100, 3100, 3100], .5, .35, .9, 'square') },
  uit: { naam: 'Geen geluid', tonen: [] },
}
/** Het eerste geluid geldt zolang er niets gekozen is. */
const WEKKERS = ['piep', 'digitaal', 'belletjes', 'marimba', 'ochtend', 'vogels', 'gong']
export const KEUZES = { wekker: WEKKERS, klaar: WEKKERS, bel: ['dingdong', 'winkelbel', 'drieklank', 'zoemer', 'gong', 'uit'], melding: ['ping', 'druppel', 'tweeklank', 'uit'], alarm: ['sirene', 'hooglaag', 'melder', 'uit'] }
/** Elk scherm onthoudt zijn eigen keuze. */
export const gekozen = soort => { const g = localStorage.getItem(`geluid-${soort}`); return KEUZES[soort].includes(g) ? g : KEUZES[soort][0] }
export const kies = (soort, geluid) => localStorage.setItem(`geluid-${soort}`, geluid)

let audio = null, vorige = null
export const klinkt = () => audio?.state === 'running'
/** Van 0 tot 1. In de kiosk-app is dit het volume van Android zelf; een gewone browser kan daar niet bij en onthoudt een eigen stand. */
export const luid = () => globalThis.android ? android.volume() : Number(localStorage.getItem('volume') ?? 1)
export const zetLuid = w => globalThis.android ? android.zetVolume(w) : localStorage.setItem('volume', w)

/** Een browser kan niet zien of er een luidspreker is; dat geef je per scherm op. */
export const metLuidspreker = () => localStorage.getItem('luidspreker') !== 'nee'

/** Geluid mag in een browser pas na een tik; de timer starten is zo'n tik. */
export async function geluid() { try { audio ??= new AudioContext(); await audio.resume() } catch { /* dan alleen het scherm */ } }

/** Wat er nog klinkt houdt meteen op. */
export const stilte = () => vorige?.disconnect()

/** `vol`: op volle sterkte, wat het volume ook is. Mag de browser nog geen geluid geven, dan niet alsnog bij een tik van veel later. */
export async function speel(soort, vol = false) {
  if (!metLuidspreker()) return
  const begin = Date.now()
  await geluid()
  if (!klinkt() || Date.now() - begin > 1500) return
  stilte() // een nieuw voorbeeld klinkt niet door het vorige heen
  const uit = vorige = audio.createGain()
  if (vol) globalThis.android?.volop(2500) // Android zet het daarna zelf terug, ook als deze pagina weg is
  uit.gain.value = vol || globalThis.android ? 1 : luid() ** 2 // kwadraat: zo klinkt halverwege ook half zo hard
  uit.connect(audio.destination)
  for (const [hoog, na, duur, sterk = 1, golf = 'sine', naar] of GELUIDEN[gekozen(soort)].tonen) {
    const o = audio.createOscillator(), g = audio.createGain(), nu = audio.currentTime + na
    o.type = golf; o.frequency.setValueAtTime(hoog, nu)
    if (naar) o.frequency.exponentialRampToValueAtTime(naar, nu + duur)
    g.gain.setValueAtTime(sterk, golf === 'sine' || golf === 'triangle' ? nu : nu + duur * .95) // een bel sterft uit, een zoemer en sirene houden aan
    g.gain.exponentialRampToValueAtTime(.001, nu + duur)
    o.connect(g).connect(uit); o.start(nu); o.stop(nu + duur + .02)
  }
}
