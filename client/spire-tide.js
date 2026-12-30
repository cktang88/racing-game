import { Box3, MathUtils, StreamDrawUsage, Vector3 } from 'three'
import { SPIRE_WIND } from './ocean.js'

const { hypot, sin, cos, min, max } = Math
const { smoothstep } = MathUtils

// Run a strip from just above the contact point, down the dark rock, over
// the rolling white water and out into the sea. The lee side lies behind
// the stack in the prevailing (0.96, 0.28) swell.
function strip(sheet, samples) {
  const rows = [[], [], [], [], []]
  const exposure = []
  for (const { x, z, dx, dz, lip, u, span, ox = x, oz = z } of samples) {
    const exposed = smoothstep(-dx * SPIRE_WIND[0] - dz * SPIRE_WIND[1], -0.82, 0.77)
    exposure.push(exposed)
    const reach = span * (0.57 + 0.55 * exposed)
    const drift = 0.061 * sin(x * 1.04 + z * 0.35) + 0.028 * cos(z * 2.12 - x * 0.71)
    const top = min(1, (0.84 + 1.47 * exposed) / max(0.03, lip[1]))
    const px = x + top * (lip[0] - x) + 0.11 * dx
    const pz = z + top * (lip[2] - z) + 0.11 * dz
    const height = top * lip[1] + 0.08
    const rx = dx * reach,
      rz = dz * reach
    rows[0].push([px, height, pz, u, 0.15, 0.47, 0.54, 0.65, 0])
    rows[1].push([x + 0.18 * dx, 0.091, z + 0.18 * dz, u, 0.45 + 0.48 * drift, 0.19, 0.2, 0.21, 0.8])
    const white = 0.46 + 0.82 * exposed
    rows[2].push([
      x + rx * 0.21, 0.27, z + rz * 0.21, u, 0.52 + drift,
      white, white * 0.94, white * 0.89, 0.42 + 0.55 * exposed
    ])
    rows[3].push([ox + rx * 0.54, 0.12, oz + rz * 0.54, u, 0.66 + drift, 0.92, 0.84, 0.78, 0.31 + 0.32 * exposed])
    rows[4].push([ox + rx, 0.048, oz + rz, u, 0.965, 0.74, 0.63, 0.58, 0])
  }
  sheet.strip(rows, exposure)
}

export function stackWash(sheet, rock, x, z, h) {
  const samples = rock[0].map(([px, , pz, u], i) => {
    const radius = hypot(px - x, pz - z)
    const span = min(1.9 + 0.66 * radius, 4.8 + min(8, h * 0.074) + 0.75 * cos(px * 0.67 + pz * 0.41))
    return { x: px, z: pz, dx: (px - x) / radius, dz: (pz - z) / radius, u, lip: rock[1][i], span }
  })
  strip(sheet, samples)
}

// Break up the square edges of the height grid with low jointed shelves.
// The landward edge is buried in the actual cliff and the seaward edge
// becomes the contact line for the surf, including across cell joins.
function shelf(rows, p, ox, oz, s, ground) {
  const { x, z, dx, dz } = p
  const cut = (ox - x) * dx + (oz - z) * dz
  const fault = sin(s * 0.58 + 0.92 * sin(s * 0.13))
  const chip = cos(s * 2.17 + 1.26 * cos(s * 0.9))
  const reach = max(0.36, cut + 2.25 + 0.87 * fault + 0.54 * chip)
  const h = 0.73 + 0.19 * reach + 0.42 * fault + 0.29 * chip
  function point(row, d, y, tone) {
    const q = [
      x + dx * d, max(0, y), z + dz * d, s / 8.6, (y + d * 0.73) / 8.6,
      tone * 0.74, tone * 0.78, tone * 0.83
    ]
    rows[row].push(q)
    return q
  }
  point(0, -3.1, ground(x - dx * 3.1, z - dz * 3.1) - 0.24, 0.21)
  point(1, -0.76 + 0.34 * chip, h * (1.06 + 0.35 * fault), 0.41 + 0.13 * chip)
  point(2, reach * 0.65, h * 0.93, 0.29 + 0.09 * fault)
  const lip = point(3, reach * 0.92, h * 0.71, 0.131)
  const edge = point(4, reach, 0.014, 0.059)
  return { x: edge[0], z: edge[2], lip }
}

