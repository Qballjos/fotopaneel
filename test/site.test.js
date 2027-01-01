import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import woorden from '../docs/talen.js'

test('de site: elke tekst is vertaald, met evenveel links', () => {
  const html = readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8'), alle = new Set()
  const bij = s => alle.add(s.replace(/<(a|code)\b[^>]*>(.*?)<\/\1>/g, '{$2}').replace(/\s+/g, ' ').trim())
  for (const m of html.matchAll(/<(title|h1|h2|h3|p|li|dt|dd)\b[^>]*>([\s\S]*?)<\/\1>/g)) bij(m[2])
  for (const m of html.matchAll(/<a class="knop[^>]*>([^<]+)<|<\/i>([^<]+)<\/button>|(?: (?:alt|data-alt|data-uitleg|aria-label)|name="description" content)="([^"]+)"/g)) bij(m[1] ?? m[2] ?? m[3])
  const eigen = ['HomeyView', 'Rockchip RK3326', 'Android 8.1', 'WebView 106'] // overal gelijk
  assert.ok(alle.size > 75)
  assert.deepEqual([...alle].filter(s => !Object.hasOwn(woorden, s) && !eigen.includes(s)), [], 'ontbreekt')
  assert.deepEqual(Object.keys(woorden).filter(s => !alle.has(s)), [], 'staat niet meer op de site')
  const links = s => s.split(/[{}]/).length
  for (const [nl, rij] of Object.entries(woorden)) { assert.equal(rij.length, 4, nl); for (const s of rij) assert.ok(s && links(s) === links(nl), s) }
})
