import { CIJFER, CIJFERS, SCHERM } from '/regels.js'

// Eigen smalle cijfers: hartlijnen in een vak van 188 bij 538, overal even dik.
const B = 188, R = 94, H = 538, DIK = 62
const kap = (x, y, om = 1) => `A${R} ${R} 0 0 ${om} ${x} ${y}`
const VORM = [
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
const svg = (inhoud, { b, h } = SCHERM) => `<svg viewBox="0 0 ${b} ${h}" aria-hidden="true">${inhoud}</svg>`
const STAAND = { b: SCHERM.h, h: SCHERM.b }

/** De tijd ("18:42") in vier hoge cijfers. `soort`: glas, donker glas (op een lichte foto) of nacht. */
export function cijferklok(tijd, soort, staand) {
  const y = soort === 'nacht' ? (SCHERM.h - H) / 2 : CIJFER.y + DIK / 2, maat = staand ? STAAND : SCHERM
  // Staand komen de minuten onder de uren.
  const plek = i => staand ? `${i % 2 ? 442 : 188} ${(i > 1 ? 625 : 60) + (soort === 'nacht' ? 50 : 0)}) scale(.9` : `${CIJFERS[i] + DIK / 2} ${y}`
  const paden = [...tijd.replace(':', '')].map((c, i) => `<path transform="translate(${plek(i)})" d="${VORM[c]}"/>`).join('')
  const lijn = (dik, kleur) => `<g fill="none" stroke="${kleur}" stroke-width="${dik}" stroke-linecap="round" stroke-linejoin="round">${paden}</g>`
  if (soort === 'nacht') return svg(lijn(DIK, '#5a0b0b'), maat)
  const vlak = (id, kleur) => `<rect width="100%" height="100%" fill="${kleur}" mask="url(#${id})"/>`, masker = (id, inhoud) => `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${maat.b}" height="${maat.h}">${inhoud}</mask>`
  const wit = (deel, sterk) => `<stop offset="${deel}" stop-color="#fff" stop-opacity="${sterk}"/>`
  return svg(`<defs><linearGradient id="k-rand" x2=".25" y2="1">${wit(0, .95)}${wit(.45, .45)}${wit(1, .8)}</linearGradient><linearGradient id="k-vul" x2="0" y2="1">${wit(0, .4)}${wit(1, .2)}</linearGradient>
    ${masker('k-heel', lijn(DIK, '#fff'))}${masker('k-lijn', lijn(DIK, '#fff') + lijn(DIK - 5, '#000'))}</defs>
    ${soort === 'donker' ? vlak('k-heel', 'rgb(18 20 38 / .5)') : ''}${vlak('k-heel', soort === 'donker' ? 'rgb(255 255 255 / .06)' : 'url(#k-vul)')}${vlak('k-lijn', 'url(#k-rand)')}`, maat)
}

export const wijzerplaat = staand => svg((staand ? [['12', 400, 330, 390, -16], ['9', 130, 755, 330, 0], ['3', 670, 755, 330, 0], ['6', 400, 1160, 390, 0]] : [['12', 640, 314, 390, -16], ['9', 188, 552, 470, 0], ['3', 1092, 552, 470, 0], ['6', 640, 772, 390, 0]])
  .map(([t, x, y, maat, tussen]) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${maat}" font-weight="350" letter-spacing="${tussen}">${t}</text>`).join(''), staand ? STAAND : SCHERM)

/** Voorbeeld van de kleine tijd linksonder op de foto. */
export const hoekvoorbeeld = staand => { const m = staand ? STAAND : SCHERM; return svg(`<text x="60" y="${m.h - 130}" font-size="190" font-weight="500" letter-spacing="-8">10:09</text><text x="66" y="${m.h - 60}" font-size="48" font-weight="600">maandag 4 mei</text>`, m) }

/** De wijzerplaat met stilstaande wijzers, als voorbeeld op de instelpagina. */
export function wijzervoorbeeld(u, m, s, staand) {
  const { b, h } = staand ? STAAND : SCHERM, [uur, minuut, seconde] = wijzerstand(u, m, s)
  const wijzer = (hoek, van, tot, dik, kleur) => `<line x1="0" x2="0" y1="${-van}" y2="${-tot}" stroke="${kleur}" stroke-width="${dik}" stroke-linecap="round" transform="translate(${b / 2} ${h / 2}) rotate(${hoek})"/>`
  const hand = (hoek, tot) => wijzer(hoek, 0, 75, 9, '#fff') + wijzer(hoek, 76, tot, 30, '#fff')
  return wijzerplaat(staand).replace('</svg>', `${hand(uur, 200)}${hand(minuut, 331)}${wijzer(seconde, -60, 350, 5, '#ffd9c9')}<circle cx="${b / 2}" cy="${h / 2}" r="11" fill="#f2532f" stroke="#fff" stroke-width="9"/></svg>`)
}

/** Standen van uur-, minuut- en secondewijzer in graden. */
export const wijzerstand = (u, m, s) => [(u % 12 + m / 60) * 30, (m + s / 60) * 6, s * 6]
