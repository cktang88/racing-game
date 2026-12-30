import * as T from 'three'
import { texture } from './textures.js'

// The same local device is sewn into the gallery cloth and the standards.
// Coordinates are centred on a 160 x 160 drawing in the print atlas.
export function emblem(c, setting, x, y, trim, field) {
  const shape = (ink, ...points) => {
    c.fillStyle = ink
    c.beginPath()
    for (let i = 0; i < points.length; i += 2) c.lineTo(x + points[i], y + points[i + 1])
    c.fill()
  }
  const oval = (ink, dx, dy, w, h, a = 0) => {
    c.fillStyle = ink
    c.beginPath()
    c.ellipse(x + dx, y + dy, w, h, a, 0, 2 * Math.PI)
    c.fill()
  }
  if (setting === 'roman') {
    for (const sign of [-1, 1]) {
      for (let j = 0; j < 7; j++) {
        const t = j * 0.34 - 1.09
        const a = sign * (65 * Math.cos(t) - 16),
          b = -1 - 74 * Math.sin(t)
        oval(trim, a, b, 9, 18, -sign * (0.66 - t))
        oval(trim, a + sign * 16, b + 6, 8, 18, sign * (0.52 + t))
      }
    }
    shape(trim, 0, -29, 14, 0, 0, 29, -14, 0)
  } else if (setting === 'medieval') {
    shape(trim, -55, -64, 55, -64, 52, 20, 0, 70, -52, 20)
    c.fillStyle = field
    c.fillRect(x - 31, y - 35, 62, 49)
    for (const d of [-31, -5, 21]) c.fillRect(x + d, y - 47, 10, 14)
    oval(trim, 0, 2, 10, 11)
    c.fillRect(x - 10, y + 2, 20, 16)
  } else if (setting === 'wild') {
    for (const [offset, drop, scale] of [
      [-44, 22, 0.55],
      [44, 18, 0.61],
      [0, 0, 1]
    ]) {
      for (let k = 0; k < 3; k++) {
        const h = drop + scale * (k * 31 - 74),
          w = scale * (23 + k * 10)
        shape(trim, offset, h, offset + w, h + scale * 56, offset, h + scale * 49, offset - w, h + scale * 56)
      }
      c.fillStyle = trim
      c.fillRect(x + offset - 5 * scale, y + drop + 34 * scale, 10 * scale, 29 * scale)
    }
  } else {
    oval(trim, 0, -30, 38, 38)
    shape(field, -58, 0, -6, -17, 52, 0, 58, 32, -58, 32)
    shape(trim, -80, 50, -29, 6, -9, -10, 13, -10, 37, 15, 80, 50)
    shape(field, -52, 50, -12, 12, 0, 0, 3, 12, -6, 14, -5, 29, -27, 36, -37, 50)
  }
}

// Woven ground, top binding, painted device and a lower fringe. A
// half-width survey replaces the large sponsor texture on these courses.
export function bannerPrint(setting) {
  const palette = {
    roman: ['#962616', '#65202a', '#933826', '#8a2417'],
    medieval: ['#882631', '#173967', '#8c222a', '#235247'],
    wild: ['#253e35', '#31492a', '#6c4223', '#453526'],
    volcanic: ['#582621', '#6f301f', '#7f3a24', '#412d26']
  }
  const trim = setting === 'volcanic' ? '#e7a556' : setting === 'wild' ? '#eed498' : '#edbe58'
  const map = texture(768, 384, (c, w, h) => {
    const width = w / 4
    for (let i = 0; i < 4; i++) {
      const ground = palette[setting][i]
      c.save()
      c.translate(width * i, 0)
      c.fillStyle = ground
      c.fillRect(0, 0, width, h)
      c.fillStyle = trim
      for (const y of [16, 27, 316, 326]) c.fillRect(0, y, width, 4)
      for (const x of [11, 176]) c.fillRect(x, 0, 5, h)
      emblem(c, setting, width * 0.5, setting === 'roman' ? 138 : 161, trim, ground)
      c.fillStyle = trim
      if (setting === 'roman') {
        c.font = 'bold 45px Georgia, serif'
        c.textAlign = 'center'
        c.fillText('SPQR', 96, 284, 145)
        for (let x = 0; x < 192; x += 6) c.fillRect(x, 352, 3.5, 32)
      } else {
        for (let j = 0; j < 3; j++) {
          c.save()
          c.translate(58 + 38 * j, 272)
          c.rotate(Math.PI / 4)
          c.fillRect(-9, -9, 18, 18)
          c.restore()
        }
      }
      for (let x = 0; x < width; x++) {
        const depth = 0.12 + 0.095 * Math.cos(x * 0.137) + 0.028 * Math.sin(x * 0.312)
        c.fillStyle = 'rgba(31,10,8,' + depth + ')'
        c.fillRect(x, 0, 1, h)
      }
      c.fillStyle = '#ffeed019'
      for (let y = 0; y < h; y += 4) c.fillRect(0, y, width, 1)
      c.restore()
    }
  })
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  return map
}
