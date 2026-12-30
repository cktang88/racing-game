import { release } from './canter.js'
import * as T from 'three'
import { tailor, iron, shadow, bronze, leather } from './tailor.js'
import { cobalt, crimson, ivory, gold } from './vale-tilt.js'
import { randomSource } from './lido-batch.js'

const { PI, sin, cos, atan2, asin, min, max, exp } = Math
const { smoothstep, clamp } = T.MathUtils
const tau = 2 * PI
const wood = 0xf2c986

// Turn the butt, wrapped grip and flared vamplate about +Y. The centre
// of the gauntlet sits at zero, just behind the rolled lip of the cone.
function grip({ rings, bar, ball }, blue, small, paint, trim) {
  const n = small ? 8 : 16
  rings(
    0,
    0,
    [
      [-0.652, 0, 0, shadow],
      [-0.645, 0.03, 0.03, bronze],
      [-0.62, 0.032, 0.032, trim],
      [-0.596, 0.03, 0.03, paint],
      [-0.218, 0.043, 0.043, paint],
      [-0.194, 0.044, 0.044, trim],
      [-0.182, 0.043, 0.043, paint],
      [-0.161, 0.046, 0.046, paint],
      [-0.151, 0.046, 0.046, bronze],
      [-0.128, 0.021, 0.021, leather],
      [0.085, 0.021, 0.021, leather],
      [0.084, 0.116, 0.116, shadow],
      [0.072, 0.126, 0.126, bronze],
      [0.084, 0.129, 0.129, gold],
      [0.099, 0.123, 0.123, iron],
      [0.17, 0.087, 0.087, iron],
      [0.209, 0.049, 0.049, iron],
      [0.224, 0.044, 0.044, bronze],
      [0.236, 0.042, 0.042, trim],
      [0.27, 0.039, 0.039, paint]
    ],
    n
  )
  if (small) return
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8,
      x = sin(a),
      z = cos(a)
    ball(x * 0.121, 0.106, z * 0.121, 0.009, 0.009, 0.009, gold, 5)
    bar([x * 0.116, 0.11, z * 0.116], [x * 0.048, 0.209, z * 0.048], 0.004, 0.003, bronze, 4)
  }
  for (let i = 0; i < 4; i++) {
    const a = i * PI * 0.5 + PI * 0.125
    const point = (u, v) => {
      const r = 0.123 - (v - 0.097) * 0.51
      return [sin(a + u) * r, v, cos(a + u) * r]
    }
    if (blue) {
      for (const y of [0.127, 0.152]) {
        for (const s of [-1, 1]) bar(point(0.17 * s, y - 0.012), point(0, y + 0.003), 0.005, 0.006, gold, 4)
      }
    } else {
      bar(point(0, 0.112), point(0, 0.167), 0.007, 0.007, ivory, 4)
      bar(point(-0.18, 0.145), point(0.18, 0.145), 0.007, 0.007, ivory, 4)
    }
  }
}

// Four short teeth on a tapering socket, after the Met's Lance Head
// for the Joust of Peace. The ends of the teeth lie in the target plane.
function coronel({ rings, bar }, end, small) {
  rings(
    0,
    0,
    [
      [end - 0.171, 0.025, 0.025, bronze],
      [end - 0.157, 0.026, 0.026, iron],
      [end - 0.061, 0.019, 0.019, iron],
      [end - 0.053, 0.02, 0.02, shadow],
      [end - 0.042, 0.021, 0.021, iron],
      [end - 0.04, 0, 0, shadow]
    ],
    small ? 6 : 12
  )
  for (let i = 0; i < 4; i++) {
    const x = sin(i * PI * 0.5),
      z = cos(i * PI * 0.5)
    const w = 0.026 * x,
      d = 0.026 * z
    bar([0.013 * x, end - 0.047, 0.013 * z], [w, end - 0.004, d], 0.009, 0.007, iron, small ? 4 : 6)
    rings(
      w,
      d,
      [
        [end - 0.006, 0.007, 0.007, iron],
        [end, 0.006, 0.006, iron],
        [end, 0, 0, iron]
      ],
      small ? 4 : 6
    )
  }
}

