import { terraces } from './terraces.js'
import { leafEdges } from './leaf-edges.js'
import * as T from 'three'
import { hamletSteps, villageBatch } from './hamlet.js'
import { marketPeople } from './market-people.js'
import { siegeSteps } from './vale-siege.js'
import { citadelSteps } from './citadel.js'
import { courseTextures } from './textures.js'
import { roadVisibility } from './road-culling.js'
import { randomSource } from './lido-batch.js'
import { listsGround, listsSteps } from './vale-lists.js'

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
  for (let s = 0; s < track.length; s += 5) {
    add(track.sample(s), 9)
    if (s % 500 === 0) yield
  }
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
  // Fill the final grid directly. Constructing and transforming a uniform
  // PlaneGeometry first allocated four large arrays we immediately replaced.
  const g = new T.BufferGeometry()
  g.parameters = { width: 2160, height: 1680, widthSegments: nx - 1, heightSegments: nz - 1 }
  const position = new T.BufferAttribute(new Float32Array(nx * nz * 3), 3)
  const normal = new T.BufferAttribute(new Float32Array(nx * nz * 3), 3)
  const uv = new T.BufferAttribute(new Float32Array(nx * nz * 2), 2)
  const Index = nx * nz > 65535 ? Uint32Array : Uint16Array
  const grid = new Index((nx - 1) * (nz - 1) * 6)
  g.setIndex(new T.BufferAttribute(grid, 1))
  g.setAttribute('position', position)
  g.setAttribute('normal', normal)
  g.setAttribute('uv', uv)
  yield
  const color = new T.BufferAttribute(new Float32Array(position.count * 3), 3)
  const tint = new T.Color(),
    slate = new T.Color(0x536577),
    rand = randomSource(1401)
  const sprays = []
  const palette = [0xffdc87, 0xc8d87e, 0x82986e, 0x97bf66].map(value => new T.Color(value))
  const shadow = new Float32Array(position.count)
  const branches = []
  // Keep all sprays of a crown together. Flush a band of planting sites
  // at a time so distant, unrelated trees never share a long row's bounds.
  const cluster = 3
  const thickets = Array.from({ length: Math.ceil(nx / cluster) }, () => [])
  const groveEnds = []
  const growth = randomSource(6218)
  const { clearing, grade: gradeLists } = listsGround(track)
  function crown(index, y, size, tile, near, axis) {
    const x = position.getX(index),
      z = position.getZ(index)
    // Keep the planting sequences intact beyond the field.
    const omit = clearing(x, z)
    const start = branches.length
    const thicket = thickets[floor((index % nx) / cluster)]
    // The fourth atlas cell is a tall cypress, never a broadleaf crown.
    if (tile === 3) tile = 4
    const hedge = size < 4
    // The ragged thickets in wet hollows are independent of the plot
    // boundaries. Keep their orientation out of the planting sequence.
    const tilt = axis ?? (hedge ? x * 0.73 + z * 1.237 + sin(x * 0.42 - z * 0.25) : rand() * 3)
    const reach = size * (0.84 + growth() * 0.46)
    const hue = 0.35 + growth() * 0.27
    function leaf(a, cx, base, cz, width, height, species, energy) {
      if (omit) return
      const u = (species % 4) * 0.25 + 0.001,
        v = species === 4 ? 0.501 : 0.751
      const dx = cos(a) * width * 0.5,
        dz = sin(a) * width * 0.5
      thicket.push({
        cx,
        base,
        cz,
        dx,
        dz,
        height,
        u,
        v,
        light: hue * energy,
        slope: 0.21 * cos(a - 0.89),
        root: hedge ? index : -1
      })
    }
    if (hedge) {
      const span = tile === 0 ? step * 1.68 : min(step * 1.68, size * 1.35)
      leaf(tilt, x, y - size * 0.15, z, span, size * 0.88, 0, 0.76)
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
    if (omit) branches.length = start
  }
  // Emit small squares once their last row is ready. Keep the vertices
  // shared and accumulate normals in the same order as Three's index walk.
  const patch = 4
  const ends = []
  let firstRow = 0,
    nextIndex = 0
  const aPoint = new T.Vector3(),
    bPoint = new T.Vector3(),
    cross = new T.Vector3()
  function face(k, a, b, c) {
    grid[k] = a
    grid[k + 1] = b
    grid[k + 2] = c
    bPoint.fromBufferAttribute(position, b)
    cross
      .fromBufferAttribute(position, c)
      .sub(bPoint)
      .cross(aPoint.fromBufferAttribute(position, a).sub(bPoint))
    for (let i = k; i < k + 3; i++) {
      const v = grid[i] * 3
      normal.array[v] += cross.x
      normal.array[v + 1] += cross.y
      normal.array[v + 2] += cross.z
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
        T.MathUtils.smoothstep(d, 22, 50) *
          (4.3 * sin(x * 0.076 + z * 0.08) +
            1.7 * sin(z * 0.12 - x * 0.06) +
            0.45 * sin(z * 0.2 + x * 0.14)) +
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
      const slope = T.MathUtils.lerp(grade - 1.65, hill, T.MathUtils.smoothstep(d, 19, 54))
      const h = gradeLists(x, z, min(ceiling, slope))
      position.setXYZ(i, x, h, z)
      uv.setXY(i, x / 19, (z + h * 0.43) / 19)
      const a = x + 0.29 * z + 5 * sin(z * 0.043),
        b = z - 0.24 * x
      const plot = floor(a / 48) * 31 + floor(b / 92) * 11
      const land = sin(plot * 5.28)
      const crops = land > 0.06 && h < 65 && d > 6
      // Measure both sides of each boundary, including plots west and
      // south of the origin. A headland of unploughed grass separates
      // the long strips. Ridges turn gently with the grade of the field.
      const long = Math.abs(a - 48 * Math.round(a / 48))
      const short = Math.abs(b - 92 * Math.round(b / 92))
      const boundary = min(long, short)
      // Leave the steep banks between fields untilled. Estimate their
      // gradient from the two adjacent samples already in this strip.
      const bank =
        crops && d > 19 && d < 106 && i >= nx && i % nx !== 0
          ? T.MathUtils.smoothstep(
              hypot(h - position.getY(i - 1), h - position.getY(i - nx)) / step,
              0.25,
              0.56
            )
          : 0
      tint.copy(palette[crops ? (land > 0.5 ? 0 : 1) : h > 83 ? 2 : 3])
      if (crops) {
        const ridge = cos(a * 0.39 + 0.083 * h + 0.45 * sin(b * 0.08))
        tint.lerp(palette[3], max(0.93 * bank, 0.89 * (1 - T.MathUtils.smoothstep(boundary, 0, 7))))
        tint.multiplyScalar((0.9 + 0.21 * ridge) * (1.15 + 0.17 * cos(plot * 8.12)))
      }
      tint.multiplyScalar(
        (1.38 + 0.22 * cos(a * 1.31) + 0.17 * sin(b * 0.17)) * (0.48 + 0.52 * T.MathUtils.smoothstep(d, 0, 8))
      )
      const rock = T.MathUtils.smoothstep(h, 56, 128)
      tint.lerp(slate, rock * (0.55 + 0.21 * sin(x * 0.065 + z * 0.139))).multiplyScalar(1 - 0.28 * rock)
      const hollow = sin(z * 0.21 + x * 0.06) + 0.81 * cos(x * 0.095 - z * 0.06)
      tint.multiplyScalar(1 - 0.26 * T.MathUtils.smoothstep(hollow, 0.26, 1.6))
      color.setXYZ(i, tint.r, tint.g, tint.b)
      // A bank of scrub follows the two plot axes, with occasional
      // uncut oaks and openings wide enough for farm traffic.
      if (d > 17 && d < 116 && crops && boundary < step * 0.92) {
        const run = long < short ? b : a
        const extent = sin(run * 0.16 + 0.65 * h) + 0.59 * sin(a * 0.11 + b * 0.19)
        if (extent > -1.06) {
          const axis = long < short ? 1.84 + 0.19 * cos(z * 0.043) : 0.24
          const r = 2.6 + 0.84 * extent
          crown(i, h - 0.24, r, 0, false, axis)
          shadow[i] = max(shadow[i], 0.54)
          if (d > 25 && extent > 0.86 && sin(0.71 * z - 0.58 * x) > 0.36) {
            crown(i, h, 6.2 + 3.6 * extent, 1, false, run)
            shadow[i] = max(shadow[i], 0.71)
          }
        }
      } else if (bank > 0.15) {
        const cover = bank + 0.41 * sin(x * 0.33 + z * 0.18) + 0.52 * cos(z * 0.35 - x * 0.11)
        if (cover > 0.82) {
          const oak = cover > 1.47 && d > 28
          crown(i, h - 0.27, oak ? 6.7 + 3.2 * bank : 1.42 + 1.15 * cover, 4, false, a)
          shadow[i] = max(shadow[i], oak ? 0.62 : 0.48)
        }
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
        crown(i, h, size, floor(rand() * 4), d < 62)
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
        crown(i, h - 0.15, 1.74 + 1.9 * growth(), 4, false)
        shadow[i] = max(shadow[i], 0.39)
      }
    }
    if ((j + 1) % cluster === 0 || j === nz - 1) {
      for (const thicket of thickets) {
        if (!thicket.length) continue
        sprays.push(...thicket)
        thicket.length = 0
        groveEnds.push(sprays.length * 6)
      }
    }
    if (j - firstRow === patch || j === nz - 1) {
      for (let left = 0; left < nx - 1; left += patch) {
        const right = min(left + patch, nx - 1)
        for (let row = firstRow; row < j; row++) {
          for (let col = left; col < right; col++) {
            const a = row * nx + col
            face(nextIndex, a, a + nx, a + 1)
            face(nextIndex + 3, a + nx, a + nx + 1, a + 1)
            nextIndex += 6
          }
        }
        ends.push(nextIndex)
      }
      firstRow = j
    }
    yield
  }
  for (let i = 0; i < shadow.length; i++) {
    if (i % 4096 === 0) yield
    aPoint.fromBufferAttribute(normal, i).normalize()
    normal.setXYZ(i, aPoint.x, aPoint.y, aPoint.z)
    if (!shadow[i]) continue
    const k = 1 - shadow[i]
    color.setXYZ(i, color.getX(i) * k, color.getY(i) * k, color.getZ(i) * k)
  }
  g.setAttribute('color', color)
  yield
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
  // Allocate the final buffers once, after the number of sprays is known.
  // Expanding four arrays of JS numbers caused GC pauses in dense rows.
  const points = new T.BufferAttribute(new Float32Array(sprays.length * 12), 3)
  const tex = new T.BufferAttribute(new Float32Array(sprays.length * 8), 2)
  const shades = new T.BufferAttribute(new Float32Array(sprays.length * 12), 3)
  const LeafIndex = sprays.length * 4 > 65535 ? Uint32Array : Uint16Array
  const indices = new LeafIndex(sprays.length * 6)
  // Use the same diagonal as the field triangles. Each shrub is rooted
  // on a grid vertex and its quarter points lie in the neighbouring cells.
  function surface(k, a, c) {
    return (
      position.getY(k) * max(0, 1 - a - c) +
      position.getY(k + 1) * min(a, 1 - c) +
      position.getY(k + nx) * min(c, 1 - a) +
      position.getY(k + nx + 1) * max(0, a + c - 1)
    )
  }
  function quarter(root, dx, dz) {
    const k = root - (dx < 0 ? 1 : 0) - (dz < 0 ? nx : 0)
    const x = position.getX(k),
      z = position.getZ(k)
    const a = (position.getX(root) + dx * 0.5 - x) / (position.getX(k + 1) - x)
    const c = (position.getZ(root) + dz * 0.5 - z) / (position.getZ(k + nx) - z)
    return surface(k, a, c) - position.getY(root)
  }

  for (let i = 0; i < sprays.length; i++) {
    if (i % 1024 === 0) yield
    const { cx, cz, height, u, v, light, slope, root } = sprays[i]
    let { base, dx, dz } = sprays[i]
    let rise = 0
    if (root >= 0) {
      let a = quarter(root, -dx, -dz)
      let b = quarter(root, dx, dz)
      // Retain long hedgerows beside level plots. Break them into
      // smaller clumps where a straight run would bridge the bank.
      const half = hypot(dx, dz)
      if (half > height * 0.77 && max(Math.abs(a), Math.abs(b)) > 0.34) {
        const shrink = (height * 0.77) / half
        dx *= shrink
        dz *= shrink
        a = quarter(root, -dx, -dz)
        b = quarter(root, dx, dz)
      }
      // Follow the grade under the opaque middle half of the spray.
      // On a crest lower the centre, in a hollow leave the root buried.
      base += min(0, (a + b) * 0.5)
      rise = b - a
    }
    const first = i * 4
    for (let t = 0; t <= 1; t++) {
      const across = 2 * t - 1,
        k = first + 2 * t
      const xx = cx + dx * across,
        zz = cz + dz * across
      const c = light * (1 - across * slope)
      // The texture root is 21% up each spray. Keep the base directly
      // over its branch even as the exposed tip leans into sunlight.
      points.setXYZ(k, xx + dz * 0.025, base + across * rise, zz - dx * 0.025)
      points.setXYZ(k + 1, xx - dz * 0.095, base + height + across * rise, zz + dx * 0.095)
      tex.setXY(k, u + 0.248 * t, v)
      tex.setXY(k + 1, u + 0.248 * t, v + 0.248)
      shades.setXYZ(k, 0.15 * c, 0.21 * c, 0.25 * c)
      shades.setXYZ(k + 1, 0.76 * c, 0.91 * c, 0.82 * c)
    }
    indices[i * 6] = indices[i * 6 + 3] = first
    indices[i * 6 + 1] = first + 2
    indices[i * 6 + 2] = indices[i * 6 + 4] = first + 3
    indices[i * 6 + 5] = first + 1
  }
  sprays.length = 0
  trees.setAttribute('position', points)
  trees.setAttribute('uv', tex)
  trees.setAttribute('color', shades)
  trees.setIndex(new T.BufferAttribute(indices, 1))
  yield
  const grove = new T.Mesh(
    trees,
    leafEdges(
      new T.MeshBasicMaterial({ map: leaves, vertexColors: true, alphaTest: 0.5, side: T.DoubleSide })
    )
  )
  grove.name = 'Bellfort · oak groves'
  grove.renderOrder = 4
  group.add(grove)
  // Keep one draw per layer and cull whole patches through the road's index buffer.
  const visibility = roadVisibility(Infinity, group.userData.deckOcclusion)
  yield* visibility.registerSteps(earth, ends)
  yield* visibility.registerSteps(grove, groveEnds)
  // At the edge of the valley the grid coarsens. All street frontages
  // are on the inner, uniform lattice. Interpolate the same diagonal
  // as face() so the earth below a verge meets its last course.
  function fields(x, z) {
    const u = (x - 144) / step + (nx - 1) / 2,
      v = z / step + (nz - 1) / 2
    const col = floor(u),
      row = floor(v),
      a = u - col,
      c = v - row
    const k = row * nx + col
    return surface(k, a, c)
  }
  const soil = yield* terraces(group, track, software, {
    visibility,
    ground: fields,
    grade: gradeLists,
    turf: earth.material,
    spans: [
      [0, 950],
      [1024, track.length]
    ],
    town: s => s < 648 || (s > 1020 && s < 1470) || s > 3192
  })
  return { branches, visibility, soil }
}

export function* addValeSteps(group, track, software) {
  const { branches, visibility, soil } = yield* valeGround(group, track, software)
  const b = villageBatch(group, software)
  yield
  for (let i = 0; i < branches.length; i++) {
    const [root, tip, r, t] = branches[i]
    b.beam(root, tip, r, t, 0xbba48a, 4, 'bark')
    if (i % 128 === 127) yield
  }
  branches.length = 0
  yield
  const stalls = yield* hamletSteps(group, track, software, b, soil)
  yield
  const tribunal = yield* listsSteps(group, b, track, software, soil)
  const trade = marketPeople(group, stalls, software)
  yield
  yield* citadelSteps(group, track, software, b)
  yield
  const siege = yield* siegeSteps(group, track, b, software)
  const animate = yield* b.finishSteps(track)
  return (time, dt, camera, scale, sunMap, live, me, ages) => {
    const lens = visibility.update(camera)
    animate(time, dt, camera, scale, sunMap, live, me, ages)
    siege(time, camera, live, me, lens, ages)
    tribunal(camera, scale, lens, live && me ? ages : null)
    trade(time, camera, lens, scale, live)
  }
}
