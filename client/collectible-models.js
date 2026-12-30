import * as T from 'three'
import { CASE, VENT, WEAVE, detailMap } from './weapon-finish.js'
import { projectileGeometry } from './weapon-models.js'
import { ITEMS } from '../shared/items.js'
import { kit, PI, cos, sin, TAU, DARK, STEEL, ICE, GOLD } from './collectible-kit.js'

const ID = [0, 0, 0],
  X = PI / 2
const scaled = (path, v) => path.map(([x, y]) => [x * v, y * v])
const at = (r, a, z) => [cos(a) * r, sin(a) * r, z]
const darken = (paint, n) => new T.Color(paint).multiplyScalar(n)
const round = (count, callback) => {
  for (let i = 0; i < count; i++) callback((i * TAU) / count, i)
}

// Shield with chamfered armour, three inset layers and a raised winged boss.
function shield({ body: b, light: l }, rotor, c) {
  const plate = [
    [0, 1],
    [0.4, 0.86],
    [0.9, 0.75],
    [0.86, 0.13],
    [0.74, -0.26],
    [0.48, -0.61],
    [0, -0.98],
    [-0.48, -0.61],
    [-0.74, -0.26],
    [-0.86, 0.13],
    [-0.9, 0.75],
    [-0.4, 0.86]
  ]
  b.plate(DARK, plate, -0.09, 0.24, 0.05)
  b.plate(STEEL, scaled(plate, 0.975), 0.045, 0.13, 0.05)
  l.plate(c, scaled(plate, 0.931), 0.143, 0.04, 0.025)
  b.plate(0x094481, scaled(plate, 0.836), 0.19, 0.12, 0.035)
  b.plate(darken(c, 0.55), scaled(plate, 0.751), 0.275, 0.052, 0.035, ID, ID, 1, WEAVE)
  b.plate(0x082348, scaled(plate, 0.615), 0.325, 0.08, 0.036)
  const flare = [
    [0.05, 0.57],
    [0.66, 0.4],
    [0.56, 0.19],
    [0.22, 0.21],
    [0.22, 0.08],
    [0.47, 0.05],
    [0.37, -0.1],
    [0.19, -0.09],
    [0.09, -0.38],
    [0.035, -0.46]
  ]
  for (const side of [-1, 1]) {
    const wing = flare.map(([x, y]) => [x * side, y])
    l.plate(c, wing, 0.397, 0.028, 0.012)
    b.plate(ICE, wing.slice(0, 4), 0.43, 0.02, 0.012)
    for (const [x, y] of [
      [0.8, 0.66],
      [0.71, -0.02],
      [0.42, -0.54]
    ])
      b.drum(0xd6eeff, [side * x, y, 0.164], 0.045, 0.055, undefined, 0.034, 6)
  }
  l.plate(
    0xe5ffff,
    [
      [0, 0.69],
      [0.152, 0.24],
      [0, -0.63],
      [-0.152, 0.24]
    ],
    0.484,
    0.105,
    0.017
  )
}

function battery({ body: b, light: l }, rotor, c) {
  // A torqued locomotive starter cell, ceramic caps and external busbars.
  b.drum(0x062d25, [0, 0, 0], 0.58, 1.48, ID, 0.58, 40, WEAVE)
  for (let i = 0; i < 4; i++) l.drum(c, [0, (i - 1.5) * 0.316, 0], 0.591, 0.24, ID)
  round(4, a => {
    const r = a + PI / 4
    b.box(0x172330, [cos(r) * 0.58, 0, sin(r) * 0.58], [0.14, 1.53, 0.13], 0.035, [0, -r, 0])
  })
  for (const side of [-1, 1]) {
    const y = side * 0.72
    b.drum(DARK, [0, y, 0], 0.669, 0.24, ID)
    b.drum(STEEL, [0, side * 0.806, 0], 0.671, 0.081, ID)
    l.ring(ICE, [0, side * 0.665, 0], 0.665, 0.021, [X, 0, 0])
    b.drum(0xbd7227, [0.255, side * 0.9, 0], 0.125, 0.11, ID, 0.14, 10)
    b.drum(STEEL, [-0.255, side * 0.9, 0], 0.125, 0.11, ID, 0.14, 10)
  }
  b.drum(DARK, [0, 0.035, 0.565], 0.425, 0.14, undefined, 0.41, 6)
  b.ring(STEEL, [0, 0.035, 0.626], 0.356, 0.04)
  l.plate(
    0xf1ffac,
    [
      [0.116, 0.405],
      [-0.198, 0.012],
      [-0.01, 0.013],
      [-0.093, -0.324],
      [0.213, 0.099],
      [0.047, 0.095]
    ],
    0.691,
    0.04,
    0.01
  )
}

