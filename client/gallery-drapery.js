import { Color } from 'three'
import { matrixSize, stride } from './gallery-data.js'
import { uv } from './trackside-print.js'

const { sin, cos, PI } = Math
const dye = list => list.map(c => new Color(c))
const pallium = dye([0xeadcc4, 0x922a23, 0xf3e7cc, 0xd6ab74, 0xc9b599, 0xf2e0be])
const wool = dye([0x9d3836, 0xa6743c, 0x415644, 0x283754, 0xd1bd9b, 0x76472c])
const brass = new Color(0xe7b669)
const hidden = new WeakMap()

// The closed outer garment takes the place of the central jacket panels.
// Keep shoulders and sleeves. The original torso returns in the far tier.
export function lined({ vertices }, indices) {
  if (!hidden.has(indices)) {
    const visible = []
    const covered = i => {
      const p = i * stride
      return Math.abs(vertices[p]) < 1300 && vertices[p + 1] > 7950 && vertices[p + 1] < 13950
    }
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i],
        b = indices[i + 1],
        c = indices[i + 2]
      if (!covered(a) || !covered(b) || !covered(c)) visible.push(a, b, c)
    }
    hidden.set(indices, visible)
  }
  return hidden.get(indices)
}

// Inner and outer edges of the two folds, measured in bind space.
// The Roman fold climbs across the chest, the cowl closes around the neck.
const toga = [
  [-0.178, 1.101, 0.023, -0.194, 1.015, 0.039],
  [-0.15, 1.146, 0.125, -0.104, 1.045, 0.168],
  [-0.083, 1.196, 0.165, 0.002, 1.087, 0.191],
  [-0.022, 1.275, 0.177, 0.088, 1.158, 0.173],
  [0.043, 1.388, 0.15, 0.137, 1.274, 0.143],
  [0.081, 1.504, 0.103, 0.167, 1.398, 0.112],
  [0.084, 1.553, -0.006, 0.186, 1.479, 0.004]
]
const bands = [],
  broad = []
for (let i = 1; i < toga.length; i++) {
  const a = i * 4
  broad.push(a - 4, a - 1, a + 3, a - 4, a + 3, a)
  for (let j = 1; j < 4; j++) {
    const k = 4 * i + j
    bands.push(k - 5, k - 4, k, k - 5, k, k - 1)
  }
}

const n = 10
function pattern(columns, rowCount = 6) {
  const tris = []
  for (let row = 0; row < rowCount - 1; row++)
    for (let j = 0; j < columns.length; j++) {
      const a = columns[j] * rowCount + row,
        b = columns[(j + 1) % columns.length] * rowCount + row
      tris.push(a, a + 1, b + 1, a, b + 1, b)
    }
  return tris
}
const columns = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
const near = pattern(columns),
  collar = pattern(columns, 3),
  middle = pattern([0, 2, 3, 4, 5, 6, 7, 8])
const rows = [0.014, 0.128, 0.313, 0.53, 0.68, 0.987]
const bone = [3, 3, 2, 1, 0, 0]
const occlusion = [0.59, 1, 0.889, 0.705, 0.875, 0.69]

