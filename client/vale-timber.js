import { MID } from './lido-batch.js'
import { dormer, tileRoof } from './vale-roofs.js'

const { sin, cos, hypot } = Math
const lime = [0xfffced, 0xffd597, 0xf19b7b, 0xffebb9, 0xe1ded2, 0xffbb72, 0xe6d4b5]
const oak = 0x563326
const sapwood = 0x966443

// Each blackened joint stands proud of the lime. Only the outer face and
// the thin return are visible. The cut ends disappear inside the plates.
export function framing(b, f) {
  return (x0, y0, x1, y1, width, z = 0.055, paint = oak, detail = width < 0.16 ? MID : 0) => {
    const r = (0.5 * width) / hypot(y1 - y0, x1 - x0)
    const dx = (y1 - y0) * r
    const dy = (x0 - x1) * r
    const cut = (x, y, v) => [
      [...f(x - dx, y - dy, z), 0, v, 0.84],
      [...f(x + dx, y + dy, z), 1, v, 1],
      [...f(x + dx, y + dy, 0), 1, v, 0.41]
    ]
    b.sheet([cut(x0, y0, 0), cut(x1, y1, 1)], paint, 'trim', detail)
  }
}

// Mullioned lights sit in a dark rebate. Size the leaded diamonds in
// metres, so narrow lights and a broad solar window share the same glass.
export function casement(b, f, x, y, r, h, seed, oriel = false) {
  const frame = framing(b, f)
  const z = oriel ? 0.47 : 0.058
  const low = y - 0.075
  const high = y + h + 0.075
  const left = x - r
  const right = x + r
  const lights = Math.max(2, Math.round((2 * r) / 0.52))
  const colour = sin(seed) > 0.75 ? 0x8c989d : sin(seed) < -0.88 ? 0xf7c389 : 0x5d757d
  const pane = (a, c, d, e, w) =>
    b.face(
      [f(a, y, d), f(c, y, e), f(c, y + h, e), f(a, y + h, d)],
      colour,
      'glass',
      [0, 0, w * 1.17, h * 1.17],
      0.23,
      0.91
    )
  pane(left, right, z, z, r * 2)
  for (let i = 0; i <= lights; i++) {
    const u = left + (2 * r * i) / lights
    const post = i === 0 || i === lights
    frame(u, low, u, high, post ? 0.13 : 0.076, z + 0.038, post ? oak : 0x896047, post ? 0 : MID)
  }
  if (h > 1.52) frame(left, y + h * 0.71, right, y + h * 0.71, 0.076, z + 0.036, oak, MID)
  for (const v of [low, high]) frame(left - 0.13, v, right + 0.13, v, 0.146, z + 0.081, 0x754531)
  if (!oriel) return
  for (const u of [left, right]) {
    pane(u, u, 0, z, z)
    b.beam(f(u, low - 0.52), f(u, low, z), 0.082, 0.117, oak, 4)
  }
  for (const v of [low - 0.068, high + 0.068])
    b.face(
      [f(left - 0.12, v), f(right + 0.12, v), f(right + 0.12, v, z + 0.08), f(left - 0.12, v, z + 0.08)],
      oak
    )
}

