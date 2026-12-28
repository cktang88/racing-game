// An angled side duct feeds the intercooler in each rear wing.
import { MathUtils } from 'three'
import { range, mix, carbon, deep, black, steel } from './car-curves.js'
import { blends, inset } from './car-vespro-shape.js'

export function cooler(m, s, detailed, skin, door) {
  const panel = m.batches.get('paint')
  const { offset, width } = panel.lofts.find(l => l.door === s)
  const start = skin.findLastIndex(r => r.z <= 0.6876)
  const end = skin.findIndex(r => r.z >= 0.9485)
  // Split one row between the two duct lips. Redistribute the other
  // rows below it. Every source vertex remains in the door mesh so
  // paint, the decal projector and the traffic bake share one surface.
  const top = 1,
    low = 2
  inset(m, offset, width, start, end, top, low)
  const idx = (i, j) => offset + i * width + j
  for (let i = start; i <= end; i++) {
    const t = (i - start) / (end - start)
    for (let j = top; j < width - 1; j++) {
      const z = skin[i].z + 0.024 * (1 - (t * 2 - 1) ** 2) * (j === top ? 1 : -1)
      const y = j === top ? skin[i].h - 0.025 : mix(0.417, skin[i].bottom, (j - low) / (width - 1 - low))
      const p = door(z, y)
      const at = idx(i, j) * 3
      for (let k = 0; k < 3; k++) panel.points[at + k] = p[k]
      const shade = Math.min(1, 0.278 + y * 0.995)
      panel.colors.fill(shade, at, at + 3)
    }
  }
  const entries = []
  const rail = (i, j) => panel.points.slice(idx(i, j) * 3, idx(i, j) * 3 + 3)
  const add = (u0, v0, q, id) => {
    const u = u0 * Math.sqrt(1 - 0.5 * v0 * v0)
    const v = v0 * Math.sqrt(1 - 0.5 * u0 * u0)
    const y = 0.587 - 0.139 * v + 0.008 * u
    const z = 0.817 - 0.059 * v + (0.065 - 0.018 * v) * u
    const point = (k, d) => door(mix(z, 0.824, k), mix(y, 0.589, k), d)
    const feed = point(-0.11, 0.002)
    const neck = blends(q, feed, 0.372)
    neck[0] = mix(neck[0], door(neck[2], neck[1])[0], 0.822)
    const rise = door(mix(z, q[2], 0.281), mix(y, q[1], 0.281), 0.002)
    const seat = point(0.056, -0.005)
    const lip = [q, neck, rise, feed, point(-0.032, 0.004), point(0.019, 0.0015), seat]
    const right = MathUtils.smoothstep(u, -1, 0.73)
    const cut = [
      seat,
      point(0.084, -0.009),
      point(0.115, -0.021),
      point(0.233, -0.043 - 0.034 * right),
      point(0.49, -0.092 - 0.037 * right),
      door(0.826, 0.596, -0.133)
    ]
    entries.push({ id, lip, cut })
  }
  const side = (i, sign) => {
    const n = detailed ? 17 : 6
    const a = rail(i, top),
      b = rail(i, low)
    for (let k = 1; k < n; k++) {
      const t = sign > 0 ? k / n : 1 - k / n
      add(sign, t * 2 - 1, blends(a, b, t), null)
    }
  }
  // Keep the perimeter on the exact triangles, using finer arcs
  // around the oval. The turned rim inherits the door's normals.
  const cross = j => {
    const step = j === top ? 1 : -1
    const first = j === top ? start : end
    const count = detailed ? 4 : 3
    for (let i = 0; i <= end - start; i++) {
      const at = first + i * step
      const endPoint = i === end - start
      const a = rail(at, j),
        b = endPoint ? a : rail(at + step, j)
      for (let k = 0; k < (endPoint ? 1 : count); k++) {
        const u = k / count
        const t = (at + step * u - start) / (end - start)
        add(t * 2 - 1, -step, blends(a, b, u), k === 0 ? idx(at, j) : null)
      }
    }
  }
  cross(top)
  side(end, 1)
  cross(low)
  side(start, -1)
  entries.push(entries[0])
  const first = panel.points.length / 3
  m.patch(
    'paint',
    entries.map(p => p.lip),
    carbon,
    true
  )
  const cols = entries[0].lip.length
  entries.forEach(({ id }, i) => {
    if (id != null) m.stitch(id, first + i * cols)
  })
  // Keep the shoulder highlight continuous over the door.
  const deck = panel.lofts.find(l => l.deck === s)
  for (let i = 0; i < skin.length; i++)
    if (skin[i].z >= -1.08 && skin[i].z <= 1.06) m.stitch(idx(i, 0), deck.offset + (i + 1) * deck.width - 1)
  for (let i = 1; i < cols; i++) m.stitch(first + i, first + (entries.length - 1) * cols + i)
  m.patch(
    'weave',
    entries.map(p => p.cut.slice(0, 2))
  )
  m.patch(
    'trim',
    entries.map(p => p.cut.slice(1, 4)),
    deep
  )
  m.patch(
    'trim',
    entries.map(p => p.cut.slice(3)),
    black
  )
  if (!detailed) return
  const blade = range(9, -0.87, 0.87).map(t => {
    const z = 0.837 + 0.061 * t,
      y = 0.589 + 0.136 * t
    return [
      door(z - 0.009, y, -0.073),
      door(z, y, -0.023),
      door(z + 0.005, y, -0.021),
      door(z + 0.012, y, -0.091)
    ]
  })
  m.patch('trim', blade, carbon)
}

export function deflector(m, s, detailed, door) {
  // The aft face of the wheelhouse extends into the front of the sill.
  // Work from the rolled arch, off the interpolated skin as soon as the
  // cutout rises above the hub. This keeps the inner return in shadow.
  const rim = t => {
    const h = 0.142 + t * 0.471
    const z = -1.405 + Math.sqrt(0.422 ** 2 - (h - 0.366) ** 2)
    const k = MathUtils.smoothstep(h, 0.17, 0.547)
    const x = mix(0.987, 1.068, k)
    const p = (d, v) => [s * (x + d), h, z + v]
    const edge = -0.892 - 0.041 * t * t
    return [
      p(-0.179, -0.013),
      p(-0.013, -0.017),
      p(0.002, -0.009),
      p(0.012, 0.017),
      [s * (x + 0.016), h, edge - 0.029],
      [s * (x + 0.003), h, edge - 0.009],
      door(edge + 0.005, h, -0.01)
    ]
  }
  const lip = range(detailed ? 18 : 7).map(rim)
  m.patch(
    'trim',
    lip.map(a => a.slice(0, 3)),
    black
  )
  m.patch(
    'weave',
    lip.map(a => a.slice(2))
  )
  for (const e of [lip[0], lip.at(-1)]) m.patch('trim', [e, e.map(() => e[0])], deep)
  for (const u of [0.14, 0.435, 0.73]) {
    const blade = range(detailed ? 12 : 5, 0.276, 0.956).map(t => {
      const r = rim(t)
      return [u, u + 0.024].map(q => {
        const p = blends(r[3], r[4], q)
        p[0] += s * 0.002
        return p
      })
    })
    m.patch('trim', blade, steel)
  }
}
