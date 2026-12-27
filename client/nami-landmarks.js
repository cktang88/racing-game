import * as T from 'three'
import { frame, tau } from './nami-batch.js'
import { billboard } from './nami-city.js'

const ink = 0x1b2a49,
  steel = 0x8fadc2,
  copper = 0xfe6741,
  gold = 0xffb050
const ice = 0x77edff,
  rose = 0xff58ae
const { sin, cos } = Math

// Two sets of straight, skewed uprights form an hourglass. The true
// intersection radius at each level keeps the maintenance decks attached.
export function lanternTower(b) {
  b.zone('Lantern Tower')
  const { drum, beam, cable, halo, reflect, box } = b
  const f = frame([-43, 0, -52])
  const count = 16
  const polar = (a, r, y) => f(cos(a) * r, y, sin(a) * r)
  drum(f(0, -0.8, 0), 22, 4, 22, ink, 36)
  drum(f(0, 3.14, 0), 21.1, 0.58, 21.1, steel, 36)
  drum(f(0, 3.75, 0), 14.8, 3.8, 14.2, 0x97483b, 28)
  drum(f(0, 7.38, 0), 15.68, 1.26, 15.62, ink, 32)
  drum(f(0, 8.54, 0), 15.56, 0.42, 15.57, gold, 32, 'flat', 2)
  drum(f(0, 8.54, 0), 3.27, 54, 3.27, 0x70424a, 18)
  for (let i = 0; i < count; i++) {
    const a = (tau * i) / count
    const radial = Math.PI * 0.762
    for (const side of [-1, 1]) {
      const p = polar(a, 13.6, 8.78)
      const q = polar(a + side * radial, 10.4, 62)
      beam(p, q, 0.46, side === 1 ? copper : gold, 'flat', 0.29, 1.26)
      cable(p, polar(a + side * radial, 9.43, 62), 0.25, 0xa45f3a)
    }
    beam(polar(a, 3.49, 8.72), polar(a, 3.51, 62), 0.36, i % 2 ? rose : copper, 'pulse' + (i % 4), 0.31, 1.77)
    const p = polar(a, 14.54, 5.7)
    box(p, 0.21, 2.1, 3.77, i % 3 ? gold : ice, a, 'flat', 1.25)
    halo(polar(a, 15.1, 5.7), 10, 9, copper, a - Math.PI * 0.5, 0.74)
    reflect(polar(a, 21.9, 0.057), 13, 24, copper, a - Math.PI * 0.5, 0.69)
  }
  for (let i = 1; i < 8; i++) {
    const f0 = i / 8
    const radius = Math.hypot(13.6 * (1 - f0) + 10.4 * f0 * cos(2.394), 10.4 * f0 * sin(2.394))
    drum(f(0, 8.76 + 53.24 * f0, 0), radius + 0.14, 0.32, radius + 0.14, 0xac6048, 24)
  }
  // A double-height observation restaurant with copper spandrels.
  drum(f(0, 61.52, 0), 10.43, 2.31, 14.61, ink, 32)
  drum(f(0, 63.82, 0), 14.82, 0.43, 14.8, 0xffda87, 32, 'flat', 2.2)
  drum(f(0, 64.26, 0), 14.12, 6.08, 14.12, 0x3386aa, 32, 'flat')
  for (let i = 0; i < 48; i++) {
    const a = (tau * i) / 48
    box(polar(a, 14.22, 67.24), 0.24, 6, 0.17, ink, a)
    for (let j = 0; j < 2; j++)
      box(
        polar(a, 14.26, 65.43 + j * 2.99),
        0.13,
        2.42,
        1.56,
        (i + j) % 5 === 0 ? 0xffbe73 : 0x92dfff,
        a,
        'flat',
        0.98
      )
  }
  for (const y of [67.08, 70.23]) drum(f(0, y, 0), 14.6, 0.37, 14.6, ink, 32)
  drum(f(0, 70.6, 0), 15.1, 1.12, 15.16, copper, 36, 'flat', 1.69)
  drum(f(0, 71.8, 0), 14.7, 2.11, 7.42, ink, 32)
  for (let i = 0; i < 6; i++) {
    drum(f(0, 73.79 + i * 1.55, 0), 6.72 - i * 0.91, 1.5, 6.2 - i * 0.91, i % 2 ? steel : copper, 16)
  }
  drum(f(0, 82.97, 0), 0.85, 14, 0.17, 0xb46543, 8)
  drum(f(0, 96.95, 0), 0.33, 0.73, 0.33, 0xff4423, 8, 'pulse1', 3)
  halo(f(0, 97.43, 0), 11, 11, copper, 0, 1.83)
  for (const k of [-1, 1]) halo(f(0, 71, k * 15.5), 34, 18, copper, 0, 0.79)
}

