import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { N, bruikbaar, maakLosser } from '../los.js'

/** Een masker met een gevulde rechthoek, in delen van de foto. */
const vlak = (x0, x1, y0, y1) => Uint8Array.from({ length: N * N }, (_, i) => {
  const x = i % N / N, y = Math.floor(i / N) / N
  return x >= x0 && x < x1 && y >= y0 && y < y1 ? 255 : 0
})

test('losmaken: alleen als iemand voor de cijfers staat en de tijd leesbaar blijft', () => {
  assert.equal(bruikbaar(vlak(.38, .62, .2, 1), 1600, 1000), true)
  assert.equal(bruikbaar(vlak(.38, .62, .2, .6), 1600, 1000), false, 'houdt halverwege op')
  assert.equal(bruikbaar(vlak(0, .5, 0, 1), 1600, 1000), false, 'dekt een cijfer af')
  assert.equal(bruikbaar(vlak(.38, .62, .9, 1), 1600, 1000), false, 'raakt geen cijfer')
  assert.equal(bruikbaar(vlak(0, 0, 0, 0), 1600, 1000), false, 'niets gevonden')
  assert.equal(bruikbaar(vlak(.2, .8, .2, 1), 750, 1000), true, 'staande foto staat in het midden van het scherm')
})

const ffmpeg = (() => { try { execFileSync('ffmpeg', ['-version']); return true } catch { return false } })()

test('losmaken met het echte model, één keer per foto; een mislukking wordt niet onthouden', { skip: !ffmpeg && 'ffmpeg ontbreekt' }, async () => {
  const figuur = "geq=r='if(lt(hypot(X-320,Y-130),70)+lt(hypot((X-320)/130,(Y-420)/220),1),40,200)':g='if(lt(hypot(X-320,Y-130),70)+lt(hypot((X-320)/130,(Y-420)/220),1),20,215)':b='if(lt(hypot(X-320,Y-130),70)+lt(hypot((X-320)/130,(Y-420)/220),1),30,235)'"
  const foto = execFileSync('ffmpeg', ['-loglevel', 'error', '-f', 'lavfi', '-i', `color=s=640x400,format=rgb24,${figuur}`, '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'png', '-'])
  let gehaald = 0, beeld = Buffer.from('geen foto')
  const los = maakLosser({ map: join(mkdtempSync(join(tmpdir(), 'los-')), 'los'), haalFoto: async () => { gehaald++; return beeld } })
  await assert.rejects(los({ id: 'a', breedte: 640, hoogte: 400 }))
  beeld = foto
  const [een, twee] = await Promise.all([los({ id: 'a', breedte: 640, hoogte: 400 }), los({ id: 'a', breedte: 640, hoogte: 400 })])
  assert.equal(een.subarray(1, 4).toString(), 'PNG')
  assert.equal(een, twee)
  assert.deepEqual(await los({ id: 'a', breedte: 640, hoogte: 400 }), een)
  assert.equal(gehaald, 2)
})
