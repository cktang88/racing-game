import * as T from 'three'
import { portraits } from './roman-portraits.js'

const { sin, cos, PI, abs } = Math
const iron = 0x939598,
  shadow = 0x362829,
  bronze = 0xb88741,
  gold = 0xffd06a
const red = 0x981724,
  leather = 0x57332b,
  ivory = 0xefe1c7,
  purple = 0x76304e
const complexions = [0xb87c5b, 0x884d33]

// Bake each moving piece into one indexed mesh. A ring can be shaped
// independently along the seam, e.g. the hanging folds of a toga.
function tailor() {
  const v = [],
    rgb = [],
    faces = [],
    paint = new T.Color()
  function vertex(x, y, z, c, gain = 1) {
    v.push(x, y, z)
    paint.setHex(c).multiplyScalar(gain)
    rgb.push(paint.r, paint.g, paint.b)
    return v.length / 3 - 1
  }
  function rings(x, z, rows, n = 10, shape) {
    for (let j = 0; j < rows.length; j++) {
      const [y, w, d, c, light = 1] = rows[j]
      for (let i = 0; i < n; i++) {
        const a = (2 * PI * i) / n
        const [r, h, k] = shape ? shape(a, j, i) : [1, 0, 1]
        const u = vertex(x + w * sin(a) * r, y + h, z + d * cos(a) * r, c, k * light)
        if (!j) continue
        const next = i === n - 1 ? u - n + 1 : u + 1
        faces.push(u - n, next - n, u, next - n, next, u)
      }
    }
  }
  function ball(x, y, z, w, h, d, c, n = 8) {
    rings(
      x,
      z,
      [-1, -0.66, 0, 0.66, 1].map(t => {
        const r = Math.sqrt(1 - t * t)
        return [y + h * t, w * r, d * r, c, 0.87 + 0.13 * t]
      }),
      n
    )
  }
  function bar(a, b, r, s, c, n = 7) {
    const p = new T.Vector3(...a),
      q = new T.Vector3(...b)
    const normal = q.clone().sub(p).normalize()
    const side = new T.Vector3(abs(normal.y) > 0.9 ? 1 : 0, abs(normal.y) > 0.9 ? 0 : 1, 0)
      .cross(normal)
      .normalize()
    const up = normal.clone().cross(side)
    for (let i = 0; i < n; i++) {
      const t = (i * 2 * PI) / n
      const u = side.clone().multiplyScalar(cos(t)).addScaledVector(up, sin(t))
      const j = vertex(p.x + r * u.x, p.y + r * u.y, p.z + r * u.z, c, 0.84)
      vertex(q.x + s * u.x, q.y + s * u.y, q.z + s * u.z, c)
      const k = i === n - 1 ? j - 2 * (n - 1) : j + 2
      faces.push(j, k, j + 1, k, k + 1, j + 1)
    }
  }
  function head(id) {
    const [points, tri] = portraits[id],
      start = v.length / 3
    for (let i = 0; i < points.length; i += 3) {
      const x = points[i] * 0.0001,
        y = points[i + 1] * 0.0001,
        z = points[i + 2] * 0.0001
      const lips = z > 0.088 && y > 0.099 && y < 0.111 && abs(x) < 0.023
      const socket = z > 0.063 && abs(y - 0.174) < 0.012 && abs(abs(x) - 0.03) < 0.02
      vertex(x, 1.535 + y, z, lips ? 0x804135 : complexions[id], socket ? 0.44 : y < 0.084 ? 0.59 : 1)
    }
    for (const i of tri) faces.push(i + start)
    for (const side of [-1, 1]) {
      const x = 0.029 * side
      ball(x, 1.71, 0.078, 0.012, 0.007, 0.011, 0xc09b80, 6)
      ball(x, 1.711, 0.088, 0.005, 0.005, 0.003, shadow, 5)
      bar([x * 0.43, 1.724, 0.093], [x * 1.56, 1.728, 0.079], 0.004, 0.003, shadow, 5)
    }
  }
  function finish() {
    const geom = new T.BufferGeometry()
    geom.setIndex(faces)
    geom.setAttribute('position', new T.Float32BufferAttribute(v, 3))
    geom.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    geom.computeVertexNormals()
    return geom
  }
  return { rings, ball, bar, head, finish }
}

