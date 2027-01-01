import { MathUtils } from 'three'
import { black, deep, loft, mix, profile, range, silver, steel } from './car-curves.js'
import { bar, interior } from './car-interior.js'
import { bonnet } from './car-drag-shell.js'

const { smoothstep } = MathUtils

// Crown height, glass radius, sash width and inside sill. The visible sill
// follows the wing crown, so the broad sail panel flows into the quarter.
export const roof = [
  [-1.31, 0.747, 0.674, 0.822, 0.761],
  [-0.831, 0.835, 0.697, 0.837, 0.837],
  [-0.775, 0.871, 0.699, 0.835, 0.872],
  [-0.56, 1.064, 0.658, 0.82, 0.876],
  [-0.352, 1.231, 0.614, 0.812, 0.869],
  [-0.207, 1.312, 0.59, 0.808, 0.868],
  [-0.122, 1.339, 0.584, 0.808, 0.869],
  [0.032, 1.366, 0.579, 0.81, 0.87],
  [0.276, 1.383, 0.583, 0.82, 0.877],
  [0.498, 1.381, 0.586, 0.827, 0.908],
  [0.702, 1.361, 0.58, 0.839, 0.951],
  [0.836, 1.331, 0.576, 0.852, 0.986],
  [0.944, 1.29, 0.578, 0.864, 1.012],
  [1.278, 1.098, 0.63, 0.886, 1.05],
  [1.56, 0.934, 0.69, 0.894, 1.046],
  [1.651, 0.878, 0.708, 0.896, 1.036]
]
const start = -0.778,
  brow = -0.158,
  sail = 0.789,
  end = 1.568
const blend = (a, b, t) => a.map((v, k) => mix(v, b[k], t))

