import * as T from 'three'
import { headMesh, faceUV } from './faces.js'
import { poseBody, stride, matrixSize, handUV } from './gallery-data.js'
import { audience } from './spectator-poses.js'
import { mantle, lined, headwear } from './gallery-drapery.js'
import { uv } from './trackside-print.js'
import { LIDO_SUN, SPIRE_SUN, CALDERA_SUN } from './daylight.js'

const { sin, cos, PI } = Math
const white = new T.Color(0xffffff)
const grey = new T.Color(0x393939)
const plain = uv(5)
const cloth = {
  delta: [0xcdac7a, 0x862221, 0x603f4e, 0x9f7050, 0xefdebf, 0xc4ad93],
  vale: [0x6b2a34, 0x906e43, 0x485a39, 0x27314a, 0xb7a084, 0x914c30]
}

// Capacity covers twelve foreground adults and eleven rear-row adults,
// including their compact heads and pennants. Slice the GPU payload at
// the final vertex. Every motion and detail tier shares this allocation.
function batch(bounce, limit = 32768) {
  const xyz = new Float32Array(limit * 3),
    colors = new Float32Array(limit * 3),
    tex = new Float32Array(limit * 2)
  const normal = new Float32Array(limit * 3)
  const beats = Array.from({ length: 6 }, () => new Float32Array(limit * 3))
  const near = [],
    middle = [],
    far = []
  let count = 0

  function vertex(x, y, z, tone, red, green, blue, ao, u, v) {
    const k = 3 * count
    xyz[k] = x
    xyz[k + 1] = y
    xyz[k + 2] = z
    colors[k] = ao * red * tone.r
    colors[k + 1] = ao * green * tone.g
    colors[k + 2] = ao * blue * tone.b
    tex[count * 2] = u
    tex[count * 2 + 1] = v
    count++
    return k
  }

  // Accumulate each person's area-weighted normals as their triangles
  // arrive. The last frame of the build no longer walks the whole crowd.
  function surface(indices, offset, mirror, target, normals = target === near) {
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i] + offset,
        b = indices[i + (mirror ? 2 : 1)] + offset,
        c = indices[i + (mirror ? 1 : 2)] + offset
      if (target) target.push(a, b, c)
      if (!normals) continue
      const A = 3 * a,
        B = 3 * b,
        C = 3 * c
      const ux = xyz[B] - xyz[A],
        uy = xyz[B + 1] - xyz[A + 1],
        uz = xyz[B + 2] - xyz[A + 2]
      const vx = xyz[C] - xyz[A],
        vy = xyz[C + 1] - xyz[A + 1],
        vz = xyz[C + 2] - xyz[A + 2]
      const nx = uy * vz - uz * vy,
        ny = uz * vx - ux * vz,
        nz = ux * vy - uy * vx
      normal[A] += nx
      normal[A + 1] += ny
      normal[A + 2] += nz
      normal[B] += nx
      normal[B + 1] += ny
      normal[B + 2] += nz
      normal[C] += nx
      normal[C + 1] += ny
      normal[C + 2] += nz
    }
  }
  const bounds = new T.Box3()
  function normalize(from) {
    if (count > limit) throw Error('Gallery vertex limit exceeded')
    for (let i = from * 3; i < count * 3; i += 3) {
      const x = normal[i],
        y = normal[i + 1],
        z = normal[i + 2]
      const k = 1 / (Math.sqrt(x * x + y * y + z * z) || 1)
      normal[i] *= k
      normal[i + 1] *= k
      normal[i + 2] *= k
      // Low warm light reflected off the ground reaches the front of
      // the stand and the underside of a brow or hat brim. The camera
      // and all animated joints are independent of this baked fill.
      if (bounce) {
        const facing = Math.max(0, 0.86 * normal[i + 2] - 0.48 * normal[i + 1])
        const light = bounce * (0.32 + 0.68 * facing)
        colors[i] *= 1 + light
        colors[i + 1] *= 1 + 0.96 * light
        colors[i + 2] *= 1 + 0.87 * light
      }
      // A vertex has just one gesture pair; sin and cos do not peak
      // together. Add the maximum head turn in either direction.
      for (let j = 0; j < 3; j++) {
        const l = i + j
        const a = beats[0][l] + beats[2][l],
          b = beats[1][l] + beats[3][l]
        const reach = Math.sqrt(a * a + b * b) + 0.61 * Math.abs(beats[4][l]) + 0.21 * Math.abs(beats[5][l])
        bounds.min.setComponent(j, Math.min(bounds.min.getComponent(j), xyz[l] - reach))
        bounds.max.setComponent(j, Math.max(bounds.max.getComponent(j), xyz[l] + reach))
      }
    }
  }
  function finish(material) {
    const g = new T.BufferGeometry()
    const field = (a, n = 3) => new T.BufferAttribute(a.subarray(0, count * n), n)
    g.setAttribute('position', field(xyz))
    g.setAttribute('normal', field(normal))
    g.setAttribute('color', field(colors))
    g.setAttribute('uv', field(tex, 2))
    const index = new Uint16Array(near.length + middle.length + far.length)
    index.set(near)
    index.set(middle, near.length)
    index.set(far, near.length + middle.length)
    g.setIndex(new T.BufferAttribute(index, 1))
    g.morphTargetsRelative = true
    g.morphAttributes.position = beats.map(b => field(b))
    // Include the full reach of both rows, pennants and waving hands.
    g.boundingBox = bounds
    g.boundingSphere = g.boundingBox.getBoundingSphere(new T.Sphere())
    g.userData.ranges = [
      [0, near.length],
      [near.length, middle.length],
      [near.length + middle.length, far.length]
    ]
    g.setDrawRange(...g.userData.ranges[2])
    const mesh = new T.Mesh(g, material)
    mesh.name = 'Cheering section'
    mesh.receiveShadow = true
    return mesh
  }
  return {
    get count() {
      return count
    },
    vertex,
    beats,
    near,
    middle,
    far,
    surface,
    finish,
    normalize
  }
}