export function legionary() {
  const { rings, ball, bar, head, finish } = tailor()
  head(1)
  const folds = (a, j, i) => [1 + 0.037 * (i % 2), 0.013 * sin(5 * a), i % 2 ? 0.73 : 1]
  rings(
    0,
    0,
    [
      [0.63, 0.24, 0.195, red],
      [0.87, 0.223, 0.164, red],
      [1.18, 0.185, 0.142, red],
      [1.47, 0.236, 0.15, red],
      [1.55, 0.083, 0.089, red]
    ],
    32,
    folds
  )
  // Articulated iron girdle with dark underlaps and brass fasteners.
  for (let i = 0; i < 6; i++) {
    const y = 1.059 + i * 0.068,
      w = 0.188 + i * i * 0.0018
    rings(
      0,
      0,
      [
        [y, w, 0.156, shadow],
        [y + 0.012, w, 0.156, iron],
        [y + 0.069, w - 0.006, 0.146, iron, 0.61]
      ],
      12
    )
    for (const side of [-1, 1]) ball(side * 0.044, y + 0.037, 0.153, 0.009, 0.009, 0.009, bronze, 4)
  }
  rings(0, 0, [
    [0.968, 0.207, 0.174, leather],
    [1.02, 0.215, 0.163, bronze],
    [1.075, 0.198, 0.153, leather]
  ])
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.037,
      y = 0.69 + abs(i) * 0.029
    bar([x, 1.01, 0.172], [x * 1.16, y, 0.214], 0.019, 0.017, leather, 4)
    for (let j = 0; j < 4; j++) ball(x * 1.1, y + 0.077 * j, 0.225 - 0.01 * j, 0.013, 0.013, 0.009, gold, 4)
  }
  ball(0, 1.467, 0, 0.264, 0.114, 0.168, iron, 12)
  for (const side of [-1, 1]) {
    const x = side * 0.235
    ball(x, 1.394, 0, 0.108, 0.128, 0.132, red)
    for (let j = 0; j < 3; j++)
      ball(x * (1 - j * 0.13), 1.445 + j * 0.048, 0, 0.109, 0.059, 0.158, j === 2 ? bronze : iron)
    bar([x, 1.34, 0], [side * 0.301, 1.148, 0.074], 0.07, 0.048, complexions[1])
    bar([side * 0.301, 1.148, 0.074], [side * 0.343, 1.32, 0.226], 0.052, 0.036, complexions[1])
    ball(side * 0.343, 1.32, 0.226, 0.05, 0.066, 0.05, complexions[1])
  }
  // Helmet brow, cheekpieces, flared neck guard and arched horsehair brush.
  rings(
    0,
    0,
    [
      [1.746, 0.108, 0.129, bronze],
      [1.759, 0.102, 0.13, gold],
      [1.768, 0.095, 0.111, iron],
      [1.824, 0.063, 0.072, iron],
      [1.845, 0, 0, bronze]
    ],
    14
  )
  ball(0, 1.686, -0.083, 0.116, 0.02, 0.098, bronze)
  for (const s of [-1, 1]) bar([s * 0.079, 1.75, 0.041], [s * 0.056, 1.61, 0.076], 0.038, 0.019, bronze)
  for (let i = -10; i <= 10; i++) {
    const a = i * 0.135
    bar(
      [0, 1.727 + 0.117 * cos(a), 0.104 * sin(a)],
      [0, 1.727 + 0.256 * cos(a), 0.246 * sin(a)],
      0.013,
      0.021,
      i % 3 ? red : 0xc23523,
      5
    )
  }
  bar([-0.344, 0.04, 0.226], [-0.344, 2.16, 0.226], 0.019, 0.014, leather)
  bar([-0.344, 2.16, 0.226], [-0.344, 2.62, 0.226], 0.012, 0.009, iron)
  bar([-0.344, 2.62, 0.226], [-0.344, 2.81, 0.226], 0.035, 0, iron, 4)
  return finish()
}

