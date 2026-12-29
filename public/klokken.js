/** De getekende klokken: zelf bedacht en zelf getekend. Alles hier is alleen tekst (SVG), zodat ook de server en de testen het kunnen laden.
 * Onderaan blijft ruimte vrij voor de meldingen: liggend vanaf 595 van 800, staand vanaf 1020 van 1280. */

// Eigen smalle cijfers: hartlijnen in een vak van 188 bij 538, overal even dik.
const B = 188, R = 94, H = 538
const kap = (x, y, om = 1) => `A${R} ${R} 0 0 ${om} ${x} ${y}`
export const VORM = [
  `M0 ${R}${kap(B, R)}V${H - R}${kap(0, H - R)}Z`,
  `M44 58L124 0V${H}`,
  `M0 ${R}${kap(B, R)}V194C${B} 334 0 355 0 ${H}H${B}`,
  `M0 ${R}${kap(B, R)}V159${kap(R, 253)}H70H${R}${kap(B, 347)}V${H - R}${kap(0, H - R)}`,
  `M144 ${H}V0L0 377H194`,
  `M180 0H8V226C30 199 60 194 ${R} 194${kap(B, 288)}V${H - R}${kap(0, H - R)}`,
  `M${B} ${R}${kap(0, R, 0)}V${H - R}${kap(B, H - R, 0)}V309${kap(0, 309, 0)}`,
  `M0 0H${B}C${B} 161 60 323 60 ${H}`,
  `M${R} 253A86 86 0 0 1 8 167V86A86 86 0 0 1 180 86V167A86 86 0 0 1 ${R} 253${kap(B, 347)}V${H - R}${kap(0, H - R)}V347${kap(R, 253)}Z`,
  `M0 ${H - R}${kap(B, H - R, 0)}V${R}${kap(0, R, 0)}V229${kap(B, 229, 0)}`,
]

const veilig = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt()};`) // de weertekst komt van buiten
const tekst = (x, y, maat, t, { kleur = '#fff', dik = 600, bij = 'middle', tussen = 0 } = {}) => `<text x="${x}" y="${y}" font-size="${maat}" fill="${kleur}" font-weight="${dik}" text-anchor="${bij}" letter-spacing="${tussen}">${veilig(t)}</text>`
/** Ruim buiten het vak, want een scherm is zelden precies even breed als de tekening. */
const grond = kleur => `<rect x="-600" y="-600" width="2500" height="2500" fill="${kleur}"/>`
const meng = (a, b, deel) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - deel) + parseInt(b.slice(i, i + 2), 16) * deel).toString(16).padStart(2, '0')).join('')
const verloop = (id, y, kleuren) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="${y}">${kleuren.map((k, i) => `<stop offset="${i / (kleuren.length - 1)}" stop-color="${k}"/>`).join('')}</linearGradient>`
const minuten = tijd => tijd.slice(0, 2) * 60 + Number(tijd.slice(3))
const klem = x => Math.min(1, Math.max(0, x))

/** Waar de zon staat. `licht` loopt rond op- en ondergang in anderhalf uur van 0 naar 1; `deel` is hoe ver de dag of de nacht is. Zonder locatie geldt een dag van 7 tot 20 uur. */
export function zonstand(tijd, zon, nu) {
  const m = minuten(tijd), op = zon ? m - (nu - zon.op) / 60_000 : 420, onder = zon ? m - (nu - zon.onder) / 60_000 : 1200
  const dag = m >= op && m <= onder
  return { dag, licht: klem((Math.min(m - op, onder - m) + 45) / 90), deel: klem(dag ? (m - op) / (onder - op) : ((m - onder + 1440) % 1440) / (1440 - onder + op)) }
}
const NACHT = ['#080c26', '#171c45', '#2a2350'], SCHEMER = ['#1c2350', '#7a3a6b', '#c0563f'], DAG = ['#124a92', '#2a71b4', '#3b82bf'], GRIJS = ['#33465c', '#49617a', '#587089']
const hemel = (licht, grijs) => NACHT.map((n, i) => { const k = licht < .5 ? meng(n, SCHEMER[i], licht * 2) : meng(SCHEMER[i], DAG[i], licht * 2 - 1); return grijs ? meng(k, GRIJS[i], .25 + .6 * licht) : k })
const sterren = (b, sterk) => sterk <= 0 ? '' : `<g fill="#fff" fill-opacity="${sterk.toFixed(2)}">${Array.from({ length: 46 }, (_, i) => `<circle cx="${(i * 271 + 60) % (b + 160) - 80}" cy="${(i * 149 + 40) % 560}" r="${1.6 + i % 3}"/>`).join('')}</g>`
const maan = (x, y, r) => `<path d="M${x + r * .35} ${y - r * .94}A${r} ${r} 0 1 0 ${x + r * .94} ${y + r * .35}A${r * .8} ${r * .8} 0 0 1 ${x + r * .35} ${y - r * .94}z" fill="#f4ecd2"/>`
const wolk = (x, y, s, sterk) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#dbe9f7" opacity="${sterk}"><circle r="60"/><circle cx="75" cy="-30" r="80"/><circle cx="160" r="62"/><rect x="-10" width="180" height="61" rx="30"/></g>`

