// Opent het paneel in een echte Chrome. Schermen laden een nieuwe versie zelf; start die niet, dan kunnen ze de reparatie ook niet meer ophalen.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { maakHomey } from '../homey.js'
import { leesInstellingen, maakServer } from '../server.js'
import { nepAntwoorden, nepApi } from './nephomey.js'

const chrome = [process.env.CHROME, '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => p && existsSync(p))

/** Een tabblad, bestuurd met het protocol van Chrome zelf. `fouten` verzamelt alles wat op de pagina misgaat. */
async function tabblad(t) {
  const map = mkdtempSync(join(tmpdir(), 'chrome-'))
  const p = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${map}`, '--no-first-run', '--window-size=1280,800', ...(process.env.CI ? ['--no-sandbox'] : []), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
  const dicht = once(p, 'exit')
  t.after(async () => { p.kill(); await dicht; try { rmSync(map, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }) } catch {} }) // Chrome schrijft soms nog na; een restje in de tijdelijke map is geen fout van het paneel
  let tekst = '', poort
  for await (const d of p.stderr.iterator({ destroyOnReturn: false })) if (poort = (tekst += d).match(/ws:\/\/127\.0\.0\.1:(\d+)/)?.[1]) break
  p.stderr.resume()
  assert.ok(poort, `Chrome start niet: ${tekst}`)
  const pagina = (await (await fetch(`http://127.0.0.1:${poort}/json/list`)).json()).find(x => x.type === 'page')
  const ws = new WebSocket(pagina.webSocketDebuggerUrl), wacht = new Map(), fouten = []
  await once(ws, 'open')
  t.after(() => ws.close())
  ws.onmessage = ({ data }) => {
    const { id, method, params, ...antwoord } = JSON.parse(data)
    if (id) { wacht.get(id)(antwoord); wacht.delete(id) }
    if (method === 'Runtime.exceptionThrown') fouten.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text)
  }
  let nr = 0
  const stuur = (method, params = {}) => new Promise(klaar => { wacht.set(++nr, klaar); ws.send(JSON.stringify({ id: nr, method, params })) })
  await stuur('Runtime.enable')
  const vraag = async expression => (await stuur('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.result.value
  const tot = async (voorwaarde, wat) => {
    for (let n = 0; n < 150; n++) { if (await vraag(voorwaarde)) return; await new Promise(r => setTimeout(r, 100)) }
    assert.fail(`${wat} komt niet in beeld. ${fouten.join('\n')}`)
  }
  return { fouten, vraag, tot, open: url => stuur('Page.navigate', { url }) }
}

test('het paneel start in een echte browser, en elk scherm opent zonder fouten', { skip: !chrome && !process.env.CI && 'geen Chrome gevonden', timeout: 90_000 }, async t => {
  assert.ok(chrome, 'geen Chrome gevonden')
  const map = mkdtempSync(join(tmpdir(), 'scherm-'))
  mkdirSync(`${map}/fotos`)
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc=s=1600x1000', '-frames:v', '1', `${map}/fotos/eigen-1600x1000-00000000-0000-4000-8000-000000000000.jpg`])
  const huis = nepAntwoorden()
  huis.devices.gordijn = { ...structuredClone(huis.devices.rolgordijn), id: 'gordijn', name: 'Gordijn', zone: 'salon' } // "Alles" bestaat pas bij twee kamers
  Object.assign(huis.devices['lamp-salon'].capabilitiesObj, Object.fromEntries([['light_hue', .1], ['light_saturation', .5], ['light_temperature', .3], ['light_mode', 'temperature']].map(([id, value]) => [id, { id, type: 'number', value, getable: true, setable: true }])))
  const api = nepApi(huis), homey = maakHomey(async () => api)
  await homey.werkBij()
  const inst = leesInstellingen({ HOMEY_URL: 'http://homey', HOMEY_TOKEN: 'x', TOEGESTANE_IPS: '127.0.0.1', BEHEER_IPS: '127.0.0.1', GEGEVENS: map, NACHT_VAN: '00:00', NACHT_TOT: '00:00' }) // geen nacht, anders blijft het scherm 's avonds laat zwart
  const server = maakServer(inst, async () => Response.json({}, { status: 404 }), Date.now, homey).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => { homey.stop(); server.close(); server.closeAllConnections(); rmSync(map, { recursive: true, force: true }) })
  const { fouten, vraag, tot, open } = await tabblad(t), basis = `http://127.0.0.1:${server.address().port}`

  await open(basis)
  await tot("document.body?.classList.contains('met-foto')", 'De foto')
  await vraag('document.body.click()')
  await tot("document.body.classList.contains('open') && document.querySelector('.plekken button')", 'De keuze van een plek')
  await vraag("document.querySelector('.plekken button').click()")
  await tot("document.querySelector('#vel .lampkaart')", 'Thuis')
  const tabs = await vraag("[...document.querySelectorAll('#dok button')].map(b => b.dataset.tab)")
  assert.ok(['lamp', 'zonwering', 'klimaat', 'speaker', 'timer'].every(x => tabs.includes(x)), `knoppen: ${tabs}`)
  for (const tab of tabs) {
    await vraag(`document.querySelector('[data-tab=${tab}]').click()`)
    await tot(`document.querySelector('[data-tab=${tab}]').getAttribute('aria-current') === 'true' && document.querySelector('#vel').children.length`, tab)
    if (['lamp', 'zonwering'].includes(tab)) assert.equal(await vraag("document.querySelector('.kamers [aria-pressed=true] span').textContent"), 'Alles', tab)
  }
  // Lampkleur: een staal, het wiel en de schakelaar ertussen.
  await vraag("document.querySelector('[data-tab=lamp]').click()")
  await tot("document.querySelector('.ring')", 'De kleurring')
  await vraag("document.querySelector('.ring').click()")
  await tot("document.querySelector('.stalen button')", 'De kleurstalen')
  await vraag("document.querySelector('.stalen [aria-label=Blauw]').click()")
  await tot("document.querySelector('.stalen [aria-label=Blauw]').getAttribute('aria-pressed') === 'true'", 'De gekozen kleur')
  await vraag("document.querySelector('.wissel button:last-child').click()")
  await tot("document.querySelector('.wiel') && !document.querySelector('.stalen')", 'Het kleurwiel')
  await vraag("(() => { const w = document.querySelector('.wiel'), r = w.getBoundingClientRect(), o = { pointerId: 1, bubbles: true, clientX: r.right - 1, clientY: r.top + r.height / 2 }; w.setPointerCapture = () => {}; w.dispatchEvent(new PointerEvent('pointerdown', o)); w.dispatchEvent(new PointerEvent('pointerup', o)) })()")
  for (let n = 0; n < 50 && !api.gedaan.some(([, c, w]) => c === 'light_hue' && Math.abs(w - .25) < .01); n++) await new Promise(r => setTimeout(r, 100))
  assert.deepEqual(api.gedaan.slice(0, 3), [['lamp-salon', 'light_hue', .63], ['lamp-salon', 'light_saturation', .95], ['lamp-salon', 'light_mode', 'color']])
  assert.ok(api.gedaan.some(([, c, w]) => c === 'light_hue' && Math.abs(w - .25) < .01), 'het wiel stuurt de kleur')
  for (const [pad, klaar] of [['/instellingen', "document.querySelector('#form')?.hidden === false"], ['/koppelen', "document.querySelector('main')?.innerText.trim()"], ['/telefoon', "document.querySelector('main')?.innerText.trim()"]]) {
    await open(basis + pad)
    await tot(`location.pathname === '${pad}' && document.readyState === 'complete' && ${klaar}`, pad)
  }
  // Geen tijdvak van de browser: dat toont AM en PM op een apparaat dat op Engels staat.
  await open(`${basis}/instellingen`)
  await tot("document.querySelector('#nachtVan select')", 'De nachttijden')
  assert.deepEqual(await vraag("[document.querySelectorAll('[type=time]').length, ...[...document.querySelectorAll('#nachtVan select, #nachtTot select')].map(s => s.value)]"), [0, '00', '00', '00', '00'])
  assert.deepEqual(fouten, [])
})
