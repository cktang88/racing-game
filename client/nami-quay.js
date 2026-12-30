import * as T from 'three'
import { courseTextures } from './textures.js'
import { frame } from './nami-batch.js'
import { berthEdge } from './nami-wharf.js'

// World coordinates of the concrete top and the trolley rails. The atlas,
// abutments, yard shadows and crane geometry all refer to this same slab.
export const quay = { x: 150, z: -139, w: 186.5, d: 159.5, y: 5.225 }
export const railLines = [
  [65, -214.5, 222, -214.5],
  [65, -199.5, 222, -199.5],
  [224.5, -202, 224.5, -72],
  [239.5, -202, 239.5, -72]
]
export function onQuay(x, z, margin = 0) {
  return Math.abs(x - quay.x) < quay.w / 2 - margin && Math.abs(z - quay.z) < quay.d / 2 - margin
}

// The two pairs of rails run through the bogies, parallel to the quay
// wall. Keep the well, running surface and end stops separate in profile.
export function craneRails({ box }) {
  for (const [x, z, u, v] of railLines) {
    const len = Math.hypot(x - u, z - v)
    const h = x === u ? Math.PI / 2 : 0
    const f = frame([(x + u) * 0.5, quay.y, (z + v) * 0.5], h)
    box(f(0, 0.031, 0), len, 0.098, 0.74, 0x1a2030, h)
    box(f(0, 0.117, 0), len, 0.103, 0.19, 0xa3adc1, h)
    for (const d of [-1, 1]) {
      box(f(d * (len * 0.5 - 0.64), 0.38, 0), 1.06, 0.69, 0.84, 0xfa812f, h)
      box(f(d * (len * 0.5 - 1.22), 0.59, 0), 0.24, 0.42, 0.69, 0x202030, h)
    }
  }
}

// Set the same grain scale as the main road without decoding the scan again.
// Both the lit and emissive terms read the unique quay atlas on UV channel 1.
export function addQuay(group, concrete) {
  const road = group.children.find(o => o.material?.name === 'Wet asphalt')?.material
  const { w, d, x, y, z } = quay
  const g = new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2)
  const tex = g.attributes.uv
  g.setAttribute('uv1', tex.clone())
  for (let i = 0; i < tex.count; i++) tex.setXY(i, (tex.getX(i) * w) / 18, (tex.getY(i) * d) / 18)
  const map = concrete ?? courseTextures(group).load('/light/east-quay.webp')
  map.channel = 1
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const paint = new T.MeshStandardMaterial({
    name: 'East quay apron',
    map,
    emissiveMap: map,
    emissive: 0xf4f5ff,
    emissiveIntensity: 0.36,
    roughness: 0.84,
    roughnessMap: road?.roughnessMap ?? null,
    metalness: 0.11,
    normalMap: road?.normalMap ?? null,
    normalScale: new T.Vector2(0.69, 0.69)
  })
  const top = new T.Mesh(g, paint)
  top.name = 'Nami · East quay concrete'
  top.position.set(x, y, z)
  group.add(top)
  return top
}

// Station, waterfront edge from the centreline, and fall to the footpath.
// Keep the low canal crossings, Container Row, the elevated Skyway and
// both long bridges open. The apartments face the higher path. The ferry
// and workshop frontages step down to lower working aprons.
// prettier-ignore
const streets = [
  [-1, [[530, 12, 0.67], [542, 15, 0.41], [580, 13.6, 0.34], [594, 12.8, 0.78]]],
  [ 1, [[524, 12.1, 0.87], [553, 17.6, 0.31], [619, 14.2, 0.3], [633, 13.2, 0.53]]],
  [-1, [[611, 13.4, 0.57], [620, 15, 0.31], [657, 14.9, 0.31], [673, 12.3, 0.48]]],
  [-1, [[764, 13, 0.67], [824, 14.7, 0.77], [836, 13, 0.43], [914, 14, 0.61], [947, 13.9, 0.83]]],
  [ 1, [[780, 13.5, 0.55], [811, 14, 0.42], [821, 12.9, 0.52], [861, 14, 0.48], [896, 13.4, 0.45], [918, 14, 0.83], [992, 14.5, 0.84]]],
  [-1, [[973, 13, 0.56], [1004, 17, 0.52], [1022, 14.3, 0.94], [1066, 14, 0.91], [1077, 12.18, 0.72]]],
  [ 1, [[1032, 12.7, 0.77], [1054, 17, 0.55], [1078, 12.1, 0.42], [1112, 12, 0.48], [1202, 12, 0.5], [1218, 15, 0.8], [1239, 14.3, 0.88]]],
  [-1, [[1233, 15, 1.03], [1264, 16, 0.61], [1304, 16, 0.6], [1318, 12.9, 0.88]]],
  [-1, [[1353, 12.5, 0.9], [1373, 22, 0.74], [1420, 18, 0.55], [1457, 15.3, 0.49], [1514, 17, 0.38], [1557, 15.4, 0.38], [1583, 14.1, 0.59], [1597, 12.8, 0.77]]],
  [ 1, [[1430, 12.8, 0.52], [1456, 18, 0.36], [1536, 17, 0.36], [1556, 22, 0.36], [1589, 17, 0.53], [1615, 13, 0.92]]],
  [ 1, [[2420, 13, 1.14], [2440, 16, 0.77], [2470, 20, 0.4], [2521, 20, 0.4], [2546, 16.6, 0.58], [2560, 14.6, 0.82]]],
  [-1, [[2550, 13.4, 0.87], [2583, 18, 0.51], [2628, 15.8, 0.59], [2645, 12.4, 0.91]]],
  [ 1, [[2640, 13, 0.99], [2660, 17, 0.53], [2680, 15, 0.51], [2709, 15.2, 0.59], [2735, 16, 0.6], [2751, 12.8, 0.87]]],
  [-1, [[2698, 13, 0.97], [2723, 16, 0.55], [2777, 17, 0.49], [2811, 13.1, 0.63]]],
  [ 1, [[2809, 14, 0.87], [2841, 21, 0.61], [2886, 16.2, 0.53], [2916, 15, 0.34], [2941, 13.3, 0.61]]],
  [-1, [[2879, 12.3, 0.85], [2896, 15.3, 0.38], [2923, 13.9, 0.38], [2941, 13.3, 0.61]]]
]

