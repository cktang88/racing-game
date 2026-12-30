import { CanvasTexture, MeshStandardMaterial, SRGBColorSpace } from 'three'
import { paintCanvas } from './paint-source.js'

// One 512² matte atlas per setting. Each strip wraps a complete vessel or
// spans one board. Keep a gutter where the smaller mip levels meet.
const oak = 0,
  bark = 1,
  paint = 2,
  flax = 3,
  straw = 4,
  clay = 5,
  wicker = 6,
  hurdle = 7
export function cargoUV(array, strip, u, v) {
  array.push((5 + u * 502) / 512, 1 - (strip * 64 + 5 + (1 - v) * 54) / 512)
}

export function cargoSurface(setting) {
  const canvas = paintCanvas()
  canvas.width = canvas.height = 512
  const c = canvas.getContext('2d')
  const dye = {
    roman: '#a82512',
    medieval: '#a4152e',
    volcanic: '#c02c0e',
    wild: '#b83217',
    beach: '#ac3021'
  }[setting]
  const colours = ['#cc8844', '#522b1b', dye, '#ffedb5', '#edb847', '#ed7e38', '#d39c53', dye]
  for (const [strip, colour] of colours.entries()) {
    c.save()
    c.translate(0, strip * 64)
    c.fillStyle = colour
    c.fillRect(0, 0, 512, 64)
    if (strip === wicker) {
      // Alternate the over/under pass at each upright. The dark scallops
      // stay readable when just a few pixels of the basket are left.
      for (let row = 0; row < 16; row++) {
        c.fillStyle = '#70421e'
        c.fillRect(0, row * 4 + 3, 512, 1)
        for (let x = (row % 2) * 16 - 32; x < 512; x += 32) {
          c.fillStyle = '#985721'
          c.fillRect(x, row * 4, 16, 3)
          c.fillStyle = '#ffcf80'
          c.fillRect(x + 19, row * 4 + 1, 11, 1)
        }
      }
    } else if (strip === hurdle) {
      c.fillStyle = colours[flax]
      for (const y of [6, 54]) c.fillRect(0, y, 512, 4)
      for (let x = 34; x < 512; x += 74) {
        c.beginPath()
        c.moveTo(x - 26, 32)
        c.lineTo(x, 11)
        c.lineTo(x + 26, 32)
        c.lineTo(x, 53)
        c.fill()
      }
    } else if (strip === oak) {
      for (let j = 0; j < 16; j++) {
        const x = Math.round(5 + (j * 502) / 16)
        c.fillStyle = j % 2 ? '#ad5f2333' : '#ffe1a533'
        c.fillRect(x, 0, 31, 64)
        c.fillStyle = '#673a1a'
        c.fillRect(x, 0, 2, 64)
      }
    }
    for (let i = 0; i < 165; i++) {
      c.fillStyle = i % 2 ? '#4c220d30' : '#fff0ae33'
      const x = (i * 311) % 511,
        y = (i * 41) % 56
      if (strip === oak || strip === straw) c.fillRect(x, y / 2, 1 + (i % 4), 9 + (i % 28))
      else c.fillRect(x, y, 3 + (i % 28), 1 + (i % 2))
    }
    c.restore()
  }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  const material = new MeshStandardMaterial({ name: 'Road cargo', map, vertexColors: true, roughness: 0.91 })
  material.userData.roadSetting = setting
  return {
    material,
    dispose() {
      material.dispose()
      map.dispose()
    }
  }
}

function hoop(m, tile, y, r, h = 0.067) {
  const b = y - h * 0.5,
    t = y + h * 0.5
  m.spin(
    tile,
    0,
    0,
    0,
    m.detail
      ? [
          [r - 0.034, b, 0.62],
          [r, b + 0.009],
          [r, t - 0.009],
          [r - 0.034, t, 0.81]
        ]
      : [
          [r, b],
          [r, t]
        ],
    24
  )
}