function jump({ body: b, light: l }, rotor, c) {
  b.drum(0x151f38, [0, -0.14, 0], 0.26, 1.39, ID)
  b.drum(STEEL, [0, 0.03, 0], 0.17, 1.61, ID)
  for (const side of [-1, 1]) {
    const y = side * 0.531 - 0.1
    b.drum(DARK, [0, y, 0], 0.61, 0.24, ID, 0.57, 40, VENT)
    b.drum(GOLD, [0, y - 0.066, 0], 0.626, 0.083, ID)
    l.ring(c, [0, y + 0.05, 0], 0.6, 0.026, [X, 0, 0])
  }
  b.drum(STEEL, [0, -0.844, 0], 0.53, 0.12, ID, 0.45)
  const coil = []
  for (let i = 0; i <= 75; i++) {
    const a = (i / 75) * TAU * 3.35
    coil.push([cos(a) * 0.41, -0.56 + (i / 75) * 0.96, sin(a) * 0.41])
  }
  rotor.body.pipe(GOLD, coil, 0.103, 84)
  rotor.light.pipe(
    c,
    coil.map(([x, y, z]) => [x * 1.182, y + 0.016, z * 1.182]),
    0.039,
    84
  )
  const arrow = [
    [-0.806, 0.606],
    [0, 1.158],
    [0.806, 0.606],
    [0.806, 0.262],
    [0, 0.733],
    [-0.806, 0.262]
  ]
  b.plate(0x272331, arrow, 0.0, 0.55, 0.045)
  l.plate(c, scaled(arrow, 0.91), 0.306, 0.064, 0.018, [0, 0.09, 0])
  l.plate(0xfff5b7, scaled(arrow, 0.684), 0.367, 0.025, 0.01, [0, 0.24, 0])
}

function pulse({ body: b, light: l }, rotor, c) {
  // Gyroscope suspended between three ferrite coils.
  b.orb(0xae125f, ID, 0.422)
  l.orb(c, ID, 0.363)
  l.ring(ICE, ID, 0.425, 0.046, [0.2, 1.02, 0.2])
  l.ring(c, ID, 0.448, 0.053, [0.4, -1.07, 0])
  b.orb(0xff6495, [0, 0, 0.311], 0.17)
  l.orb(ICE, [0, 0, 0.358], 0.13)
  round(3, a => {
    const rot = [0, 0, a + 0.07],
      r = a + PI / 3
    b.ring(DARK, ID, 0.829, 0.158, rot, 1.96, WEAVE)
    b.ring(0xd9368e, ID, 0.86, 0.129, [0, 0, a + 0.26], 1.57)
    l.ring(c, [0, 0, 0.105], 0.846, 0.055, [0, 0, a + 0.195], 1.71)
    l.ring(0xfff0f8, [0, 0, 0.134], 0.826, 0.022, [0, 0, a + 0.29], 1.5)
    b.drum(STEEL, at(0.838, r, 0.13), 0.083, 0.09, undefined, 0.065, 8)
    rotor.light.ring(c, ID, 0.61, 0.043, [0, 0, a], 1.55)
    rotor.light.orb(ICE, at(0.61, a, 0), 0.068)
  })
  rotor.body.ring(0x574565, ID, 0.6, 0.075, [0.5, 0, 0])
}