/** De lucht met het weer erin, voor Lucht en Egel. */
function lucht(id, { staand, tijd, zon, nu, beeld }) {
  const b = staand ? 800 : 1280, h = staand ? 1280 : 800, { licht, dag } = zonstand(tijd, zon, nu), nat = beeld === 'regen' || beeld === 'sneeuw', dicht = nat || beeld === 'wolk'
  const x = staand ? 610 : 1040, y = staand ? 150 : 145, helder = dag ? .85 : .3
  const vlokken = nat && Array.from({ length: 60 }, (_, i) => [(i * 197) % (b + 240) - 120, (i * 113 + i % 7 * 40) % (h * .7)])
  return `<defs>${verloop(id, h, hemel(licht, dicht))}</defs>${grond(`url(#${id})`)}${dicht ? '' : sterren(b, 1 - licht * 2) + (dag ? `<circle cx="${x}" cy="${y}" r="85" fill="#ffd257"/>` : maan(x, y, 75))}
    ${beeld === 'half' || dicht ? wolk(x - 160, y + 50, 1.35, helder) : ''}${dicht ? wolk(x - 420, y - 20, 1, helder * .7) + wolk(x + 60, y - 30, 1, helder * .7) : ''}
    ${beeld === 'regen' ? `<g stroke="#a9cdea" stroke-opacity=".5" stroke-width="5" stroke-linecap="round">${vlokken.map(([vx, vy]) => `<path d="M${vx} ${vy}l-8 30"/>`).join('')}</g>` : beeld === 'sneeuw' ? `<g fill="#fff" fill-opacity=".8">${vlokken.map(([vx, vy], i) => `<circle cx="${vx}" cy="${vy}" r="${4 + i % 4}"/>`).join('')}</g>` : ''}`
}

const zwevend = ({ tijd, staand }) => grond('#120b24') + [...tijd.replace(':', '')].map((c, i) => {
  const s = staand ? .7 : .8, x = staand ? [262, 538][i % 2] : [212, 478, 802, 1068][i], y = staand ? [92, 572][i >> 1] : 98
  // Een dichte 4 loopt bij deze dikte vol.
  return `<path d="${c === '4' ? 'M8 10V330H188M150 190V538' : VORM[c]}" transform="translate(${x - R * s} ${y + i % 2 * 12 - 6}) scale(${s}) rotate(${[-4, 3, -3, 4][i]} ${R} ${H / 2})" fill="none" stroke="${['#ff9d1c', '#ff3d71', '#b340ff', '#2f9bff'][i]}" stroke-opacity=".9" stroke-width="122" stroke-linecap="round" stroke-linejoin="round"/>`
}).join('')

function zonnestand({ tijd, staand, zon, nu }) {
  const b = staand ? 800 : 1280, { dag, licht, deel } = zonstand(tijd, zon, nu), van = staand ? 760 : 600, top = staand ? -60 : -260
  const x = -20 + deel * (b + 40), y = (1 - deel) ** 2 * van + 2 * deel * (1 - deel) * top + deel ** 2 * van
  return `<defs>${verloop('zs-lucht', staand ? 1280 : 800, hemel(licht))}<radialGradient id="zs-zon"><stop offset="0" stop-color="#fff1c2"/><stop offset=".14" stop-color="#ffc04d"/><stop offset=".4" stop-color="#ff8a3d" stop-opacity=".5"/><stop offset="1" stop-color="#ff8a3d" stop-opacity="0"/></radialGradient></defs>${grond('url(#zs-lucht)')}${sterren(b, 1 - licht * 2)}
    <path d="M-20 ${van}Q${b / 2} ${top} ${b + 20} ${van}" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="4" stroke-dasharray="2 16" stroke-linecap="round"/>${dag ? `<circle cx="${x}" cy="${y}" r="230" fill="url(#zs-zon)"/>` : maan(x, y, 50)}
    ${tekst(b / 2, staand ? 900 : 555, staand ? 270 : 310, tijd, { tussen: -12 })}`
}

const LETTERS = ['HETKISAVIJF', 'TIENBTZVOOR', 'OVERMEKWART', 'HALFSPWOVER', 'VOORTHGEENS', 'TWEEPVCDRIE', 'VIERVIJFZES', 'ZEVENONEGEN', 'ACHTTIENELF', 'TWAALFBFUUR']
// Per woord: rij, eerste letter, lengte.
const UREN = [[9, 0, 6], [4, 7, 3], [5, 0, 4], [5, 7, 4], [6, 0, 4], [6, 4, 4], [6, 8, 3], [7, 0, 5], [8, 0, 4], [7, 6, 5], [8, 4, 4], [8, 8, 3]]
const VIJF = [0, 7, 4], TIEN = [1, 0, 4], KWART = [2, 6, 5], HALF = [3, 0, 4], OVER = [2, 0, 4], VOOR = [1, 7, 4], NAKWART = { over: [3, 7, 4], voor: [4, 0, 4] }
const ZINNEN = [[], [VIJF, OVER], [TIEN, OVER], [KWART, NAKWART.over], [TIEN, VOOR, HALF], [VIJF, VOOR, HALF], [HALF], [VIJF, OVER, HALF], [TIEN, OVER, HALF], [KWART, NAKWART.voor], [TIEN, VOOR], [VIJF, VOOR]]
/** De woorden die branden, op vijf minuten naar beneden; `rest` zijn de losse minuten erbij. */
export function woordenVan(tijd) {
  const [u, m] = tijd.split(':').map(Number), stap = Math.floor(m / 5)
  return { woorden: [[0, 0, 3], [0, 4, 2], ...ZINNEN[stap], UREN[(u + (stap > 3)) % 12], ...(stap ? [] : [[9, 8, 3]])], rest: m % 5 }
}
export const zinVan = tijd => woordenVan(tijd).woorden.map(([r, i, n]) => LETTERS[r].slice(i, i + n)).join(' ')
function woorden({ tijd, staand }) {
  const w = woordenVan(tijd), aan = (r, i) => w.woorden.some(([rij, van, n]) => rij === r && i >= van && i < van + n)
  const [x0, dx, y0, dy, maat] = staand ? [90, 62, 100, 90, 46] : [200, 84, 82, 55, 40]
  return grond('#10231f') + LETTERS.map((rij, r) => [...rij].map((l, i) => tekst(x0 + i * dx, y0 + r * dy, maat, l, { kleur: aan(r, i) ? '#ffd27a' : '#2d4a43' })).join('')).join('')
    + [0, 1, 2, 3].map(i => `<circle cx="${staand ? 340 + i * 40 : 1160}" cy="${staand ? 975 : 270 + i * 40}" r="8" fill="${i < w.rest ? '#ffd27a' : '#2d4a43'}"/>`).join('')
}

/** Twee kaartjes; alleen wat verandert klapt om, van de vorige tijd naar deze. */
function klap({ tijd, staand, vorige = tijd }) {
  const h = staand ? 450 : 520, maat = staand ? 360 : 400, half = h / 2
  const deel = (i, t, onder) => `<g clip-path="url(#kl-${onder ? 'onder' : 'boven'})"><rect y="${-half}" width="530" height="${h}" rx="48" fill="${onder ? '#2b2d3a' : '#363949'}"/>${tekst(265, maat * .364, maat, t, { tussen: -16 })}</g>`
  return `<defs><clipPath id="kl-boven"><rect y="${-half}" width="530" height="${half - 4}"/></clipPath><clipPath id="kl-onder"><rect y="4" width="530" height="${half}"/></clipPath></defs>${grond('#14151d')}` + tijd.split(':').map((nu, i) => {
    const toen = vorige.split(':')[i], om = toen !== nu
    return `<g transform="translate(${staand ? 135 : [90, 660][i]} ${staand ? [275, 755][i] : 320})">${deel(i, nu)}${deel(i, toen, true)}${om ? `<g class="klapt">${deel(i, toen)}</g><g class="valt">${deel(i, nu, true)}</g>` : ''}${[-8, 522].map(x => `<rect x="${x}" y="-35" width="16" height="70" rx="8" fill="#14151d"/>`).join('')}</g>`
  }).join('')
}

function kalm({ tijd, staand }) {
  const m = minuten(tijd), x = staand ? 400 : 640, y = staand ? 520 : 318, r = staand ? 340 : 278
  const hand = (hoek, lang, dik, kleur) => `<path d="M${x} ${y}V${y - lang}" stroke="${kleur}" stroke-width="${dik}" stroke-linecap="round" transform="rotate(${hoek} ${x} ${y})"/>`
  return `<defs><linearGradient id="ka-plaat" x2="1" y2="1"><stop stop-color="#24505c"/><stop offset="1" stop-color="#122b38"/></linearGradient><linearGradient id="ka-put" x2="1" y2="1"><stop stop-color="#1a3d49"/><stop offset="1" stop-color="#2f6472"/></linearGradient></defs>${grond('#17343f')}<circle cx="${x}" cy="${y}" r="${r}" fill="url(#ka-plaat)"/>
    ${[[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dy]) => `<circle cx="${x + dx * r * .84}" cy="${y + dy * r * .84}" r="${r * .075}" fill="url(#ka-put)"/>`).join('')}${hand(m / 2, r * .5, 28, '#e9f3f2')}${hand(m % 60 * 6, r * .76, 17, '#9fc6c8')}<circle cx="${x}" cy="${y}" r="21" fill="#ff9d5c"/>`
}

const luchtklok = c => lucht('lu-lucht', c) + (c.staand ? tekst(400, 800, 270, c.tijd, { tussen: -12 }) : tekst(640, 512, 310, c.tijd, { tussen: -12 })) + tekst(c.staand ? 400 : 640, c.staand ? 870 : 568, 38, c.weertekst ?? '')

function ring({ tijd, staand }) {
  const x = staand ? 400 : 640, y = staand ? 530 : 318, r = staand ? 350 : 278, m = minuten(tijd) % 60
  const kleur = i => i < 30 ? meng('#b801d4', '#ff0046', i / 30) : meng('#ff0046', '#ff7f00', (i - 30) / 30)
  return grond('#0f1017') + Array.from({ length: 60 }, (_, i) => `<path d="M${x} ${y - r}v${i % 5 ? 32 : 52}" stroke="${i <= m ? kleur(i) : '#34363f'}" stroke-width="${i % 5 ? 9 : 14}" stroke-linecap="round" transform="rotate(${i * 6} ${x} ${y})"/>`).join('') + tekst(x, y + (staand ? 66 : 53), staand ? 180 : 146, tijd, { tussen: -7 })
}

/** Een eigen figuurtje. In een uur loopt hij van links naar rechts; bij regen heeft hij een paraplu, bij sneeuw een muts en in de zon een bril. In het donker slaapt hij. */
function egel(c) {
  const { staand, tijd, zon, nu, beeld } = c, { licht, dag } = zonstand(tijd, zon, nu), slaapt = !dag, bruin = '#241a1a'
  const s = staand ? .8 : .74, vloer = staand ? 960 : 590, loop = slaapt ? .5 : minuten(tijd) % 60 / 59
  const stekels = Array.from({ length: 15 }, (_, i) => { const a = (168 + i * 11.5) * Math.PI / 180, p = (h, dx, dy) => `${(600 + Math.cos(h) * dx).toFixed(1)} ${(590 + Math.sin(h) * dy).toFixed(1)}`; return `M${p(a - .13, 150, 130)}L${p(a, 212, 190)}L${p(a + .13, 150, 130)}z` }).join('')
  const oog = slaapt ? `<path d="M722 598q16 14 32 0" fill="none" stroke="${bruin}" stroke-width="6" stroke-linecap="round"/>` : beeld === 'zon' ? `<path d="M655 578L716 584" stroke="${bruin}" stroke-width="7"/><path d="M712 576H792L784 612Q752 630 722 612z" fill="${bruin}"/><path d="M728 586l18 0" stroke="#fff" stroke-opacity=".6" stroke-width="6" stroke-linecap="round"/>` : `<circle cx="738" cy="596" r="12" fill="${bruin}"/><circle cx="742" cy="592" r="4" fill="#fff"/>`
  const erbij = beeld === 'regen' ? '<path d="M640 640L700 280" stroke="#f3e3c8" stroke-width="11" stroke-linecap="round"/><path d="M440 330Q500 120 710 140Q910 165 950 395Q900 345 850 375Q800 320 745 352Q690 300 640 335Q590 290 540 325Q490 290 440 330z" fill="#ff8a3d"/>'
    : beeld === 'sneeuw' ? '<path d="M628 545Q640 440 735 455Q775 480 778 548z" fill="#d9415d"/><rect x="616" y="532" width="172" height="30" rx="15" fill="#f3e3c8"/><circle cx="722" cy="446" r="22" fill="#f3e3c8"/>' : ''
  return lucht('eg-lucht', c) + `<path d="M-600 ${vloer - 10}H-60Q${staand ? 200 : 320} ${vloer - 70} ${staand ? 420 : 660} ${vloer - 12}T1900 ${vloer - 20}V1900H-600z" fill="${meng('#16302a', '#2f6a4c', licht)}"/>`
    + tekst(staand ? 400 : 52, staand ? 465 : 215, staand ? 230 : 190, tijd, { bij: staand ? 'middle' : 'start', tussen: -8 })
    + `<g transform="translate(${(staand ? -232 : 340) + loop * (staand ? 140 : 190)} ${vloer - 712 * s}) scale(${s})"><g fill="#5b3a2e"><path d="${stekels}"/><ellipse cx="600" cy="590" rx="156" ry="136"/></g><ellipse cx="600" cy="600" rx="165" ry="112" fill="#6f4a3a"/><ellipse cx="540" cy="708" rx="34" ry="15" fill="#c98f6a"/><ellipse cx="690" cy="708" rx="34" ry="15" fill="#c98f6a"/><path d="M640 530Q770 530 830 632Q838 662 800 668Q700 700 630 668Q590 600 640 530z" fill="#e6b98c"/><circle cx="655" cy="556" r="26" fill="#c98f6a"/><circle cx="832" cy="640" r="17" fill="${bruin}"/>${oog}<path d="M752 650q22 14 42 2" fill="none" stroke="${bruin}" stroke-width="5" stroke-linecap="round"/><circle cx="712" cy="640" r="17" fill="#f08f7a" fill-opacity=".6"/>${erbij}
      ${slaapt ? [[868, 585, 46], [915, 535, 60], [972, 475, 76]].map(([x, y, m]) => tekst(x, y, m, 'z', { kleur: '#cdd6f5' })).join('') : ''}</g>`
}

/** Elke klok met zijn naam en tekening. */
export const GETEKEND = { zwevend: ['Zwevend', zwevend], zonnestand: ['Zonnestand', zonnestand], woorden: ['Woorden', woorden], klap: ['Klapcijfers', klap], kalm: ['Kalme wijzers', kalm], lucht: ['Lucht', luchtklok], ring: ['Homey-ring', ring], egel: ['Egel', egel] }
/** Deze klokken moeten weten wanneer de zon op- en ondergaat. */
export const MET_ZON = ['zonnestand', 'lucht', 'egel']
/** `stand`: tijd ("18:42"), staand, en waar het om gaat ook zon, nu, beeld en weertekst van het weer, en de vorige tijd. */
export const tekenKlok = (id, stand) => `<svg viewBox="0 0 ${stand.staand ? '800 1280' : '1280 800'}" aria-hidden="true">${GETEKEND[id][1](stand)}</svg>`
