import { tailor, bronze, gold, iron, ivory, leather, shadow } from './tailor.js'

// The plates sit in their joints' own frames. Forward is -Z. Keep the
// rolled edges and profile at a distance, omit small fasteners on phones.
const { sin, cos, PI, abs } = Math
const dye = blue => (blue ? 0x2148ab : 0xbd1928)
const badge = blue => (blue ? 0xffc333 : ivory)

function courses({ vertex, faces }, rows, sides = 16, shape) {
  for (let j = 0; j < rows.length; j++) {
    const [y, w, front, back, c, shade = 1] = rows[j]
    for (let i = 0; i < sides; i++) {
      const a = (2 * PI * i) / sides
      const d = cos(a)
      const [k, h, fluting] = shape ? shape(a, j, i) : [1, 0, 1]
      const p = vertex(w * sin(a) * k, y + h, -d * (d > 0 ? front : back) * k, c, shade * fluting)
      if (!j) continue
      const q = i === sides - 1 ? p - sides + 1 : p + 1
      faces.push(p - sides, p, q - sides, q - sides, p, q)
    }
  }
}

// Profile references: the Met's Helm for the Joust of Peace (DP271142)
// and Maximilian I's jousting harnesses in Vienna (S III and S XIV).
// Austrian Stechhelme rise from a broad collar to a projecting lip.
// The eye slit is narrow in front and closes just before the hinges.
export function helm(blue, small) {
  const g = tailor(0.15, 2.1)
  const { ball, bar, rings, finish } = g
  const peak = blue ? 0.234 : 0.197
  const cap = blue ? 0.276 : 0.302
  const n = small ? 12 : 24
  courses(
    g,
    [
      [-0.039, 0.129, 0.168, 0.13, shadow],
      [-0.028, 0.133, 0.168, 0.136, iron],
      [0.008, 0.108, 0.13, 0.106, iron, 0.62],
      [0.087, 0.113, peak * 0.75, 0.119, iron],
      [0.154, 0.132, peak * 0.97, 0.123, iron, 1.05],
      [0.159, 0.135, peak, 0.122, blue ? gold : iron, 1.29],
      [0.163, 0.127, peak - 0.007, 0.12, iron, 0.58],
      [0.164, 0.119, peak - 0.027, 0.116, shadow, 0.08],
      [0.183, 0.121, peak - 0.032, 0.116, shadow, 0.08],
      [0.184, 0.126, peak - 0.022, 0.118, iron, 0.59],
      [0.192, 0.131, peak - 0.024, 0.123, iron],
      [0.23, 0.114, 0.132, 0.112, iron],
      [cap - 0.018, 0.065, 0.08, 0.071, iron],
      [cap, 0, 0, 0, iron, 1.14]
    ],
    n,
    (a, j) => {
      const temple = 1 - Math.max(0, cos(a))
      const lip = j >= 4 && j <= 7 ? 0.018 * temple : 0
      const brow = j >= 8 && j <= 10 ? 0.034 * Math.min(1, Math.max(0, 1 - 3 * cos(a))) : 0
      return [1, -lip - brow, j === 6 || j === 9 ? 0.78 : 1]
    }
  )
  for (const side of [-1, 1]) {
    ball(side * 0.123, 0.151, 0.002, 0.012, 0.018, 0.018, bronze, small ? 4 : 7)
    if (small) continue
    ball(side * 0.134, 0.151, 0.002, 0.005, 0.008, 0.008, gold, 5)
    for (let j = 0; j < 6; j++) {
      const a = (j + 1) * 0.217
      ball(
        side * 0.131 * sin(a),
        0.193 - 0.034 * Math.max(0, 1 - 3 * cos(a)),
        -(peak - 0.023) * cos(a),
        0.006,
        0.006,
        0.006,
        gold,
        4
      )
    }
    // The breathing slots face away from the opposing lance.
    if (side > 0)
      for (let j = 0; j < 5; j++) {
        const a = 0.53 + 0.14 * j
        const x = sin(a),
          z = -cos(a)
        bar(
          [0.116 * x, 0.096, peak * 0.791 * z],
          [0.12 * x, 0.127, peak * 0.902 * z],
          0.005,
          0.004,
          shadow,
          5
        )
      }
    if (!blue) bar([0, 0.3, 0], [0, 0.232, side * 0.126], 0.009, 0.006, iron, 6)
  }
  rings(
    0,
    0.025,
    [
      [cap - 0.019, 0.041, 0.044, bronze],
      [cap + 0.007, 0.037, 0.035, gold],
      [cap + 0.037, 0.027, 0.025, bronze],
      [cap + 0.044, 0.03, 0.027, gold]
    ],
    small ? 6 : 12
  )
  return finish()
}

