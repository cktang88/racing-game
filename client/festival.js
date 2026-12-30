import * as T from 'three'
import { ceremonialGate } from './start-gate.js'
import { roadSetting } from './road-setting.js'
import { turnTablet, waymarks, dyes } from './waymarks.js'
import { bannerPrint } from './standards.js'
import { finishBuild } from './build-steps.js'
import { brakingZones } from './braking.js'
import { nearbyInstances, queueRange } from './instances.js'
import { texture } from './textures.js'
import { lapsFor } from '../shared/tuning.js'
import { crossingNumber, timingBoard } from './timing-board.js'

// Hand-cut paths shared by the raised letters over the line and the fabric prints.
// X is measured from the unskewed left edge. Y increases from top to bottom.
const O = [
  [11, 0, 49, 0, 60, 10, 60, 61, 49, 72, 11, 72, 0, 62, 0, 11],
  [21, 16, 18, 19, 18, 53, 21, 56, 39, 56, 42, 53, 42, 19, 39, 16]
]
const letters = [
  [[0, 0, 62, 0, 62, 16, 41, 16, 41, 72, 21, 72, 21, 16, 0, 16]],
  [[0, 0, 19, 0, 19, 53, 22, 56, 38, 56, 41, 53, 41, 0, 60, 0, 60, 61, 49, 72, 11, 72, 0, 61]],
  [
    [0, 0, 50, 0, 60, 10, 60, 35, 49, 45, 62, 72, 41, 72, 29, 47, 19, 47, 19, 72, 0, 72],
    [19, 16, 19, 31, 38, 31, 41, 28, 41, 19, 38, 16]
  ],
  [
    [0, 0, 50, 0, 60, 10, 60, 29, 53, 35, 60, 41, 60, 62, 50, 72, 0, 72],
    [19, 15, 19, 28, 38, 28, 41, 25, 41, 18, 38, 15],
    [19, 42, 19, 57, 38, 57, 41, 54, 41, 45, 38, 42]
  ],
  O,
  [[0, 0, 20, 0, 20, 55, 50, 55, 50, 72, 0, 72]],
  [[0, 0, 20, 0, 20, 72, 0, 72]],
  [
    [0, 0, 48, 0, 60, 12, 60, 60, 48, 72, 0, 72],
    [20, 16, 20, 56, 37, 56, 41, 52, 41, 20, 37, 16]
  ],
  O
]
const outlines = letters.map((paths, k) =>
  paths.map(path => {
    const offset = [0, 65, 130, 195, 260, 325, 380, 405, 470][k]
    const pts = []
    for (let i = 0; i < path.length; i += 2) {
      const y = 36 - path[i + 1]
      pts.push(new T.Vector2(offset + path[i] - 265 + y * 0.325, y))
    }
    return pts
  })
)
const graphite = 0x121e29,
  steel = 0x778697,
  aluminium = 0xcee0e7,
  carbon = 0x0c111b
const brand = 0xff4724

// Concave sheet metal, tubular members and light sources are triangles in
// two batches. Geometry local to the gantry gets culled as soon as we pass.
export function fabrication() {
  const position = [],
    color = []
  const dye = new T.Color()
  const point = (p, c) => {
    position.push(p[0], p[1], p[2])
    color.push(c.r, c.g, c.b)
  }
  function triangle(a, b, c, paint) {
    const tint = paint.isColor ? paint : dye.set(paint)
    point(a, tint)
    point(b, tint)
    point(c, tint)
  }
  function quad(a, b, c, d, paint) {
    triangle(a, b, c, paint)
    triangle(c, d, a, paint)
  }
  function plate(rings, z, depth, paint, edge = graphite) {
    const triangles = T.ShapeUtils.triangulateShape(rings[0], rings.slice(1))
    const all = rings.flat()
    const at = (p, d) => [p.x, p.y, d]
    for (const [i, j, k] of triangles) {
      const a = all[i],
        b = all[j],
        c = all[k]
      triangle(at(a, z), at(b, z), at(c, z), paint)
      if (depth) triangle(at(c, z - depth), at(b, z - depth), at(a, z - depth), edge)
    }
    if (depth)
      for (const ring of rings)
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i],
            b = ring[(i + 1) % ring.length]
          quad(at(b, z), at(a, z), at(a, z - depth), at(b, z - depth), edge)
        }
  }
  function panel(points, z, depth, paint, edge) {
    plate([points.map(p => new T.Vector2(...p))], z, depth, paint, edge)
  }
  // The adjoining facets of a stay share both endpoints. Keep the two
  // recent edges in scratch space instead of allocating vectors per face.
  const axis = new T.Vector3(),
    u = new T.Vector3(),
    v = new T.Vector3(),
    p = new T.Vector3()
  const rings = [
    [[], []],
    [[], []]
  ]
  function rod(a, b, r, paint, sides = 7) {
    axis.fromArray(b).sub(p.fromArray(a)).normalize()
    u.set(0, Math.abs(axis.y) > 0.9 ? 0 : 1, Math.abs(axis.y) > 0.9 ? 1 : 0)
      .cross(axis)
      .normalize()
    v.crossVectors(axis, u)
    for (let j = 0; j <= sides; j++) {
      const c = r * Math.cos((j * 2 * Math.PI) / sides)
      const s = r * Math.sin((j * 2 * Math.PI) / sides)
      const next = rings[j & 1],
        prev = rings[1 - (j & 1)]
      p.fromArray(a).addScaledVector(u, c).addScaledVector(v, s).toArray(next[0])
      p.fromArray(b).addScaledVector(u, c).addScaledVector(v, s).toArray(next[1])
      if (j) quad(prev[0], next[0], next[1], prev[1], paint)
    }
  }
  function assemble(owner, name, lit, placements) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
    const settings = { vertexColors: true, side: T.DoubleSide }
    if (!lit) g.computeVertexNormals()
    const material = lit
      ? new T.MeshBasicMaterial(settings)
      : new T.MeshStandardMaterial({ ...settings, roughness: 0.41, metalness: 0.49 })
    const mesh = placements ? new T.InstancedMesh(g, material, placements.length) : new T.Mesh(g, material)
    if (placements) placements.forEach((m, i) => mesh.setMatrixAt(i, m))
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = !lit
    owner.add(mesh)
    return mesh
  }
  return {
    panel,
    triangle,
    plate,
    rod,
    quad,
    assemble,
    get count() {
      return position.length / 3
    }
  }
}

