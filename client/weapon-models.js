import * as T from 'three'
import { ITEMS } from '../shared/items.js'
import { CASE, WEAVE, LENS, VENT, detailMap } from './weapon-finish.js'

const { cos, sin, PI } = Math
const TAU = 2 * PI
const carbon = 0x1c2130,
  gasket = 0x0a101d,
  nickel = 0x97aec3,
  pearl = 0xeaf0f3

// Build two indexed surfaces per design. The spindle points along local -Z.
// Flat traps tip the same spindle onto the vertical axis before instancing.
function surface(disc, leds = false) {
  const p = [],
    n = [],
    c = [],
    uv = [],
    index = []
  const color = new T.Color()
  function vertex(x, y, z, nx, ny, nz, shade = 1) {
    if (disc) {
      p.push(x, z, -y)
      n.push(nx, nz, -ny)
    } else {
      p.push(x, y, z)
      n.push(nx, ny, nz)
    }
    c.push(color.r * shade, color.g * shade, color.b * shade)
  }
  function tex(tile, x, y) {
    uv.push((tile % 2) * 0.5 + 0.016 + 0.468 * x, (tile >> 1) * 0.5 + 0.016 + 0.468 * y)
  }
  function turn(paint, rows, sides = 28, tile = leds ? LENS : CASE) {
    color.set(paint)
    const first = p.length / 3
    for (let j = 0; j < rows.length; j++) {
      const [z, r, ao] = rows[j]
      const a = rows[Math.max(0, j - 1)],
        b = rows[Math.min(j + 1, rows.length - 1)]
      const dz = b[0] - a[0],
        dr = b[1] - a[1]
      const length = Math.hypot(dr, dz) || 1
      for (let i = 0; i <= sides; i++) {
        const theta = (TAU * i) / sides,
          u = cos(theta),
          v = sin(theta)
        vertex(r * u, r * v, z, (u * dz) / length, (v * dz) / length, -dr / length, ao)
        tex(tile, i / sides, j / (rows.length - 1))
        if (i === sides || j === rows.length - 1) continue
        const k = first + j * (sides + 1) + i
        index.push(k, k + 1, k + sides + 1, k + 1, k + sides + 2, k + sides + 1)
      }
    }
  }

  // Repeat a bevelled fin around the central axis. Its outline can be cut
  // along the shaft (fins) or across it (lugs, turbine blades and claws).
  function fins(paint, outline, thickness, count, angle = 0, plane = null, tile = leds ? LENS : WEAVE) {
    color.set(paint)
    const points = outline.map(([x, y]) => new T.Vector2(x, y))
    if (T.ShapeUtils.isClockWise(points)) points.reverse()
    const triangles = T.ShapeUtils.triangulateShape(points, [])
    const bevel = Math.min(thickness * 0.23, 0.02)
    const edges = points.map((q, j) => {
      const p = points[(j + 1) % points.length]
      return new T.Vector2(p.y - q.y, q.x - p.x).normalize()
    })
    const size = new T.Box2().setFromPoints(points)
    const width = size.max.x - size.min.x,
      height = size.max.y - size.min.y
    const offset = edges.map((q, j) => {
      const p = edges[(j + edges.length - 1) % edges.length]
      return q
        .clone()
        .add(p)
        .multiplyScalar(bevel / Math.max(0.25, 1 + p.dot(q)))
    })
    const half = 0.5 * thickness
    const heights = [-half, -half + bevel, half - bevel, half]
    for (let i = 0; i < count; i++) {
      const theta = angle + (i * TAU) / count,
        s = sin(theta),
        t = cos(theta)
      function emit(j, row, nx, ny, nz, u) {
        const q = points[j],
          rim = row === 1 || row === 2
        const x = q.x + (rim ? offset[j].x : 0)
        let y = q.y + (rim ? offset[j].y : 0),
          z = heights[row] + (plane ?? 0)
        if (plane === null) {
          const v = y,
            b = ny
          y = -z
          z = v
          ny = -nz
          nz = b
        }
        if (u === undefined) tex(tile, (q.x - size.min.x) / width, (q.y - size.min.y) / height)
        else tex(tile === LENS ? LENS : WEAVE, u, (heights[row] + half) / thickness)
        vertex(t * x - s * y, t * y + s * x, z, t * nx - s * ny, t * ny + s * nx, nz)
      }
      for (const row of [0, 3]) {
        const base = p.length / 3
        for (let j = 0; j < points.length; j++) emit(j, row, 0, 0, row ? 1 : -1)
        for (const [a, b, c] of triangles) {
          index.push(base + a, base + (row ? b : c), base + (row ? c : b))
        }
      }
      for (let j = 0; j < points.length; j++) {
        const next = (j + 1) % points.length
        for (let r = 0; r < 3; r++) {
          const base = p.length / 3
          const f = r === 1 ? 1 : Math.SQRT1_2
          const nx = edges[j].x * f,
            ny = edges[j].y * f,
            nz = (r - 1) * f
          emit(j, r, nx, ny, nz, 0)
          emit(next, r, nx, ny, nz, 1)
          emit(next, r + 1, nx, ny, nz, 1)
          emit(j, r + 1, nx, ny, nz, 0)
          index.push(base, base + 1, base + 2, base, base + 2, base + 3)
        }
      }
    }
  }
  function geometry() {
    const g = new T.BufferGeometry()
    g.setIndex(index)
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(n, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    return g
  }
  return { turn, fins, geometry }
}

function motor(body, light, paint, z, r) {
  body.turn(
    nickel,
    [
      [z - 0.18, r * 0.88, 0.45],
      [z - 0.08, r],
      [z, r],
      [z + 0.015, r * 0.89],
      [z - 0.07, r * 0.71, 0.2]
    ],
    28,
    VENT
  )
  light.turn(paint, [
    [z - 0.015, r * 0.86],
    [z + 0.01, r * 0.8],
    [z + 0.012, r * 0.59],
    [z - 0.03, r * 0.47]
  ])
  light.turn(
    0xfff9ed,
    [
      [z - 0.025, r * 0.59],
      [z + 0.02, r * 0.46],
      [z + 0.03, 0]
    ],
    18
  )
}

function bolt(body, light, red) {
  // Chisel fins, inlaid leading edges, annular intake behind the nose.
  body.turn(carbon, [
    [-1.16, 0],
    [-1.07, 0.14],
    [-0.74, 0.31],
    [-0.47, 0.33],
    [-0.43, 0.315, 0.38],
    [0.64, 0.315],
    [0.78, 0.24]
  ])
  body.turn(red, [
    [-1.09, 0.118],
    [-0.85, 0.268],
    [-0.66, 0.337],
    [-0.56, 0.344],
    [-0.54, 0.31]
  ])
  light.turn(red, [
    [-0.5, 0.33],
    [-0.45, 0.34],
    [-0.39, 0.33]
  ])
  body.turn(pearl, [
    [-0.36, 0.314],
    [-0.32, 0.334],
    [-0.2, 0.334],
    [-0.18, 0.315]
  ])
  body.turn(red, [
    [-0.16, 0.32],
    [-0.1, 0.337],
    [0.38, 0.337],
    [0.44, 0.328],
    [0.49, 0.31]
  ])
  body.fins(
    carbon,
    [
      [0.28, -0.12],
      [0.8, 0.62],
      [0.84, 0.86],
      [0.33, 0.67]
    ],
    0.119,
    4,
    PI / 4
  )
  body.fins(
    red,
    [
      [0.304, -0.148],
      [0.82, 0.59],
      [0.835, 0.71],
      [0.321, 0.174]
    ],
    0.126,
    4,
    PI / 4
  )
  light.fins(
    red,
    [
      [0.42, 0.685],
      [0.845, 0.867],
      [0.83, 0.93],
      [0.43, 0.766]
    ],
    0.074,
    4,
    PI / 4
  )
  body.turn(
    nickel,
    [
      [0.44, 0.326],
      [0.48, 0.35],
      [0.57, 0.35],
      [0.59, 0.32]
    ],
    28,
    VENT
  )
  light.turn(red, [
    [0.59, 0.314],
    [0.63, 0.312],
    [0.68, 0.307]
  ])
  motor(body, light, red, 0.89, 0.338)
}

function volley(body, light, orange) {
  // Three banked ambers read as a wing rather than three full rockets.
  body.turn(
    carbon,
    [
      [-0.78, 0],
      [-0.52, 0.155],
      [-0.36, 0.187],
      [0.39, 0.192],
      [0.51, 0.14]
    ],
    20
  )
  body.turn(
    orange,
    [
      [-0.73, 0.048],
      [-0.49, 0.177],
      [-0.31, 0.201],
      [0.12, 0.205],
      [0.19, 0.18]
    ],
    20
  )
  body.turn(
    pearl,
    [
      [0.16, 0.192],
      [0.17, 0.211],
      [0.25, 0.211],
      [0.265, 0.19]
    ],
    20
  )
  body.fins(
    orange,
    [
      [0.11, -0.46],
      [0.67, 0.49],
      [0.65, 0.63],
      [0.155, 0.38]
    ],
    0.104,
    2
  )
  body.fins(
    carbon,
    [
      [0.16, 0.268],
      [0.64, 0.57],
      [0.66, 0.68],
      [0.18, 0.46]
    ],
    0.124,
    2
  )
  light.fins(
    orange,
    [
      [0.2, 0.464],
      [0.66, 0.687],
      [0.65, 0.75],
      [0.235, 0.54]
    ],
    0.063,
    2
  )
  body.fins(
    carbon,
    [
      [0.12, 0.07],
      [0.33, 0.4],
      [0.31, 0.55],
      [0.15, 0.46]
    ],
    0.08,
    2,
    PI / 2
  )
  // Keep all three noses and leading edges visible against the port.
  light.turn(
    0xffc358,
    [
      [-0.574, 0.149],
      [-0.536, 0.167],
      [-0.448, 0.192],
      [-0.43, 0.18]
    ],
    20
  )
  light.fins(
    0xff9d31,
    [
      [0.132, -0.433],
      [0.684, 0.478],
      [0.65, 0.54],
      [0.146, -0.267]
    ],
    0.119,
    2
  )
  light.fins(
    0xffd27c,
    [
      [0.178, -0.262],
      [0.487, 0.246],
      [0.48, 0.326],
      [0.17, -0.151]
    ],
    0.14,
    2
  )
  motor(body, light, orange, 0.56, 0.2)
}

function siphon(body, light, mint) {
  // Three hooked prongs cage the exposed energy core.
  body.turn(
    nickel,
    [
      [-1.33, 0],
      [-0.75, 0.097],
      [-0.48, 0.112],
      [0.48, 0.123]
    ],
    18
  )
  light.turn(
    mint,
    [
      [-0.88, 0.086],
      [-0.56, 0.204],
      [0.33, 0.183],
      [0.52, 0.12]
    ],
    22
  )
  body.turn(
    carbon,
    [
      [0.26, 0.174],
      [0.42, 0.322],
      [0.57, 0.322],
      [0.68, 0.189]
    ],
    28,
    VENT
  )
  body.fins(
    nickel,
    [
      [0.115, 0.585],
      [0.39, 0.72],
      [0.58, -0.51],
      [0.51, -0.78],
      [0.434, -0.092],
      [0.25, 0.319]
    ],
    0.12,
    3
  )
  body.fins(
    0x126957,
    [
      [0.125, 0.528],
      [0.44, 0.698],
      [0.552, -0.26],
      [0.444, -0.095],
      [0.295, 0.397]
    ],
    0.157,
    3
  )
  light.fins(
    mint,
    [
      [0.31, 0.717],
      [0.453, 0.775],
      [0.57, -0.365],
      [0.477, 0.07]
    ],
    0.08,
    3
  )
  for (const z of [-0.44, -0.26]) {
    body.turn(carbon, [
      [z - 0.04, 0.369],
      [z - 0.04, 0.43],
      [z + 0.043, 0.43],
      [z + 0.044, 0.37],
      [z - 0.04, 0.369]
    ])
    light.turn(mint, [
      [z - 0.018, 0.437],
      [z + 0.018, 0.437]
    ])
  }
  motor(body, light, mint, 0.78, 0.208)
}

function mine(body, light, violet) {
  body.turn(
    carbon,
    [
      [0.024, 0.43, 0.42],
      [0.048, 0.71, 0.55],
      [0.11, 0.84],
      [0.26, 0.86],
      [0.34, 0.74],
      [0.36, 0.45, 0.32]
    ],
    36
  )
  body.turn(
    nickel,
    [
      [0.18, 0.854],
      [0.203, 0.869],
      [0.239, 0.869],
      [0.244, 0.857]
    ],
    36
  )
  body.turn(
    0x614198,
    [
      [0.33, 0.733],
      [0.39, 0.725],
      [0.54, 0.553],
      [0.57, 0.492],
      [0.58, 0.29]
    ],
    32
  )
  light.turn(
    violet,
    [
      [0.405, 0.728],
      [0.451, 0.689],
      [0.498, 0.638]
    ],
    32
  )
  body.fins(
    carbon,
    [
      [0.525, -0.161],
      [0.996, -0.187],
      [1.067, -0.09],
      [1.067, 0.09],
      [0.996, 0.187],
      [0.525, 0.161]
    ],
    0.29,
    8,
    0,
    0.194
  )
  light.fins(
    violet,
    [
      [0.674, -0.064],
      [0.92, -0.071],
      [1.029, 0],
      [0.92, 0.071],
      [0.674, 0.064],
      [0.806, 0]
    ],
    0.029,
    8,
    0,
    0.354
  )
  body.turn(
    nickel,
    [
      [0.514, 0.432],
      [0.56, 0.467],
      [0.67, 0.467],
      [0.702, 0.397],
      [0.689, 0.282]
    ],
    32,
    VENT
  )
  body.fins(
    nickel,
    [
      [0.856, -0.085],
      [0.97, -0.095],
      [0.996, 0],
      [0.97, 0.095],
      [0.856, 0.085]
    ],
    0.042,
    8,
    0,
    0.1
  )
  body.fins(
    nickel,
    [
      [0.919, -0.126],
      [1.025, -0.089],
      [1.025, 0.089],
      [0.919, 0.126]
    ],
    0.096,
    8,
    0,
    0.217,
    VENT
  )
  light.turn(violet, [
    [0.583, 0.469],
    [0.613, 0.472],
    [0.631, 0.468]
  ])
  body.turn(nickel, [
    [0.671, 0.372],
    [0.695, 0.39],
    [0.726, 0.311],
    [0.713, 0.239]
  ])
  light.turn(violet, [
    [0.71, 0.302],
    [0.81, 0.277],
    [0.895, 0.178],
    [0.928, 0]
  ])
  light.turn(0xffefff, [
    [0.874, 0.217],
    [0.91, 0.163],
    [0.939, 0]
  ])
}

function wave(body, light, pink) {
  // Low, wide turbine with a powered rim. The vanes are deliberately
  // asymmetric so the direction of spin remains visible in profile.
  body.turn(carbon, [
    [-0.24, 0],
    [-0.226, 0.41],
    [-0.123, 0.72],
    [0.108, 0.724],
    [0.161, 0.47],
    [0.251, 0]
  ])
  body.turn(
    nickel,
    [
      [-0.076, 1.364],
      [-0.105, 1.51],
      [-0.063, 1.595],
      [0.061, 1.595],
      [0.115, 1.525],
      [0.076, 1.364],
      [-0.076, 1.364]
    ],
    44
  )
  body.fins(
    0xac3549,
    [
      [0.43, -0.24],
      [0.971, -0.18],
      [1.587, 0.237],
      [1.457, 0.352],
      [0.606, 0.241]
    ],
    0.164,
    6,
    0,
    0,
    CASE
  )
  body.fins(
    carbon,
    [
      [1.263, -0.173],
      [1.521, -0.103],
      [1.994, 0.644],
      [1.528, 0.53],
      [1.247, 0.149]
    ],
    0.155,
    6,
    0,
    0.035
  )
  light.fins(
    pink,
    [
      [1.297, -0.16],
      [1.557, -0.095],
      [1.999, 0.635],
      [1.804, 0.35]
    ],
    0.078,
    6,
    0,
    0.12
  )
  body.fins(
    nickel,
    [
      [0.71, -0.097],
      [1.054, 0.017],
      [1.198, 0.16],
      [0.809, 0.11]
    ],
    0.036,
    6,
    0,
    0.095,
    VENT
  )
  body.turn(
    gasket,
    [
      [0.161, 0.471],
      [0.186, 0.464],
      [0.211, 0.383],
      [0.209, 0.298]
    ],
    36
  )
  light.turn(
    pink,
    [
      [-0.034, 1.607],
      [0.062, 1.607],
      [0.138, 1.513],
      [0.139, 1.476]
    ],
    48
  )
  light.turn(pink, [
    [0.121, 0.693],
    [0.153, 0.62],
    [0.168, 0.581]
  ])
  light.turn(0xfff3ea, [
    [0.203, 0.318],
    [0.254, 0.248],
    [0.308, 0]
  ])
}

const shapes = { bolt, volley, siphon, mine, wave }
// The road collectables show the same hardware at a larger presentation scale.
export function projectileGeometry(type) {
  const disc = type === 'mine' || type === 'wave'
  const body = surface(disc),
    light = surface(disc, true)
  shapes[type](body, light, ITEMS[type].color)
  return [body.geometry(), light.geometry()]
}

export function* weaponModelSteps(group) {
  const map = detailMap()
  const shell = new T.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.005,
    vertexColors: true,
    metalness: 0.5,
    roughness: 0.29
  })
  const leds = new T.MeshBasicMaterial({ map, vertexColors: true, toneMapped: false })
  const batches = {}
  const meshes = []
  for (const type of Object.keys(shapes)) {
    yield
    const pair = []
    const [body, light] = projectileGeometry(type)
    for (const layer of [body, light]) {
      const mesh = new T.InstancedMesh(layer, layer === body ? shell : leds, 48)
      mesh.name = ITEMS[type].name + (layer === body ? ' · shell' : ' · lights')
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.visible = mesh.frustumCulled = false
      mesh.count = 0
      group.add(mesh)
      pair.push(mesh)
      meshes.push(mesh)
    }
    batches[type] = pair
  }
  function push(type, matrix) {
    const pair = batches[type]
    if (!pair || pair[0].count >= pair[0].instanceMatrix.count) return
    for (const mesh of pair) mesh.setMatrixAt(mesh.count++, matrix)
  }
  function begin() {
    for (const mesh of meshes) mesh.count = 0
  }
  function end() {
    for (const mesh of meshes) {
      mesh.visible = mesh.count > 0
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true
    }
  }
  function dispose() {
    for (const mesh of meshes) {
      mesh.removeFromParent()
      mesh.geometry.dispose()
      mesh.dispose()
    }
    shell.dispose()
    map.dispose()
    leds.dispose()
  }
  return { push, begin, end, dispose }
}