function bayWall(b, f, half, base, height, wash, bays, seed, lead) {
  const frame = framing(b, f)
  const pitch = (2 * half) / bays
  const top = base + height
  const course = (h, light) =>
    Array.from({ length: 2 * bays + 1 }, (_, i) => {
      const x = -half + i * pitch * 0.5
      const q = (i % 2 ? 1.12 : 0.89) + 0.092 * sin(seed + i * 31 + h)
      return [...f(x, h), (x + seed) / 3.7, h / 3.7, light * q]
    })
  b.sheet(
    [course(base, 0.61), course(base + 0.46, 0.99), course(top - 0.47, 1.11), course(top, 0.47)],
    wash,
    'walls'
  )
  frame(-half, base + 0.086, half, base + 0.086, 0.22, 0.11)
  frame(-half, top - 0.08, half, top - 0.08, 0.19, 0.088)
  for (let i = 0; i <= bays; i++) {
    const u = -half + i * pitch
    const jitter = i === 0 ? 0.09 : i === bays ? -0.09 : sin(seed + i) * 0.16
    frame(u + jitter, base, u + jitter * 0.68, top, 0.207, 0.074)
    if (i === bays) continue
    const x = u + pitch / 2
    const k = seed + i * 3.7
    const wide = lead && sin(k) > -0.32
    const r = Math.min(wide ? 1.45 : 0.86, pitch * (wide ? 0.32 : 0.216))
    const sill = base + 0.88 + 0.083 * sin(k * 2)
    const h = Math.min(height - 1.43, 1.58 + 0.18 * cos(k))
    if (bays > 1 && sin(k) < (lead ? -0.84 : 0.52)) {
      for (const d of [-1, 1])
        frame(
          x + d * (pitch / 2 - 0.1),
          base + 0.12,
          x - d * (pitch / 2 - 0.1),
          top - 0.12,
          0.171,
          d < 0 ? 0.059 : 0.068
        )
      continue
    }
    casement(b, f, x, sill, r, h, k, wide && cos(k) > 0.33)
    if (!lead) continue
    if (cos(seed) > 0) {
      // Close studding above and below the window.
      for (let j = -2; j <= 2; j++) {
        const post = x + j * pitch * 0.17
        if (Math.abs(post - x) > r + 0.08) frame(post, base, post + 0.036, top, 0.134)
        else {
          frame(post, base, post, sill, 0.134)
          frame(post, sill + h, post, top, 0.134)
        }
      }
    } else {
      for (const d of [-1, 1]) {
        const foot = x + d * (pitch / 2 - 0.104)
        frame(foot, base + 0.12, x + d * (r + 0.14), sill + h - 0.12, 0.17)
        frame(foot, top - 0.12, x + d * r, sill + h + 0.09, 0.145, 0.048)
      }
    }
  }
}

function gable(b, f, half, y, rise, wash, seed) {
  const frame = framing(b, f)
  b.face(
    [f(-half, y), f(half, y), f(0, y + rise)],
    wash,
    'walls',
    [0, 0, half / 1.8, 0, half / 3.6, rise / 3.6],
    1.2,
    0.52
  )
  frame(-half, y, half, y, 0.21, 0.104)
  const dark = rise > 2.72
  if (dark) {
    const r = Math.min(half * 0.26, 0.74)
    casement(b, f, 0, y + 0.31, r, 1.02, seed)
  } else frame(0, y, 0, y + rise - 0.11, 0.18)
  for (const s of [-1, 1]) {
    frame(s * half, y - 0.04, 0, y + rise, 0.18)
    if (dark || seed > 0) {
      for (const u of [0.36, 0.61]) frame(s * half * u, y, s * half * u, y + rise * (1 - u), 0.148)
    } else frame(s * half, y, 0, y + rise * 0.46, 0.14)
  }
}

