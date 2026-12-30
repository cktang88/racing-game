import { block, dyes } from './waymarks.js'

// Orange's arch has stepped cornices, squared piers and a ring of radial
// voussoirs. Use a shallower segment across the full width of the circus.
function arcade(sheet) {
  const stone = 0xdabe97,
    light = 0xf3ddbb,
    soffit = 0x97745b,
    shade = 0x715541
  for (const side of [-1, 1]) {
    const x = 10.47 * side
    const course = (y, w, h, z, face) => block(sheet, x, y, w, h, z, z * 2, face, soffit)
    course(0.11, 2.32, 1.04, 1.49, stone)
    course(0.72, 2.18, 0.19, 1.37, light)
    for (let k = 0; k < 8; k++) course(1.181 + k * 0.738, 1.84, 0.733, 1.036, k % 3 === 0 ? light : stone)
    course(3.92, 2.14, 0.24, 1.17, light)
    course(4.1, 2.25, 0.14, 1.24, stone)
    course(6.73, 2.21, 0.24, 1.19, light)
    for (const dx of [-0.62, 0.62]) {
      sheet.rod([x + dx, 0.93, 1.084], [x + dx, 6.35, 1.084], 0.227, light, 10)
      for (const y of [0.91, 6.42, 6.55]) block(sheet, x + dx, y, 0.55, 0.17, 1.37, 0.6, stone, shade)
    }
    block(sheet, x, 7.42, 2.16, 1.04, 1.18, 2.36, stone, soffit)
    block(sheet, x, 7.94, 2.34, 0.183, 1.32, 2.64, light, shade)
  }
  // Keep the joints radial. Pair adjacent stones exactly on the inside,
  // but recess alternate outer faces so the sun picks out the voussoirs.
  const angle = 0.349,
    r = 27.88,
    segments = 29
  const arc = (i, offset = 0) => {
    const a = angle * ((2 * i) / segments - 1)
    return [(r + offset) * Math.sin(a), 5.715 + (r + offset) * Math.cos(a) - r]
  }
  for (let i = 0; i < segments; i++) {
    const a = arc(i),
      b = arc(i + 1),
      c = arc(i + 1, 0.75),
      d = arc(i, 0.75)
    sheet.panel([a, b, c, d], 0.94 + (i % 3) * 0.016, 1.92, i % 2 ? light : stone, soffit)
    sheet.panel([d, c, [c[0], 6.945], [d[0], 6.945]], 0.78, 1.56, 0xc6a882, shade)
    sheet.panel([arc(i, 0.76), arc(i + 1, 0.76), arc(i + 1, 0.88), arc(i, 0.88)], 1, 0.34, light, shade)
  }
  block(sheet, 0, 6.957, 23.32, 0.235, 1.14, 2.28, light, shade)
  block(sheet, 0, 7.19, 23.62, 0.243, 1.25, 2.5, stone, soffit)
  block(sheet, 0, 7.37, 23.92, 0.13, 1.34, 2.68, light, shade)
  for (let i = -17; i <= 17; i++) block(sheet, i * 0.514, 6.796, 0.26, 0.171, 1.075, 0.35, light, soffit)
}