export function raceColours(id) {
  if (id === 'vale') return { red: 0x9b1a32, cool: 0xffce6b, arrow: '#ffde78' }
  if (id === 'spire') return { red: 0xb2f531, cool: 0x29dace, arrow: '#dfff6c' }
  if (id === 'delta') return { red: 0xff623b, cool: 0x36ede2, arrow: '#ffbf53' }
  return id === 'nami'
    ? { red: 0xfc2378, cool: 0x37eaff, arrow: '#74ffff' }
    : id === 'caldera'
      ? { red: 0xff5a12, cool: 0xffce26, arrow: '#ffb42c' }
      : { red: brand, cool: 0x56e3e0, arrow: '#ffcc32' }
}
const hdr = (c, value = 2.1) => new T.Color(c).multiplyScalar(value)
const move = (pts, side) => pts.map(([x, y]) => [x * side, y])
export const rectangle = (x, y, w, h) => [
  [x - w / 2, y - h / 2],
  [x + w / 2, y - h / 2],
  [x + w / 2, y + h / 2],
  [x - w / 2, y + h / 2]
]
export const disc = (x, y, r, n = 20) =>
  Array.from({ length: n }, (_, i) => [
    x + r * Math.cos((2 * Math.PI * i) / n),
    y + r * Math.sin((2 * Math.PI * i) / n)
  ])

export function gantry(scene, track, mark) {
  return finishBuild(gantrySteps(scene, track, mark))
}

export function* gantrySteps(scene, track, mark) {
  const root = new T.Group(),
    start = track.sample(0)
  root.name = 'Starting gantry'
  root.position.set(start.x, start.y, start.z)
  root.rotation.y = -start.heading
  scene.add(root)
  root.updateMatrix()
  mark?.(root.matrix, 7.16, 0.97, 5.17, 1.19)
  mark?.(root.matrix, 10, 1.39, 6.5, 1.31)
  const laps = lapsFor(track)
  const { red, cool } = raceColours(track.id)
  const setting = roadSetting(track, 0)
  const gate = setting
    ? yield* ceremonialGate(root, track, setting, laps, fabrication())
    : yield* circuitGate(root, laps, red, cool)
  return signals(root, track, laps, gate, cool)
}

