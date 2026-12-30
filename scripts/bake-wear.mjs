// node scripts/bake-wear.mjs [lido ...]
// Simulate laps of rubber deposition on the same splines the cars follow.
// All per-tyre work happens offline. One RGB texture per circuit, R = roughness,
// G = albedo, B - G = shoulder material. The road also has a tiled PBR scan.
import { chromium } from 'playwright-core'
import { readFile, writeFile } from 'node:fs/promises'
import { TRACKS, HALF_WIDTH, CUT_WIDTH } from '../shared/track.js'
import { gridSlots, JUMP, LOOSE } from '../shared/surfaces.js'
import { rearRubber } from '../client/impact-skids.js'
import { wearAtlas } from '../client/wear.js'
import { surfaceAt } from '../client/districts.js'

const { sin, PI, abs, floor, min, max, exp } = Math
const clamp = x => min(1, max(0, x))
const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x))
const width = 320,
  height = 8192
const perMetre = width / (2 * HALF_WIDTH)

// The 30 m survey is only used in the baker. Sample different sections
// around the circuit, following the physical pitch of the source scan.
// A hot seal occupies a shallow recess and wears smoother than the bed.
function repairs(track, survey, noise, density, origin, pigment, oil) {
  let seed = floor(track.length * 61)
  const draw = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const strength = track.id === 'caldera' ? 1.04 : track.id === 'nami' ? 0.63 : 0.91
  const count = Math.round(track.length / 24)
  const section = track.length / count
  const px = 512 / 30
  const row = s => Math.round((s + origin) * density)
  for (let j = 0; j < count; j++) {
    const s0 = j * section
    const side = draw() > 0.5 ? -1 : 1
    const sweep = j % 5 === 2
    const rung = draw() * 512
    const offset = 369 + (draw() - 0.5) * 212
    const skew = (draw() - 0.5) * 0.087
    const intensity = strength * (0.61 + 0.67 * draw())
    const breadth = 1.55 + 3.3 * draw()
    const fresh = (draw() - 0.5) * 12
    const reach = section * (0.12 + 0.77 * draw())
    const shift = draw() * (section - reach)
    const lay = (j % 4 ? -1 : 1) * (0.03 + 0.137 * draw())
    for (let y = row(s0); y < row(s0 + section); y++) {
      const s = (y + 0.5) / density - origin
      if (surfaceAt(track, s, 0) !== 'asphalt') continue
      const along = s - s0
      const fade = smooth(min(along, section - along) / 2)
      const wander = noise(64, s * 0.45) * 0.12 + noise(30, s * 0.17) * 0.17
      const run = (along * px + rung) & 511
      for (let u = 0; u < width; u++) {
        const x = (u + 0.5) / perMetre - HALF_WIDTH
        const across = (offset + px * (x * side + skew * along + wander)) & 511
        // Preserve lengthwise cracks over the long axis of a wear texel.
        // A transverse joint averages into the surrounding material.
        let coverage = 0
        for (let k = -3; k <= 3; k++) {
          const q = (run + k) & 511
          coverage += survey[sweep ? (across << 9) + q : (q << 9) + across]
        }
        const seal = clamp((coverage / (255 * 7) - 0.06) * 1.39) * intensity * fade
        const i = y * width + u
        const rough = noise(x * 5, s * 1.7)
        const cross = abs(x - fresh + skew * along + 0.3 * wander + rough * 0.06)
        const rim = min(breadth * 0.5 - cross, along - shift + rough * 0.15, shift + reach - along)
        const band = smooth(0.5 + rim * 11)
        const outline = smooth(1 - abs(rim) * 8.6) * fade * (0.6 + rough)
        const age = band * lay * (1 + rough * 0.42)
        const damage = (1 - 0.54 * band) * seal
        pigment[i] += age - 0.38 * damage - outline * 0.25
        oil[i] += 1.54 * age - 0.66 * damage - outline * 0.39
      }
    }
  }
}

