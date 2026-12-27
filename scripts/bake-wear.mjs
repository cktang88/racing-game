// node scripts/bake-wear.mjs [lido ...]
// Simulate laps of rubber deposition on the same splines the cars follow.
// All per-tyre work happens offline. One RGB texture per circuit, R = roughness,
// G = albedo, B - G = shoulder material. The road also has a tiled PBR scan.
import { chromium } from 'playwright-core'
import { writeFile } from 'node:fs/promises'
import { TRACKS, HALF_WIDTH, CUT_WIDTH } from '../shared/track.js'
import { gridSlots, LOOSE } from '../shared/surfaces.js'
import { rearRubber } from '../client/impact-skids.js'
import { wearAtlas } from '../client/wear.js'

const { sin, PI, abs, floor, min, max, exp } = Math
const clamp = x => min(1, max(0, x))
const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x))
const width = 320,
  height = 8192
const perMetre = width / (2 * HALF_WIDTH)

function bake(track) {
  let seed = floor(track.length * 977)
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const atlas = wearAtlas(track)
  const density = height / atlas.length
  const image = new Uint8ClampedArray(width * height * 4)
  const rubber = new Float32Array(width * height)
  const pigment = new Float32Array(width * height)
  const oil = new Float32Array(width * height)
  const variation = Float32Array.from({ length: 65536 }, () => rand() - 0.5)
  const noise = (a, b) => {
    const x = floor(a),
      y = floor(b),
      u = smooth(a - x),
      v = smooth(b - y)
    const i = (x * 769 + y * 1637) & 65535
    return (
      (variation[i] * (1 - u) + variation[(i + 769) & 65535] * u) * (1 - v) +
      (variation[(i + 1637) & 65535] * (1 - u) + variation[(i + 2406) & 65535] * u) * v
    )
  }
  for (const { route, start, end, origin } of atlas.strips) {
    const branch = route > 0
    const half = branch ? CUT_WIDTH : HALF_WIDTH
    const rowAt = s => (origin + s) * density
    const metres = y => (y + 0.5) / density - origin
    // Put the contact patch at the correct width and allow a small,
    // gradually fading build-up to each side from preceding cars.
    function tyre(y, x, w, ink) {
      const c = (x + HALF_WIDTH) * perMetre
      const r = w * perMetre * 0.5
      for (let i = max(0, floor(c - 1.4 * r)); i <= min(width - 1, c + 1.4 * r); i++) {
        const fr = abs((i + 0.5 - c) / r)
        const profile = (1 - smooth((fr - 0.76) / 0.62)) * (fr > 0.4 && fr < 0.71 ? 0.67 : 1)
        rubber[y * width + i] += ink * profile * (0.75 + 0.48 * rand())
      }
    }
    function deposit(from, to, position, force, chassis = 'street') {
      const tread = rearRubber(chassis)
      const w = tread.width * (0.88 + 0.36 * rand())
      const phase = rand() * 19
      const amplitude = 0.37 * rand()
      for (let y = floor(rowAt(from)); y < rowAt(to); y++) {
        const s = metres(y),
          f = (s - from) / (to - from)
        const centre = position(s, f)
        const ink = force * smooth(f * 7) * smooth((1 - f) * 4.5)
        for (const x of tread.x) {
          const weight = 1 + amplitude * sin(s * 0.6 + phase) + 0.12 * noise(x * 7, s * 1.7)
          tyre(y, centre + x, w, ink * weight)
        }
      }
    }
    if (!branch)
      for (const [x, back] of gridSlots(track)) {
        for (let i = 0; i < 4; i++) {
          const angle = (rand() - 0.5) * 0.035,
            offset = (rand() - 0.5) * 0.44
          const d = back + 1.5 - rand()
          const span = 4 + rand() * 12
          const run = s => x + offset + angle * (s + d) + 0.13 * sin(s * 0.24)
          // Split launch marks at the start line so the last turn has the
          // same asphalt as the opening straight.
          for (const shift of [0, end]) {
            const a = shift - d,
              b = a + span
            for (let y = max(floor(rowAt(start)), floor(rowAt(a))); y < min(rowAt(end), rowAt(b)); y++) {
              const s = metres(y) - shift,
                weight = 0.66 * smooth((s + d) * 3) * smooth((span - s - d) * 0.22)
              for (const dx of rearRubber('street').x) tyre(y, run(s) + dx, 0.282, weight)
            }
          }
        }
      }
    const bends = []
    for (let s = start + 6; s < end - 6; s++) {
      const k = Math.abs(track.sample(s, 0, route).curvature)
      if (k < 0.007) continue
      if (
        k >= abs(track.sample(s - 1, 0, route).curvature) &&
        k > abs(track.sample(s + 1, 0, route).curvature)
      )
        bends.push(s)
    }
    for (const apex of bends) {
      const k = track.sample(apex, 0, route).curvature
      const side = Math.sign(k)
      const severity = clamp((abs(k) - 0.005) / 0.017)
      // Each path opens wide on the brakes and cuts inside a little
      // after the geometric apex. Vary the angle, load and release.
      const count = branch ? 9 : Math.round(9 + severity * 21)
      for (let lap = 0; lap < count; lap++) {
        const peak = apex - 6 + rand() * 17
        const inside = branch ? 0.4 + rand() * 1.1 : 2.4 + rand() * 3.7
        const outside = branch ? -0.4 - rand() : -1 - rand() * 4.9
        const run = (branch ? 24 : 38) + rand() * 26
        const roll = (branch ? 17 : 28) + rand() * 42
        const from = max(start + 1, peak - run * (lap % 3 === 2 ? 0.53 : 1))
        const to = min(end - 1, peak + roll * (lap % 4 === 1 ? 0.11 : 0.92))
        if (to <= from) continue
        const fresh = lap < 2,
          load = (0.123 + rand() * 0.15 + Number(fresh) * 0.95) * (0.43 + severity * 0.7)
        const wander = rand() - 0.5
        const path = (s, f) => {
          const u = (s - peak) / (s < peak ? run : roll)
          const shoulder = branch ? half : track.edge(s, side)
          const clip = min(inside, shoulder - 1.42)
          return side * (outside + (clip - outside) * exp(-3.4 * u * u) + wander * sin(PI * f * 2))
        }
        deposit(from, to, path, load, lap % 7 === 6 ? 'lift' : 'street')
      }
    }
    // Darker sealed cuts and small patches interrupt the old tarmac.
    for (let i = 0; i < (end - start) / 7; i++) {
      const x = (rand() - 0.5) * (2 * half - 2),
        w = 0.38 + rand() * 2.5
      const s = start + rand() * (end - start),
        span = rand() ** 2 * 10 + 0.42
      const shade = (rand() - 0.78) * 0.27
      const drift = (rand() - 0.5) * 0.05
      for (let y = floor(rowAt(s)); y < min(rowAt(end), rowAt(s + span)); y++) {
        const d = metres(y) - s
        const a = (x + HALF_WIDTH - w / 2 + drift * d + noise(x, d) * 0.11) * perMetre
        const b = a + (w + noise(d * 0.4, s) * 0.12) * perMetre
        for (let u = max(0, floor(a)); u < min(width, b); u++) {
          const j = y * width + u
          const rim = min((u - a) / perMetre, (b - u) / perMetre, d, span - d)
          pigment[j] += shade - (rim < 0.033 ? 0.14 : 0)
          oil[j] += shade * 0.7 - (rim < 0.033 ? 0.25 : 0)
        }
      }
    }
    const damp = track.id === 'nami'
    const desert = track.id === 'caldera'
    const first = branch ? start + 2 : start,
      last = branch ? end - 2 : end
    for (let y = max(0, floor(rowAt(start - 8))); y < min(height, rowAt(end + 8)); y++) {
      const s = metres(y)
      const weight = branch ? smooth(min(s - first, last - s) * 0.13) : 1
      // The loose surface mesh lives on the main road. Give the loose
      // bank a broken dark contact edge, even at grazing sun angles.
      const bank = !damp && !branch && track.dirt.find(p => abs(track.gap(s - p.s)) < LOOSE.span + 6)
      const left = branch ? half : track.edge(s, -1),
        right = branch ? half : track.edge(s, 1)
      const shoulder = 1.37 + 0.66 * sin(s * 0.075) + 0.53 * noise(4, s * 0.37)
      const drift = noise(41, s * 0.028)
      const wash = noise(86, s * 0.045)
      const longitudinal = 0.095 * noise(3, s * 0.07) + 0.08 * noise(50, s * 0.018)
      for (let u = 0; u < width; u++) {
        const x = (u + 0.5) / perMetre - HALF_WIDTH
        const i = y * width + u
        const off = ((height - 1 - y) * width + u) * 4
        const t = min(left + x, right - x)
        let chalk = smooth(1 - t / shoulder + noise(x * 2.5, s * 0.46) * 0.41) * 0.34
        const tread = 1 - exp(-rubber[i])
        const big = noise(x * 0.48, s * 0.13),
          small = noise(x * 5, s * 0.67)
        let mottling =
          longitudinal +
          0.188 * big +
          0.09 * noise(x * 2, s * 0.3) +
          0.154 * small +
          0.145 * noise(x * 6, s * 2.5)
        let finish = oil[i] + 0.22 * big + 0.092 * small
        if (!damp) {
          // Longitudinal joints in the paving, with fine windblown deposits
          // spreading inward from the kerbs. Rubber breaks up both deposits.
          const shift = x + drift * 0.52 + big * 0.48
          const seams = noise(shift * 1.5, s * 0.064)
          const grit = noise(x * 4.7, s * 2.1)
          const reach = desert ? 3.2 + wash * 4 : 1.85 + wash * 2
          const dust = smooth(1 - t / reach + big * 0.7 + grit * 0.24)
          chalk += (desert ? 0.42 : 0.27) * dust * (1 - tread)
          mottling += 0.18 * seams + 0.12 * big + 0.12 * grit + 0.13 * wash + chalk * 0.31
          // Exposed aggregate has a broad lobe. Polished paving and sealed
          // repairs catch low sunlight. Loose grit scatters it.
          finish += 0.38 * seams + 0.34 * big + 0.12 * grit
          if (bank) {
            const side = max(0, abs(x - bank.x) - LOOSE.half)
            const longitudinalGap = max(0, abs(track.gap(s - bank.s)) - LOOSE.span)
            const edge = smooth(
              1 - Math.hypot(side * 0.34, longitudinalGap * 0.21) + big * 0.52 + grit * 0.17
            )
            mottling -= edge * 0.34
            finish += edge * 0.21
            chalk *= 1 - edge
          }
        }
        const albedo = 0.67 + (mottling + pigment[i] - tread * (damp ? 0.33 : 0.575) + chalk * 0.13) * weight
        const roughness = 0.72 + (finish + chalk * 0.62 + tread * (damp ? 0.22 : -0.053)) * weight
        image[off] = 255 * roughness
        image[off + 1] = 255 * albedo
        image[off + 2] = 255 * (albedo + weight * chalk * (0.6 + rand() * 0.8))
        image[off + 3] = 255
      }
    }
  }
  // Match the first and last samples of the main carriageway. Also extend
  // both sides into the atlas padding for minified views over the gantry.
  const first = Math.round(8 * density)
  const end = Math.round((8 + track.length) * density)
  const stride = width * 4
  const row = y => (height - 1 - y) * stride
  for (let q = 0; q < first; q++) {
    const a = row(first + q),
      b = row(end - 1 - q)
    const weight = 0.5 * (1 - smooth(q / 5))
    for (let j = 0; j < stride; j++) {
      const d = (image[a + j] - image[b + j]) * weight
      image[a + j] -= d
      image[b + j] += d
    }
    image.copyWithin(row(first - 1 - q), b, b + stride)
    image.copyWithin(row(end + q), a, a + stride)
  }
  return image
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
try {
  const page = await browser.newPage()
  for (const id of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(TRACKS)) {
    const source = Buffer.from(bake(TRACKS[id])).toString('base64')
    // The extra dry-road contrast survives a coarser encode. Keep the
    // original data precision in the wet film and reflections.
    const data = await page.evaluate(
      ({ source, width, height, quality }) => {
        const bytes = Uint8Array.fromBase64(source)
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        canvas
          .getContext('2d')
          .putImageData(new ImageData(new Uint8ClampedArray(bytes.buffer), width, height), 0, 0)
        return canvas.toDataURL('image/webp', quality).split(',')[1]
      },
      { source, width, height, quality: id === 'nami' ? 0.82 : 0.77 }
    )
    const packed = Buffer.from(data, 'base64')
    await writeFile('public/road/' + id + '-wear.webp', packed)
    console.log(id, packed.length)
  }
} finally {
  await browser.close()
}