function* circuitGate(root, laps, red, cool) {
  const frame = fabrication(),
    lights = fabrication()
  // Tall swept uprights and a cantilevered truss. All low work is outside
  // the race surface. Leave sky visible through the span and its end plates.
  for (const side of [-1, 1]) {
    const panel = (pts, z, depth, c, e) => frame.panel(move(pts, side), z, depth, c, e)
    const line = (pts, z, c) => lights.panel(move(pts, side), z, 0, hdr(c))
    const bar = (x, y, z, X, Y, Z, r, paint) => frame.rod([x * side, y, z], [X * side, Y, Z], r, paint)
    const edge = (x, y, z, X, Y, Z, r) => bar(x, y, z, X, Y, Z, r, steel)
    panel(
      [
        [9.43, -0.17],
        [11.12, -0.17],
        [11.66, 1.46],
        [10.45, 1.93],
        [9.43, 1.36]
      ],
      1.37,
      2.74,
      graphite,
      steel
    )
    for (const z of [-0.72, 0.72]) {
      bar(9.84, 0.35, z, 11.76, 6.07, z, 0.195, graphite)
      bar(10.65, 0.12, z, 12.74, 6.35, z, 0.17, graphite)
      bar(9.76, 0.35, z, 8.92, 5.71, z, 0.092, steel)
      edge(9.96, 0.8, z, 8.13, 5.75, z, 0.066)
      for (let i = 0; i < 7; i++) {
        const x = 10.12 + i * 0.266,
          y = 1.15 + i * 0.73
        edge(x, y, z, x + 1.01, y + 0.74, z, 0.055)
        edge(x + 1.01, y + 0.74, z, x + 0.28, y + 0.74, z, 0.05)
      }
      // Two heights of open truss meet at the crown.
      bar(12.85, 5.91, z, 0, 7.99, z, 0.134, graphite)
      bar(12.6, 6.9, z, 0, 8.05, z, 0.112, steel)
      bar(12.58, 5.46, z, 0, 6.61, z, 0.129, graphite)
      const arch = x => 6.6 - 0.091 * x
      for (let i = 0; i < 15; i++) {
        const x = i * 0.84,
          y = arch(x)
        edge(x, y, z, x + 0.44, y + 1.36, z, 0.057)
        edge(x + 0.44, y + 1.36, z, x + 0.84, y - 0.08, z, 0.057)
        if (z < 0) edge(x, y + 1.35, z, x + 0.84, y + 1.29, -z, 0.052)
      }
    }
    for (let i = 0; i < 9; i++) {
      const x = 9.89 + i * 0.24,
        y = 0.68 + i * 0.66
      edge(x, y, -0.73, x, y, 0.73, 0.062)
    }
    yield
    // Faceted skins on the outriggers, paint seams and strip lights.
    panel(
      [
        [9.49, 0.75],
        [9.7, 2.07],
        [12.56, 5.93],
        [13.1, 6.96],
        [10.18, 6.7]
      ],
      0.87,
      1.74,
      carbon,
      steel
    )
    panel(
      [
        [9.81, 0.8],
        [10.7, 1.14],
        [12.85, 6.22],
        [10.65, 5.62]
      ],
      1.03,
      2.06,
      red,
      graphite
    )
    panel(
      [
        [9.41, 0.31],
        [10.56, 0.31],
        [11.72, 4.55],
        [10.18, 3.74]
      ],
      1.22,
      2.44,
      graphite,
      steel
    )
    panel(
      [
        [9.42, 0.6],
        [9.94, 0.6],
        [10.62, 3.4],
        [10.21, 3.81]
      ],
      1.26,
      0.08,
      red
    )
    line(
      [
        [9.59, 0.87],
        [9.73, 0.87],
        [10.28, 3.29],
        [10.11, 3.05]
      ],
      1.27,
      0xffede2
    )
    for (let i = 0; i < 5; i++) {
      const x = 10.45 + i * 0.19,
        y = 1.42 + i * 0.52
      line(
        [
          [x, y],
          [x + 0.42, y + 0.12],
          [x + 0.57, y + 0.49],
          [x + 0.14, y + 0.37]
        ],
        1.235,
        i === 4 ? cool : 0xffefe0
      )
    }
    panel(
      [
        [7.7, 5.31],
        [12.42, 4.43],
        [13.06, 6.46],
        [9.77, 6.83]
      ],
      1.05,
      2.1,
      graphite,
      steel
    )
    line(
      [
        [7.89, 5.37],
        [12.3, 4.56],
        [12.36, 4.77],
        [7.96, 5.56]
      ],
      1.08,
      cool
    )
    panel(
      [
        [7.45, 5.76],
        [13.04, 5.67],
        [14.57, 7.94],
        [8.23, 6.86]
      ],
      1.23,
      2.46,
      red
    )
    panel(
      [
        [7.4, 5.97],
        [12.72, 5.89],
        [13.35, 6.88],
        [8.61, 6.57]
      ],
      1.32,
      2.64,
      carbon
    )
    for (let i = 0; i < 8; i++) {
      const x = 8.24 + 0.53 * i,
        y = 6.07
      line(
        [
          [x, y],
          [x + 0.28, y],
          [x + 0.49, 6.42 + 0.044 * i],
          [x + 0.21, 6.42 + 0.044 * i]
        ],
        1.33,
        i < 2 ? cool : 0xf9fdff
      )
    }
    line(
      [
        [9.83, 6.92],
        [14.41, 7.79],
        [14.55, 8],
        [9.9, 7.08]
      ],
      1.29,
      red
    )
    yield
  }
  // Laminated centre panel is angled at each end. 3D cut letters keep
  // their own edges in reflections and cast shadows over the substrate.
  frame.panel(
    [
      [-9.87, 7.49],
      [-5.48, 7.41],
      [5.48, 7.41],
      [9.87, 7.49],
      [7.56, 5.57],
      [-7.56, 5.57]
    ],
    1.05,
    2.08,
    graphite,
    steel
  )
  frame.panel(
    [
      [-7.69, 5.66],
      [7.69, 5.66],
      [9.62, 7.41],
      [-9.62, 7.41]
    ],
    1.1,
    0.18,
    carbon
  )
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = 5.12 + i * 0.69
      const shape = move(
        [
          [x, 5.85],
          [x + 0.53, 5.85],
          [x + 1.36, 7.22],
          [x + 0.84, 7.22]
        ],
        side
      )
      frame.panel(shape, 1.16, 0.1, i % 2 ? red : graphite)
      if (i % 2) lights.panel(shape, 1.17, 0, hdr(red, 1.14))
    }
    lights.panel(
      move(
        [
          [4.9, 5.58],
          [7.71, 5.58],
          [7.95, 5.78],
          [4.74, 5.78]
        ],
        side
      ),
      1.16,
      0,
      hdr(cool, 2.8)
    )
  }
  yield
  const clock = timingBoard(root, fabrication(), letters, cool, laps)
  yield
  frame.panel(
    [
      [-3.58, 5.63],
      [3.58, 5.63],
      [3.13, 4.72],
      [-3.13, 4.72]
    ],
    0.98,
    1.84,
    graphite
  )
  const lens = texture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(64, 55, 9, 64, 64, 65)
    g.addColorStop(0, '#dadce4')
    g.addColorStop(0.7, '#9e9da1')
    g.addColorStop(1, '#706c6e')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#fff'
    for (let i = 0; i < 14; i++)
      for (let j = 0; j < 14; j++) {
        ctx.beginPath()
        ctx.arc(i * 10 + (j % 2) * 5, j * 10, 3.32, 0, 2 * Math.PI)
        ctx.fill()
      }
    ctx.fillStyle = '#ffffff59'
    ctx.beginPath()
    ctx.ellipse(49, 32, 36, 12, -0.31, 0, 2 * Math.PI)
    ctx.fill()
  })
  const lamps = new T.InstancedMesh(
    new T.CircleGeometry(0.295, 32),
    new T.MeshBasicMaterial({ map: lens }),
    6
  )
  const matrix = new T.Matrix4()
  for (const [i, x] of [-2.54, -1.55, -0.56, 0.56, 1.55, 2.54].entries()) {
    frame.panel(disc(x, 5.17, 0.423), 1.14, 0.19, steel)
    frame.panel(disc(x, 5.17, 0.367), 1.18, 0.06, carbon)
    lamps.setMatrixAt(i, matrix.makeTranslation(x, 5.17, 1.19))
  }
  lamps.name = 'Start lights'
  root.add(lamps)
  const permanent = [frame.count, lights.count]
  yield
  for (const [i, letter] of outlines.entries()) {
    const shape = letter.map(ring => ring.map(v => new T.Vector2(v.x * 0.01725, 6.5 + v.y * 0.01725)))
    frame.plate(shape, 1.3, 0.19, aluminium, steel)
    lights.plate(shape, 1.31, 0, hdr(i < 5 ? 0xfaffff : red, i < 5 ? 1.55 : 2.55))
  }
  yield
  const bridge = [frame.assemble(root, 'Timing bridge', false), lights.assemble(root, 'Marquee', true)]
  return { bridge, permanent, clock, lamps }
}

