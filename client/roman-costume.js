import * as T from 'three'
import { tailor, iron, shadow, bronze, gold, red, leather, ivory, purple, complexions } from './tailor.js'

const { sin, cos, PI, abs } = Math

function guard(braced, regular, small) {
  const { rings, ball, bar, vertex, faces, finish } = tailor(1.27, 0.51)
  const folds = (a, j, i) => [
    1 + 0.039 * (i % 2),
    0.018 * sin(5 * a + (regular ? 1.57 : 0)),
    i % 2 ? 0.73 : 1
  ]
  rings(
    0,
    0,
    [
      [regular ? 0.667 : 0.596, 0.24, 0.195, red],
      [0.87, 0.223, 0.164, red],
      [1, 0.173, 0.131, red],
      [1.18, 0.159, 0.111, red]
    ],
    small ? 12 : 32,
    folds
  )
  // Articulated iron girdle with dark underlaps and brass fasteners.
  for (let i = 0; i < 6; i++) {
    const y = 1.059 + i * 0.068,
      w = 0.194 - 0.014 * sin(i * 0.83) + i * 0.005
    // At a distance carry the plate overlap in the vertex shading.
    // Keep the same number of lames and the slight taper at the waist.
    const plate = [
      [small ? y : y + 0.007, w + 0.002, 0.157, iron, 1.17],
      [y + 0.069, w - 0.006, 0.146, iron, 0.55]
    ]
    if (!small) plate.unshift([y, w, 0.156, shadow, 0.5])
    rings(0, 0, plate, small ? 8 : 12)
    if (!small)
      for (const side of [-1, 1]) ball(side * 0.044, y + 0.037, 0.153, 0.009, 0.009, 0.009, bronze, 4)
  }
  rings(
    0,
    0,
    [
      [0.968, 0.207, 0.174, leather],
      [1.02, 0.215, 0.163, bronze],
      [1.075, 0.198, 0.153, leather]
    ],
    small ? 7 : 10
  )
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.037,
      y = 0.69 + abs(i) * 0.029
    bar([x, 1.01, 0.172], [x * 1.16, y, 0.214], 0.019, 0.017, leather, 4)
    if (!small)
      for (let j = 0; j < 4; j++) ball(x * 1.1, y + 0.077 * j, 0.225 - 0.01 * j, 0.013, 0.013, 0.009, gold, 4)
  }
  rings(
    0,
    0,
    [
      [1.408, 0.238, 0.166, shadow],
      [1.415, 0.235, 0.167, iron, 1.2],
      [1.483, 0.207, 0.165, iron],
      [1.523, 0.137, 0.121, iron, 0.72],
      [1.538, 0.072, 0.076, shadow]
    ],
    small ? 8 : 12
  )
  // The focale bunches where the neck meets the upper plates. The
  // front dips beneath the chin, even with the head tipped down.
  rings(
    0,
    0,
    [
      [1.509, 0.108, 0.123, red, 0.31],
      [1.537, 0.116, 0.133, red, 0.91],
      [1.548, 0.106, 0.116, red, 0.52],
      [1.563, 0.113, 0.119, 0xb13121, 1.05],
      [1.578, 0.082, 0.096, red, 0.71],
      [1.564, 0.055, 0.047, red, 0.41]
    ].filter((_, j) => !small || (j !== 2 && j !== 3)),
    small ? 7 : 14,
    (a, j) => [
      1 + 0.066 * sin(3 * a + 0.87 * j),
      -0.019 * cos(a) + 0.011 * sin(3 * a + 0.41 * j),
      0.91 + 0.12 * cos(4 * a + j)
    ]
  )
  // Leather baldric laid over the curved breastplate.
  for (let j = 0; j <= 10; j += small ? 2 : 1) {
    const t = j / 10
    const x = 0.155 - 0.286 * t + (regular ? 0.008 * sin(t * PI) : 0)
    const y = 1.566 - 0.538 * t
    const z = [0.048, 0.15, 0.167, 0.18, 0.185, 0.185, 0.182, 0.175, 0.164, 0.154, 0.146][j]
    for (let i = 0; i <= 3; i++) {
      const dx = [-0.024, -0.019, 0.018, 0.023][i]
      const p = vertex(
        x + dx,
        y,
        z - (i === 0 || i === 3 ? 0.007 : 0) - x * dx * 3.9,
        leather,
        [0.34, 1.5, 1.15, 0.45][i]
      )
      if (i && j) faces.push(p - 5, p - 4, p, p - 5, p, p - 1)
    }
  }
  if (!small) ball(0.092, 1.449, 0.17, 0.015, 0.014, 0.008, bronze, 5)
  for (const side of [-1, 1]) {
    const x = side * 0.235
    rings(
      x,
      0.014,
      [
        [1.251, 0.083, 0.086, red, 0.34],
        [1.26, 0.094, 0.094, red, 1.14],
        [1.356, 0.104, 0.111, red, 0.73],
        [1.451, 0.075, 0.088, red, 0.18]
      ],
      small ? 6 : 12,
      (a, j) => [
        1 + 0.055 * cos(6 * a + 0.48 * j),
        (0.024 - 0.026 * j) * side * sin(a) + 0.008 * cos(3 * a - j),
        0.8 + 0.2 * sin(4 * a + j)
      ]
    )
    // Four overlapping shoulder lames, folded down at each outer lip.
    const segments = small ? 3 : 6
    for (let j = 0; j < 4; j++) {
      for (let k = 0; k <= segments; k++) {
        const a = (k / segments - 0.5) * PI
        for (let u = 0; u < 4; u++) {
          const f = j + (u === 0 ? 0 : u === 1 ? 0.82 : 1)
          const w = 0.083 + 0.065 * f
          const h = 1.57 - 0.009 * f ** 2 + 0.099 * (cos(a) - 1)
          const z = (0.159 - 0.009 * f) * sin(a)
          const p = vertex(
            side * w,
            h - (u === 3 ? 0.016 : u === 0 ? 0.014 : 0),
            z,
            u === 3 ? shadow : iron,
            u ? 1 : 0.29
          )
          if (u && k) faces.push(p - 5, p - 4, p, p - 5, p, p - 1)
        }
      }
      if (!small)
        ball(
          side * (0.126 + 0.065 * j),
          1.476 - 0.009 * (j + 0.64) ** 2,
          0.155 - 0.009 * j,
          0.008,
          0.008,
          0.007,
          gold,
          4
        )
    }
  }
  // The shaft rotates about the hand as the line comes to attention.
  const angle = braced ? -0.14 : 0.32
  const spear = y => [-0.344, 1.32 + (y - 1.32) * cos(angle), 0.226 + (y - 1.32) * sin(angle)]
  bar(spear(0.04), spear(2.16), 0.019, 0.014, leather, small ? 4 : 7)
  bar(spear(2.16), spear(2.62), 0.012, 0.009, iron, small ? 4 : 7)
  bar(spear(2.62), spear(2.81), 0.035, 0, iron, 4)
  return finish()
}

