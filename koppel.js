import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import qrcode from 'qrcode-generator'

const CODE_GELDIG = 5 * 60_000, SESSIE_GELDIG = 15 * 60_000, POGINGEN = 5, DICHT = 15 * 60_000, SLOT_OPEN = 15 * 60_000
export const MAX_AGENDAS = 20

const MAX_SCHERMEN = 50, hashVan = sleutel => createHash('sha256').update(sleutel).digest('base64url')
const willekeurig = () => randomBytes(16).toString('base64url')
/** Alleen adressen in het eigen netwerk: een telefoon van buiten kan nooit koppelen. */
export const thuisadres = ip => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|127\.|::1$|f[cd][0-9a-f]{2}:|fe[89ab][0-9a-f]:)/i.test((ip ?? '').replace(/^::ffff:/i, ''))

/** Waar een telefoon de server vindt. Een scherm dat op de server zelf draait gebruikt vaak localhost; dat werkt op een telefoon niet. */
export function telefoonAdres(host, netwerk = networkInterfaces()) {
  if (!/^(localhost|127\.|\[::1\])/.test(host)) return host
  const eigen = Object.values(netwerk).flat().filter(n => n.family === 'IPv4' && !n.internal && thuisadres(n.address)).map(n => n.address)
  const ip = eigen.find(a => a.startsWith('192.168.')) ?? eigen[0]
  return ip ? ip + (host.match(/:\d+$/)?.[0] ?? '') : null
}

/**
 * Zoekt Homey op de adressen naast dat van de server. mDNS komt niet door een container heen; deze vraag wel, en Homey beantwoordt hem zonder sleutel.
 * shortcut: alleen hetzelfde blok van 254 adressen; staat Homey in een ander netwerk, dan vul je het adres zelf in.
 */
export async function zoekHomey(host, haal = fetch) {
  const ip = host?.replace(/:\d+$/, '') ?? ''
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(ip) || !thuisadres(ip) || ip.startsWith('127.')) return []
  const rij = Array.from({ length: 254 }, (_, i) => ip.replace(/\d+$/, i + 1)), gevonden = []
  const kijk = async () => {
    for (let a; (a = rij.shift());) try {
      const r = await haal(`http://${a}/api/manager/system/ping`, { redirect: 'manual', signal: AbortSignal.timeout(1500) })
      await r.body?.cancel()
      if (r.headers.has('x-homey-id')) gevonden.push(a)
    } catch { /* geen apparaat, of geen Homey */ }
  }
  await Promise.all(Array.from({ length: 64 }, kijk))
  return gevonden
}

/** Tekening van een QR-code, met de lege rand die een camera nodig heeft. */
export function qrTekening(tekst) {
  const q = qrcode(0, 'M')
  q.addData(tekst); q.make()
  const n = q.getModuleCount()
  let d = ''
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges" role="img" aria-label="QR-code om te koppelen"><path d="${d}"/></svg>`
}

/** Bewaart koppelingen en pincode, en houdt bij welke telefoon er nu mag koppelen. */
export function maakKoppel(map, nu) {
  const bestand = `${map}/sleutels.json`
  let data = { pin: null, homey: null, immich: null, agendas: [], accounts: [] }
  try {
    const d = JSON.parse(readFileSync(bestand, 'utf8'))
    const paar = p => p == null || (typeof p.adres === 'string' && typeof p.sleutel === 'string')
    if (!paar(d.homey) || !paar(d.immich) || !Array.isArray(d.agendas) || !d.agendas.every(a => a.id && a.naam && URL.canParse(a.adres)) || !(d.accounts ?? []).every(a => a.id && a.soort && a.sleutel && Array.isArray(a.agendas))) throw new Error('onbekende inhoud')
    data = { ...data, ...d }
  } catch (e) {
    // De inhoud nooit in de melding: JSON.parse zet er een stuk van in.
    if (e.code !== 'ENOENT') throw new Error(`${bestand} is niet te lezen`)
  }
  let code = null, sessie = null, fout = 0, dichtTot = 0
  const geldig = x => x && nu() < x.tot
  const sloten = new Map() // schermen waar de instellingen met de pincode open zijn

  return {
    get data() { return data },
    bewaar(nieuw) {
      mkdirSync(map, { recursive: true })
      writeFileSync(bestand + '.nieuw', JSON.stringify(nieuw, null, 2), { mode: 0o600 })
      renameSync(bestand + '.nieuw', bestand)
      data = nieuw
    },
    zetPin(pin) {
      const zout = willekeurig()
      this.bewaar({ ...data, schermen: [], pin: { zout, hash: scryptSync(pin, zout, 32).toString('base64url') } })
      fout = dichtTot = 0
      sloten.clear() // wie de oude pincode wist, moet opnieuw
    },
    /** 'goed', 'fout' of 'dicht'. Telt over alle schermen samen. */
    pinKlopt(pin) {
      if (nu() < dichtTot) return 'dicht'
      if (timingSafeEqual(scryptSync(pin, data.pin.zout, 32), Buffer.from(data.pin.hash, 'base64url'))) { fout = 0; return 'goed' }
      if (++fout >= POGINGEN) { fout = 0; dichtTot = nu() + DICHT; return 'dicht' }
      return 'fout'
    },
    /** Opent de instellingen voor één scherm. Elk verzoek schuift het einde op. */
    slotOpen(ip) {
      for (const [s, x] of sloten) if (!geldig(x)) sloten.delete(s)
      const sleutel = willekeurig()
      sloten.set(sleutel, { ip, tot: nu() + SLOT_OPEN })
      return sleutel
    },
    slotIsOpen(sleutel, ip) {
      const x = sloten.get(sleutel)
      if (!geldig(x) || x.ip !== ip) return false
      x.tot = nu() + SLOT_OPEN
      return true
    },
    /** Laat een scherm toe dat de pincode wist. Alleen de hash blijft hier; het scherm bewaart de sleutel. */
    laatToe() {
      const sleutel = willekeurig()
      this.bewaar({ ...data, schermen: [...data.schermen ?? [], hashVan(sleutel)].slice(-MAX_SCHERMEN) })
      return sleutel
    },
    kentScherm: sleutel => Boolean(sleutel && data.schermen?.includes(hashVan(sleutel))),
    slotDicht(sleutel) { sloten.delete(sleutel) },
    /** De sleutel waarmee een flow in Homey zegt dat er wordt aangebeld. Bestaat pas als iemand hem opvraagt. */
    belSleutel() {
      if (!data.bel) this.bewaar({ ...data, bel: willekeurig() })
      return data.bel
    },
    /** Zo ook voor een bericht op de schermen. Een andere sleutel: wie de ene link heeft, kan de andere niet raden. */
    berichtSleutel() {
      if (!data.bericht) this.bewaar({ ...data, bericht: willekeurig() })
      return data.bericht
    },
    /** Een nieuwe code maakt de vorige code en telefoon ongeldig. */
    nieuweCode() { sessie = null; return code = { waarde: willekeurig(), tot: nu() + CODE_GELDIG } },
    begin(waarde, ip) {
      if (!geldig(code) || waarde !== code.waarde) return null
      code = null
      return sessie = { sleutel: willekeurig(), ip, tot: nu() + SESSIE_GELDIG }
    },
    magKoppelen: (sleutel, ip) => Boolean(geldig(sessie) && sleutel === sessie.sleutel && ip === sessie.ip),
    klaar() { sessie = null },
    get stand() { const x = geldig(sessie) ? ['verbonden', sessie.tot] : geldig(code) ? ['wacht', code.tot] : [null, nu()]; return { code: x[0], over: x[1] - nu() } },
  }
}