function turbo({ body: b, light: l }, rotor, c) {
  // A polished scroll housing with its tangential exhaust and a live impeller.
  b.ring(DARK, [0.0, 0.02, -0.12], 0.675, 0.232, ID, TAU, VENT)
  b.ring(c, [0, 0.02, 0], 0.68, 0.207, ID, TAU, CASE)
  b.drum(0x07101a, [0, 0.02, 0.014], 0.563, 0.151)
  b.ring(STEEL, [0, 0.02, 0.131], 0.537, 0.108)
  l.ring(c, [0, 0.02, 0.21], 0.518, 0.035)
  b.ring(0x172122, [0, 0.02, 0.234], 0.45, 0.044)
  b.drum(darken(c, 0.71), [0.48, 0.679, -0.02], 0.24, 0.857, [0, 0, X])
  b.drum(0x303737, [0.91, 0.679, -0.02], 0.28, 0.154, [0, 0, X])
  l.drum(c, [0.902, 0.679, -0.02], 0.289, 0.072, [0, 0, X])
  b.drum(0x0a141b, [1.012, 0.679, -0.02], 0.197, 0.075, [0, 0, X])
  const blade = [
    [0.044, 0.134],
    [0.035, 0.368],
    [0.125, 0.427],
    [0.192, 0.424],
    [0.129, 0.219]
  ]
  round(10, (a, i) => {
    rotor.body.plate(
      i % 2 === 0 ? 0xdae0ce : 0x949da2,
      blade,
      0.192,
      0.05,
      0.01,
      [0, 0, 0],
      [0.07 * cos(a), 0.07 * sin(a), a]
    )
    b.drum(DARK, at(0.691, a, 0.192), 0.043, 0.048, undefined, 0.051, 6)
    l.drum(c, at(0.693, a, 0.22), 0.022, 0.015, undefined, 0.018, 8)
  })
  rotor.body.drum(STEEL, [0, 0.0, 0.254], 0.184, 0.139, undefined, 0.134)
  rotor.light.drum(0xf2ffa9, [0, 0.0, 0.365], 0.132, 0.136, undefined, 0.051)
  l.ring(c, [0, 0.02, -0.11], 0.926, 0.024)
}
function phase({ body: b, light: l }, rotor, c) {
  // A split-face racing helmet with an undercut visor and levitating jaw.
  b.orb(0x2949ac, [0, 0.24, -0.08], [0.765, 0.73, 0.669])
  b.orb(DARK, [0, 0.12, 0.086], [0.766, 0.55, 0.617])
  b.orb(0x13335a, [0, 0.161, 0.148], [0.766, 0.462, 0.596])
  const brow = [
    [0, 0.585],
    [0.317, 0.661],
    [0.774, 0.491],
    [0.69, 0.37],
    [0.214, 0.395],
    [0, 0.284]
  ]
  for (const side of [-1, 1]) {
    const mirror = p => p.map(([x, y]) => [side * x, y])
    b.plate(darken(c, 0.6), mirror(brow), 0.555, 0.193, 0.028)
    l.plate(
      c,
      mirror([
        [0.126, 0.162],
        [0.617, 0.301],
        [0.488, 0.063],
        [0.209, -0.019]
      ]),
      0.74,
      0.03,
      0.012
    )
    b.plate(
      0x26347c,
      mirror([
        [0.765, 0.013],
        [0.688, -0.55],
        [0.199, -0.841],
        [0.076, -0.464],
        [0.495, -0.256]
      ]),
      0.403,
      0.263,
      0.05
    )
    l.plate(
      c,
      mirror([
        [0.701, -0.195],
        [0.639, -0.511],
        [0.242, -0.759],
        [0.257, -0.64],
        [0.54, -0.421]
      ]),
      0.589,
      0.035,
      0.016
    )
    b.drum(STEEL, [side * 0.771, 0.016, 0], 0.239, 0.144, [0, X, 0])
    l.drum(c, [side * 0.86, 0.016, 0], 0.186, 0.07, [0, X, 0])
    l.ring(c, ID, 1.026, 0.027, [0, 0, side === 1 ? 0.08 : PI + 0.08], 1.43)
  }
  b.plate(
    0x172248,
    [
      [0, -0.054],
      [0.349, -0.413],
      [0.213, -0.764],
      [0, -0.904],
      [-0.213, -0.764],
      [-0.349, -0.413]
    ],
    0.561,
    0.28,
    0.039
  )
  for (let i = -1; i <= 1; i++)
    l.box(c, [i * 0.127, -0.503, 0.76], [0.044, 0.375 - 0.126 * Math.abs(i), 0.063], 0.014)
  rotor.light.ring(c, ID, 1.041, 0.028, [0.4, 0.32, -0.13], 4.09)
  rotor.light.orb(ICE, [1, 0.015, -0.32], 0.058)
}