// Cut matching jagged ends across the taper. Each longitudinal split
// keeps its strip of painted spiral and exposes pale timber on the tear.
function shaft({ vertex, faces }, start, end, first, last, n, length, paint, trim) {
  const radius = y => 0.039 - (0.017 * (y - 0.27)) / (length - 0.44)
  const point = (i, y, c, light = 1) => {
    const a = (tau * i) / n,
      r = radius(y)
    return vertex(r * sin(a), y, r * cos(a), c, light)
  }
  const quad = (a, b, c, d) => faces.push(a, b, c, b, d, c)
  const turn = 0.31
  for (let i = first; i < last; i++) {
    // Stagger each half-turn axially. Clipping both edges separately
    // preserves the paint at a slant even over the fractured boundaries.
    const seam = (i / n) * turn
    for (let j = Math.floor(((min(start[i], start[i + 1]) - seam) * 2) / turn) - 1; ; j++) {
      const y = seam + j * turn * 0.5
      if (y >= max(end[i], end[i + 1])) break
      const c = j % 2 ? paint : trim
      const at = (k, h) =>
        point(k, clamp(h + ((k - i) * turn) / n, start[k], end[k]), c, 1 - 0.06 * cos(k * 13))
      quad(at(i, y), at(i + 1, y), at(i, y + turn * 0.5), at(i + 1, y + turn * 0.5))
    }
    for (const cut of [start, end]) {
      const p = point(i, cut[i], wood),
        q = point(i + 1, cut[i + 1], wood)
      const core = vertex(0, cut[n + 1], 0, wood, 0.68)
      if (cut === end) faces.push(p, q, core)
      else faces.push(q, p, core)
    }
  }
  if (first === 0 && last === n) return
  for (const i of [first, last]) {
    const a = vertex(0, start[n + 1], 0, wood, 0.71),
      b = vertex(0, end[n + 1], 0, wood, 0.89)
    const c = point(i, start[i], wood),
      d = point(i, end[i], wood, 0.85)
    if (i === first) quad(a, c, b, d)
    else quad(c, a, d, b)
  }
}

function carve(blue, small, length) {
  const paint = blue ? cobalt : crimson,
    trim = blue ? gold : ivory
  const rand = randomSource(blue ? 813 : 173)
  const n = small ? 6 : 10
  const kit = tailor()
  const pieces = []
  function cut(y, rough = 0) {
    const row = Array.from({ length: n }, () => y + rough * (rand() - 0.5))
    row.push(row[0], y - rough * 0.31)
    return row
  }
  const a = cut(0.27),
    b = cut(blue ? 1.48 : 1.28, 0.32),
    c = cut(blue ? 2.39 : 2.16, 0.27),
    d = cut(length - 0.54, 0.19),
    e = cut(length - 0.166)
  function section(from, to, i = 0, j = n) {
    shaft(kit, from, to, i, j, n, length, paint, trim)
    pieces.push({ start: from[n + 1], end: to[n + 1], stop: kit.faces.length })
  }
  grip(kit, blue, small, paint, trim)
  section(a, b)
  pieces[0].start = -0.652
  section(b, c, 0, n / 2)
  section(b, c, n / 2)
  section(c, d, 0, n / 2)
  section(c, d, n / 2)
  coronel(kit, length, small)
  section(d, e)
  pieces.at(-1).end = length
  return { kit, pieces, rand }
}