function apply(frame, offset, x, y, z) {
  return [
    frame[offset] * x + frame[offset + 1] * y + frame[offset + 2] * z + frame[offset + 3],
    frame[offset + 4] * x + frame[offset + 5] * y + frame[offset + 6] * z + frame[offset + 7],
    frame[offset + 8] * x + frame[offset + 9] * y + frame[offset + 10] * z + frame[offset + 11]
  ]
}

function spectator(mesh, rand, seat, floor, front, id, team, cast) {
  const { vertex, beats, near, middle, far, surface } = mesh
  const { slot, pose, x, z } = seat
  const hood = slot === 4
  const turn = hood && pose !== 'lean' ? seat.turn * 0.35 + seat.gaze * 0.65 : seat.turn
  const actor = cast[slot],
    rig = actor.rig[pose]
  const palette = cloth[id]
  const { a, b, indices, floor: drop } = poseBody(actor, pose, front, !!palette)
  const height = pose === 'lean' ? 1 : 0.945 + rand() * 0.112
  const mirror = seat.raisedSide ? seat.raisedSide === 1 : rand() < 0.5
  const width = (0.94 + rand() * 0.12) * (mirror ? -1 : 1)
  const c = cos(turn),
    s = sin(turn)
  const follow = !hood && !['talk', 'listen', 'phone', 'shade'].includes(pose)
  const aim = hood || pose === 'phone' || pose === 'shade' ? 0 : seat.gaze - turn
  const u = cos(aim),
    v = sin(aim)
  const phase = rand() * 2 * PI
  const rhythm = ['wave', 'flag', 'clap'].includes(pose) ? 2 : 0
  const p = cos(phase),
    q = sin(phase)
  const pick = list => list[Math.floor(rand() * list.length)]
  const coat = palette
    ? new T.Color(pick(palette))
    : new T.Color(
        pick([0xffbaa1, 0xbad9f6, 0xe2c008, 0xbdf2a1, 0xffffff, 0x9ac5ec, 0xff7261])
      ).multiplyScalar(2.2)
  const under = palette ? new T.Color(0x6b5036) : new T.Color(0xd0d1ce)
  const glow = id === 'nami'
  const key = glow ? 0.5 + 0.5 * sin(x * 1.58 + z) : 0.5
  const tint = (front ? 1 : 0.67) * (glow ? 1.27 : 1.09)
  const red = tint * (glow ? 1.18 + key * 0.61 : 1)
  const green = tint * (glow ? 1.16 - key * 0.45 : 1)
  const blue = tint * (glow ? 1.6 : 1)

  // Project the two skeleton endpoints into the gallery at build time.
  // Only their midpoint and displacement reach the render loop.
  function point(ax, ay, az, bx, by, bz, tone, ao, st, lookX = 0, lookZ = 0) {
    const px = (ax + bx) * 0.5 * width,
      pz = (az + bz) * 0.5
    const dx = (bx - ax) * 0.5 * width,
      dz = (bz - az) * 0.5
    const mx = c * dx + s * dz,
      my = (by - ay) * 0.5 * height,
      mz = c * dz - s * dx
    const k = vertex(
      x + c * px + s * pz,
      floor + ((ay + by) * 0.5 - drop) * height,
      z + c * pz - s * px,
      tone,
      red,
      green,
      blue,
      ao,
      st[0],
      st[1]
    )
    const one = beats[rhythm],
      two = beats[rhythm + 1]
    one[k] = mx * p
    one[k + 1] = my * p
    one[k + 2] = mz * p
    two[k] = mx * q
    two[k + 1] = my * q
    two[k + 2] = mz * q
    beats[4][k] = lookZ
    beats[4][k + 2] = -lookX
    beats[5][k] = lookX
    beats[5][k + 2] = lookZ
  }

  const body = mesh.count
  for (let i = 0; i < a.length / 3; i++) {
    const j = i * stride
    const part = actor.vertices[j + 5]
    const u = actor.vertices[j + 3] / 16384,
      v = actor.vertices[j + 4] / 16384
    const bare = part === 0 && (!palette || handUV(slot >= 5, u, v))
    const tone = bare ? white : part === 1 ? under : coat
    const st = [((slot % 4) + u) / 4, 0.5 - ((slot >> 2) + v) / 4]
    const k = i * 3
    const light = Math.min(1, 0.51 + 0.39 * a[k + 1])
    point(a[k], a[k + 1], a[k + 2], b[k], b[k + 1], b[k + 2], tone, light, st)
  }
  if (palette) surface(indices, body, mirror, null, true)
  surface(palette ? lined(actor, indices) : indices, body, mirror, near, !palette)
  surface(palette ? lined(actor, actor.rear) : actor.rear, body, mirror, middle)
  surface(actor.far, body, mirror, far)

  if (palette) mantle(mesh, rig, apply, point, mirror, seat, coat, front, id === 'delta')

  function crown(px, py, pz, tone, ao, st) {
    const tx = px * u + pz * v * (mirror ? -1 : 1),
      tz = pz * u - px * v * (mirror ? -1 : 1)
    const h = apply(rig[0], 0, tx, py, tz),
      k = apply(rig[1], 0, tx, py, tz)
    const lx = (h[0] - rig[0][3]) * width,
      lz = h[2] - rig[0][11]
    point(...h, ...k, tone, ao, st, follow ? lx * c + lz * s : 0, follow ? lz * c - lx * s : 0)
  }
  if (id === 'vale') headwear(mesh, crown, seat, mirror)
  for (const compact of front ? [false, true] : [true]) {
    const head = headMesh(slot, compact),
      start = mesh.count
    for (let i = 0; i < head.positions.length / 3; i++) {
      const y = head.positions[3 * i + 1]
      const [tu, tv] = faceUV(slot, head.uv[i * 2], head.uv[i * 2 + 1])
      crown(head.positions[3 * i], y, head.positions[3 * i + 2], white, y < -0.03 ? 0.65 : 1, [
        (tu * 2) / 3,
        0.5 + tv / 3
      ])
    }
    if (!front || !compact) surface(head.indices, start, mirror, near)
    if (compact) {
      surface(head.indices, start, mirror, middle, front)
      surface(actor.head, start, mirror, far)
    }
  }
  if (pose !== 'flag' && pose !== 'phone') return

  // Both prop matrices came from the grip in the same two poses as the
  // hand vertices. Poles and phones cannot drift out of their owner's hand.
  function quad(corners, tone, segment = -1) {
    const offset = mesh.count
    for (let i = 0; i < 4; i++) {
      const p = corners[i]
      const t = (segment + (i === 0 || i === 3 ? 0 : 1)) / 4
      const st =
        segment < 0 ? plain : palette ? uv(1, 0.37 + t * 0.26, i < 2 ? 1 : 0) : uv(3, t, i < 2 ? 1 : 0)
      point(...apply(rig[0], matrixSize, ...p), ...apply(rig[1], matrixSize, ...p), tone, 1, st)
    }
    for (const target of [near, middle, far]) surface([0, 1, 2, 0, 2, 3], offset, mirror, target)
  }
  if (pose === 'phone') {
    const panel = (x, y, z, w, h, tone) =>
      quad(
        [
          [x, y, z],
          [x + w, y, z],
          [x + w, y + h, z],
          [x, y + h, z]
        ],
        tone
      )
    panel(-0.037, -0.065, 0.007, 0.074, 0.148, grey)
    panel(-0.029, 0.048, 0.008, 0.025, 0.027, under)
    panel(-0.026, 0.055, 0.009, 0.013, 0.015, grey)
    return
  }
  const pole = glow ? new T.Color(pick(team)).multiplyScalar(4) : palette ? under : grey
  const edge = (j, y) => [0.011 * sin(PI * j * 0.5), y, 0.011 * cos(PI * j * 0.5)]
  for (let i = 0; i < 4; i++) {
    const high = glow ? 0.45 : 0.62
    quad([edge(i, -0.08), edge(i + 1, -0.08), edge(i + 1, high), edge(i, high)], pole)
  }
  if (glow) return
  // The raised hand is on negative X in bind space. Fly the cloth
  // outward into the space at the edge of this supporter's group.
  const flag = palette || rand() < 0.37 ? white : new T.Color(pick(team))
  const tip = (j, h) => [-j * 0.095, h - 0.013 * j, 0.036 * (sin(j * 1.62 + phase) - sin(phase))]
  for (let k = 0; k < 4; k++)
    quad([tip(k, 0.36), tip(k + 1, 0.36), tip(k + 1, 0.61), tip(k, 0.61)], flag, flag === white ? k : -1)
  if (palette) {
    const gold = new T.Color(0xcf9f47)
    quad([tip(4, 0.36), tip(5.18, 0.36), tip(4.88, 0.4), tip(4, 0.485)], gold)
    quad([tip(4, 0.485), tip(4.88, 0.57), tip(5.18, 0.61), tip(4, 0.61)], gold)
  }
}

