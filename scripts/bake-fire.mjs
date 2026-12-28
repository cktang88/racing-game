import { execFileSync } from 'node:child_process'
import { writeFile } from 'node:fs/promises'

// Original seamless emissive layers. Slow transverse cracking on a lake,
// fast ribbons on the exposed faces of falls. Run offline with ImageMagick.
const { floor, min, max, abs, sin, PI } = Math
const clamp = x => min(1, max(0, x))
const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x))
const lerp = (a, b, t) => a + t * (b - a)
const byte = x => Math.round(255 * clamp(x))
const waves = new Float32Array(512 * 512)
let seed = 62140
for (let i = 0; i < waves.length; i++) {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
  waves[i] = seed / 2147483648 - 1
}

function noise(u, v, w, h = w) {
  const x = floor(u * w),
    y = floor(v * h)
  const a = smooth(u * w - x),
    b = smooth(v * h - y)
  const i = x & (w - 1),
    j = (x + 1) & (w - 1),
    k = (y & (h - 1)) * 512,
    l = ((y + 1) & (h - 1)) * 512
  return lerp(lerp(waves[k + i], waves[k + j], a), lerp(waves[l + i], waves[l + j], a), b)
}

function fractal(u, v, w, h = w, count = 5) {
  let amplitude = 0.56,
    sum = 0
  for (let i = 0; i < count; i++) {
    sum += amplitude * noise(u, v, w, h)
    amplitude *= 0.51
    w *= 2
    h *= 2
  }
  return sum
}

// Distance to the nearest gap between moving plates, using a periodic
// pattern of jittered centres. The two scales break the crust into chips.
function seam(u, v, n) {
  const x = u * n,
    y = v * n
  let d = 8,
    e = 8
  for (let j = floor(y) - 1; j <= floor(y) + 1; j++)
    for (let i = floor(x) - 1; i <= floor(x) + 1; i++) {
      const k = (j & (n - 1)) * 512 + (i & (n - 1))
      const a = x - i - 0.5 - 0.39 * waves[k],
        b = y - j - 0.5 - 0.42 * waves[k + 101]
      const r = a * a + b * b
      e = min(e, max(d, r))
      d = min(d, r)
    }
  return Math.sqrt(e) - Math.sqrt(d)
}

function temperature(u, v, fall) {
  const coarse = fractal(u + 0.11, v - 0.17, 8)
  const fine = fractal(v, u, 64, 64, 4)
  const x = u + 0.033 * fractal(v, u, 8) + 0.008 * fine
  const y = v + 0.036 * coarse + 0.007 * fractal(u, v, 128, 128, 3)
  const glow = fractal(x + 0.61, y + 0.27, 16, 16)
  if (fall) {
    // Stretched ropes of clinker around deeper, incandescent channels.
    const rope = fractal(x, y, 32, 8)
    const long = fractal(u + 0.011 * coarse, v, 16, 2)
    const rivulet = sin(PI * 2 * (u * 7 + 0.42 * long + 0.08 * fine))
    const splits = fractal(x, y, 128, 16, 3)
    return clamp(
      0.58 + 0.94 * long + 0.57 * rope + 0.29 * glow + 0.16 * rivulet + 0.36 * splits + 0.14 * fine
    )
  }
  const gap = seam(x, y, 8)
  const distance = seam(x + glow * 0.009, y, 32)
  const boundary = 0.085 + 0.067 * coarse + 0.04 * glow
  const edge = smooth((boundary - gap) * 24 + 0.62)
  const warmth = smooth(0.94 - 2.56 * gap + 0.25 * coarse)
  const chips = smooth(1 - distance * 22 + fine) * smooth(1.2 - gap * 3 + glow)
  return clamp(
    0.019 + edge * (0.73 + 0.41 * glow) + 0.17 * warmth + chips * 0.38 + 0.058 * glow + 0.103 * fine
  )
}

async function bake(name, width, height, fall) {
  const rgb = new Uint8Array(width * height * 3)
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const t = temperature(i / width, j / height, fall)
      const k = (i + j * width) * 3
      rgb[k] = byte(smooth(t * 1.94))
      rgb[k + 1] = byte(0.068 * t + 0.71 * t ** 2.02)
      rgb[k + 2] = byte(0.25 * t ** 4.6)
    }
  const file = execFileSync(
    process.env.MAGICK || 'magick',
    [
      '-size',
      width + 'x' + height,
      '-depth',
      '8',
      'rgb:-',
      '-quality',
      '94',
      '-define',
      'webp:method=6',
      'webp:-'
    ],
    { input: rgb }
  )
  await writeFile('public/caldera/' + name + '.webp', file)
}
await bake('fissures', 768, 768, false)
await bake('current', 512, 768, true)
