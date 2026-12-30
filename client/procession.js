import * as T from 'three'
import { finishBuild } from './build-steps.js'
import { uploadInstances } from './instances.js'
import {
  legionary,
  clasps,
  scutum,
  leg,
  upperArm,
  shieldGrip,
  elbowJoint,
  pilumGrip
} from './roman-costume.js'
import { senator, gatheredArm, salutingArm } from './roman-civic.js'
import { randomSource } from './lido-batch.js'
import { columns, marchingLeg, marcher, vexillum } from './procession-march.js'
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

// The stone and sandals stay fixed for an entire race. Place them once
// and keep the hips at the same pivot when the torso turns to follow a car.
function place(track, s, side, spacing, civil, i, actor) {
  const p = track.sample(s, (track.edge(s, side) + 1.41) * side)
  const yaw = -p.heading
  const phase = civil ? civil.phase : sin(s * 62) * 3.1
  const height = civil ? civil.height : 1.015 + 0.065 * cos(s * 37)
  const width = civil ? height * civil.build : height
  const shade = 0.8 + 0.18 * sin(phase)
  const mount = (base, x, y, z, angle, w, h, d, light) => ({
    matrix: base.clone().multiply(
      new T.Matrix4()
        .makeRotationY(angle)
        .scale(new T.Vector3(w, h, d))
        .setPosition(x, y, z)
    ),
    color: new T.Color().setScalar(light)
  })
  const stone = new T.Matrix4().makeRotationY(yaw).setPosition(p.x, p.y, p.z)
  const blocks = [
    mount(stone, 0, -1.99, 0, 0, 2.62, 5, spacing * 1.07, 0.58 + 0.07 * sin(s)),
    mount(stone, 0, 0.587, 0, 0, 2.78, 0.175, spacing * 1.08, 0.79 + 0.1 * cos(s))
  ]
  const shift = side * (civil ? civil.depth : -0.14 + 0.09 * sin(phase))
  const along = civil ? civil.along : 0.13 * cos(2 * phase)
  const stance = civil ? civil.turn + 0.47 : 0.86 + 0.063 * phase
  const base = new T.Matrix4()
    .makeRotationY(yaw - side * stance)
    .scale(new T.Vector3(width, height, width))
    .setPosition(
      p.x + cos(yaw) * shift + sin(yaw) * along,
      p.y + 0.6745,
      p.z - sin(yaw) * shift + cos(yaw) * along
    )
  const size = civil ? 0.8 : 1
  const legs = [-1, 1].map(sign =>
    mount(
      base,
      (civil ? 0.104 : 0.126) * sign,
      0.914,
      sign * (civil ? 0.041 * cos(phase) : 0.07 + 0.03 * sin(phase)),
      sign * (0.18 + 0.08 * cos(phase)),
      size,
      1,
      size,
      shade
    )
  )
  // Include the tip of the raised pilum and the trailing hem.
  const center = new T.Vector3().setFromMatrixPosition(base)
  center.y += civil ? 1.01 : 1.44
  const bounds = new T.Sphere(center, civil ? 1.36 : 1.9)
  return { s, side, i, civil, actor, phase, height, shade, blocks, legs, base, bounds }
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
    mesh.instanceMatrix.setUsage(T.StreamDrawUsage)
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
    const arms = piece('raised hands', salutingArm, 8, skin)
    const feet = piece('march', leg, 48)
    const stride = piece('column legs', marchingLeg, 32)
    yield
    const support = piece('gathered hands', gatheredArm, 8, skin)
    yield
    const helmets = piece('helmets', galea)
    yield
    const brushes = piece('transverse crests', crista, 4)
    const grip = piece('shield hands', shieldGrip, 24, skin)
    const biceps = piece('shield arms', upperArm, 24, skin)
    const spear = piece('spear grips', pilumGrip, 24, skin)
    return { guards, shields, robes, arms, feet, stride, support, helmets, brushes, grip, biceps, spear }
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
  const fixed = new Map()
  for (const mesh of [steps, near?.feet, far.feet]) {
    if (mesh) fixed.set(mesh, { active: [], first: Infinity, end: 0 })
  }
  function placePair(mesh, pair) {
    const run = fixed.get(mesh)
    const start = mesh.count
    mesh.count += 2
    if (run.active[start] === pair) return
    run.active[start] = pair
    for (let i = 0; i < 2; i++) {
      mesh.setMatrixAt(start + i, pair[i].matrix)
      mesh.setColorAt(start + i, pair[i].color)
    }
    run.first = Math.min(run.first, start)
    run.end = start + 2
  }
  yield
  const portrait = yield* portraitSteps(group, pool, software)
  const standards = pool('vexilla', vexillum(), 2)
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
    matrix.multiplyMatrices(root, part.matrix)
    const m = matrix.elements
    let bottom = Infinity
    for (const p of rim) bottom = Math.min(bottom, p.x * m[1] + p.y * m[5] + p.z * m[9])
    m[13] = y - bottom + height * lift
    submit(shields, matrix, shade)
    submit(grip, matrix, shade, hands[actor])
    // Anchor the forearm to the binding, then fit the upper arm between
    // the elbow and the moving sleeve. All measurements are world space.
    shoulder.set(0.24, 1.39, 0).applyMatrix4(root)
    limb.copy(elbow).applyMatrix4(matrix).sub(shoulder)
    part.position.copy(shoulder)
    part.scale.set(height, limb.length(), height)
    part.quaternion.setFromUnitVectors(axis, limb.normalize())
    part.updateMatrix()
    submit(biceps, part.matrix, shade, hands[actor])
    part.scale.set(1, 1, 1)
  }
  yield
  for (const [start, side, n, spacing, civil] of ranks) {
    const random = randomSource(start * 7919 + 211)
    const face = randomSource(start * 34733)
    for (let i = 0; i < n; i++) {
      const person = civil && spectator(random, i, cos(Math.PI * face()))
      const actor = (civil ? citizens : legion)[(i + start) % 8]
      spots.push(place(track, start + i * spacing, side, spacing, person, i, actor))
    }
  }
  const formations = columns(track, legion)
  const walk = marcher(track, submit)
  const frustum = new T.Frustum()
  const root = new T.Matrix4(),
    part = new T.Object3D(),
    matrix = new T.Matrix4(),
    pivot = new T.Matrix4(),
    hip = new T.Matrix4().makeTranslation(0, 0.91, 0),
    drop = new T.Matrix4().makeTranslation(0, -0.91, 0),
    torsion = new T.Euler(0, 0, 0, 'YXZ'),
    reach = { morphTargetInfluences: [0] },
    cloth = { morphTargetInfluences: [0, 0, 0, 0] },
    bearing = { morphTargetInfluences: [0, 0] },
    tint = new T.Color()
  function submit(mesh, transform, shade, dye) {
    mesh.setMatrixAt(mesh.count, transform)
    tint.setScalar(shade)
    if (dye) tint.multiply(dye)
    mesh.setColorAt(mesh.count++, tint)
  }
  function pose(mesh, x, y, z, rx, ry, rz, shade, dye) {
    part.position.set(x, y, z)
    part.rotation.set(rx, ry, rz)
    part.updateMatrix()
    submit(mesh, matrix.multiplyMatrices(root, part.matrix), shade, dye)
  }
  return (time, me, scale, calm, camera) => {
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
      // Only the software renderer can drop an offscreen actor without
      // removing the shadow of their spear from the driving line.
      const cull = software && camera?.isPerspectiveCamera
      if (cull) {
        camera.updateMatrixWorld()
        matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
        frustum.setFromProjectionMatrix(matrix, camera.coordinateSystem, camera.reversedDepth)
      }
      // Key the column to this driver's approach, including seeks and replays.
      // Only one bend can overlap the 123 m procession window at a time.
      let advance = 0
      let cast = spots
      for (const { center, blocks, soldiers } of formations) {
        const gap = track.gap(center - me.s)
        if (gap < -38 || gap > 125) continue
        cast = soldiers
        for (const pair of blocks) placePair(steps, pair)
        if (!compact && gap < 46 && gap > -24) military = near
        if (!calm) advance = (125 - gap) * 0.033
        break
      }
      const marching = cast !== spots
      for (const spot of cast) {
        const { s, side, civil, i, phase, height, shade, actor } = spot
        const ds = track.gap(s - me.s) - advance
        if (ds < -18 || ds > 105) continue
        if (marching) {
          if (waiting || !walk(spot, advance, calm, military.stride, cull && frustum)) continue
        } else {
          placePair(steps, spot.blocks)
          if (waiting || (cull && !frustum.intersectsSphere(spot.bounds))) continue
        }
        const kit = civil ? civilians : military
        const { guards, robes, arms, feet, support, helmets, brushes, spear } = kit
        const t = calm ? 0 : time
        const distance = ds + (civil ? civil.lead - civil.along : phase)
        const retreat = calm ? 0 : 1 - smoothstep(distance, 2, 37)
        const pace = calm ? 0 : marching ? sin(advance * 5.42 + 0.075 * phase) : sin(3.7 * t + phase)
        const brace = 0.04 * pace + 0.14 * retreat
        const lean = civil
          ? -0.057 + 0.019 * pace + (0.094 + 0.036 * civil.gesture) * retreat
          : -0.061 + brace
        const follow = calm ? 0 : 1 - smoothstep(distance, -12, 32)
        const turn = civil ? 0.89 * follow - 0.39 + 0.025 * pace : 0.32 * retreat - 0.14 + 0.021 * pace
        if (!marching) placePair(feet, spot.legs)
        pivot.makeRotationFromEuler(torsion.set(-lean, -side * turn, 0.013 * sin(phase) + 0.014 * pace))
        root.copy(spot.base).multiply(hip).multiply(pivot).multiply(drop)
        const brow = actor === 3 ? 0.009 : actor === 4 ? 0.008 : 0
        const correction = civil ? 1 / civil.build ** 0.78 : 1
        part.scale.set(correction, 1, correction)
        const gaze = civil ? 0.41 : 0.27
        pose(
          portrait(actor, compact || ds > 34 || ds < -9),
          0,
          (civil ? 1.576 : 1.609) + brow,
          civil ? -0.008 : -0.017,
          (civil ? 0.04 : 0.017) * pace + 0.032 * retreat,
          -side * (gaze * (follow - 0.45) + 0.051 * cos(phase)),
          (civil ? 0.041 : 0.012) * sin(phase),
          shade * 1.13
        )
        if (!civil) {
          submit(helmets, matrix, shade)
          if (!i) submit(brushes, matrix, shade)
        }
        part.scale.set(1, 1, 1)
        submit(civil ? robes : guards, root, shade, civil && civil.dye)
        if (civil) {
          submit(support, root, shade, hands[actor])
          support.setMorphAt(support.count - 1, civil)
          // A staggered greeting. Some hold their drape to the chest,
          // others turn an open palm or lift the whole arm as the car arrives.
          const held = civil.gesture < 0.28
          const welcome = civil.gesture < 0.62
          const raise = calm ? 0 : 1 - smoothstep(distance, 13, 47)
          const wave = calm ? 0 : sin(t * civil.tempo + phase)
          const angle = held
            ? 2.048 + 0.045 * pace
            : welcome
              ? 1.07 - (0.81 + 0.32 * cos(phase)) * raise + 0.13 * pace
              : 0.61 - 1.36 * raise + 0.28 * raise * wave
          pose(
            arms,
            -0.207,
            1.412,
            0,
            held ? -0.97 : -0.08 - 0.19 * retreat,
            held ? 3.52 : welcome ? 0.83 + 0.11 * pace : 0.18 * wave,
            angle,
            shade,
            hands[actor]
          )
          const folds = cloth.morphTargetInfluences
          folds[0] = civil.morphTargetInfluences[0]
          folds[1] = civil.morphTargetInfluences[1]
          folds[2] = held ? 1 : smoothstep(angle, 0, 1.28)
          folds[3] = smoothstep(-angle, -0.04, 0.77)
          robes.setMorphAt(robes.count - 1, cloth)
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
          // Keep each standard almost upright, anchored at the pilum grip.
          if (spot.standard) {
            bearing.morphTargetInfluences[0] = 0.69 + 0.041 * pace
            pose(standards, -0.344, 1.32, 0.226, 0.003 - 0.019 * pace, -side * 0.34, 0, 1.07)
          }
          guards.setMorphAt(guards.count - 1, bearing)
          if (!compact && ds >= -4 && ds <= 23) submit(buckles, root, shade)
          submit(spear, root, shade, hands[actor])
          part.position.set(0.226 + 0.016 * sin(phase) - 0.04 * retreat, 0.54, 0.372 + 0.027 * retreat)
          part.rotation.set(-0.088 - 0.073 * retreat, 0.053 * phase, 0.031 * sin(phase) - 0.045 * retreat)
          part.updateMatrix()
          const lift = marching ? 0.22 + 0.021 * pace : (0.078 + 0.015 * pace) * retreat
          carryShield(kit, spot.base.elements[13], height, lift, actor, shade)
        }
      }
    }
    for (const mesh of pools) {
      mesh.visible = mesh.count > 0
      if (!mesh.visible) continue
      const run = fixed.get(mesh)
      if (run) {
        if (run.end) uploadInstances(mesh, run.first, run.end)
        run.first = Infinity
        run.end = 0
      } else uploadInstances(mesh, 0, mesh.count)
      if (mesh.morphTexture) mesh.morphTexture.needsUpdate = true
    }
  }
}
