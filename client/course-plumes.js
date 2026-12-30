import * as T from 'three'
import { texture } from './textures.js'
import { fountainJets } from './aqueduct-show.js'
import { randomSource } from './lido-batch.js'
import { eruption } from './caldera-eruption.js'
import { steamShow } from './caldera-steam.js'
import { rockslide } from './spire-slide.js'
import { quarryShow } from './caldera-blast.js'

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
  if (track.id === 'spire') return rockslide(group, track, software)
  if (track.id === 'caldera') {
    const fallback = group.userData.calderaDust ? null : mistMap()
    const quarry = quarryShow(group, track, software, fallback)
    const steam = steamShow(group, track, software, fallback)
    const lava = eruption(group, software, fallback)
    return (kind, station, side, age, camera, scale, _me, ages) => {
      // Both banks of the fissure may be live at once.
      lava(camera, scale, ages)
      quarry(kind, station, side, age, camera, scale)
      steam.mesh.visible = false
      if (kind === 'steam' && camera && camera.position.distanceToSquared(track.sample(station)) <= 270 ** 2)
        steam.draw(age, camera, software || scale < 0.8)
    }
  }
  const pose = new T.Object3D(),
    colour = new T.Color()
  const cones = []
  function batch(name, geometry, material, limit) {
    const mesh = new T.InstancedMesh(geometry, material, limit)
    mesh.name = 'Course · ' + name
    mesh.frustumCulled = false
    mesh.visible = false
    mesh.count = 0
    // Three picks its instancing shader during grid preparation. Set up
    // the colour attribute before the first petals or spray appear.
    mesh.setColorAt(0, colour)
    mesh.instanceColor.setUsage(T.DynamicDrawUsage)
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
  const stone = batch('spray', new T.IcosahedronGeometry(1), new T.MeshBasicMaterial(), 756)
  const jets = fountainJets(group, track, software, stone, clouds)
  const petals = batch('rose festival', rose(), new T.MeshLambertMaterial({ side: T.DoubleSide }), 520)
  const rng = randomSource(1982)
  const table = Array.from({ length: 520 }, () => [rng(), rng(), rng(), rng(), rng()])
  function draw(mesh, c, k) {
    pose.updateMatrix()
    mesh.setMatrixAt(mesh.count, pose.matrix)
    mesh.setColorAt(mesh.count++, colour.setHex(c).multiplyScalar(k))
  }
  return (kind, station, side, age, camera, scale) => {
    jets.mesh.visible = false
    for (const mesh of cones) mesh.visible = false
    if (!camera || (kind !== 'spill' && kind !== 'petals')) return
    const p = track.sample(station)
    if (camera.position.distanceToSquared(p) > 270 ** 2) return
    const compact = software || scale < 0.8
    const cx = cos(p.heading),
      sz = sin(p.heading)
    const set = (x, y, z) => pose.position.set(p.x + cx * x + sz * z, p.y + y, p.z + sz * x - cx * z)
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
    } else {
      jets.draw(age, camera, compact)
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
