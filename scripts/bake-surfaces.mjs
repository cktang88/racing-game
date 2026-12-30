// Run with the 1K Poly Haven JPEGs named <asset>_Diffuse.jpg, _arm.jpg
// and _nor_gl.jpg. All relief and polish are baked in the same UV space.
// Working at the 512px mip base gives about 5–7 mm per sample on the road.
import { mkdir } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { scans, scanPath } from '../client/districts.js'

const source = process.argv[2]
if (!source) throw new Error('Pass the original texture directory')
const size = 512
const count = size * size
const { abs, min, max, sqrt, floor } = Math
const mask = size - 1
const index = (x, y) => (y & mask) * size + (x & mask)
const clamp = value => min(1, max(0, value))
const soft = x => clamp(x) ** 2 * (3 - 2 * clamp(x))
const mean = values => values.reduce((sum, x) => sum + x, 0) / count
const field = () => new Float32Array(count)
const srgb = x => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
const display = x => (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055)

// Do the resize in 16-bit to avoid a fractional stop of truncation before
// bringing each albedo channel back to its original linear-light mean.
function scan(key, component) {
  const bytes = execFileSync(
    'magick',
    [
      join(source, key + '_' + component + '.jpg'),
      '-strip',
      '-resize',
      '512x512!',
      '-depth',
      '16',
      '-endian',
      'MSB',
      'rgb:-'
    ],
    { maxBuffer: count * 6 + 1024 }
  )
  if (bytes.length !== count * 6) throw new Error('Malformed ' + key + ' ' + component)
  return [0, 1, 2].map(channel => {
    const a = field()
    for (let i = 0; i < count; i++) a[i] = bytes.readUInt16BE((i * 3 + channel) * 2) / 65535
    return a
  })
}

function save(name, suffix, rgb, quality) {
  const data = Buffer.alloc(count * 3)
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) data[i * 3 + k] = Math.round(255 * clamp(rgb[k][i]))
  }
  execFileSync(
    'magick',
    [
      '-size',
      '512x512',
      '-depth',
      '8',
      'rgb:-',
      ...(suffix === 'orm' ? ['-resize', '384x384'] : []),
      '-strip',
      '-define',
      'webp:method=5',
      '-quality',
      String(quality),
      'public' + scanPath(name, suffix)
    ],
    { input: data }
  )
}

// Circular box filter, including the outermost texels on both axes.
function blur(input, radius) {
  const temp = field(),
    out = field()
  const n = radius * 2 + 1
  for (let y = 0; y < size; y++) {
    let sum = 0
    for (let x = -radius; x <= radius; x++) sum += input[index(x, y)]
    for (let x = 0; x < size; x++) {
      temp[index(x, y)] = sum / n
      sum += input[index(x + radius + 1, y)] - input[index(x - radius, y)]
    }
  }
  for (let x = 0; x < size; x++) {
    let sum = 0
    for (let y = -radius; y <= radius; y++) sum += temp[index(x, y)]
    for (let y = 0; y < size; y++) {
      out[index(x, y)] = sum / n
      sum += temp[index(x, y + radius + 1)] - temp[index(x, y - radius)]
    }
  }
  return out
}

// Original normal strength, height at the mortar edge, broad discolouration,
// pitting, and the amplitude of burnishing. Preserve differences in material
// and in the physical dimensions of the scans.
const finish = {
  cinder: [0.95, 0.98, 0.17, 0.21, 0.032],
  saltpan: [0.87, 1.02, 0.14, 0.12, 0.018],
  slab: [1.22, 1.3, 0.43, 0.23, 0.078],
  piazza: [0.95, 1.2, 0.21, 0.12, 0.098],
  quayside: [1.22, 2.7, 0.34, 0.2, 0.08],
  pier: [1.0, 1.1, 0.29, 0.15, 0.111],
  steel: [0.94, 0.97, 0.25, 0.07, 0.072],
  hardpan: [1.06, 1.4, 0.43, 0.34, 0.066],
  foundry: [1.26, 1.49, 0.58, 0.32, 0.118],
  dock: [0.93, 0.65, 0.4, 0.19, 0.069],
  sky: [1.06, 1.3, 0.14, 0.22, 0.063],
  brick: [1.12, 2.5, 0.33, 0.25, 0.103]
}