// A full-sized cabin built from revolved bands. The vertical support and
// glass stay upright as each pod travels around the animated outer rail.
function observationPods(group, f, r, h) {
  const levels = [
    [0.05, -2.33],
    [0.91, -2.28],
    [1.27, -1.99],
    [1.34, -1.77],
    [1.33, -1.69],
    [1.31, -0.8],
    [1.34, -0.71],
    [1.11, -0.46],
    [0.16, -0.35],
    [0.14, 0.18]
  ]
  const bands = [ink, copper, rose, ink, ice, ink, gold, copper, steel]
  const pos = [],
    colors = [],
    index = []
  const n = 10
  for (let i = 0; i < levels.length - 1; i++)
    for (let j = 0; j < n; j++) {
      const col = new T.Color(bands[i]).multiplyScalar(0.7 + 0.27 * sin(j * 0.85))
      const a = pos.length / 3
      for (const [k, m] of [
        [i, j],
        [i, j + 1],
        [i + 1, j + 1],
        [i + 1, j]
      ]) {
        const [radius, dy] = levels[k],
          angle = (m * tau) / n
        pos.push(radius * cos(angle), dy, radius * sin(angle))
        colors.push(col.r, col.g, col.b)
      }
      index.push(a, a + 2, a + 1, a + 2, a, a + 3)
    }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  const cabins = new T.InstancedMesh(geometry, new T.MeshBasicMaterial({ vertexColors: true }), 32)
  cabins.name = 'Nami · Observation cabins'
  cabins.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const m = new T.Matrix4().makeRotationY(-h)
  const centre = new T.Vector3(...f(0, 0, 0))
  const dx = r * cos(h),
    dz = r * sin(h)
  cabins.boundingSphere = new T.Sphere(centre, r + 3)
  group.add(cabins)
  function move(t) {
    for (let i = 0; i < cabins.count; i++) {
      const a = (i * tau) / cabins.count + t * 0.016
      const x = cos(a)
      m.setPosition(centre.x + dx * x, centre.y + r * sin(a), centre.z + dz * x)
      cabins.setMatrixAt(i, m)
    }
    cabins.instanceMatrix.needsUpdate = true
  }
  move(0)
  return move
}

export function nightWheel(group, b) {
  b.zone('Harbour wheel')
  const { box, cable, beam, halo, reflect } = b
  const h = 1.25
  const f = frame([48, 46.5, 199], h)
  const r = 38
  const polar = (a, r, z) => f(r * cos(a), r * sin(a), z)
  box(f(0, -45.75, 0), 53, 4.6, 27, ink, h)
  box(f(0, -43.58, 0), 52, 0.51, 26, steel, h)
  for (const side of [-1, 1]) {
    for (const q of [-1, 1]) {
      beam(f(q * 18, -43, side * 10), f(0, 0, side * 3.9), 1.56, steel)
      beam(f(q * 18, -43, side * 10.86), f(0, 0, side * 4.79), 0.14, rose, 'flat', 0.32, 2)
      box(f(q * 18, -41.65, side * 10), 4.52, 3.8, 5.35, ink, h)
      halo(f(q * 18, -40, side * 10), 12, 11, rose, h, 1.06)
      reflect(
        f(q * 18, -46.43, side * 13.5),
        17,
        27,
        side === 1 ? ice : rose,
        h + (side < 0 ? Math.PI : 0),
        1.16
      )
    }
    beam(f(-10, -24, side * 7.24), f(10, -24, side * 7.24), 0.8, steel)
  }
  beam(f(0, 0, -5.23), f(0, 0, 5.23), 3.45, ink)
  const n = 64
  for (let i = 0; i < n; i++) {
    const a = (i * tau) / n,
      e = ((i + 1) * tau) / n
    const fn = 'pulse' + (i % 4)
    const color = [0xe460ff, 0xff4988, 0xff8d5c, 0xffe477, 0x59ffe9, 0x2ab3ff, 0x554aff, 0x9a67ff][
      Math.floor(i / 8)
    ]
    for (const side of [-1, 1]) {
      const z = side * 1.72
      cable(polar(a, r, z), polar(e, r, z), 0.57, color, 'flat', 2.36)
      cable(polar(a, r - 2.6, z), polar(e, r - 2.6, z), 0.36, ice, 'flat', 1.74)
      cable(polar(a, r, z), polar(e, r - 2.6, z), 0.19, color, fn, 1.79)
      cable(polar(a, r - 2.6, z), polar(e, r, z), 0.12, steel)
      cable(polar(a, 3, side * 4.93), polar(e, 3, side * 4.93), 0.54, ice, 'flat', 2.1)
      if (i % 2 === 0) {
        cable(
          polar(a, 2.04, side * 3.75),
          polar(a, r - 2.62, z),
          0.31,
          color,
          'pulse' + (Math.floor(i / 4) % 4),
          1.98
        )
        cable(polar(a, 3, side * 3.75), polar(e, r - 2.62, z), 0.11, ice, 'flat', 1.1)
      }
    }
    if (i % 2 === 0) {
      cable(polar(a, r, -1.79), polar(a, r, 1.79), 0.26, steel)
      halo(polar(a, r + 0.21, 1.86), 6, 6, color, h, 1.64)
    }
  }
  halo(f(0, 0, 5.59), 21, 21, rose, h, 1.64)
  billboard(b, f(0, -37.42, 10), h, 14, 'koi')
  return observationPods(group, f, r, h)
}

