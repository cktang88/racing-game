import { BufferAttribute, Uint16BufferAttribute } from 'three'
import { radius, range, tau, mix, tire, steel, silver } from './car-curves.js'

// The tyre carcass keeps the stock rotor atlas, spoke geometry and rim
// colour ranges. It has a deeper sidewall and rolls about a centred axle.
// The lug tops are the rolling envelope. Even at full lock no shoulder
// or tread block is allowed to protrude beyond the nominal radius.
export const wheelCentre = 0.155
const scale = 0.806
const inner = 0.293
const bead = scale * inner
function size(r, depth) {
  if (r <= inner) return r * scale
  return mix(bead, radius - depth, (r - inner) / (radius - inner))
}

export function trailWheel(g, m, traffic) {
  const points = g.attributes.position
  const depth = traffic === 'near' ? 0.008 : traffic ? 0 : 0.015
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      y = points.getY(i),
      z = points.getZ(i)
    const r = Math.hypot(y, z)
    const k = r ? size(r, depth) / r : 1
    let ax = x + wheelCentre
    // A rounded inside casing, visible through the wheel well at full
    // steering. The traffic profile has no separate shoulder rings.
    if (traffic && x < -0.303 && r > 0.35) ax += 0.033
    points.setXYZ(i, ax, y * k, z * k)
  }
  if (!depth) return g
  if (traffic) {
    // Only near rivals need a raised profile. A pair of broad shoulder
    // bars with a dark return keeps the tread visible at passing distance.
    for (let i = 0; i < 18; i++)
      for (const side of [-1, 1]) {
        const angle = (tau * (i + (side > 0 ? 0 : 0.5))) / 18
        const at = (x, d, r) => [side * x, r * Math.sin(angle + d), r * Math.cos(angle + d)]
        const face = (q, r) => [at(0.002, q + 0.064, r), at(0.114, q, r), at(0.141, q + 0.013, r - 0.018)]
        const a = face(0, radius),
          b = face(0.194, radius)
        m.patch('trim', [a, b], 0x23252b)
        m.patch('trim', [a, face(0, radius - 0.019)], tire)
      }
    return join(g, m)
  }
  // Asymmetric stagger at the shoulder, overlapping centre chevrons and
  // side lugs all have independent shadows. Combine with the wheel so
  // they cost no extra submissions and follow steering and wheel spin.
  const block = (a, s, outline, tint) => {
    const belt = outline.map(([x, q, r = radius]) => [s * x, r * Math.sin(a + q), r * Math.cos(a + q)])
    const lower = outline.map(([x, q, r = radius]) => [
      s * x,
      (r - 0.026) * Math.sin(a + q),
      (r - 0.026) * Math.cos(a + q)
    ])
    m.patch('trim', [belt.slice(1), belt.slice(1).map(() => belt[0])], tint)
    for (let j = 0; j < belt.length; j++) {
      const k = (j + 1) % belt.length
      m.patch(
        'trim',
        [
          [belt[j], belt[k]],
          [lower[j], lower[k]]
        ],
        tire
      )
    }
  }
  const n = 29
  for (let i = 0; i < n; i++)
    for (const s of [-1, 1]) {
      const a = (tau * (i + (s > 0 ? 0 : 0.45))) / n
      const e = i % 2 ? 0.076 : 0.082
      block(
        a,
        s,
        [
          [0.001, 0.043],
          [0.055, 0.011],
          [e - 0.01, 0.024],
          [e - 0.006, 0.122],
          [0.003, 0.169]
        ],
        0x23252b
      )
      block(
        a,
        s,
        [
          [e, 0.01],
          [0.118, -0.023, radius - 0.001],
          [0.146, -0.014, radius - 0.015],
          [0.144, i % 2 ? 0.102 : 0.09, radius - 0.015],
          [e + 0.011, 0.132]
        ],
        0x23252b
      )
      if (!(i % 2)) {
        // Raised rubber shoulder, tapering back into the sidewall.
        m.patch(
          'trim',
          [-0.009, 0.093].map(q => [
            [s * 0.144, 0.351 * Math.sin(a + q), 0.351 * Math.cos(a + q)],
            [s * 0.152, 0.335 * Math.sin(a + q), 0.335 * Math.cos(a + q)],
            [s * 0.157, 0.317 * Math.sin(a + q + 0.031), 0.317 * Math.cos(a + q + 0.031)]
          ]),
          tire
        )
      }
    }
  // Bead-lock ring. Reuse the forged finish and reserve the bright cap
  // for the six-sided outer bolts, clear of the custom spoke colours.
  const polar = (q, x, r) => [x, r * Math.sin(q), r * Math.cos(q)]
  m.patch(
    'trim',
    range(44, 0, tau).map(q => [
      polar(q, 0.15, 0.231),
      polar(q, 0.16, 0.222),
      polar(q, 0.165, 0.226),
      polar(q, 0.165, 0.239),
      polar(q, 0.158, 0.244),
      polar(q, 0.151, 0.244)
    ]),
    steel
  )
  for (const a of range(18, 0, tau).slice(1)) {
    m.patch(
      'trim',
      range(6, 0, tau).map(q =>
        [0.005, 0].map(d => polar(a + (d * 0.5 * Math.cos(q)) / 0.232, 0.167, 0.232 + d * Math.sin(q)))
      ),
      silver
    )
  }
  return join(g, m)
}

// Preserve the existing rotor, spoke and sidewall UVs. Extra vertices
// sample the neutral texel used by unprinted parts of the shared atlas.
function join(g, m) {
  const points = g.attributes.position
  const detail = m.geometry().get('trim')
  const uv = new Uint16BufferAttribute((points.count + detail.attributes.position.count) * 2, 2, true)
  uv.array.set(g.attributes.uv1.array)
  for (let i = points.count; i < uv.count; i++) uv.setXY(i, 0.86, 0.68)
  g.setAttribute('uv1', uv)
  for (const name of ['position', 'normal', 'uv', 'color']) {
    const a = g.attributes[name],
      b = detail.attributes[name]
    const merged = new a.array.constructor(a.array.length + b.array.length)
    merged.set(a.array)
    merged.set(b.array, a.array.length)
    g.setAttribute(name, new BufferAttribute(merged, a.itemSize, a.normalized))
  }
  const faces = new Uint16BufferAttribute(g.index.count + detail.index.count, 1)
  faces.array.set(g.index.array)
  const start = g.index.count
  for (let i = 0; i < detail.index.count; i++) faces.array[start + i] = detail.index.array[i] + points.count
  g.setIndex(faces)
  return g
}

export function trailBrake(m, axle, draw, compact) {
  const sign = axle.sign
  const x = axle.x + (sign * axle.depth) / 2
  const mount = draw(m, { ...axle, x }, false, compact)
  const p = m.batches.get('trim').points
  for (let j = mount.start; j < mount.end; j += 3) {
    p[j + 1] = axle.r + (p[j + 1] - axle.r) * scale
    p[j + 2] = axle.z + (p[j + 2] - axle.z) * scale
  }
  mount.x = axle.x
  return mount
}
