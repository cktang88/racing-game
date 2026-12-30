import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { costumeMaterial } from './armour.js'
import { chargeSpeed, release } from './canter.js'
import * as kit from './tilt-harness.js'

const { cos, sin, PI, min, max, exp } = Math
const { smoothstep } = T.MathUtils
const outfits = new WeakMap()
const down = new T.Vector3(0, -1, 0)
const axis = new T.Vector3()

// Each section is rigid in its own joint frame, so the whole harness,
// including the irons that stay behind on the horse, takes one draw.
function suit(group, blue, compact) {
  const joints = []
  const shapes = []
  function joint(name, geometry, parent = null) {
    const b = new T.Bone()
    b.name = name
    const count = geometry.attributes.position.count
    const id = new Uint8Array(count * 4),
      weight = new Uint8Array(count * 4)
    for (let i = 0; i < count; i++) {
      id[i * 4] = joints.length
      weight[i * 4] = 255
    }
    geometry.setAttribute('skinIndex', new T.Uint8BufferAttribute(id, 4))
    geometry.setAttribute('skinWeight', new T.Uint8BufferAttribute(weight, 4, true))
    const part = { b, parent, frame: new T.Matrix4(), vertices: geometry.attributes.position.array }
    joints.push(part)
    shapes.push(geometry)
    if (parent) parent.b.add(b)
    return part
  }
  const hips = joint('Seat', kit.waist(blue, compact))
  const chest = joint('Breastplate', kit.cuirass(blue, compact), hips)
  const helm = joint('Helm', kit.helm(blue, compact), chest)
  const plume = joint('Crest', kit.panache(blue, compact), helm)
  const shield = joint('Targe', kit.targe(blue, compact), chest)
  const sides = [-1, 1].map(s => {
    const which = s === 1 ? 'right' : 'left'
    const part = (name, shape, base) => joint(which + ' ' + name, shape, base)
    return {
      s,
      upper: part('arm', kit.upper(blue, compact, s), chest),
      sleeve: part('gauntlet', kit.sleeve(blue, compact, s), chest),
      thigh: part('thigh', kit.thigh(blue, compact, s), hips),
      shin: part('shin', kit.greave(blue, compact, s), hips),
      iron: part('stirrup', kit.ironTread(compact)),
      strap: part('strap', kit.stirrupLeather())
    }
  })
  if (!outfits.has(group)) outfits.set(group, costumeMaterial(group, compact))
  const geometry = mergeGeometries(shapes)
  const mesh = new T.SkinnedMesh(geometry, outfits.get(group))
  mesh.name = blue ? 'Bellfort · azure chevron' : 'Bellfort · crimson cross'
  mesh.frustumCulled = false
  mesh.castShadow = mesh.receiveShadow = !compact
  for (const joint of joints) if (!joint.parent) mesh.add(joint.b)
  mesh.bind(new T.Skeleton(joints.map(q => q.b)))
  helm.b.position.set(0, 0.506, -0.022)
  plume.b.position.set(0, blue ? 0.304 : 0.33, 0.025)
  return { joints, mesh, hips, chest, helm, plume, shield, sides }
}

// These transforms stay relative to the saddle even when the caller
// turns the lists in world space. Exact support comes from the posed
// vertex heights. The ground is only needed after loss of the seat.
function place(joints, falling) {
  let low = Infinity
  for (const { parent, b, frame, vertices } of joints) {
    b.updateMatrix()
    if (parent) frame.multiplyMatrices(parent.frame, b.matrix)
    else frame.copy(b.matrix)
    if (!falling || (!parent && b.name !== 'Seat')) continue
    const m = frame.elements
    for (let i = 0; i < vertices.length; i += 3)
      low = min(low, m[1] * vertices[i] + m[5] * vertices[i + 1] + m[9] * vertices[i + 2] + m[13])
  }
  return low
}