export function rockyShore(sheet, track, ground, stone) {
  const cache = new Map()
  function edge(s) {
    if (cache.has(s)) return cache.get(s)
    let toe = 17
    while (toe < 85) {
      const p = track.sample(s, toe)
      if (ground(p.x, p.z) <= 0.01) break
      toe++
    }
    // Resolve the last metre of the triangulated shelf, including at
    // joins between visibility cells. Keep that exact inner contact.
    for (let width = 0.5; width > 0.02; width *= 0.5) {
      const p = track.sample(s, toe - width)
      if (ground(p.x, p.z) <= 0.01) toe -= width
    }
    const { x, z, heading } = track.sample(s, toe)
    const dx = cos(heading),
      dz = sin(heading)
    const sample = { x, z, dx, dz, u: s / 17 }
    cache.set(s, sample)
    return sample
  }
  return start => {
    const samples = []
    const ledges = [[], [], [], [], []]
    for (let i = 0; i <= 16; i++) {
      const s = start + i * 2
      const p = edge(s)
      // The outer wash averages over adjacent ledges so it can flow
      // round a point or into a bay.
      let ox = 0,
        oz = 0
      for (let j = -3; j <= 3; j++) {
        const q = edge(s + j * 2)
        const w = (4 - Math.abs(j)) / 16
        ox += q.x * w
        oz += q.z * w
      }
      const contact = shelf(ledges, p, ox, oz, s, ground)
      const span = 8.6 + 1.82 * sin(s * 0.21) + 0.66 * cos(s * 0.98)
      samples.push({ ...p, ...contact, ox: (ox + contact.x) / 2, oz: (oz + contact.z) / 2, span })
    }
    stone.strip(ledges)
    strip(sheet, samples)
  }
}

// Bound the midpoint error to two metres at rest, from the contact
// line through the outer wash. Keep both ends and never skip neighbours.
function distantColumns(rows) {
  function straight(i) {
    for (const row of rows) {
      const a = row[i - 1], b = row[i], c = row[i + 1]
      const x = a[0] + c[0] - 2 * b[0]
      const y = a[1] + c[1] - 2 * b[1]
      const z = a[2] + c[2] - 2 * b[2]
      if (x * x + y * y + z * z > 16) return false
    }
    return true
  }
  const last = rows[0].length - 1
  const columns = [0]
  for (let i = 1; i < last; i++)
    if (columns.at(-1) !== i - 1 || !straight(i)) columns.push(i)
  columns.push(last)
  if (columns.length < last + 1) return columns
}

function distantWash(indices, { start, n, columns }) {
  if (!columns) return
  const out = new indices.constructor((columns.length - 1) * 24)
  let k = 0
  for (let j = 0; j < 4; j++) {
    for (let i = 1; i < columns.length; i++) {
      const a = start + j * n + columns[i - 1], b = start + j * n + columns[i]
      out[k++] = a
      out[k++] = a + n
      out[k++] = b + n
      out[k++] = a
      out[k++] = b + n
      out[k++] = b
    }
  }
  return out
}

