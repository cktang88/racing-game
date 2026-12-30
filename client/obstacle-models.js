import * as T from 'three'
import { finishBuild } from './build-steps.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { paintUV } from './obstacle-surfaces.js'
import { cargoModels, cargoUV } from './obstacle-cargo.js'

// Batch all of a prop's surfaces into a single indexed mesh. Keep analytic
// normals on the lathed parts, including both vertices along the UV seam.
const forms = new Map()
class Body {
  constructor(detail) {
    this.detail = detail
    this.p = []
    this.n = []
    this.uv = []
    this.color = []
    this.index = []
  }
  vertex(x, y, z, nx, ny, nz, tile, u, v, shade) {
    this.p.push(x, y, z)
    this.n.push(nx, ny, nz)
    this.color.push(shade, shade, shade)
    if (typeof tile === 'number') cargoUV(this.uv, tile, u, v)
    else paintUV(this.uv, tile, u, v)
  }
  // Radial profile ordered from floor to rim. Each row holds radius, height,
  // optional baked cavity lighting and an optional vertical UV coordinate.
  spin(tile, x, y, z, rows, sides, angle = 0) {
    const count = this.detail ? sides : Math.max(10, Math.round(sides * 0.42))
    const start = this.p.length / 3
    for (let j = 0; j < rows.length; j++) {
      const [r, h, ao = 1, v = j / (rows.length - 1)] = rows[j]
      const prev = rows[Math.max(0, j - 1)],
        next = rows[Math.min(rows.length - 1, j + 1)]
      const dr = next[0] - prev[0],
        dh = next[1] - prev[1],
        len = Math.hypot(dr, dh) || 1
      for (let i = 0; i <= count; i++) {
        const u = i / count,
          a = angle + (u - 0.5) * Math.PI * 2
        const s = Math.sin(a),
          c = Math.cos(a)
        this.vertex(x + r * s, y + h, z + r * c, (s * dh) / len, -dr / len, (c * dh) / len, tile, u, v, ao)
        if (i === count || j === rows.length - 1) continue
        const k = start + j * (count + 1) + i
        this.index.push(k, k + 1, k + count + 1, k + 1, k + count + 2, k + count + 1)
      }
    }
  }
  lid(tile, y, r) {
    const n = this.detail ? 40 : 17
    const k = this.p.length / 3
    this.vertex(0, y, 0, 0, 1, 0, tile, 0.5, 0.5, 1)
    for (let i = 0; i <= n; i++) {
      const angle = (i / n) * Math.PI * 2
      const s = Math.sin(angle),
        c = Math.cos(angle)
      this.vertex(r * s, y, r * c, 0, 1, 0, tile, 0.5 - 0.5 * s, 0.5 - 0.5 * c, 1)
      if (i) this.index.push(k, k + i, k + i + 1)
    }
  }
  box(tile, x, y, z, w, h, d, bevel = 0, rotationX = 0, shade = 1) {
    const round = this.detail && bevel >= 0.006
    const key = [w, h, d, round ? bevel : 0].join(',')
    let shape = forms.get(key)
    if (!shape) {
      shape = round ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new T.BoxGeometry(w, h, d)
      forms.set(key, shape)
    }
    const { position: p, normal: n, uv } = shape.attributes
    const first = this.p.length / 3
    for (let i = 0; i < p.count; i++) {
      const front = i >= (p.count * 2) / 3
      const face = tile === 'slat' && !front ? 'orange' : tile
      this.vertex(
        p.getX(i),
        p.getY(i),
        p.getZ(i),
        n.getX(i),
        n.getY(i),
        n.getZ(i),
        face,
        uv.getX(i),
        uv.getY(i),
        shade
      )
    }
    if (rotationX) {
      const s = Math.sin(rotationX),
        c = Math.cos(rotationX)
      for (let i = first * 3; i < this.p.length; i += 3) {
        for (const vectors of [this.p, this.n]) {
          const vy = vectors[i + 1],
            vz = vectors[i + 2]
          vectors[i + 1] = c * vy - s * vz
          vectors[i + 2] = s * vy + c * vz
        }
      }
    }
    for (let i = first * 3; i < this.p.length; i += 3) {
      this.p[i] += x
      this.p[i + 1] += y
      this.p[i + 2] += z
    }
    if (shape.index) for (const i of shape.index.array) this.index.push(first + i)
    else for (let i = 0; i < p.count; i++) this.index.push(first + i)
  }
  merge(body) {
    const start = this.p.length / 3
    for (const key of ['p', 'n', 'color', 'uv']) this[key].push(...body[key])
    for (const i of body.index) this.index.push(i + start)
  }
  geometry(x = 0, y = 0, z = 0) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('color', new T.Float32BufferAttribute(this.color, 3))
    g.setIndex(this.index)
    g.translate(-x, -y, -z)
    g.computeBoundingSphere()
    return g
  }
}