// Split the panache into curling, overlapping vanes. Their shared quill
// bends in the wake of the horse and folds back at the landing.
export function panache(blue, small) {
  const { vertex, faces, finish } = tailor(0.093, 1.64)
  const n = small ? 6 : 11
  for (let i = 0; i < n; i++) {
    const offset = sin(i * 2.41)
    const lift = (blue ? 0.235 : 0.285) + 0.071 * cos(i * 1.39)
    const spread = 0.36 + 0.079 * sin(i * 4.813)
    const c = i % 3 === 0 ? badge(blue) : dye(blue)
    const steps = small ? 6 : 13
    for (let j = 0; j <= steps; j++) {
      const t = j / steps
      const x = offset * 0.105 * t + 0.012 * sin(10 * t + i) * t
      const y = lift * sin(t * 2.76) - (blue ? 0.13 : 0.04) * t * t
      const z = spread * t * (0.39 + t * 0.61)
      const w = 0.004 + 0.043 * Math.sqrt(sin(PI * t)) * (0.93 + 0.17 * cos(47 * t + i))
      const u = offset * (0.64 + 0.13 * t)
      const a = vertex(x + w, y + w * u, z - 0.3 * w, c, 0.59 + 0.36 * t)
      vertex(x, y + 0.011, z, c, 1.35)
      vertex(x - w, y - w * u, z + 0.31 * w, c, 0.7 + 0.31 * t)
      if (j) for (let k = a; k <= a + 1; k++) faces.push(k - 3, k - 2, k, k - 2, k + 1, k)
    }
  }
  return finish()
}

// The lanced shield (targe) cups the outside of the left arm. The
// centre of its convex face, used for contact and splinters, is (0,0,0).
export function targe(blue, small) {
  const { vertex, faces, ball, bar, finish } = tailor(0, 1.28)
  const c = dye(blue),
    mark = badge(blue)
  const bulge = (x, y) => 0.86 * x * x + 0.36 * y * y
  const steps = small ? 8 : 16
  function band(rows, color, offset) {
    for (let j = 0; j < rows.length; j++) {
      const [y, x0, x1] = rows[j]
      for (let i = 0; i <= steps; i++) {
        const x = x0 + (x1 - x0) * (i / steps)
        const p = vertex(x, y, bulge(x, y) - offset, color, 1 - 0.42 * abs((2 * i) / steps - 1) + 0.13 * y)
        const q = p - steps - 1
        if (i && j) faces.push(q - 1, p - 1, q, q, p - 1, p)
      }
    }
  }
  const rim = [
    [-0.304, -0.025, 0.028],
    [-0.268, -0.122, 0.116],
    [-0.21, -0.186, 0.17],
    [-0.125, -0.227, 0.2],
    [0, -0.238, 0.21],
    [0.11, -0.237, 0.204],
    [0.165, -0.232, 0.16],
    [0.211, -0.224, 0.174],
    [0.261, -0.203, 0.209],
    [0.282, -0.13, 0.157],
    [0.29, -0.054, 0.092]
  ]
  band(rim, c, 0)
  band(rim, leather, -0.018)
  const line = ([y, x]) => [x, y, bulge(x, y) + 0.007]
  const edge = [...rim.map(([y, x]) => line([y, x])), ...rim.map(([y, , x]) => line([y, x])).reverse()]
  for (let i = 0; i < edge.length; i++) {
    const p = edge[i]
    bar(p, edge[(i + 1) % edge.length], 0.012, 0.012, blue ? gold : bronze, small ? 4 : 7)
    if (!small && i % 2 === 0) ball(p[0] * 0.9, p[1] * 0.9, p[2] - 0.019, 0.006, 0.006, 0.005, gold, 5)
  }
  if (blue) {
    for (const side of [-1, 1])
      for (const top of [0.188, 0.019]) {
        for (let i = 0; i <= steps; i++) {
          const x = (side * i * (top > 0.1 ? 0.205 : 0.174)) / steps
          const y = top - abs(x) * 0.73
          const p = vertex(x, y, bulge(x, y) - 0.007, mark)
          vertex(x, y - 0.069, bulge(x, y - 0.069) - 0.007, mark)
          if (i) faces.push(p - 2, p - 1, p, p - 1, p + 1, p)
        }
      }
  } else {
    band(
      [
        [-0.29, -0.04, 0.04],
        [-0.112, -0.04, 0.04],
        [0.037, -0.04, 0.04],
        [0.167, -0.04, 0.04],
        [0.289, -0.04, 0.04]
      ],
      mark,
      0.006
    )
    band(
      [
        [0.006, -0.234, 0.206],
        [0.088, -0.234, 0.204]
      ],
      mark,
      0.009
    )
  }
  for (const y of [-0.115, 0.088]) {
    bar([-0.1, y, 0.025], [0, y, 0.138], 0.022, 0.019, leather, 5)
    bar([0, y, 0.138], [0.134, y, 0.035], 0.019, 0.022, leather, 5)
  }
  return finish()
}

