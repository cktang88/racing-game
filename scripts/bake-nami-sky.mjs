// node scripts/bake-nami-sky.mjs /path/to/sunflowers_puresky_4k.hdr
// A single RGBA atlas contains the distant sky and a cutout waterfront.
// Bake separately projected environmental lighting from the same radiance.
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { FloatType } from 'three'
import { execFileSync } from 'node:child_process'
import { readFileSync, mkdirSync } from 'node:fs'
import { NAMI_LENS } from '../client/nami-horizon.js'
import { shoreline } from './nami-shore.mjs'

const { radius, headroom, water, buildings, sky, zenith, falloff } = NAMI_LENS
const width = 4096,
  height = sky + buildings + water
const atlas = Buffer.alloc(width * height * 4)
const tau = Math.PI * 2,
  toRad = tau / 360
const clamp = (x, high = 1) => Math.max(0, Math.min(x, high))
const byte = x => clamp(Math.round(x), 255)
const lerp = (a, b, t) => a + (b - a) * t
const fade = x => clamp(x) ** 2 * (3 - 2 * clamp(x))
function noise(x, y) {
  let t = Math.imul(x, 1705032703) ^ Math.imul(y, 590587)
  t = Math.imul(t ^ (t >>> 16), 0x7feb352d)
  t = Math.imul(t ^ (t >>> 15), 0x846ca68b)
  return ((t ^ (t >>> 16)) >>> 0) / 4294967296
}
function fbm(u, layer) {
  let gain = 0.48,
    num = 15,
    amplitude = 0
  for (let j = 0; j < 8; j++) {
    const p = u * num
    const left = Math.floor(p)
    amplitude += gain * lerp(noise(left, layer), noise((left + 1) % num, layer), fade(p - left))
    num *= 2
    gain *= 0.545
  }
  return amplitude
}

// The original cloud photograph supplies detail, not colour or sun position.
// Soften the disc to a source of reflected twilight above the eastern city.
function heavens() {
  const src = readFileSync(process.argv[2])
  const {
    data,
    width: w,
    height: h
  } = new HDRLoader().setDataType(FloatType).parse(new Uint8Array(src).buffer)
  if (w !== width || h !== width / 2) throw Error('Expected Sunflowers Pure Sky 4k HDRI')
  for (let x = 0; x < width; x++) {
    const u = (x + 0.5) / width,
      heading = (u - 0.25) * tau
    const glow = (angle, power) => ((1 + Math.cos(heading - angle * toRad)) / 2) ** power
    const east = glow(75, 8),
      west = glow(-119, 6)
    const fog = glow(133, 4)
    const peaks = glow(-77, 4) + glow(176, 7) + glow(23, 8)
    const far = 0.036 + (fbm(u, 41) * 0.124 + 0.003) * (0.67 + 0.76 * peaks)
    const middle = far * 0.38 + 0.064 * fbm(u, 18) + 0.009 * fbm(u, 321)
    const low = 0.066 * fbm(u, 2) * (peaks + 0.41) + 0.003 * fbm(u, 545)
    for (let y = 0; y < sky; y++) {
      const phi = ((y + 0.5) / sky) * zenith
      const sourceY = Math.max(0, h / 2 - 0.5 - (phi * 1.31 * w) / tau)
      const i = 4 * (Math.floor(sourceY) * w + ((x + 511) % width))
      const cloud = lerp(data[i + 1], data[i + 1 + 4 * w], sourceY % 1)
      const density = Math.log(1 + cloud * 4)
      const streak = clamp(density - 0.31 - 0.63 * Math.exp(-5 * phi), 1.7)
      const lowLight = Math.exp(-phi * 6.6)
      const skyLight = 0.21 + 0.79 * (1 - fade((phi - 0.035) * 2.11))
      const glowLine =
        Math.exp(-(((phi - 0.091) * 8.9) ** 2)) * (1.13 * east + 0.57 * west + 0.14 * fog + 0.09)
      const bank = (0.07 + streak) * skyLight
      let r = 6 + 31 * lowLight + 21 * bank + glowLine * (73 + 31 * streak)
      let g = 16 + 44 * lowLight + 30 * bank + glowLine * (18 + 16 * streak)
      let b = 41 + 94 * lowLight + 73 * bank + glowLine * (10 + 4 * streak)
      const gradient = (noise(x, y) - 0.5) * 3
      // A landscape of progressively darker ridges behind the quay.
      if (phi < far) {
        const k = (far - phi) * 13
        r = 59 + 42 * glowLine + 14 * k
        g = 65 + 12 * glowLine + 17 * k
        b = 119 + 15 * glowLine + 33 * k
      }
      if (phi < middle) {
        const k = (middle - phi) * 17
        r = 41 + 28 * glowLine + 11 * k
        g = 47 + 13 * glowLine + 17 * k
        b = 96 + 19 * glowLine + 19 * k
      }
      if (phi < low) {
        const k = (low - phi) * 26
        r = 28 + 14 * glowLine + 6 * k
        g = 34 + 11 * glowLine + 7 * k
        b = 69 + 16 * glowLine + 12 * k
      }
      const rim = fade(1 - phi * 17)
      const haze = 0.3 + fog * 0.6 + east * 0.8 + west * 0.44
      const dither = gradient + (phi < middle ? (noise(x >> 1, y >> 1) - 0.5) * 3 : 0)
      const p = 4 * ((sky - y - 1) * width + x)
      atlas[p] = byte(r + rim * 52 * haze + dither)
      atlas[p + 1] = byte(g + rim * 21 * haze + dither)
      atlas[p + 2] = byte(b + rim * 34 * haze + dither)
      atlas[p + 3] = 255
    }
  }
}