function cone(m) {
  // Flexible orange jacket, hollow neck and a weighted square foot.
  m.box('rubber', 0, 0.041, 0, 0.558, 0.082, 0.558, 0.037)
  m.spin(
    'rubber',
    0,
    0,
    0,
    [
      [0.264, 0.071, 0.44],
      [0.246, 0.102, 0.8],
      [0.21, 0.113, 0.56]
    ],
    32
  )
  if (m.detail) {
    for (const dx of [-1, 1])
      for (const dz of [-1, 1]) {
        m.box('rubber', dx * 0.209, 0.083, dz * 0.21, 0.105, 0.014, 0.042, 0.006)
        m.box('amber', dx * 0.209, 0.092, dz * 0.21, 0.058, 0.009, 0.016, 0.003)
      }
  }
  const profile = m.detail
    ? [
        [0.218, 0.097, 0.64],
        [0.228, 0.108],
        [0.228, 0.132],
        [0.218, 0.143],
        [0.21, 0.145],
        [0.205, 0.157],
        [0.147, 0.39],
        [0.09, 0.625],
        [0.049, 0.794],
        [0.047, 0.827],
        [0.043, 0.84],
        [0.031, 0.84],
        [0.028, 0.83, 0.5],
        [0.038, 0.773, 0.08],
        [0.155, 0.138, 0.03],
        [0, 0.13, 0.04]
      ]
    : [
        [0.226, 0.098, 0.45],
        [0.218, 0.14],
        [0.042, 0.84],
        [0, 0.84, 0.4]
      ]
  for (const row of profile) row[3] = row[1] / 0.84
  m.spin('cone', 0, 0, 0, profile, 32)
}

function barrel(m) {
  const lower = m.detail
    ? [
        [0, 0.01, 0.27],
        [0.463, 0.01, 0.52],
        [0.502, 0.025, 0.72],
        [0.507, 0.048],
        [0.507, 0.06],
        [0.5, 0.065, 0.55],
        [0.506, 0.073],
        [0.506, 0.094],
        [0.488, 0.11],
        [0.446, 0.113, 0.6],
        [0.422, 0.126, 0.46]
      ]
    : [
        [0.48, 0.01, 0.34],
        [0.51, 0.08],
        [0.42, 0.12]
      ]
  m.spin('rubber', 0, 0, 0, lower, 40)
  const body = m.detail
    ? [
        [0.41, 0.104, 0.44],
        [0.428, 0.122],
        [0.43, 0.151],
        [0.423, 0.164],
        [0.407, 0.178],
        [0.405, 0.197],
        [0.387, 0.42],
        [0.389, 0.432],
        [0.405, 0.442],
        [0.407, 0.472],
        [0.398, 0.484],
        [0.39, 0.49],
        [0.383, 0.54],
        [0.382, 0.605],
        [0.393, 0.615],
        [0.397, 0.646],
        [0.387, 0.658],
        [0.374, 0.666],
        [0.356, 0.891],
        [0.355, 0.915],
        [0.372, 0.928],
        [0.375, 0.96],
        [0.372, 0.991],
        [0.365, 1.008],
        [0.338, 1.011],
        [0.33, 1.003],
        [0.325, 0.987, 0.62],
        [0.315, 0.981, 0.85],
        [0.26, 0.982],
        [0.252, 0.985],
        [0.237, 0.996],
        [0.227, 0.996]
      ]
    : [
        [0.425, 0.103, 0.42],
        [0.406, 0.428],
        [0.4, 0.64],
        [0.353, 0.914],
        [0.374, 0.994],
        [0.32, 1.003],
        [0.23, 0.996]
      ]
  for (const row of body) row[3] = row[1] / 1.1
  m.spin('drum', 0, 0, 0, body, 40)
  m.lid('red', 0.996, 0.231)
  for (const side of [-1, 1]) m.box('red', side * 0.117, 1.027, 0, 0.052, 0.093, 0.089, 0.013)
  m.box('red', 0, 1.073, 0, 0.286, 0.052, 0.085, 0.018)
  if (m.detail) {
    // Recessed filler, screw cap and a second vent on the opposite side.
    for (const side of [-1, 1]) {
      m.spin(
        'red',
        side * 0.142,
        0.995,
        side * 0.138,
        [
          [0.069, 0, 0.5],
          [0.063, 0.022],
          [0.054, 0.028],
          [0.046, 0.028, 0.55]
        ],
        20
      )
      m.spin(
        'iron',
        side * 0.142,
        1.012,
        side * 0.138,
        [
          [0.049, 0],
          [0.048, 0.024],
          [0.04, 0.029],
          [0, 0.029]
        ],
        10
      )
      m.box('chrome', side * 0.142, 1.045, side * 0.138, 0.053, 0.009, 0.013, 0.003)
    }
  }
}

