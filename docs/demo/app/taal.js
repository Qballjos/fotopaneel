// Taal en regio, los van elkaar: de taal bepaalt de woorden, de regio de klok, de graden en de eerste dag van de week.
// De Nederlandse tekst is zelf de sleutel. Zonder schermwerk, zodat ook de server en de testen het kunnen laden.

export const TALEN = { nl: 'Nederlands', en: 'English', de: 'Deutsch', fr: 'Français', es: 'Español' }
const FAHRENHEIT = ['US', 'BS', 'BZ', 'KY', 'LR', 'PW', 'FM', 'MH']

/** Wat achter "##" staat hoort niet bij de tekst: het onderscheidt twee betekenissen van hetzelfde woord.
 * Vult "{naam}" in. Met een getal `n` kiest "een lamp|{n} lampen" tussen enkelvoud en meervoud, volgens de regels van de taal. */
export function vertaal(woorden, taal, tekst, waarden = {}) {
  let uit = woorden[tekst] ?? tekst.split('##')[0]
  if (uit.includes('|')) { const [een, meer] = uit.split('|'); uit = new Intl.PluralRules(taal).select(waarden.n) === 'one' ? een : meer }
  return uit.replace(/\{(\w+)\}/g, (heel, naam) => waarden[naam] ?? heel)
}

/** De eerste taal uit een lijst van de browser ("de-AT", "en") die er is, en anders Engels. */
export const kiesTaal = lijst => lijst.map(l => l.slice(0, 2).toLowerCase()).find(l => Object.hasOwn(TALEN, l)) ?? 'en'

/** Hoe een regio de tijd, de week en de graden schrijft. Oudere en nieuwere browsers geven dit op een andere manier. */
export function regels(regio) {
  const l = new Intl.Locale('und', { region: regio })
  const uren = (l.getHourCycles?.() ?? l.hourCycles)?.[0] ?? 'h23', week = l.getWeekInfo?.() ?? l.weekInfo
  return { uur12: uren === 'h12' || uren === 'h11', weekbegin: (week?.firstDay ?? 1) % 7, fahrenheit: FAHRENHEIT.includes(regio) }
}

/** Wat er nu geldt. Op de server en in de testen blijft dat Nederlands. */
export const nu = { taal: 'nl', regio: 'NL', woorden: {}, ...regels('NL') }
export const t = (tekst, waarden) => vertaal(nu.woorden, nu.taal, tekst, waarden)
/** Een datum of getal in deze taal en regio. De klok volgt altijd de regio: "nl-US" zou anders 24 uur geven. */
export const notatie = () => `${nu.taal}-${nu.regio}`

/** "18:42" zoals de regio het schrijft; `kaal` laat AM en PM weg, voor de grote cijfers. */
export function klokTekst(tijd, kaal) {
  if (!nu.uur12 || !tijd) return tijd
  const u = Number(tijd.slice(0, 2)), uit = `${u % 12 || 12}${tijd.slice(2)}`
  return kaal ? uit : `${uit} ${u < 12 ? 'AM' : 'PM'}`
}
/** Voor klokken met vier vaste cijfers: 12 uur begint met een nul. */
export const vierCijfers = tijd => klokTekst(tijd, true).padStart(5, '0')
/** Homey rekent altijd in Celsius; alleen wat je ziet wordt Fahrenheit. */
export const warmte = c => nu.fahrenheit ? Math.round(c * 1.8 + 32) : c

/** Zet de teksten van een pagina om die al in de HTML staan. */
export function vertaalPagina(wortel) {
  const zet = s => { const kaal = s.trim().replace(/\s+/g, ' '); return kaal && t(kaal) !== kaal ? s.replace(s.trim(), () => t(kaal)) : s }
  const loop = document.createTreeWalker(wortel, NodeFilter.SHOW_TEXT)
  while (loop.nextNode()) { const n = loop.currentNode, na = zet(n.data); if (na !== n.data) n.data = na }
  for (const naam of ['aria-label', 'title', 'placeholder']) for (const e of wortel.querySelectorAll(`[${naam}]`)) e.setAttribute(naam, zet(e.getAttribute(naam)))
}

// Alles wat `t` gebruikt wacht hierop: de woorden zijn er dus vóór de eerste tekst.
if (globalThis.document) {
  const { lang, dataset } = document.documentElement
  let eigen = {}
  try { eigen = JSON.parse(localStorage.getItem('scherm')) ?? {} } catch { /* dan die van de server */ }
  const taal = Object.hasOwn(TALEN, eigen.taal ?? '') ? eigen.taal : lang, regio = /^[A-Z]{2}$/.test(eigen.regio) ? eigen.regio : dataset.regio ?? 'NL'
  const woorden = taal === 'nl' ? {} : await import(`./talen/${taal}.js`).then(m => m.default, () => null)
  Object.assign(nu, { taal: woorden ? taal : 'nl', regio, woorden: woorden ?? {}, ...regels(regio) })
  document.documentElement.lang = nu.taal
  if (nu.taal !== 'nl') vertaalPagina(document.documentElement)
}