export function waist(blue, small) {
  const g = tailor(0, 2.1)
  const c = dye(blue)
  const { rings, ball, bar, finish } = g
  rings(
    0,
    0,
    [
      [-0.09, 0.075, 0.089, shadow],
      [-0.06, 0.151, 0.117, c, 0.55],
      [0.045, 0.172, 0.155, c],
      [0.109, 0.145, 0.118, c, 0.54]
    ],
    small ? 10 : 18,
    (a, j, i) => [1 + 0.047 * cos(a * 5 + j), 0.036 * cos(a * 2), i % 2 ? 0.68 : 1]
  )
  rings(
    0,
    0,
    [
      [0.037, 0.184, 0.157, leather, 0.4],
      [0.05, 0.182, 0.159, bronze],
      [0.056, 0.18, 0.155, leather],
      [0.087, 0.168, 0.137, leather],
      [0.094, 0.168, 0.139, bronze]
    ],
    small ? 10 : 18
  )
  for (const s of [-1, 1]) {
    bar([s * 0.038, 0.041, -0.157], [s * 0.038, 0.09, -0.141], 0.006, 0.007, gold, 5)
    if (!small) {
      for (let j = 0; j < 8; j++) {
        const a = 0.43 + j * 0.35
        ball(s * 0.177 * sin(a), 0.068, -0.152 * cos(a), 0.007, 0.007, 0.007, gold, 4)
      }
    }
  }
  bar([-0.041, 0.043, -0.157], [0.041, 0.043, -0.157], 0.006, 0.006, gold, 5)
  bar([-0.041, 0.089, -0.144], [0.041, 0.089, -0.144], 0.006, 0.006, gold, 5)
  return finish()
}

