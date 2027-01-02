import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { demo } from '../demo.mjs'
import huisnamen from '../docs/demo/woorden.js'
import woorden from '../docs/talen.js'

test('de site: elke tekst is vertaald, met evenveel links', () => {
  const html = readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8'), alle = new Set()
  const bij = s => alle.add(s.replace(/<(a|code)\b[^>]*>(.*?)<\/\1>/g, '{$2}').replace(/\s+/g, ' ').trim())
  for (const m of html.matchAll(/<(title|h1|h2|h3|p|li|dt|dd)\b[^>]*>([\s\S]*?)<\/\1>/g)) bij(m[2])
  for (const m of html.matchAll(/<(?:a|button) class="knop[^>]*>([^<]+)<|(?: (?:alt|aria-label)|name="description" content)="([^"]+)"/g)) bij(m[1] ?? m[2])
  const eigen = ['HomeyView', 'Rockchip RK3326', 'Android 8.1', 'WebView 106'] // overal gelijk
  assert.ok(alle.size > 75)
  assert.deepEqual([...alle].filter(s => !Object.hasOwn(woorden, s) && !eigen.includes(s)), [], 'ontbreekt')
  assert.deepEqual(Object.keys(woorden).filter(s => !alle.has(s)), [], 'staat niet meer op de site')
  const links = s => s.split(/[{}]/).length
  for (const [nl, rij] of Object.entries(woorden)) { assert.equal(rij.length, 4, nl); for (const s of rij) assert.ok(s && links(s) === links(nl), s) }
})

test('de site: elk schermbeeld is er in elke taal', () => {
  const html = readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8')
  for (const map of ['', 'en/', 'de/', 'fr/', 'es/']) for (const soort of ['mp4', 'webp']) assert.ok(existsSync(new URL(`../docs/beeld/${map}installeren.${soort}`, import.meta.url)), `video ${map}${soort}`)
  assert.ok(html.includes(`<pre id="compose">${readFileSync(new URL('../compose.yaml', import.meta.url), 'utf8').trimEnd()}</pre>`), 'compose.yaml op de site is niet die van nu')
  const namen = new Set([...html.matchAll(/<img class="scherm[^>]*src="beeld\/([\w-]+)\.webp/g)].map(m => m[1]))
  assert.ok(namen.size >= 8)
  for (const naam of namen) for (const map of naam === 'nacht' ? [''] : ['', 'en/', 'de/', 'fr/', 'es/']) assert.ok(existsSync(new URL(`../docs/beeld/${map}${naam}.webp`, import.meta.url)), map + naam)
})

test('de demo op de site is het scherm van nu', () => {
  const map = new URL('../docs/demo/app/', import.meta.url), bestanden = demo()
  const er = readdirSync(map, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).length
  assert.deepEqual([...bestanden].filter(([naam, inhoud]) => !existsSync(new URL(naam, map)) || !inhoud.equals(readFileSync(new URL(naam, map)))).map(([naam]) => naam), [], 'draai: node demo.mjs')
  assert.equal(er, bestanden.size, 'draai: node demo.mjs')
  for (const [nl, rij] of Object.entries(huisnamen)) assert.ok(rij.length === 4 && rij.every(Boolean), nl)
})

test('de fotolijst klaarmaken: dezelfde opdrachten in dezelfde volgorde op de site, in de handleiding en voor Claude en ChatGPT', () => {
  const lees = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), gids = lees('handleiding/fotolijst.md')
  const adb = s => [...s.matchAll(/^(?: *<pre>)?((?:adb (?!version)|curl -O).*?)(?:<\/pre>)?$/gm)].map(m => m[1])
  const site = adb(lees('docs/index.html').split('id="fotolijst"')[1]), ai = adb(lees('docs/scherm.md').split('## Step 7')[0])
  assert.equal(site.length, 19)
  assert.deepEqual(adb(gids.split('## De fotolijst klaarmaken')[1].split('**Terugdraaien.**')[0]), site)
  assert.deepEqual(adb(lees('guide/photo-frame.md').split('## Preparing the photo frame')[1].split('**Undoing it.**')[0]), site)
  assert.deepEqual([...ai].sort(), [...site].sort()) // de assistent haalt de app eerder op, om de server te controleren
  assert.ok(ai.findIndex(r => r.includes('setprop')) < ai.findIndex(r => r.includes('disable-user')), 'eerst adb vastzetten, dan pas Frameo uit')
})
