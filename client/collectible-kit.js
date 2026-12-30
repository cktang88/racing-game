import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { CASE, LENS } from './weapon-finish.js'
import { distanceIndices, storeDistance } from './collectible-detail.js'

export const { PI, cos, sin } = Math
export const TAU = PI * 2,
  DARK = 0x0e1425,
  STEEL = 0x9fafc9,
  ICE = 0xecf7ff,
  GOLD = 0xffa723
const pos = new T.Vector3(),
  norm = new T.Vector3(),
  transform = new T.Matrix4(),
  normalMatrix = new T.Matrix3()
const euler = new T.Euler(),
  q = new T.Quaternion(),
  color = new T.Color()
const origin = [0, 0, 0],
  zUp = [PI / 2, 0, 0]
function surface(lit, levels) {
  const p = [],
    n = [],
    c = [],
    uv = [],
    ix = [],
    distant = []
  // Flatten the hardware, engraved panels and luminous inlays to an indexed
  // mesh per finish. Texture islands share the same mip-safe atlas as ammo.
  function add(g, paint, xyz = origin, rot = origin, scale = 1, tile = lit ? LENS : CASE) {
    const start = p.length / 3
    q.setFromEuler(euler.set(rot[0], rot[1], rot[2], rot[3] ?? 'XYZ'))
    transform.compose(pos.set(...xyz), q, Array.isArray(scale) ? norm.set(...scale) : norm.setScalar(scale))
    normalMatrix.getNormalMatrix(transform)
    const a = g.attributes
    if (paint != null) color.set(paint)
    for (let i = 0; i < a.position.count; i++) {
      pos.fromBufferAttribute(a.position, i).applyMatrix4(transform)
      norm.fromBufferAttribute(a.normal, i).applyMatrix3(normalMatrix).normalize()
      p.push(pos.x, pos.y, pos.z)
      n.push(norm.x, norm.y, norm.z)
      if (paint == null) color.fromBufferAttribute(a.color, i)
      const brightness = lit ? 1.72 : 1.1 + 0.14 * norm.y + Math.min(0.08, 0.1 * pos.z)
      c.push(color.r * brightness, color.g * brightness, color.b * brightness)
      if (paint == null) uv.push(a.uv.getX(i), a.uv.getY(i))
      else {
        const u = a.uv?.getX(i) ?? 0.5,
          v = a.uv?.getY(i) ?? 0.5
        uv.push(
          0.5 * (tile % 2) + 0.019 + 0.462 * (u < 0 || u > 1 ? 0.5 + 0.2 * Math.sin(u * 4) : u),
          0.5 * (tile >> 1) + 0.019 + 0.462 * (v < 0 || v > 1 ? 0.5 + 0.2 * Math.sin(v * 4) : v)
        )
      }
    }
    const first = ix.length
    if (g.index) for (let i = 0; i < g.index.count; i++) ix.push(start + g.index.getX(i))
    else for (let i = 0; i < a.position.count; i++) ix.push(start + i)
    if (levels) distanceIndices(distant, g, start, ix, first)
  }
  function mesh(mat, name) {
    if (!ix.length) return
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(n, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(ix)
    g.computeBoundingSphere()
    if (levels) storeDistance(levels, g, distant)
    const o = new T.Mesh(g, mat)
    o.name = name + (lit ? ' light' : ' shell')
    return o
  }
  return {
    add,
    mesh,
    box(paint, xyz, size, rad = 0.035, rot = origin, tile) {
      const g = rad ? new RoundedBoxGeometry(...size, 1, rad) : new T.BoxGeometry(...size)
      add(g, paint, xyz, rot, 1, tile)
    },
    ring(paint, xyz, r, w, rot = origin, arc = TAU, tile) {
      add(
        new T.TorusGeometry(r, w, 7, Math.max(7, Math.ceil((40 * arc) / TAU)), arc),
        paint,
        xyz,
        rot,
        1,
        tile
      )
    },
    orb(paint, xyz, r, rot = origin, tile) {
      add(new T.SphereGeometry(1, 24, 14), paint, xyz, rot, r, tile)
    },
    drum(paint, xyz, r, depth, rot = zUp, top = r, sides = 32, tile) {
      add(new T.CylinderGeometry(top, r, depth, sides), paint, xyz, rot, 1, tile)
    },
    plate(paint, path, z, depth, bevel = 0.025, xyz = origin, rot = origin, scale = 1, tile) {
      const shape = new T.Shape(path.map(([x, y]) => new T.Vector2(x, y)))
      const g = new T.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: !!bevel,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 2,
        curveSegments: 14
      })
      g.translate(0, 0, z - depth * 0.5)
      const attr = g.attributes.uv
      for (let i = 0; i < attr.count; i++) attr.setXY(i, 0.5 + 0.46 * attr.getX(i), 0.5 + 0.46 * attr.getY(i))
      add(g, paint, xyz, rot, scale, tile)
    },
    pipe(paint, points, w, segments = 40, tile) {
      const curve = new T.CatmullRomCurve3(points.map(x => new T.Vector3(...x)))
      add(new T.TubeGeometry(curve, segments, w, 8, false), paint, origin, origin, 1, tile)
    }
  }
}

export function kit(levels) {
  const body = surface(false, levels),
    light = surface(true, levels)
  return {
    body,
    light,
    build(parent, materials, name) {
      const shell = body.mesh(materials.shell, name),
        glow = light.mesh(materials.glow, name)
      if (shell) parent.add(shell)
      if (glow) parent.add(glow)
    }
  }
}
