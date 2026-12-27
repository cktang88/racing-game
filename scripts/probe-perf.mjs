// Use Node >= 22.19.0. Provide a second file to compare two revisions.
import { deepStrictEqual } from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { threadCpuUsage } from 'node:process'
const pixels = new Uint8ClampedArray(384 * 128 * 4 * 56)
let seed = 177
for (let i = 0; i < pixels.length; i++) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  pixels[i] = i % 4 === 3 ? 255 : seed >>> 24
}
const tests = []
const paths = process.argv.slice(2)
if (!paths.length) paths.push('client/road-light.js')
for (const file of paths) {
  const { localProbe } = await import(pathToFileURL(file))
  tests.push({ file, probe: localProbe(pixels, 1628, true), samples: [] })
}
for (let i = -3; i < 23; i++) {
  for (const { probe } of tests) probe.update(i * 48.84)
  for (const { probe } of tests.slice(1)) deepStrictEqual(probe.texture.image, tests[0].probe.texture.image)
}
for (let i = 0; i < 13; i++) {
  for (let j = 0; j < tests.length; j++) {
    const { probe, samples } = tests[(i + j) % tests.length]
    const t = threadCpuUsage()
    for (let k = 0; k < 440; k++) probe.update(k * 0.9567)
    const { user, system } = threadCpuUsage(t)
    samples.push(Math.round((user + system) / 440))
  }
}
for (const { file, samples } of tests) {
  const median = [...samples].sort((a, b) => a - b)[6]
  console.log(JSON.stringify({ file, medianMicroseconds: median, samples }))
}
