import * as T from 'three'
import { hamlet, villageBatch } from './hamlet.js'
import { citadel } from './citadel.js'
import { courseTextures } from './textures.js'
import { randomSource } from './lido-batch.js'

const { sin, cos, min, max, floor, hypot } = Math

// A near-road height constraint keeps the stone foundations seated on
// both sides of a fork. Away from the road the hill continues under the keep.
export function* valeGround(group, track, software) {
  const bins = new Map()
  const key = (x, z) => floor(x / 64) + 64 * floor(z / 64)
  function add(p, width) {
    const k = key(p.x, p.z)
    for (let x = -1; x <= 1; x++)
      for (let z = -1; z <= 1; z++) {
        const i = k + x + z * 64
        if (!bins.has(i)) bins.set(i, [])
        bins.get(i).push({ x: p.x, z: p.z, h: p.y, width })
      }
  }
  for (let s = 0; s < track.length; s += 5) add(track.sample(s), 9)
  for (const c of track.cuts) for (let s = c.start; s < c.end; s += 4) add(track.sample(s, 0, c.route), 4)
  const loader = courseTextures(group)
  const map = loader.load('/lido/turf.webp')
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  // Keep the full grid under the route. Stretch its outer rings instead
  // of rendering the same dense mesh all the way to the skyline.
  const step = software ? 6 : 4
  function axis(center, near, far) {
    const points = [center]
    for (let d = step; d < far; d += d >= near ? step * 4 : step) {
      points.unshift(center - d)
      points.push(center + d)
    }
    return [center - far, ...points, center + far]
  }
  const xs = axis(144, 672, 1080),
    zs = axis(0, 408, 840)
  const nx = xs.length,
    nz = zs.length
  const g = new T.PlaneGeometry(2160, 1680, nx - 1, nz - 1).rotateX(-Math.PI / 2).translate(144, 0, 0)
  const { position, uv } = g.attributes
  const color = new T.BufferAttribute(new Float32Array(position.count * 3), 3)
  const tint = new T.Color(),
    slate = new T.Color(0x536577),
    rand = randomSource(1401)
  const positions = [],
    tex = [],
    indices = [],
    shades = []
  const shadow = new Float32Array(position.count)
  function crown(x, y, z, size, tile, near) {
    const u = tile * 0.25 + 0.003,
      v = 0.754,
      tilt = rand() * 3
    // Stagger the crown lobes so their centres don't meet at one seam.
    const planes = near ? 3 : 2
    for (let n = 0; n < planes; n++) {
      const i = positions.length / 3,
        a = tilt + (n * Math.PI) / planes
      const dx = cos(a) * size * 0.5,
        dz = sin(a) * size * 0.5
      const cx = x + (near ? dz * 0.36 : 0)
      const cz = z - (near ? dx * 0.36 : 0)
      const top = y + size * (near ? 0.91 + 0.085 * cos(3 * n + tilt) : 1)
      positions.push(cx - dx, y, cz - dz, cx + dx, y, cz + dz, cx + dx, top, cz + dz, cx - dx, top, cz - dz)
      tex.push(u, v, u + 0.244, v, u + 0.244, v + 0.242, u, v + 0.242)
      indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
      shades.push(0.18, 0.21, 0.16, 0.18, 0.21, 0.16, 0.91, 0.95, 0.7, 0.91, 0.95, 0.7)
    }
  }
  for (let j = 0; j < nz; j++) {
    for (let i = j * nx; i < (j + 1) * nx; i++) {
      const x = xs[i % nx],
        z = zs[j]
      let d = Infinity,
        grade = 0,
        ceiling = Infinity
      for (const p of bins.get(key(x, z)) || []) {
        const r = Math.sqrt((p.x - x) ** 2 + (p.z - z) ** 2) - p.width
        if (r < d) {
          d = r
          grade = p.h
        }
        ceiling = min(ceiling, p.h - 1.55 + max(0, r - 5) * 0.92)
      }
      const ridge = 83 * Math.exp(-(((x - 585) / 305) ** 2 + ((z + 253) / 209) ** 2))
      const far = T.MathUtils.smoothstep(hypot(x - 130, z * 1.24), 610, 910)
      const base =
        12 +
        ridge +
        5 * sin(x * 0.025) +
        4 * cos(z * 0.036 + x * 0.009) +
        far *
          (145 +
            41 * cos(x * 0.019 + sin(z * 0.013)) +
            30 * sin(z * 0.037) +
            14 * sin(x * 0.103 + z * 0.079) +
            9 * cos(z * 0.125 - x * 0.06))
      const h = min(ceiling, T.MathUtils.lerp(grade - 1.65, base, T.MathUtils.smoothstep(d, 19, 54)))
      position.setXYZ(i, x, h, z)
      uv.setXY(i, x / 19, (z + h * 0.43) / 19)
      const a = x + 0.29 * z + 5 * sin(z * 0.043),
        b = z - 0.24 * x
      const plot = floor(a / 48) * 31 + floor(b / 92) * 11
      const land = sin(plot * 5.28)
      const crops = land > 0.06 && h < 65 && d > 6
      tint.set(crops ? (land > 0.5 ? 0xffcb65 : 0xd8d77e) : h > 83 ? 0x82986e : 0x97bf66)
      tint.multiplyScalar(
        (1.38 + 0.22 * cos(a * 1.31) + 0.17 * sin(b * 0.17)) * (0.48 + 0.52 * T.MathUtils.smoothstep(d, 0, 8))
      )
      const rock = T.MathUtils.smoothstep(h, 56, 128)
      tint.lerp(slate, rock * (0.55 + 0.21 * sin(x * 0.065 + z * 0.139))).multiplyScalar(1 - 0.28 * rock)
      color.setXYZ(i, tint.r, tint.g, tint.b)
      if (d > 28 && !crops && h < 119 && rand() < (software ? 0.31 : 0.18) && hypot(x - 130, z) < 750) {
        const size = 7 + rand() * 10
        crown(x, h - size * 0.17, z, size, floor(rand() * 4), d < 75)
        // Store the strongest canopy occlusion. Overlapping crowns must
        // leave some indirect light on the forest floor.
        for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
          const k = i + dz * nx + dx
          const r = ((dx - 0.45) ** 2 + (dz - 0.55) ** 2) * step ** 2 / (size * size)
          shadow[k] = max(shadow[k], 0.58 * max(0, 1 - 1.6 * r) ** 2)
        }
      }
    }
    if (j % 32 === 0) yield
  }
  for (let i = 0; i < shadow.length; i++) {
    if (!shadow[i]) continue
    const k = 1 - shadow[i]
    color.setXYZ(i, color.getX(i) * k, color.getY(i) * k, color.getZ(i) * k)
  }
  g.setAttribute('color', color)
  g.computeVertexNormals()
  const earth = new T.Mesh(g, new T.MeshLambertMaterial({ map, vertexColors: true }))
  earth.name = 'Bellfort · strip fields'
  earth.receiveShadow = true
  group.add(earth)
  const leaves = loader.load('/lido/groves.webp')
  leaves.colorSpace = T.SRGBColorSpace
  const trees = new T.BufferGeometry()
  trees.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  trees.setAttribute('uv', new T.Float32BufferAttribute(tex, 2))
  trees.setAttribute('color', new T.Float32BufferAttribute(shades, 3))
  trees.setIndex(indices)
  const grove = new T.Mesh(
    trees,
    new T.MeshBasicMaterial({ map: leaves, vertexColors: true, alphaTest: 0.48, side: T.DoubleSide })
  )
  grove.name = 'Bellfort · oak groves'
  group.add(grove)
}

export function* addValeSteps(group, track, software) {
  yield* valeGround(group, track, software)
  const b = villageBatch(group, software)
  yield
  hamlet(group, track, software, b)
  yield
  citadel(group, track, software, b)
  yield
  return b.finish(track)
}
