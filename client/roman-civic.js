import * as T from 'three'
import { blend, tailor, ivory, purple, bronze, gold } from './tailor.js'
import { stitchHand } from './roman-hand.js'

const { sin, cos, PI } = Math
const { smoothstep, lerp } = T.MathUtils

// Sample one continuous surface. The outside rows turn under the hem
// and the inside rows form irregular ridges in the same piece of wool.
function panel(cut, divisions, folds, point) {
  for (let j = 0; j <= divisions; j++) {
    for (let i = 0; i < folds.length; i++) {
      const p = point(j / divisions, ...folds[i])
      const n = cut.vertex(...p)
      const m = n - folds.length
      if (i && j) cut.faces.push(m - 1, n - 1, n, m - 1, n, m)
    }
  }
}

// The spacing tightens at the dyed edge. Each channel gives the fraction
// across the cloth, the depth in metres and the light reaching that fold.
const pleats = [
  [0, -0.009, 0.45],
  [0.018, 0.003, 0.87],
  [0.049, 0.005, 1.1],
  [0.066, 0.006, 0.94],
  [0.113, -0.005, 0.64],
  [0.156, 0.014, 1.04],
  [0.298, 0.005, 0.89],
  [0.338, -0.009, 0.51],
  [0.366, 0.012, 1.06],
  [0.529, 0.002, 0.89],
  [0.6, -0.006, 0.58],
  [0.643, 0.015, 1.09],
  [0.767, 0.001, 0.83],
  [0.838, -0.008, 0.47],
  [0.866, 0.011, 1.04],
  [0.95, 0.003, 0.87],
  [0.986, 0.009, 1.09],
  [1, -0.013, 0.56]
]
const broad = pleats.filter((_, i) => [0, 2, 3, 5, 7, 8, 10, 11, 13, 14, 17].includes(i))

const elbow = [0.265, 1.111, 0.066]
const wristAt = gather => [0.155 + 0.018 * gather, 1.128 + 0.07 * gather, 0.256]

