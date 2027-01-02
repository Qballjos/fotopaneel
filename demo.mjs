// Zet het echte scherm in docs/demo/app, zodat je het op de site kunt bedienen: node demo.mjs
// Het huis, het weer en de agenda zijn verzonnen; dat staat in docs/demo/nep.js.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { pathToFileURL } from 'node:url'

const HIER = new URL('.', import.meta.url), NIET = /\.apk$|^(instellingen|koppel|telefoon|begin)|^(themas|inter\.ttf)/
/** Op de site staat alles in een submap: adressen die met / beginnen worden hier relatief. */
const paden = s => s.replaceAll('/inter.ttf', '../../inter.ttf').replace(/(['"`]|url\()\/(?=(iconen|weer|achtergronden|talen|logo|montserrat)\b|[a-z]+\.(js|css)\b)/g, '$1./')

/** Naam en inhoud van elk bestand van de demo. */
export function demo() {
  const uit = new Map(), lees = pad => readFileSync(new URL(pad, HIER))
  for (const naam of readdirSync(new URL('public/', HIER), { recursive: true }).map(n => n.replaceAll('\\', '/')).sort()) {
    if (NIET.test(naam) || !/\.\w+$/.test(naam)) continue
    const inhoud = lees(`public/${naam}`)
    uit.set(naam, /\.(js|css|html)$/.test(naam) ? Buffer.from(paden(String(inhoud))) : inhoud)
  }
  uit.set('index.html', Buffer.from(String(uit.get('index.html')).replace('<script type="module"', '<meta name="robots" content="noindex">\n<script type="module" src="../nep.js"></script>\n$&')))
  for (const naam of ['homey.js', 'huis.js', 'apparaten.js', 'lucht.js', 'test/nephomey.js']) uit.set(naam.split('/').at(-1), lees(naam))
  return uit
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const map = new URL('docs/demo/app/', HIER)
  rmSync(map, { recursive: true, force: true })
  for (const [naam, inhoud] of demo()) { const f = new URL(naam, map); mkdirSync(dirname(f.pathname), { recursive: true }); writeFileSync(f, inhoud) }
}