function bake(name, key) {
  const diffuse = scan(key, 'Diffuse')
  const [ao, rough, metal] = scan(key, 'arm')
  const normal = scan(key, 'nor_gl')
  const [gain, bevel, contrast, pits, polish] = finish[name]
  const plate = name === 'steel',
    wood = name === 'pier'
  const hardpan = name === 'hardpan' || name === 'cinder' || name === 'saltpan',
    brick = name === 'brick'
  const stone = brick || name === 'piazza' || name === 'quayside'
  const foundry = name === 'foundry',
    slab = name === 'slab'
  const dock = name === 'dock',
    elevated = name === 'sky'
  const [red, green, blue] = diffuse
  const value = field(),
    height = field(),
    tint = field()
  for (let i = 0; i < count; i++) value[i] = red[i] * 0.213 + green[i] * 0.715 + blue[i] * 0.072
  const average = mean(value),
    occlusion = mean(ao),
    finishMean = mean(rough)
  const grain = blur(value, 2),
    local = blur(value, 10),
    broad = blur(value, 38)
  const pore = blur(ao, 1),
    outline = blur(ao, 7)
  let seed = 819
  for (const char of key) seed = Math.imul(seed, 31) + char.charCodeAt(0)
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296

  for (let i = 0; i < count; i++) {
    const fine = (value[i] - grain[i]) / average
    const coarse = (grain[i] - local[i]) / average
    const mid = (local[i] - broad[i]) / average
    const pit = clamp((outline[i] - pore[i]) * (stone ? 5 : 9))
    const edge = clamp((pore[i] - outline[i]) * 7)
    const grit = clamp(-fine * 3 - coarse * 1.5)
    // Suppress isolated large stains. The road's own wear atlas supplies
    // non-repeating long streaks, dust deposits and the changing tyre line.
    const wash = (broad[i] - average) / average
    tint[i] = (coarse * 0.56 + mid * 0.48) * contrast * 2 + fine * pits - wash * (elevated ? 0.82 : 0.51)
    // Isolated bright flecks in the originals would appear as an
    // obvious repeated grid when the tile covers the whole road.
    const peak = (value[i] - average) / average
    tint[i] = min(tint[i], ((1.49 + soft((peak - 0.42) * 3) * 0.16) * average) / max(0.001, value[i]) - 1)
    // On the red sandstone the joints are pale, rough lime. Distinguish
    // them from the brown paver faces even under a low, reflected light.
    const mortar = brick ? soft((rough[i] - 0.72) * 19) * soft((0.93 - pore[i]) * 10) : 0
    tint[i] += edge * 0.045 - pit * (brick ? 0.08 : stone ? 0.25 : wood ? 0.17 : 0.158) + mortar * 0.18
    height[i] = -pit * bevel * 0.48 + edge * 0.117 + fine * pits * 0.68 - mortar * 0.23
    const smooth = clamp(0.5 + coarse * 3.2 + mid * 2.7 + edge * 0.33 - pit * 0.75)
    rough[i] =
      finishMean +
      (rough[i] - finishMean) * (plate ? 1 : 1.34) +
      polish * (1 - smooth * 2 + pit * 0.59) +
      mortar * 0.19
    ao[i] -= mortar * 0.03 + pit * (stone ? 0.19 : 0.1) + grit * pits * 0.06
  }

  // A shallow socket and circular burnish around the head. These are flat
  // mounted fasteners, never protruding hazards. Vary oxidation per head.
  function fastener(x, y, r) {
    const exposed = 0.44 + random() * 0.53
    const extent = Math.ceil(r * 1.62)
    for (let v = -extent; v <= extent; v++)
      for (let u = -extent; u <= extent; u++) {
        const i = index(x + u, y + v)
        const d = Math.hypot(u, v) / r
        const head = soft((0.87 - d) * 4.2)
        const rim = soft(1 - abs(d - 0.97) * 3.65)
        const ring = soft(1 - abs(d - 1.22) * 3.2)
        const socket = soft((0.37 - d) * 5)
        height[i] += head * 0.54 - rim * 0.65 + ring * 0.2 - socket * 0.66
        tint[i] += exposed * (0.43 * head + 0.32 * ring) - rim * 0.42 - socket * 0.67
        ao[i] -= rim * 0.39 + socket * 0.42
        rough[i] -= (head * 0.27 + ring * 0.22) * exposed
        metal[i] += (1 - metal[i]) * (head + ring)
      }
  }

  if (plate || wood) {
    // Register hardware with the surveyed butt joints and staggered steel
    // panels. The final course wraps back into the first row of the tile.
    const rows = plate ? [79, 223, 346, 469, 591] : [29, 82, 138, 195, 256, 314, 371, 426, 483, 541]
    const odd = [1, 87, 173, 259, 344, 428],
      even = [33, 119, 205, 291, 374, 459]
    for (let j = 0; j < rows.length - 1; j++) {
      const from = rows[j],
        to = rows[j + 1]
      const columns = j % 2 ? even : odd
      if (plate) {
        for (const x of columns)
          for (const dx of [-11, 11]) {
            fastener(x + dx, from + 12, 3.6 + random() * 0.44)
            fastener(x + dx, to - 12, 3.6 + random() * 0.44)
          }
      } else {
        for (const x of [7, 179, 357]) fastener(x + Math.round(random() * 2), from + 11 + (j % 2) * 31, 2.55)
      }
      for (let y = from; y < to; y++)
        for (let x = 0; x < size; x++) {
          const i = index(x, y)
          let distance = min(y - from, to - y)
          if (plate) for (const at of columns) distance = min(distance, abs(x - at), size - abs(x - at))
          const gap = soft(1 - distance / (plate ? 2.45 : 2.8))
          const lip = soft(1 - abs(distance - 3.1) / 2.35)
          const brushed = 0.72 + 0.28 * random()
          tint[i] += brushed * (lip * (plate ? 0.145 : 0.048) - gap * 0.36)
          height[i] -= gap * (plate ? 0.51 : 0.29) - lip * 0.08
          ao[i] -= gap * 0.27
          rough[i] += gap * 0.17 - lip * 0.14
        }
    }
  }

  // Vary the direction and finish of the concrete. Score lines have a
  // worn margin and sporadic spalls where the saw broke through.
  if (foundry || slab || dock || elevated) {
    const horizontal = slab || dock
    const cuts = foundry ? [98, 109] : dock ? [21, 27] : elevated ? [337] : [247]
    for (const at of cuts) {
      for (let t = 0; t < size; t++) {
        const weather = outline[horizontal ? index(t, at) : index(at, t)]
        const chip = soft(0.53 + (occlusion - weather) * 15 + random() * 0.33)
        const abrasion = random() * 0.33 + 0.67
        for (let d = -8; d <= 8; d++) {
          const i = horizontal ? index(t, at + d) : index(at + d, t)
          const span = abs(d) + (random() - 0.5) * 0.55
          const join = soft(1 - span / (1.95 + chip * 0.9))
          const rim = soft(1 - abs(span - 2.65) / 2.1) * abrasion
          const stain = soft(1 - span / 8) * chip
          const score = foundry ? 0.25 : dock ? 0.31 : 0.2
          tint[i] += rim * 0.09 - join * score - stain * 0.06
          height[i] += rim * 0.11 - join * (foundry ? 0.51 : 0.34)
          rough[i] += join * 0.064 - rim * 0.056 - stain * 0.057
          ao[i] -= join * 0.21
        }
      }
    }
    // Broom drag runs across the slab. Shallow longitudinal tining and
    // smooth, wheel-polished bands are characteristic of the viaduct.
    if (slab || elevated) {
      for (let at = 0; at < size; at += 4 + floor(random() * 3)) {
        const k = (0.28 + random() * 0.72) * (slab ? 0.7 : 1)
        for (let t = 0; t < size; t++) {
          const i = slab ? index(t, at) : index(at, t)
          const cut = k * clamp(0.48 + (grain[i] - broad[i]) * 4.8 + random() * 0.35)
          tint[i] -= cut * 0.084
          height[i] -= cut * 0.17
          rough[i] += cut * 0.035
        }
      }
    }
    // Shallow arcs from a power trowel break up highlight bands on the
    // factory slab. Adjacent passes overlap with differing pressures.
    if (foundry) {
      for (let j = 0; j < 14; j++) {
        const x = floor(random() * size),
          y = floor(random() * size)
        const radius = 55 + random() * 64
        const start = random() * Math.PI * 2
        const sweep = 0.94 + random() * 1.54
        for (let b = 0; b < 5; b++) {
          const r = radius - b * 2.4
          const pressure = (0.48 + random() * 0.52) * (b === 0 ? 1 : 0.45)
          for (let t = 0; t < sweep; t += 0.6 / r) {
            const i = index(x + Math.round(Math.cos(start + t) * r), y + Math.round(Math.sin(start + t) * r))
            const load = pressure * soft(min(t, sweep - t) * 4) * (0.4 + random() * 0.6)
            tint[i] += load * 0.082
            rough[i] -= load * 0.093
            height[i] += load * 0.071
          }
        }
      }
    }
  }

  // Loose chips in packed grit and spalls in concrete have a small pale
  // fractured edge facing the sky. Keep the silhouette imperfect.
  const chips = hardpan ? 505 : plate || wood ? 0 : stone ? 90 : 198
  for (let j = 0; j < chips; j++) {
    const x = floor(random() * size),
      y = floor(random() * size)
    const extent = 1.15 + random() ** 2 * (hardpan ? 2.53 : 1.9)
    const spread = 1 + random() * 0.63
    const raised = hardpan && random() > 0.32
    const strength = 0.34 + random() * 0.58
    for (let v = -4; v <= 4; v++)
      for (let u = -4; u <= 4; u++) {
        const i = index(x + u, y + v)
        const d = Math.hypot(u, v * spread) / extent + 0.23 * (random() - 0.5)
        const centre = soft(1 - d * 0.92) * strength
        const edge = soft(1 - abs(d - 0.89) * 2.15) * strength
        tint[i] += centre * (raised ? 0.47 : -0.36) + edge * (raised ? -0.16 : 0.12)
        height[i] += centre * (raised ? 0.57 : -0.58) + edge * 0.058
        rough[i] += edge * 0.09 - centre * (raised ? 0.124 : 0.054)
        ao[i] -= raised ? edge * 0.08 : centre * 0.22
      }
  }

  // Short broken strokes in the direction of travel. Timber checks follow
  // the grain across the pier. Metal scrapes reveal a brighter, smoother core.
  const strokes = plate ? 135 : wood ? 125 : hardpan ? 99 : stone ? 0 : 74
  for (let j = 0; j < strokes; j++) {
    const x = floor(random() * size),
      y = floor(random() * size)
    const slope = (random() - 0.5) * (plate ? 0.65 : wood ? 0.06 : 0.28)
    const length = 14 + floor(random() ** 2 * (hardpan ? 95 : 152))
    const width = (plate || wood ? 0.8 : 1.2) + random() * (hardpan ? 3.7 : 1.2)
    const shine = plate && random() > 0.18
    for (let a = 0; a < length; a++) {
      const centre = slope * a + (hardpan ? Math.sin(a * 0.057) * 1.2 : 0)
      const strength = soft(min(a, length - a) / 12) * (0.29 + random() * 0.71)
      for (let b = floor(centre - width); b <= centre + width; b++) {
        const i = wood ? index(x + a, y + b) : index(x + b, y + a)
        const k = strength * soft(1 - abs(b - centre) / width)
        tint[i] += k * (shine ? 0.41 : wood ? -0.27 : -0.19)
        height[i] -= k * (hardpan ? 0.54 : 0.16)
        rough[i] += k * (shine ? -0.23 : wood ? 0.14 : -0.089)
        if (shine) metal[i] += (1 - metal[i]) * k
      }
    }
  }

  // Centre the open-sky response before conversion. Strong low-frequency
  // slope biases in the source scans otherwise lean the entire road.
  // Comparing the source AO gradients with nor_gl revealed both axes
  // inverted on the slab and the Y axis inverted on the sandstone.
  const [nx, ny, nz] = normal
  for (let i = 0; i < count; i++) {
    const z = max(0.3, 2 * nz[i] - 1)
    nx[i] = ((2 * nx[i] - 1) / z) * gain * (slab ? -1 : 1)
    ny[i] = ((2 * ny[i] - 1) / z) * gain * (slab || brick ? -1 : 1)
  }
  const mx = mean(nx),
    my = mean(ny)
  const finishShift = finishMean - mean(rough),
    occlusionShift = occlusion - mean(ao)
  for (let i = 0; i < count; i++) {
    const x = i & mask,
      y = floor(i / size)
    const dx = nx[i] - mx + (height[index(x - 1, y)] - height[index(x + 1, y)]) * 0.5
    const dy = ny[i] - my + (height[index(x, y + 1)] - height[index(x, y - 1)]) * 0.5
    // Limit isolated slopes on eroded edges to avoid flashing wet
    // highlights after normal compression.
    const norm = 1 / sqrt(1 + (dx * dx + dy * dy) * 0.52)
    const inv = 1 / sqrt(1 + (dx * dx + dy * dy) * norm * norm)
    nx[i] = 0.5 + dx * norm * inv * 0.5
    ny[i] = 0.5 + dy * norm * inv * 0.5
    nz[i] = 0.5 + inv * 0.5
    rough[i] = max(plate ? 0.45 : 0.48, rough[i] + finishShift)
    ao[i] += occlusionShift
  }
  // Match each scan's original linear-light mean after enhancing contrast.
  for (const channel of diffuse) {
    let total = 0,
      modified = 0
    for (let i = 0; i < count; i++) {
      total += srgb(channel[i])
      channel[i] = srgb(clamp(channel[i] * max(0.16, 1 + tint[i])))
      modified += channel[i]
    }
    for (let i = 0; i < count; i++) channel[i] = display((channel[i] * total) / modified)
  }
  // High-frequency gravel and clay can dominate a stage's texture budget.
  const loose = name === 'cinder' || name === 'saltpan'
  save(name, 'diff', diffuse, loose ? 77 : 86)
  save(name, 'orm', [ao, rough, metal], loose ? 73 : 87)
  save(name, 'normal', normal, loose ? 77 : 91)
}

await mkdir('public/road/sections', { recursive: true })
// Optional tile names allow a new survey to be baked independently.
// Some terrains have a separate baker and do not use a finish preset.
for (const [name, key] of Object.entries(scans)) {
  if (!finish[name] || (process.argv.length > 3 && !process.argv.slice(3).includes(name))) continue
  bake(name, key)
  console.log(name, key)
}
