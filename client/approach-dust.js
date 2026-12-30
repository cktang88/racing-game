import * as T from 'three'
import { HALF_WIDTH } from '../shared/track.js'

// Cover the far shoulder with an uneven fan. Repeated passes scour clean
// ruts through the thick part, then stamp the thinner tail onto the paving.
// Aim for the offset edges visible at both ends of the Snake Creek Rd apron.
const w = 384,
  h = 224
const clamp = v => Math.max(0, Math.min(1, v))
const smooth = v => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v))
let imprint

function* deposit() {
  let seed = 79211
  const random = () => ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const values = Float32Array.from({ length: 4096 }, () => random() - 0.5)
  const noise = (x, y) => {
    const a = Math.floor(x)
    const b = Math.floor(y)
    const u = smooth(x - a)
    const v = smooth(y - b)
    const k = a + b * 107
    return (
      (values[k & 4095] * (1 - u) + values[(k + 1) & 4095] * u) * (1 - v) +
      (values[(k + 107) & 4095] * (1 - u) + values[(k + 108) & 4095] * u) * v
    )
  }
  const pixels = new Uint8Array(w * h * 4)
  const lips = new Float32Array(w)
  for (let i = 0; i < w; i++) {
    const x = (2 * i + 1) / w - 1
    const shoulder = smooth((Math.abs(x) - 0.56) * 2)
    lips[i] = 0.193 + x * 0.052 + shoulder * 0.18 + 0.15 * noise(i / 42, 0) + 0.064 * noise(i / 13, 1)
  }
  for (let j = 0; j < h; j++) {
    if (j % 6 === 0) yield
    const d = j / (h - 1)
    const scour = 0.6 * smooth(7 * d) * smooth(2 - 4 * d)
    const roll = smooth(4 * d - 0.52) * smooth(2.34 - 2.42 * d)
    const solid = smooth((d - 0.024) * 19)
    const fade = 255 * smooth((0.95 - d) * 10)
    const track = -0.38 + d * (0.59 + 1.17 * d)
    const shoulder = -4.92 + d * (0.51 - 1.68 * d)
    const turnout = 4.05 - d * (2.04 - 0.44 * d)
    for (let i = 0; i < w; i++) {
      const x = ((2 * i + 1) / w - 1) * HALF_WIDTH
      const wheel = Math.min(
        Math.abs(Math.abs(x - track) - 0.91),
        Math.abs(Math.abs(x - shoulder) - 1.06),
        Math.abs(Math.abs(x - turnout) - 0.91)
      )
      const tyre = smooth(1.53 - wheel * 7.94)
      const grit = random() - 0.5
      const wash = noise(i / 17, j / 30)
      const chips = noise(i / 4, j / 5)
      const distance = lips[i] - d + wash * 0.16 + chips * 0.092 + grit * 0.071
      const bed = smooth(0.39 + 6.7 * distance)
      const dust = smooth(1.1 + 1.62 * distance) * (0.31 + wash * 0.35 + chips * 0.37 + grit * 0.28)
      // New deposits pick out the tread ribs. Thin wheel paths are only
      // strong where the car leaves the loose surface for clean pavement.
      const tread = (wheel > 0.045 && wheel < 0.08 ? 0.26 : 0.48) + grit * 0.28
      const trail = (tyre * tread + 0.08 * smooth(1 - wheel * 1.6)) * roll
      const pebbles = random() < 0.027 + 0.032 * chips ? 0.55 * smooth(1.78 - 2.1 * d) : 0
      const mix = bed + (1 - bed) * (dust + trail + pebbles) - scour * tyre * bed
      const alpha = 1 + (clamp(mix) - 1) * solid
      // Match the green WebGL lookup and scalar node conversions. Pin
      // both ends exactly to the adjoining deck even under minification.
      const k = (j * w + i) * 4
      pixels[k] = pixels[k + 1] = pixels[k + 2] = pixels[k + 3] = alpha * fade
    }
  }
  return pixels
}

// The immutable pixels survive a circuit swap. Give each stage its own
// disposable texture and share it across all materials on that circuit.
export function* approachDust() {
  if (!imprint) imprint = yield* deposit()
  const mask = new T.DataTexture(imprint, w, h)
  mask.channel = 1
  mask.minFilter = T.LinearMipmapLinearFilter
  mask.magFilter = T.LinearFilter
  mask.generateMipmaps = true
  mask.needsUpdate = true
  return mask
}