// In Rome a broad panel rises to one shoulder like the Arringatore's
// mantle. Bellfort uses a peaked wool cape over a belted tunic. The
// attachments on both layers move with the actor's four spinal joints.
export function mantle(mesh, rig, apply, point, mirror, seat, coat, front, roman) {
  const { slot, pose, x } = seat
  const female = slot >= 5
  const drape = (roman ? pallium : wool)[Math.floor(Math.abs(x * 7 + slot)) % 6]
  const rising = ['flag', 'wave', 'shade'].includes(pose)
  const shift = sin(4.7 * x)
  const plain = slot === 4 || (!roman && rising) || Math.abs(shift) > (roman ? 0.94 : 0.81)
  const radius = female ? 0.89 : 1
  const start = mesh.count
  const cowl = []
  const heel = -0.031
  const centre = pose === 'lean' ? (female ? -0.254 : -0.16) : (female ? -0.009 : 0.018) + (rising ? 0.04 : 0)
  const bind = (index, local, colour, light, st) => {
    const offset = (2 + index) * matrixSize
    point(...apply(rig[0], offset, ...local), ...apply(rig[1], offset, ...local), colour, light, st)
  }
  const fit = (a, b, c) => {
    const t = female ? Math.max(0, Math.min(1, (b - 1.014) * 3.1)) : 0
    return [a * radius, b - 0.087 * t, c * (1 - 0.11 * t) - 0.022 * t]
  }
  for (let i = 0; i < n; i++) {
    const angle = 2 * PI * (i / n - 0.5)
    const side = sin(angle),
      depth = cos(angle),
      forward = Math.max(0, depth)
    const fold = sin(3 * angle + shift)
    const lift = rising ? 0.036 * Math.max(0, -side) : 0
    const upper = 0.017 * shift * side
    const local = [
      fit(0.064 * side, 1.548 - 0.036 * forward, 0.076 * depth - 0.014),
      fit(0.215 * side, 1.482 + lift + upper - 0.091 * forward, 0.151 * depth),
      fit(0.189 * side, 1.26 + upper - 0.048 * forward, 0.157 * depth),
      [0.177 * side * radius, 1.037 + 0.018 * shift * side, 0.161 * depth * radius],
      [0.217 * side, 0.872 + 0.034 * fold, 0.181 * depth - 0.012],
      [
        heel + (0.266 + 0.012 * fold) * side,
        (female ? 0.244 : 0.506) + 0.074 * shift + 0.032 * fold,
        centre + (0.204 + 0.015 * fold) * depth
      ]
    ]
    if (!roman && !plain) {
      const [neck, yoke, chest] = local
      // Follow the tunic slope out past the shoulder before dropping
      // the hem. The front point hangs lower than the sleeve openings.
      cowl.push(
        [neck[0] + 0.021 * side, neck[1] + 0.016, neck[2] + 0.021 * depth],
        [yoke[0] + 0.025 * side, yoke[1] + 0.026 + 0.007 * fold, yoke[2] + 0.024 * depth],
        [
          (yoke[0] + chest[0]) * 0.5 + 0.047 * side,
          (yoke[1] + chest[1]) * 0.5 - 0.041 * forward ** 2 + 0.017 * fold,
          (yoke[2] + chest[2]) * 0.5 + 0.039 * depth
        ]
      )
    }
    for (let row = 0; row < 6; row++) {
      const light = occlusion[row] + 0.086 * fold
      const st = uv(9, 0.5 + 0.49 * side, rows[row])
      if (row === 5) point(...local[row], ...local[row], coat, light, st)
      else bind(bone[row], local[row], cowl.length && row < 2 ? drape : coat, light, st)
    }
  }
  mesh.surface(near, start, mirror, mesh.near)
  mesh.surface(middle, start, mirror, mesh.middle)
  if (plain) return
  const folds = mesh.count
  if (!roman) {
    for (const [i, p] of cowl.entries())
      bind(
        3,
        p,
        drape,
        [0.61, 1, 0.78][i % 3],
        uv(9, 0.5 + 0.47 * sin((2 * PI * Math.floor(i / 3)) / n), 0.023 + 0.099 * (i % 3))
      )
    mesh.surface(collar, folds, mirror, mesh.near)
  } else {
    for (let i = 0; i < toga.length; i++) {
      const [ax, ay, az, bx, by, bz] = toga[i]
      for (let j = 0; j < 4; j++) {
        const t = j / 3
        const p = fit(
          ax + (bx - ax) * t,
          ay + (by - ay) * t + 0.024 * shift * sin(i * 0.6),
          az + (bz - az) * t + (j % 2 ? 0.003 : 0.022) + (i < 3 ? 0.022 : 0)
        )

        bind(i < 2 ? 1 : i < 4 ? 2 : 3, p, drape, [1.05, 0.607, 1, 0.71][j], uv(4, j * 0.292, i / 6))
      }
    }
    mesh.surface(bands, folds, mirror, mesh.near)
    mesh.surface(broad, folds, mirror, mesh.middle)
  }
  if (!front) return
  const pin = roman ? fit(0.114, 1.459, 0.131) : cowl[16]
  const first = mesh.count
  bind(3, [pin[0], pin[1], pin[2] + 0.013], brass, 1.41, uv(5))
  for (let k = 0; k < 6; k++) {
    const a = (2 * PI * k) / 6
    bind(
      3,
      [pin[0] + 0.023 * sin(a), pin[1] + 0.023 * cos(a), pin[2] + 0.004 - 0.012 * sin(a) - 0.012 * cos(a)],
      brass,
      0.68,
      uv(5)
    )
  }
  mesh.surface([0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 5, 4, 0, 6, 5, 0, 1, 6], first, mirror, mesh.near)
}

