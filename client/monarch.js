import * as T from 'three'
import { texture } from './textures.js'
import { randomSource, tau } from './lido-batch.js'
import { uploadPrefix } from './wet-buffer.js'
import { monarchGrove } from './course-cues.js'

const { sin, cos, min, max, atan2, hypot } = Math

// One forewing, one rounded hindwing. Coordinates run from the thorax
// to the outer tips and back to the dark scallops along the hind margin.
const fore = [
  [0, 0],
  [19, 1],
  [42, 6],
  [63, 13],
  [77, 19],
  [89, 27],
  [96, 34],
  [99, 42],
  [97, 48],
  [89, 51],
  [70, 52],
  [51, 54],
  [39, 60],
  [32, 59],
  [26, 53]
]
const hind = [
  [1, 8],
  [29, 23],
  [53, 44],
  [49, 57],
  [44, 65],
  [36, 72],
  [27, 74],
  [21, 76],
  [14, 75],
  [7, 76],
  [1, 71]
]

// Paint a single scale pattern at build time. In the full mesh the
// membranes overlap and bow separately, even at the top of a downstroke.
function monarchWing() {
  const positions = [],
    uv = [],
    colors = [],
    indices = []
  function vertex(x, y, h, value, ink = false) {
    positions.push(0.01 * x, h, 0.01 * (16 - y))
    if (ink) uv.push(0.98, 0.02)
    else uv.push(x / 100, 1 - y / 80)
    colors.push(value, value, value)
    return positions.length / 3 - 1
  }
  function web(rim, x, y, h) {
    const center = vertex(x, y, h, 1.25)
    for (const [u, v] of rim) vertex(u, v, h * 0.29 + 0.021 * sin(u * 0.06), 0.81)
    for (let j = 0; j < rim.length; j++)
      indices.push(center, center + 1 + j, center + 1 + ((j + 1) % rim.length))
  }
  web(hind, 24, 52, -0.018)
  web(fore, 44, 25, 0.045)
  // Keep the tapered abdomen on the hinge axis. Each half includes
  // one slender antenna and a line of pale scales beside the thorax.
  const root = vertex(0, -5, 0, 1, true)
  vertex(5.4, 11, 0, 1, true)
  vertex(3, 59, 0, 1, true)
  vertex(0, 72, 0, 1, true)
  vertex(2.4, 0, 0, 1, true)
  vertex(16, -16, 0.024, 1, true)
  indices.push(root, root + 1, root + 2, root + 2, root + 3, root, root, root + 4, root + 5)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  return g
}

function pattern(c) {
  c.scale(3, 3)
  const ink = '#231519'
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.fillStyle = ink
  c.fillRect(0, 0, 100, 80)
  const stroke = (points, width, colour, fill = false) => {
    c.beginPath()
    for (const [i, [x, y]] of points.entries()) {
      if (i) c.lineTo(x, y)
      else c.moveTo(x, y)
    }
    c.lineWidth = width
    c.strokeStyle = colour
    if (fill) {
      c.closePath()
      c.fillStyle = fill
      c.fill()
    }
    c.stroke()
  }
  const mark = (x, y, r, colour) => {
    c.beginPath()
    c.ellipse(x, y, r, 1.19 * r, 0.44, 0, tau)
    c.fillStyle = colour
    c.fill()
  }
  stroke(
    [
      [4, 10],
      [40, 37],
      [48, 55],
      [39, 65],
      [17, 69],
      [5, 66]
    ],
    2.3,
    ink,
    '#ffa33b'
  )
  for (const x of [11, 20, 31, 42])
    stroke(
      [
        [6, 19],
        [x * 0.71, 51],
        [x, 70]
      ],
      1.06,
      ink
    )
  stroke(
    [
      [3, 2],
      [25, 3],
      [53, 10],
      [62, 15],
      [73, 29],
      [82, 41],
      [70, 46],
      [48, 49],
      [38, 55],
      [32, 52]
    ],
    2.7,
    ink,
    '#ff781f'
  )
  stroke(
    [
      [7, 4],
      [31, 11],
      [51, 20],
      [42, 44],
      [35, 49]
    ],
    1.4,
    '#fa9526',
    '#ff941f'
  )
  stroke(
    [
      [2, 2],
      [38, 18],
      [61, 22],
      [69, 28]
    ],
    1.28,
    ink
  )
  for (const [x, y, w] of [
    [19, 7, 39],
    [36, 16, 51],
    [48, 19, 62],
    [58, 21, 73]
  ]) {
    stroke(
      [
        [x, y],
        [w - 4, 37],
        [w, 56]
      ],
      1.2,
      ink
    )
  }
  for (let i = 0; i < 12; i++) {
    const x = 43 + i * 4.45
    mark(x, 56 - 0.106 * x + 1.41 * cos(i * 0.72), 0.89, '#fff5db')
    mark(5 + i * 3.6, 72 - (i - 3) ** 2 * 0.14, 1.08, '#ffe5c4')
  }
  for (const [x, y, r] of [
    [61, 14, 1.54],
    [69, 18, 1.53],
    [76, 21, 1.1],
    [80, 24, 1.16],
    [89, 32, 1.2],
    [93, 37, 1.03],
    [95, 43, 1.24],
    [82, 44, 1.2]
  ]) {
    mark(x, y, r, '#fffade')
    mark(x - 4.3, y + 2.66, r * 1.23, '#ffa949')
  }
}