function stack(m) {
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const x = sx * 0.532,
        z = sz * 0.532
      for (let i = 0; i < 4; i++) {
        const base = i * 0.358
        const phase = 0.11 * (sx * sz + i)
        const profile = m.detail
          ? [
              [0.452, 0.012, 0.21, 0],
              [0.501, 0.027, 0.85, 0.04],
              [0.525, 0.056, 1, 0.13],
              [0.531, 0.109, 1, 0.28],
              [0.531, 0.256, 1, 0.72],
              [0.525, 0.304, 1, 0.87],
              [0.501, 0.34, 0.8, 0.96],
              [0.452, 0.354, 0.44, 1]
            ]
          : [
              [0.457, 0.008, 0.24],
              [0.528, 0.055],
              [0.528, 0.306],
              [0.457, 0.354, 0.34]
            ]
        m.spin('tread', x, base, z, profile, 26, phase)
        if (i === 3) {
          m.spin(
            'sidewall',
            x,
            base,
            z,
            [
              [0.502, 0.338, 0.8, 0],
              [0.458, 0.36, 1, 0.16],
              [0.411, 0.365, 1, 0.41],
              [0.397, 0.361, 0.96, 0.52],
              [0.352, 0.361, 1, 0.85],
              [0.312, 0.351, 0.57, 0.96],
              [0.299, 0.324, 0.37, 1],
              [0.299, 0.209, 0.12, 1],
              [0.313, -0.31, 0.06, 1],
              [0, -0.31, 0.02, 1]
            ],
            26,
            phase
          )
        }
      }
    }
  // Belt spanning the four stacks. Quarter arcs and straight spans keep
  // the hazard tape taut against the rubber. Slight overhangs catch light.
  for (const y of [0.355, 1.063]) {
    const steps = m.detail ? 8 : 4
    for (let corner = 0; corner < 4; corner++) {
      const start = m.p.length / 3
      const base = (corner * Math.PI) / 2
      const dirX = Math.sin(base),
        dirZ = Math.cos(base)
      for (let i = 0; i <= steps + 1; i++) {
        const f = i === 0 ? 0 : (i - 1) / steps
        const a = base + (f * Math.PI) / 2
        const nX = Math.sin(a),
          nZ = Math.cos(a)
        const sign = i === 0 ? -1 : 1
        const cx = 0.532 * (dirX + sign * dirZ),
          cz = 0.532 * (dirZ - sign * dirX)
        const u = i === 0 ? 0 : 0.56 + 0.44 * f
        for (const side of [-1, 1]) {
          m.vertex(
            cx + nX * 0.542,
            y + side * 0.087,
            cz + nZ * 0.542,
            nX,
            0,
            nZ,
            'warning',
            u,
            (side + 1) / 2,
            1
          )
        }
        if (i > 0) {
          const k = start + 2 * i
          m.index.push(k - 2, k, k - 1, k, k + 1, k - 1)
        }
      }
    }
  }
  for (const side of [-1, 1]) {
    // Heavy ratchet straps loaded over each row of tyres.
    m.box('strap', 0.532 * side, 1.439, 0, 0.104, 0.019, 2.158, 0.008)
    for (const face of [-1, 1]) {
      m.box('strap', 0.532 * side, 0.74, face * 1.079, 0.104, 1.413, 0.016, 0.007)
      if (m.detail) {
        m.box('iron', 0.532 * side, 0.697, face * 1.094, 0.146, 0.165, 0.034, 0.012)
        m.box('strap', 0.532 * side, 0.7, face * 1.114, 0.099, 0.132, 0.011)
        m.box('chrome', 0.532 * side, 0.671, face * 1.131, 0.122, 0.025, 0.025, 0.008)
        m.box('chrome', 0.532 * side, 0.754, face * 1.131, 0.122, 0.024, 0.026, 0.008)
      }
    }
  }
}

