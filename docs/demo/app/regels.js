// Rekenregels zonder schermwerk: gebruikt door de server, de pagina en de testen.
import { klokTekst, notatie, nu as hier, t } from './taal.js'

export const ipToegestaan = (adres, lijst) => Boolean(adres) && lijst.includes(adres.replace(/^::ffff:/, ''))

/** Kiest een foto die deze ronde nog niet is geweest en onthoudt hem in `gezien` (een Set). */
export function kiesFoto(fotos, gezien, willekeurig = Math.random) {
  if (!fotos.length) return null
  let over = fotos.filter(f => !gezien.has(f.id))
  if (!over.length) {
    const laatste = [...gezien].at(-1)
    gezien.clear()
    over = fotos.filter(f => f.id !== laatste)
    if (!over.length) over = fotos
  }
  const foto = over[Math.floor(willekeurig() * over.length)]
  gezien.add(foto.id)
  return foto
}

/** Tijden als "HH:MM". Is `van` later dan `tot`, dan loopt de nacht over middernacht. */
export const isNacht = (tijd, van, tot) => van <= tot ? tijd >= van && tijd < tot : tijd >= van || tijd < tot

const datumNotatie = new Intl.DateTimeFormat(notatie(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** Immich geeft plaatselijke tijd met een Z erachter. Daarom UTC: omrekenen zou de datum verschuiven. */
export function fotoDatum(localDateTime) {
  const d = new Date(localDateTime ?? NaN)
  return isNaN(d) ? '' : datumNotatie.format(d)
}

/** "vul": schermvullend. "pas": in zijn geheel, met een vervaagde achtergrond. */
export function weergave(breedte, hoogte, staand) {
  const verhouding = staand ? hoogte / breedte : breedte / hoogte
  return verhouding >= 1.2 && verhouding <= 2 ? 'vul' : 'pas'
}

const staandeFoto = f => f.hoogte / f.breedte >= 1.2 && f.hoogte / f.breedte <= 2
/** De hoge cijfers gaan alleen samen met foto's in de richting van het scherm: anders lopen ze over de gezichten, of blijft er rand over. */
export const fotosBijKlok = (fotos, klok, staand) => klok !== 'foto' ? fotos : fotos.filter(staand ? staandeFoto : f => f.breedte > f.hoogte)

/** Een tweede staande foto voor naast `eerste`, liefst een die nog niet is geweest. Null als `eerste` niet staand is of er geen andere is. */
export function kiesPaar(fotos, eerste, gezien, willekeurig = Math.random) {
  if (!staandeFoto(eerste)) return null
  const staande = fotos.filter(f => f.id !== eerste.id && staandeFoto(f)), nieuw = staande.filter(f => !gezien.has(f.id)), uit = nieuw.length ? nieuw : staande
  const foto = uit[Math.floor(willekeurig() * uit.length)] ?? null
  if (foto) gezien.add(foto.id)
  return foto
}

/** Homey noemt het weer bijvoorbeeld "clouds_heavy_day". Zelfde regels als huispaneel; onbekend wordt een wolk. */
export function weerbeeld(iconId = '') {
  if (/snow|hail/.test(iconId)) return 'sneeuw'
  if (/rain|thunder|drizzle/.test(iconId)) return 'regen'
  if (/clear|sun/.test(iconId)) return iconId.includes('night') ? 'maan' : 'zon'
  if (/light|partly/.test(iconId)) return 'half'
  return 'wolk'
}

/** Waar de vier smalle cijfers staan, op een scherm van 1280 bij 800. De server kijkt hiermee of ze leesbaar blijven. */
export const SCHERM = { b: 1280, h: 800 }
export const CIJFER = { y: 53, b: 250, h: 600 }
export const CIJFERS = [52, 322, 708, 978]

/** Hoe ver een nummer is, in seconden. Null als Homey het niet weet: niet elke speaker houdt het bij. */
export function speeltijd({ speaker_position: plaats, speaker_duration: duur, speaker_playing: speelt }, op, nu) {
  if (!Number.isFinite(plaats) || !(duur > 0)) return null
  const s = plaats + (speelt && op ? Math.max(0, nu - op) / 1000 : 0)
  return s <= duur + 2 ? Math.min(s, duur) : null
}

/** Een stand van een apparaat als deel van 0 tot 1, wat zijn eigen bereik ook is. */
export const alsDeel = ({ min, max }, waarde) => max > min ? Math.min(1, Math.max(0, (waarde - min) / (max - min))) : 0
export const vanDeel = ({ min, max }, deel) => Math.min(max, Math.max(min, min + (max - min) * Math.round(deel * 100) / 100))

/** Hoe fel een lamp brandt, van 0 (uit) tot 1. Een lamp zonder dimmer is 0 of 1. */
export const lampDeel = (opties, { onoff, dim }) => !onoff ? 0 : opties.dim ? Math.max(.01, alsDeel(opties.dim, dim ?? opties.dim.max)) : 1

/** De kleur die een lamp nu heeft: { tint, vol } of { wit }, van 0 tot 1 zoals in Homey (wit: 0 is koel, 1 is warm). Null als Homey het niet weet. */
export function kleurVan({ kleur: o }, { light_hue: tint, light_saturation: vol, light_temperature: wit, light_mode: stand }) {
  if (!o) return null
  const kleurig = Number.isFinite(tint) && Number.isFinite(vol) && { tint, vol }, witte = Number.isFinite(wit) && { wit }
  return (stand === 'temperature' ? witte : stand === 'color' || vol > 0 ? kleurig : witte) || null
}
const KOEL = [207, 224, 255], NEUTRAAL = [255, 244, 226], WARM = [255, 180, 94]
/** Die kleur voor op het scherm, als rgb. Iets zachter dan de lamp: vol rood of blauw is op een scherm schreeuwerig. */
export function schermkleur({ tint, vol, wit }) {
  const meng = (a, b, n) => a.map((x, i) => Math.round(x + (b[i] - x) * n))
  if (wit !== undefined) return wit < .5 ? meng(KOEL, NEUTRAAL, wit * 2) : meng(NEUTRAAL, WARM, wit * 2 - 1)
  const puur = [0, 8, 4].map(n => { const k = (n + tint * 12) % 12; return 255 * (.58 - .4 * Math.max(-1, Math.min(k - 3, 9 - k, 1))) })
  return meng([255, 255, 255], puur, vol)
}
/** Is wit erop slecht te lezen? */
export const isBleek = ([r, g, b]) => r * .3 + g * .59 + b * .11 > 150
/** Een plek op het kleurwiel, vanaf het midden en met de straal als 1: rondom de tint (rood boven), naar buiten toe voller. */
export const vanWiel = (x, y) => ({ tint: (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1, vol: Math.min(1, Math.hypot(x, y)) })
export const opWiel = ({ tint, vol }) => [Math.sin(tint * 2 * Math.PI) * vol, -Math.cos(tint * 2 * Math.PI) * vol]

export const restTijd = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }

// Dagen zijn teksten als "2026-12-29". Rekenen gaat in UTC, zodat de zomertijd geen dag overslaat.
export const schuifDag = (dag, n) => new Date(Date.parse(dag) + n * 86_400_000).toISOString().slice(0, 10)
export const schuifMaand = (maand, n) => { const [j, m] = maand.split('-').map(Number); return new Date(Date.UTC(j, m - 1 + n, 1)).toISOString().slice(0, 7) }
/** Hele weken, vanaf de eerste dag van de week in deze regio, waar deze maand in valt. */
export function maandrooster(maand) {
  const eerste = `${maand}-01`, over = `${schuifMaand(maand, 1)}-01`, dagen = []
  let d = schuifDag(eerste, -((new Date(eerste).getUTCDay() - hier.weekbegin + 7) % 7))
  while (d < over || dagen.length % 7) { dagen.push(d); d = schuifDag(d, 1) }
  return dagen
}
/** Wanneer een afspraak op deze dag is; een afspraak kan over meer dagen lopen. */
export function wanneer({ dag, totDag, van, tot }, op) {
  if (!van || (op > dag && op < totDag)) return t('Hele dag')
  if (dag === totDag) return van === tot ? klokTekst(van) : `${klokTekst(van)} – ${klokTekst(tot)}`
  return op === dag ? t('Vanaf {tijd}', { tijd: klokTekst(van) }) : t('Tot {tijd}', { tijd: klokTekst(tot) })
}

/** Wanneer een afspraak begint, kort gezegd. `tijd` en `datum` zijn de notaties van het scherm. */
export function straksTekst(begin, nu, tijd, datum) {
  const min = Math.ceil((begin - nu) / 60_000), om = klokTekst(tijd.format(begin))
  if (min <= 0) return t('Nu, {om}', { om })
  if (min <= 60) return t('Over {n} minuut, {om}|Over {n} minuten, {om}', { n: min, om })
  return datum.format(begin) === datum.format(nu) ? om : t('Morgen, {om}', { om })
}

/** Deuren die al even open staan. */
export const langOpen = (deuren, nu) => deuren.filter(d => d.beschikbaar && d.waarden.alarm_contact && nu - d.op >= 10 * 60_000)

/** Korte regels voor op het rustscherm: deuren die al even open staan en batterijen die bijna leeg zijn. */
export function berichten(deuren, leeg, nu) {
  const open = langOpen(deuren, nu)
  const duur = ms => { const m = Math.floor(ms / 60_000); return m < 60 ? t('{n} min', { n: m }) : m < 48 * 60 ? t('{n} uur', { n: Math.floor(m / 60) }) : t('{n} dagen', { n: Math.floor(m / 1440) }) }
  return {
    deuren: open.length > 2 ? [t('{n} deuren of ramen open', { n: open.length })] : open.map(d => t('{naam} al {duur} open', { naam: d.naam, duur: duur(nu - d.op) })),
    batterijen: leeg.length > 1 ? [t('{n} batterijen bijna leeg', { n: leeg.length })] : leeg.map(n => t('Batterij {naam} bijna leeg', { naam: n })),
  }
}

/** Een regel over een apparaat dat loopt: "Vaatwasser: nog 25 min". */
export function apparaatZin({ naam, deel, rest, pauze }) {
  if (pauze) return t('{naam} staat op pauze', { naam })
  if (rest) return t('{naam}: nog {duur}', { naam, duur: rest < 60 ? t('{n} min', { n: rest }) : t('{n} uur', { n: `${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, '0')}` }) })
  return deel === null ? t('{naam} is bezig', { naam }) : t('{naam}: {n}%', { naam, n: Math.round(deel) })
}

/** Voor wie weggaat: wat open staat, wat nog aan is en waar de verwarming op staat. Een sensor die zwijgt telt niet als dicht. */
export function vertrekdelen(dingen) {
  const van = soort => dingen.filter(d => d.soort === soort).sort((a, b) => a.waar.localeCompare(b.waar) || a.naam.localeCompare(b.naam)), er = d => d.beschikbaar
  const deuren = van('contact'), weet = d => er(d) && typeof d.waarden.alarm_contact === 'boolean'
  const warm = ({ waarden: w }) => Number.isFinite(w.target_temperature) && w.thermostat_mode !== 'off' && w.nest_thermostat_mode !== 'off' && w.nest_thermostat_eco !== true
  return {
    deuren: deuren.length, open: deuren.filter(d => weet(d) && d.waarden.alarm_contact), onbekend: deuren.filter(d => !weet(d)),
    aan: [...van('lamp').filter(d => er(d) && d.waarden.onoff), ...van('speaker').filter(d => er(d) && d.waarden.speaker_playing)], warm: van('klimaat').filter(d => er(d) && warm(d)),
  }
}

/** Dimt dit scherm als er niemand is? `na` is het aantal minuten, 0 is uit. */
export const dimKeuze = () => ({ na: 0, sensoren: [], camera: false, ...JSON.parse(localStorage.getItem('verlaten')) })
export const zetDimKeuze = nieuw => localStorage.setItem('verlaten', JSON.stringify({ ...dimKeuze(), ...nieuw }))
/** Mogen wekker, timer, deurbel en alarm over een andere app heen komen? Alleen in de kiosk-app. */
export const metAchtergrond = () => localStorage.getItem('achtergrond-app') === 'aan'
/** De camera van dit scherm kijkt alleen als hij gekozen is en er iets te dimmen valt. `vraag`: Android mag om toestemming vragen. */
export const zetCamera = (vraag = false) => globalThis.android?.kijk?.(dimKeuze().camera && dimKeuze().na > 0, vraag)
/** Wat de camera van dit scherm zag. Negatief: hij kijkt niet of ziet alleen zwart, dus weten we het niet. */
export const cameraZiet = nu => { const ms = globalThis.android?.gezien?.() ?? -1; return ms < 0 ? null : { nu: false, op: nu - ms } }
/** Alle gekozen bronnen samen. Weet er één het niet, dan weten we het niet. */
export const samenZien = l => l.length && l.every(Boolean) ? { nu: l.some(b => b.nu), op: Math.max(...l.map(b => b.op)) } : null
/** Is er al `na` minuten niemand? `iemand` is null als we het niet weten; dan blijft het scherm aan. */
export const isVerlaten = (na, iemand, aangeraakt, nu) => Boolean(na > 0 && iemand && !iemand.nu && nu - Math.max(iemand.op, aangeraakt) >= na * 60_000)

const UUR = 3600_000
/** De prijzen vanaf nu: wat het nu kost, de drie uren achter elkaar die samen het goedkoopst zijn, en het duurste uur. */
export function prijsdelen(uren, nu) {
  const komt = uren.filter(u => u.van + UUR > nu)
  if (!komt.length || komt[0].van > nu) return null // de prijs van nu ontbreekt
  const blok = i => komt.slice(i, i + 3), som = l => l.reduce((n, u) => n + u.prijs, 0)
  const goedkoop = komt.slice(2).map((_, i) => blok(i)).filter(l => l[2].van - l[0].van === 2 * UUR).reduce((a, b) => !a || som(b) < som(a) ? b : a, null)
  return { komt, nu: komt[0].prijs, goedkoop, duur: komt.reduce((a, b) => b.prijs > a.prijs ? b : a) }
}

/** Wat open staat of beweegt, en daaronder de rest. Beweging telt per kamer: twee sensoren in één kamer zijn één regel. `tijd` is de klok van nu, "18:42". */
export function sensordelen(dingen, plaatsen, nu, tijd) {
  const min = op => Math.floor(nu / 60_000) - Math.floor(op / 60_000), dagen = op => Math.floor((nu - op) / 86_400_000)
  const sinds = op => dagen(op) < 1 ? t('Open sinds {tijd}', { tijd: klokTekst(schuifTijd(tijd, -Math.max(0, min(op)))) }) : t('Al {n} dag open|Al {n} dagen open', { n: dagen(op) })
  const geleden = op => !op ? t('Geen beweging') : min(op) < 1 ? t('Zojuist') : min(op) < 60 ? t('{n} min geleden', { n: min(op) }) : dagen(op) < 1 ? t('{n} uur geleden', { n: Math.floor(min(op) / 60) }) : t('{n} dag geleden|{n} dagen geleden', { n: dagen(op) })
  const deuren = dingen.filter(d => d.soort === 'contact'), open = d => d.beschikbaar && d.waarden.alarm_contact === true
  const kamers = new Map()
  for (const d of dingen) if (d.soort === 'beweging') { const k = d.zone ?? d.id; kamers.set(k, [...kamers.get(k) ?? [], d]) }
  const beweging = [...kamers].map(([id, alle]) => {
    const l = alle.filter(d => d.beschikbaar)
    return { naam: plaatsen.find(p => p.id === id)?.naam ?? alle[0].naam, weg: !l.length, nu: l.some(d => Object.values(d.waarden).includes(true)), op: Math.max(0, ...l.map(d => d.op ?? 0)) }
  })
  const opNaam = (a, b) => a.naam.localeCompare(b.naam), weg = t('Weg##apparaat')
  return [
    { soort: 'contact', nu: deuren.filter(open).sort((a, b) => b.op - a.op).map(d => ({ naam: d.naam, icoon: d.icoon, zegt: sinds(d.op) })),
      rust: deuren.filter(d => !open(d)).sort(opNaam).map(d => ({ naam: d.naam, zegt: !d.beschikbaar ? weg : d.waarden.alarm_contact === false ? t('Dicht') : t('Onbekend'), dicht: d.beschikbaar && d.waarden.alarm_contact === false })) },
    { soort: 'beweging', nu: beweging.filter(k => k.nu).sort(opNaam).map(k => ({ naam: k.naam, zegt: t('Nu beweging') })),
      rust: beweging.filter(k => !k.nu).sort((a, b) => b.op - a.op || opNaam(a, b)).map(k => ({ naam: k.naam, zegt: k.weg ? weg : geleden(k.op) })) },
  ].filter(d => d.nu.length + d.rust.length)
}

/** Hoeveel huisgenoten er passen, en hoeveel er dan in "+2" zitten. */
export const pasMensen = (lijst, plaats) => lijst.length > plaats ? [lijst.slice(0, plaats - 1), lijst.length - plaats + 1] : [lijst, 0]

const SCHEMER = 30 * 60_000
/** Hoe donker het thema is, van 0 (licht) tot 1 (donker). Automatisch glijdt het van een half uur vóór tot een half uur na de zon. */
export function duister(thema, zon, nu) {
  if (thema === 'licht') return 0
  if (thema !== 'automatisch' || !zon) return 1
  const na = t => Math.min(1, Math.max(0, (nu - t + SCHEMER) / (2 * SCHEMER)))
  return Math.max(1 - na(zon.op), na(zon.onder))
}

const LICHT = [203, 210, 222], DONKER = [10, 8, 18], GLOED = [196, 120, 92]
/** Kleuren bij een stand van `duister`, als losse getallen voor rgb(). Halverwege wisselt de tekst; de achtergrond is daar voor allebei leesbaar. */
export function themakleuren(n) {
  const gloed = .35 * Math.sin(n * Math.PI), dag = n < .5
  const waas = LICHT.map((l, i) => { const k = l + (DONKER[i] - l) * n; return Math.round(k + (GLOED[i] - k) * gloed) })
  const dek = n <= .5 ? .82 + .2 * n : .92 - (n - .5)
  return {
    dag, waas: waas.join(' '), dek: dek.toFixed(3),
    inkt: dag ? '21 22 28' : '255 255 255', glas: dag ? '232 236 243' : '20 18 32',
    glasdek: (dag ? .55 - .8 * n : .15 + .7 * (n - .5)).toFixed(3),
  }
}

/** Het thema van het menu. Dit scherm kiest zelf; anders geldt wat de server in de pagina zette. */
export const stijl = () => vanScherm().stijl ?? document.documentElement.dataset.stijl

/** De achtergronden van het thema Appie, met de kleur die door het glas heen schijnt: overdag en in het donker. Zelf gemaakt. */
export const ACHTERGRONDEN = { steen: ['#80746b', '#342e2a'], blad: ['#3b6a5f', '#17332e'], golf: ['#4a5cab', '#0f1648'], boog: ['#a85a30', '#411509'] }
/** Een van de vier, of `foto:` met het nummer van een eigen foto. */
export const achtergrond = () => vanScherm().achtergrond ?? document.documentElement.dataset.achtergrond ?? 'steen'
/** Vervaagt beeldpunten (rgba) op hun plaats, met eventueel minder licht en meer kleur: drie keer een lopend gemiddelde over de rijen en de kolommen. Het filter van canvas kent Safari niet. */
export function vervaag(p, b, h, r, licht = 1, kleur = 1) {
  const q = new Uint8Array(Math.max(b, h) + 2 * r + 1), deel = 2 * r + 1
  const over = (n, stap, begin) => {
    // De rij met aan beide kanten r keer de rand erbij: dan hoeft er onderweg niets begrensd te worden.
    for (let i = 0; i < n; i++) q[i + r] = p[begin + i * stap]
    q.fill(q[r], 0, r); q.fill(q[n + r - 1], n + r, n + deel)
    let som = 0
    for (let i = 0; i < deel; i++) som += q[i]
    for (let i = 0, j = begin; i < n; i++, j += stap) { p[j] = som / deel; som += q[i + deel] - q[i] }
  }
  for (let keer = 0; keer < 3; keer++) for (let o = 0; o < 3; o++) {
    for (let y = 0; y < h; y++) over(b, 4, y * b * 4 + o)
    for (let x = 0; x < b; x++) over(h, b * 4, x * 4 + o)
  }
  if (licht !== 1 || kleur !== 1) for (let i = 0; i < p.length; i += 4) {
    const grijs = p[i] * .213 + p[i + 1] * .715 + p[i + 2] * .072
    for (let o = 0; o < 3; o++) p[i + o] = (grijs + (p[i + o] - grijs) * kleur) * licht
  }
  return p
}
/** Hetzelfde voor een heel canvas. */
export function vervaagDoek(c, ...hoe) {
  const g = c.getContext('2d'), beeld = g.getImageData(0, 0, c.width, c.height)
  vervaag(beeld.data, c.width, c.height, ...hoe); g.putImageData(beeld, 0, 0)
  return c
}
/** Zet de achtergrond van Appie klaar, met een vervaagde uitvoering voor de glazen tegels (--gl) en een nog zachtere achter het menu (--waas-achter).
 * Eén keer uitrekenen op klein formaat: echt vervagen tijdens het bedienen trekt een oud scherm niet. */
async function zetAchtergrond(dag) {
  const gekozen = achtergrond(), staand = innerHeight > innerWidth, vorm = [gekozen, dag, innerWidth, innerHeight].join()
  if (vorm === grond && !(opnieuwOm && Date.now() > opnieuwOm)) return
  opnieuwOm = 0
  grond = vorm
  let foto = gekozen.startsWith('foto:') && gekozen.slice(5)
  const maat = staand ? [innerWidth / innerHeight * 320, 320] : [320, innerHeight / innerWidth * 320]
  const laad = async src => { const i = new Image(); i.src = src; await i.decode(); return i }
  const eigen = naam => `./achtergronden/${naam}-${dag ? 'licht' : 'donker'}${staand ? '-staand' : ''}.webp`
  let adres = foto ? `/foto/${foto}` : eigen(gekozen), img
  const kleuren = ACHTERGRONDEN[gekozen]
  try { img = await laad(adres) } catch { foto = false; opnieuwOm = Date.now() + 60_000; adres = eigen('steen'); img = await laad(adres).catch(() => null) } // die foto is er niet meer, of Immich is even weg
  if (!img || grond !== vorm) return
  const maak = async (straal, deel) => {
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), [b, h] = [c.width, c.height] = maat.map(Math.round)
    const schaal = Math.max(b / img.naturalWidth, h / img.naturalHeight), w = img.naturalWidth * schaal, l = img.naturalHeight * schaal
    g.drawImage(img, (b - w) / 2, (h - l) / 2, w, l)
        let basis = (kleuren ?? ACHTERGRONDEN.steen)[dag ? 0 : 1], helder = 1
    if (foto) {
      // Witte letters moeten op elke foto te lezen zijn: het lichtste stuk van de foto bepaalt hoe donker het glas wordt.
      const p = vervaag(g.getImageData(0, 0, b, h).data, b, h, 14), som = [0, 0, 0]
      let licht = 1
      for (let i = 0; i < p.length; i += 4) { for (let o = 0; o < 3; o++) som[o] += p[i + o]; licht = Math.max(licht, p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11) }
      const gem = som.map(x => x / (p.length / 4))
      helder = Math.min(1, (dag ? 130 : 66) / licht); basis = `rgb(${gem.map(x => Math.round(x * helder * .75))})`
    }
    vervaagDoek(c, straal, helder)
    g.globalAlpha = 1 - deel; g.fillStyle = basis; g.fillRect(0, 0, b, h)
    return URL.createObjectURL(await new Promise(klaar => c.toBlob(klaar)))
  }
  const [glas, waas] = await Promise.all([maak(2, .7), maak(10, .6)]), stijl = document.body.style
  if (grond !== vorm) return
  for (const k of ['--gl', '--waas-achter']) { const was = stijl.getPropertyValue(k).match(/blob:[^"')]+/)?.[0]; if (was) setTimeout(() => URL.revokeObjectURL(was), 2000) }
  stijl.setProperty('--bg', `url("${adres}")`); stijl.setProperty('--gl', `url("${glas}")`); stijl.setProperty('--waas-achter', `url("${waas}")`)
  document.body.classList.toggle('metgrondfoto', Boolean(foto))
}

/** `tegen`: met de zon-maanschuif anders gekozen dan automatisch nu is. Dat geldt tot de zon er zelf bij is. */
let gekleurd = null, tegen = null, grond = '', opnieuwOm = 0
export function wisselLicht(thema) {
  const licht = !document.body.classList.contains('dag')
  if (thema === 'automatisch') tegen = licht
  else zetVanScherm({ thema: licht ? 'licht' : 'donker' })
}
/** Kleurt het menu of de instelpagina. Rond zonsondergang schuift dit in kleine stapjes op. */
export function kleurPagina(thema, zon, nu) {
  const s = stijl()
  let n = Math.round(duister(s === 'amethist' ? 'donker' : thema, zon, nu) * 240) / 240 // Amethist is altijd donker
  if (tegen !== null && s === 'porselein' && thema === 'automatisch') { if (n < .5 === tegen) tegen = null; else n = tegen ? 0 : 1 }
  for (const x of ['amethist', 'porselein', 'appie']) document.body.classList.toggle(x, s === x)
  if (s === 'appie') zetAchtergrond(n < .5)
  if (n === gekleurd) return
  gekleurd = n
  const { dag, ...kleuren } = themakleuren(n)
  document.body.classList.toggle('dag', dag)
  for (const [naam, k] of Object.entries(kleuren)) document.body.style.setProperty(`--${naam}`, k)
}

const minuten = t => t.slice(0, 2) * 60 + Number(t.slice(3))
/** Schuift "HH:MM" een aantal minuten op, rond middernacht. */
export function schuifTijd(tijd, erbij) {
  const m = (minuten(tijd) + erbij + 1440) % 1440
  return [Math.floor(m / 60), m % 60].map(x => String(x).padStart(2, '0')).join(':')
}
/** Probeert iets tot het lukt, zolang `nog()` waar is. `mis` hoort van elke mislukte poging. */
export async function houVol(doe, nog, wacht, mis) {
  while (nog()) {
    try { await doe(); return true } catch { mis?.() }
    await wacht()
  }
  return false
}
/** Moet de wekker nu af? Tot een uur te laat telt nog, want het scherm kan net herladen zijn; `klaar` is de dag waarop hij al geweest is.
 * shortcut: wie rond middernacht net uit stond mist hem; ook de vorige dag bekijken als dat ooit voorkomt. */
export function wekkerGaat({ aan, tijd, dagen, klaar }, dag, nu) {
  const laat = minuten(nu) - minuten(tijd)
  return aan && klaar !== dag && laat >= 0 && laat < 60 && (!dagen.length || dagen.includes(new Date(dag).getUTCDay()))
}

const WEKKER = { tijd: '07:00', dagen: [], aan: false, klaar: '' }
/** Alle wekkers van dit scherm; er is er altijd minstens één. Vroeger was er maar één, zonder lijst: die wordt de eerste. */
export function leesWekkers(bewaard) {
  const { lijst, snooze = null, ...oud } = bewaard ?? {}
  return { lijst: (lijst?.length ? lijst : [oud]).map(w => ({ ...WEKKER, ...w })), snooze }
}
/** De lijst nadat de wekkers van nu zijn afgegaan, of null als er geen af moet. Twee op dezelfde tijd gaan samen. */
export function laatAfgaan(lijst, dag, nu) {
  const gaan = lijst.filter(w => wekkerGaat(w, dag, nu))
  return gaan.length ? lijst.map(w => gaan.includes(w) ? { ...w, klaar: dag, aan: w.dagen.length > 0 } : w) : null
}

/** Moet de wekker na snooze weer af? Net als de wekker zelf tot een uur te laat, want het scherm kan uit geweest zijn. */
export const snoozeGaat = (snooze, nu) => nu >= snooze.om && nu - snooze.om < 3_600_000

/** Wat iemand op dit scherm in rust heeft uitgezet. Geldt per scherm: in de gang kan iedereen meelezen. */
export const rustUit = () => (localStorage.getItem('rustUit') ?? '').split(',').filter(Boolean)
/** Huisgenoten staan standaard uit, en gelden ook voor het menu: bezoek ziet anders wie er weg is. */
export const metMensen = () => localStorage.getItem('mensen') === 'aan'
/** Waar iemand loopt staat ook standaard uit, om dezelfde reden. */
/** Mogen er op dit scherm meer camera's naast elkaar live? Standaard niet: een oud scherm kan dat vaak niet bijhouden. */
export const naastElkaarLive = () => localStorage.getItem('live') === 'aan'
export const metBeweging = () => localStorage.getItem('beweging') === 'aan'
export const inRust = naam => !rustUit().includes(naam)

/** Stil: de deurbel en meldingen maken geen geluid. `elke`: elke dag van `van` tot `tot`. `hand`: met de knop gekozen, en dat gaat voor tot het moment `hand.tot`. */
export const stilKeuze = () => ({ elke: false, van: '22:00', tot: '07:00', hand: null, ...JSON.parse(localStorage.getItem('stil')) })
export const zetStilKeuze = nieuw => localStorage.setItem('stil', JSON.stringify({ ...stilKeuze(), ...nieuw }))
const volgensTijden = (s, tijd) => s.elke && isNacht(tijd, s.van, s.tot)
export const isStil = (s, tijd, nu) => nu < s.hand?.tot ? s.hand.aan : volgensTijden(s, tijd)
/** Wat de knop bewaart: het andere van nu, tot de eindtijd. Klopt dat al met de vaste tijden, dan niets: anders blijft het vannacht ook zo.
 * shortcut: telt in minuten, dus in de nacht van de zomertijd een uur ernaast; met datums rekenen als dat stoort. */
export function anderStil(s, tijd, nu) {
  const aan = !isStil(s, tijd, nu)
  return aan === volgensTijden(s, tijd) ? null : { aan, tot: Math.floor(nu / 60_000) * 60_000 + ((minuten(s.tot) - minuten(tijd) + 1440) % 1440 || 1440) * 60_000 }
}

/** Elk scherm kiest zelf of het zich bijwerkt; standaard wel. */
/** Komt de deurbel op dit scherm in beeld? */
export const metDeurbel = () => localStorage.getItem('deurbel') !== 'uit'
export const werktZichBij = () => localStorage.getItem('bijwerken') !== 'nee'

/** Wat elk scherm zelf onthoudt. Wat het nog niet koos, komt van de server. */
export const VAN_SCHERM = ['taal', 'regio', 'klok', 'stijl', 'thema', 'achtergrond', 'albums', 'fotoSeconden', 'nachtVan', 'nachtTot', 'thuisUit', 'thuisCamera']
export const vanScherm = () => { try { return JSON.parse(localStorage.getItem('scherm')) ?? {} } catch { return {} } }
export const zetVanScherm = nieuw => localStorage.setItem('scherm', JSON.stringify({ ...vanScherm(), ...nieuw }))
/** Het adres van de foto's voor dit scherm. Een lege naam betekent: bewust geen album. */
export const fotosAdres = ({ albums } = vanScherm()) => albums ? `/api/fotos?${new URLSearchParams((albums.length ? albums : ['']).map(a => ['album', a]))}` : '/api/fotos'
