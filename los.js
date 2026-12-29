// Maakt de persoon of het dier op een foto los, zodat de klok erachter kan staan. Eén keer per foto; daarna uit de map.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { Worker } from 'node:worker_threads'
import { CIJFER, CIJFERS, SCHERM, weergave } from './public/regels.js'

export const N = 320
const WACHT = 90_000

/**
 * Is het losgemaakte deel bruikbaar? Het moet voor de cijfers langs lopen tot eronder (een half stuk heuvel ziet er raar uit)
 * en elk cijfer leesbaar laten. `masker`: N x N waarden van 0 tot 255 over de hele foto.
 */
export function bruikbaar(masker, breedte, hoogte) {
  const kies = weergave(breedte, hoogte) === 'pas' ? Math.min : Math.max
  const schaal = kies(SCHERM.b / breedte, SCHERM.h / hoogte), b = breedte * schaal, h = hoogte * schaal
  const links = (SCHERM.b - b) / 2, boven = (SCHERM.h - h) / 2
  const vol = (x, y) => {
    const i = Math.floor((x - links) / b * N), j = Math.floor((y - boven) / h * N)
    return i >= 0 && i < N && j >= 0 && j < N && masker[j * N + i] > 127
  }
  const deel = (x0, y0, br, ho) => {
    let raak = 0, alle = 0
    for (let y = y0; y < y0 + ho; y += 8) for (let x = x0; x < x0 + br; x += 8) { alle++; if (vol(x, y)) raak++ }
    return raak / alle
  }
  const onder = CIJFER.y + CIJFER.h, bedekt = CIJFERS.map(x => deel(x, CIJFER.y, CIJFER.b, CIJFER.h))
  return deel(0, onder, SCHERM.b, 8) > .05 && Math.max(...bedekt) > .03 && Math.max(...bedekt) < .65
}

export function maakLosser({ map, haalFoto, ffmpeg = 'ffmpeg' }) {
  const bezig = new Map()
  let rij = Promise.resolve()

  const reken = foto => new Promise((klaar, mis) => {
    const w = new Worker(new URL('./los-werker.js', import.meta.url), { workerData: { foto, ffmpeg } })
    const einde = fn => x => { clearTimeout(wekker); w.terminate(); fn(x) }
    const wekker = setTimeout(einde(mis), WACHT, new Error('duurt te lang'))
    w.once('message', einde(klaar)); w.once('error', einde(mis))
    w.once('exit', code => einde(mis)(new Error(`gestopt met code ${code}`)))
  })

  async function maak({ id, breedte, hoogte }) {
    const bestand = `${map}/${id}.png`
    try { return await readFile(bestand) } catch (e) { if (e.code !== 'ENOENT') throw e }
    const { masker, png } = await reken(await haalFoto(id))
    // Een leeg bestand onthoudt dat er niets bruikbaars op de foto staat.
    const uit = bruikbaar(masker, breedte, hoogte) ? Buffer.from(png) : Buffer.alloc(0)
    await mkdir(map, { recursive: true })
    await writeFile(bestand + '.nieuw', uit)
    await rename(bestand + '.nieuw', bestand)
    return uit
  }

  /** Geeft een PNG waarvan de doorzichtigheid het masker is, of een lege buffer. Foto's gaan na elkaar: dit kost rekenkracht. */
  return foto => {
    if (!bezig.has(foto.id)) {
      const werk = rij.then(() => maak(foto))
      rij = werk.catch(() => {})
      bezig.set(foto.id, werk)
      rij.then(() => bezig.delete(foto.id))
    }
    return bezig.get(foto.id)
  }
}