function slick({ body: b, light: l }, rotor, c) {
  // Iridescent teardrop within a floating oil seal.
  const profile = [
    [0, -0.797],
    [0.226, -0.76],
    [0.432, -0.636],
    [0.59, -0.437],
    [0.642, -0.17],
    [0.594, 0.11],
    [0.452, 0.342],
    [0.277, 0.529],
    [0.163, 0.748],
    [0, 1.04]
  ]
  const curve = new T.SplineCurve(profile.map(p => new T.Vector2(...p)))
  b.add(new T.LatheGeometry(curve.getPoints(26), 36), 0x301a66)
  l.pipe(
    c,
    [
      [-0.092, 0.732, 0.177],
      [-0.26, 0.494, 0.29],
      [-0.467, 0.231, 0.257],
      [-0.576, -0.093, 0.307],
      [-0.561, -0.286, 0.289],
      [-0.421, -0.492, 0.361]
    ],
    0.042,
    24
  )
  l.pipe(
    0x90ffec,
    [
      [0.486, 0.239, 0.187],
      [0.604, -0.021, 0.265],
      [0.579, -0.378, 0.168],
      [0.395, -0.616, 0.182],
      [0.206, -0.676, 0.322]
    ],
    0.029,
    20
  )
  l.orb(0xd1fcff, [-0.302, 0.084, 0.484], [0.067, 0.154, 0.049], [0, 0.12, -0.51])
  for (const s of [-1, 1]) {
    b.orb(0x381572, [0.793 * s, -0.144 - 0.19 * s, 0.053], [0.101, 0.148, 0.13])
    l.orb(0xbc8bff, [0.779 * s, -0.096 - 0.19 * s, 0.17], 0.051)
  }
  const rot = [1.242, 0.1, 0.32]
  b.ring(0x323b59, [0, -0.264, 0], 0.934, 0.077, rot)
  l.ring(c, [0, -0.226, 0], 0.967, 0.035, rot)
  rotor.light.ring(c, [0, -0.18, 0], 0.97, 0.028, [X, 0, 0], 1.74)
  rotor.light.orb(ICE, [0.97, -0.18, 0], 0.058)
}