// A low-waisted globose cuirass, overlapped by a separate plackart.
// Raised vertical flutes sweep over its belly to the shoulder lames.
export function cuirass(blue, small) {
  const g = tailor(0.28, 1.34)
  const n = small ? 12 : 28
  const { rings, ball, bar, finish } = g
  courses(
    g,
    [
      [0.035, 0.152, 0.115, 0.115, shadow],
      [0.095, 0.154, 0.128, 0.12, iron, 0.68],
      [0.17, 0.173, 0.143, 0.135, iron, 0.64],
      [0.235, 0.191, 0.186, 0.152, iron],
      [0.324, 0.206, 0.199, 0.162, iron, 1.02],
      [0.404, 0.209, 0.186, 0.158, iron],
      [0.457, 0.224, 0.153, 0.14, iron],
      [0.504, 0.151, 0.124, 0.138, iron, 0.68],
      [0.521, 0.084, 0.083, 0.094, shadow]
    ],
    n,
    (a, j, i) => {
      const flare = 0.5 + 0.5 * cos(2 * a)
      const crease = i % 2 === 1 ? 0.006 : 0.019
      return [1 + crease * flare, j > 5 ? -0.02 * sin(a) ** 2 : 0, i % 2 === 1 ? 0.88 : 1.09]
    }
  )
  courses(
    g,
    [
      [0.092, 0.16, 0.141, 0.137, bronze],
      [0.114, 0.153, 0.151, 0.146, iron, 0.7],
      [0.182, 0.186, 0.171, 0.15, iron],
      [0.23, 0.195, 0.21, 0.155, iron, 1.01],
      [0.241, 0.2, 0.211, 0.157, blue ? bronze : iron, 1.25],
      [0.248, 0.182, 0.188, 0.146, shadow, 0.53]
    ],
    n,
    (a, j) => [1, j >= 3 ? 0.128 * Math.max(0, cos(a)) ** 8 - 0.042 * abs(sin(a)) : 0, 1]
  )
  // The helm sits on a broad, riveted gorget. Its lower edge sweeps
  // down over the breastbone and clears the moving shoulder plates.
  courses(
    g,
    [
      [0.464, 0.172, 0.201, 0.148, shadow],
      [0.469, 0.175, 0.204, 0.15, blue ? bronze : iron, 1.22],
      [0.478, 0.173, 0.203, 0.148, iron],
      [0.508, 0.126, 0.147, 0.134, iron, 0.68]
    ],
    n,
    (a, j) => [1, j === 3 ? 0 : -0.077 * Math.max(0, cos(a)) ** 3, 1]
  )
  bar([0, 0.235, 0.156], [0, 0.331, 0.166], 0.01, 0.013, iron, 6)
  bar([0, 0.331, 0.166], [0, 0.462, 0.143], 0.013, 0.008, iron, 6)
  for (const s of [-1, 1]) {
    ball(s * 0.19, 0.399, 0, 0.097, 0.106, 0.112, dye(blue), small ? 6 : 10)
    if (small) continue
    bar([s * 0.136, 0.479, 0.086], [s * 0.101, 0.413, 0.144], 0.012, 0.016, leather, 6)
    bar([s * 0.113, 0.409, 0.145], [s * 0.088, 0.417, 0.153], 0.008, 0.008, bronze, 6)
    for (const a of [0.13, 0.45, 0.77, 1.09]) {
      ball(s * 0.174 * sin(a), 0.482 - 0.077 * cos(a) ** 3, -0.199 * cos(a), 0.007, 0.007, 0.007, gold, 5)
    }
    for (const [x, y, z] of [
      [0.063, 0.35, 0.157],
      [0.059, 0.264, 0.154],
      [0.068, 0.309, -0.201]
    ]) {
      ball(s * x, y, z, 0.009, 0.009, 0.007, bronze, 5)
      ball(s * x, y, z + 0.005 * Math.sign(z), 0.005, 0.005, 0.005, gold, 4)
    }
  }
  // Hinged, curved lance rest under the dominant arm.
  bar([0.143, 0.283, -0.143], [0.185, 0.266, -0.158], 0.024, 0.015, iron, small ? 5 : 8)
  bar([0.183, 0.267, -0.158], [0.25, 0.271, -0.126], 0.015, 0.015, iron, small ? 5 : 8)
  bar([0.245, 0.268, -0.126], [0.266, 0.306, -0.124], 0.012, 0.009, bronze, small ? 5 : 8)
  rings(
    0,
    0,
    [
      [0.461, 0.13, 0.136, dye(blue), 0.6],
      [0.5, 0.137, 0.147, dye(blue)],
      [0.522, 0.097, 0.101, dye(blue), 0.52],
      [0.539, 0.084, 0.09, shadow]
    ],
    small ? 10 : 18,
    (a, j) => [1 + 0.04 * cos(5 * a + j), 0.01 * sin(3 * a + j), 1]
  )
  return finish()
}

