import { leafEdges } from './leaf-edges.js'
import * as T from 'three'
import { hamletSteps, villageBatch } from './hamlet.js'
import { siegeSteps } from './vale-siege.js'
import { citadel } from './citadel.js'
import { courseTextures } from './textures.js'
import { roadVisibility } from './road-culling.js'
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
  const branches = []
  const rows = []
  const growth = randomSource(6218)
  function crown(x, y, z, size, tile, near) {
    // The fourth atlas cell is a tall cypress, never a broadleaf crown.
    if (tile === 3) tile = 4
    const hedge = size < 4
    const tilt = hedge ? 1.87 : rand() * 3
    const reach = size * (0.84 + growth() * 0.46)
    const hue = 0.35 + growth() * 0.27
    function leaf(a, cx, base, cz, width, height, species, energy) {
      const u = (species % 4) * 0.25 + 0.001,
        v = species === 4 ? 0.501 : 0.751
      const dx = cos(a) * width * 0.5,
        dz = sin(a) * width * 0.5
      const first = positions.length / 3
      for (let t = 0; t <= 1; t++) {
        const across = 2 * t - 1
        // A single plane avoids a hard cut at the fold as boughs
        // fade out at grazing angles. The sunward end is
        // lighter, with dark occluded inner leaves around the fork.
        const xx = cx + dx * across,
          zz = cz + dz * across
        const c = hue * energy * (1 - 0.21 * across * cos(a - 0.89))
        // The texture root is 21% up each spray. Keep the base
        // directly over its branch even as the exposed tip leans.
        positions.push(xx + dz * 0.025, base, zz - dx * 0.025,
          xx - dz * 0.095, base + height, zz + dx * 0.095)
        tex.push(u + 0.248 * t, v, u + 0.248 * t, v + 0.248)
        shades.push(0.15 * c, 0.21 * c, 0.25 * c, 0.76 * c, 0.91 * c, 0.82 * c)
      }
      indices.push(first, first + 2, first + 3, first, first + 3, first + 1)
    }
    if (hedge) {
      leaf(tilt, x, y - size * 0.15, z, step * 1.68, size * 0.88, 0, 0.76)
      leaf(tilt + 1.14, x, y - size * 0.16, z, size * 1.28, size * 0.67, 4, 0.88)
      return
    }
    if (!near) {
      for (let n = 0; n < 2; n++)
        leaf(tilt + (n * Math.PI) / 2, x, y - size * 0.28, z, reach, size * 1.06, tile, 0.84)
      return
    }
    // The downy oak has a low fork and a broad crown with slivers
    // of sky between its drooping outer limbs.
    const fork = [
      x + size * 0.073 * cos(tilt),
      y + size * (0.14 + 0.22 * growth()),
      z + size * 0.085 * sin(tilt)
    ]
    branches.push([[x, y - size * 0.19, z], fork, size * 0.032, size * 0.016])
    for (let n = 0; n < 5; n++) {
      const a = tilt + n * 2.39996 + 0.67 * growth()
      const radius = reach * (0.18 + growth() * 0.17)
      const cx = x + radius * cos(a),
        cz = z + radius * sin(a)
      const base = y + size * (0.095 + growth() * 0.28)
      const light = 0.78 - 0.31 * cos(a - 0.89)
      const height = size * (0.42 + growth() * 0.17)
      leaf(a + Math.PI / 2, cx, base, cz, reach * 0.54, height, n === 2 ? 1 : tile, light)
      branches.push([fork, [cx, base + 0.22 * height, cz], size * 0.014, size * 0.003])
    }
    branches.push([fork, [x, y + size * 0.61, z], size * 0.015, size * 0.004])
    for (let k = 0; k < 2; k++)
      leaf(tilt + (k * Math.PI) / 2, x, y + size * 0.49, z, reach * 0.64, size * 0.53, tile, 1.05)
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
        T.MathUtils.smoothstep(d, 22, 50) *
          (4.3 * sin(x * 0.076 + z * 0.08) + 1.7 * sin(z * 0.12 - x * 0.06) + 0.45 * sin(z * 0.2 + x * 0.14)) +
        5 * sin(x * 0.025) +
        4 * cos(z * 0.036 + x * 0.009) +
        far *
          (94 +
            21 * cos(x * 0.009 + sin(z * 0.014)) +
            15 * sin(z * 0.021 + cos(x * 0.016)) +
            5 * sin(x * 0.055 + z * 0.039) +
            2 * cos(z * 0.095 - x * 0.06))
      // The overlapping foothills break up the haze below the distant
      // ridgeline. Preserve the road and split route height constraints.
      const fold = cos(x * 0.027 - z * 0.018 + 0.41 * sin(z * 0.035))
      const spur =
        52 * Math.exp(-(((x + 225) / 131) ** 2 + ((z - 430) / 121) ** 2)) +
        54 * Math.exp(-(((x + 329) / 78) ** 2 + ((z - 168) / 68) ** 2)) +
        64 * Math.exp(-(((x + 543) / 79) ** 2 + ((z - 203) / 111) ** 2))
      const hill = base + spur * (0.88 + 0.24 * fold + 0.12 * sin(z * 0.068 + x * 0.051))
      const h = min(ceiling, T.MathUtils.lerp(grade - 1.65, hill, T.MathUtils.smoothstep(d, 19, 54)))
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
      const hollow = sin(z * 0.21 + x * 0.06) + 0.81 * cos(x * 0.095 - z * 0.06)
      tint.multiplyScalar(1 - 0.26 * T.MathUtils.smoothstep(hollow, 0.26, 1.6))
      color.setXYZ(i, tint.r, tint.g, tint.b)
      // The hedge follows the long side of each field. Its dark base
      // fixes the row to the slope without separate shadow geometry.
      if (d > 18 && d < 63 && crops && Math.abs(a % 48) < step * 1.35) {
        const r = 2.7 + 0.83 * cos(z * 0.24 + x * 0.31)
        crown(x, h - 0.24, z, r, 0, false)
        shadow[i] = max(shadow[i], 0.51)
      }
      const hillside = spur > 24 && h > 32
      if (
        d > 28 &&
        (hillside || !crops) &&
        h < 143 &&
        rand() < (hillside ? 0.49 : software ? 0.31 : 0.18) &&
        hypot(x - 130, z) < 750
      ) {
        const size = 7 + rand() * 10
        crown(x, h, z, size, floor(rand() * 4), d < 62)
        // Store the strongest canopy occlusion. Overlapping crowns must
        // leave some indirect light on the forest floor.
        for (let dz = -2; dz <= 2; dz++)
          for (let dx = -2; dx <= 2; dx++) {
            const k = i + dz * nx + dx
            const r = (((dx - 0.45) ** 2 + (dz - 0.55) ** 2) * step ** 2) / (size * size)
            shadow[k] = max(shadow[k], 0.58 * max(0, 1 - 1.6 * r) ** 2)
          }
      }
      // Low scrub in moist hollows, below the tall oak crowns.
      if (d > 15 && d < 65 && hollow > 0.16 && h < 74 && !crops && growth() < 0.65) {
        crown(x, h - 0.15, z, 1.74 + 1.9 * growth(), 4, false)
        shadow[i] = max(shadow[i], 0.39)
      }
      // Split the long rows at spatial boundaries. A single visible
      // tree used to submit every other tree across the whole valley.
      if (i % 8 === 7 && indices.length && rows.at(-1) !== indices.length) rows.push(indices.length)
    }
    if (rows.at(-1) !== indices.length && indices.length) rows.push(indices.length)
    if (j % 8 === 0) yield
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
  // The fortress, viaduct and village hide a large portion of the
  // slopes. Populate depth with their opaque stonework first.
  earth.renderOrder = 3
  group.add(earth)
  const leaves = loader.load('/lido/groves.webp')
  leaves.colorSpace = T.SRGBColorSpace
  leaves.anisotropy = 2
  const trees = new T.BufferGeometry()
  trees.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  trees.setAttribute('uv', new T.Float32BufferAttribute(tex, 2))
  trees.setAttribute('color', new T.Float32BufferAttribute(shades, 3))
  trees.setIndex(indices)
  const grove = new T.Mesh(
    trees,
    leafEdges(new T.MeshBasicMaterial({ map: leaves, vertexColors: true, alphaTest: 0.5, side: T.DoubleSide }))
  )
  grove.name = 'Bellfort · oak groves'
  grove.renderOrder = 4
  group.add(grove)
  // Compact contiguous rows using the road's index buffer path. Keep
  // normals shared across tiles and preserve a single draw for each layer.
  const visibility = roadVisibility()
  const ends = []
  // Finish at each edge, including the last partial cell. Otherwise its
  // bounding box spans the entire row and can never be rejected.
  for (let j = 0; j < nz - 1; j++) {
    const first = j * (nx - 1)
    for (let i = 0; i < nx - 1; i += 12) ends.push(6 * (first + min(i + 12, nx - 1)))
  }
  visibility.register(earth, ends)
  visibility.register(grove, rows)
  return { branches, visibility }
}

export function* addValeSteps(group, track, software) {
  const { branches, visibility } = yield* valeGround(group, track, software)
  const b = villageBatch(group, software)
  yield
  for (const [root, tip, r, t] of branches) b.beam(root, tip, r, t, 0xbba48a, 4, 'bark')
  yield* hamletSteps(group, track, software, b)
  yield
  citadel(group, track, software, b)
  yield
  const siege = yield* siegeSteps(group, track, b, software)
  const animate = yield* b.finishSteps(track)
  return (time, dt, camera, scale, sunMap, live, me) => {
    const lens = visibility.update(camera)
    animate(time, dt, camera, scale, sunMap, live)
    siege(time, camera, live, me, lens)
  }
}