function projectile({ body: b, light: l }, rotor, c, type) {
  const [solid, lit] = projectileGeometry(type)
  function hardware(xyz, rot, scale, parts = [b, l]) {
    for (const [i, layer] of parts.entries()) layer.add(i ? lit : solid, null, xyz, rot, scale)
  }
  if (type === 'mine') {
    hardware([0, -0.316, 0], ID, 0.89)
    rotor.light.ring(c, [0, 0.108, 0], 1.064, 0.036, [X, 0, 0.1], 2.04)
    rotor.light.ring(0xfef8ff, [0, 0.108, 0], 1.064, 0.022, [X, 0, PI + 0.1], 2.04)
  } else if (type === 'wave') {
    hardware(ID, [X, 0, 0], 0.51, [rotor.body, rotor.light])
    // The hot rearward arrow stays legible as the turbine turns.
    const chevron = [
      [-0.655, 0.356],
      [0, -0.076],
      [0.655, 0.356],
      [0.655, 0.068],
      [0, -0.395],
      [-0.655, 0.068]
    ]
    b.plate(0x321126, chevron, 0.236, 0.131, 0.046)
    l.plate(0xffd3ed, scaled(chevron, 0.91), 0.317, 0.038, 0.026)
  } else if (type === 'volley') {
    for (const i of [-1, 0, 1])
      hardware([i * 0.68, i ? -0.185 : 0.232, i ? -0.185 : 0.252], [X + 0.177, 0, -i * 0.39, 'ZXY'], 0.801)
  } else {
    const mint = type === 'siphon'
    hardware([-0.065, -0.079, 0.0], [X + 0.14, 0, -0.49, 'ZXY'], mint ? 0.937 : 0.945)
    // Anchor both plasma cones to the nozzle center in the tilted shaft frame.
    const orient = [0.14, 0, -0.49, 'ZXY']
    const shift = d => [
      -0.065 - d * sin(0.49) * cos(0.14),
      -0.079 - d * cos(0.49) * cos(0.14),
      -d * sin(0.14)
    ]
    const throat = mint ? 0.796 : 0.9
    l.drum(c, shift(throat + 0.125), 0.006, 0.384, orient, 0.16)
    l.drum(ICE, shift(throat + 0.039), 0.015, 0.19, orient, 0.171)
    if (mint) {
      const ring = [1.014, 0.42, -0.53]
      b.ring(0x126751, ID, 0.69, 0.095, ring)
      l.ring(c, [0, 0.031, 0], 0.712, 0.048, ring)
    }
  }
}

export function createCollectibleLibrary(levels) {
  const atlas = detailMap()
  const materials = {
    shell: new T.MeshStandardMaterial({
      map: atlas,
      bumpMap: atlas,
      bumpScale: 0.005,
      vertexColors: true,
      metalness: 0.46,
      roughness: 0.247,
      envMapIntensity: 1.25,
      side: T.DoubleSide
    }),
    glow: new T.MeshBasicMaterial({ map: atlas, vertexColors: true, side: T.DoubleSide, toneMapped: false })
  }
  const models = new Map()
  const makers = { shield, cell: battery, hop: jump, pulse, turbo, phase, slick }
  function create(type) {
    if (!models.has(type)) {
      const object = new T.Group(),
        rotor = new T.Group()
      const outer = kit(levels),
        inner = kit(levels)
      const { name, color } = ITEMS[type]
      const make = makers[type] ?? projectile
      make(outer, inner, color, type)
      object.name = 'Pickup · ' + name
      rotor.name = 'Rotor'
      object.add(rotor)
      outer.build(object, materials, name)
      inner.build(rotor, materials, name + ' · rotor')
      models.set(type, object)
    }
    return models.get(type).clone()
  }
  return { create }
}

// Suspension and orientation are local to the road frame. The presentation
// oscillates through a readable three-quarter view, never a flat edge.
export function animatePickup(object, type, t, index = 0) {
  const rotor = object.children[0]
  const a = t * 1.85 + index * 0.738
  object.position.y = 1.61 + 0.117 * sin(1.57 * a)
  const disc = type === 'mine',
    turn = type === 'wave'
  object.rotation.set(
    disc ? 0.57 + 0.09 * cos(a) : turn ? -0.36 : -0.108 + 0.124 * cos(a),
    disc ? a * 0.667 : 0.49 * sin(a),
    (type === 'cell' ? 0.27 : type === 'hop' ? -0.074 : 0) + 0.083 * sin(a * 2.3),
    // Spin the mine in its own horizontal plane before tilting it toward the driver.
    disc ? 'XYZ' : 'YXZ'
  )
  const coil = type === 'hop',
    orbit = disc || type === 'slick'
  rotor.rotation.set(
    type === 'phase' ? 0.39 * sin(a) : 0,
    coil || orbit ? a * 1.98 : 0,
    coil || orbit ? 0 : type === 'turbo' ? -5 * a : turn ? 2.3 * a : 1.58 * a
  )
  if (coil) rotor.scale.y = 0.963 + 0.078 * cos(a * 3.3)
}