// Both the electric gantries and the ceremonial gates follow the same
// local driver, including a seek during a replay or a single-lap race.
function signals(root, track, laps, { bridge, permanent, clock, lamps, cloth }, cool) {
  const off = hdr(cloth ? 0x704633 : 0x211e2a, 1),
    on = hdr(0xff230b, cloth ? 1.85 : 4),
    go = hdr(0x28ff99, cloth ? 1.5 : 3.5),
    white = hdr(cloth ? 0xffdfaa : 0xffffeb, cloth ? 0.95 : 2.2),
    amber = hdr(0xffb10c, cloth ? 1.35 : 3.2),
    stripe = hdr(cloth ? 0x802414 : cool, cloth ? 1 : 2.1)
  // The hardware renderer can compile the gate before the first tick.
  for (let i = 0; i < lamps.count; i++) lamps.setColorAt(i, off)
  let shown, lastCrossing
  return (ticks, cam, car) => {
    root.visible = cam.position.distanceToSquared(root.position) < 330 * 330
    const state =
      ticks == null ? -1 : ticks >= 240 ? 4 : ticks >= 0 ? 3 : Math.max(0, 3 - Math.ceil(-ticks / 60))
    const crossing = crossingNumber(ticks, car, track.length, laps)
    if (shown === state && lastCrossing === crossing) return
    shown = state
    lastCrossing = crossing
    clock(crossing)
    bridge.forEach((mesh, i) => mesh.geometry.setDrawRange(0, crossing ? permanent[i] : Infinity))
    for (let i = 0; i < 6; i++) {
      let tint = Math.min(i, 5 - i) <= state ? on : off
      if (state === 3) tint = go
      if (state === 4) {
        tint = white
        if (crossing === laps - 1) tint = amber
        if (crossing === laps && i % 2) tint = stripe
      }
      lamps.setColorAt(i, tint)
    }
    lamps.instanceColor.needsUpdate = true
  }
}