// One skin for the full lance and all the pieces it will become. Each
// bone is a rigid transform about its piece's centre of mass.
function rig(lists, blue, compact, length) {
  const { kit, pieces, rand } = carve(blue, compact, length)
  const intact = kit.faces.length
  for (let i = 0; i < (compact ? 8 : 19); i++) {
    const start = 1.37 + 1.54 * rand(),
      end = start + 0.045 + 0.18 * rand()
    const r = 0.004 + 0.009 * rand()
    kit.bar([0, start, 0], [r, end, 0], r, 0.0005, i % 3 ? wood : ivory, 3)
    pieces.push({ start, end, stop: kit.faces.length })
  }
  const g = kit.finish()
  const position = g.attributes.position
  const ids = new Uint8Array(position.count * 4)
  const weights = new Uint8Array(position.count * 4)
  let face = 0,
    first = 0,
    solid = 0
  for (const [i, p] of pieces.entries()) {
    p.first = first
    for (; face < p.stop; face++) first = max(first, kit.faces[face] + 1)
    p.last = first
    p.pivot = i ? (p.start + p.end) * 0.5 : 0.113
    p.bone = new T.Bone()
    for (let j = p.first; j < first; j++) {
      ids[4 * j] = i
      weights[4 * j] = 255
      position.setY(j, position.getY(j) - p.pivot)
    }
    if (p.stop === intact) {
      const index = g.index.array
      while (solid < index.length && index[solid] < first) solid++
    }
  }
  g.setAttribute('skinIndex', new T.Uint8BufferAttribute(ids, 4))
  g.setAttribute('skinWeight', new T.Uint8BufferAttribute(weights, 4, true))
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.11,
    roughness: 0.45,
    side: T.DoubleSide
  })
  const mesh = new T.SkinnedMesh(g, material)
  mesh.name = blue ? 'Bellfort · azure lance' : 'Bellfort · crimson lance'
  mesh.frustumCulled = false
  mesh.castShadow = mesh.receiveShadow = !compact
  for (const p of pieces) mesh.add(p.bone)
  mesh.bind(new T.Skeleton(pieces.map(p => p.bone)))
  lists.add(mesh)
  return { pieces, rand, g, solid }
}

function turn(p, yaw, pitch, roll = 0) {
  p.bone.rotation.set(PI / 2 - pitch, yaw, 0, 'YXZ')
  if (roll) p.bone.rotateY(roll)
}

const up = new T.Vector3(0, 1, 0)
function centre(p, hand) {
  return p.bone.position.copy(up).applyQuaternion(p.bone.quaternion).multiplyScalar(p.pivot).add(hand)
}

// Evaluate the support of the actual jagged ends, guard and socket.
// This also works for a thin splinter that has landed painted face up.
const localUp = new T.Vector3(),
  inverse = new T.Quaternion()
function support(p, xyz) {
  localUp.copy(up).applyQuaternion(inverse.copy(p.bone.quaternion).invert())
  const { x, y, z } = localUp
  let low = Infinity
  for (let j = p.first * 3; j < p.last * 3; j += 3)
    low = min(low, x * xyz[j] + y * xyz[j + 1] + z * xyz[j + 2])
  return -low
}

const fall = (p, t) => p.origin.y + t * (p.vy - 4.905 * t)
function airborne(p, t) {
  turn(p, p.yaw + p.swivel * t, p.pitch + p.spin * t, p.roll * t)
}

function throwPiece(p, xyz, origin, yaw, pitch, vx, vy, vz, spin, swivel, roll) {
  turn(p, yaw, pitch)
  p.origin = centre(p, origin).clone()
  Object.assign(p, { yaw, pitch, vx, vy, vz, spin, swivel, roll })
  // Sweep a spinning fragment just once, not once per replay. Bisect
  // the first ground contact so long shards bounce off whichever end
  // is down, rather than clipping through the dirt at low frame rates.
  function clear(t) {
    airborne(p, t)
    return fall(p, t) > support(p, xyz)
  }
  let t = 0.01
  while (t < 2.5 && clear(t)) t += 0.01
  let start = t - 0.01
  for (let k = 0; k < 8; k++) {
    const mid = (start + t) * 0.5
    if (clear(mid)) start = mid
    else t = mid
  }
  p.hit = t
  p.rebound = (9.81 * t - vy) * 0.036
}

function flight(p, t, xyz) {
  let travel = t
  let y = fall(p, t)
  if (t < p.hit) {
    airborne(p, t)
    // A rapidly spinning point can graze the ground between sweep samples.
    if (y < 1.4) y = max(y, support(p, xyz))
  } else {
    const bounce = t - p.hit,
      down = exp(-6.2 * bounce)
    travel = p.hit + 0.128 * (1 - down)
    const pitch = p.pitch + p.spin * p.hit
    const level = Math.round(pitch / PI) * PI
    // A long butt comes to rest on its flared guard and the broken end.
    const lay = level + (p.start < 0 ? -0.081 * cos(level) : 0)
    const angle = lay + (pitch - lay) * exp(-13 * bounce) * cos(16 * bounce)
    turn(p, p.yaw + p.swivel * travel, angle, p.roll * travel)
    const u = bounce / p.rebound
    y = support(p, xyz) + max(0, u < 1 ? u * (1 - u) : (0.29 - (u - 1)) * (u - 1)) * p.rebound ** 2 * 4.905
  }
  p.bone.position.set(p.origin.x + travel * p.vx, y, p.origin.z + travel * p.vz)
}