// Front jetties, shaped joist ends and a second smaller oversail on the
// upper storey. A shared masonry undercroft can carry two narrower homes.
export function timberHouse(b, f, yaw, half, front, floors, side, shop, style, vary, walk = false) {
  const paired = style > 0.06
  const depth = vary()
  const split = (depth - 0.5) * 0.37 * half
  const ends = paired ? [-half, split, half] : [-half, half]
  const hipped = style < -0.76
  const jetty = walk ? 1.61 : shop ? 0.32 : 0.61 + depth * 0.38
  let partyTop = 4
  for (let i = 0; i + 1 < ends.length; i++) {
    const seed = f(ends[i], 0)[0] * 1.813 + f(ends[i], 0)[2] * 0.57
    const wash = lime[Math.floor(vary() * lime.length)]
    const levels = paired && i === (side > 0 ? 0 : 1) ? (floors === 2 ? 1 : 2) : floors
    const height = 2.97 + 0.56 * vary()
    const eave = 4 + levels * height
    const tiles = [0xdfcaad, 0xbaad9b, 0xd99873, 0xa38373][Math.floor(vary() * 4)]
    const outer = 0.49 + 0.31 * vary()
    const across = paired ? 1 : hipped ? 3 : 2
    const over = 0.24 + 0.15 * vary()
    for (let j = 0; j < levels; j++) {
      const bottom = 4 + j * height
      const reach = jetty + (paired && i === 0 ? 0.4 : 0) + j * over
      const left = ends[i] - (i ? 0 : outer + 0.17 * j)
      const right = ends[i + 1] + (i + 2 < ends.length ? 0 : outer + 0.17 * j)
      const centre = (left + right) / 2
      const w = (right - left) / 2
      const d = front + reach / 2
      const g = (u, h, z = 0) => f(centre + u, h, reach / 2 + z)
      const street = (u, h, z = 0) => g(u, h, d + z)
      b.box(g(0, bottom), 2 * w + 0.15, 0.246, 2 * d + 0.15, oak, yaw)
      bayWall(b, street, w, bottom, height, wash, across, seed + j, true)
      b.face(
        [g(-w, bottom, -d), g(w, bottom, -d), g(w, bottom + height, -d), g(-w, bottom + height, -d)],
        wash,
        'walls',
        null,
        0.66,
        0.84
      )
      for (const s of [-1, 1]) {
        const end = (u, h, z = 0) => g(s * (w + z), h, -s * u)
        const outerWall = !paired || s === (i === 0 ? -1 : 1)
        if (outerWall) {
          bayWall(b, end, d, bottom, height, wash, 2, seed - j * 2.4, s === side)
          if (s === side && !j) {
            for (const k of [-1, 0, 1]) {
              const u = k * 3.31 + (s * reach) / 2
              b.beam(end(u, 3.04, -outer), end(u, 3.87, -0.03), 0.116, 0.18, oak, 4)
              b.beam(end(u, 3.8, -outer), end(u, 3.8, 0.095), 0.144, 0.153, sapwood, 4, 'trim', MID)
            }
          }
        } else if (bottom + height > partyTop) {
          // The further-projecting wing supplies the shared return up to
          // its eaves. Only the taller neighbour needs to continue it.
          const base = Math.max(partyTop, bottom)
          partyTop = bottom + height
          b.face(
            [end(-d, base), end(d, base), end(d, partyTop), end(-d, partyTop)],
            wash,
            'walls',
            null,
            0.61,
            0.86
          )
        }
        if (j + 1 === levels && !paired && !hipped) gable(b, end, d, eave, d * 0.81, wash, seed)
      }
      const span = Math.ceil((2 * w) / 0.69)
      for (let k = 0; k <= span; k++) {
        const x = (w - 0.21) * ((2 * k) / span - 1)
        const start = j ? over : reach
        b.beam(
          street(x, bottom - 0.22, -start),
          street(x, bottom - 0.17, 0.12),
          0.149,
          0.124,
          sapwood,
          4,
          'trim',
          MID
        )
      }
      if (j + 1 < levels) continue
      if (paired) {
        const rise = w * (0.88 + 0.31 * vary())
        for (const s of [-1, 1]) gable(b, (u, h, z = 0) => g(u, h, s * (d + z)), w, eave, rise, wash, seed)
        tileRoof(b, g, w, d, eave, rise, tiles, 0, 0.09)
      } else {
        const roof = (u, h, z) => g(z, h, u)
        const rise = d * (hipped ? 0.92 : 0.81)
        tileRoof(b, roof, d, w, eave, rise, tiles, hipped ? d + 0.39 : 0)
        if (!hipped) {
          const x = 0.32 * w
          dormer(b, g, x, eave + 0.48, d - (0.48 * d) / rise, rise / d, 0.91, tiles, wash)
          if (depth > 0.57) dormer(b, g, -x, eave + 0.48, d - (0.48 * d) / rise, rise / d, 0.82, tiles, wash)
        }
        const x = hipped ? 0 : -w * 0.65
        b.box(g(x, eave + rise + 0.06, -0.64), 0.91, 2.58, 0.84, 0xd0a884, yaw, 'ashlar')
        b.box(g(x, eave + rise + 1.31, -0.64), 1.13, 0.171, 0.99, 0x92432e, yaw)
      }
    }
  }
}