export function hardtop(m, s, fine, skin) {
  const p = (x, y, z) => [s * x, y, z]
  const rise = (q, d) => [q[0], q[1] + d, q[2]]
  const push = (q, d) => [q[0] + s * d, q[1], q[2]]
  const grid = range(fine ? 16 : 6)
  const edge = (z, t) => {
    const [h, w] = profile(roof, z)
    const f = 1 - smoothstep(z, -0.457, 0.208)
    const r = smoothstep(z, 0.443, sail)
    const x = w * t,
      v = z + (0.113 * f - 0.098 * r) * t * t
    const heel = bonnet(skin, x, v) + 0.013
    const crown = h - (0.034 + 0.011 * f + 0.006 * r) * t * t - 0.008 * t ** 6
    const anchor = 1 - smoothstep(z, start, start + 0.239) + smoothstep(z, end - 0.293, end)
    return p(x, mix(crown, heel + (h - profile(roof, z < 0 ? start : end)[0]), anchor), v)
  }
  function ring(z) {
    const [, , b] = profile(roof, z)
    const screen = grid.map(t => edge(z, t))
    const e = screen.at(-1)
    const a = 1 - smoothstep(z, -0.457, 0.208),
      c = smoothstep(z, 0.167, 1.081)
    const footZ = e[2] + 0.055 * a - 0.17 * c * (1 - smoothstep(z, 0.838, 1.36))
    const footH = bonnet(skin, b, footZ)
    const land = smoothstep(z, 1.25, end)
    const foot = p(b, footH + 0.021 - 0.032 * land, footZ)
    const d = smoothstep(e[1] - footH, 0.006, 0.271)
    const topX = Math.abs(e[0]) + 0.097 + 0.023 * c - 0.014 * a
    const topZ = e[2] + 0.037 * a - 0.017 * c
    const top = blend(
      foot,
      p(topX, mix(Math.max(foot[1] + 0.003, e[1] - 0.071 * d), bonnet(skin, topX, topZ) - 0.008, land), topZ),
      smoothstep(z, start, start + 0.079)
    )
    const roll = loft(
      [
        e,
        rise(blend(e, top, 0.399), 0.019 * d),
        rise(blend(e, top, 0.69), 0.019 * d),
        rise(blend(e, top, 0.911), 0.01 * d),
        top
      ],
      fine ? 2 : 1
    )
    const window = range(fine ? 7 : 3).map(t => {
      const q = push(blend(top, foot, t), 0.084 * t * (1 - t) * d)
      q[2] -= 0.154 * (1 - (1 - t) ** 2 - t) * c * (1 - smoothstep(z, 0.89, 1.371))
      return q
    })
    return {
      screen,
      roll,
      window,
      base: [foot, p(b + 0.011, footH + 0.012 - 0.031 * land, footZ), p(b + 0.019, footH - 0.029, footZ)]
    }
  }
  const front = range(fine ? 17 : 6, start, brow).map(ring)
  const top = range(fine ? 20 : 7, brow, sail).map(ring)
  const rear = range(fine ? 19 : 6, sail, end).map(ring)
  const all = [...front.slice(0, -1), ...top, ...rear.slice(1)]
  const frame = rows => rows.map(r => r.screen)
  m.patch('canopy', frame(front), undefined, true)
  m.patch('hatch', frame(rear), undefined, true)
  m.patch('paint', frame(top), undefined, true)
  const cap = m.batches.get('paint').lofts.at(-1)
  m.patch(
    'paint',
    all.map(r => r.roll),
    undefined,
    true
  )
  const fillet = m.batches.get('paint').lofts.at(-1)
  for (let i = 0; i < top.length; i++)
    m.stitch(cap.offset + (i + 1) * cap.width - 1, fillet.offset + (front.length - 1 + i) * fillet.width)
  // A small triangular pressing fills the narrow heel. The window channel
  // has room to roll into the lower seal instead of folding back on itself.
  const post = fine ? 2 : 1
  const opening = all.slice(post, front.length + top.length - 1)
  m.patch(
    'paint',
    all.slice(0, post + 1).map(r => r.window),
    undefined,
    true
  )
  m.patch(
    'canopy',
    opening.map(r => r.window),
    undefined,
    true
  )
  // The entire rear quarter and backlight are one watertight skin. The
  // quarter window has a genuine curving rear edge, no overlaid triangle.
  m.patch(
    'paint',
    rear.map(r => r.window),
    undefined,
    true
  )
  const pillar = m.batches.get('paint').lofts.at(-1)
  m.patch(
    'paint',
    all.map(r => r.base),
    undefined,
    true
  )
  const foot = m.batches.get('paint').lofts.at(-1)
  for (let i = 0; i < rear.length; i++) {
    const j = all.length - rear.length + i
    m.stitch(pillar.offset + i * pillar.width, fillet.offset + (j + 1) * fillet.width - 1)
    m.stitch(pillar.offset + (i + 1) * pillar.width - 1, foot.offset + j * foot.width)
  }
  // The edge rolls carry a rubber channel with a separate raised chrome
  // fillet. At each junction both come from the identical pane boundary.
  function moulding(pieces, side, width) {
    // Roll one continuous channel around the corners of each window.
    // The two ends meet on the centreline or halfway along the rain rail.
    const rail = pieces[0].slice()
    for (const next of pieces.slice(1)) {
      const corner = rail.pop()
      const shorten = q => {
        const length = Math.hypot(...q.map((x, k) => x - corner[k]))
        return blend(corner, q, Math.min(0.872, 0.03 / (length || 1)))
      }
      const l = shorten(rail.at(-1)),
        r = shorten(next[1])
      for (const t of range(fine ? 6 : 2)) rail.push(blend(blend(l, corner, t), blend(corner, r, t), t))
      rail.push(...next.slice(1))
    }
    const band = rail.map((q, i) => {
      const prev = rail[i - 1] || (side ? rail.at(-2) : q)
      const next = rail[i + 1] || (side ? rail[1] : q)
      const along = next[2] - prev[2]
      const across = side ? next[1] - prev[1] : next[0] - prev[0]
      const d = width / (Math.hypot(along, across) || 1)
      const a = (u, v) => {
        const at = side ? push(q, width * v) : rise(q, width * v)
        at[side ? 1 : 0] += u * d * along
        at[2] -= u * d * across
        return at
      }
      return [
        a(-1, -0.13),
        a(-0.95, 0.274),
        a(-0.56, 0.387),
        a(-0.43, 0.641),
        a(0, 0.762),
        a(0.522, 0.646),
        a(0.598, 0.387),
        a(0.898, 0.316),
        a(1, -0.133)
      ]
    })
    if (fine) {
      m.patch(
        'trim',
        band.map(r => r.slice(0, 3)),
        black
      )
      m.patch(
        'trim',
        band.map(r => r.slice(2, 7)),
        silver
      )
      m.patch(
        'trim',
        band.map(r => r.slice(6)),
        black
      )
    } else
      m.patch(
        'trim',
        band.map(r => [r[0], r[4], r[8]]),
        silver
      )
  }
  const lengthen = (q, d) => [q[0], q[1], q[2] + d]
  for (const pane of [front, rear]) {
    const heel = pane === front ? pane[0] : pane.at(-1)
    m.patch(
      'trim',
      heel.screen.map(q => [[q[0] * 0.972, q[1] - 0.041, q[2] + (pane === front ? 0.019 : -0.019)], q]),
      black
    )
    moulding(
      [pane[0].screen, pane.map(r => r.screen.at(-1)), pane.at(-1).screen.slice().reverse()],
      false,
      0.019
    )
  }
  const sill = opening.map(r => r.window.at(-1)).reverse()
  const high = opening.map(r => r.window[0])
  const mid = Math.floor(high.length / 2)
  const corner = [sill.at(-1), high[0]]
  moulding([high.slice(mid), rear[0].window, sill, corner, high.slice(0, mid + 1)], true, 0.016)
  for (const row of [all[0], all.at(-1)]) {
    const edge = [...row.roll, ...row.window.slice(1)]
    const foot = edge.map(([x, y, z]) => [
      x,
      Math.min(y - 0.029, bonnet(skin, x, z) - 0.016),
      z + (row === all[0] ? -0.042 : 0.042)
    ])
    m.patch('paint', [edge, foot])
  }
  for (const [a, b] of m.stripes)
    m.patch(
      'stock',
      range(fine ? 20 : 7, brow, sail).map(z =>
        [a, b].map(x => rise(edge(z, x / profile(roof, z)[1]), 0.002))
      )
    )
  const shelf = range(fine ? 20 : 7, 0.468, end - 0.047).map(z => {
    const [, , b] = profile(roof, z)
    const wide = mix(b - 0.049, 0.549, smoothstep(z, 0.695, 1.263))
    return range(fine ? 10 : 4, 0, wide).map(x => {
      const q = z - 0.146 * (x / b) ** 2
      return p(x, bonnet(skin, x, q) + 0.01, q)
    })
  })
  m.patch('trim', shelf, black)
  bar(m, p(0.514, 1.275, 0.653), p(-0.442, 0.906, 1.266), 0.018, steel)
  bar(m, p(0.514, 1.275, 0.653), p(0.631, 0.971, 1.131), 0.018, silver)
  bar(m, p(0.498, 0.878, 0.606), p(0.514, 1.275, 0.653), 0.023, deep)
  bar(m, p(0.514, 1.275, 0.653), p(0, 1.326, 0.653), 0.023, deep)
  if (fine) {
    const sweep = (t, d, y) => rise(edge(start + 0.115 - 0.053 * t + d, t), y)
    const wiper = range(18, 0.041, 0.856).map(t => [
      sweep(t, -0.011, 0.009),
      sweep(t, 0, 0.018),
      sweep(t, 0.007, 0.014),
      sweep(t, 0.008, 0.002)
    ])
    m.patch('trim', wiper, black)
    for (const cap of [wiper[0], wiper.at(-1)]) m.patch('trim', [cap, cap.map(() => cap[0])], black)
    bar(m, sweep(0.431, 0, 0.016), sweep(0.779, -0.046, 0.017), 0.006, steel)
    const pivot = sweep(0.779, -0.046, 0.017)
    m.patch(
      'trim',
      range(12, 0, Math.PI * 2).map(q => {
        const a = (k, dy) => [
          pivot[0] + k * Math.cos(q),
          pivot[1] + dy + k * 0.8 * Math.sin(q),
          pivot[2] + Math.sin(q) * k
        ]
        return [a(0.015, -0.024), a(0.013, 0.005), a(0.009, 0.009), a(0, 0.009)]
      }),
      black
    )
    // Fine demister wires laid on the inner face of the backlight.
    for (const r of rear.slice(3, -3).filter((_, i) => i % 2 === 0))
      m.patch(
        'trim',
        r.screen.map(q => [rise(q, -0.0021), rise(lengthen(q, 0.003), -0.0035)]),
        steel
      )
  }
  if (s < 0) {
    const trim = m.batches.get('trim').points
    const first = trim.length
    interior(m, roof, brow, fine)
    for (let i = first; i < trim.length; i += 3) {
      const z = trim[i + 2],
        x = trim[i]
      if (z < -0.43) trim[i + 1] = Math.min(trim[i + 1], profile(roof, z)[0] - 0.059 - 0.284 * x * x)
    }
  }
}