export function monarchs(group, track, software) {
  const count = software ? 198 : 412
  const map = texture(300, 240, pattern)
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  const colony = new T.InstancedMesh(
    monarchWing(),
    new T.MeshBasicMaterial({
      map,
      vertexColors: true,
      side: T.DoubleSide
    }),
    count * 2
  )
  colony.frustumCulled = colony.visible = false
  colony.name = 'Flight · monarchs'
  group.add(colony)
  colony.setColorAt(0, new T.Color())
  colony.instanceMatrix.setUsage(T.StreamDrawUsage)
  colony.instanceColor.setUsage(T.StreamDrawUsage)
  const upload = uploadPrefix(colony.instanceMatrix, colony.instanceColor)
  const rng = randomSource(82154)
  const stations = [monarchGrove - 16, monarchGrove, monarchGrove + 14]
  const swarm = Array.from({ length: count }, (_, i) => {
    const bank = i % stations.length
    const z = 17 * (rng() - 0.5)
    const p = track.sample(stations[bank] + z)
    return {
      p,
      side: bank === 1 ? 1 : -1,
      phase: tau * rng(),
      twist: tau * rng(),
      lag: 0.25 * bank + 0.49 * rng(),
      height: 2.37 + 1.95 * rng() ** 2.75,
      speed: 4.22 + 2.8 * rng(),
      size: 0.071 + 0.063 * rng(),
      beat: 22 + 16 * rng(),
      light: 0.71 + 0.67 * rng()
    }
  })
  const focus = track.sample(stations[1])
  const axis = new T.Matrix4(),
    leaf = new T.Matrix4(),
    aim = new T.Euler()
  const point = new T.Vector3(),
    size = new T.Vector3(),
    colour = new T.Color()
  return (kind, station, side, age, camera, scale) => {
    colony.visible = false
    if (
      kind !== 'monarchs' ||
      !camera ||
      age <= 0 ||
      age >= 5 ||
      camera.position.distanceToSquared(focus) > 230 ** 2
    )
      return
    const active = !software && scale < 0.8 ? 249 : count
    let k = 0
    for (let i = 0; i < active; i++) {
      const insect = swarm[i]
      const { p, phase, twist, lag, speed, height, beat, light } = insect
      const t = age - lag
      if (t <= 0) continue
      // Two roosts on the ravine side, one against the high bank.
      // Fan out in short climbs, alternating wingbeats and gliding.
      const a = phase + 3.7 * t,
        b = twist + 2.82 * t
      const x = insect.side * (9.34 - speed * t) + 1.22 * sin(b)
      const z = 0.85 * cos(b) + t * (1.47 + 1.91 * sin(phase))
      const y = height + 0.24 * sin(a) + 0.19 * cos(b) + t * (0.16 + 0.53 * max(0, height - 2.6))
      const c = cos(p.heading),
        s = sin(p.heading)
      point.set(p.x + x * c + z * s, p.y + y + p.pitch * z, p.z + x * s - z * c)
      const d = point.distanceToSquared(camera.position)
      if (d < 1.5 || d > 138 ** 2 || Math.abs(x) > 13) continue
      const span = insect.size * min(1, 4 * t, 2 * (5 - age), 13 - Math.abs(x), (d - 1.5) * 0.28)
      const vx = -insect.side * speed + 3.44 * cos(b)
      const vy = 0.16 + 0.53 * max(0, height - 2.6) + 0.888 * cos(a) - 0.536 * sin(b)
      const vz = 1.47 + 1.91 * sin(phase) - 2.397 * sin(b)
      const yaw = -p.heading + atan2(vx, -vz)
      const pitch = -atan2(vy, hypot(vx, vz)) - 0.26
      const roll = sin(b + 1.9) * 1.04 + sin(a * 0.51) * 0.48
      axis.makeRotationFromEuler(aim.set(pitch, yaw, roll, 'YXZ'))
      axis.scale(size.setScalar(span))
      axis.setPosition(point)
      const stroke = 0.31 + (0.63 + 0.39 * cos(a * 0.81)) * sin(t * beat + phase)
      const sun = light * (1.17 + 0.99 * cos(roll - stroke + 0.27) ** 2)
      for (let wing = 0; wing < 2; wing++) {
        const fold = wing ? Math.PI - stroke : stroke
        leaf.makeRotationZ(fold).premultiply(axis)
        colony.setMatrixAt(k, leaf)
        colour.setRGB(sun, sun * (0.73 + 0.18 * sin(fold + twist)), sun * 0.67)
        colony.setColorAt(k++, colour)
      }
    }
    colony.count = k
    colony.visible = k > 0
    if (k) upload(k)
  }
}