// The shore shares one draw with the stacks. Sample the actual passing
// swell on the CPU only for visible strips. An incoming bore reaches the
// outer row first. Water on the face drains after the crest has passed.
export function tide(sheet, sea) {
  const strips = []
  const point = new Vector3()
  let start = 0
  function add(rows, exposure) {
    const n = rows[0].length
    const bounds = new Box3()
    const wave = new Float32Array(n * 3)
    for (const row of rows) for (const p of row) bounds.expandByPoint(point.fromArray(p))
    for (let i = 0; i < n; i++) {
      const [x, , z] = rows[1][i]
      const [u, v] = sea.phase(x, z)
      wave[3 * i] = u
      wave[3 * i + 1] = v
      wave[3 * i + 2] = exposure[i]
    }
    strips.push({
      start, n, wave, bounds: bounds.expandByScalar(1.25),
      columns: distantColumns(rows), active: null,
      vertices: { start: 3 * start, count: 0 },
      colors: { start: 4 * start, count: 0 }
    })
    start += n * rows.length
    sheet.strip(rows)
  }
  function* finish(group, visibility, name, material) {
    const mesh = yield* sheet.finish(group, visibility, name, material, {
      distance: 340,
      reduce: (indices, i) => distantWash(indices, strips[i]),
      select(i, far) {
        const cell = strips[i]
        cell.active = far ? cell.columns : null
        // A camera cut can reveal skipped columns in the very same frame.
        cell.last = undefined
      }
    })
    const { position, color } = mesh.geometry.attributes
    position.setUsage(StreamDrawUsage)
    color.setUsage(StreamDrawUsage)
    const rest = position.array.slice()
    const vertices = position.array
    const rgba = color.array
    function reach(index, anchor, f, h, opacity) {
      const k = index * 3
      vertices[k] = rest[anchor] + f * (rest[k] - rest[anchor])
      vertices[k + 1] = h
      vertices[k + 2] = rest[anchor + 2] + f * (rest[k + 2] - rest[anchor + 2])
      rgba[4 * index + 3] = opacity
    }
    return (time, frustum, hidden) => {
      let block,
        end = 0
      for (const cell of strips) {
        if (cell.last === time || (frustum && !frustum.intersectsBox(cell.bounds))) continue
        // Leave the timestamp untouched so a paused camera cut can
        // reveal this stretch of coast at the current wave phase.
        if (hidden?.(cell.bounds)) continue
        const { start, n, wave, active } = cell
        cell.last = time
        // Reuse each span's descriptors. Join small gaps, but skip whole
        // hidden headlands between a visible island and a stretch of coast.
        if (!block) {
          position.clearUpdateRanges()
          color.clearUpdateRanges()
        }
        if (!block || start > end + 240) {
          block = cell
          position.updateRanges.push(block.vertices)
          color.updateRanges.push(block.colors)
        }
        end = start + n * 4
        block.vertices.count = 3 * (end - block.start)
        block.colors.count = 4 * (end - block.start)
        const count = active ? active.length : n
        for (let j = 0; j < count; j++) {
          const i = active ? active[j] : j
          const u = wave[3 * i],
            v = wave[3 * i + 1],
            open = wave[3 * i + 2]
          const approach = smoothstep(sea.height(u, v, time + 0.55), 0.44, 0.84)
          const pressure = smoothstep(sea.height(u, v, time), 0.37, 0.79)
          const drain = smoothstep(sea.height(u, v, time - 0.41), 0.34, 0.82)
          const crest = pressure * (0.12 + 0.88 * open)
          const rise = 0.11 + 0.44 * pressure + 0.45 * drain
          const top = start + i,
            base = 3 * (top + n),
            tint = 4 * (top + n)
          const edge = 3 * top
          reach(top, base, rise, 0.08 + rise * (rest[edge + 1] - 0.08), 0.17 * drain)
          // A steep rising front throws a bright sheet onto the slab.
          // The retreat leaves a darker wet patch above the falling foam.
          const strike = crest * (0.56 + 0.44 * smoothstep(pressure - drain, 0.03, 0.52))
          const wet = rise * (0.09 + 0.63 * strike + 0.15 * drain)
          vertices[base] = rest[base] + wet * (rest[edge] - rest[base])
          vertices[base + 1] = 0.09 + wet * (rest[edge + 1] - 0.09)
          vertices[base + 2] = rest[base + 2] + wet * (rest[edge + 2] - rest[base + 2])
          const tone = 0.12 + 1.34 * strike + 0.12 * drain * open
          rgba[tint] = tone
          rgba[tint + 1] = tone * 0.98
          rgba[tint + 2] = tone * 0.94
          rgba[tint + 3] = 0.38 + 0.32 * (1 - open) + 0.48 * strike + 0.1 * drain
          const roll = 0.61 + 0.45 * approach + 0.26 * drain - 0.29 * pressure
          reach(top + 2 * n, base, roll, 0.083 + 0.79 * crest, 0.095 + 0.87 * crest)
          const run = open * (0.34 * approach + 0.23 * drain)
          reach(top + 3 * n, base, 0.71 + 0.39 * approach, 0.067 + 0.38 * approach * open, 0.058 + run)
        }
      }
      // A replay seek can revisit a cached strip after another one moved.
      if (mesh.visible) material.map.offset.x = (time * 0.036) % 1
      if (block) position.needsUpdate = color.needsUpdate = true
    }
  }
  return { strip: add, finish }
}