// A second level of city traffic sweeps across the lower raceway. The deck
// uses a continuous profile with a soffit and two longitudinal box girders.
export function interchange(b, clear) {
  const { face, beam, box, halo, drum } = b
  b.zone('North Market flyover')
  const line = new T.CatmullRomCurve3(
    [
      [-330, 23, -26],
      [-228, 25, -18],
      [-160, 22, -28],
      [-91, 21, -34],
      [-57, 21, -23],
      [-34, 20, 0],
      [-28, 22, 32],
      [-58, 25, 66],
      [-124, 36, 63],
      [-177, 39, 66],
      [-222, 32, 76],
      [-316, 28, 67]
    ].map(p => new T.Vector3(...p))
  )
  const steps = 132
  const path = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps,
      p = line.getPointAt(t),
      dir = line.getTangentAt(t)
    const h = Math.atan2(dir.x, -dir.z)
    const f = frame(p.toArray(), h)
    if (i % 6 === 0 && clear(p.toArray(), 5.4, 3, h, 2.2)) {
      drum(f(0, -p.y - 0.4, 0), 1.47, p.y - 1, 1.32, 0xa2a1ad, 10)
      box(f(0, -2.17, 0), 9.1, 0.92, 2.97, steel, h)
      for (const side of [-1, 1]) {
        beam(f(side * 0.47, -6.17, 0), f(side * 3.83, -2.45, 0), 1.1, 0x8a8fa2, 'steel', 1.25)
        box(f(side * 0.39, -p.y * 0.5, 1.48), 0.18, p.y - 3, 0.18, ice, h, 'flat', 1.33)
      }
    }
    if (i % 5 === 2) {
      const side = i % 2 ? 1 : -1
      beam(f(side * 5.52, 0.54, 0), f(side * 5.52, 6.47, 0), 0.17, steel)
      beam(f(side * 5.52, 6.47, 0), f(side * 3.86, 6.47, 0), 0.19, steel)
      box(f(side * 3.84, 6.4, 0), 1.34, 0.13, 0.59, 0xffd29b, h, 'flat', 2.3)
      halo(f(side * 3.84, 6.31, 0.33), 7, 6, gold, h + 0.74, 1.15)
    }
    return f
  })
  for (let i = 0; i < steps; i++) {
    const a = path[i],
      c = path[i + 1]
    function strip(x, y, u, v, color, finish, light = 1) {
      face([a(x, y, 0), a(u, v, 0), c(u, v, 0), c(x, y, 0)], color, finish, undefined, 0.94, light)
    }
    strip(-6, 0, 6, 0, 0x364258)
    strip(-4.14, -1.79, 4.14, -1.79, ink)
    for (const side of [-1, 1]) {
      const x = 6 * side
      strip(x, 0.87, x, -0.49, 0x919bad)
      strip(x, -0.49, 4.14 * side, -1.79, 0x687a97)
      strip(x + side * 0.01, 0.27, x + side * 0.01, 0.42, gold, 'flat', 1.9)
      strip(x, 0.87, x - side * 0.48, 0.87, steel)
      strip(x - side * 0.48, 0.87, x - side * 0.48, 0, 0x677593)
      strip(3.6 * side, -1.81, 3.94 * side, -1.81, ice, 'flat', 0.78)
      if (i % 3 === 0) {
        beam(a(x, 0.87, 0), a(x, 1.52, 0), 0.085, steel)
        beam(a(x, 1.52, 0), path[i + 3](x, 1.52, 0), 0.084, steel)
        box(a(x, 0.61, 0), 0.31, 0.26, 0.29, side === 1 ? gold : copper, 0, 'flat', 1.77)
      }
    }
  }
}
