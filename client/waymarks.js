import { nearbyInstances } from './instances.js'

// The gilt binding on the red scuta (docs/roman-procession.md) and the
// Acre miniature (docs/racing/tour/vale-sources.md) inform the two fields.
// The other roads use the cut ends of a single saw log, tied to a stake.
export const dyes = {
  roman: { field: 0x8d231b, wood: 0xdbbc88, edge: 0x97714d, trim: 0xe8ae46, paint: 0xffedbd },
  medieval: { field: 0x78182a, wood: 0xb0743b, edge: 0x593120, trim: 0xf2b94e, paint: 0xfff1cb },
  wild: { field: 0x35422b, wood: 0x975d35, edge: 0x492d1f, trim: 0xc49254, paint: 0xffefc8 },
  beach: { field: 0x19515b, wood: 0xc3945d, edge: 0x74472e, trim: 0xe1b178, paint: 0xfff2d8 },
  volcanic: { field: 0x54271d, wood: 0x86452a, edge: 0x3b2822, trim: 0xd07632, paint: 0xffdb8b }
}

// Faces and supports share a draw. Nothing on the paint is emissive.
export function waymarks(sheet, scene, name, placements, setting, range) {
  const mesh = sheet.assemble(scene, name, false, placements)
  mesh.material.roughness = 0.92
  mesh.material.metalness = 0
  mesh.userData.roadSetting = setting
  return nearbyInstances(mesh, placements, range)
}

export function block(sheet, x, y, width, height, z, depth, face, side) {
  const l = x - width / 2,
    r = l + width,
    b = y - height / 2,
    t = b + height
  sheet.panel(
    [
      [l, b],
      [r, b],
      [r, t],
      [l, t]
    ],
    z,
    depth,
    face,
    side
  )
}

// The short pointed end of the Fairmead Road fingerpost and the painted
// heel on Washington's Fort Circle trail, scaled for the chase camera.
// Side zero is an unpointed pair of planks for the braking distance.
function trailBoard(sheet, setting, side, urgent = false) {
  const { wood, edge, paint } = dyes[setting]
  const stain = setting === 'beach' ? 0x694331 : setting === 'wild' ? 0x583825 : 0x4b2b20
  const daub = setting === 'beach' ? 0x228b87 : setting === 'wild' ? 0x55782e : 0xc95c23
  const face = (points, z, color, depth = 0) =>
    sheet.panel(
      points.map(([x, y]) => [(side || 1) * x, y]),
      z,
      depth,
      color,
      edge
    )
  // Leave the wood exposed at the arris. A long split and tapered
  // checks below the top edge follow the grain in both directions.
  const rim = side
    ? [
        [-1.19, 0.45],
        [-1.08, 0.52],
        [0.55, 0.58],
        [1.23, 0.038],
        [1.21, -0.046],
        [0.58, -0.57],
        [-1.21, -0.53],
        [-1.17, -0.07],
        [-1.22, 0.14]
      ]
    : [
        [-1.02, 0.76],
        [-0.86, 0.86],
        [0.94, 0.82],
        [1.04, 0.66],
        [1.01, 0.04],
        [1.06, -0.05],
        [0.98, -0.8],
        [-1.05, -0.86],
        [-1.01, -0.09],
        [-1.06, 0.12]
      ]
  face(rim, 0, wood, 0.18)
  face(
    rim.map(([x, y]) => [x * 0.97, y * 0.93]),
    0.015,
    urgent ? 0x76261a : stain
  )
  function stroke(z, color, ...xy) {
    const points = []
    for (let i = 0; i < xy.length; i += 2) points.push([xy[i], xy[i + 1]])
    face(points, z, color)
  }
  const y = side ? 0.39 : 0.56
  stroke(0.028, edge, -0.88, y, -0.6, y - 0.04, 0.37, y + 0.02, -0.56, y + 0.014)
  stroke(0.028, edge, 0.61, -y, 0.48, -y - 0.031, -0.79, -y - 0.027, 0.18, -y + 0.025)
  stroke(0.028, wood, -0.86, -y + 0.08, 0.16, -y + 0.068, -0.58, -y + 0.037)
  if (!side) {
    stroke(0.03, edge, -1, -0.08, 1, -0.059, 1, -0.1, -1, -0.12)
    stroke(0.04, urgent ? 0xe04b23 : daub, -0.99, 0.66, 0.92, 0.62, 0.96, 0.75, -0.88, 0.79)
    return
  }
  stroke(0.035, edge, -1.15, 0.22, -0.09, 0.24, 0.88, 0.27, 0.61, 0.22, -1.14, 0.18)
  // The coloured stroke only crosses the heel. The cream arrow is a
  // single sweep with a dry brush edge and two small chips in the shaft.
  stroke(0.04, daub, -1.13, 0.45, -0.93, 0.46, -0.97, -0.37, -1.03, -0.48, -1.15, -0.46)
  face(
    [
      [-0.84, 0.165],
      [-0.39, 0.192],
      [0.026, 0.18],
      [-0.09, 0.461],
      [0.24, 0.338],
      [0.991, 0.006],
      [0.036, -0.432],
      [-0.104, -0.45],
      [0.02, -0.165],
      [-0.82, -0.203],
      [-0.741, -0.138],
      [-0.885, -0.144]
    ],
    0.076,
    paint
  )
  stroke(0.089, stain, -0.55, 0.205, -0.316, 0.15, -0.49, 0.145)
  stroke(0.089, stain, 0.13, -0.118, 0.36, -0.125, 0.26, -0.088)
}