export function legionary(small = false) {
  return blend(guard(false, false, small), [guard(true, false, small), guard(false, true, small)])
}

const forearm = [
  [-0.1, 0.027, 0.031, 0.74],
  [0.02, 0.049, 0.048, 0.86],
  [0.2, 0.054, 0.051, 1],
  [0.5, 0.044, 0.042, 1.04],
  [0.82, 0.03, 0.034, 1],
  [0.93, 0.028, 0.035, 0.88],
  [1.06, 0.031, 0.034, 0.9]
]
const muscle = [
  [0.13, 0.065, 0.061, 0.33],
  [0.44, 0.068, 0.065, 0.6],
  [0.64, 0.061, 0.056, 1.02],
  [0.87, 0.05, 0.048, 0.94],
  [1.03, 0.046, 0.047, 0.82],
  [1.11, 0.023, 0.024, 0.79]
]

// Skin is white at rest. Instance colour comes from the Meridian actor.
// Keep elbow and wrist contacts when the fingers fall below one pixel.
const shortMuscle = [muscle[0], muscle[2], muscle[4], muscle[5]]
const shortForearm = [forearm[0], forearm[2], forearm[4], forearm[6]]

export function pilumGrip(small = false) {
  const { limb, ball, finish } = tailor()
  const elbow = [-0.317, 1.134, 0.055]
  if (small) {
    limb([-0.233, 1.397, 0], elbow, shortMuscle, 5)
    limb(elbow, [-0.355, 1.284, 0.211], shortForearm, 5)
    limb(
      [-0.351, 1.276, 0.219],
      [-0.35, 1.366, 0.222],
      [
        [-0.15, 0.023, 0.018, 0.61],
        [0.14, 0.041, 0.037, 0.89],
        [0.8, 0.04, 0.04, 1.04],
        [1.12, 0.002, 0.002, 0.8]
      ],
      5
    )
    return finish()
  }
  limb([-0.233, 1.397, 0], elbow, muscle)
  limb(elbow, [-0.355, 1.284, 0.211], forearm)
  ball(-0.365, 1.32, 0.211, 0.037, 0.056, 0.034, 0xffffff)
  for (let j = 0; j < 4; j++) {
    const y = 1.29 + 0.021 * j
    const x = -0.38 - 0.004 * sin(j)
    limb(
      [x, y, 0.218],
      [-0.317, y + 0.009, 0.251],
      [
        [0, 0.011, 0.011, 0.69],
        [0.43, 0.012, 0.013, 1.1],
        [0.78, 0.011, 0.011, 0.96],
        [1, 0.007, 0.007, 0.74]
      ],
      5
    )
    limb(
      [-0.327, y + 0.008, 0.25],
      [-0.319, y + 0.004, 0.221],
      [
        [0, 0.011, 0.011, 1],
        [0.67, 0.01, 0.009, 0.87],
        [1, 0.002, 0.002, 0.62]
      ],
      5
    )
  }
  limb(
    [-0.346, 1.314, 0.19],
    [-0.332, 1.355, 0.259],
    [
      [0, 0.021, 0.018, 0.68],
      [0.5, 0.019, 0.018, 1],
      [0.8, 0.014, 0.013, 0.98],
      [1, 0.003, 0.005, 0.73]
    ],
    6
  )
  return finish()
}

