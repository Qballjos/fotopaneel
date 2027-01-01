import { CIJFER, CIJFERS, SCHERM } from './regels.js'
import { VORM } from './klokken.js'
import { notatie, vierCijfers } from './taal.js'

const H = 538, DIK = 62
const svg = (inhoud, { b, h } = SCHERM) => `<svg viewBox="0 0 ${b} ${h}" aria-hidden="true">${inhoud}</svg>`
const STAAND = { b: SCHERM.h, h: SCHERM.b }

/** De tijd ("18:42") in vier hoge cijfers. `soort`: glas, donker glas (op een lichte foto) of nacht. */
export function cijferklok(tijd, soort, staand) {
  const y = soort === 'nacht' ? (SCHERM.h - H) / 2 : CIJFER.y + DIK / 2, maat = staand ? STAAND : SCHERM
  // Staand komen de minuten onder de uren.
  const plek = i => staand ? `${i % 2 ? 442 : 188} ${(i > 1 ? 625 : 60) + (soort === 'nacht' ? 50 : 0)}) scale(.9` : `${CIJFERS[i] + DIK / 2} ${y}`
  const paden = [...vierCijfers(tijd).replace(':', '')].map((c, i) => `<path transform="translate(${plek(i)})" d="${VORM[c]}"/>`).join('')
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
export const hoekvoorbeeld = staand => { const m = staand ? STAAND : SCHERM; return svg(`<text x="60" y="${m.h - 130}" font-size="190" font-weight="500" letter-spacing="-8">10:09</text><text x="66" y="${m.h - 60}" font-size="48" font-weight="600">${new Intl.DateTimeFormat(notatie(), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(Date.UTC(2026, 4, 4))}</text>`, m) }

/** De wijzerplaat met stilstaande wijzers, als voorbeeld op de instelpagina. */
export function wijzervoorbeeld(u, m, s, staand) {
  const { b, h } = staand ? STAAND : SCHERM, [uur, minuut, seconde] = wijzerstand(u, m, s)
  const wijzer = (hoek, van, tot, dik, kleur) => `<line x1="0" x2="0" y1="${-van}" y2="${-tot}" stroke="${kleur}" stroke-width="${dik}" stroke-linecap="round" transform="translate(${b / 2} ${h / 2}) rotate(${hoek})"/>`
  const hand = (hoek, tot) => wijzer(hoek, 0, 75, 9, '#fff') + wijzer(hoek, 76, tot, 30, '#fff')
  return wijzerplaat(staand).replace('</svg>', `${hand(uur, 200)}${hand(minuut, 331)}${wijzer(seconde, -60, 350, 5, '#ffd9c9')}<circle cx="${b / 2}" cy="${h / 2}" r="11" fill="#f2532f" stroke="#fff" stroke-width="9"/></svg>`)
}

/** Standen van uur-, minuut- en secondewijzer in graden. */
export const wijzerstand = (u, m, s) => [(u % 12 + m / 60) * 30, (m + s / 60) * 6, s * 6]
