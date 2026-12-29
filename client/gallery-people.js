import * as T from 'three'
import { headMesh, faceUV } from './faces.js'
import { poseBody, stride, matrixSize } from './gallery-data.js'
import { audience } from './spectator-poses.js'
import { uv } from './trackside-print.js'

const { sin, cos, PI } = Math
const white = new T.Color(0xffffff)
const grey = new T.Color(0x393939)
const plain = uv(5)
const cloth = {
  delta: [0xcdac7a, 0x862221, 0x603f4e, 0x9f7050, 0xefdebf, 0xc4ad93],
  vale: [0x6b2a34, 0x906e43, 0x485a39, 0x27314a, 0xb7a084, 0x914c30]
}

// Two relative gesture axes per rhythm. One extra pair rotates each
// watching head about its own joint toward the approaching car.
function batch() {
  const xyz = [],
    colors = [],
    tex = [],
    beats = Array.from({ length: 6 }, () => [])
  const near = [],
    middle = [],
    far = []
  function surface(indices, offset, mirror, target) {
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i] + offset,
        b = indices[i + 1] + offset,
        c = indices[i + 2] + offset
      target.push(a, mirror ? c : b, mirror ? b : c)
    }
  }
  function finish(material) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(tex, 2))
    g.setIndex(near.concat(middle, far))
    g.computeVertexNormals()
    g.morphTargetsRelative = true
    g.morphAttributes.position = beats.map(b => new T.Float32BufferAttribute(b, 3))
    g.computeBoundingBox()
    g.computeBoundingSphere()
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
  return { xyz, colors, tex, beats, near, middle, far, surface, finish }
}

function apply(frame, offset, x, y, z) {
  return [
    frame[offset] * x + frame[offset + 1] * y + frame[offset + 2] * z + frame[offset + 3],
    frame[offset + 4] * x + frame[offset + 5] * y + frame[offset + 6] * z + frame[offset + 7],
    frame[offset + 8] * x + frame[offset + 9] * y + frame[offset + 10] * z + frame[offset + 11]
  ]
}

function spectator(mesh, rand, seat, floor, front, id, team, cast) {
  const { xyz, colors, tex, beats, near, middle, far, surface } = mesh
  const { slot, pose, x, z } = seat
  const hood = slot === 4
  const turn = hood && pose !== 'lean' ? seat.turn * 0.35 + seat.gaze * 0.65 : seat.turn
  const actor = cast[slot],
    rig = actor.rig[pose]
  const { a, b, indices, floor: drop } = poseBody(actor, pose, front)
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
  const palette = cloth[id]
  const coat = palette
    ? new T.Color(pick(palette))
    : new T.Color(
        pick([0xffbaa1, 0xbad9f6, 0xe2c008, 0xbdf2a1, 0xffffff, 0x9ac5ec, 0xff7261])
      ).multiplyScalar(2.2)
  const under = palette ? new T.Color(0x6b5036) : new T.Color(0xd0d1ce)
  const glow = id === 'nami'
  const key = glow ? 0.5 + 0.5 * sin(x * 1.58 + z) : 0.5
  const tint = (front ? 1 : 0.67) * (glow ? 1.27 : 0.99)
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
    xyz.push(x + c * px + s * pz, floor + ((ay + by) * 0.5 - drop) * height, z + c * pz - s * px)
    colors.push(ao * red * tone.r, ao * green * tone.g, ao * blue * tone.b)
    tex.push(st[0], st[1])
    beats[rhythm].push(mx * p, my * p, mz * p)
    beats[rhythm + 1].push(mx * q, my * q, mz * q)
    beats[2 - rhythm].push(0, 0, 0)
    beats[3 - rhythm].push(0, 0, 0)
    beats[4].push(lookZ, 0, -lookX)
    beats[5].push(lookX, 0, lookZ)
  }

  const body = xyz.length / 3
  for (let i = 0; i < a.length / 3; i++) {
    const j = i * stride
    const part = actor.vertices[j + 5]
    const tone = part === 0 ? white : part === 1 ? under : coat
    const u = actor.vertices[j + 3] / 16384,
      v = actor.vertices[j + 4] / 16384
    const st = palette && part ? uv(4, u, v) : [((slot % 4) + u) / 4, 0.5 - ((slot >> 2) + v) / 4]
    const k = i * 3
    const light = Math.min(1, 0.51 + 0.39 * a[k + 1])
    point(a[k], a[k + 1], a[k + 2], b[k], b[k + 1], b[k + 2], tone, light, st)
  }
  surface(indices, body, mirror, near)
  surface(actor.rear, body, mirror, middle)
  surface(actor.far, body, mirror, far)

  for (const compact of front ? [false, true] : [true]) {
    const head = headMesh(slot, compact),
      start = xyz.length / 3
    for (let i = 0; i < head.positions.length / 3; i++) {
      const px = head.positions[3 * i],
        py = head.positions[3 * i + 1],
        pz = head.positions[3 * i + 2]
      const tx = px * u + pz * v * (mirror ? -1 : 1),
        tz = pz * u - px * v * (mirror ? -1 : 1)
      const h = apply(rig[0], 0, tx, py, tz),
        k = apply(rig[1], 0, tx, py, tz)
      const [tu, tv] = faceUV(slot, head.uv[i * 2], head.uv[i * 2 + 1])
      const lx = (h[0] - rig[0][3]) * width,
        lz = h[2] - rig[0][11]
      point(
        ...h,
        ...k,
        white,
        py < -0.03 ? 0.65 : 1,
        [(tu * 2) / 3, 0.5 + tv / 3],
        follow ? lx * c + lz * s : 0,
        follow ? lz * c - lx * s : 0
      )
    }
    if (!front || !compact) surface(head.indices, start, mirror, near)
    if (compact) {
      surface(head.indices, start, mirror, middle)
      surface(actor.head, start, mirror, far)
    }
  }
  if (pose !== 'flag' && pose !== 'phone') return

  // Both prop matrices came from the grip in the same two poses as the
  // hand vertices. Poles and phones cannot drift out of their owner's hand.
  function quad(corners, tone, segment = -1) {
    const offset = xyz.length / 3
    for (let i = 0; i < 4; i++) {
      const p = corners[i]
      const st = segment >= 0 ? uv(3, (segment + (i === 0 || i === 3 ? 0 : 1)) / 4, i < 2 ? 1 : 0) : plain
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
  const pole = glow ? new T.Color(pick(team)).multiplyScalar(4) : grey
  const edge = (j, y) => [0.011 * sin(PI * j * 0.5), y, 0.011 * cos(PI * j * 0.5)]
  for (let i = 0; i < 4; i++) {
    const high = glow ? 0.45 : 0.62
    quad([edge(i, -0.08), edge(i + 1, -0.08), edge(i + 1, high), edge(i, high)], pole)
  }
  if (glow) return
  const flag = palette ? new T.Color(pick(palette)) : rand() < 0.37 ? white : new T.Color(pick(team))
  const tip = (j, h) => [j * 0.095, h - 0.013 * j, 0.036 * sin(j * 1.62 + phase)]
  for (let k = 0; k < 4; k++)
    quad([tip(k, 0.36), tip(k + 1, 0.36), tip(k + 1, 0.61), tip(k, 0.61)], flag, flag === white ? k : -1)
}

export function* crowdSteps(stand, id, material, cast) {
  const { station, side, base, gallery, team } = stand
  const mesh = batch()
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
      spectator(mesh, rand, seat, base + row * 0.61, row === 0, id, team, cast)
      yield
    }
  }
  const fans = mesh.finish(material)
  fans.visible = false
  gallery.add(fans)
  stand.fans = fans
}
