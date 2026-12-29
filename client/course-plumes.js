import * as T from 'three'
import { texture } from './textures.js'
import { randomSource } from './lido-batch.js'

const { sin, cos, min, max, PI } = Math

function mistMap() {
  const random = randomSource(7844)
  return texture(128, 128, c => {
    for (let i = 0; i < 164; i++) {
      const a = 2 * PI * random()
      const r = 49 * random() ** 0.75
      const x = 64 + cos(a) * r,
        y = 64 + sin(a) * r
      const width = (18 - r * 0.21) * (random() + 0.23)
      const fog = c.createRadialGradient(x, y, 0, x, y, width)
      fog.addColorStop(0, '#fff9')
      fog.addColorStop(0.45, '#fffd')
      fog.addColorStop(1, '#fff0')
      c.fillStyle = fog
      c.fillRect(x - width, y - width, 2 * width, 2 * width)
    }
  })
}

// Folded blades curl on the way down. Their two sides catch the sun
// alternately, without animated textures or per-petal materials.
function rose() {
  const g = new T.PlaneGeometry(1, 1, 4, 4)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i),
      v = p.getY(i)
    p.setXYZ(i, u * (1.08 + 0.5 * v - 1.23 * v * v), v - 0.74 * u * u * v, 0.95 * u * u + 0.34 * v * v)
  }
  g.computeVertexNormals()
  return g
}