function toga(gather, small, lift = 0) {
  const cut = tailor(0.88, 0.62)
  // Underdress. Ease the fabric out over the ribs. Around the collar the
  // hem dips below the throat and rises again over the shoulder blades.
  const tunic = [
    [0.155, 0.208, 0.148, ivory, 0.52],
    [0.173, 0.216, 0.156, ivory, 0.96],
    [0.412, 0.231, 0.18, ivory],
    [0.708, 0.216, 0.179, ivory],
    [0.9, 0.207, 0.156, ivory, 0.81],
    [1.054, 0.18, 0.13, ivory, 0.63],
    [1.219, 0.186, 0.134, ivory],
    [1.342, 0.216, 0.161, ivory],
    [1.436, 0.231, 0.12, ivory],
    [1.476, 0.194, 0.103, ivory],
    [1.497, 0.123, 0.101, ivory, 0.91],
    [1.502, 0.103, 0.089, ivory, 1.06],
    [1.49, 0.095, 0.078, ivory, 0.58]
  ].filter((_, i) => !small || ![1, 4, 6, 9, 10].includes(i))
  cut.rings(0, 0, tunic, small ? 14 : 20, (a, j) => {
    const y = tunic[j][0]
    const hem = 1 - smoothstep(y, 0.18, 0.93)
    const collar = smoothstep(y, 1.44, 1.497)
    const bias = 0.59 * gather + 2.8 * y + 0.26 * sin(6 * a - y)
    const flute = sin(9 * a + bias) + 0.48 * sin(5 * a + 0.32 * bias)
    return [
      1 + (0.037 - 0.023 * collar) * flute,
      hem * (0.025 * sin(4 * a + gather) + 0.046 * sin(a - 0.5 * gather)) -
        collar * (0.018 + 0.042 * Math.max(0, cos(a)) ** 2) +
        0.007 * sin(4 * a + bias),
      0.87 + 0.16 * flute
    ]
  })
  // The sleeve follows the upper arm as the weight moves from elbow to
  // shoulder. Its pose is independent of how much cloth the left hand holds.
  const shoulder = [-0.207, 1.412, 0]
  const direction =
    lift < 0 ? [-0.339, 1.206, 0.155] : lift > 0 ? [-0.392, 1.605, 0.029] : [-0.451, 1.445, 0.081]
  cut.limb(
    shoulder,
    direction,
    [
      [-0.26, 0.019, 0.039, 0.64],
      [-0.061, 0.078, 0.098, 0.94],
      [0.103, 0.087, 0.103, 1.05],
      [0.216, 0.08, 0.091, 0.73],
      [0.365, 0.093, 0.098, 1.06],
      [0.47, 0.086, 0.089, 0.79],
      [0.481, 0.054, 0.055, 0.5]
    ].filter((_, i) => !small || (i !== 1 && i !== 3)),
    small ? 6 : 10,
    ivory
  )
  // The left sleeve follows the elbow all the way to the turned cuff.
  cut.rings(
    0.228,
    0.024,
    [
      [1.058, 0.064, 0.069, ivory, 0.51],
      [1.085, 0.092, 0.102, ivory, 1.06],
      [1.234, 0.083, 0.108, ivory],
      [1.379, 0.093, 0.107, ivory, 0.86],
      [1.457, 0.069, 0.081, ivory],
      [1.485, 0.006, 0.013, ivory, 0.89]
    ],
    small ? 6 : 10,
    (a, j) => [
      1 + 0.075 * sin(5 * a + j * 0.41),
      (1 - j / 5) * (-0.04 * sin(a) + 0.016 * cos(a * 2 + j * 0.84)),
      0.88 + 0.14 * sin(5 * a + j * 0.41)
    ]
  )
  cut.limb(
    elbow,
    wristAt(gather),
    [
      [-0.31, 0.044, 0.052, 0.67],
      [-0.1, 0.073, 0.085, 0.83],
      [0.25, 0.082, 0.086, 1.02],
      [0.45, 0.065, 0.068, 0.69],
      [0.59, 0.073, 0.071, 1.09],
      [0.65, 0.062, 0.063, 0.84],
      [0.69, 0.041, 0.044, 0.51]
    ].filter((_, i) => !small || (i !== 1 && i !== 3)),
    small ? 6 : 10,
    ivory
  )
  // The collar folds gather low on the left in the Togato Barberini.
  panel(cut, small ? 4 : 8, broad, (t, u, depth, light) => {
    const a = -1.27 + 1.97 * t
    const sag = sin(PI * t ** 1.51)
    const y = 1.465 + 0.028 * u - (0.086 + (1 - u) * (0.108 + 0.053 * gather)) * sag
    const w = 0.209 + depth
    const d = 0.171 - 0.058 * smoothstep(y, 1.328, 1.486) + depth
    return [w * sin(a), y, d * cos(a), ivory, light]
  })
  // Tiberius from Capri has a deep sinus. L'Arringatore draws the
  // outside fold tight on a diagonal. Shift the weight between the two.
  panel(cut, small ? 7 : 12, small ? broad : pleats, (t, u, depth, light) => {
    const arc = sin(PI * t)
    const f = u + sin(PI * u) * (0.08 * gather * cos(PI * t) + 0.046 * sin(5 * u + 3 * t + gather))
    const a = lerp(-2.45, 1.18 - 0.53 * f, t)
    const tension = 0.439 - 0.297 * f + gather * (0.113 - 0.034 * f)
    const y = lerp(0.907 + 0.347 * f, 1.126 + 0.316 * f, t) - tension * arc + 0.036 * sin(PI * (2 * t - f))
    const chest = smoothstep(y, 1.126, 1.307)
    const skirt = 1 - smoothstep(y, 0.58, 1.09)
    const wrinkle = depth * (1 + 0.44 * arc) + 0.006 * sin(13 * t + 5 * f + 3 * gather)
    const tuck = 1 - smoothstep(t, 0.09, 0.32)
    const w = 0.221 + 0.032 * skirt + 0.021 * chest + wrinkle - 0.044 * tuck
    const d = 0.179 + 0.038 * skirt + 0.023 * chest - 0.038 * t ** 8 + wrinkle - 0.036 * tuck
    return [
      w * sin(a),
      y,
      d * cos(a),
      u < 0.061 ? purple : ivory,
      light * (0.92 + 0.08 * sin(8 * t + 3 * gather))
    ]
  })
  // Carry the gathered end over the left shoulder. Its edge sweeps
  // across the skirt and hangs free on the far side of the arm.
  panel(cut, small ? 7 : 11, small ? broad : pleats, (t, u, depth, light) => {
    const fall = t ** 1.73
    const a = 0.46 - (1.53 + 0.56 * gather) * fall + u * (1.03 + 2.74 * fall)
    const y =
      1.483 - (1.038 + 0.093 * gather) * t - 0.164 * sin(PI * u) * t - 0.024 * u + 0.006 * cos(5 * u + t)
    const w = 0.226 + 0.096 * smoothstep(t, 0, 0.19) - 0.068 * t + depth
    const d = 0.026 + 0.162 * (1 - (1 - t) ** 12) + 0.066 * smoothstep(t, 0.3, 0.7) + depth
    return [w * sin(a), y, d * cos(a), u < 0.061 ? purple : ivory, light * (0.96 + 0.039 * cos(11 * t))]
  })
  cut.ball(0.152, 1.427, 0.137, 0.028, 0.031, 0.013, bronze, small ? 5 : 8)
  if (!small) cut.ball(0.152, 1.428, 0.148, 0.017, 0.02, 0.009, gold, 5)
  return cut.finish()
}