function bake(track, survey) {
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
    // At the first Caldera ramp the three lines out of the pickup row
    // converge towards the jump. Keep later repairs and grit unchanged.
    if (!branch && track.id === 'caldera') {
      const { x, s } = track.ramps[0]
      const to = s - JUMP.run
      const snapshot = seed
      for (const [offset, settle, ink] of [
        [-2.5, -0.13, 0.43],
        [1.7, 0.12, 0.33],
        [0.7, 0.04, 0.37]
      ]) {
        const line = (_, f) => x + offset * (1 - smooth(f * 1.13)) + settle + 0.05 * sin(PI * f * 3 + offset)
        deposit(to - 40, to, line, ink)
      }
      seed = snapshot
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
    if (!branch) repairs(track, survey, noise, density, origin, pigment, oil)
    const historical = track.id === 'vale' || track.id === 'delta'
    const damp = track.id === 'nami'
    const desert = track.id === 'caldera'
    const first = branch ? start + 2 : start,
      last = branch ? end - 2 : end
    for (let y = max(0, floor(rowAt(start - 8))); y < min(height, rowAt(end + 8)); y++) {
      const s = metres(y)
      const deck = surfaceAt(track, s, route)
      const loose = deck === 'forest' || deck === 'gravel' || deck === 'beach' || deck === 'shale'
      const earth = loose || deck === 'arena' || deck === 'hardpan' || deck === 'saltpan' || deck === 'cinder'
      const stone = deck === 'basalt' || deck === 'piazza' || deck === 'quayside'
      // Curvature and low-frequency wander carry the paired wheel paths
      // across paving changes as the lane bends through an apex.
      const bend = Math.tanh(57 * track.sample(min(end, max(start, s)), 0, route).curvature)
      const wander = noise(147, s * 0.026)
      const pitch = historical ? 4.85 : 5.4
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
        const big = noise(x * 0.48, s * 0.13),
          small = noise(x * 5, s * 0.67)
        // A receding swash leaves oblique tongues of smooth sand.
        // Carry each one across both tyre paths but let small ridges
        // survive along a single edge. Bake this into the existing RGB.
        let trace = 1
        if (deck === 'beach') {
          const reach = noise(x * 0.14 + 12, (s + 0.83 * x + big) * 0.17)
          const ripple = noise(x * 0.53 + 33, (s + 0.39 * x) * 0.52)
          // Even the driest old imprint is shallower than a fresh pass.
          trace = 0.61 * smooth(0.58 + 1.85 * reach + 0.78 * ripple + 0.56 * wash + 0.22 * small)
        }
        const tread = (1 - exp(-rubber[i])) * trace
        let mottling =
          longitudinal +
          0.188 * big +
          0.09 * noise(x * 2, s * 0.3) +
          0.154 * small +
          0.145 * noise(x * 6, s * 2.5)
        let finish = (loose ? 0 : oil[i]) + 0.22 * big + 0.092 * small
        if (!damp) {
          // Longitudinal joints in the paving, with fine windblown deposits
          // spreading inward from the kerbs. Rubber breaks up both deposits.
          const shift = x + drift * 0.52 + big * 0.48
          const seams = loose ? 0 : noise(shift * 1.5, s * 0.064)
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
        // Paired patches, rubbed clean of powder, with thin displaced
        // banks alongside. Modulate each trail independently so an empty
        // straight has no uniformly repeating pair of painted stripes.
        const lane = Math.round(x / pitch)
        const pass = noise(121 + lane, s * 0.062)
        const center = lane * pitch + bend * 0.84 + wander * 0.92 + pass * 0.22
        const path = abs(x - center + big * 0.12)
        const dx = abs(path - (earth ? 0.78 : 0.87) + (loose ? 0.077 * small : 0))
        const weightAtWheel = (0.72 + 0.44 * pass + 0.28 * noise(67 + lane, s * 0.19) + 0.18 * small) * trace
        const sweep = smooth(1 - dx / (earth ? 0.45 : 0.73)) * weightAtWheel
        const rut = smooth(1 - dx / (earth ? 0.21 : 0.28)) * weightAtWheel
        const banked = smooth(1 - abs(dx - 0.29) / 0.16) * weightAtWheel
        if (stone || earth) {
          const fill = smooth(0.38 + 0.9 * big + 0.32 * small + 0.78 * wash)
          const grit = smooth(1 - t / (3.3 + 2 * wash) + big * 0.74)
          chalk += (0.37 * grit + 0.25 * fill + (earth ? 0.19 : 0.08) * banked) * (1 - tread)
          mottling += 0.28 * big + 0.17 * wash + (earth ? 0.12 : 0.04) * banked
          mottling -= (earth ? 0.26 : 0.16) * sweep + (earth ? 0.12 : 0.05) * rut
          finish += (earth ? -0.24 : -0.42) * sweep + 0.19 * big
          if (loose) {
            // Compressed sand darkens inside the wheel path. Broken
            // shoulders of dry grains catch light on either side.
            const ridge = banked * clamp(0.5 + 0.81 * small + 0.46 * big)
            const wet = deck === 'beach' ? 1 : 0.55
            mottling += 0.19 * ridge - (0.1 + 0.11 * wet) * rut
            finish += 0.27 * ridge - 0.14 * wet * rut
            chalk *= deck === 'forest' ? 0.43 : 0.65
          }
        } else if (damp) {
          // The tyre displaces water. The compacted bed shows through in
          // the track while the edges retain a thin glossy bead.
          finish += 0.31 * sweep + 0.22 * rut - 0.18 * banked + 0.42 * big + 0.44 * wash
          mottling += 0.16 * big + 0.17 * wash - 0.09 * sweep
        } else {
          mottling += 0.16 * big + 0.07 * wash - 0.15 * sweep - 0.04 * rut
          finish += 0.14 * wash - 0.32 * sweep
        }
        chalk *= 1 - 0.83 * sweep
        const ink = loose ? 0.18 : damp ? 0.33 : 0.33 + 0.08 * Math.sin(s * 0.082 + x * 0.37)
        const albedo = 0.67 + (mottling + (loose ? 0 : pigment[i]) - tread * ink + chalk * 0.13) * weight
        const roughness =
          0.72 + (finish + chalk * 0.62 + tread * (damp ? 0.18 : desert ? -0.21 : -0.28)) * weight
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
  const source = await readFile(new URL('./source/joints.webp', import.meta.url))
  const data = await page.evaluate(async image => {
    const img = new Image()
    img.src = 'data:image/webp;base64,' + image
    await img.decode()
    const c = document.createElement('canvas')
    c.width = c.height = 512
    const ctx = c.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const pixels = ctx.getImageData(0, 0, 512, 512).data
    return Uint8Array.from(pixels.filter((value, i) => !(i % 4))).toBase64()
  }, source.toString('base64'))
  const survey = Buffer.from(data, 'base64')
  for (const id of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(TRACKS)) {
    const source = Buffer.from(bake(TRACKS[id], survey)).toString('base64')
    // Allocate a little more precision to the smooth gradients in rain.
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
      { source, width, height, quality: id === 'nami' ? 0.78 : id === 'spire' ? 0.59 : id === 'delta' ? 0.68 : id === 'vale' ? 0.64 : 0.73 }
    )
    const packed = Buffer.from(data, 'base64')
    await writeFile('public/road/' + id + '-wear.webp', packed)
    console.log(id, packed.length)
  }
} finally {
  await browser.close()
}