// Folded chaperons for the men and a pale linen coif around the ears
// for the women. All points follow the gaze as well as the head joint.
const hats = dye([0x9e2528, 0x65603a, 0x6a4144, 0x392b34, 0xe6d2ae, 0xfff5e2])
function cap(step, columns) {
  const triangles = []
  for (let i = 0; i < columns.length; i++) {
    const a = columns[i] * 4,
      b = columns[(i + 1) % columns.length] * 4
    for (let j = 0; j < 3; j += step) {
      const next = Math.min(3, j + step)
      triangles.push(a + j, b + j, b + next, a + j, b + next, a + next)
    }
    triangles.push(a + 3, b + 3, n * 4)
  }
  return triangles
}
const fullCap = cap(1, columns),
  smallCap = cap(2, [0, 1, 3, 5, 7, 9])
export function headwear(mesh, crown, { slot, x }, mirror) {
  if (slot === 0 || slot === 4 || slot === 5 || sin(x * 7.4 + slot) < 0.07) return
  const coif = slot >= 5
  const ease = slot === 7 ? 0.009 : 0
  const dyeIndex = (Math.floor(Math.abs(x * 3.26)) + slot) % 4
  const tint = hats[coif ? slot - 2 : dyeIndex]
  const offset = mesh.count
  const skew = coif ? -0.004 : 0.018 + 0.019 * sin(x * 5)
  for (let i = 0; i < n; i++) {
    const theta = (i * 2 * PI) / n
    const side = sin(theta),
      front = cos(theta)
    const fold = (coif ? 0.004 : 0.006) * sin(3 * theta + x)
    const crease = coif ? sin(4 * theta + x) : 0
    const edge = coif
      ? -0.075 + 0.223 * Math.max(0, front) ** 1.25 + 0.015 * crease * (1 - front)
      : 0.127 + 0.018 * front
    const u = 0.5 + 0.48 * side
    // Both Meridian cuts need room behind the ears. Slot six has a
    // low bun, slot seven has a wider crown. Keep the opening at the
    // brow and ease the linen around the back of the hair.
    const rear = coif ? Math.max(0, -front) : 0
    const gather = rear * (slot === 6 ? 0.036 : 0.021)
    const hood = coif ? 0.015 * (1 - front) + 0.53 * gather : 0
    crown(
      (coif ? 0.115 + ease : 0.093) * side,
      edge + skew * side,
      0.114 * front + 0.008 - hood,
      tint,
      coif ? 0.51 : 0.64,
      uv(4, u, 0.9)
    )
    crown(
      (coif ? 0.119 + ease : 0.112) * side,
      edge + 0.026 + skew * side,
      0.12 * front + 0.012 - hood,
      tint,
      coif ? 0.81 + 0.11 * crease : 1.06,
      uv(4, u, 0.82)
    )
    const radius = (coif ? 0.119 + ease : 0.134) + fold
    crown(
      radius * side,
      (coif ? 0.174 - 0.042 * (1 - front) : 0.177) + skew * side,
      (radius + 0.006) * front + 0.005 - gather,
      tint,
      coif ? 0.66 + 0.077 * crease : 0.8,
      uv(4, u, 0.64)
    )
    const upper = (coif ? 0.072 + ease : 0.123) + fold
    crown(
      upper * side - skew,
      (coif ? 0.215 : 0.222) + skew * side + fold,
      (upper + 0.015) * front - 0.011,
      tint,
      coif ? 0.84 : 1,
      uv(4, u, 0.28)
    )
  }
  crown(-skew, (coif ? 0.246 : 0.267) + skew * 0.7, -0.017, tint, 1, uv(4, 0.5, 0.02))
  mesh.surface(fullCap, offset, mirror, mesh.near)
  mesh.surface(smallCap, offset, mirror, mesh.middle)
}
