// Opent het paneel in een echte Chrome. Schermen laden een nieuwe versie zelf; start die niet, dan kunnen ze de reparatie ook niet meer ophalen.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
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
    const klaar = wacht.get(id)
    if (typeof klaar === 'function') { wacht.delete(id); klaar(antwoord) }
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
  return { stuur, fouten, vraag, tot, open: url => stuur('Page.navigate', { url }) }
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

  await open(`${basis}/telefoon`)
  await tot("location.pathname === '/telefoon' && document.readyState === 'complete'", 'De eerste pagina')
  await vraag("localStorage.setItem('scherm', JSON.stringify({ taal: 'nl', regio: 'NL' }))") // een nieuwe installatie volgt de taal van Chrome
  await open(basis)
  await tot("document.body?.classList.contains('met-foto')", 'De foto')
  // Een bericht van Homey: Gezien haalt het weg zonder het menu te openen.
  await vraag("fetch('/api/bericht', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ proef: 'De was is klaar' }) }).then(r => r.ok)")
  await tot("document.querySelector('.bericht b')?.textContent === 'De was is klaar'", 'Het bericht')
  await vraag("document.querySelector('.bericht button').click()")
  await tot("!document.querySelector('.bericht') && !document.body.classList.contains('open')", 'Het bericht is weg')
  // Zonder root wacht de nieuwe kiosk-app op een tik, en niet als iemand bijwerken uit zette.
  await vraag("window.android = { lamp() {}, laagsteLamp: () => 0, volume: () => 1, volop() {}, nieuweApp: () => '9.9', installeer() { window.getikt = true } }")
  await tot("document.querySelector('.bericht small')?.textContent === 'Versie 9.9'", 'De nieuwe app')
  await vraag("document.querySelector('.bericht button').click()")
  assert.deepEqual(await vraag("[window.getikt, document.body.classList.contains('open')]"), [true, false])
  await vraag("localStorage.setItem('bijwerken', 'nee')")
  await tot("!document.querySelector('.bericht')", 'De kaart is weg')
  await vraag("localStorage.removeItem('bijwerken'); delete window.android")
  await vraag('document.body.click()')
  await tot("document.body.classList.contains('open') && document.querySelector('.plekken button')", 'De keuze van een plek')
  await vraag("document.querySelector('.plekken button').click()")
  await tot("document.querySelector('#vel .lampkaart')", 'Thuis')
  const tabs = await vraag("[...document.querySelectorAll('#dok button')].map(b => b.dataset.tab)")
  assert.ok(['lamp', 'zonwering', 'klimaat', 'speaker', 'knoppen', 'veilig'].every(x => tabs.includes(x)), `knoppen: ${tabs}`)
  for (const tab of tabs) {
    await vraag(`document.querySelector('[data-tab=${tab}]').click()`)
    await tot(`document.querySelector('[data-tab=${tab}]').getAttribute('aria-current') === 'true' && document.querySelector('#vel').children.length`, tab)
    if (['lamp', 'zonwering'].includes(tab)) assert.equal(await vraag("document.querySelector('.kamers [aria-pressed=true] span').textContent"), 'Alles', tab)
  }
  await vraag("document.querySelector('#timerknop').click()")
  await tot("document.querySelector('#vel .timer') && document.querySelector('#timerknop').getAttribute('aria-pressed') === 'true'", 'De timer')
  await vraag("document.querySelector('[data-tab=veilig]').click()")
  await tot("document.querySelector('.sensoren .pil.nu')?.textContent.startsWith('Achterdeur') && document.querySelector('.sensoren .rust')?.textContent === 'SlaapkamerraamDicht'", 'De open deur')
  assert.equal(await vraag("document.querySelectorAll('.sensoren section').length"), 1, 'beweging staat standaard uit')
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
  // Taal en regio zijn los van elkaar: Duitse woorden met een Amerikaanse klok.
  await vraag("localStorage.setItem('scherm', JSON.stringify({ taal: 'de', regio: 'US' }))")
  await open(`${basis}/instellingen?scherm`)
  await tot("document.documentElement.lang === 'de' && document.querySelector('#stilVan select')", 'De Duitse instellingen')
  assert.deepEqual(await vraag("[document.querySelector('h1').textContent, document.querySelector('#stilVan select').selectedOptions[0].text, document.querySelector('#taal').value, document.querySelector('#regio').value]"), ['Einstellungen', '10 PM', 'de', 'US'])
  // Elk onderdeel van "Dit scherm" bewaart meteen; alleen een keuze voor het hele huis vraagt om Opslaan.
  await vraag("document.querySelector('[name=stijl][value=porselein]').click(); document.querySelector('[name=klok][value=egel]').click(); document.querySelector('#thuisSoorten input').click()")
  await tot("(s => s.stijl === 'porselein' && s.klok === 'egel' && s.thuisUit?.[0] === 'lamp')(JSON.parse(localStorage.getItem('scherm')))", 'Meteen bewaard')
  await tot("document.querySelector('#voorbeeld').naturalWidth && document.body.classList.contains('porselein')", 'Het voorbeeld van het thema')
  assert.equal(await vraag("document.querySelector('#voet').hidden"), true)
  await vraag("document.querySelector('#overal input[type=checkbox]').click()")
  await tot("!document.querySelector('#voet').hidden", 'De balk met Opslaan')
  // Het thema Amethist: elk scherm opent, en het balkje, de veeg over de kaart en de draaiknop sturen elk hun apparaat.
  await vraag("localStorage.setItem('scherm', JSON.stringify({ taal: 'nl', regio: 'NL', stijl: 'amethist' }))")
  await open(basis)
  await tot("document.body?.classList.contains('met-foto') && document.querySelector('#vel .tegeltje')", 'Thuis in Amethist')
  await vraag('document.body.click()')
  for (const tab of tabs) {
    await vraag(`document.querySelector('[data-tab=${tab}]').click()`)
    await tot(`document.querySelector('[data-tab=${tab}]').getAttribute('aria-current') === 'true' && document.querySelector('#vel').children.length`, `${tab} in Amethist`)
  }
  /** Zet de vinger neer op het eerste punt en volg de rest; punten zijn delen van de breedte en de hoogte. */
  const veeg = (q, ...punten) => vraag(`(() => { const v = document.querySelector('${q}'), r = v.getBoundingClientRect(); v.setPointerCapture = () => {}
    const doe = (soort, [x, y]) => v.dispatchEvent(new PointerEvent(soort, { pointerId: 1, bubbles: true, clientX: r.left + r.width * x, clientY: r.top + r.height * y }))
    const p = [${punten.map(([x, y]) => `[${+x}, ${+y}]`)}]; doe('pointerdown', p[0]); for (const x of p.slice(1)) doe('pointermove', x); doe('pointerup', p.at(-1)) })()`)
  const gestuurd = async (stand, klopt, wat) => {
    for (let n = 0; n < 50; n++) { const w = api.gedaan.filter(([, c]) => c === stand).at(-1)?.[2]; if (w !== undefined && klopt(w)) return w; await new Promise(r => setTimeout(r, 100)) }
    assert.fail(`${wat}: ${JSON.stringify(api.gedaan)}`)
  }
  await vraag("document.querySelector('[data-tab=lamp]').click()")
  await tot("document.querySelector('.raster .baan')", 'Een lamp met een balkje')
  api.gedaan.length = 0
  await veeg('.raster .baan', [.25, .5])
  await gestuurd('dim', w => Math.abs(w - .25) < .02, 'een tik op het balkje')
  await veeg('.raster .baan', [.25, .5], [.4, .5], [.75, .5])
  await gestuurd('dim', w => Math.abs(w - .75) < .02, 'opzij over het balkje')
  await veeg('.tegeltje:has(.baan) .veegvlak', [.5, .2], [.5, .4], [.5, .7])
  await gestuurd('dim', w => Math.abs(w - .25) < .02, 'omlaag over de kaart')
  // Zonder nummer is er geen boog, maar het scherm blijft even breed.
  api.meld('speaker', 'speaker_track', null)
  api.meld('speaker', 'speaker_position', null)
  await vraag("document.querySelector('[data-tab=speaker]').click()")
  await tot("document.querySelector('.muziek.zonderboog')", 'Muziek zonder nummer')
  assert.ok(await vraag("document.querySelector('.muziek').offsetWidth === document.querySelector('#vel').offsetWidth"), 'Muziek vult het vlak')
  await vraag("document.querySelector('[data-tab=klimaat]').click()")
  await tot("document.querySelector('.draaikaart .schijf')", 'De draaiknop')
  await vraag("document.querySelector('.draaikaart .zij [aria-pressed=true]')?.click()") // in Eco draait hij niet
  const was = await vraag("parseFloat(document.querySelector('.graad').textContent.replace(',', '.'))")
  await veeg('.draaikaart .schijf', [.5, .07], [.65, .1], [.8, .2])
  await gestuurd('target_temperature', w => w > was, 'draaien met de klok mee')
  // Het thema Porselein: elk scherm, een capsule, en de schuif tussen licht en donker. De eerste ronde van de test liep in HomeyView.
  const kies = async (stijl, thuis) => {
    await vraag(`localStorage.setItem('scherm', JSON.stringify({ taal: 'nl', regio: 'NL', stijl: '${stijl}', thema: 'licht' }))`)
    await open(basis)
    await tot(`document.body?.classList.contains('met-foto') && document.querySelector('${thuis}')`, `Thuis in ${stijl}`)
    await vraag('document.body.click()')
  }
  await kies('porselein', '#vel .capsules .kolom')
  for (const tab of tabs) {
    await vraag(`document.querySelector('[data-tab=${tab}]').click()`)
    await tot(`document.querySelector('[data-tab=${tab}]').getAttribute('aria-current') === 'true' && document.querySelector('#vel').children.length`, `${tab} in Porselein`)
  }
  // Halfdichte zonwering hangt van boven: onderin staat de tekst dan op de lichte ondergrond en mag hij niet wit zijn.
  api.meld('rolgordijn', 'windowcoverings_set', .5)
  await vraag("document.querySelector('[data-tab=zonwering]').click()")
  await tot("document.querySelector('.kolom.scherm.droog.icoondroog')", 'Leesbare halfdichte zonwering')
  await vraag("document.querySelector('[data-tab=thuis]').click()")
  await tot("document.querySelector('.capsules .kolom')", 'De capsule')
  await veeg('.capsules .kolom', [.5, .2], [.5, .15], [.5, .1])
  await gestuurd('dim', w => w > .25, 'omhoog over de capsule')
  for (const donker of [true, false]) {
    await vraag("document.querySelector('#zonmaan').click()")
    await tot(`document.body.classList.contains('dag') === ${!donker} && !document.querySelector('#kopie')`, donker ? 'Donker' : 'Licht')
    assert.equal(await vraag("JSON.parse(localStorage.getItem('scherm')).thema"), donker ? 'donker' : 'licht')
  }
  // Zonder moods, met camera en muziek: de thermostaat blijft heel en niets schuift onder de knoppen.
  await vraag("fetch('/api/instellingen').then(r => r.json()).then(({ keuzes: k }) => { k.huis.erbij = [...new Set([...k.huis.erbij, 'cam-rtsp'])]; return fetch('/api/instellingen', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(k) }) }).then(r => r.status)")
  for (const thuisUit of [['mood'], ['mood', 'lamp', 'speaker']]) {
    await vraag(`localStorage.setItem('scherm', JSON.stringify({ taal: 'nl', regio: 'NL', stijl: 'porselein', thuisUit: ${JSON.stringify(thuisUit)} }))`)
    await open(basis)
    await tot("document.body?.classList.contains('met-foto') && document.querySelector('#vel .camera') && document.querySelector('#vel .putkaart .schijf')", 'Thuis zonder moods')
    await vraag('document.body.click()')
    const maat = await vraag("(() => { const r = q => document.querySelector(q).getBoundingClientRect(), k = r('#vel .putkaart'), s = r('#vel .putkaart .schijf'), onder = Math.max(...[...document.querySelectorAll('#vel :is(.kaart, .kolomvak)')].map(e => e.getBoundingClientRect().bottom)); return { schijf: s.height / innerHeight, past: s.left >= k.left && s.right <= k.right, vrij: onder <= r('#dok').top + 2 } })()")
    assert.ok(maat.schijf > .12 && maat.past && maat.vrij, `${thuisUit}: ${JSON.stringify(maat)}`)
  }
  await kies('porselein', '#vel .capsules .kolom')
  // In elk thema verandert vegen over de thermostaat de temperatuur; knoppen zijn er niet voor.
  for (const [stijl, kaart] of [['porselein', '.putkaart'], ['homeyview', '.klimaat']]) {
    if (stijl === 'homeyview') await kies(stijl, '#vel .lampkaart')
    await vraag("document.querySelector('[data-tab=klimaat]').click()")
    await tot(`document.querySelector('${kaart} svg[role=slider]')`, `De thermostaat in ${stijl}`)
    const eerst = await vraag(`parseFloat(document.querySelector('${kaart} svg').getAttribute('aria-valuenow'))`)
    api.gedaan.length = 0
    await veeg(`${kaart} svg`, [.5, .4], [.5, .5], [.5, .65])
    await gestuurd('target_temperature', w => w < eerst, `omlaag vegen in ${stijl}`)
  }
  // Meer camera's: eerst losse beelden, en pas live naast elkaar als dit scherm dat mag. Een deurbel wacht altijd op een tik.
  await vraag("fetch('/api/instellingen').then(r => r.json()).then(({ keuzes: k }) => { k.huis.erbij = [...new Set([...k.huis.erbij, 'cam-rtsp', 'cam-webrtc'])]; return fetch('/api/instellingen', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(k) }) })")
  for (const [live, aantal] of [['uit', 0], ['aan', 1]]) {
    await vraag(`localStorage.setItem('live', '${live}')`)
    await kies('homeyview', '#vel .lampkaart')
    // De nepcamera geeft geen beeld en de speler gaat dus weer weg: tel de spelers die erbij komen.
    await vraag("window.spelers = 0; new MutationObserver(l => { for (const m of l) for (const n of m.addedNodes) spelers += n.nodeName === 'VIDEO' }).observe(document.querySelector('#vel'), { childList: true, subtree: true })")
    await vraag("document.querySelector('[data-tab=veilig]').click()")
    await tot("document.querySelectorAll('.cams .camera').length === 2", "Twee camera's naast elkaar")
    await new Promise(r => setTimeout(r, 1000))
    assert.equal(await vraag('spelers'), aantal, `naast elkaar live ${live}`)
  }
  // De deurbel komt in beeld, ook als zijn camera niet in het menu staat.
  await vraag("fetch('/api/instellingen').then(r => r.json()).then(({ keuzes: k }) => { k.huis.erbij = k.huis.erbij.filter(x => x !== 'cam-webrtc'); return fetch('/api/instellingen', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(k) }) }).then(r => r.ok)")
  await tot("document.querySelectorAll('.cams .camera').length < 2", 'Uit het menu')
  assert.equal(await vraag("fetch('/api/bel', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).then(r => r.json()).then(({ link }) => fetch(new URL(link).pathname + 'cam-webrtc', { method: 'POST' })).then(r => r.status)"), 200)
  await tot("document.querySelector('#over .belt') && document.querySelector('#over .titel').textContent.startsWith('Deurbel')", 'De deurbel')
  await vraag("document.querySelector('#over [aria-label=Sluiten]').click()")
  await tot("document.querySelector('#over').hidden", 'De deurbel is weg')
  // Uitgezet op dit scherm: wel binnengekomen, niets te zien.
  await open(`${basis}/instellingen?scherm`)
  await tot("[...document.querySelectorAll('#beweging label')].some(l => l.textContent.startsWith('Deurbel in beeld'))", 'De schakelaar')
  await vraag("[...document.querySelectorAll('#beweging label')].find(l => l.textContent.startsWith('Deurbel in beeld')).querySelector('input').click()")
  assert.equal(await vraag("localStorage.getItem('deurbel')"), 'uit')
  await open(basis)
  await tot("document.body?.classList.contains('met-foto')", 'Weer de foto')
  assert.equal(await vraag("fetch('/api/bel', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).then(r => r.json()).then(({ link }) => fetch(new URL(link).pathname + 'cam-webrtc', { method: 'POST' })).then(r => r.status)"), 200)
  await new Promise(r => setTimeout(r, 1000))
  assert.equal(await vraag("document.querySelector('#over').hidden"), true, 'de deurbel staat hier uit')
  assert.deepEqual(fouten, [])
})

