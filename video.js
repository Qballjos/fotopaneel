import { spawn } from 'node:child_process'
import { readdirSync } from 'node:fs'

const HOOGSTENS = 3, ACHTER = 8_000_000, MAX_BLOK = 32_000_000, MAX_DUUR = 10 * 60_000, GEEN_BEELD = 15_000
/** Per camera één omzetting, hoeveel schermen er ook kijken. */
const beelden = new Map()

const KLEIN = "'min(1280,iw)'"
/** Zet beeld om naar H.264 op hoogstens 1280 breed. Dat spelen ook oude schermen af. */
export const HARDWARE = {
  geen: { voor: [], na: ['-vf', `fps=15,scale=${KLEIN}:-2`, '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'zerolatency', '-pix_fmt', 'yuv420p'] },
  // Intel en AMD, onder Linux
  vaapi: {
    voor: ['-hwaccel', 'vaapi', '-hwaccel_device', '/dev/dri/renderD128', '-hwaccel_output_format', 'vaapi'],
    na: ['-vf', `fps=15,scale_vaapi=w=${KLEIN}:h=-2:format=nv12`, '-c:v', 'h264_vaapi'],
  },
  nvidia: {
    voor: ['-hwaccel', 'cuda', '-hwaccel_output_format', 'cuda'],
    na: ['-vf', `fps=15,scale_cuda=w=${KLEIN}:h=-2:format=yuv420p`, '-c:v', 'h264_nvenc', '-preset', 'p3', '-tune', 'll'],
  },
  apple: { voor: ['-hwaccel', 'videotoolbox'], na: ['-vf', `fps=15,scale=${KLEIN}:-2`, '-c:v', 'h264_videotoolbox', '-realtime', '1', '-pix_fmt', 'yuv420p'] },
}

// Elk stuk begint met een heel beeld en gaat pas weg als het af is: -g 5 is bij 15 beelden per seconde dus een derde seconde.
const opdracht = (adres, { voor, na }) => [
  '-v', 'error', ...voor, ...(adres.startsWith('rtsp') ? ['-rtsp_transport', 'tcp'] : []), '-i', adres, '-an', ...na,
  '-profile:v', 'main', '-b:v', '2M', '-maxrate', '3M', '-bufsize', '3M', '-g', '5', '-movflags', 'frag_keyframe+empty_moov+default_base_moof', '-f', 'mp4', 'pipe:1',
]

/**
 * Zet één camera om en deelt het beeld uit. Elk stuk mp4 (moof + mdat) begint met een heel beeld: wie later komt,
 * krijgt de kop en het laatste stuk en kan meteen meekijken. `eerste` lukt bij het eerste stuk, en faalt als dat er niet komt.
 */
function speel(adres, programma, hardware, kijkers, stilte) {
  const p = spawn(programma, opdracht(adres, hardware), { stdio: ['ignore', 'pipe', 'pipe'] })
  const deze = { kop: [], stuk: null, stop: () => p.kill('SIGKILL') }
  let rest = Buffer.alloc(0), delen = [], lengte = 0, moof = null, melding = ''
  deze.eerste = new Promise((klaar, mis) => {
    // Ook na het eerste beeld: een vastgelopen camera laat anders een oud beeld als "Live" zien.
    const geenBeeld = setTimeout(deze.stop, stilte)
    const blok = b => {
      const soort = b.toString('latin1', 4, 8)
      if (soort === 'moof') moof = b
      else if (soort === 'mdat' && moof) {
        deze.stuk = Buffer.concat([moof, b]); moof = null
        geenBeeld.refresh(); klaar()
        for (const res of kijkers) {
          // Een scherm dat het niet bijhoudt mag het geheugen van de server niet vullen.
          if (res.writableLength > ACHTER) res.destroy()
          else res.write(deze.stuk)
        }
      } else if (!deze.stuk) deze.kop.push(b)
    }
    p.stdout.on('data', d => {
      delen.push(d); lengte += d.length
      for (;;) {
        if (rest.length < 8) { if (lengte < 8) return; rest = Buffer.concat(delen); delen = [rest] }
        const n = rest.readUInt32BE(0)
        if (n < 8 || n > MAX_BLOK) return deze.stop()
        if (lengte < n) return
        const alles = Buffer.concat(delen)
        blok(alles.subarray(0, n))
        rest = alles.subarray(n); delen = [rest]; lengte = rest.length
      }
    })
    // Het adres geeft toegang tot de camera en mag dus niet in het logboek.
    p.stderr.on('data', d => { melding = String(d).replace(/\w+:\/\/\S+/g, 'camera').trim().slice(-200) })
    const einde = tekst => { clearTimeout(geenBeeld); mis(new Error(tekst)); deze.einde() }
    p.on('error', e => einde(e.code === 'ENOENT' ? 'ffmpeg is niet geïnstalleerd op de server' : e.message))
    p.on('close', () => einde(melding || 'geen beeld ontvangen'))
  })
  deze.klaar = new Promise(klaar => { deze.einde = klaar })
  return deze
}

let goedeChip = null
/** Een computer kan meer videochips hebben, en niet elke chip kan alles. Wat eenmaal werkte, blijft de keuze. */
function chips(map) {
  if (goedeChip) return [goedeChip]
  let namen = []
  try { namen = readdirSync(map).filter(n => n.startsWith('renderD')).sort() } catch { /* geen videochip doorgegeven */ }
  return namen.map(n => ({ ...HARDWARE.vaapi, voor: HARDWARE.vaapi.voor.map(v => v.startsWith('/dev/dri/') ? `/dev/dri/${n}` : v) }))
}

function maakBeeld(id, adres, programma, hardware, stilte, dri) {
  const beeld = { kijkers: new Set(), wachters: 0, nu: null }
  const rij = hardware === 'geen' ? [] : hardware === 'vaapi' ? chips(dri) : [HARDWARE[hardware]]
  if (hardware === 'vaapi' && !rij.length) console.error('Geen videochip gevonden, de processor neemt het over')
  const probeer = async ([h, ...rest]) => {
    beeld.nu = speel(adres, programma, h, beeld.kijkers, stilte)
    try { await beeld.nu.eerste } catch (e) {
      if (!rest.length || !beeld.wachters) throw e
      console.error(`Videohardware "${hardware}" werkt niet, ${rest.length > 1 ? 'de volgende videochip' : 'de processor'} neemt het over:`, e.message)
      return probeer(rest)
    }
    if (hardware === 'vaapi' && rest.length) goedeChip = h
  }
  beeld.eerste = probeer([...rij, HARDWARE.geen])
  const weg = () => { if (beelden.get(id) === beeld) beelden.delete(id); for (const res of beeld.kijkers) res.end() }
  beeld.eerste.then(() => beeld.nu.klaar).then(weg, weg)
  // Kijkt er niemand meer, dan stopt het omzetten; wie daarna komt begint opnieuw.
  beeld.los = () => { if (!beeld.wachters && !beeld.kijkers.size) { if (beelden.get(id) === beeld) beelden.delete(id); beeld.nu.stop() } }
  beelden.set(id, beeld)
  return beeld
}

/** Lukt het nog vóór het eerste beeld niet, dan een fout; daarna eindigt de stroom gewoon. */
export async function stuurVideo(id, adres, res, { programma = 'ffmpeg', hardware = 'geen', stilte = GEEN_BEELD, dri = '/dev/dri' } = {}) {
  if (!/^(rtsps?|rtmps?|https?):\/\//.test(adres ?? '')) throw new Error('onbekend soort videoadres')
  if (res.destroyed) return
  let beeld = beelden.get(id)
  if (!beeld) {
    if (beelden.size >= HOOGSTENS) throw new Error('er worden al te veel camera\'s tegelijk bekeken')
    beeld = maakBeeld(id, adres, programma, hardware, stilte, dri)
  }
  let wacht = true
  const klaar = () => { if (wacht) { wacht = false; beeld.wachters-- } }
  beeld.wachters++
  const dicht = new Promise(los => res.once('close', () => { klaar(); beeld.kijkers.delete(res); beeld.los(); los() }))
  try { await Promise.race([beeld.eerste, dicht]) } catch (e) { klaar(); throw e }
  if (res.destroyed) return
  klaar()
  res.writeHead(200, { 'content-type': 'video/mp4', 'cache-control': 'no-store' })
  res.write(Buffer.concat([...beeld.nu.kop, beeld.nu.stuk]))
  beeld.kijkers.add(res)
  const maximum = setTimeout(() => { beeld.kijkers.delete(res); res.end() }, MAX_DUUR)
  await dicht
  clearTimeout(maximum)
}
