import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { GETEKEND } from '../public/klokken.js'
import { GELUIDEN } from '../public/piep.js'
import { TALEN, kiesTaal, klokTekst, nu, regels, vertaal, vierCijfers, warmte } from '../public/taal.js'
import { maandrooster } from '../public/regels.js'
import { BERICHTUITLEG, controleerKeuzes, regioVan } from '../server.js'

const lees = f => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8')
/** Elke tekst die een pagina kan tonen: alles in t('…') en alles in de HTML. */
function teksten() {
  const uit = new Set([...Object.values(GETEKEND).map(([naam]) => naam), ...Object.values(GELUIDEN).map(g => g.naam), 'Kaarten', 'Knoppen', 'Liggend', 'Staand', 'Liggend andersom', 'Staand andersom', BERICHTUITLEG])
  for (const f of readdirSync(new URL('../public', import.meta.url))) {
    if (f.endsWith('.js')) for (const m of lees(f).matchAll(/\bt\(('(?:\\.|[^'\\])*'|"[^"]*")/g)) uit.add(m[1].slice(1, -1).replaceAll("\\'", "'"))
    if (!f.endsWith('.html')) continue
    for (const m of lees(f).matchAll(/>([^<]+)<|(?:aria-label|title)="([^"]+)"/g)) uit.add((m[1] ?? m[2]).trim().replace(/\s+/g, ' '))
  }
  return [...uit].filter(t => /\p{L}{2}/u.test(t))
}

test('elke taal heeft elke tekst, met dezelfde invulplekken en hetzelfde meervoud', async () => {
  const alle = teksten(), gaten = t => [...new Set(t.match(/\{\w+\}/g))].sort().join()
  assert.ok(alle.length > 350)
  for (const taal of Object.keys(TALEN).filter(x => x !== 'nl')) {
    const woorden = (await import(`../public/talen/${taal}.js`)).default
    assert.deepEqual(alle.filter(t => !Object.hasOwn(woorden, t)), [], `ontbreekt in ${taal}`)
    for (const [nl, v] of Object.entries(woorden)) {
      assert.equal(gaten(v), gaten(nl), `${taal}: ${nl}`)
      assert.equal(v.split('|').length, nl.split('|').length, `${taal}: ${nl}`)
    }
  }
})

test('taal en regio: meervoud, klok, graden en begin van de week', () => {
  const fr = { '{n} lamp aan|{n} lampen aan': '{n} lampe allumée|{n} lampes allumées' }
  assert.deepEqual([0, 1, 2].map(n => vertaal(fr, 'fr', '{n} lamp aan|{n} lampen aan', { n })), ['0 lampe allumée', '1 lampe allumée', '2 lampes allumées'])
  assert.deepEqual([kiesTaal(['pt-BR', 'de-AT;q=0.9']), kiesTaal(['pt']), kiesTaal([''])], ['de', 'en', 'en'])
  assert.deepEqual([regels('NL'), regels('US')], [{ uur12: false, weekbegin: 1, fahrenheit: false }, { uur12: true, weekbegin: 0, fahrenheit: true }])
  assert.deepEqual([klokTekst('18:05'), warmte(20.5), maandrooster('2026-12')[0]], ['18:05', 20.5, '2026-11-30'])
  const was = { ...nu }
  Object.assign(nu, regels('US'))
  try {
    assert.deepEqual(['00:05', '12:00', '18:05'].map(x => klokTekst(x)), ['12:05 AM', '12:00 PM', '6:05 PM'])
    assert.deepEqual([vierCijfers('18:05'), warmte(20.5), maandrooster('2026-12')[0]], ['06:05', 69, '2026-11-29'])
  } finally { Object.assign(nu, was) }
  assert.deepEqual(['Europe/Amsterdam', 'Europe/Berlin', 'Europe/London', 'America/New_York', 'UTC'].map(regioVan), ['NL', 'DE', 'GB', 'US', 'NL'])
})

test('een bestaande installatie blijft Nederlands, een nieuwe volgt de browser', () => {
  const oud = { albums: [], fotoSeconden: 30, nachtVan: '23:00', nachtTot: '07:00', huis: { erbij: [], weg: [] }, plaatsen: {} }
  assert.equal(controleerKeuzes(oud).taal, 'nl')
  assert.equal(controleerKeuzes({ ...oud, taal: null }).taal, null)
})

test("een thema verandert bij het openen de tekstkleur van de hele pagina niet: dan tekent een oud scherm de cijfers achter het menu opnieuw", () => {
  for (const thema of ['amethist', 'porselein', 'appie']) {
    const css = readFileSync(new URL(`../public/${thema}.css`, import.meta.url), 'utf8')
    assert.doesNotMatch(css, new RegExp(`\\.${thema}(\\.\\w+)*\\.open\\s*\\{`), thema)
  }
})