// Downsample after generating the fine window and railing details. Keep
// light energy above display white until after the diffusion and reflection.
function frontage() {
  const source = shoreline(width * 3, buildings * 2)
  const rgb = new Float32Array(width * buildings * 3)
  const coverage = new Float32Array(width * buildings)
  for (let y = 0; y < buildings * 2; y++)
    for (let x = 0; x < width * 3; x++) {
      const i = 3 * (y * width * 3 + x)
      const j = Math.floor(y / 2) * width + Math.floor(x / 3)
      if (!source[i + 2]) continue
      coverage[j] += 1 / 6
      for (let k = 0; k < 3; k++) rgb[3 * j + k] += source[i + k] ** 2 / 6
    }
  const lights = new Float32Array(rgb.length)
  for (let i = 0; i < rgb.length; i += 3) {
    if (coverage[i / 3] === 0) continue
    for (let k = i; k < i + 3; k++) {
      rgb[k] = Math.sqrt(rgb[k] / coverage[i / 3])
      lights[k] = Math.max(0, rgb[k] - 81) * coverage[i / 3]
    }
  }
  const scatter = new Float32Array(rgb.length)
  for (const [radius, amp] of [
    [2, 0.86],
    [6, 1.13],
    [18, 1.81]
  ]) {
    const tmp = new Float32Array(rgb.length)
    const d = 2 * radius + 1
    for (let y = 0; y < buildings; y++)
      for (let c = 0; c < 3; c++) {
        const start = y * width * 3 + c
        let sum = 0
        for (let x = -radius; x < width + radius; x++) {
          sum += lights[start + 3 * ((x + width) % width)]
          if (x - radius < 0) continue
          tmp[start + (x - radius) * 3] = sum / d
          sum -= lights[start + 3 * ((x + width - 2 * radius) % width)]
        }
      }
    const stride = width * 3
    for (let i = 0; i < stride; i++) {
      let sum = 0
      for (let y = 0; y < buildings + radius; y++) {
        if (y < buildings) sum += tmp[i + y * stride]
        if (y >= radius) scatter[(y - radius) * stride + i] += (amp * sum) / d
        if (y >= 2 * radius) sum -= tmp[(y - 2 * radius) * stride + i]
      }
    }
  }
  for (let j = 0; j < coverage.length; j++) {
    const y = Math.floor(j / width)
    const p = 4 * ((sky + buildings - y - 1) * width + (j % width))
    const c = coverage[j]
    const fog = fade(1 - y / 120)
    const mist = fade((0.037 + noise(Math.floor((j % width) / 43), 341) * 0.04) * fog)
    for (let k = 0; k < 3; k++) {
      const i = 3 * j + k
      const glow = scatter[i]
      const base = rgb[i] * (0.79 + 0.12 * fog)
      atlas[p + k] = byte(base + glow * 0.88 + mist * 255)
      rgb[i] = base + glow
    }
    atlas[p + 3] = byte(255 * c)
  }
  return rgb
}