// Timber or clay segments in the front plane. Retain the same indexed
// batching as the main body, including the normals of the cut ends.
function strut(m, tile, x, y, toX, toY, z, w, d) {
  const first = m.p.length
  const length = Math.hypot(toX - x, toY - y),
    c = (toX - x) / length,
    s = (toY - y) / length
  m.box(tile, 0, 0, 0, length + 0.013, w, d)
  for (let i = first; i < m.p.length; i += 3) {
    for (const v of [m.p, m.n]) {
      const a = v[i],
        b = v[i + 1]
      v[i] = c * a - s * b
      v[i + 1] = s * a + c * b
    }
    m.p[i] += (x + toX) * 0.5
    m.p[i + 1] += (y + toY) * 0.5
    m.p[i + 2] += z
  }
}

// Bound stalks tied high, with the heads folding out above the binding.
// Compare the stooks near King's Somborne, Geograph image 889992.
function sheaf(m) {
  m.spin(
    straw,
    0,
    0,
    0,
    [
      [0, 0, 0.37],
      [0.269, 0, 0.69],
      [0.215, 0.29],
      [0.095, 0.47],
      [0.095, 0.55],
      [0.18, 0.715],
      [0.148, 0.782],
      [0.042, 0.84],
      [0, 0.813, 0.69]
    ],
    20
  )
  // The cloth repeats the hurdle lozenges. Leave an obvious waist
  // between the splayed blades and the heads, even at the far LOD.
  m.spin(
    hurdle,
    0,
    0,
    0,
    [
      [0.246, 0.158],
      [0.221, 0.29],
      [0.144, 0.404]
    ],
    20
  )
  hoop(m, flax, 0.484, 0.116, 0.077)
  hoop(m, bark, 0.548, 0.112, 0.046)
  if (m.detail) {
    for (let j = 0; j < 17; j++) {
      const x = 0.222 * Math.sin(j * 2.4),
        z = 0.101 * Math.cos(j * 2.4)
      strut(m, j % 3 ? straw : flax, x * 0.31, 0.593, x, 0.75 + 0.06 * Math.sin(j * 2.7), z, 0.019, 0.017)
    }
  }
}

// Dressel 20 from Monte Testaccio (Commons, Tituli picti dressel.jpg).
// The globular oil jar has two short handles and a pointed toe supported
// by a timber cradle. A band of pale slip marks the shoulder.
function amphora(m) {
  m.spin(
    clay,
    0,
    0,
    0,
    [
      [0, 0.02, 0.3],
      [0.31, 0.16, 0.6],
      [0.423, 0.31],
      [0.465, 0.52],
      [0.437, 0.7],
      [0.344, 0.837],
      [0.134, 0.95],
      [0.119, 1.043],
      [0.156, 1.056],
      [0.147, 1.1],
      [0.09, 1.1, 0.72],
      [0.089, 1.015, 0.26],
      [0, 0.97, 0.06]
    ],
    26
  )
  m.spin(
    oak,
    0,
    0,
    0,
    [
      [0, 0, 0.31],
      [0.495, 0, 0.62],
      [0.495, 0.12],
      [0.431, 0.22],
      [0.3, 0.22, 0.54]
    ],
    24
  )
  hoop(m, bark, 0.086, 0.507, 0.068)
  m.spin(
    flax,
    0,
    0,
    0,
    [
      [0.465, 0.556],
      [0.447, 0.691]
    ],
    26
  )
  hoop(m, paint, 0.502, 0.47, 0.062)
  for (const side of [-1, 1]) {
    strut(m, clay, side * 0.107, 0.99, side * 0.321, 1.003, 0, 0.057, 0.09)
    strut(m, clay, side * 0.321, 1.003, side * 0.39, 0.925, 0, 0.064, 0.093)
    strut(m, clay, side * 0.39, 0.925, side * 0.355, 0.793, 0, 0.066, 0.09)
  }
}

