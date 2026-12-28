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
      panel.points.splice(at, 3, ...p)
      const shade = Math.min(1, 0.278 + y * 0.995)
      panel.colors.splice(at, 3, shade, shade, shade)
    }
  }
  const entries = []
  const add = (i, j) => {
    const id = idx(i, j)
    const t = (skin[i].z - skin[start].z) / (skin[end].z - skin[start].z)
    const a = 2 * t - 1,
      b = 2 * (j - top) - 1
    const u = a * Math.sqrt(1 - 0.382 * b * b)
    const v = b * Math.sqrt(1 - 0.22 * a * a)
    const y = 0.587 - 0.13 * v + 0.01 * u
    const z = 0.821 - 0.044 * v + 0.078 * u - 0.008 * u * v
    const q = panel.points.slice(id * 3, id * 3 + 3)
    const q1 = door(mix(z, q[2], 0.6), mix(y, q[1], 0.6), 0.001)
    const right = MathUtils.smoothstep(u, -1, 0.83)
    const point = (k, d) => door(mix(z, 0.829, k), mix(y, 0.598, k), 0.011 + d)
    const seat = point(0.068, -0.004)
    const lip = [q, q1, point(-0.088, 0.0), point(-0.018, 0.004), seat]
    const cut = [
      seat,
      point(0.105, -0.011),
      point(0.125, -0.029),
      point(0.266, -0.045 - 0.044 * right),
      point(0.478, -0.09 - 0.036 * right),
      door(0.84, 0.61, -0.13)
    ]
    entries.push({ id, lip, cut })
  }
  for (let i = start; i <= end; i++) add(i, top)
  for (let i = end; i >= start; i--) add(i, low)
  add(start, top)
  const first = panel.points.length / 3
  m.patch(
    'paint',
    entries.map(p => p.lip),
    carbon,
    false
  )
  entries.forEach(({ id }, i) => m.stitch(id, first + i * 5))
  // Keep the shoulder highlight continuous over the door.
  const deck = panel.lofts.find(l => l.deck === s)
  for (let i = 0; i < skin.length; i++)
    if (skin[i].z >= -1.08 && skin[i].z <= 1.06) m.stitch(idx(i, 0), deck.offset + (i + 1) * deck.width - 1)
  for (let i = 1; i < 5; i++) m.stitch(first + i, first + (entries.length - 1) * 5 + i)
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
    const z = 0.841 + 0.054 * t,
      y = 0.597 + 0.141 * t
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