// The reflected skyline breaks into patches of increasingly tall, soft
// colour. Integrate the lit windows vertically, then place horizontal
// flecks with frequencies rising into the far distance.
function waterline(rgb) {
  const stride = width * 3
  const integral = new Float32Array(rgb.length)
  for (let i = 0; i < rgb.length; i++)
    integral[i] = Math.max(0, rgb[i] - 43) + (i >= stride ? integral[i - stride] : 0)
  for (let y = 0; y < water; y++) {
    const d = (y + 0.5) / water
    const metres = (falloff * d) / (1 - d)
    const spread = 2.9 + 0.5 * metres
    const depth = clamp(metres / 712)
    const gain = 1 - fade(depth)
    for (let x = 0; x < width; x++) {
      const p = 4 * ((sky + buildings + y) * width + x)
      const u = (x + 0.5) / width
      const wave = (n, t) => {
        const col = Math.floor(u * n)
        return lerp(noise(col, t), noise((col + 1) % n, t), fade((u * n) % 1)) - 0.5
      }
      const crest = wave(476, y)
      const chop = wave(147, y)
      const drift = (wave(89, Math.floor(y / 3)) + 0.8 * chop + 0.53 * crest) * clamp(metres / 33) * 6
      const wobble = metres + spread * (crest + chop * 0.46)
      const floor = Math.floor(clamp(wobble - spread * 1.23, buildings - 2))
      const roof = Math.max(floor + 1, Math.floor(clamp(wobble + spread, buildings - 1)))
      const glint = clamp(0.8 + chop * 0.37 + crest * 0.96, 1.34) ** 2
      const lamp = fade(1 - metres / 370) * glint
      const ripple = 1 + gain * (0.7 * chop + 0.46 * crest)
      const steep = 3 + 7 * d
      const light = Math.max(0, crest + 0.23 * chop)
      const froth = 46 * light ** 1.36 * ripple * gain
      const bias = (1.13 * metres) / (100 + metres)
      for (let c = 0; c < 3; c++) {
        let coloured = 0,
          base = 0
        for (let i = -2; i <= 2; i++) {
          const offset = Math.round(x + drift + i * steep * 0.42)
          const j = 3 * ((offset + width) % width) + c
          coloured += (integral[roof * stride + j] - integral[floor * stride + j]) / (roof - floor)
          base += integral[31 * stride + j] / 32
        }
        const beam = (coloured * 0.18 * gain + base * 0.17 * lamp) * (glint + bias) * 0.65
        const floorLight = c === 0 ? 11 : c === 1 ? 20 : 44
        atlas[p + c] = byte(floorLight * ripple + beam + froth * (c === 0 ? 0.43 : c === 1 ? 0.59 : 1))
      }
      atlas[p + 3] = 255
    }
  }
}

// Three's equirectangular lighting probe covers the entire sphere. It
// should match the view from the centre of the bay without atlas seams.
function probe() {
  const w = 1024,
    h = 512
  const rgb = new Float32Array(w * h * 3)
  const row = v => clamp(Math.floor(v), height - 1)
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      for (let sy = 0; sy < 4; sy++) {
        const a = (0.5 - (j + (sy + 0.5) / 4) / h) * Math.PI
        const y = radius * Math.tan(a)
        const back = row(sky * (1 - clamp(a / zenith)))
        const front = row(
          sky + buildings - (y >= 0 ? buildings * clamp(y / headroom) : (water * y) / (falloff - y))
        )
        const tone = 1 - 0.74 * fade((Math.abs(a) - zenith) * 1.3)
        for (let sx = 0; sx < 4; sx++) {
          const p = 4 * (front * width + 4 * i + sx),
            b = 4 * (back * width + 4 * i + sx)
          const mask = y >= headroom ? 0 : atlas[p + 3] / 255
          for (let c = 0; c < 3; c++) {
            const value = Math.sqrt(atlas[p + c] ** 2 * mask + atlas[b + c] ** 2 * (1 - mask))
            const k = 3 * (j * w + i) + c
            rgb[k] += (value * tone) / 16
          }
        }
      }
    }
  return Buffer.from(rgb.map(byte))
}

function encode(buffer, w, h, format, quality, file) {
  execFileSync(
    'magick',
    ['-size', w + 'x' + h, '-depth', '8', format + ':-', '-quality', String(quality), file],
    { input: buffer }
  )
}
heavens()
waterline(frontage())
mkdirSync('public/light', { recursive: true })
encode(atlas, width, height, 'rgba', 94, 'public/nami.webp')
encode(probe(), 1024, 512, 'rgb', 90, 'public/light/nami-sky.webp')