function section(track, side, s, edge, fall) {
  const p = track.sample(s)
  const f = frame([p.x, p.y, p.z], p.heading)
  const point = (x, y) => f(x * side, y, 0)
  const y = -fall
  return {
    s,
    // The gutter sits against the foot of the crash rail. The pavement
    // rises across the channel and falls back to the coping at the sea.
    walk: [
      point(9.28, y + 0.12),
      point(9.83, y + 0.056),
      point(10.16, y + 0.056),
      point(10.21, y + 0.13),
      point(edge - 0.34, y),
      point(edge, y + 0.025)
    ],
    wall: [
      point(edge - 0.33, -p.y - 0.48),
      point(edge - 0.26, 1.08 - p.y),
      point(edge - 0.12, y - 0.53),
      point(edge, y - 0.4),
      point(edge, y + 0.025)
    ],
    inner: [point(0, -p.y - 0.48), point(0, -1.22), point(9.28, -1.22)]
  }
}

function slab(b, side, a, c) {
  // The dock map repeats five times per UV unit. Keep the concrete at
  // a common scale and sample the available light at the corner of each slab.
  const fill = (q, r, rev, stone, shade) => {
    const u = rev ? c.s : a.s,
      v = rev ? a.s : c.s
    const length = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1], q[0][2] - q[1][2])
    const points = rev ? [r[0], q[0], q[1], r[1]] : [q[0], r[0], r[1], q[1]]
    b.face(points, stone, 'quay', [u / 24, 0, v / 24, length / 24], shade)
  }
  const strip = (key, rev, colors, shade) => {
    const p = a[key],
      q = c[key]
    for (let i = 1; i < p.length; i++)
      fill([p[i - 1], p[i]], [q[i - 1], q[i]], rev, colors[i - 1], shade[i - 1])
  }
  strip('walk', side > 0, [0x747f8e, 0x354152, 0xa7adb2, 0xb6b6bd, 0xd0c6ae], [0.44, 0.71, 0.43, 0.91, 0.96])
  strip('wall', side < 0, [0x425967, 0x8f99a0, 0x3a435a, 0xb2acac], [0.27, 0.49, 0.76, 0.63])
  fill([a.inner[1], a.inner[2]], [c.inner[1], c.inner[2]], side > 0, 0x797687, 0.53)
  fill([a.inner[2], a.walk[0]], [c.inner[2], c.walk[0]], side < 0, 0x49516a, 0.52)
  fill([a.inner[0], a.inner[1]], [c.inner[0], c.inner[1]], side > 0, 0x3e4559, 0.39)
}

function abutment(b, { inner, wall, walk }) {
  // Close the end at the gutter and coping heights too. A single quad
  // from the centreline to the coping would cut across the stepped lip.
  const foot = [inner[2][0], inner[0][1], inner[2][2]]
  b.face([inner[0], foot, inner[2], inner[1]], 0x576471, 'quay', [0, 0, 0.39, inner[1][1] / 24], 0.32)
  for (let i = 1; i < wall.length; i++)
    b.face([foot, wall[i - 1], wall[i]], 0x667383, 'quay', [0, 0, 0.23, 0.45], 0.46)
  for (let i = 1; i < walk.length; i++)
    b.face([foot, walk[i], walk[i - 1]], 0x667383, 'quay', [0, 0, 0.23, 0.45], 0.46)
}

export function* promenade(b, track) {
  b.zone('Street foundations')
  for (const [side, points] of streets) {
    yield
    const [s, x, y] = points[0]
    let last = section(track, side, s, x, y)
    const rows = [last]
    abutment(b, last)
    for (let i = 1; i < points.length; i++) {
      const [s0, r0, h0] = points[i - 1],
        [s1, r1, h1] = points[i]
      const n = Math.ceil((s1 - s0) / 4.6)
      for (let j = 1; j <= n; j++) {
        const t = j / n
        const row = section(track, side, s0 + t * (s1 - s0), r0 + t * (r1 - r0), h0 + t * (h1 - h0))
        slab(b, side, last, row)
        rows.push(row)
        last = row
      }
    }
    abutment(b, last)
    berthEdge(b, track, side, rows)
  }
}
