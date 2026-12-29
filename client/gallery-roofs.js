import { panel } from './trackside-print.js'

const { sin, PI } = Math
const ivory = 0xead5a8,
  red = 0x8c2522,
  bronze = 0x80512c
const gold = 0xc69649,
  carbon = 0x33271f,
  beam = 0x79442d
const stone = panel(7),
  linen = panel(4)

// The velarium hangs between timber masts. Rope stays and the bronze
// rings hanging from their ends pick out the scalloped linen against sky.
export function velarium({ block, tube, face }, base) {
  const at = (x, y, z) => [x, base + y, z]
  // Repeat real 23 cm courses instead of stretching them the length of
  // the wall. The raised plinth reaches beneath the falling pavement.
  for (let i = -3; i <= 3; i++)
    block(i * 1.734, base * 0.5 - 0.61, -1.4, 1.734, base + 0.91, 2.836, ivory, 0.45, stone)
  for (const d of [0, 1]) {
    const z = d ? -2.72 : -0.029
    for (const x of d ? [-5.94, -2.01, 2.01, 5.94] : [-5.94, 5.94]) {
      const bottom = 0.61 * d
      block(x, base + bottom + 0.24, z, 0.36, 0.48, 0.33, 0xd7baa0, 0.58, stone)
      block(x, base + bottom + 0.51, z, 0.39, 0.09, 0.36, ivory, 0.74, stone)
      tube(at(x, bottom + 0.53, z), at(x, 4.31, z), 0.101, beam, 8)
      for (const h of [bottom + 0.72, 3.85, 4.18]) tube(at(x, h, z), at(x, h + 0.08, z), 0.137, bronze, 8)
      tube(at(x, 4.28, z), at(x, 4.43, z), 0.071, gold, 6)
    }
    tube(at(-5.97, 3.89, z), at(5.97, 3.89, z), 0.088, beam, 6)
  }
  for (const s of [-1, 1]) {
    tube(at(s * 5.94, 4.22, -2.72), at(s * 5.94, 3.91, -0.029), 0.024, bronze)
    tube(at(s * 5.94, 4.22, -0.029), at(s * 5.94, 3.91, -2.72), 0.024, bronze)
    for (const z of [-2.72, -0.029]) tube(at(s * 5.94, 3.04, z), at(s * 5.22, 3.88, z), 0.067, beam)
  }
  const sheet = (x, z) => {
    const fold = sin(x * PI * 3) ** 2
    const billow = sin(z * PI)
    return at(
      x * 12.22 - 6.11,
      3.985 - 0.31 * fold - 0.16 * billow + 0.02 * sin(36 * x + 1.7 * z),
      -2.858 + 3.02 * z
    )
  }
  for (let i = 0; i < 24; i++) {
    const start = i / 24,
      end = (i + 1) / 24
    for (let j = 0; j < 3; j++) {
      const u = j / 3,
        v = (j + 1) / 3
      const colour = i % 8 === 0 || i % 8 === 7 ? red : ivory
      face(
        [sheet(start, u), sheet(end, u), sheet(end, v), sheet(start, v)],
        colour,
        [0.71, 0.65, 0.91, 0.94],
        linen
      )
    }
    const a = sheet(start, 1),
      b = sheet(end, 1)
    const fold = ([x, y, z], t) => [x, y - 0.13 - 0.166 * sin(t * PI * 6) ** 2, z + 0.021 * sin(17 * t)]
    const c = fold(b, end)
    const d = fold(a, start)
    face([d, c, b, a], i % 4 === 0 ? gold : red, [0.67, 0.71, 0.9, 0.84], linen)
    if (i % 4 === 0) tube(d, [d[0], d[1] - 0.104, d[2]], 0.031, gold)
  }
}

// Exposed purlins, knee braces and a double pitch follow the market hall
// at Lagrasse. The mountain shelter uses the same joints under zinc sheets.
export function marketHall({ block, tube, face }, base, mountain) {
  const timber = mountain ? 0x996344 : beam
  const colour = mountain ? 0x2e6056 : 0xf3b893
  const eave = 3.48,
    ridge = mountain ? 4.06 : 4.5
  const mid = -1.34
  const at = (x, y, z) => [x, base + y, z]
  const bearer = (a, b, r = 0.082) => tube(a, b, r, timber, 4)
  for (const z of [-2.738, 0.018]) {
    for (const x of z < 0 ? [-5.97, -2, 2, 5.97] : [-5.97, 5.97]) {
      const bottom = z < 0 ? 0.58 : 0
      block(x, base + (bottom + 3.44) / 2, z, 0.18, 3.44 - bottom, 0.186, timber)
      for (const direction of [-1, 1]) {
        if (Math.abs(x + direction) > 6) continue
        bearer(at(x, 2.62, z), at(x + 0.88 * direction, 3.36, z), 0.105)
      }
      for (const h of [bottom + 0.17, 3.1]) block(x, base + h, z, 0.199, 0.063, 0.195, carbon)
    }
    block(0, base + 3.34, z, 12.28, 0.198, 0.181, timber)
  }
  block(0, base + ridge - 0.094, mid, 12.36, 0.183, 0.185, timber)
  for (const s of [-1, 1]) {
    const z = mid + 1.55 * s
    for (let i = 0; i < 9; i++) {
      const x = -6.08 + 1.52 * i
      bearer(at(x, ridge - 0.07, mid), at(x, eave - 0.08, z))
      if (i === 8) continue
      const w = x + 1.52
      const ao = (i % 3) * 0.045
      face(
        [at(x, eave, z), at(w, eave, z), at(w, ridge, mid), at(x, ridge, mid)],
        colour,
        [0.85 - ao, 0.73, 0.96, 1 - ao],
        panel(8, 0, 0.07, 0.94, 0.86)
      )
      face(
        [at(x, eave - 0.05, z), at(w, eave - 0.05, z), at(w, ridge - 0.05, mid), at(x, ridge - 0.05, mid)],
        timber,
        [0.69, 0.65, 0.49 - ao, 0.43],
        panel(6)
      )
    }
    block(0, base + eave - 0.035, z, 12.4, 0.177, 0.084, timber, 0.68)
    for (const x of [-6.08, 6.08]) {
      bearer(at(x, eave - 0.045, z), at(x, eave - 0.045, mid))
      face([at(x, eave, mid), at(x, eave, z), at(x, ridge, mid)], 0x885638, 0.84, panel(6))
    }
  }
  for (let i = -5; i <= 5; i++) {
    const x = i * 1.02
    const a = at(x - 0.155, 3.43, 0.28),
      b = at(x + 0.155, 3.43, 0.28)
    const length = mountain ? 0.24 : 0.359 + 0.044 * sin(5 * i)
    const point = at(x, 3.43 - length, 0.32)
    face([a, b, point], mountain ? (i % 2 ? 0x783b23 : ivory) : i % 2 ? red : gold, [0.48, 0.55, 0.94], linen)
  }
}
