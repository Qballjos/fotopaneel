import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

// Zoals socket.io-client hem vindt: zo faalt dit ook als npm toch het oude pakket neerzet.
const bij = naam => createRequire(createRequire(import.meta.url).resolve(naam))
const parseuri = bij('socket.io-client')('parseuri')

test('adressen van Homey: zelfde delen als het vervangen pakket', () => {
  const deel = (tekst, x) => { const { protocol, host, port, query, source } = parseuri(tekst); assert.deepEqual([protocol, host, port, query], x, tekst); assert.equal(source, tekst) }
  deel('http://192.168.1.20', ['http', '192.168.1.20', '', ''])
  deel('http://192.168.1.20:4859/pad?a=1&b=2', ['http', '192.168.1.20', '4859', 'a=1&b=2'])
  deel('https://homey.voorbeeld.nl', ['https', 'homey.voorbeeld.nl', '', ''])
  deel('http://[fd00::1]:80', ['http', 'fd00::1', '', ''])
  deel('192.168.1.20', ['http', '192.168.1.20', '', ''])
  assert.equal(parseuri('http://h/realtime').path, '/realtime')
})

test('een heel lang adres loopt niet vast', () => {
  assert.equal(bij('engine.io-client')('parseuri'), parseuri)
  const t = performance.now()
  parseuri(`http://example.com/${'a'.repeat(100_000)}?key=value`)
  assert.ok(performance.now() - t < 1000)
})
