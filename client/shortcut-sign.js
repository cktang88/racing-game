import { Matrix4, MeshStandardMaterial } from 'three'
import { fabrication } from './festival.js'
import { texture } from './textures.js'
import { block, dyes, waymarks } from './waymarks.js'

const hex = n => '#' + n.toString(16)

// The destination and the distance saved stay as large as on the city
// routes. The arrow is a painted, fletched shaft, turned towards the fork.
function inscription(setting, { name, side, start, end, length }) {
  const { field, trim, paint } = dyes[setting]
  const roman = setting === 'roman',
    shield = setting === 'medieval'
  return texture(1024, 320, (c, w, h) => {
    c.fillStyle = hex(field)
    c.fillRect(0, 0, w, h)
    if (roman || shield) {
      c.strokeStyle = hex(trim)
      for (const d of [8, 19]) {
        c.lineWidth = d === 8 ? 7 : 2
        c.strokeRect(d, d, w - 2 * d, h - 2 * d)
      }
      if (shield) {
        // The gold-edged blue pennon is cut to a point below the flight.
        c.fillStyle = '#183765'
        c.beginPath()
        const x = side > 0 ? 881 : 143
        c.moveTo(x - 110, 22)
        c.lineTo(x + 110, 22)
        c.lineTo(x + 110, 249)
        c.lineTo(x, 297)
        c.lineTo(x - 110, 249)
        c.closePath()
        c.fill()
        c.lineWidth = 7
        c.stroke()
      }
    } else {
      // Two distressed planks. Broken streaks follow the grain, never the
      // lettering, so the small line survives mipmapping on a phone.
      for (let i = 0; i < 130; i++) {
        c.fillStyle = i % 2 ? '#f1c08521' : '#16080724'
        c.fillRect(((i * 397) % 1088) - 67, (i * 91) % 317, 28 + ((i * 59) % 280), 1 + (i % 4))
      }
      c.fillStyle = '#1a0f0aa6'
      c.fillRect(0, 112, w, 7)
      c.fillStyle = hex(trim)
      c.fillRect(0, 119, w, 2)
    }
    c.textAlign = 'center'
    const x = 512 - side * 115
    c.fillStyle = roman || shield ? '#ffd781' : hex(paint)
    c.font = 'bold 71px Georgia, serif'
    c.fillText('SHORTCUT   −' + Math.round(end - start - length) + ' m', x, 94, 715)
    c.fillStyle = hex(paint)
    c.font = 'bold 149px Georgia, serif'
    c.fillText(roman ? name.toUpperCase() : name, x, 251, 731)
    c.translate(side > 0 ? 881 : 143, 153)
    c.scale(side, 1)
    c.beginPath()
    c.moveTo(94, -100)
    c.lineTo(64, 34)
    c.lineTo(36, -2)
    c.lineTo(-29, 63)
    c.lineTo(-39, 94)
    c.lineTo(-96, 100)
    c.lineTo(-87, 43)
    c.lineTo(-56, 32)
    c.lineTo(9, -33)
    c.lineTo(-30, -61)
    c.closePath()
    c.fill()
    c.fillStyle = hex(trim)
    c.beginPath()
    c.moveTo(94, -100)
    c.lineTo(64, 34)
    c.lineTo(36, -2)
    c.lineTo(30, -28)
    c.fill()
  })
}

// Put the post through the existing parapet, with the brace up behind
// the writing. The full width of the carriageway is clear below 5.6 m.
export function shortcutSign(scene, track, cut, s, setting, mark, prop) {
  const { side } = cut
  const face = new MeshStandardMaterial({ map: inscription(setting, cut), roughness: 0.94 })
  mark(prop(face, s, side * 6.6, 6.9, 7.08, 2.18, 0.14), 1, 1, 0, 0.5)
  const p = track.sample(s, side * 6.6)
  const m = new Matrix4().makeRotationY(-p.heading).setPosition(p.x, p.y + 6.9, p.z)
  const sheet = fabrication()
  const { wood, edge, trim, field } = dyes[setting]
  const roman = setting === 'roman'
  const x = 2.75 * side
  const tip = -3.18 * side
  block(sheet, 0, 0, 7.22, 2.29, 0.012, 0.22, wood, edge)
  block(sheet, 0, 1.18, 7.61, 0.22, 0.12, 0.46, wood, edge)
  block(sheet, 0, -1.13, 7.4, 0.13, 0.085, 0.39, wood, edge)
  block(sheet, x, -2.54, 0.39, 9.54, -0.18, 0.45, wood, edge)
  block(sheet, x, -6.41, 0.54, 1.55, -0.11, 0.55, edge, wood)
  sheet.rod([x, -0.98, -0.37], [tip, 1.16, -0.29], 0.115, wood, 5)
  sheet.rod([x, 2.03, -0.3], [tip, 1.22, -0.2], 0.058, roman ? edge : trim, 6)
  for (const y of [-5.62, -5.47, -1.43, 2.04]) {
    block(sheet, x, y, 0.49, 0.108, -0.09, 0.63, trim, edge)
  }
  if (roman) {
    block(sheet, x, -1.32, 0.7, 0.19, 0.045, 0.79, wood, edge)
    block(sheet, x, 2.23, 0.67, 0.17, -0.035, 0.78, wood, edge)
    block(sheet, 0, 1.31, 7.44, 0.098, 0.096, 0.48, trim, edge)
    for (const sign of [-1, 1]) {
      sheet.panel(
        [
          [sign * 3.53, 0],
          [sign * 3.98, -0.62],
          [sign * 3.98, 0.62]
        ],
        0.02,
        0.2,
        trim,
        edge
      )
    }
  } else {
    for (const at of [tip, x]) {
      for (const offset of [-0.092, 0, 0.092]) {
        block(sheet, at + offset, 1.18, 0.068, 0.315, 0.16, 0.55, trim, edge)
      }
    }
    if (setting === 'medieval') {
      sheet.panel(
        [
          [x - 0.26, 2.17],
          [x, 2.65],
          [x + 0.26, 2.17],
          [x, 1.95]
        ],
        -0.04,
        0.47,
        trim,
        field
      )
      block(sheet, 0, -1.18, 7.48, 0.097, 0.065, 0.48, trim, edge)
    }
  }
  return waymarks(sheet, scene, 'Shortcut post', [m], setting, 245)
}
