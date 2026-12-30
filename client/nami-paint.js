import { paintCanvas } from './paint-source.js'
import { finishBuild } from './build-steps.js'
import * as T from 'three'
import { signHeight, signSheet, type } from './nami-graphics.js'

// Reuse finished pixels on a quick rematch. Each stage still owns its
// texture wrapper. The browser can collect the atlas after unloading Nami.
const signs = new WeakMap()
function* sheet(w, h, draw, repeat = false) {
  const previous = draw === signSheet && signs.get(globalThis.document ?? globalThis)?.deref()
  const canvas = previous || paintCanvas()
  if (!previous) {
    canvas.width = w
    canvas.height = h
    let seed = 77421
    const steps = draw(
      canvas.getContext('2d', { willReadFrequently: true }),
      () => (seed = (seed * 16807) % 2147483647) / 2147483647
    )
    if (steps) yield* steps
    if (draw === signSheet && typeof WeakRef !== 'undefined') signs.set(globalThis.document ?? globalThis, new WeakRef(canvas))
    yield
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  if (repeat) map.wrapS = map.wrapT = T.RepeatWrapping
  return map
}
function rect(c, color, x, y, w, h) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}
function gradient(c, x, y, w, h, colors, side = false) {
  const g = c.createLinearGradient(x, y, x + (side ? w : 0), y + (side ? 0 : h))
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  rect(c, g, x, y, w, h)
}
function grain(c, rand) {
  rect(c, '#e6ebff', 0, 0, 256, 256)
  for (let i = 0; i < 8500; i++)
    rect(c, i % 2 ? '#2013241a' : '#fff8f541', rand() * 256, rand() * 256, 1.6, rand() * 4 + 0.3)
  for (let i = 0; i < 65; i++) rect(c, '#29366011', rand() * 256, rand() * 256, 0.9, rand() * 140)
  for (let i = 0; i < 4; i++) {
    rect(c, '#4e669129', i * 64, 0, 1, 256)
    rect(c, '#ffffff61', i * 64 + 1, 0, 1, 256)
  }
}

// Commercial towers get broad bands of glass. The illuminated ceiling
// is continuous across several bays. Keep service floors nearly black
// and leave cold monitor light in a few rooms after closing.
function offices(c, rand) {
  const palettes = [
    ['#ffdeb0', '#eb914e', '#503030'],
    ['#bbd9fb', '#6c81ba', '#1f2a43'],
    ['#efefe2', '#98c8d7', '#25404f']
  ]
  for (let j = 0; j < 8; j++) {
    const y = j * 64
    const [ceiling, wall, shadow] = palettes[(j * 7 + Math.floor(rand() * 3)) % 3]
    const deck = j === 2 || j === 6
    const focus = rand() * 0.52 + 0.21
    const blind = rand() > 0.46
    let lit = false
    gradient(c, 0, y, 1024, 64, ['#182335', '#28334b', '#172337', '#0d1424'])
    for (let i = 0; i < 16; i++) {
      const x = i * 64
      if (!i || rand() > 0.43) lit = rand() < focus && !deck
      if (deck) {
        gradient(c, x, y + 4, 64, 49, ['#0a101b', '#212d45', '#293961'])
        for (let k = 0; k < 7; k++) rect(c, '#111827', x, y + 4 + k * 7, 64, 4)
        if (i % 5 === j % 4) rect(c, '#fff7bd', x + 18, y + 9, 29, 2)
      } else {
        const cool = rand() > 0.5 ? '#0f1c2a' : '#132039'
        gradient(c, x, y + 3, 64, 54, lit ? [ceiling, wall, shadow] : [cool, '#111833', '#294069'])
        if (lit) {
          gradient(c, x, y + 6, 64, 16, [ceiling, wall])
          rect(c, '#fffff6', x + 5, y + 7, 54, 4)
          rect(c, '#fffff6', x + 12, y + 17, 42, 2)
          rect(c, 'rgba(8,10,18,' + rand() * 0.47 + ')', x, y + 3, 64, 53)
        } else if (rand() > 0.64) rect(c, '#79a2bc', x + 13, y + 38, 10, 3)
        if (rand() > 0.5) rect(c, '#1017328f', x + 14 + rand() * 25, y + 11, 5, 44)
        for (let k = 0; k < 3; k++) {
          const u = x + rand() * 45
          const h = 10 + rand() * 16
          rect(c, '#102039b0', u, y + 56 - h, 11 + rand() * 9, h)
          rect(c, '#121934c9', u - 2, y + 50, 21, 6)
        }
        const h = blind ? 11 + rand() * 17 : rand() * 8
        rect(c, '#11172c73', x + 1, y + 3, 62, h)
        for (let k = 5; k < h; k += 4) rect(c, '#111b315a', x + 1, y + k, 62, 2)
      }
      rect(c, '#071423', x, y + 1, 3, 56)
      rect(c, '#3b4f6c', x + 3, y + 1, 1, 56)
      rect(c, '#071423', x, y + 56, 64, 3)
      rect(c, '#475d7a', x, y + 59, 64, 1)
    }
    const r = rand() * 730
    gradient(c, r, y, 260, 56, ['#baddef00', '#c0d5ff1f', '#8cb5ef00'], true)
  }
}

