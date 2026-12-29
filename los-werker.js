// Draait in een eigen draad en stopt na één foto: zo blijft de server antwoorden en komt het geheugen weer vrij.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { parentPort, workerData } from 'node:worker_threads'
import * as ort from 'onnxruntime-web'
import { N } from './los.js'

const GEMIDDELD = [.485, .456, .406], SPREIDING = [.229, .224, .225] // zo is het model getraind
const { foto, ffmpeg } = workerData
const zetOm = (input, ...opties) => execFileSync(ffmpeg, ['-loglevel', 'error', ...opties, '-'], { input, maxBuffer: 16e6, timeout: 30_000, stdio: 'pipe' })

const rgb = zetOm(foto, '-i', '-', '-frames:v', '1', '-vf', `scale=${N}:${N}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24')
if (rgb.length !== N * N * 3) throw new Error('foto niet leesbaar')
const x = new Float32Array(rgb.length)
for (let i = 0; i < N * N; i++) for (let c = 0; c < 3; c++) x[c * N * N + i] = (rgb[i * 3 + c] / 255 - GEMIDDELD[c]) / SPREIDING[c]

ort.env.wasm.numThreads = 1
const model = await ort.InferenceSession.create(readFileSync(new URL('./model/u2netp.onnx', import.meta.url)))
const uit = (await model.run({ [model.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, N, N]) }))[model.outputNames[0]].data

const masker = Uint8Array.from(uit, v => Math.min(255, Math.max(0, v * 255)))
const paren = Buffer.alloc(N * N * 2, 255)
masker.forEach((v, i) => { paren[i * 2 + 1] = v })
const png = zetOm(paren, '-f', 'rawvideo', '-pix_fmt', 'ya8', '-s', `${N}x${N}`, '-i', '-', '-f', 'image2pipe', '-c:v', 'png')
parentPort.postMessage({ masker, png })
