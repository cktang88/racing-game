import * as T from 'three'
import { dress } from './armour.js'

const { sin, cos, PI, abs } = Math
export const iron = 0xc6b9a9,
  shadow = 0x362829,
  bronze = 0xb88741,
  gold = 0xffd06a
export const red = 0x981724,
  leather = 0x57332b,
  ivory = 0xefe1c7,
  purple = 0x76304e
export const complexions = [0xb87c5b, 0x884d33]
const metal = new Set([iron, shadow, bronze, gold, 0xe7ac4d, 0xffdf93])
const hide = new Set([leather, 0x981824, 0xb82524])

// Bake each moving piece into one indexed mesh. A ring can be shaped
// independently along the seam, e.g. the hanging folds of a toga.
export function tailor(centre, scale) {
  const v = [],
    panels = [],
    rgb = [],
    faces = [],
    paint = new T.Color()
  function vertex(x, y, z, c, gain = 1) {
    v.push(x, y, z)
    if (scale) panels.push(metal.has(c) ? 0 : hide.has(c) ? 2 : complexions.includes(c) ? 3 : 1)
    paint.setHex(c).multiplyScalar(gain)
    rgb.push(paint.r, paint.g, paint.b)
    return v.length / 3 - 1
  }
  function rings(x, z, rows, n = 10, shape) {
    for (let j = 0; j < rows.length; j++) {
      const [y, w, d, c, light = 1] = rows[j]
      for (let i = 0; i < n; i++) {
        const a = (2 * PI * i) / n
        const [r, h, k] = shape ? shape(a, j, i) : [1, 0, 1]
        const u = vertex(x + w * sin(a) * r, y + h, z + d * cos(a) * r, c, k * light)
        if (!j) continue
        const next = i === n - 1 ? u - n + 1 : u + 1
        faces.push(u - n, next - n, u, next - n, next, u)
      }
    }
  }
  function ball(x, y, z, w, h, d, c, n = 8) {
    if (n <= 5) {
      const j = vertex(x, y - h, z, c, 0.62)
      vertex(x, y + h, z, c)
      for (let i = 0; i < n; i++) {
        const a = (i * 2 * PI) / n
        const b = vertex(x + w * sin(a), y, z + d * cos(a), c)
        const next = i === n - 1 ? j + 2 : b + 1
        faces.push(j, next, b, j + 1, b, next)
      }
      return
    }
    rings(
      x,
      z,
      [-1, -0.66, 0, 0.66, 1].map(t => {
        const r = Math.sqrt(1 - t * t)
        return [y + h * t, w * r, d * r, c, 0.87 + 0.13 * t]
      }),
      n
    )
  }
  function bar(a, b, r, s, c, n = 7) {
    const p = new T.Vector3(...a),
      q = new T.Vector3(...b)
    const normal = q.clone().sub(p).normalize()
    const side = new T.Vector3(abs(normal.y) > 0.9 ? 1 : 0, abs(normal.y) > 0.9 ? 0 : 1, 0)
      .cross(normal)
      .normalize()
    const up = normal.clone().cross(side)
    for (let i = 0; i < n; i++) {
      const t = (i * 2 * PI) / n
      const u = side.clone().multiplyScalar(cos(t)).addScaledVector(up, sin(t))
      const j = vertex(p.x + r * u.x, p.y + r * u.y, p.z + r * u.z, c, 0.84)
      vertex(q.x + s * u.x, q.y + s * u.y, q.z + s * u.z, c)
      const k = i === n - 1 ? j - 2 * (n - 1) : j + 2
      faces.push(j, k, j + 1, k, k + 1, j + 1)
    }
  }
  // Sweep through successive cross sections on the local limb axis.
  // The second radius is the depth, so the palm can turn over a rim.
  function limb(a, b, rows, n = 8, c = 0xffffff) {
    const p = new T.Vector3(...a)
    const dir = new T.Vector3(...b).sub(p)
    const axis = dir.clone().normalize()
    const side = new T.Vector3(0, 0, 1).cross(axis).normalize()
    const depth = axis.clone().cross(side)
    const point = new T.Vector3()
    for (let j = 0; j < rows.length; j++) {
      const [t, w, d, shade] = rows[j]
      for (let i = 0; i < n; i++) {
        const angle = i * ((2 * PI) / n)
        point
          .copy(p)
          .addScaledVector(dir, t)
          .addScaledVector(side, w * cos(angle))
          .addScaledVector(depth, d * sin(angle))
        const u = vertex(point.x, point.y, point.z, c, shade * (0.93 + 0.07 * sin(angle)))
        const v = i === n - 1 ? u - n + 1 : u + 1
        if (j) faces.push(u - n, v - n, u, v - n, v, u)
      }
    }
  }
  // Pose the mesh built so far before stitching it to the fixed costume.
  function pivot(origin, angles, breadth = 1) {
    const point = new T.Vector3(),
      rotation = new T.Quaternion().setFromEuler(angles)
    for (let i = 0; i < v.length; i += 3) {
      point.fromArray(v, i).sub(origin)
      point.x *= breadth
      point.applyQuaternion(rotation).add(origin).toArray(v, i)
    }
  }
  function finish() {
    // Remove degenerate triangles where the lathe closes at a pole.
    const geom = new T.BufferGeometry()
    const index = []
    const same = (a, b) =>
      v[3 * a] === v[3 * b] && v[3 * a + 1] === v[3 * b + 1] && v[3 * a + 2] === v[3 * b + 2]
    for (let i = 0; i < faces.length; i += 3) {
      const a = faces[i],
        b = faces[i + 1],
        c = faces[i + 2]
      if (!same(a, b) && !same(b, c) && !same(a, c)) index.push(a, b, c)
    }
    geom.setIndex(index)
    geom.setAttribute('position', new T.Float32BufferAttribute(v, 3))
    geom.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    geom.computeVertexNormals()
    return scale ? dress(geom, panels, centre, scale) : geom
  }
  return { rings, ball, bar, limb, pivot, finish, vertex, faces }
}

export function blend(g, poses, tint = false) {
  g.morphTargetsRelative = true
  const channels = tint ? ['position', 'normal', 'color'] : ['position', 'normal']
  for (const key of channels) {
    const base = g.attributes[key].array
    g.morphAttributes[key] = poses.map(pose => {
      const attr = pose.attributes[key]
      for (let i = 0; i < base.length; i++) attr.array[i] -= base[i]
      return attr
    })
  }
  return g
}