// Arm harness articulated at shoulder and elbow. Each long piece is
// modelled with -Y as its axis so the rider can raise or drop the lance.
export function upper(blue, small, side) {
  const g = tailor(-0.105, 1.76)
  const { ball, rings, finish } = g
  const n = small ? 8 : 14
  rings(
    0,
    0,
    [
      [-0.315, 0.059, 0.065, shadow],
      [-0.264, 0.069, 0.065, iron],
      [-0.171, 0.076, 0.08, iron, 0.77],
      [-0.057, 0.084, 0.079, dye(blue), 0.42],
      [0.026, 0.098, 0.103, dye(blue)]
    ],
    n
  )
  const count = small ? 3 : 5
  for (let j = 0; j < count; j++) {
    const t = j / count
    const w = 0.087 + 0.031 * t
    const y = -0.168 + 0.166 * t
    rings(
      0,
      0,
      [
        [y, w, w + 0.013, j === 0 ? bronze : shadow, 0.68],
        [y + 0.006, w + 0.004, w + 0.016, iron, 1.25],
        [y + 0.19 / count, w + 0.002, w + 0.019, iron, 0.65]
      ],
      n,
      a => [1, 0.034 * side * sin(a), 0.93 + 0.09 * cos(2 * a)]
    )
    if (!small) ball(side * w, y + 0.05, -0.031, 0.007, 0.007, 0.007, gold, 4)
  }
  // A raised stop-rib on the side of the bridle arm.
  rings(
    0,
    0,
    [
      [-0.038, 0.117, 0.13, iron],
      [-0.004, 0.123, 0.131, iron, 1.12],
      [0.048, 0.118, 0.118, iron],
      [0.079, 0.083, 0.077, iron],
      [0.092, 0, 0, iron]
    ],
    n,
    a => [1, 0.021 * side * sin(a), 1]
  )
  return finish()
}

export function sleeve(blue, small, side) {
  const g = tailor(-0.15, 1.8)
  const { rings, bar, ball, finish } = g
  const n = small ? 8 : 12
  rings(
    0,
    0,
    [
      [-0.258, 0.045, 0.045, shadow],
      [-0.243, 0.052, 0.051, bronze],
      [-0.225, 0.05, 0.049, iron],
      [-0.115, 0.071, 0.073, iron],
      [-0.057, 0.079, 0.075, iron, 0.79],
      [-0.036, 0.078, 0.072, bronze],
      [0.018, 0.066, 0.063, dye(blue), 0.38]
    ],
    n
  )
  ball(0, 0, 0.018, 0.086, 0.083, 0.094, iron, n)
  // A fan-shaped couter protecting the outside of the elbow.
  for (let i = 0; i < (small ? 1 : 3); i++) {
    const x = side * (0.049 + 0.011 * i)
    const y = -0.057 + 0.025 * i
    bar([x, y, 0.036], [x + side * 0.018, y + 0.009, -0.084], 0.046 - 0.004 * i, 0.017, iron, small ? 6 : 9)
    if (!small) ball(x + side * 0.034, y, 0.03, 0.008, 0.008, 0.008, gold, 5)
  }
  rings(
    0,
    0,
    [
      [-0.323, 0.033, 0.042, leather],
      [-0.293, 0.045, 0.041, iron],
      [-0.26, 0.05, 0.048, iron, 0.88],
      [-0.218, 0.067, 0.067, iron, 1.19],
      [-0.21, 0.069, 0.071, bronze],
      [-0.204, 0.052, 0.052, shadow]
    ],
    n
  )
  ball(0, -0.323, 0, 0.055, 0.066, 0.054, leather, n)
  for (let i = 0; i < 4; i++) {
    const y = -0.293 - 0.019 * i
    bar([-side * 0.04, y, 0.029], [side * 0.035, y, 0.036], 0.016, 0.013, iron, small ? 4 : 6)
    if (!small) bar([side * 0.032, y, 0.036], [side * 0.052, y, -0.018], 0.012, 0.012, iron, 6)
  }
  bar([-side * 0.042, -0.295, 0.018], [-side * 0.054, -0.331, -0.028], 0.021, 0.014, iron, small ? 5 : 7)
  return finish()
}

