import * as T from 'three'
import { frame, randomSource, tau, MID } from './lido-batch.js'

const { cos, sin, floor } = Math

// Lengthwise fibres with short dark joints. Let the mip chain average
// adjacent stalks as the camera pulls back to a whole field.
export function strawTexture() {
  const size = 64,
    rng = randomSource(4274)
  const pixels = new Uint8Array(size * size * 4)
  for (let x = 0; x < size; x++) {
    const joint = floor(rng() * size)
    const straw = (x % 3 === 0 ? 94 : 163) + 64 * rng()
    for (let y = 0; y < size; y++) {
      const k = 4 * (x + y * size)
      const tone = straw + 27 * rng() - (Math.abs(y - joint) < 2 ? 54 : 0)
      pixels[k] = pixels[k + 1] = pixels[k + 2] = tone
      pixels[k + 3] = 255
    }
  }
  const map = new T.DataTexture(pixels, size, size)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

// Several bound sheaves lean together with their cut ends splayed and
// the ears overlapping. Leave individual wisps above the tied waist.
function stook(b, ground, size, rng) {
  const count = 4 + floor(2 * rng())
  const angle = tau * rng()
  for (let i = 0; i < count; i++) {
    const f = frame(ground, angle + (i * tau) / count + 0.33 * rng())
    const h = size * (2.06 + 0.44 * rng())
    const reach = size * (1.12 + rng() * 0.32)
    const offset = 5 * rng()
    const ring = (t, width, light) =>
      Array.from({ length: 7 }, (_, j) => {
        const a = (j * tau) / 6
        const radius = width * size * (1 + 0.11 * cos(4 * a + offset))
        const x = (1 - t) * reach + radius * cos(a)
        const y = t * h + (t > 0.7 ? 0.18 : 0.032) * sin(5 * a + offset)
        return [...f(x, y, radius * sin(a)), j / 4 + offset, t + offset, light * (0.76 + 0.24 * cos(a))]
      })
    const tone = rng() < 0.52 ? 0xe3ad57 : 0xd89644
    b.sheet(
      [
        ring(-0.36, 0.87, 0.22),
        ring(0.25, 0.58, 0.66),
        ring(0.51, 0.33, 0.79),
        ring(0.77, 0.46, 1),
        ring(0.92, 0.29, 0.85)
      ],
      tone,
      'straw'
    )
    b.sheet([ring(0.485, 0.391, 0.82), ring(0.526, 0.375, 1)], 0x966740, 'trim', MID)
    const tip = (w, t, r) => f((1 - t) * reach + size * r, h * t, w * size)
    for (const top of [true, false]) {
      const edge = (s, sign) => (top ? tip(s, 1.1 + 0.08 * sign, 0.55) : tip(s, -0.1, 0.86))
      b.face(
        [tip(-0.23, 0.51, 0.23), tip(0.23, 0.51, 0.23), edge(0.67, 1), edge(-0.73, -1)],
        0xffc680,
        'leaf',
        [0.503, 0.503, 0.747, 0.747],
        0.48,
        top ? 0.94 : 0.46,
        MID
      )
    }
  }
}

export function sheaves(b, track, start, side, shade, yard = false, soil) {
  const rng = randomSource(start * 349)
  const gap = 2 + floor(4 * rng())
  for (let i = 0; i < (yard ? 3 : 9); i++) {
    if (!yard && i === gap) continue
    for (const row of [0, 1]) {
      if (i && rng() < 0.16) continue
      const s = start + 5.28 * i + row * 2.2 + rng() * 1.45
      const lane = (yard ? 18.8 : 15.6) + row * 5.7 + rng() * 1.52
      const p = track.sample(s, side * lane)
      const size = (yard ? 1.14 : 0.84) + rng() * 0.41
      stook(b, [p.x, soil ? soil(p.x, p.z) : p.y - 1.65, p.z], size, rng)
      shade(p, 3.38 * size, 0.56)
    }
  }
}
