import { tailor, iron, shadow, bronze, gold, red } from './tailor.js'

const { sin, cos, PI } = Math

// Dimensions are relative to the Meridian head joint. The top band is
// raised over the eyes and rolls into the lower rear of the helmet.
export function galea(small = false) {
  const { vertex, faces, rings, bar, ball, finish } = tailor(0.105, 2.5)
  rings(
    0,
    0.009,
    [
      [0.109, 0.102, 0.126, shadow, 0.38],
      [0.114, 0.108, 0.131, gold, 0.76],
      [0.121, 0.109, 0.132, bronze],
      [0.127, 0.106, 0.129, gold],
      [0.134, 0.101, 0.123, iron, 0.33],
      [0.162, 0.099, 0.117, iron],
      [0.197, 0.085, 0.103, iron],
      [0.223, 0.065, 0.079, iron],
      [0.239, 0.029, 0.044, iron, 0.83],
      [0.244, 0, 0, bronze]
    ].filter((_, j) => !small || (j !== 1 && j !== 3 && j !== 5 && j !== 8)),
    small ? 8 : 18,
    (a, j) => {
      const rear = (1 - cos(a)) * 0.5
      return [1, -(0.006 + 0.084 * rear ** 2) * Math.max(0, 1 - j * (small ? 0.22 : 0.139)), 1]
    }
  )
  // A rolled brass rim, with a flared nape guard instead of a separate
  // disc behind the head. It slopes away from the neck and catches the sun.
  const nape = [
    [0.091, 0.097, 0.126, iron, 0.87],
    [0.032, 0.099, 0.128, iron, 0.78],
    [0.013, 0.109, 0.135, iron, 0.57],
    [-0.013, 0.132, 0.186, iron, 1],
    [-0.016, 0.134, 0.19, gold, 1],
    [-0.021, 0.134, 0.19, bronze, 0.73]
  ].filter((_, j) => !small || (j !== 1 && j !== 4))
  for (let i = 0; i <= 12; i += small ? 2 : 1) {
    const a = PI * (0.44 + (1.12 * i) / 12)
    const lift = 0.041 * (1 + cos(a))
    for (const [j, [y, x, z, c, shade]] of nape.entries()) {
      const p = vertex(x * sin(a), y + lift, z * cos(a) + 0.005, c, shade)
      const q = p - nape.length
      if (i && j) faces.push(q - 1, q, p, q - 1, p, p - 1)
    }
  }
  // Folded brow reinforcement stands clear of the embossed front band.
  for (let i = -6; i <= 6; i += small ? 3 : 1) {
    const a = 0.178 * i
    const z = 0.13 * cos(a),
      y = 0.161 - 0.014 * sin(a) ** 2
    const p = vertex(0.105 * sin(a), y - 0.012, z - 0.002, shadow)
    vertex(0.114 * sin(a), y - 0.004, z + 0.033, iron, 0.57)
    vertex(0.114 * sin(a), y + 0.003, z + 0.033, iron)
    vertex(0.1 * sin(a), y + 0.003, z - 0.006, iron, 0.92)
    if (i > -6)
      for (let j = 1; j < 4; j++) faces.push(p + j - 5, p + j - 4, p + j, p + j - 5, p + j, p + j - 1)
  }
  // Pairs of hinged cheek plates wrap back to the ears. Both edges
  // taper at the jaw, leaving an open arc around the mouth and eyes.
  const jaw = [
    [0.116, 0.067, 0.105, 0.103, 0.017],
    [0.094, 0.07, 0.098, 0.104, 0.013],
    [0.074, 0.066, 0.102, 0.105, 0.014],
    [0.054, 0.046, 0.118, 0.1, 0.017],
    [0.039, 0.042, 0.119, 0.094, 0.018],
    [0.022, 0.039, 0.115, 0.086, 0.021],
    [0.006, 0.025, 0.12, 0.08, 0.036],
    [-0.007, 0.021, 0.113, 0.068, 0.058],
    [-0.017, 0.029, 0.099, 0.056, 0.073]
  ]
  for (const side of [-1, 1]) {
    const bevel = small ? [0, 0.51, 1] : [0, 0.064, 0.13, 0.51, 0.92, 1]
    for (let i = 0; i < jaw.length; i += small ? 2 : 1) {
      const [y, fx, fz, tx, tz] = jaw[i]
      for (const [j, t] of bevel.entries()) {
        const roll = sin(PI * t)
        const x = fx + (tx - fx) * t + 0.019 * roll
        const z = fz + (tz - fz) * t + 0.006 * roll
        const edge = j === 0 || j === 5
        const trim = j === 1 || i === jaw.length - 1
        const c = small ? (edge ? gold : iron) : edge ? bronze : trim ? gold : iron
        const p = vertex(side * x, y, z + (j === 1 ? 0.004 : 0), c, j === 0 ? 0.54 : j === 2 ? 0.58 : 1)
        const q = p - bevel.length
        if (i && j) faces.push(q - 1, q, p, q - 1, p, p - 1)
      }
    }
    if (small) continue
    bar([side * 0.074, 0.108, 0.101], [side * 0.099, 0.103, 0.048], 0.009, 0.009, gold, 6)
    for (const [x, y, z, r] of [
      [0.079, 0.052, 0.093, 0.012],
      [0.052, 0.003, 0.109, 0.008],
      [0.071, 0.116, 0.11, 0.007]
    ]) {
      ball(side * x, y, z, r, r, 0.008, bronze, 5)
      ball(side * (x + 0.001), y, z + 0.005, 0.58 * r, 0.58 * r, 0.006, gold, 5)
    }
    bar([side * 0.049, -0.009, 0.088], [0, -0.018, 0.068], 0.007, 0.006, shadow, 5)
  }
  if (!small)
    rings(
      0,
      0.008,
      [
        [0.233, 0.034, 0.033, bronze],
        [0.246, 0.026, 0.025, gold],
        [0.252, 0.004, 0.006, bronze]
      ],
      8
    )
  return finish()
}

// Centurions wore a transverse crest. A separate batch keeps the brush
// completely out of the silhouettes and triangle count of ordinary guards.
export function crista(small = false) {
  const { bar, vertex, faces, finish } = tailor(0.31, 3.64)
  bar([0, 0.24, 0.008], [0, 0.287, 0.008], 0.018, 0.013, bronze, 8)
  for (let i = -24; i <= 24; i += small ? 6 : 1) {
    const a = i * 0.052
    const tip = 0.252 + 0.006 * sin(i * 45) + 0.004 * sin(i * 7.3)
    const tuft = sin(9.45 * i)
    for (const [j, [r, d, c, shade]] of [
      [0.122, 0.02, bronze, 0.48],
      [0.145, 0.026, gold, 1],
      [0.147, 0.022, red, 0.34],
      [0.226, 0.031, red, 0.83 + 0.21 * tuft],
      [tip, 0.029 + 0.002 * tuft, 0xbd2928, 1 + 0.18 * tuft]
    ].entries()) {
      const x = r * sin(a),
        y = 0.141 + r * cos(a),
        z = 0.008 + 0.003 * tuft
      const p = vertex(x, y, z - d, c, shade)
      vertex(x, y, z + d, c, shade)
      if (i === -24) continue
      if (j === 0 || j === 4) faces.push(p - 10, p - 9, p, p - 9, p + 1, p)
      if (j) for (const q of [p, p + 1]) faces.push(q - 12, q - 10, q, q - 12, q, q - 2)
    }
  }
  return finish()
}