function city(c, rand) {
  offices(c, rand)
  const palette = [
    ['#b5e9ff', '#51758f'],
    ['#fffadf', '#b4a582'],
    ['#ffd4a3', '#b76939'],
    ['#ffe899', '#8e5139'],
    ['#84b6ef', '#31528c']
  ]
  // The lower half holds eight floors of flats. Corridors have mixed colour temperatures,
  // drawn curtains, reflected ceiling strips, furniture and balcony rails.
  for (let j = 8; j < 16; j++) {
    const tint = rand(),
      lit = rand() * 0.6 + 0.22
    const pick = () => palette[Math.floor(rand() * palette.length)]
    const warm = pick()
    for (let i = 0; i < 16; i++) {
      const x = i * 64,
        y = j * 64
      const [a, b] = rand() > 0.46 ? warm : pick()
      gradient(c, x, y, 64, 64, ['#0d1527', '#536176', '#232a42'])
      const open = rand() < lit
      const night = rand() > 0.42 ? '#12213d' : '#162848'
      const color = open ? a : night
      gradient(c, x + 3, y + 4, 58, 48, [open ? b : '#0b1526', color, open ? b : '#325178'])
      rect(c, open ? '#fffff6' : '#79ceff39', x + 14, y + 11, 30, 3)
      const curtain = rand() * 0.54 * 55
      rect(c, open ? '#35273581' : '#0d143281', x + 4, y + 5, curtain, 46)
      for (let k = 4; k < curtain; k += 4) rect(c, '#110c321f', x + k, y + 5, 2, 44)
      if (rand() > 0.34) {
        for (let k = 0; k < 3; k++)
          rect(c, '#070f20ad', x + 6 + rand() * 31, y + 35 + rand() * 10, rand() * 19 + 6, 14)
      }
      rect(c, '#ffffff24', x + 5, y + 6, 1, 40)
      rect(c, '#121a28', x + 32, y + 4, 3, 49)
      rect(c, '#202b40', x + 3, y + 52, 59, 6)
      if (tint > 0.44) {
        rect(c, '#151d2cc0', x, y + 38, 64, 4)
        for (let k = 0; k < 64; k += 8) rect(c, '#0f1b34cc', x + k, y + 40, 2, 13)
      }
      rect(c, '#354966', x, y + 58, 64, 2)
      rect(c, '#0b1426', x, y + 60, 64, 4)
    }
  }
}
function* shop(c, rand) {
  const wood = '#3b2530',
    steel = '#2d3e55',
    trim = '#0b1728'
  function ellipse(color, x, y, w, h) {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    c.fill()
  }
  function tube(x, y, w, color) {
    c.shadowBlur = 23
    c.shadowColor = color
    rect(c, color, x, y, w, 8)
    rect(c, '#fffbd9', x + 3, y + 2, w - 6, 4)
    c.shadowBlur = 0
  }
  for (let i = 0; i < 4; i++) {
    yield
    c.save()
    c.translate(512 * (i % 2), Math.floor(i / 2) * 512)
    c.beginPath()
    c.rect(0, 0, 512, 512)
    c.clip()
    rect(c, trim, 0, 0, 512, 512)
    if (i === 0) {
      // Open kitchen, counter, lacquered bowls and fabric noren.
      gradient(c, 14, 4, 484, 483, ['#543e39', '#ffb264', '#482a22'])
      for (let k = 0; k < 20; k++) rect(c, '#5f342942', 23 * k + 32, 5, 4, 380)
      for (let j = 0; j < 2; j++) {
        for (let k = 0; k < 14; k++) {
          const x = 93 + k * 24,
            y = 192 + j * 49,
            h = rand() * 14 + 20
          const paint = ['#8c532d', '#4f6f65', '#9f3831', '#704230'][k % 4]
          rect(c, paint, x, y - h, 13, h)
          rect(c, paint, x + 4, y - h - 10, 6, 14)
          rect(c, '#ffef9e', x + 2, y - 16, 10, 10)
        }
        rect(c, wood, 65, 192 + j * 49, 370, 9)
      }
      rect(c, wood, 18, 318, 476, 147)
      gradient(c, 14, 292, 484, 41, ['#ffe39a', '#e89a53', '#99503a'])
      for (let k = 0; k < 4; k++) {
        const x = 86 + k * 114
        ellipse(wood, x, 294, 25, 8)
        ellipse('#feebca', x, 286, 29, 16)
        ellipse('#b6502e', x, 278, 31, 6)
        rect(c, steel, x - 7, 386, 14, 70)
        ellipse(trim, x, 451, 24, 9)
        ellipse('#90362b', x, 389, 38, 11)
        ellipse('#dd6047', x, 382, 38, 9)
      }
      for (let k = 0; k < 4; k++) {
        const x = 20 + k * 119
        gradient(c, x, 0, 115, 124, ['#73212f', '#c23e38', '#aa483a'])
        rect(c, '#ffefa9', x, 112, 115, 3)
        type(c, '波浜食堂'[k], x + 56, 66, 73, '#ffefc7', 90, true)
      }
      for (const x of [49, 462]) {
        ellipse('#f06431', x, 189, 31, 55)
        type(c, '鮨', x, 190, 39, '#4d1f22', 59, true)
      }
    } else if (i === 1) {
      // Wet roller shutter with two self-service drink machines.
      gradient(c, 6, 0, 500, 480, [trim, '#768096', '#25415d'])
      for (let j = 0; j < 26; j++) {
        rect(c, '#0e182f87', 9, 13 + j * 18, 499, 3)
        rect(c, '#b0b1b565', 9, 17 + j * 18, 499, 2)
      }
      type(c, 'NAMI', 373, 212, 71, '#d1e1ee67', 230)
      for (let k = 0; k < 2; k++) {
        const x = 29 + k * 121
        rect(c, k === 0 ? '#cb3746' : '#436cad', x, 205, 117, 261)
        rect(c, '#cfebea', x + 6, 218, 105, 122)
        tube(x + 9, 212, 99, '#8afffe')
        for (let j = 0; j < 3; j++) {
          const y = 235 + 36 * j
          for (let n = 0; n < 6; n++) {
            rect(c, ['#e1643b', '#388f8c', '#941533', '#f5c358'][(n + j * k) % 4], x + 12 + n * 16, y, 11, 19)
            rect(c, '#ffffe6', x + 12 + n * 16, y + 8, 11, 4)
          }
          rect(c, steel, x + 9, y + 22, 98, 7)
        }
        rect(c, trim, x + 16, 418, 85, 26)
        rect(c, trim, x + 81, 353, 28, 48)
        type(c, '波', x + 43, 376, 43, '#f8efe6', 49)
      }
      rect(c, trim, 0, 6, 512, 85)
      type(c, '青 空 電 気', 256, 46, 55, '#a1efff', 440)
      tube(18, 99, 476, '#aff4fc')
    } else if (i === 2) {
      // A listening booth, record sleeves and a recessed glass entry.
      gradient(c, 13, 24, 486, 437, ['#291e50', '#a53173', '#221d45'])
      for (let k = 0; k < 26; k++) rect(c, '#1d1a32a5', 13 + k * 18, 100, 6, 316)
      for (let j = 0; j < 2; j++)
        for (let k = 0; k < 3; k++) {
          const x = 43 + k * 108,
            y = 129 + j * 114
          rect(c, ['#f86448', '#38e0cd', '#8066e1', '#fad682'][(k + j) % 4], x, y, 91, 94)
          ellipse('#19152d', x + 45, y + 43, 36, 36)
          ellipse('#ef9470', x + 45, y + 43, 11, 11)
        }
      rect(c, steel, 353, 81, 132, 381)
      rect(c, '#18243d', 368, 97, 102, 339)
      rect(c, '#a7e0ff', 452, 237, 7, 68)
      for (const y of [53, 359]) tube(20, y, 308, '#fd529e')
      for (const y of [116, 128, 140, 152]) tube(385, y, 68, '#27eaff')
      type(c, 'STEREO', 174, 90, 53, '#efffff', 286)
      type(c, '84.7', 174, 405, 71, '#ffecaa', 281)
    } else {
      // Oiled cedar slats and soft light behind rice paper.
      for (let k = 0; k < 4; k++) {
        const x = 7 + k * 125
        gradient(c, x, 25, 117, 437, ['#58393a', '#f59952', '#ffc56f', '#824338'])
        for (let i = 0; i < 6; i++) rect(c, wood, x + 5 + i * 19, 27, 4, 430)
        for (let i = 0; i < 9; i++) rect(c, wood, x, 35 + i * 52, 117, 4)
        rect(c, wood, x, 360, 117, 96)
      }
      rect(c, wood, 22, 14, 466, 82)
      type(c, '海 風 旅 館', 256, 55, 56, '#ffe6b3', 423, true)
      for (const x of [101, 409]) {
        rect(c, wood, x - 3, 90, 6, 47)
        ellipse('#feeec2', x, 173, 41, 52)
        for (let j = 0; j < 13; j++) rect(c, '#98432a53', x - 41, 132 + j * 7, 82, 2)
      }
    }
    for (let n = 0; n < 800; n++) rect(c, '#0910292c', rand() * 510, rand() * 511, 2, 4)
    gradient(c, 0, 0, 512, 512, ['#0809266a', '#27000000', '#05142b4e'])
    c.restore()
  }
}
const boxes = [
  ['#ab341c', '#fe8249', '#571c21', 'NAMI', '波浜海運'],
  ['#1a507c', '#64baf0', '#0c244b', 'KAIGAN', '海岸物流'],
  ['#d5d3bd', '#fffff4', '#737a88', 'HAKUTŌ', '白東運輸'],
  ['#146965', '#67e9b7', '#133446', 'TŌSAI', '東西港運'],
  ['#853029', '#dd6c4c', '#482731', 'NST', '波浜海運'],
  ['#194174', '#77a4cf', '#212641', 'HKU', '海岸物流'],
  ['#b76024', '#ffa34b', '#753312', 'TSC', '東西港運'],
  ['#817978', '#b6c0c2', '#342f3b', 'NCH', '波浜海運']
]
function* cargo(c, rand) {
  for (const [i, [paint, lip, shadow, name, label]] of boxes.entries()) {
    yield
    c.save()
    c.translate(0, i * 128)
    c.scale(1, 0.5)
    const fg = i === 2 ? '#132d58' : '#fffada'
    rect(c, paint, 0, 0, 2048, 256)
    for (const [left, w] of [
      [0, 1536],
      [1536, 512]
    ]) {
      gradient(c, left, 0, w, 256, [shadow, paint, paint, shadow])
      rect(c, lip, left, 3, w, 6)
      rect(c, shadow, left, 241, w, 11)
      for (const x of [left, left + w - 12]) {
        rect(c, shadow, x, 3, 12, 250)
        for (let y = 16; y < 250; y += 32) rect(c, lip, x + 3, y, 5, 4)
      }
    }
    for (let k = 0; k < 52; k++) {
      const x = 14 + k * 29
      rect(c, lip, x, 17, 5, 218)
      rect(c, shadow, x + 5, 15, 10, 219)
      rect(c, paint, x + 8, 17, 7, 213)
    }
    const id = 465871 + i * 37
    if (i < 4) {
      rect(c, paint, 87, 42, 736, 166)
      type(c, name, 462, 126, 176, fg, 677)
      type(c, label, 1028, 126, 76, fg, 368)
    } else {
      // Unbranded hire containers get a small owner plate and wear at the
      // corner castings. Break up stacks with surprisingly little text.
      rect(c, shadow, 58, 32, 216, 90)
      type(c, name, 166, 66, 42, fg, 166)
      type(c, label, 166, 103, 28, fg, 161)
      for (let j = 0; j < 9; j++) rect(c, lip, 825 + 39 * j, 195, 20, 12)
      rect(c, '#bddcdd86', 1058, 47, 92, 61)
      for (let j = 0; j < 3; j++) rect(c, shadow, 1068, 56 + 17 * j, 71, 7)
    }
    type(c, 'NCHU ' + id, 1372, 60, 36, fg, 229)
    type(c, '45 G1', 1335, 111, 34, fg, 149)
    for (let j = 0; j < 4; j++) {
      const x = 1565 + j * 117
      rect(c, shadow, x, 21, 12, 217)
      rect(c, '#b0b7b5', x + 2, 20, 8, 217)
      for (let y = 40; y < 240; y += 64) rect(c, '#4b5962', x - 8, y, 26, 11)
    }
    for (const x of [1791, 1798]) rect(c, shadow, x, 16, 4, 223)
    type(c, 'NCHU ' + id, 1699, 59, 29, fg, 161)
    type(c, 'MAX GROSS', 1862, 149, 17, fg, 111)
    type(c, '32 500 KG', 1862, 174, 17, fg, 108)
    for (const x of [1414, 1730]) {
      c.save()
      c.translate(x, 167)
      c.rotate(0.785)
      rect(c, '#ffc540', -21, -21, 42, 42)
      type(c, '!', 0, 0, 30, shadow, 22)
      c.restore()
    }
    for (let j = 0; j < 620; j++) rect(c, '#41192433', rand() * 2043, rand() * 243, rand() * 6, rand() * 15)
    for (let j = 0; j < 54; j++) rect(c, '#5c220e4f', rand() * 2043, 12, rand() * 6, rand() * 66)
    gradient(c, 0, 0, 2048, 256, ['#04122900', '#18295c0b', '#0311215f'])
    c.restore()
  }
}
function flare(c) {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [stop, color] of [
    [0, '#fff'],
    [0.039, '#ffffffab'],
    [0.16, '#ffffff41'],
    [0.42, '#ffffff16'],
    [1, '#ffffff00']
  ])
    g.addColorStop(stop, color)
  rect(c, g, 0, 0, 128, 128)
}
function reflection(c, rand) {
  // Long soft colour under the lamp, broken into hundreds of separate
  // specular points on the little wave faces. Wrap the ends of each mark.
  gradient(c, 0, 0, 128, 256, ['#ffffff00', '#ffffff0b', '#ffffff00'], true)
  for (let i = 0; i < 640; i++) {
    const y = rand() * 256
    const phase = (y * Math.PI) / 128
    const x = 64 + 11 * Math.sin(phase * 5) + 7 * Math.sin(phase * 17) + 31 * (rand() + rand() - 1)
    const width = Math.min(x - 1, 127 - x, 2 + rand() ** 2 * 21)
    const height = 0.56 + rand() ** 2 * 2.1
    const light = rand() > 0.73 ? '#ffffffd4' : rand() > 0.5 ? '#ffffff61' : '#ffffff2b'
    const stroke = v => gradient(c, x - width, v, 2 * width, height, ['#ffffff00', light, '#ffffff00'], true)
    stroke(y)
    if (y + height > 256) stroke(y - 256)
  }
}
export function harborMaps() {
  return finishBuild(harborMapSteps())
}
export function* harborMapSteps() {
  return {
    grain: yield* sheet(256, 256, grain, true),
    cargo: yield* sheet(2048, 1024, cargo),
    city: yield* sheet(1024, 1024, city, true),
    signs: yield* sheet(2048, signHeight, signSheet),
    shop: yield* sheet(1024, 1024, shop),
    flare: yield* sheet(128, 128, flare),
    reflection: yield* sheet(128, 256, reflection, true)
  }
}