export function thigh(blue, small, side) {
  const { rings, ball, finish } = tailor(-0.17, 1.2)
  const n = small ? 8 : 13
  rings(
    0,
    0,
    [
      [-0.431, 0.064, 0.069, shadow],
      [-0.34, 0.078, 0.084, iron],
      [-0.212, 0.087, 0.097, iron, 0.76],
      [-0.111, 0.095, 0.11, dye(blue), 0.82],
      [-0.022, 0.1, 0.096, dye(blue)],
      [0.037, 0.067, 0.075, shadow]
    ],
    n
  )
  // Overlapping leg guards flare over the saddle.
  for (let j = 0; j < (small ? 2 : 4); j++) {
    const t = j / (small ? 2 : 4),
      y = -0.298 + 0.224 * t,
      w = 0.102 + 0.009 * t
    rings(
      0,
      0,
      [
        [y, w, w, shadow],
        [y + 0.012, w + 0.005, w + 0.007, j === 0 ? bronze : iron, 1.09],
        [y + (small ? 0.127 : 0.066), w - 0.002, w + 0.004, iron, 0.73]
      ],
      n,
      a => [1, 0.022 * cos(a), 1 - 0.2 * cos(a)]
    )
    if (!small) ball(side * w, y + 0.016, -0.029, 0.006, 0.006, 0.006, bronze, 4)
  }
  return finish()
}

export function greave(blue, small, side) {
  const { rings, ball, bar, finish } = tailor(-0.205, 1.16)
  const n = small ? 8 : 12
  rings(
    0,
    0,
    [
      [-0.417, 0.045, 0.061, leather],
      [-0.377, 0.053, 0.065, bronze],
      [-0.328, 0.048, 0.058, iron, 0.83],
      [-0.239, 0.056, 0.074, iron],
      [-0.16, 0.072, 0.083, iron, 1.07],
      [-0.057, 0.064, 0.069, iron, 0.79],
      [-0.044, 0.067, 0.077, bronze],
      [0.012, 0.065, 0.076, shadow]
    ],
    n
  )
  ball(0, 0, -0.021, 0.087, 0.084, 0.096, iron, n)
  ball(side * 0.061, 0.008, -0.031, 0.044, 0.083, 0.095, iron, small ? 5 : 9)
  ball(side * 0.102, 0.015, -0.029, 0.009, 0.011, 0.011, gold, 5)
  // The foot points forward against the tread of the stirrup.
  ball(0, -0.421, -0.055, 0.059, 0.056, 0.139, leather, n)
  ball(0, -0.459, -0.06, 0.065, 0.018, 0.155, shadow, n)
  for (let i = 0; i < (small ? 2 : 5); i++) {
    const t = i / (small ? 2 : 5)
    const z = -0.176 + 0.164 * t
    const y = -0.436 + 0.039 * t
    const w = 0.048 + 0.014 * t
    bar([-w, y, z], [w, y, z], 0.031, 0.032, iron, small ? 5 : 8)
  }
  bar([0, -0.423, 0.062], [0, -0.431, 0.129], 0.012, 0.006, bronze, 6)
  ball(0, -0.433, 0.132, 0.007, 0.016, 0.017, gold, 5)
  return finish()
}

export function ironTread(small) {
  const { bar, finish } = tailor(0.08, 1.7)
  const n = small ? 5 : 8
  for (const s of [-1, 1]) {
    bar([s * 0.081, 0, 0], [s * 0.07, 0.104, 0], 0.008, 0.008, iron, n)
    bar([s * 0.07, 0.104, 0], [0, 0.181, 0], 0.008, 0.011, iron, n)
    bar([-0.088, 0, 0.02 * s], [0.088, 0, 0.02 * s], 0.011, 0.012, bronze, n)
  }
  bar([-0.034, 0.18, 0], [0.034, 0.18, 0], 0.011, 0.011, bronze, n)
  return finish()
}

export function stirrupLeather() {
  const { bar, finish } = tailor(-0.2, 0.79)
  for (const x of [-0.009, 0.009]) bar([x, 0, 0], [x, -1, 0], 0.012, 0.012, leather, 5)
  return finish()
}