function pointArm({ upper, sleeve, s }, low, reach, open, lift) {
  const arm = upper.b
  arm.position.set(s * 0.216, 0.433, 0)
  axis.set(s * open, -1, low).normalize()
  arm.quaternion.setFromUnitVectors(down, axis)
  sleeve.b.position.copy(arm.position).addScaledVector(axis, 0.296)
  axis.set(-s * reach, lift, -1).normalize()
  sleeve.b.quaternion.setFromUnitVectors(down, axis)
}

function bendLeg({ thigh, shin, s }, out, bend, heel) {
  thigh.b.position.set(s * 0.139, 0.006, -0.012)
  axis.set(s * out, -1, -bend).normalize()
  thigh.b.quaternion.setFromUnitVectors(down, axis)
  shin.b.position.copy(thigh.b.position).addScaledVector(axis, 0.442)
  axis.set(s * 0.052, -1, heel).normalize()
  shin.b.quaternion.setFromUnitVectors(down, axis)
}

function stirrup({ iron, strap, shin, s }, seat, kick, phase) {
  const swing = kick * sin(phase) * 0.071
  iron.b.position.set(s * (0.354 + 0.012 * kick), -0.652 + 0.008 * kick, -0.193 + swing)
  iron.b.rotation.set(0.21 * kick * cos(phase), -0.12 * s, 0)
  if (kick < 1) {
    // Hold the iron under the sole until the rider lifts clear.
    axis.set(0, -0.482, -0.081).applyQuaternion(shin.b.quaternion).add(shin.b.position).add(seat)
    iron.b.position.lerp(axis, 1 - kick)
  }
  strap.b.position.set(s * 0.205, -0.16, -0.14)
  axis.set(0, 0.177, 0).applyQuaternion(iron.b.quaternion).add(iron.b.position).sub(strap.b.position)
  strap.b.scale.y = axis.length()
  strap.b.quaternion.setFromUnitVectors(down, axis.normalize())
}

// Integral of a linear change in speed over a fixed stopping interval.
function slide(time, delay, duration) {
  const t = max(0, time - delay)
  return t < duration ? (t * t) / (2 * duration) : t - duration * 0.5
}