function bents(sheet, setting) {
  const { wood, edge, trim } = dyes[setting]
  const hall = setting === 'medieval'
  const fir = setting === 'wild'
  const beam = (x, y, z, u, v, w, r, tint = wood) => sheet.rod([x, y, z], [u, v, w], r, tint, fir ? 8 : 4)
  for (const side of [-1, 1]) {
    const x = side * 10.03
    block(sheet, x, 0.095, 1.38, 0.994, 1.46, 2.92, hall ? 0xbe9877 : 0x826251, 0x573f32)
    block(sheet, x, 0.632, 1.29, 0.18, 1.397, 2.794, hall ? 0xdec69d : 0x99715a, 0x614344)
    for (const z of [-0.72, 0.72]) {
      beam(x, 0.62, z, x, 7.48, z, 0.39)
      // The brace meets the vertical outside the 18 metre lane.
      beam(x, 3.94, z, side * 6.89, 6.05, z, 0.242, edge)
      beam(x, 4.93, z, side * 8.42, 6.08, z, 0.157)
      for (const y of [0.99, 3.94, 6.04]) {
        block(sheet, x, y, 0.832, 0.205, z + 0.424, 0.848, edge, wood)
        block(sheet, x, y + 0.034, 0.851, 0.047, z + 0.438, 0.876, trim, edge)
      }
      beam(side * 4, 6.08, z, x, 7.41, z, 0.205)
    }
    for (const y of [1.21, 4.16, 7.18]) beam(x, y, -1.22, x, y, 1.22, 0.201, edge)
    for (const z of [-0.73, 0.73]) beam(x, 1.38, z, x, 4.21, -z, 0.142)
  }
  for (const z of [-0.72, 0.72]) {
    beam(-11.04, 6.04, z, 11.04, 6.04, z, 0.305)
    beam(-10.32, 7.39, z, 10.32, 7.39, z, 0.272, edge)
    for (let i = -5; i <= 5; i++) {
      beam(2 * i, 6, z, 2 * i, 7.48, z, 0.143)
      if (i < 5) beam(2 * i, i < 0 ? 6.03 : 7.39, z, 2 * i + 2, i < 0 ? 7.39 : 6.03, z, 0.12)
    }
  }
  // Tiled ridge over Bellfort's gatehouse, open timber over the trails.
  if (hall) {
    for (const side of [-1, 1]) {
      const point = (x, y) => [x, 8.81 - 1.41 * y, 1.81 * side * y]
      for (let j = 0; j < 6; j++) {
        const t = j / 6,
          u = (j + 1) / 6
        sheet.quad(
          point(-11.5, t),
          point(11.5, t),
          point(11.5, u),
          point(-11.5, u),
          j % 3 ? 0x873e2a : 0xa75736
        )
        sheet.rod(point(-11.5, u), point(11.5, u), 0.062, 0x683120, 5)
      }
      for (let i = -11; i <= 11; i++) sheet.rod(point(i, 0), point(i, 1), 0.073, 0xc26c42, 5)
      const x = side * 11.47
      const tip = point(x, 0)
      sheet.triangle([x, 7.4, -1.8], [x, 7.4, 1.8], tip, edge)
    }
    beam(-11.55, 8.81, 0, 11.55, 8.81, 0, 0.145, 0xa74f2d)
  }
}

export function* gateFrame(sheet, setting) {
  if (setting === 'roman') arcade(sheet)
  else bents(sheet, setting)
  yield
  const { field, edge, trim, paint } = dyes[setting]
  const board = (y, w, h, z, d, tint) => block(sheet, 0, y, w, h, z, d, tint, edge)
  board(6.5, 10.43, 1.665, 1.12, 0.465, edge)
  board(6.5, 10.36, 1.591, 1.175, 0.077, trim)
  board(6.5, 10.24, 1.479, 1.192, 0.045, field)
  board(5.66, 7.09, 0.113, 1.26, 0.159, trim)
  // A pair of side pennants extends down the jambs. Their folds are
  // modelled with open space behind the cloth and real light on the hem.
  for (const side of [-1, 1]) {
    const x = (setting === 'roman' ? 10.47 : 10.03) * side
    const width = setting === 'roman' ? 0.48 : 0.56
    sheet.rod([x - width - 0.27, 6.28, 1.51], [x + width + 0.27, 6.28, 1.51], 0.082, trim, 8)
    sheet.rod([x, 6.28, 1.51], [x, 6.28, 0.61], 0.07, edge)
    const point = (i, v) => {
      const u = i / 10
      const hem = setting === 'roman' ? 3.68 : 3.31 + 0.82 * Math.abs(u - 0.5)
      return [x + width * (2 * u - 1), 6.28 + (hem - 6.28) * v, 1.52 + 0.092 * Math.sin(u * 14.12) * v]
    }
    for (let i = 0; i < 10; i++)
      for (const [a, b, tint] of [
        [0, 0.043, trim],
        [0.043, 0.48, field],
        [0.48, 0.56, paint],
        [0.56, 0.91, field],
        [0.91, 0.94, trim],
        [0.94, 1, field]
      ])
        sheet.quad(
          point(i, b),
          point(i + 1, b),
          point(i + 1, a),
          point(i, a),
          i === 0 || i === 9 ? trim : tint
        )
  }
}