// The merchant's hooped cask in Bellfort has a bilged body and recessed
// head. The darker bindings are split wood, with pale bands at the chimes.
function cask(m) {
  m.spin(
    oak,
    0,
    0,
    0,
    [
      [0, 0, 0.36],
      [0.397, 0, 0.52],
      [0.436, 0.14],
      [0.483, 0.4],
      [0.485, 0.64],
      [0.445, 0.93],
      [0.405, 1.1],
      [0.366, 1.1],
      [0.361, 1.053, 0.64]
    ],
    24
  )
  m.lid(oak, 1.055, 0.37)
  for (const y of [0.09, 0.98]) hoop(m, bark, y, 0.458)
  for (const y of [0.26, 0.818]) hoop(m, flax, y, 0.482, 0.089)
  hoop(m, paint, 0.53, 0.499, 0.24)
  if (m.detail) {
    for (const y of [0.39, 0.673]) hoop(m, bark, y, 0.502, 0.044)
    m.box(bark, 0, 0.53, 0.5, 0.103, 0.099, 0.058, 0.014)
  }
}

// Earth-filled willow baskets, like the open cylinders with protruding
// uprights in the engraving Sixteenth Century Cannon2.jpg (Commons).
function baskets(m) {
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const x = a * 0.527,
        z = b * 0.527
      m.spin(
        wicker,
        x,
        0,
        z,
        [
          [0.448, 0, 0.48, 0],
          [0.512, 0.14, 1, 0.102],
          [0.526, 0.76, 1, 0.554],
          [0.5, 1.36, 1, 0.97],
          [0.446, 1.36, 1, 1],
          [0.438, 1.288, 0.64, 0.94]
        ],
        16
      )
      m.spin(
        bark,
        x,
        0,
        z,
        [
          [0.45, 1.29, 0.78],
          [0, 1.31]
        ],
        16
      )
      for (const y of [0.27, 1.066]) {
        m.spin(
          paint,
          x,
          0,
          z,
          [
            [0.529, y],
            [0.529, y + 0.17]
          ],
          16
        )
      }
      for (let i = 0; i < 8; i += m.detail ? 1 : 2) {
        const angle = (i * Math.PI) / 4
        m.box(bark, x + 0.473 * Math.cos(angle), 1.35, z + 0.473 * Math.sin(angle), 0.053, 0.2, 0.053)
      }
    }
  for (const x of [-0.527, 0.527]) {
    for (const side of [-1, 1]) {
      const z = 1.047 * side
      strut(m, flax, x - 0.252, 0.374, x + 0.252, 1.14, z, 0.114, 0.045)
      strut(m, flax, x + 0.252, 0.374, x - 0.252, 1.14, z, 0.114, 0.049)
      if (m.detail)
        for (const dx of [-0.229, 0.229])
          for (const y of [0.403, 1.112]) m.box(bark, x + dx, y, 1.018 * side, 0.054, 0.054, 0.16)
    }
  }
}

function slat(rail, y, i) {
  rail.box(i === 1 ? hurdle : bark, 0, y, 0.065, 2.38, 0.262, 0.099, 0.012, 0, i === 1 ? 1 : 4.5)
  if (rail.detail)
    for (const side of [-1, 1]) {
      rail.box(bark, side * 0.87, y, 0.116, 0.123, 0.264, 0.022)
      rail.box(flax, side * 0.87, y, 0.129, 0.087, 0.266, 0.018)
    }
}

function foot(leg, x) {
  leg.box(bark, x, 0.54, -0.039, 0.127, 1.077, 0.113, 0.009)
  leg.box(oak, x, 0.052, 0, 0.26, 0.104, 0.76, 0.013)
  leg.box(paint, x, 0.152, -0.027, 0.189, 0.096, 0.163)
  if (leg.detail) leg.box(oak, x, 0.253, -0.168, 0.073, 0.454, 0.071, 0, 0.63)
}

export function cargoModels(setting, barricade) {
  return {
    cone: sheaf,
    barrel: setting === 'roman' ? amphora : cask,
    tire: baskets,
    break: (body, pieces) => barricade(body, pieces, slat, foot)
  }
}
