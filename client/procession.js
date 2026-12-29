import * as T from 'three'
import { legionary, scutum, senator, leg, salutingArm } from './roman-costume.js'
import { randomSource } from './lido-batch.js'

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

// Undyed wool, madder, saffron and faded grey-green. One cast per
// gallery, so the people keep their places through seeks and LOD changes.
const wool = [0xfff9ee, 0xd2a975, 0xf9ecd4, 0xc4cfc5, 0xecba95, 0xeae4d9, 0xd18c7f, 0xffe4b8]
function spectator(random, i, profile) {
  return {
    morphTargetInfluences: [Math.max(0, -profile), Math.max(0, profile)],
    along: 0.78 * (random() - 0.5),
    depth: 0.63 * (random() - 0.5),
    build: 0.88 + 0.28 * random(),
    dye: new T.Color(wool[Math.floor(random() * wool.length)]),
    gesture: (random() + 0.41 * i) % 1,
    phase: 6.28 * random(),
    lead: 15 * random() - 7.5,
    tempo: 4.2 + 3.6 * random(),
    turn: 0.28 + 0.67 * random(),
    height: 0.99 + 0.22 * random()
  }
}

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
    // Three sizes the morph texture from the active count on first use.
    // Allocate all rows now, before this pool is culled or compacted.
    if (g.morphAttributes.position)
      mesh.setMorphAt(0, { morphTargetInfluences: new Float32Array(g.morphAttributes.position.length) })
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
  for (const [start, side, n, spacing, civil] of ranks) {
    const random = randomSource(start * 7919 + 211)
    const face = randomSource(start * 34733)
    for (let i = 0; i < n; i++) {
      const s = start + i * spacing
      const edge = track.edge(s, side)
      const p = track.sample(s, (edge + 1.41) * side)
      const phase = sin(s * 62) * 3.1
      spots.push({
        s,
        side,
        spacing,
        civil: civil && spectator(random, i, cos(Math.PI * face())),
        p,
        phase,
        i,
        height: 1.12 + 0.099 * cos(s * 37),
        yaw: -p.heading
      })
    }
  }
  const root = new T.Object3D(),
    part = new T.Object3D(),
    matrix = new T.Matrix4(),
    reach = { morphTargetInfluences: [0] },
    bearing = { morphTargetInfluences: [0, 0] },
    tint = new T.Color()
  function pose(mesh, x, y, z, rx, ry, rz, shade, dye) {
    part.position.set(x, y, z)
    part.rotation.set(rx, ry, rz)
    part.updateMatrix()
    mesh.setMatrixAt(mesh.count, matrix.multiplyMatrices(root.matrix, part.matrix))
    tint.setScalar(shade)
    if (dye) tint.multiply(dye)
    mesh.setColorAt(mesh.count++, tint)
  }
  return (time, me, scale, calm) => {
    for (const mesh of pools) mesh.count = 0
    if (me) {
      const compact = software || scale < 0.8
      for (const spot of spots) {
        const { s, side, spacing, civil, p, i, yaw } = spot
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
        const { phase, height } = civil || spot
        const t = calm ? 0 : time
        const distance = ds + (civil ? civil.lead - civil.along : phase)
        const retreat = calm ? 0 : 1 - smoothstep(distance, 2, 37)
        const stride = sin(retreat * 4 * Math.PI)
        const pace = calm ? 0 : sin(3.7 * t + phase)
        const shift =
          side *
          (civil ? -0.03 + civil.depth + retreat * 0.57 + 0.043 * pace : -0.3 + retreat * 0.98 + 0.07 * pace)
        const along = civil ? civil.along : 0
        const brace = 0.04 * pace + 0.14 * retreat
        const lean = civil ? -0.04 + 0.026 * pace + (0.07 + 0.05 * civil.gesture) * retreat : brace * 0.33
        const shade = 0.8 + 0.18 * sin(phase)
        root.position.set(
          p.x + x * shift - z * along,
          p.y + 0.672 + height * (0.009 * abs(stride) + 0.006 * pace),
          p.z + z * shift + x * along
        )
        const follow = calm ? 0 : 1 - smoothstep(distance, -12, 32)
        const turn = civil
          ? civil.turn + 1.19 * follow + 0.05 * pace
          : 0.67 + 0.43 * retreat + 0.048 * pace + 0.09 * phase
        root.rotation.set(0, yaw - side * turn, 0)
        const width = civil ? height * civil.build : height
        root.scale.set(width, height, width)
        root.updateMatrix()
        pose(civil ? robes : guards, 0, 0, 0, -lean, 0, 0, shade, civil && civil.dye)
        if (civil) {
          robes.setMorphAt(robes.count - 1, civil)
          part.scale.set(0.8, 1, 0.8)
        }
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
        if (civil) {
          // A staggered greeting. Some hold their drape to the chest,
          // others turn an open palm or lift the whole arm as the car arrives.
          const held = civil.gesture < 0.28
          const welcome = civil.gesture < 0.62
          const raise = calm ? 0 : 1 - smoothstep(distance, 13, 47)
          const wave = calm ? 0 : sin(t * civil.tempo + phase)
          const angle = held
            ? 1.42 + 0.08 * pace
            : welcome
              ? 1.07 - (0.81 + 0.32 * cos(phase)) * raise + 0.13 * pace
              : 0.61 - 1.36 * raise + 0.28 * raise * wave
          pose(
            arms,
            -0.218,
            1.415 * cos(lean),
            -1.415 * sin(lean),
            held ? 0.17 : -0.08 - 0.19 * retreat,
            held ? 1.66 : welcome ? 0.83 + 0.11 * pace : 0.18 * wave,
            angle,
            shade,
            civil.dye
          )
          // The hand trails the upper arm, then opens out as the car draws level.
          const stretch = welcome ? 0.53 + 0.42 * sin(3 * phase) : 0.54 + 0.42 * wave
          reach.morphTargetInfluences[0] = calm || held ? 0 : stretch * (1 - smoothstep(distance, 3, 33))
          arms.setMorphAt(arms.count - 1, reach)
        } else {
          // A ripple through the spears leads the sidestep and shield brace.
          // Keep the officer's tall brush fixed through the movement.
          const salute = calm ? 0 : 1 - smoothstep(distance, 15, 39)
          bearing.morphTargetInfluences[0] = 0.18 + 0.13 * sin(phase) + 0.64 * salute + 0.04 * pace
          bearing.morphTargetInfluences[1] = i === 0 ? 0 : 0.82 + 0.17 * cos(phase * 4)
          guards.setMorphAt(guards.count - 1, bearing)
          pose(
            shields,
            0.318 - 0.098 * retreat,
            0.788 + 0.061 * pace + 0.12 * retreat,
            0.322 + 0.05 * retreat,
            -0.08 - 0.31 * retreat,
            0.07 * phase,
            -brace,
            shade
          )
        }
      }
    }
    for (const mesh of pools) {
      mesh.visible = mesh.count > 0
      if (!mesh.visible) continue
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor.needsUpdate = true
      if (mesh.morphTexture) mesh.morphTexture.needsUpdate = true
    }
  }
}