export function scutum() {
  const { bar, ball, finish } = tailor()
  // Convex hide face. A winged thunderbolt branches off the boss.
  for (let i = -9; i <= 9; i++) {
    const u = i / 9
    const x = 0.322 * u,
      h = 0.574 - 0.033 * u ** 6,
      z = -0.114 * u * u
    bar([x, -h, z], [x, h, z], 0.027, 0.027, abs(i) === 9 ? bronze : 0xa31518, 4)
    for (const s of [-1, 1]) ball(x, h * s, z, 0.027, 0.016, 0.027, gold, 5)
    if (i === 0 || abs(i) > 7) continue
    for (const s of [-1, 1]) {
      const y = s * (0.09 + 0.33 * abs(u))
      bar([x * 0.59, y * 0.38, z * 0.33 + 0.035], [x, y, z + 0.031], 0.026, 0.006, gold, 4)
    }
  }
  ball(0, 0, 0.045, 0.124, 0.137, 0.087, bronze, 12)
  ball(0, 0, 0.079, 0.091, 0.095, 0.084, gold)
  return finish()
}

export function senator() {
  const { head, rings, ball, bar, finish } = tailor()
  head(0)
  for (let i = 0; i < 21; i++) {
    const a = (i * 2 * PI) / 21
    ball(
      0.068 * sin(a),
      1.729 + 0.038 * cos(a) + 0.011 * sin(4 * a),
      0.081 * cos(a),
      0.029,
      0.047,
      0.031,
      i % 4 ? 0x655751 : 0x968572,
      6
    )
  }
  ball(0, 1.785, 0, 0.082, 0.058, 0.102, 0x756962, 10)
  const fold = (a, j, i) => [1 + 0.04 * sin(a * 7 + j * 0.27), 0.027 * sin(4 * a), i % 2 ? 1 : 0.79]
  rings(
    0,
    0,
    [
      [0.208, 0.262, 0.202, ivory],
      [0.56, 0.248, 0.197, ivory],
      [1.14, 0.206, 0.159, ivory],
      [1.481, 0.286, 0.176, ivory],
      [1.555, 0.085, 0.093, ivory]
    ],
    36,
    fold
  )
  for (let i = 0; i < 4; i++) {
    const y = 1.12 + i * 0.08
    rings(
      0,
      0,
      [
        [y, 0.249, 0.184, i === 0 ? purple : ivory, 0.61],
        [y + 0.055, 0.267, 0.209, i === 0 ? purple : ivory],
        [y + 0.11, 0.248, 0.19, ivory]
      ],
      22,
      a => [1, 0.157 * sin(a) - 0.195 * cos(a) ** 2, 1]
    )
  }
  bar([0.207, 1.548, 0], [0.163, 0.516, 0.205], 0.087, 0.063, ivory, 10)
  bar([0.22, 1.545, 0.082], [0.17, 0.498, 0.27], 0.034, 0.021, purple)
  ball(0.217, 1.469, 0.124, 0.035, 0.035, 0.013, gold)
  bar([0.222, 1.428, 0], [0.285, 1.104, 0.081], 0.088, 0.066, ivory)
  bar([0.285, 1.104, 0.081], [0.094, 1.232, 0.2], 0.054, 0.039, complexions[0])
  ball(0.094, 1.232, 0.2, 0.066, 0.046, 0.047, complexions[0])
  return finish()
}

export function salutingArm() {
  const { bar, ball, finish } = tailor()
  bar([0, 0, 0], [-0.29, 0.05, 0.061], 0.096, 0.079, ivory)
  bar([-0.29, 0.05, 0.061], [-0.31, 0.304, 0.134], 0.055, 0.036, complexions[0])
  ball(-0.31, 0.344, 0.141, 0.049, 0.081, 0.031, complexions[0])
  return finish()
}

export function leg() {
  const { rings, ball, finish } = tailor()
  rings(0, 0, [
    [-0.828, 0.056, 0.062, leather],
    [-0.713, 0.062, 0.068, bronze],
    [-0.69, 0.061, 0.062, leather],
    [-0.58, 0.063, 0.066, complexions[1]],
    [-0.42, 0.083, 0.086, complexions[1]],
    [-0.33, 0.071, 0.079, complexions[1]],
    [0, 0.104, 0.097, red]
  ])
  ball(0, -0.849, 0.068, 0.07, 0.065, 0.152, leather)
  ball(0, -0.883, 0.064, 0.073, 0.031, 0.155, shadow)
  return finish()
}
