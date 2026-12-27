import * as T from 'three'

// A small linear relief atlas. UV islands stay inside their gutters during
// minification. Only the opaque shell uses the same relief as a bump map.
export const CASE = 0,
  WEAVE = 1,
  LENS = 2,
  VENT = 3
const side = 128
let pixels
function engrave() {
  const w = side * 2,
    rgba = new Uint8Array(w * w * 4)
  let seed = 119
  function pixel(x, y, intensity) {
    const i = (y * w + x) * 4
    const k = Math.round(Math.min(1, Math.max(0, intensity)) * 255)
    rgba[i] = rgba[i + 1] = rgba[i + 2] = k
    rgba[i + 3] = 255
  }
  for (let j = 0; j < side; j++) {
    const y = Math.max(0, Math.min(119, j - 4))
    seed = (seed * 16807) % 2147483647
    const brush = seed / 2147483647
    for (let i = 0; i < side; i++) {
      const x = Math.max(0, Math.min(119, i - 4))
      seed = (seed * 16807) % 2147483647
      const noise = seed / 2147483647
      const edge = Math.min(y, 119 - y),
        u = x % 30,
        corner = Math.min(u, 29 - u)
      let plate = 0.94 - 0.045 * noise - 0.03 * brush
      if (edge < 5 || corner === 0) plate *= 0.32
      else if (edge === 5 || corner === 1) plate = 1
      const d2 = (corner - 5) ** 2 + (edge - 12) ** 2
      if (d2 <= 8) plate = d2 >= 5 ? 0.15 : corner < 5 ? 0.43 : 0.9
      if (y >= 87 && y < 105 && u >= 5 && u <= 24) {
        plate *= u === 5 || u === 24 || y === 87 || y === 104 ? 0.26 : 0.74
        if (y > 88 && y < 103 && u >= 8 && u < 22 && (x + y) % 6 < 3) plate = 0.12
      }
      if (
        y > 30 &&
        y < 59 &&
        u > 5 &&
        u < 24 &&
        Math.abs(u - 15) + (y % 15) < 11 &&
        Math.abs(u - 15) + (y % 15) > 6
      )
        plate = 0.28
      pixel(i, j, plate)
      const row = (x + y) >> 2,
        column = (x - y) >> 2
      const fiber = (row ^ column) & 1 ? (x + y) % 4 : (x - y + 120) % 4
      let weave = 0.48 + 0.12 * fiber + 0.055 * noise
      if ((x + y) % 55 < 5) weave = 0.97
      if ((x + y) % 55 === 6) weave = 0.15
      pixel(i + side, j, weave)
      const t = edge / 60
      const cells = x % 5 === 0 || y % 6 === 0 ? 0.88 : 1
      pixel(i, j + side, (0.15 + 0.79 * Math.min(1, t * 2) + 0.28 * t) * cells * (u === 0 ? 0.81 : 1))
      const fin = y < 28 || y > 91
      let metal = 0.86 - 0.17 * brush + 0.1 * noise
      if (fin) metal *= 0.45 + (0.55 * edge) / 28
      else if (u > 2 && u < 27) metal = (y % 11 < 7 ? 0.077 : 0.63) + noise * 0.066
      pixel(i + side, j + side, metal)
    }
  }
  return rgba
}
export function detailMap() {
  pixels ??= engrave()
  const map = new T.DataTexture(pixels, side * 2, side * 2)
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = map.needsUpdate = true
  return map
}