export function chevalier(group, blue, compact = false) {
  const { joints, mesh, hips, chest, helm, plume, shield, sides } = suit(group, blue, compact)
  const root = new T.Group()
  root.name = blue ? 'Bellfort · blue knight' : 'Bellfort · red knight'
  root.add(mesh)
  const hand = new T.Vector3(),
    rein = new T.Vector3(),
    target = new T.Vector3()
  const rider = { root, hand, rein, target, pose, released: false }
  function pose(t, phase, seatHeave = 0, seatZ = 0) {
    const fall = blue ? 0 : max(t, 0)
    // The rider initially travels with the horse, then falls behind it.
    // After impact with the dirt he slides to rest while the horse keeps
    // travelling at 9.1 m/s. All positions are in the moving saddle frame.
    const air = max(0, fall - 0.059)
    const slip = air - 0.047 * (1 - exp(-air / 0.047))
    const drag = slide(fall, 0.765, 0.52)
    const free = smoothstep(fall, 0.05, 0.33)
    const curl = smoothstep(fall, 0.51, 0.826)
    const turn = smoothstep(fall, 0.677, 0.982)
    const settle = smoothstep(fall, 0.91, 1.29)
    const fold = smoothstep(fall, 0.624, 0.751)
    const look = smoothstep(fall, 1.45, 2.04) - 0.27 * smoothstep(fall, 2.09, 2.67)
    const swing = phase * 2 * PI
    const rise = sin(swing) * (1 - free)
    const couched = smoothstep(t, -2.18, -0.37)
    const recoil = t < 0 ? 0 : sin(14 * t) * exp(-5.8 * t) * (1 - settle)
    const brace = 0.024 * rise - 0.05 - 0.13 * couched
    const toss = smoothstep(fall, 0.015, 0.46)
    const shift = hips.b.position
    shift.set(
      2.18 * (slip - drag),
      0.106 + 0.012 * rise + 1.42 * air - 4.905 * air * air - free * seatHeave,
      5.25 * slip + (chargeSpeed - 5.25) * drag - free * seatZ
    )
    hips.b.rotation.set(
      1.44 * toss + 0.26 * curl - 0.26 * turn,
      -0.12 * toss - 0.86 * curl + 0.79 * turn,
      -0.38 * toss + 0.45 * curl,
      'ZXY'
    )
    chest.b.rotation.set(
      brace * (1 - free) + 0.43 * recoil + 0.21 * toss - 0.42 * curl + 0.282 * settle,
      0.212 * (1 - free) - 0.29 * recoil - 0.31 * curl + 0.24 * turn,
      -0.19 * recoil - 0.27 * free + 0.22 * settle,
      'YXZ'
    )
    helm.b.rotation.set(
      -brace * 0.65 * (1 - free) + 0.14 * recoil - 0.21 * free + 0.13 * settle - 0.16 * look,
      0.17 - 0.12 * free + 0.08 * turn - 0.49 * look,
      0.042 * rise
    )
    plume.b.rotation.set(
      0.09 + 0.11 * rise - 0.37 * recoil + 0.37 * free - 0.42 * curl - 0.62 * turn,
      0.12 * rise,
      0.1 * rise + 0.37 * turn
    )
    plume.b.scale.z = 1 - 0.53 * fold + 0.185 * turn
    shield.b.rotation.set(
      0.117 - 0.18 * recoil,
      0.48 + 0.17 * recoil + 0.43 * free,
      -0.103 - 0.16 * free,
      'YXZ'
    )
    for (const side of sides) {
      const s = side.s
      // Open the riding elbow and carry the lance outside the breastplate.
      // The long counterweight passes beside the knee as the shaft dips.
      if (s > 0)
        pointArm(
          side,
          0.31 + 0.14 * recoil - 0.5 * free - 0.24 * fold * (1 - turn),
          -0.47 + 0.16 * free,
          0.47 + 0.84 * free - 0.42 * fold - 0.51 * turn,
          0.29 + 0.09 * couched + 0.02 * free + 0.12 * rise + 0.24 * recoil - 0.91 * curl
        )
      else
        pointArm(
          side,
          -0.29 + 0.14 * recoil + 0.25 * free,
          0.37 + 0.11 * recoil,
          0.16 + 0.73 * free - 0.61 * turn,
          0.48 + 0.046 * rise + 0.53 * recoil - 0.22 * free
        )
      // The far boot rises first, clearing the cantle as the horse passes.
      const kick = smoothstep(fall, s > 0 ? 0.11 : 0.054, 0.35) * (1 - smoothstep(fall, 0.37, 0.79))
      bendLeg(
        side,
        0.66 + 0.021 * rise + (s > 0 ? 0.42 : 0.63) * kick - 0.49 * curl,
        0.69 + 0.043 * rise + (s > 0 ? -0.53 : 1.43) * kick + (s > 0 ? 0.13 : -0.26) * curl,
        0.239 - 0.032 * rise - 0.84 * kick + (s > 0 ? 0.27 : 0.041) * turn
      )
      stirrup(side, shift, smoothstep(fall, 0.031, 0.118), t * 9.1 + 0.58 * s)
    }
    const arm = sides[0].sleeve.b
    axis.set(0.12, -0.089, 0.123).applyQuaternion(shield.b.quaternion)
    shield.b.position.set(0, -0.324, 0).applyQuaternion(arm.quaternion).add(arm.position).sub(axis)
    const low = place(joints, fall > 0.39)
    const adjust = max(0, -1.58 - seatHeave - low + 0.002)
    shift.y += adjust
    hand.set(0, -0.324, 0).applyMatrix4(sides[1].sleeve.frame)
    rein.set(0, -0.324, 0).applyMatrix4(sides[0].sleeve.frame)
    target.setFromMatrixPosition(shield.frame)
    hand.y += adjust
    rein.y += adjust
    target.y += adjust
    rider.released = fall >= release
  }
  pose(-3, 0)
  return rider
}