function highwaySlat(rail, y) {
  rail.box('slat', 0, y, 0.065, 2.38, 0.262, 0.099, 0.016)
  if (rail.detail) {
    for (const side of [-1, 1]) {
      const x = 0.87 * side
      rail.box('iron', x, y, 0.117, 0.078, 0.078, 0.013, 0.006)
      rail.box('chrome', x, y, 0.132, 0.053, 0.049, 0.015, 0.006)
      rail.box('amber', 1.13 * side, y, 0.119, 0.039, 0.17, 0.009, 0.004)
    }
  }
}
function highwayFoot(leg, x) {
  leg.box('iron', x, 0.542, -0.039, 0.116, 1.062, 0.104, 0.016)
  leg.box('rubber', x, 0.045, 0, 0.267, 0.089, 0.76, 0.032)
  leg.box('orange', x, 0.13, -0.04, 0.177, 0.096, 0.142, 0.016)
  if (leg.detail) {
    leg.box('chrome', x, 0.26, -0.166, 0.059, 0.467, 0.047, 0.008, 0.63)
    leg.box('iron', x, 0.099, -0.302, 0.133, 0.054, 0.132, 0.012)
    for (const z of [-0.331, 0.331]) leg.box('strap', x, 0.091, z, 0.19, 0.013, 0.031)
  }
}

// Slats and feet share their launch centres and support extents with
// the timber hurdle. The same five pieces are thrown in the same order.
function barricade(m, pieces, slat = highwaySlat, foot = highwayFoot) {
  function finish(body, x, y, z, w, h, d) {
    m.merge(body)
    if (m.detail) pieces.push({ geometry: body.geometry(x, y, z), x, y, z, w, h, d })
  }
  for (let i = 0; i < 3; i++) {
    const y = 0.357 + i * 0.299
    const rail = new Body(m.detail)
    slat(rail, y, i)
    finish(rail, 0, y, 0.065, 1.19, 0.131, 0.063)
  }
  for (const side of [-1, 1]) {
    const leg = new Body(m.detail)
    const x = 0.87 * side
    foot(leg, x)
    finish(leg, x, 0.49, -0.039, 0.14, 0.526, 0.38)
  }
}

// Grid restarts can immediately follow disposal. Reuse any CPU geometry
// still alive, without retaining a race or sharing GPU disposal ownership.
const previous = new Map()
export function buildModels(setting) {
  return finishBuild(obstacleModelSteps(setting))
}

export function* obstacleModelSteps(setting = null) {
  const result = {}
  const source = previous.get(setting)?.deref()
  if (source) {
    for (const [type, model] of Object.entries(source)) {
      result[type] = {
        near: model.near.clone(),
        far: model.far.clone(),
        pivot: model.pivot,
        pieces: model.pieces.map(p => ({ ...p, geometry: p.geometry.clone() }))
      }
      yield
    }
  } else {
    const models = setting ? cargoModels(setting, barricade) : { cone, barrel, tire: stack, break: barricade }
    for (const [type, build] of Object.entries(models)) {
      const near = new Body(true),
        far = new Body(false),
        pieces = []
      build(near, pieces)
      yield
      build(far, pieces)
      const pivot = type === 'cone' ? 0.235 : type === 'barrel' ? 0.455 : 0
      result[type] = { near: near.geometry(0, pivot), far: far.geometry(0, pivot), pivot, pieces }
      yield
    }
    for (const shape of forms.values()) shape.dispose()
    forms.clear()
  }
  // A replacement grid can start after any yield. Never cache a partial set.
  if (typeof WeakRef !== 'undefined') previous.set(setting, new WeakRef(result))
  return result
}
