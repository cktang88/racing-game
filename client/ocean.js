import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three'

// A periodic patch of intersecting wave trains. R and G store the two
// signed slopes, B the height and A the bubbles that break up the foam.
// Integer wave numbers give each moving patch a seamless wrap in both
// directions. Longer waves carry most of the height, small ones roughen
// the normal. The same 64 KiB field serves both coasts and both backends.
const size = 128
const modes = [
  [3, -1, 0.28, 4], [4, 1, 0.32, 63], [5, 0, 0.43, 17], [6, -2, 0.38, 87],
  [7, 1, 0.41, 36], [8, -1, 0.31, 104], [9, 3, 0.28, 24], [11, -4, 0.17, 82],
  [13, 2, 0.16, 56], [14, -6, 0.13, 111], [17, 5, 0.09, 61], [20, -2, 0.08, 117],
  [23, 8, 0.052, 43], [26, -11, 0.044, 91], [31, 3, 0.039, 7], [35, -8, 0.027, 98]
]
function* surface() {
  const mask = size - 1
  const cycle = Float32Array.from({ length: size }, (_, i) => Math.sin(i * 2 * Math.PI / size))
  const data = new Uint8ClampedArray(4 * size * size)
  let n = 0
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let h = 0,
        dx = 0,
        dy = 0
      for (let i = 0; i < modes.length; i++) {
        const m = modes[i]
        const k = (m[0] * x + m[1] * y + m[3]) & mask
        const slope = m[2] * cycle[(k + size / 4) & mask]
        h += m[2] * cycle[k]
        dx -= m[0] * slope
        dy -= m[1] * slope
      }
      const edge = cycle[(x * 11 + y * 7) & mask] * cycle[(x * 3 - y * 19) & mask]
      data[n++] = 127.5 + 9 * dx
      data[n++] = 127.5 + 13 * dy
      data[n++] = 127.5 + 64 * h
      data[n++] = 127.5 + 88 * edge + 41 * cycle[(x * 25 - y * 11) & mask]
    }
    if ((y & 7) === 7) yield
  }
  return new Uint8Array(data.buffer)
}

let field
export function* waveChart() {
  field ??= yield* surface()
  const map = new DataTexture(field, size, size)
  map.wrapS = map.wrapT = RepeatWrapping
  map.generateMipmaps = true
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.needsUpdate = true
  return map
}
