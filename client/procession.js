import * as T from 'three'
import { finishBuild } from './build-steps.js'
import {
  legionary,
  clasps,
  scutum,
  senator,
  leg,
  salutingArm,
  upperArm,
  shieldGrip,
  elbowJoint,
  pilumGrip
} from './roman-costume.js'
import { randomSource } from './lido-batch.js'
import { portraitSteps } from './procession-faces.js'
import { skinTones } from './faces.js'
import { costumeMaterial } from './armour.js'
import { galea, crista } from './galea.js'

const { sin, cos } = Math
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
const legion = [3, 2, 1, 4, 1, 3, 2, 4]
const citizens = [0, 5, 3, 7, 2, 6, 0, 3]
const hands = skinTones.map(tone => new T.Color(tone))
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
    height: 0.93 + 0.14 * random()
  }
}

export function procession(group, track, software) {
  return finishBuild(processionSteps(group, track, software))
}

export function* processionSteps(group, track, software) {
  const material = costumeMaterial(group, software)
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
    mesh.setColorAt(0, new T.Color())
    mesh.count = 0
    mesh.visible = false
    group.add(mesh)
    pools.push(mesh)
    return mesh
  }
  const skin = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.84 })
  function* costume(small) {
    const piece = (name, cut, n = 24, mat) => pool(name + (small ? ' far' : ''), cut(small), n, mat)
    const guards = piece('legionaries', legionary)
    yield
    const shields = piece('scuta', scutum)
    yield
    const robes = piece('senators', senator)
    yield
    const arms = piece('raised hands', salutingArm)
    const feet = piece('march', leg, 48)
    yield
    const helmets = piece('helmets', galea)
    yield
    const brushes = piece('transverse crests', crista, 4)
    const grip = piece('shield hands', shieldGrip, 24, skin)
    const biceps = piece('shield arms', upperArm, 24, skin)
    const spear = piece('spear grips', pilumGrip, 24, skin)
    return { guards, shields, robes, arms, feet, helmets, brushes, grip, biceps, spear }
  }
  const near = software ? null : yield* costume(false)
  yield
  const far = yield* costume(true)
  yield
  const steps = pool(
    'tribunes',
    new T.BoxGeometry(),
    72,
    new T.MeshStandardMaterial({ color: 0xd8bd93, roughness: 0.93 })
  )
  const spots = []
  yield
  const portrait = yield* portraitSteps(group, pool, software)
  const buckles = software ? null : pool('cuirass fittings', clasps(), 24)
  // Use a single contact profile for both cuts so a change of resolution
  // cannot slide the shield, the elbow or the hand at its rim.
  const rim = []
  const lip = (near || far).shields.geometry.attributes.position
  for (let i = 0; i < lip.count; i++) {
    if (lip.getY(i) < -0.48) rim.push(new T.Vector3().fromBufferAttribute(lip, i))
  }
  const shoulder = new T.Vector3(),
    limb = new T.Vector3(),
    axis = new T.Vector3(0, 1, 0)
  const elbow = new T.Vector3(...elbowJoint)
  function carryShield({ shields, grip, biceps }, y, height, lift, actor, shade) {
    // Find the lowest point *after* the torso has turned. During the
    // salute each shield lifts from that contact on the step.
    matrix.multiplyMatrices(root.matrix, part.matrix)
    const m = matrix.elements
    let bottom = Infinity
    for (const p of rim) bottom = Math.min(bottom, p.x * m[1] + p.y * m[5] + p.z * m[9])
    m[13] = y - bottom + height * lift
    shields.setMatrixAt(shields.count, matrix)
    shields.setColorAt(shields.count++, tint.setScalar(shade))
    grip.setMatrixAt(grip.count, matrix)
    grip.setColorAt(grip.count++, tint.multiply(hands[actor]))
    // Anchor the forearm to the binding, then fit the upper arm between
    // the elbow and the moving sleeve. All measurements are world space.
    shoulder.set(0.24, 1.39, 0).applyMatrix4(root.matrix)
    limb.copy(elbow).applyMatrix4(matrix).sub(shoulder)
    part.position.copy(shoulder)
    part.scale.set(height, limb.length(), height)
    part.quaternion.setFromUnitVectors(axis, limb.normalize())
    part.updateMatrix()
    biceps.setMatrixAt(biceps.count, part.matrix)
    biceps.setColorAt(biceps.count++, tint)
    part.scale.set(1, 1, 1)
  }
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
        actor: (civil ? citizens : legion)[(i + start) % 8],
        height: 1.015 + 0.065 * cos(s * 37),
        yaw: -p.heading
      })
    }
  }
  const root = new T.Object3D(),
    part = new T.Object3D(),
    matrix = new T.Matrix4(),
    pivot = new T.Matrix4(),
    hip = new T.Matrix4().makeTranslation(0, 0.91, 0),
    drop = new T.Matrix4().makeTranslation(0, -0.91, 0),
    torsion = new T.Euler(0, 0, 0, 'YXZ'),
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
      const faceMap = portrait(0, true).material.map
      const waiting = faceMap && !faceMap.image
      const compact = software || scale < 0.8
      // One set of batches per costume, even when the nearer soldiers
      // have the full armour and the Senate is still across the Circus.
      let military = far,
        civilians = far
      if (!compact) {
        for (const [start, , n, spacing, civil] of ranks) {
          const ds = track.gap(start - me.s)
          if (ds > 34 || ds + (n - 1) * spacing < -9) continue
          if (civil) civilians = near
          else military = near
        }
      }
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
        // Keep the entire formation while its tribunes are in range. Thin
        // the geometry at distance, preserving the wearer's pose and cast.
        if (waiting) continue
        const kit = civil ? civilians : military
        const { guards, robes, arms, feet, helmets, brushes, spear } = kit
        const { phase, height } = civil || spot
        const t = calm ? 0 : time
        const distance = ds + (civil ? civil.lead - civil.along : phase)
        const retreat = calm ? 0 : 1 - smoothstep(distance, 2, 37)
        const pace = calm ? 0 : sin(3.7 * t + phase)
        const shift = side * (civil ? civil.depth : -0.14 + 0.09 * sin(phase))
        const along = civil ? civil.along : 0.13 * cos(2 * phase)
        const brace = 0.04 * pace + 0.14 * retreat
        const lean = civil
          ? -0.057 + 0.019 * pace + (0.094 + 0.036 * civil.gesture) * retreat
          : -0.061 + brace
        const shade = 0.8 + 0.18 * sin(phase)
        root.position.set(p.x + x * shift - z * along, p.y + 0.6745, p.z + z * shift + x * along)
        const follow = calm ? 0 : 1 - smoothstep(distance, -12, 32)
        const stance = civil ? civil.turn + 0.47 : 0.86 + 0.063 * phase
        const turn = civil ? 0.89 * follow - 0.39 + 0.025 * pace : 0.32 * retreat - 0.14 + 0.021 * pace
        root.rotation.set(0, yaw - side * stance, 0)
        const width = civil ? height * civil.build : height
        root.scale.set(width, height, width)
        root.updateMatrix()
        // Keep both soles planted. The weight shift, shield and greeting
        // turn around the hips, independently of the platform and legs.
        if (civil) part.scale.set(0.8, 1, 0.8)
        for (const sign of [-1, 1])
          pose(
            feet,
            (civil ? 0.104 : 0.126) * sign,
            0.914,
            sign * (civil ? 0.041 * cos(phase) : 0.07 + 0.03 * sin(phase)),
            0,
            sign * (0.18 + 0.08 * cos(phase)),
            0,
            shade
          )
        part.scale.set(1, 1, 1)
        pivot.makeRotationFromEuler(torsion.set(-lean, -side * turn, 0.013 * sin(phase) + 0.014 * pace))
        root.matrix.multiply(hip).multiply(pivot).multiply(drop)
        const actor = spot.actor
        const brow = actor === 3 ? 0.009 : actor === 4 ? 0.008 : 0
        const correction = civil ? 1 / civil.build ** 0.78 : 1
        part.scale.set(correction, 1, correction)
        const gaze = civil ? 0.41 : 0.27
        pose(
          portrait(actor, compact || ds > 34 || ds < -9),
          0,
          (civil ? 1.587 : 1.609) + brow,
          civil ? -0.008 : -0.017,
          (civil ? 0.04 : 0.017) * pace + 0.032 * retreat,
          -side * (gaze * (follow - 0.45) + 0.051 * cos(phase)),
          (civil ? 0.041 : 0.012) * sin(phase),
          shade * 1.13
        )
        if (!civil) {
          helmets.setMatrixAt(helmets.count, matrix)
          helmets.setColorAt(helmets.count++, tint.setScalar(shade))
          if (!i) {
            brushes.setMatrixAt(brushes.count, matrix)
            brushes.setColorAt(brushes.count++, tint)
          }
        }
        part.scale.set(1, 1, 1)
        pose(civil ? robes : guards, 0, 0, 0, 0, 0, 0, shade, civil && civil.dye)
        if (civil) {
          robes.setMorphAt(robes.count - 1, civil)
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
            1.415,
            0,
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
          // A ripple through the spears leads the shield brace.
          // Keep each soldier's tunic and strap fit through the movement.
          const salute = calm ? 0 : 1 - smoothstep(distance, 15, 39)
          bearing.morphTargetInfluences[0] = 0.18 + 0.13 * sin(phase) + 0.64 * salute + 0.04 * pace
          bearing.morphTargetInfluences[1] = i === 0 ? 0 : 0.82 + 0.17 * cos(phase * 4)
          guards.setMorphAt(guards.count - 1, bearing)
          if (!compact && ds >= -9 && ds <= 29) pose(buckles, 0, 0, 0, 0, 0, 0, shade)
          pose(spear, 0, 0, 0, 0, 0, 0, shade, hands[actor])
          part.position.set(0.226 + 0.016 * sin(phase) - 0.04 * retreat, 0.54, 0.372 + 0.027 * retreat)
          part.rotation.set(-0.088 - 0.073 * retreat, 0.053 * phase, 0.031 * sin(phase) - 0.045 * retreat)
          part.updateMatrix()
          carryShield(kit, p.y + 0.6745, height, (0.078 + 0.015 * pace) * retreat, actor, shade)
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