// An inscribed tablet with dovetail ears, or a pointed heater shield.
function tablet(sheet, setting, width, height, field = dyes[setting].field) {
  const { wood, edge, trim } = dyes[setting]
  const shield = setting === 'medieval'
  const rim = shield
    ? [
        [-1, 1],
        [1, 1],
        [1, -0.18],
        [0.91, -0.58],
        [0.63, -0.82],
        [0, -1],
        [-0.63, -0.82],
        [-0.91, -0.58],
        [-1, -0.18]
      ]
    : [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1]
      ]
  const inset = amount => rim.map(([x, y]) => [x * (width - amount), y * (height - amount)])
  sheet.panel(inset(0), 0, 0.2, wood, edge)
  sheet.panel(inset(0.034), 0.023, 0.032, trim, edge)
  sheet.panel(inset(0.088), 0.043, 0, field)
  for (const side of [-1, 1]) {
    const x = side * (width - 0.15)
    for (const y of [height - 0.15, (shield ? -0.31 : -1) * (height - 0.15)]) {
      sheet.panel(
        [
          [x - 0.047, y],
          [x, y + 0.047],
          [x + 0.047, y],
          [x, y - 0.047]
        ],
        0.065,
        0,
        trim
      )
    }
  }
}

// The brushwork shares the board's draw. Leave clear gaps between marks
// so the countdown survives when the whole face is only 12 pixels wide.
export function brakeTablet(sheet, setting, distance) {
  const early = distance === 60
  const { paint, field } = dyes[setting]
  const mark = (x, y, w, points) => {
    const ring = []
    for (let i = 0; i < points.length; i += 2) ring.push([x + w * points[i], y + points[i + 1]])
    sheet.panel(ring, 0.085, 0, paint)
  }
  if (setting === 'roman' || setting === 'medieval') {
    const dark = setting === 'medieval' ? 0x193862 : field
    tablet(sheet, setting, 1.07, 0.88, early ? dark : 0x731722)
    if (setting === 'roman') {
      // LX and XXX. Cut a wedge at each end of the crossed strokes.
      const arm = [
        -0.36, 0.02, -0.83, 0.46, -1, 0.54, -0.12, 0.54, -0.26, 0.46, 0.03, 0.18, 0.36, 0.46, 0.22, 0.54, 1,
        0.54, 0.83, 0.46
      ]
      const cross = arm.concat(arm.map(value => -value))
      if (early) {
        const ell = [
          -0.87, 0.54, -0.37, 0.54, -0.47, 0.43, -0.47, -0.36, -0.22, -0.36, -0.08, -0.19, -0.1, -0.54, -0.87,
          -0.54, -0.78, -0.43, -0.78, 0.43
        ]
        mark(0, 0, 1, ell)
        mark(0.45, 0, 0.427, cross)
      } else for (const x of [-0.618, 0, 0.618]) mark(x, 0, 0.27, cross)
    } else {
      // Invert the chevrons on the knights' shields to point down at the road.
      const h = early ? 0.16 : 0.29
      for (const y of early ? [0.43, -0.13] : [0.17]) {
        mark(0, y, 0.74, [-1, h, 0, h - 0.31, 1, h, 1, -h, 0, -h - 0.31, -1, -h])
      }
    }
    return
  }
  trailBoard(sheet, setting, 0, !early)
  // Sails at the coast, axe blazes in the woods and cinder cones at the
  // mine. The last board carries a single wider mark on a red ground.
  const shape =
    setting === 'beach'
      ? [-1, -0.49, -0.49, -0.22, -0.06, 0.16, 0.13, 0.56, 0.63, 0.32, 0.92, 0.03, 1, -0.41, 0.18, -0.54]
      : setting === 'wild'
        ? [
            -0.98, -0.5, -0.47, 0.48, 0.27, 0.54, 0.13, 0.31, 0.53, 0.51, 0.99, 0.49, 0.41, -0.52, -0.32,
            -0.57, -0.18, -0.39, -0.57, -0.53
          ]
        : [
            -1, -0.52, -0.57, 0.04, -0.29, 0.49, -0.1, 0.48, 0.09, 0.17, -0.09, 0.05, 0.47, -0.23, 0.16, 0.06,
            0.33, 0.17, 0.17, 0.48, 0.38, 0.46, 0.63, 0.02, 1, -0.54
          ]
  for (const x of early ? [-0.42, 0.42] : [0]) mark(x, 0, early ? 0.33 : 0.56, shape)
}