function sailPrint(track) {
  const { red, cool } = raceColours(track.id)
  const palette = [red, 0x0d1529, cool, 0xeeeae3]
  const css = value => '#' + value.toString(16).padStart(6, '0')
  const map = texture(1024, 1024, (c, w, h) => {
    for (let i = 0; i < 4; i++) {
      const ink = i > 1 ? '#111d2e' : '#fff9f1'
      c.save()
      c.translate(i * 256, 0)
      c.beginPath()
      c.rect(0, 0, 256, h)
      c.clip()
      c.fillStyle = css(palette[i])
      c.fillRect(0, 0, 256, h)
      // Printed corner flashes and herringbone hems. Leave bleed between
      // panels so filtering can't pick up a bright line on a dark flag.
      c.save()
      c.transform(1, -0.53, 0, 1, 0, 0)
      c.fillStyle = i === 0 || i === 2 ? '#162035' : css(red)
      c.fillRect(0, 0, 256, 207)
      c.fillRect(0, 1028, 256, 160)
      c.fillStyle = ink
      for (const y of [233, 258, 967, 994]) c.fillRect(0, y, 256, 13)
      c.restore()
      c.save()
      c.fillStyle = ink
      c.translate(128, 540)
      c.rotate(-Math.PI / 2)
      if (i === 2 || i === 3) {
        // Large race monogram on every third sail.
        c.scale(3.12, -1.87)
        c.translate(235, 0)
      } else c.scale(1.215, -1.44)
      for (const letter of i === 2 || i === 3 ? outlines.slice(0, 1) : outlines) {
        c.beginPath()
        for (const ring of letter) {
          ring.forEach(({ x, y }, i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)))
          c.closePath()
        }
        c.fill('evenodd')
      }
      c.restore()
      const fold = c.createLinearGradient(0, 0, 256, 0)
      for (const [k, v] of [
        [0, '#020912ab'],
        [0.122, '#03102418'],
        [0.32, '#ffeadc1a'],
        [0.68, '#0313261a'],
        [0.91, '#ffecd311'],
        [1, '#01122170']
      ])
        fold.addColorStop(k, v)
      c.fillStyle = fold
      c.fillRect(0, 0, 256, h)
      c.strokeStyle = '#11192891'
      c.setLineDash([7, 4])
      c.lineWidth = 1.8
      c.strokeRect(14, 8, 228, h - 16)
      c.restore()
    }
  })
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  return map
}

// Urban feather flags hang from a flexible stay. Older standards hang
// from a wooden crosspiece with a fixed upper hem. Both use one stream.
export function sails(scene, track) {
  return finishBuild(sailSteps(scene, track))
}