export function senator(small = false) {
  return blend(toga(0, small), [toga(-1, small), toga(1, small), toga(0, small, -1), toga(0, small, 1)], true)
}

// Wrist and elbow widths follow the Meridian rig. Reducing radial samples
// leaves the landmark rings and the pivot of the wave in the same place.
const lower = [
  [-0.16, 0, 0, 0.66],
  [-0.09, 0.034, 0.034, 0.76],
  [0.06, 0.046, 0.047, 0.92],
  [0.23, 0.049, 0.046, 1.04],
  [0.47, 0.04, 0.041, 1.02],
  [0.83, 0.026, 0.03, 0.97],
  [0.98, 0.025, 0.024, 0.92],
  [1.055, 0.016, 0.015, 0.96],
  [1.1, 0, 0, 0.9]
]
const upper = [
  [-0.24, 0, 0, 0.51],
  [-0.115, 0.059, 0.055, 0.77],
  [0.16, 0.069, 0.063, 0.99],
  [0.37, 0.053, 0.056, 0.92],
  [0.59, 0.052, 0.053, 1.04],
  [0.88, 0.041, 0.046, 0.97],
  [1.02, 0.037, 0.036, 0.83],
  [1.12, 0, 0, 0.7]
]
const shortLower = [lower[0], lower[2], lower[3], lower[6], lower[8]]
const shortUpper = [upper[0], upper[2], upper[4], upper[6], upper[7]]

function wave(stretch, small) {
  const cut = tailor()
  const elbow = [-0.264, 0.048, 0.059]
  const wrist = [-0.289, 0.291, 0.127]
  cut.limb(elbow, wrist, small ? shortLower : lower, small ? 5 : 8)
  const turn = new T.Matrix4().makeRotationFromEuler(new T.Euler(0.11, -0.23, 0.082)).setPosition(...wrist)
  stitchHand(cut, 'open', small, (x, y, z) => new T.Vector3(x, y, z).applyMatrix4(turn).toArray())
  if (stretch) cut.pivot(new T.Vector3(...elbow), new T.Euler(0.14, 0.24, 0.91))
  cut.limb([0, 0, 0], elbow, small ? shortUpper : upper, small ? 5 : 9)
  return cut.finish()
}
export function salutingArm(small = false) {
  return blend(wave(false, small), [wave(true, small)])
}

// Only the end of this forearm emerges from the rolled sleeve.
const cuff = lower.slice(4)
const shortCuff = [lower[4], lower[6], lower[8]]

function gatherCloth(gather, small) {
  const cut = tailor()
  // The tunic surrounds the base of the neck. Taper the skin up into
  // the face joint so a head turn cannot open a gap above the collar.
  cut.rings(
    0,
    -0.004,
    [
      [1.396, 0.131, 0.112, 0xffffff, 0.54],
      [1.446, 0.113, 0.094, 0xffffff, 0.89],
      [1.474, 0.088, 0.073, 0xffffff, 0.97],
      [1.508, 0.059, 0.055, 0xffffff, 0.85],
      [1.563, 0.049, 0.05, 0xffffff, 0.54]
    ],
    small ? 8 : 12,
    (a, j) => [1, 0.013 * sin(a) ** 2 * (1 - j * 0.22), 0.94 + 0.06 * cos(4 * a)]
  )
  const wrist = wristAt(gather)
  cut.limb(elbow, wrist, small ? shortCuff : cuff, small ? 5 : 8)
  const turn = new T.Matrix4()
    .makeRotationFromEuler(new T.Euler(-0.019, -0.17, 1.25 - 0.22 * gather))
    .setPosition(...wrist)
  stitchHand(cut, 'relaxed', small, (x, y, z) => {
    const joint = 0.73 + 0.27 * smoothstep(y, 0, 0.024)
    return new T.Vector3(x * joint, y, z * joint).applyMatrix4(turn).toArray()
  })
  return cut.finish()
}

export function gatheredArm(small = false) {
  return blend(gatherCloth(0, small), [gatherCloth(-1, small), gatherCloth(1, small)])
}