export function coursePlumes(group, track, software) {
  if (track.id === 'nami') return () => {}
  const pose = new T.Object3D(),
    colour = new T.Color()
  const cones = []
  function batch(name, geometry, material, limit) {
    const mesh = new T.InstancedMesh(geometry, material, limit)
    mesh.name = 'Course · ' + name
    mesh.frustumCulled = false
    mesh.visible = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    cones.push(mesh)
    group.add(mesh)
    return mesh
  }
  const clouds = batch(
    'mist',
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: mistMap(),
      transparent: true,
      opacity: 0.38,
      depthWrite: false
    }),
    120
  )
  const water = track.id === 'delta' || track.id === 'lido'
  const stone = batch(
    water ? 'spray' : 'rockfall',
    new T.IcosahedronGeometry(1),
    water ? new T.MeshBasicMaterial() : new T.MeshLambertMaterial({ flatShading: true }),
    420
  )
  const petals =
    track.id === 'delta' &&
    batch('rose festival', rose(), new T.MeshLambertMaterial({ side: T.DoubleSide }), 520)

  const rng = randomSource(1982)
  const table = Array.from({ length: 520 }, () => [rng(), rng(), rng(), rng(), rng()])
  function draw(mesh, c, k) {
    pose.updateMatrix()
    mesh.setMatrixAt(mesh.count, pose.matrix)
    mesh.setColorAt(mesh.count++, colour.setHex(c).multiplyScalar(k))
  }
  return (kind, station, side, age, camera, scale) => {
    for (const mesh of cones) mesh.visible = false
    if (!kind || !camera || !['blast', 'slide', 'steam', 'surf', 'spill', 'petals'].includes(kind)) return
    const p = track.sample(station)
    if (camera.position.distanceToSquared(p) > 270 ** 2) return
    const compact = software || scale < 0.8
    const cx = cos(p.heading),
      sz = sin(p.heading)
    const set = (x, y, z) => pose.position.set(p.x + cx * x + sz * z, p.y + y, p.z + sz * x - cx * z)
    function mist(size, x, y, z, c, k, roll) {
      set(x, y, z)
      pose.quaternion.copy(camera.quaternion)
      pose.rotateZ(roll)
      pose.scale.set(size, size * 1.11, 1)
      draw(clouds, c, k)
    }
    for (const mesh of cones) mesh.count = 0
    if (kind === 'petals') {
      for (let i = 0; i < (compact ? 240 : 520); i++) {
        const [a, b, c, d, e] = table[i]
        const t = age - a * 1.5
        if (t < 0) continue
        const height = 5.6 + 4.7 * c + 4 * sin(min(1, t) * PI * 0.94) - 3.7 * t
        if (height < 0.14) continue
        const width = max(-8, 14 - t * (5 + 10 * d)) + sin(t * 5 + a * 6)
        set((i % 2 ? 1 : -1) * width, height, (b - 0.5) * 43 + t * 4)
        pose.rotation.set(t * 5 + e * 14, c * 7 + t * 3, b * 11 + t * 8)
        pose.scale.setScalar(
          (0.09 + 0.19 * e) * min(1, height, 5 - age, pose.position.distanceToSquared(camera.position) * 0.11)
        )
        draw(petals, i % 9 === 0 ? 0xffdfa9 : i % 3 ? 0xda1235 : 0xfe6552, 1.17)
      }
    } else if (kind === 'steam') {
      // Stagger two pressure releases along the elevated insulated main.
      for (let i = 0; i < (compact ? 52 : 116); i++) {
        const [a, b, c, d, e] = table[i]
        const t = age - a * 1.65 - (i % 2) * 0.42
        if (t <= 0) continue
        const u = min(1, t * 1.37)
        const size = (0.61 + u * (4 + 6 * d)) * min(1, 5 - age, max(0, 3.7 - t))
        mist(
          size,
          side * (14.8 - 8 * u + u * (c - 0.5) * 5),
          3.6 + u * (5 + 6 * b) + t * 1.6,
          (i % 2 ? 10 : -8) + t * 3 + (e - 0.5) * size,
          0xf4f7ff,
          0.83 + e * 0.68,
          d * 6 + t
        )
      }
    } else if (kind === 'spill') {
      // Three separate arcing jets spill out of the aqueduct channel.
      // The faster outer sheet breaks into droplets and a low mist.
      for (let i = 0; i < (compact ? 198 : 420); i++) {
        const [a, b, c, d, e] = table[i]
        const stream = i % 3
        const t = age - 2.06 * b - stream * 0.14
        if (t < 0 || t > 1.63) continue
        const v = 13 + stream * 1.8 + c * 1.96
        const y = 0.44 + t * (v - 11.8 * t)
        if (y < -0.1) continue
        const z = (stream - 1) * 11 + (a - 0.5) * (1.45 + t * t * 2.6)
        const velocity = 4.15 + c * 1.46
        set(side * (16.6 - velocity * t), y, z)
        pose.rotation.set(0, 0, Math.atan2(side * velocity, v - 23.6 * t))
        pose.scale.set(0.053 + 0.094 * d, (0.27 + 0.49 * e) * min(1, 1.86 - t), 0.112)
        draw(stone, c > 0.55 ? 0xe2fbff : 0x7bc3d4, 0.68 + e * 0.79)
      }
      for (let i = 0; i < (compact ? 38 : 76); i++) {
        const [a, b, c, d, e] = table[i]
        const t = age - b * 2 - (i % 3) * 0.14
        if (t < 0.36 || t > 2.3) continue
        mist(
          (1.5 + 4 * e) * min(1, (t - 0.36) * 2, 2.3 - t),
          side * (15.4 - min(t, 1.35) * 4.24),
          0.6 + 1.56 * d + max(0, sin((t - 0.16) * PI * 0.95)) * 3.22,
          ((i % 3) - 1) * 11 + (a - 0.5) * 5,
          c < 0.41 ? 0x6ba6be : 0xe6f8ff,
          0.58 + c,
          4 * d + t
        )
      }
    } else if (water) {
      // Water leaves the lip in successive lobes. A dense, blue-grey
      // base gives way to a sparse sunlit fringe and blowing spindrift.
      for (let i = 0; i < (compact ? 215 : 420); i++) {
        const [a, b, c, d, e] = table[i]
        const z = (a - 0.5) * 34
        const t = age - b * 0.61 - 0.016 * (z + 17)
        const lift = 19 + 4 * cos(0.39 * z)
        const y = -1.1 + t * (lift * (0.55 + 0.66 * c) - 10.1 * t)
        if (t < 0 || y < -2) continue
        const x = side * max(9, 15.2 + t * (d * 5 - 6.1))
        set(x, y, z + 1.9 * t)
        pose.rotation.set(t - d, d * 3, side * (0.23 + c * 0.2))
        pose.scale.set(0.022 + d * 0.081, (0.11 + e * 0.45) * max(0.18, 1 - t * 0.33), 0.051)
        draw(stone, 0xcceaff, 1.2 + c * 1.42)
      }
      for (let i = 0; i < (compact ? 48 : 96); i++) {
        const [a, b, c, d, e] = table[i]
        const z = (a - 0.5) * 35
        const t = age - b * 0.4 - 0.017 * (z + 18)
        if (t <= 0) continue
        const peak = 10.8 + 3.6 * cos(0.39 * z)
        const puff = min(1, t * 3) * min(1, max(0, 3.9 - t) * 0.72)
        const y = peak * (0.21 + 0.77 * c) * max(0, sin(min(PI, t * 1.67))) + 0.88 * t
        mist(
          (4 + d * 6) * puff,
          side * (15.7 - min(t, 1.5) * 3.1 * c),
          y,
          z + t * 1.4,
          c < 0.31 ? 0x81b3bb : 0xe6f8ff,
          0.69 + c + e * 0.27,
          4 * d + t * 0.61
        )
      }
    } else {
      const slide = kind === 'slide'
      const start = slide ? 24 : 2
      for (let i = 0; i < (compact ? 128 : 315); i++) {
        const [a, b, c, d, e] = table[i]
        const t = age - b * (slide ? 0.96 : 0.42)
        if (t < 0) continue
        const core = !slide && i % 27 === 0
        const speed = slide ? 2 + 3 * c : core ? 21 + 5 * c : 9 + 14 * c
        const y = start + t * (speed - t * 10.7)
        if (y < -11) continue
        const x = side * max(13.7, (slide ? 24 : 19) + t * (slide ? -6 : 16 * d - 8))
        set(x, y, (a - 0.5) * 24 + t * (16 * e - 8))
        pose.rotation.set(t * 5 + d, e * 6, t * 3 + c * 9)
        const r = core ? 1.18 + c * 0.69 : (slide ? 1.8 : 0.76) * (0.09 + e ** 4)
        pose.scale.set(r, r * 1.62, r * 0.77)
        draw(stone, slide ? 0x857c72 : core ? 0x412621 : 0x82432a, 0.46 + d * 0.68)
      }
      for (let i = 0; i < (compact ? 42 : 85); i++) {
        const [a, b, c, d, e] = table[i]
        const t = age - b * (slide ? 1.63 : 0.57)
        if (t <= 0) continue
        const size = (5 + 9 * e) * min(1, t * 3.4) * min(1, (5 - age) * 0.95)
        const y = slide ? max(0, 20 - 11 * t * t) + c * 4 : c * min(1, t * 1.3) * 12 + 1.7 * t
        mist(
          size,
          side * (17 + a * 6 - min(5, t * 2.2)),
          y,
          (d - 0.5) * 34 + t * 2,
          slide ? 0xc5b7ae : c < 0.38 ? 0x664031 : 0xd49566,
          0.34 + 0.77 * c + 0.17 * t,
          e * 10 + t * 0.57
        )
      }
    }
    for (const mesh of cones) {
      if (!mesh.count) continue
      mesh.visible = true
      for (const [attribute, n] of [
        [mesh.instanceMatrix, 16],
        [mesh.instanceColor, 3]
      ]) {
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(0, n * mesh.count)
        attribute.needsUpdate = true
      }
    }
  }
}
