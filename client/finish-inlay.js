import { DoubleSide, MeshLambertMaterial } from 'three'
import { textureSteps } from './textures.js'

// A Greek key like the border on chariot-race pottery, or the paired
// lozenges of a tiled court. Individual pieces cross the centre of the
// lane under the arch. Neither the stone nor its bedding emits light.
export function* finishInlay(setting, strip) {
  const roman = setting === 'roman'
  const key = [
    '###########',
    '           ',
    '#########  ',
    '        #  ',
    '  ####  #  ',
    '  #     #  ',
    '  #  ####  ',
    '  #        ',
    '  #########',
    '           ',
    '###########'
  ]
  const map = yield* textureSteps(768, 192, function* (c, w, h) {
    let n = 71231
    const random = () => (n = Math.imul(n, 16807) >>> 0) / 4294967296
    c.fillStyle = '#705441'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 44; i++) {
      const x = i % 11
      for (let j = 0; j < 11; j++) {
        const d = Math.abs(x - 5) + Math.abs(j - 5)
        const red = roman ? key[j][x] === '#' : d === 4 || d <= 1 || j === 0 || j === 10
        c.fillStyle = red ? (roman ? '#772819' : '#893b2c') : roman ? '#eed9b1' : '#dbab6e'
        const left = ((i + 0.025 * random()) * w) / 44
        const top = ((j + 0.025 * random()) * h) / 11
        c.fillRect(left, top, 16.7, 16.7)
        c.fillStyle = random() > 0.45 ? '#331e17' : '#ffefd6'
        c.globalAlpha = random() * 0.24
        c.fillRect(left, top, 16.7, 16.7)
        c.globalAlpha = 1
        c.fillStyle = '#fff0bd54'
        c.fillRect(left, top, 16.4, 1.3)
        c.fillStyle = '#2e1a1659'
        c.fillRect(left, top + 14.85, 16.4, 1.85)
      }
    }
    for (let i = 0; i < 5600; i++) {
      if (i % 640 === 0) yield
      c.fillStyle = i % 2 ? '#fff5d22a' : '#230f1454'
      c.fillRect(random() * w, random() * h, 0.5 + random() * 3, random() * 3.5)
    }
  })
  map.repeat.x = 5
  const mat = new MeshLambertMaterial({ name: 'Finish inlay', side: DoubleSide, map })
  strip(mat, -8.62, 8.62, 0.016, 0.016, -0.43, 0.43, 1, 0.43)
}
