import * as T from 'three'
import { legionary, scutum, senator, leg, salutingArm } from './roman-costume.js'

const { sin, cos, abs } = Math
const { smoothstep } = T.MathUtils

// Stations, side of the road, number of spectators, interval, civilian.
// Keep the steps outside the full driveable width including shoulders.
const ranks = [
  [90, -1, 8, 2.16, false],
  [111, 1, 8, 2.16, false],
  [135, -1, 6, 2.3, true],
  [1724, -1, 7, 2.26, false],
  [1749, 1, 6, 2.1, true],
  [4093, 1, 8, 2.1, true],
  [4119, -1, 7, 2.26, false],
  [6026, 1, 8, 2.26, false],
  [6063, -1, 7, 2.4, true]
]

export function procession(group, track, software) {
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.68,
    metalness: 0.14,
    side: T.DoubleSide
  })
  const pools = []
  function pool(name, g, limit, mat = material) {
    const mesh = new T.InstancedMesh(g, mat, limit)
    mesh.name = 'Via · ' + name
    mesh.frustumCulled = false
    mesh.castShadow = mesh.receiveShadow = !software
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count = 0
    mesh.visible = false
    group.add(mesh)
    pools.push(mesh)
    return mesh
  }
  const guards = pool('legionaries', legionary(), 24)
  const shields = pool('scuta', scutum(), 24)
  const robes = pool('senators', senator(), 24)
  const arms = pool('raised hands', salutingArm(), 24)
  const feet = pool('march', leg(), 48)
  const steps = pool(
    'tribunes',
    new T.BoxGeometry(),
    72,
    new T.MeshStandardMaterial({ color: 0xd8bd93, roughness: 0.93 })
  )
  const spots = []
  for (const [start, side, n, spacing, civil] of ranks)
    for (let i = 0; i < n; i++) {
      const s = start + i * spacing
      const edge = track.edge(s, side)
      const p = track.sample(s, (edge + 1.41) * side)
      const phase = sin(s * 62) * 3.1
      spots.push({
        s,
        side,
        spacing,
        civil,
        p,
        phase,
        i,
        height: 1.12 + 0.099 * cos(s * 37),
        yaw: -p.heading
      })
    }
  const root = new T.Object3D(),
    part = new T.Object3D(),
    matrix = new T.Matrix4(),
    tint = new T.Color()
  function pose(mesh, x, y, z, rx, ry, rz, shade, dye = false) {
    part.position.set(x, y, z)
    part.rotation.set(rx, ry, rz)
    part.updateMatrix()
    mesh.setMatrixAt(mesh.count, matrix.multiplyMatrices(root.matrix, part.matrix))
    mesh.setColorAt(mesh.count++, tint.setRGB(shade, shade * (dye ? 0.69 : 1), shade * (dye ? 0.46 : 1)))
  }
  return (time, me, scale, calm) => {
    for (const mesh of pools) mesh.count = 0
    if (me) {
      const compact = software || scale < 0.8
      for (const { s, side, spacing, civil, p, phase, i, height, yaw } of spots) {
        const ds = track.gap(s - me.s)
        if (ds < -18 || ds > 105) continue
        const x = cos(yaw),
          z = -sin(yaw)
        root.position.set(p.x, p.y, p.z)
        root.rotation.set(0, yaw, 0)
        root.scale.set(1, 1, 1)
        root.updateMatrix()
        part.scale.set(2.62, 5, spacing * 1.07)
        pose(steps, 0, -1.99, 0, 0, 0, 0, 0.58 + 0.07 * sin(s))
        part.scale.set(2.78, 0.175, spacing * 1.08)
        pose(steps, 0, 0.587, 0, 0, 0, 0, 0.79 + 0.1 * cos(s))
        part.scale.set(1, 1, 1)
        if (ds > (compact ? 46 : 84) || (compact && (i % 2 || ds < -9))) continue
        const t = calm ? 0 : time
        const retreat = calm ? 0 : 1 - smoothstep(ds + phase, 2, 37)
        const stride = sin(retreat * 4 * Math.PI)
        const pace = calm ? 0 : sin(3.7 * t + phase)
        const shift = side * (-0.68 + retreat * 1.25 + 0.07 * pace)
        const lean = 0.04 * pace + 0.14 * retreat
        const shade = 0.8 + 0.18 * sin(phase)
        root.position.set(
          p.x + x * shift,
          p.y + 0.672 + height * (0.009 * abs(stride) + 0.006 * pace),
          p.z + z * shift
        )
        root.rotation.set(0, yaw - side * (0.67 + 0.43 * retreat + 0.048 * pace + 0.09 * phase), 0)
        root.scale.setScalar(height)
        root.updateMatrix()
        pose(civil ? robes : guards, 0, 0, 0, -lean * 0.33, 0, 0, shade, civil && i % 3 === 1)
        if (civil) part.scale.set(0.8, 1, 0.8)
        for (const sign of [-1, 1])
          pose(
            feet,
            0.104 * sign,
            0.91,
            sign * (civil ? 0.024 : 0.059),
            sign * (civil ? 0.03 + 0.068 * stride : 0.08 + 0.28 * stride),
            sign * 0.11,
            sign * (civil ? 0.018 : 0.054),
            shade
          )
        part.scale.set(1, 1, 1)
        if (civil)
          pose(
            arms,
            -0.218,
            1.415,
            0,
            -0.34 * retreat,
            0,
            i % 3 === 1 ? 1.42 + 0.11 * pace : 0.26 + 0.61 * pace - (i % 3 === 2 ? 1.18 : 0.55) * retreat,
            shade,
            i % 3 === 1
          )
        else
          pose(
            shields,
            0.318 - 0.098 * retreat,
            0.788 + 0.061 * pace + 0.12 * retreat,
            0.322 + 0.05 * retreat,
            -0.08 - 0.31 * retreat,
            0.07 * phase,
            -lean,
            shade
          )
      }
    }
    for (const mesh of pools) {
      mesh.visible = mesh.count > 0
      if (!mesh.visible) continue
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor.needsUpdate = true
    }
  }
}