export function upperArm(small = false) {
  const { limb, finish } = tailor()
  limb([0, 0, 0], [0, 1, 0], small ? shortMuscle : muscle, small ? 5 : 8)
  return finish()
}

export const elbowJoint = [0.133, 0.555, -0.107]
export function shieldGrip(small = false) {
  const { limb, ball, finish } = tailor()
  const wrist = [-0.091, 0.553, -0.044]
  if (small) {
    limb(elbowJoint, wrist, shortForearm, 5)
    ball(...elbowJoint, 0.051, 0.049, 0.05, 0xffffff, 5)
    limb(
      wrist,
      [-0.152, 0.527, 0.004],
      [
        [-0.09, 0.03, 0.027, 0.82],
        [0.77, 0.043, 0.032, 1],
        [1.34, 0.032, 0.017, 0.73]
      ],
      5
    )
    limb(
      [-0.142, 0.534, 0.009],
      [-0.151, 0.451, -0.001],
      [
        [0, 0.042, 0.018, 1.03],
        [0.51, 0.042, 0.016, 0.87],
        [1, 0.026, 0.006, 0.7]
      ],
      5
    )
    return finish()
  }
  limb(elbowJoint, wrist, forearm)
  ball(...elbowJoint, 0.051, 0.049, 0.05, 0xffffff)
  // The wrist is pronated. The ball of the hand presses against the
  // binding, with four unequal fingers curled over the painted face.
  ball(-0.132, 0.536, -0.015, 0.061, 0.028, 0.049, 0xffffff)
  limb(
    [-0.119, 0.538, -0.04],
    [-0.197, 0.502, -0.071],
    [
      [0, 0.024, 0.017, 0.72],
      [0.55, 0.014, 0.015, 0.93],
      [0.88, 0.012, 0.012, 0.79],
      [1, 0.003, 0.003, 0.63]
    ],
    6
  )
  for (let i = 0; i < 4; i++) {
    const x = -0.175 + 0.021 * i
    const knuckle = [x, 0.519, 0.029 - 0.96 * x * x]
    const tip = x - 0.024 + 0.006 * i
    limb(
      [x + 0.03, 0.545, -0.017],
      knuckle,
      [
        [0, 0.013, 0.012, 0.86],
        [0.61, 0.012, 0.014, 1.1],
        [1.12, 0.011, 0.009, 0.97]
      ],
      5
    )
    limb(
      knuckle,
      [tip, 0.443 + 0.006 * (i - 1) ** 2, 0.019 - 0.96 * tip * tip],
      [
        [-0.12, 0.011, 0.009, 0.94],
        [0.35, 0.01, 0.012, 1.03],
        [0.69, 0.0095, 0.01, 0.92],
        [0.88, 0.009, 0.009, 1.05],
        [1, 0.002, 0.003, 0.64]
      ],
      6
    )
  }
  return finish()
}