test('een nieuwe installatie: van taal tot QR-code, en daarna kent de server dit scherm', { skip: !chrome && !process.env.CI && 'geen Chrome gevonden', timeout: 60_000 }, async t => {
  const map = mkdtempSync(join(tmpdir(), 'begin-')), homey = maakHomey(async () => { throw new Error('niet gekoppeld') })
  const server = maakServer(leesInstellingen({ BEHEER_IPS: '', GEGEVENS: map }), async () => Response.json({}, { status: 404 }), Date.now, homey).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => { homey.stop(); server.close(); server.closeAllConnections(); rmSync(map, { recursive: true, force: true }) })
  const { stuur, fouten, vraag, tot, open } = await tabblad(t), basis = `http://127.0.0.1:${server.address().port}`
  const knop = n => vraag(`[...document.querySelectorAll('#keuzes button')].at(${n}).click()`), stap = n => tot(`document.querySelector('[aria-current] i')?.textContent === '${n}'`, `Stap ${n}`)
  const pin = () => vraag("['1', '2', '3', '4', 'ok'].forEach(c => document.querySelector(`#cijfers [value='${c}']`).click())")
  await open(basis)
  await tot("location.pathname === '/begin' && document.querySelector('#keuzes button')", 'Het stappenplan')
  await knop(-1) // op 127.0.0.1 legt het eerst uit dat een telefoon het IP-adres nodig heeft
  await stap(1)
  assert.deepEqual(await vraag("[...document.querySelectorAll('#keuzes button')].map(b => b.textContent)"), ['Nederlands', 'English', 'Deutsch', 'Français', 'Español'])
  await knop(0); await stap(2)
  await pin(); await tot("document.getElementById('stippen').textContent === '○○○○'", 'Nog een keer')
  await pin(); await stap(3)
  await tot("document.querySelector('#qr svg') || document.querySelector('#uitleg.mis')", 'De QR-code')
  await knop(-1); await stap(4); await knop(-1); await stap(5)
  await stuur('Page.enable')
  await stuur('Page.addScriptToEvaluateOnNewDocument', { source: '{ const s = setTimeout; window.setTimeout = (f, ms, ...a) => s(f, ms === 60000 ? 300 : ms, ...a) }' }) // de minuut tussen twee keer kijken
  await knop(-1)
  await tot("location.pathname === '/' && document.getElementById('menu')", 'Het scherm')
  await new Promise(r => setTimeout(r, 1000)) // de eerste keer kijken is dan geweest
  assert.deepEqual(fouten, [])
  // Na een nieuwe pincode kent de server dit scherm niet meer. Aan de muur is er geen adresbalk: het moet zelf terug naar het begin.
  assert.equal(await vraag('location.pathname'), '/')
  await stuur('Network.clearBrowserCookies')
  await tot("location.pathname === '/begin' && document.getElementById('cijfers')?.hidden === false && !document.querySelector('#stappen li')", 'De vraag om de pincode')
})

