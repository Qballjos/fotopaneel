import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { stuurVideo } from '../video.js'

test('meer videochips: de eerste die werkt doet het, en de volgende keer meteen', async t => {
  const map = mkdtempSync(join(tmpdir(), 'homeyview-')), programma = join(map, 'ffmpeg'), log = join(map, 'log')
  for (const n of ['card0', 'renderD128', 'renderD129', 'renderD130']) writeFileSync(join(map, n), '')
  // Namaak-ffmpeg: alleen de tweede chip werkt.
  writeFileSync(programma, `#!/bin/sh\necho "$*" >> ${log}\ncase "$*" in *renderD129*) ;; *) echo kan niet >&2; exit 1;; esac\nprintf '\\000\\000\\000\\010moov\\000\\000\\000\\010moof\\000\\000\\000\\014mdatchip'\n`, { mode: 0o755 })
  const server = createServer((req, res) => stuurVideo('cam', 'rtsp://camera', res, { programma, hardware: 'vaapi', dri: map }).catch(() => res.destroy())).listen(0, '127.0.0.1')
  t.after(() => server.close())
  await new Promise(k => server.once('listening', k))
  const welke = () => readFileSync(log, 'utf8').match(/renderD\d+/g)
  for (const verwacht of [['renderD128', 'renderD129'], ['renderD128', 'renderD129', 'renderD129']]) {
    assert.match(await (await fetch(`http://127.0.0.1:${server.address().port}/`)).text(), /chip$/)
    assert.deepEqual(welke(), verwacht)
  }
})