// Small groups can use actual paving, shop steps and gallery landings
// instead of a grandstand's two riser heights. Turn and gaze are yaw in
// the local frame, from +z towards +x. Use the gallery's existing atlas
// and rig data, allocating only enough room for the people in this bay.
export function* bystanderSteps(seats, id, material, cast, seed = 17182, bounce = 0) {
  const mesh = batch(bounce, seats.length * (cloth[id] ? 2560 : 2048))
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const team = [0xff6189, 0x79ebff, 0xffd7a8]
  for (const seat of seats) {
    const first = mesh.count
    spectator(mesh, rand, seat, seat.floor, true, id, team, cast)
    mesh.normalize(first)
    yield
  }
  const people = mesh.finish(material)
  people.visible = false
  return people
}

export function* crowdSteps(stand, id, material, cast) {
  const { station, side, base, gallery, team } = stand
  // Only backlit terraces need the extra bounce. Pale beach sand returns
  // more light than the unpaved shoulders and cobbles on other courses.
  const sun = id === 'spire' ? SPIRE_SUN : id === 'caldera' ? CALDERA_SUN : LIDO_SUN
  const yaw = gallery.rotation.y
  const behind = -(sin(yaw) * sun[0] + cos(yaw) * sun[2]) / Math.hypot(...sun)
  const bounce = id === 'nami' ? 0 : Math.max(0, behind) * (id === 'lido' ? 2.45 : 1.08)
  const mesh = batch(bounce)
  let seed = 17182 + Math.round((station + 52) * 647)
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const played = []
  for (let row = 0; row < 2; row++) {
    const seats = audience(rand, side, row === 0, !!cloth[id])
    for (const seat of seats) {
      let best = Infinity
      for (let slot = 0; slot < 8; slot++) {
        // Keep lookalikes apart in depth as well as along the rail.
        let cost = rand()
        if (slot === 4 && (id === 'lido' || id === 'delta')) cost += 8
        for (const other of played)
          if (other.slot === slot) cost += 1 + Math.max(0, 3 - Math.abs(seat.x - other.x)) * 4
        if (cost < best) {
          seat.slot = slot
          best = cost
        }
      }
      played.push(seat)
      const first = mesh.count
      spectator(mesh, rand, seat, base + row * 0.61, row === 0, id, team, cast)
      mesh.normalize(first)
      yield
    }
  }
  const fans = mesh.finish(material)
  fans.visible = false
  gallery.add(fans)
  stand.fans = fans
}