test('de demo op de site werkt: openen, een lamp bedienen en elk scherm', { skip: !chrome && !process.env.CI && 'geen Chrome gevonden', timeout: 60_000 }, async t => {
  const SOORT = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml' }, mis = []
  const server = createServer((req, res) => {
    const pad = new URL(req.url, 'http://x').pathname.replace(/\/$/, '/index.html')
    try { const b = readFileSync(new URL(`../docs${pad}`, import.meta.url)); res.writeHead(200, { 'content-type': SOORT[pad.split('.').at(-1)] ?? 'application/octet-stream' }).end(b) } catch { mis.push(pad); res.writeHead(404).end() }
  }).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => { server.close(); server.closeAllConnections() })
  const { fouten, vraag, tot, open } = await tabblad(t)
  for (const taal of ['nl', 'de']) {
    await open(`http://127.0.0.1:${server.address().port}/demo/app/?taal=${taal}`)
    await tot(`document.documentElement.lang === '${taal}' && document.body?.classList.contains('met-foto') && document.querySelector('.bericht')`, 'De foto met het bericht')
    await vraag('document.body.click()')
    await tot("document.querySelector('#dok [data-tab=lamp]')", 'Het menu')
    for (const tab of await vraag("[...document.querySelectorAll('#dok button')].map(b => b.dataset.tab)")) {
      await vraag(`document.querySelector('[data-tab=${tab}]').click()`)
      await tot(`document.querySelector('[data-tab=${tab}]').getAttribute('aria-current') === 'true' && document.querySelector('#vel').children.length`, tab)
    }
    const aan = () => vraag("Number(document.querySelector('#zin').textContent.match(/\\d+/)?.[0])")
    const was = await aan()
    await vraag("document.querySelector('[data-tab=lamp]').click()")
    await tot("document.querySelector('#vel [role=slider], #vel .kolom')", 'De lampen')
    await vraag("fetch('/api/opdracht', { method: 'POST', body: JSON.stringify({ plek: 'huis', id: 'spiegel', stand: 'onoff', waarde: true }) })")
    await tot(`Number(document.querySelector('#zin').textContent.match(/\\d+/)?.[0]) === ${was + 1}`, 'Nog een lamp aan')
  }
  assert.deepEqual(fouten, [])
  assert.deepEqual(mis.filter(p => p !== '/favicon.ico'), [])
})