export function post(sheet, setting, bottom) {
  const { wood, edge, trim } = dyes[setting]
  const roman = setting === 'roman'
  const half = roman ? 0.185 : 0.118
  block(sheet, 0, bottom / 2, 2 * half, -bottom, -0.028, 0.26, wood, edge)
  for (const y of [bottom + 0.18, bottom + 0.31]) {
    block(sheet, 0, y, 2 * half + 0.075, 0.088, 0.007, 0.33, trim, edge)
  }
}

export function turnTablet(sheet, setting, side) {
  const { wood, edge, trim, paint } = dyes[setting]
  const roman = setting === 'roman'
  post(sheet, setting, -1.69)
  // This tenon extends back into the deck at 9.26 m from the centre.
  block(sheet, 0, -1.62, 0.29, 0.24, 1.39, 1.7, wood, edge)
  block(sheet, 0, -1.63, 0.31, 0.61, 1.5, 0.26, edge, wood)
  sheet.rod([0, -1.03, -0.12], [0, -1.6, 1.08], 0.09, edge, 5)
  if (!roman && setting !== 'medieval') return trailBoard(sheet, setting, side)
  if (roman) {
    for (const sign of [-1, 1]) {
      sheet.panel(
        [
          [0.88 * sign, 0],
          [1.23 * sign, 0.38],
          [1.23 * sign, -0.38]
        ],
        0.007,
        0.15,
        trim,
        edge
      )
    }
  }
  tablet(sheet, setting, roman ? 1.01 : 1.22, 0.655)
  // The fletching makes a broad pointer read as an arrow even in profile.
  const tip = [
    [-0.89, 0.29],
    [-0.56, 0.29],
    [-0.41, 0.16],
    [0.06, 0.16],
    [-0.05, 0.47],
    [0.88, 0],
    [-0.05, -0.47],
    [0.06, -0.16],
    [-0.41, -0.16],
    [-0.56, -0.29],
    [-0.89, -0.29],
    [-0.68, 0]
  ]
  sheet.panel(
    tip.map(([x, y]) => [side * x, y]),
    0.076,
    0,
    paint
  )
  sheet.panel(
    [
      [0.16 * side, 0],
      [0.83 * side, 0],
      [-0.03 * side, -0.446]
    ],
    0.094,
    0,
    trim
  )
}