export function* sailSteps(scene, track) {
  const hardware = fabrication()
  const poles = [],
    cloth = []
  const pos = [],
    uv = [],
    indices = [],
    rows = []
  const width = 6,
    height = 16
  const boards = brakingZones(track)
  const banner = roadSetting(track, 0)
  const deck = [-24, -13, 10, 21, 32, ...track.ramps.flatMap(({ s }) => [s - 17, s - 6, s + 5])]
  for (const [i, s] of deck.entries())
    for (const side of [-1, 1]) {
      if (track.branch(s)?.side === side) continue
      const warning = i >= 5 && (i - 5) % 3 === 1
      const local = roadSetting(track, s)
      // Keep open coastlines and trails free of the tall advertising sails.
      // Quiet sections still get a low pair of painted launch arrows.
      if (!warning && i >= 5 && (local === 'beach' || local === 'wild' || local === 'volcanic')) continue
      if (!warning && track.id === 'lido' && (roadSetting(track, s - 24) || roadSetting(track, s + 24))) continue
      if (banner && !warning && (i === 0 || i === 4 || (i >= 5 && (i - 5) % 3 === 2))) continue
      // Leave the brake boards visible on approach. The shorter jump
      // chevron remains, including beside the statue on the aqueduct.
      if (i >= 5 && !warning) {
        if (track.id === 'delta' && side === 1 && s > 1700 && s < 1710) continue
        if (boards.some(z => z.side === -side && [30, 60].some(d => Math.abs(track.gap(z.s - d - s)) < 5)))
          continue
      }
      const p = track.sample(s, 9.6 * side)
      const az = p.heading + side * 0.63
      const x = Math.cos(az) * side,
        z = Math.sin(az) * side
      const widthScale = (banner ? 1.28 : 1.04) + (i % 3) * 0.065
      const bottom = (i % 3) * 0.13 + (banner ? 2.24 : 1.54)
      const tall = banner === 'roman' ? 2.1 : banner ? 2.79 : 4.48
      const peak = (offset, y) => [p.x + x * offset, p.y + y, p.z + z * offset]
      const pole = t => peak(banner ? 0 : t * 0.31 + 0.68 * Math.pow(t, 9), bottom + tall * t)
      const foot = peak(0, -0.32)
      // Stacked upward chevrons stay above a pack on the ramp approach.
      if (warning) {
        const post = local ? dyes[local].wood : graphite
        hardware.rod(foot, peak(0, 3.6), local ? 0.094 : 0.066, post)
        for (const y of [2.3, 3.05]) {
          for (const dx of [-0.54, 0.54]) {
            if (local) hardware.rod(peak(dx, y), peak(0, y + 0.49), 0.156, dyes[local].edge, 5)
            const front = (dx, h) => {
              const q = peak(dx, h)
              if (local) {
                q[0] -= Math.sin(p.heading) * 0.088
                q[2] += Math.cos(p.heading) * 0.088
              }
              return q
            }
            hardware.rod(front(dx, y), front(0, y + 0.49), 0.124, local ? 0xffc052 : 0xffb500, 5)
          }
        }
        poles.push(hardware.count)
        continue
      }
      if (banner) {
        const { wood, edge, trim } = dyes[banner]
        const top = bottom + tall
        hardware.rod(foot, peak(0, top + 0.25), 0.094, wood)
        hardware.rod(peak(-0.17, top), peak(widthScale + 0.13, top), 0.062, edge)
        hardware.rod(peak(0, top - 0.09), peak(0, top + 0.09), 0.125, trim)
        for (const u of [0.08, 0.88]) {
          const offset = u * widthScale
          hardware.rod(peak(offset, top - 0.04), peak(offset + 0.086, top - 0.04), 0.082, trim)
        }
      } else {
        hardware.rod(foot, pole(0), 0.066, graphite)
        hardware.rod(pole(0), pole(0.75), 0.043, steel)
        let tip = pole(0.75)
        for (let k = 1; k <= 4; k++) {
          const next = pole(0.75 + k / 16)
          hardware.rod(tip, next, 0.035, graphite)
          tip = next
        }
      }
      poles.push(hardware.count)
      const tile = [0, 1, 3, 1, 2, 0][(i + (side < 0 ? 0 : 1)) % 6]
      for (let j = 0; j <= height; j++) {
        const v = j / height
        const [a, b, d] = pole(v)
        const span = banner ? widthScale : widthScale * (1 - 0.8 * Math.pow(v, 8))
        const base = pos.length / 3
        // Keep the fastened upper hem still and end uploads before it.
        if (!banner || j < height)
          rows.push({
            base, x, z, lastTime: null,
            phase: s * 0.7 + v * 5.9,
            wind: side * (banner ? 0.157 * (1 - v) : 0.072 + 0.075 * (1 - v))
          })
        for (let k = 0; k <= width; k++) {
          const u = k / width
          const scallop = banner === 'medieval' ? (0.5 - Math.abs(u - 0.5)) * 1.07 : 0
          const hem = banner ? (1 - v) ** 4 * scallop - 0.061 * u * (1 - v) : -(1 - v) * u * 0.29 - v * u * 0.052
          const tuck = banner ? 0.052 * Math.sin(u * 15 + v * 1.4) * (1 - v) : 0
          pos.push(a + x * span * u - z * tuck, b + hem, d + z * span * u + x * tuck)
          uv.push((tile + 0.025 + 0.95 * (side === 1 ? u : 1 - u)) * 0.25, v)
          if (k < width && j < height) {
            const l = base + k,
              h = l + width + 1
            indices.push(l, l + 1, h, h, l + 1, h + 1)
          }
        }
      }
      cloth.push(indices.length)
      if (side > 0) yield
    }
  const supports = hardware.assemble(scene, 'Flagpoles', false)
  if (banner) {
    supports.material.roughness = 0.93
    supports.material.metalness = 0
  }
  scene.userData.registerRoad?.(supports, poles)
  yield
  const geometry = new T.BufferGeometry()
  const xyz = new T.Float32BufferAttribute(pos, 3)
  xyz.setUsage(T.StreamDrawUsage)
  geometry.setAttribute('position', xyz)
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  yield
  const map = banner ? bannerPrint(banner) : sailPrint(track)
  const material = new T.MeshLambertMaterial({
    map,
    emissiveMap: banner ? null : map,
    emissive: banner ? 0 : 0xaaaaaa,
    emissiveIntensity: track.id === 'nami' ? 1.23 : 0.58,
    side: T.DoubleSide
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'Course flags'
  // The furthest leech moves at most 0.147 × 1.32 metres in wind.
  scene.userData.registerRoad?.(mesh, cloth, 0.25)
  mesh.castShadow = true
  scene.add(mesh)
  return (time, cam) => {
    if (!mesh.visible) return
    let start = 0, end = 0
    for (const row of rows) {
      // A paused race can still move its camera. Update newly reached
      // sails without resubmitting fabric already at this wind phase.
      if (row.lastTime === time) continue
      const { base, x, z, phase, wind } = row
      const dx = pos[base * 3] - cam.position.x,
        dz = pos[base * 3 + 2] - cam.position.z
      if (dx * dx + dz * dz > 125 * 125) continue
      row.lastTime = time
      // At the lap seam the animated poles can occupy both ends of
      // the buffer. Keep separate runs across long gaps of still fabric.
      // Bridge a single anchored hem between two moving flags. Avoid
      // an extra graphics-driver call to save just seven vertices.
      if (!end || base * 3 - end > (width + 1) * 3) {
        if (end) queueRange(xyz, start, end)
        start = base * 3
      }
      end = (base + width + 1) * 3
      const t = phase - time * 5.6
      for (let k = 1; k <= width; k++) {
        const u = k / width,
          i = (base + k) * 3
        const a = wind * u * (Math.sin(t + u * 4.6) + 0.32 * Math.sin(t * 2.4 + u * 12))
        xyz.setXYZ(base + k, pos[i] - a * z, pos[i + 1] + 0.26 * a, pos[i + 2] + a * x)
      }
    }
    if (end) {
      queueRange(xyz, start, end)
      xyz.needsUpdate = true
    }
  }
}

// A tight bend gets a stronger rhythm than a sweeper. The outside bank is
// evaluated several car lengths ahead so the first board is visible on entry.
export function chevrons(scene, track, mark) {
  return finishBuild(chevronSteps(scene, track, mark))
}

function highwayCabinet() {
  const frame = fabrication()
  const plate = (x, y) => [
    [-x + 0.17, -y],
    [-x, -y + 0.17],
    [-x, y - 0.17],
    [-x + 0.17, y],
    [x - 0.17, y],
    [x, y - 0.17],
    [x, -y + 0.17],
    [x - 0.17, -y]
  ]
  frame.panel(plate(1.24, 0.658), 0, 0.176, steel, graphite)
  frame.panel(plate(1.207, 0.625), 0.028, 0.031, 0x21272c, carbon)
  frame.panel(plate(1.135, 0.57), 0.064, 0.045, carbon, steel)
  // The cabinet sits beyond the road slab. Tie both feet to the rail
  // using a flanged crossbar and a cantilever. Local +Z points inboard
  // for either turn, reaching the 9.26 m line behind the rail face.
  frame.panel(rectangle(0, -1.636, 1.66, 0.115), -0.02, 0.271, steel, graphite)
  frame.panel(rectangle(0, -1.622, 0.186, 0.177), 1.39, 1.53, graphite, steel)
  frame.panel(rectangle(0, -1.628, 0.224, 0.64), 1.5, 0.26, steel, graphite)
  for (const x of [-0.73, 0.73]) {
    frame.panel(rectangle(x, -0.96, 0.135, 1.45), -0.09, 0.13, graphite, steel)
    frame.rod([x, -1.077, -0.16], [0, -1.61, 1.12], 0.061, graphite, 4)
    frame.panel(rectangle(x, -0.77, 0.24, 0.18), 0.01, 0.21, steel)
    for (const y of [-0.595, 0.595]) frame.panel(disc(x, y, 0.023, 6), 0.065, 0.04, aluminium)
  }
  return frame
}

// Boards every 7–10 m hide people behind the rail. Open the view through
// the markets and past the cable car, retaining the closer pairs at
// Bellfort's first apex and the turn back past the quayside stalls.
const openBends = {
  nami: [[1020, 1225]],
  lido: [[615, 740], [845, 945], [1170, 1200], [1250, 1300], [2240, 2360]],
  vale: [[235, 265], [340, 650], [3190, 3295], [3420, 3470], [3480, 3535], [3690, 3740]]
}

// On a long outside bank, leave views between the wooden tablets.
// Keep both ends of each run and every local peak in curvature. Never
// skip two in a row, even on a long downhill sweep into a blind bend.
function* spacedTurns(track, side, boards) {
  for (let first = 0; first < boards.length; ) {
    const { setting } = boards[first]
    let last = first
    while (
      setting &&
      boards[last + 1]?.setting === setting &&
      boards[last + 1].station - boards[last].station < 10
    ) last++
    let kept = first
    for (let i = first; i <= last; i++) {
      const { station } = boards[i]
      if (last - first >= 4 && i < last && i === kept + 1) {
        const k = side * track.bend(station)
        const apex =
          k > side * track.bend(boards[i - 1].station) && k >= side * track.bend(boards[i + 1].station)
        // One cue ahead of the discharge and two in the steam beyond it.
        const steam = track.id === 'caldera' && station > 2048 && station < 2070
        if (!apex && !steam) continue
      }
      kept = i
      yield boards[i]
    }
    first = last + 1
  }
}

export function* chevronSteps(scene, track, mark) {
  const { arrow } = raceColours(track.id)
  const zones = brakingZones(track)
  const bends = openBends[track.id]
  const mounts = [],
    cull = []
  for (const side of [-1, 1]) {
    const positions = []
    const carved = new Map()
    const boards = []
    let previous = -Infinity
    let samples = 0
    for (let s = 19; s < track.length - 36; s += 1.5) {
      if (++samples % 192 === 0) yield
      const turn =
        (track.sample(s - 5).curvature + track.sample(s + 4).curvature + track.sample(s + 12).curvature) *
        side
      if (
        turn < 0.0315 ||
        track.branch(s)?.side === -side ||
        track.cuts.some(c => c.side === -side && s > c.start - 6 && s < c.end + 5)
      )
        continue
      if (track.ramps.some(r => [17, 6, -5].some(offset => Math.abs(s - r.s + offset) < 2))) continue
      let station = s
      s += turn > 0.052 ? 5.7 : 8.2
      // Skip slots after advancing the survey so the rest of the lap
      // keeps exactly the same stations. Keep the first stalls in view.
      if (track.id === 'lido' && station > 615 && station < 625) continue
      if (track.id === 'vale' && ((station > 230 && station < 240) || (station > 276 && station < 290))) continue
      // Place this cabinet between the terrace and the last food stall.
      if (track.id === 'nami' && station > 1188 && station < 1193) station -= 3
      if (station - previous < 14 && bends?.some(([a, b]) => station >= a && station <= b)) continue
      // Tighten the Bellfort bend's three markers to 7.7 m and leave
      // the fourth gap open. At the left rail even the far knight must
      // stay in view. Preserve the spacing beyond the tournament.
      if (track.id === 'vale' && side === 1 && station > 2931 && station < 2961) {
        if (station > 2951) continue
        station -= station > 2941 ? 4 : 2
      }
      // Reserve a cabinet slot without shifting the spacing downstream.
      if (
        zones.some(z => {
          const d = z.s - station
          if (z.side !== side) return false
          // At the marina, leave the approach to the 60 m board clear
          // and keep the arrow just beyond it.
          if (track.id === 'lido' && d > 60 && d < 71) return true
          return Math.abs(d - 60) < 4.8 || Math.abs(d - 30) < 5.4
        })
      )
        continue
      previous = station
      boards.push({ station, setting: roadSetting(track, station) })
    }
    for (const { station, setting } of spacedTurns(track, side, boards)) {
      // Keep the Bella Riva apex and exit, opening the view between them.
      if (track.id === 'lido' && station > 2420 && station < 2430) continue
      const p = track.sample(station, -side * 10.31)
      const m = new T.Matrix4().makeRotationY(-p.heading + side * 0.87)
      m.setPosition(p.x, p.y + 1.64, p.z)
      if (setting) {
        if (!carved.has(setting)) carved.set(setting, [])
        carved.get(setting).push(m)
      } else {
        positions.push(m)
        mounts.push(m)
      }
      mark?.(m, 2.48, 1.32, 0, 0.08)
    }
    for (const [setting, placements] of carved) {
      const sign = fabrication()
      turnTablet(sign, setting, side)
      cull.push(waymarks(sign, scene, 'Turn tablets', placements, setting))
    }
    if (!positions.length) continue
    const blade = (x, w, y, h, d) =>
      move(
        [
          [x, y + h],
          [x + w, y + h],
          [x + w + d, y],
          [x + w, y - h],
          [x, y - h],
          [x + d, y]
        ],
        side
      )
    const light = fabrication()
    for (const [i, x] of [-0.924, 0.083].entries()) {
      light.panel(blade(x, 0.412, 0, 0.479, 0.474), 0.078, 0, hdr(arrow, i === 0 ? 1.12 : 2.24))
      light.panel(blade(x + 0.3, 0.076, 0, 0.46, 0.459), 0.088, 0, hdr(arrow, 3.4))
    }
    cull.push(nearbyInstances(light.assemble(scene, 'LED directions', true, positions), positions))
  }
  if (mounts.length)
    cull.push(nearbyInstances(highwayCabinet().assemble(scene, 'Chevron cabinets', false, mounts), mounts))
  return (camera, frustum, sunMap) => {
    for (const update of cull) update(camera, frustum, sunMap)
  }
}