// All coordinates are local to the tilt. Both opponents' poses are
// sampled at contact, so the shaft is rigid even as a rider rises and
// falls with the stride. Positive time starts with the two shield hits.
export function tiltingLance(lists, blue, compact, hand, target, releaseHand) {
  const reach = target.clone().sub(hand)
  const length = reach.length(),
    yaw = atan2(reach.x, reach.z),
    pitch = asin(reach.y / length)
  const { pieces, g, solid, rand } = rig(lists, blue, compact, length)
  const xyz = g.attributes.position.array
  const side = blue ? -1 : 1,
    straight = blue ? 0 : -PI
  const bend = straight - yaw
  const sweep = t => yaw + bend * (0.24 * smoothstep(t, 0, 0.17) + 0.17 * smoothstep(t, 0.18, 0.92))
  const lift = t => pitch + 0.69 * smoothstep(t, 0, 0.19) + 0.5 * smoothstep(t, 0.24, 0.89)
  if (!blue)
    throwPiece(pieces[0], xyz, releaseHand, sweep(release), lift(release), 1.16, 3.34, -8.92, 10.4, 2.29, 5.3)
  // Long painted halves arc above the helms, shorter lengths follow
  // the shield and peel back. Smaller pale chips scatter near the break.
  const kicks = blue
    ? [
        [1.37, 6.23, -3.72, 13.1, 4.2],
        [-2.52, 3.91, 1.4, -7.9, 2.38],
        [1.89, 7.05, -1.36, 19.6, 1.2],
        [-1.48, 2.52, 4.57, -9.4, 3.23],
        [-1.79, 4.94, 4.86, -12.2, -2.8]
      ]
    : [
        [1.43, 7.74, -2.61, 11.4, 2.17],
        [-1.74, 5.43, 2.03, -14.9, 3.34],
        [2.4, 5.74, -3.73, 17.36, -2.92],
        [-1.06, 3.4, 3.74, -16.8, 4.45],
        [-1.43, 4.28, 4.27, 9.9, 2.4]
      ]
  for (let i = 1; i < pieces.length; i++) {
    const [x, y, z, spin, swivel] = kicks[i - 1] ?? [
      Math.sign(hand.x + (pieces[i].pivot * reach.x) / length) * side * (0.89 + rand() * 0.97),
      rand() * 7.2 - 1.81,
      rand() * 11 - 5.5,
      rand() * 54 - 27,
      8 * rand() - 4
    ]
    throwPiece(
      pieces[i],
      xyz,
      hand,
      yaw,
      pitch,
      x * side,
      y,
      z * side,
      spin * side,
      swivel * side,
      6 + rand() * 12
    )
  }
  function pose(t, grip, shield) {
    const intact = t <= 0
    g.setDrawRange(0, intact ? solid : g.index.count)
    const held = pieces[0]
    if (intact) {
      const carry = 1 - smoothstep(t, -2.3, -0.24)
      const tip = asin(clamp((shield.y - grip.y) / length, -1, 1))
      // Slightly stagger the dipping tips to clear the other lance.
      const aim = tip + (1 - smoothstep(t, -0.078, 0)) * 0.098 * side
      turn(held, yaw + bend * (1 - smoothstep(t, -2.3, -0.85)) * 0.54, aim * (1 - carry) + 1.24 * carry)
    } else if (blue || t <= release) turn(held, sweep(t), lift(t))
    else flight(held, t - release, xyz)
    if (blue || t <= release) centre(held, grip)
    for (let i = 1; i < pieces.length; i++) {
      const p = pieces[i]
      if (intact) {
        p.bone.quaternion.copy(held.bone.quaternion)
        centre(p, grip)
      } else flight(p, t, xyz)
    }
  }
  pose(0, hand, target)
  return pose
}
