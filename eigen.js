// Foto's die iemand zelf toevoegt. Ze staan als JPEG in de gegevensmap; de maten zitten in de naam, dus een lijst ernaast is niet nodig.
import { randomUUID } from 'node:crypto'
import { mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'

export const MAX_FOTOS = 500
const NAAM = /^(eigen-(\d+)x(\d+)-[0-9a-f-]{36})\.jpg$/

/** Breedte en hoogte uit de bytes zelf. Null als het geen bruikbare JPEG is. */
export function jpegMaat(b) {
  if (b.length < 4 || b.readUInt16BE(0) !== 0xffd8) return null
  for (let i = 2; i + 9 <= b.length && b[i] === 0xff; i += 2 + b.readUInt16BE(i + 2)) {
    const soort = b[i + 1]
    if (soort >= 0xc0 && soort <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(soort)) {
      const hoogte = b.readUInt16BE(i + 5), breedte = b.readUInt16BE(i + 7)
      return breedte && hoogte ? { breedte, hoogte } : null
    }
  }
  return null
}

export function maakEigen(gegevens) {
  const map = `${gegevens}/fotos`, lijst = new Map()
  const zet = (id, breedte, hoogte) => lijst.set(id, { id, breedte: Number(breedte), hoogte: Number(hoogte), plaats: '' })
  try {
    for (const naam of readdirSync(map)) { const [, id, b, h] = naam.match(NAAM) ?? []; if (id) zet(id, b, h) }
  } catch (e) { if (e.code !== 'ENOENT') throw new Error(`${map} is niet te lezen: ${e.message}`) }
  let versie = randomUUID()

  return {
    lijst,
    /** Anders na elke wijziging: schermen halen de lijst dan opnieuw op. */
    get versie() { return versie },
    /** Bewaart een JPEG. Geeft false als het er geen is. */
    voegToe(bytes) {
      const maat = jpegMaat(bytes)
      if (!maat) return false
      const id = `eigen-${maat.breedte}x${maat.hoogte}-${randomUUID()}`, bestand = `${map}/${id}.jpg`
      mkdirSync(map, { recursive: true })
      writeFileSync(bestand + '.nieuw', bytes)
      renameSync(bestand + '.nieuw', bestand)
      zet(id, maat.breedte, maat.hoogte)
      versie = randomUUID()
      return true
    },
    lees: id => readFile(`${map}/${id}.jpg`),
    haalWeg(id) {
      if (!lijst.has(id)) return false
      rmSync(`${map}/${id}.jpg`, { force: true })
      rmSync(`${gegevens}/los/${id}.png`, { force: true })
      lijst.delete(id)
      versie = randomUUID()
      return true
    },
  }
}