export function scutum(small = false) {
  const { bar, ball, finish, vertex, faces } = tailor(0, 0.82)
  // Form the hide skin and brass binding from continuous curved strips.
  const z = x => -0.96 * x * x
  // Keep the contact arc at full resolution on the stone step.
  const half = 8
  for (let i = -half; i <= half; i++) {
    const u = i / half,
      x = u * 0.286,
      h = 0.502 - 0.027 * u ** 6
    const a = vertex(x, -h, z(x), 0x981824, 0.81 - 0.26 * u * u)
    vertex(x, h, z(x), 0xb82524, 1 - 0.29 * u * u)
    if (i > -half) faces.push(a - 2, a, a + 1, a - 2, a + 1, a - 1)
  }
  for (const s of [-1, 1]) {
    for (let i = -half; i <= half; i++) {
      const u = i / half,
        x = u * 0.286,
        h = 0.502 - 0.027 * u ** 6
      const a = vertex(x, (h + 0.011) * s, z(x), gold)
      vertex(x, (h - 0.013) * s, z(x) + 0.012, bronze)
      if (small) {
        if (i > -half) faces.push(a - 2, a - 1, a, a - 1, a + 1, a)
        continue
      }
      vertex(x, (h - 0.013) * s, z(x) - 0.012, bronze)
      if (i === -half) continue
      for (let j = 0; j < 3; j++) {
        const p = a + j,
          q = a + ((j + 1) % 3)
        faces.push(p - 3, q - 3, p, q - 3, q, p)
      }
    }
  }
  // Gold paint follows the curve of the hide. Fan the four wings out
  // from the square plate and leave red channels between the feathers.
  function strip(s, d, rows, hue) {
    for (let j = 0; j < rows.length; j++) {
      const [x, y, dx, dy] = rows[j]
      const a = vertex(s * (x - dx), d * (y - dy), z(x - dx) + 0.004, hue, 0.79)
      vertex(s * (x + dx), d * (y + dy), z(x + dx) + 0.004, hue)
      if (j) faces.push(a - 2, a - 1, a, a - 1, a + 1, a)
    }
  }
  for (const s of [-1, 1]) {
    const x = 0.286 * s
    bar([x, -0.475, z(x)], [x, 0.475, z(x)], 0.012, 0.012, bronze, 5)
    for (const d of [-1, 1]) {
      const samples = small ? 3 : 5
      for (let k = 0; k < 4; k += small ? 2 : 1) {
        const feather = []
        for (let j = 0; j <= samples; j++) {
          const t = j / samples
          const x = 0.089 + (0.182 - 0.017 * k) * t * (2 - t)
          const y = 0.019 + 0.026 * k + (0.211 + 0.011 * k) * t * t
          const w = (small ? 0.022 : 0.012) * (1 - 0.91 * t ** 6)
          feather.push([x, y, -w * sin((t * PI) / 2), w * cos((t * PI) / 2)])
        }
        strip(s, d, feather, k % 2 ? 0xe7ac4d : gold)
      }
      strip(
        s,
        d,
        [
          [0.069, 0.11, 0.009, -0.003],
          [0.121, 0.225, 0.01, 0.005],
          [0.092, 0.238, 0.01, 0.005],
          [0.15, 0.338, 0.01, 0.004],
          [0.123, 0.354, 0.01, 0.004],
          [0.172, 0.426, 0.008, -0.004],
          [0.172, 0.426, 0.024, -0.013],
          [0.195, 0.466, 0.001, 0]
        ],
        0xffdf93
      )
      if (!small) ball(s * 0.085, d * 0.106, 0.027, 0.007, 0.007, 0.006, gold, 4)
    }
    strip(
      1,
      s,
      [
        [0, 0.083, 0.028, 0],
        [0, 0.464, 0.001, 0]
      ],
      gold
    )
    const base = vertex(-0.099, 0, 0.025, iron, 0.58)
    vertex(0.099, 0, 0.025, iron, 0.58)
    vertex(0.099, s * 0.123, 0.025, iron, s === 1 ? 1 : 0.37)
    vertex(-0.099, s * 0.123, 0.025, iron, s === 1 ? 1 : 0.37)
    faces.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  if (!small) ball(0, 0, 0.037, 0.089, 0.089, 0.036, bronze, 10)
  ball(0, 0, 0.067, 0.072, 0.072, 0.057, iron, small ? 5 : 8)
  return finish()
}

function drapedFigure(cut) {
  const { rings, ball, bar, vertex, faces, finish } = tailor(0.92, 0.54)
  const gather = cut === 1 ? -1 : cut === 2 ? 1 : 0
  // Stitch the falling edge as one panel. The pin sits on the shoulder,
  // then the weight of the cloth gathers towards the opposite hip.
  const edge = (t, u) => {
    const fall = sin(t * PI * 0.5)
    const pleat = sin(3 * PI * u + 0.47 * t)
    return [
      0.212 - (0.092 + 0.033 * gather) * fall + (u - 0.5) * (0.12 + 0.093 * fall),
      1.475 - 0.94 * t + (0.032 * pleat + 0.07 * (u - 1)) * t,
      0.092 + 0.144 * (1 - (1 - t) ** 7) + 0.017 * pleat + gather * 0.012 * fall
    ]
  }
  const fold = (a, j, i) => {
    const hem = Math.max(0, 1 - 0.31 * Math.max(j - 1, 0))
    const wrinkle = sin(a * 8 + j * 0.25 + gather * 0.81) + 0.4 * cos(5 * a + j * 0.37)
    return [
      1 + 0.045 * wrinkle,
      (0.032 * sin(4 * a) - 0.049 * cos(a + 0.29)) * hem,
      0.86 + 0.12 * wrinkle + gather * 0.026 + (i % 2 ? 0.04 : -0.04)
    ]
  }
  rings(
    0,
    0,
    [
      [0.203, 0.291, 0.245, ivory, 0.56],
      [0.222, 0.289, 0.247, ivory],
      [0.56, 0.264, 0.221, ivory],
      [0.95, 0.232, 0.18, ivory],
      [1.19, 0.208, 0.158, ivory, 0.61],
      [1.385, 0.246, 0.157, ivory],
      [1.459, 0.246, 0.138, ivory],
      [1.517, 0.121, 0.104, ivory],
      [1.553, 0.073, 0.087, ivory, 0.69]
    ],
    32,
    fold
  )
  for (let i = 0; i < 4; i++) {
    const y = 1.045 + i * 0.064
    rings(
      0,
      0,
      [
        [y, 0.24, 0.179, i === 0 ? purple : ivory, 0.43],
        [y + 0.038, 0.268, 0.208, i === 0 ? purple : ivory],
        [y + 0.092, 0.234, 0.181, ivory, 0.88]
      ],
      24,
      a => [1, 0.208 * sin(a) - (0.232 - 0.038 * i) * cos(a + 0.26) ** 2, 1]
    )
  }
  for (let j = 0; j <= 9; j++) {
    for (let i = 0; i <= 8; i++) {
      const [x, y, z] = edge(j / 9, i / 8)
      const v = vertex(x, y, z, i === 1 || i === 2 ? purple : ivory, 0.87 + 0.12 * sin(i * 1.19))
      if (i && j) faces.push(v - 10, v - 1, v, v - 10, v, v - 9)
    }
  }
  ball(0.202, 1.449, 0.151, 0.034, 0.034, 0.016, gold)
  ball(0.205, 1.397, 0, 0.093, 0.081, 0.09, ivory, 6)
  bar([0.215, 1.403, 0], [0.28, 1.104, 0.088], 0.088, 0.068, ivory)
  ball(0.28, 1.104, 0.088, 0.067, 0.064, 0.06, ivory, 6)
  bar([0.28, 1.104, 0.088], [0.121, 1.181, 0.26], 0.051, 0.036, complexions[0])
  ball(0.111, 1.185, 0.26, 0.046, 0.041, 0.035, complexions[0], 6)
  for (let j = 0; j < 4; j++) {
    const y = 1.158 + 0.019 * j
    bar([0.114, y, 0.276], [0.048 - 0.007 * j, y + 0.011, 0.262], 0.015, 0.008, complexions[0], 5)
  }
  bar([0.133, 1.197, 0.26], [0.096, 1.236, 0.273], 0.02, 0.013, complexions[0], 5)
  return finish()
}

function blend(g, poses, tint = false) {
  g.morphTargetsRelative = true
  const channels = tint ? ['position', 'normal', 'color'] : ['position', 'normal']
  for (const key of channels) {
    const base = g.attributes[key].array
    g.morphAttributes[key] = poses.map(pose => {
      const attr = pose.attributes[key]
      for (let i = 0; i < base.length; i++) attr.array[i] -= base[i]
      return attr
    })
  }
  return g
}

// The three cloth cuts shift the pleats and redistribute the trailing panel.
export function senator() {
  return blend(drapedFigure(0), [drapedFigure(1), drapedFigure(2)], true)
}

function greeting(stretch) {
  const { bar, ball, pivot, finish } = tailor(0.16, 1.1)
  bar([-0.29, 0.05, 0.061], [-0.31, 0.304, 0.134], 0.055, 0.036, complexions[0])
  ball(-0.31, 0.335, 0.141, 0.046, 0.064, 0.029, complexions[0])
  ball(-0.267, 0.352, 0.16, 0.018, 0.043, 0.016, complexions[0], 6)
  for (let i = 0; i < 4; i++) {
    const d = i - 1.5
    const x = -0.312 + 0.018 * d
    const h = 0.447 - 0.007 * (i - 2) ** 2
    bar([x, 0.358, 0.14], [x + 0.009 * d, h, 0.151], 0.012, 0.006, complexions[0], 5)
  }
  if (stretch) pivot(new T.Vector3(-0.29, 0.05, 0.061), new T.Euler(0.16, 0.25, 0.94))
  ball(0, 0, 0, 0.095, 0.083, 0.094, ivory, 6)
  bar([0, 0, 0], [-0.29, 0.05, 0.061], 0.096, 0.079, ivory)
  ball(-0.29, 0.05, 0.061, 0.065, 0.074, 0.069, ivory)
  return finish()
}

export function salutingArm() {
  return blend(greeting(false), [greeting(true)])
}

export function leg(small = false) {
  const { rings, ball, finish } = tailor(-0.45, 0.93)
  rings(
    0,
    0,
    [
      [-0.828, 0.056, 0.062, leather],
      [-0.713, 0.062, 0.068, bronze],
      [-0.69, 0.061, 0.062, leather],
      [-0.58, 0.063, 0.066, complexions[1]],
      [-0.42, 0.083, 0.086, complexions[1]],
      [-0.33, 0.071, 0.079, complexions[1]],
      [0, 0.104, 0.097, red]
    ].filter((_, j) => !small || (j !== 1 && j !== 3)),
    small ? 6 : 10
  )
  if (small) {
    rings(
      0,
      0.065,
      [
        [-0.914, 0.067, 0.146, shadow],
        [-0.879, 0.073, 0.155, leather],
        [-0.82, 0.068, 0.111, leather],
        [-0.8, 0.032, 0.05, leather]
      ],
      6
    )
    return finish()
  }
  ball(0, -0.849, 0.068, 0.07, 0.065, 0.152, leather)
  ball(0, -0.883, 0.064, 0.073, 0.031, 0.155, shadow)
  return finish()
}

// Bronze hinge leaves, pairs of hooks and the leather ties on the front
// seam. At distance this entire batch falls below a pixel in the chase lens.
export function clasps() {
  const { vertex, faces, bar, ball, finish } = tailor(1.32, 1.41)
  function leaf(a, b, r, c) {
    const [x, y, z] = a,
      [xx, yy, zz] = b
    const length = Math.hypot(xx - x, yy - y)
    const dx = ((yy - y) * r) / length,
      dy = ((x - xx) * r) / length
    for (const [t, w, k] of [
      [0, 0.66, 0.63],
      [0.19, 1, 1.05],
      [0.41, 0.58, 0.88],
      [0.79, 0.93, 1.18],
      [1, 0.86, 0.65]
    ]) {
      const px = x + t * (xx - x),
        py = y + t * (yy - y),
        pz = z + t * (zz - z)
      const i = vertex(px - dx * w, py - dy * w, pz, c, k)
      vertex(px + dx * w, py + dy * w, pz, c, k)
      if (t) faces.push(i - 2, i - 1, i, i - 1, i + 1, i)
    }
  }
  for (const side of [-1, 1]) {
    // Central seam runs over the intersection of the two halves.
    for (let j = 0; j < 5; j++) {
      const y = 1.095 + 0.068 * j
      leaf([side * 0.061, y, 0.149], [side * 0.011, y, 0.163], 0.013, bronze)
      ball(side * 0.046, y, 0.158, 0.005, 0.005, 0.003, gold, 4)
      bar([side * 0.019, y, 0.164], [side * 0.007, y - 0.007, 0.168], 0.005, 0.004, gold, 5)
      bar([side * 0.011, y - 0.005, 0.164], [-side * 0.01, y - 0.019, 0.165], 0.003, 0.003, leather, 4)
    }
    // Bisected hinges at sternum and over the clavicle.
    const x = side * 0.028
    leaf([x, 1.424, 0.168], [x, 1.468, 0.17], 0.015, bronze)
    leaf([x, 1.507, 0.151], [x, 1.468, 0.17], 0.015, bronze)
    bar([x - 0.014, 1.468, 0.171], [x + 0.014, 1.468, 0.171], 0.006, 0.006, gold, 5)
    for (let j = 0; j < 3; j++) {
      const xx = side * (0.136 + 0.049 * j)
      const y = 1.478 - 0.011 * j * j
      const z = 0.155 - 0.008 * j
      leaf([xx, y, z], [xx + 0.024 * side, y + 0.046, z - 0.017], 0.014, bronze)
      ball(xx + 0.009 * side, y + 0.015, z - 0.001, 0.006, 0.006, 0.006, gold, 5)
    }
    leaf([side * 0.007, 1.071, 0.163], [side * 0.007, 1.492, 0.171], 0.003, shadow)
  }
  // A buckle follows the slant of the baldric.
  const point = (u, v) => [
    0.085 + 0.887 * u + 0.461 * v,
    1.435 - 0.461 * u + 0.887 * v,
    0.185 - 0.19 * u - 0.1 * v
  ]
  for (const side of [-1, 1]) {
    const r = side * 0.027
    bar(point(r, 0.031), point(r, -0.031), 0.004, 0.004, gold, 5)
    bar(point(-0.03, r), point(0.03, r), 0.004, 0.004, bronze, 5)
  }
  bar(point(0, -0.032), point(0, 0.002), 0.003, 0.004, gold, 5)
  return finish()
}
