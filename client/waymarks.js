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

// An inscribed tablet with dovetail ears, a pointed heater shield, or
// three hewn boards whose saw cuts and checks continue through the paint.
export function tablet(sheet, setting, width, height, field = dyes[setting].field) {
  const { wood, edge, trim } = dyes[setting]
  const roman = setting === 'roman'
  const shield = setting === 'medieval'
  const rim = roman
    ? [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1]
      ]
    : shield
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
          [-0.96, 0.95],
          [0.86, 1],
          [1, 0.91],
          [0.97, 0.34],
          [1, 0.17],
          [0.96, -0.94],
          [-1, -1],
          [-0.97, -0.24],
          [-1, 0.41]
        ]
  const inset = amount => rim.map(([x, y]) => [x * (width - amount), y * (height - amount)])
  sheet.panel(inset(0), 0, 0.2, wood, edge)
  sheet.panel(inset(0.034), 0.023, 0.032, trim, edge)
  sheet.panel(inset(0.088), 0.043, 0, field)
  for (const side of [-1, 1]) {
    const x = side * (width - 0.15)
    if (roman || shield) {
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
    } else {
      const y = side * height * 0.32
      block(sheet, 0, y, width * 1.94, 0.025, 0.052, 0, edge)
      sheet.panel(
        [
          [x, y + 0.12],
          [x * 0.14, y + 0.045],
          [x, y + 0.065]
        ],
        0.053,
        0,
        wood
      )
      block(sheet, x, -y, 0.073, 0.074, 0.064, 0.024, wood, edge)
    }
  }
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
