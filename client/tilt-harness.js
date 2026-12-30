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
      [0.154, 0.124, peak * 0.97, 0.123, iron, 1.05],
      [0.159, 0.129, peak, 0.122, blue ? gold : iron, 1.29],
      [0.163, 0.125, peak - 0.007, 0.12, iron, 0.58],
      [0.164, 0.119, peak - 0.027, 0.116, shadow, 0.08],
      [0.183, 0.121, peak - 0.032, 0.116, shadow, 0.08],
      [0.184, 0.126, peak - 0.022, 0.118, iron, 0.59],
      [0.192, 0.125, peak - 0.024, 0.123, iron],
      [0.23, 0.107, 0.129, 0.112, iron],
      [cap - 0.018, 0.065, 0.08, 0.071, iron],
      [cap, 0, 0, 0, iron, 1.14]
    ],
    n,
    (a, j) => {
      const temple = 1 - Math.max(0, cos(a))
      const roll = j < 8 ? 0 : Math.min(1, (j - 7) * 0.37)
      const opening = j > 7 && j < 11 ? 0.016 * Math.min(1, 2 * temple) : 0
      const brow = 0.039 * temple * (j > 5 && j < 11 ? roll : 0)
      return [1, -opening + brow, 1 - 0.19 * (j === 6 || j === 9 ? 1 : 0)]
    }
  )
  for (const side of [-1, 1]) {
    ball(side * 0.123, 0.172, 0.002, 0.012, 0.018, 0.018, bronze, small ? 4 : 7)
    if (small) continue
    ball(side * 0.134, 0.172, 0.002, 0.005, 0.008, 0.008, gold, 5)
    for (let j = 0; j < 6; j++) {
      const a = (j + 1) * 0.217
      ball(
        side * 0.126 * sin(a),
        0.195 + 0.012 * (1 - cos(a)),
        -(peak - 0.023) * cos(a),
        0.004,
        0.004,
        0.004,
        bronze,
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
    for (const side of [-1, 1]) {
      for (let i = 0; i <= steps; i++) {
        const x = (side * i * 0.209) / steps
        const y = 0.124 - abs(x) * 0.87
        const p = vertex(x, y, bulge(x, y) - 0.007, mark)
        vertex(x, y - 0.093, bulge(x, y - 0.093) - 0.007, mark)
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
