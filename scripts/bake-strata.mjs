import { execFileSync } from 'node:child_process'
import { writeFile } from 'node:fs/promises'

// Run with Node and ImageMagick. Store opaque linear RGB gains (1.6 at
// white), so the decoder cannot premultiply a height mask into the tint.
// Irregular, laterally continuous beds. A 256 × 512 strip repeats over 29 m of
// height. Coarse bands contain tilted lenses, finer sediment lines, seams
// and dark channels of varnish. All scales filter through one mip chain.
function mineralMap(width, height) {
  const data = new Uint8Array(width * height * 3)
  const waves = new Float32Array(256 * 256)
  let seed = 19108
  for (let i = 0; i < waves.length; i++)
    waves[i] = (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1
  const mix = (a, b, t) => a + (b - a) * t
  const smooth = t => t * t * (3 - 2 * t)
  function noise(u, v, cols, rows) {
    const x = Math.floor(u),
      y = Math.floor(v)
    const a = smooth(u - x),
      b = smooth(v - y)
    const p = x & (cols - 1),
      q = (x + 1) & (cols - 1)
    const j = (y & (rows - 1)) * 256,
      k = ((y + 1) & (rows - 1)) * 256
    return mix(mix(waves[p + j], waves[q + j], a), mix(waves[p + k], waves[q + k], a), b)
  }
  const byte = v => Math.round(255 * Math.max(0, Math.min(1, v)))
  for (let i = 0; i < width; i++) {
    const u = i / width
    const fold = 0.013 * noise(u * 2, 5, 2, 8) + 0.002 * noise(u * 8, 7, 8, 8)
    for (let j = 0; j < height; j++) {
      const v = j / height
      const grain = noise(u * 128, v * 256, 128, 256)
      const streak = noise(u * 32, v * 4, 32, 4)
      const warp = 0.0024 * noise(u * 8, v * 16, 8, 16) + grain * 0.0006
      const y = v + fold + warp
      const bed = noise(u * 2, y * 16, 2, 16)
      const ribbon = noise(u * 2, y * 64, 2, 64)
      const veins = noise(u * 8, (y + fold) * 256, 8, 256)
      const k = (j * width + i) * 3
      const red = byte(0.46 + 0.46 * bed + 0.15 * ribbon + 0.12 * grain) / 255
      const cut = byte(0.59 + 0.45 * veins + 0.15 * ribbon + 0.18 * grain) / 255
      const stain =
        byte((streak + 0.45 * noise(u * 64 + warp * 5, v * 8, 64, 8) + 0.08 * grain - 0.17) * 1.35) / 255
      const seam = byte((ribbon - 0.33 + 0.09 * grain) * 2.5) / 255
      const gain = ((0.68 + 0.51 * cut) * (1 - 0.48 * seam)) / 1.6
      data[k] = byte(mix(0.57, 1.33, red) * gain * (1 - 0.44 * stain))
      data[k + 1] = byte(mix(0.47, 1.28, red) * gain * (1 - 0.42 * stain))
      data[k + 2] = byte(mix(0.45, 1.17, red) * gain * (1 - 0.39 * stain))
    }
  }
  return data
}

const width = 256,
  height = 512
const file = execFileSync(
  process.env.MAGICK || 'magick',
  ['-size', width + 'x' + height, '-depth', '8', 'rgb:-', '-quality', '95', 'webp:-'],
  { input: mineralMap(width, height) }
)
await writeFile('public/caldera/strata.webp', file)
