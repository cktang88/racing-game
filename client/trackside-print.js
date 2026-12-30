import { inWorker } from './paint-source.js'
import { textureSteps, courseTextures } from './textures.js'
import { skinTones } from './faces.js'

// One mipmapped sheet per paddock. Every island has a white gutter so
// the lettering cannot bleed onto the faces or sleeves in the next row.
export const uv = (tile, x = 0.5, y = 0.5) => [
  ((tile < 6 ? tile : 4 + (tile % 2)) + 0.024 + x * 0.952) / 6,
  1 - ((tile < 6 ? 0 : (tile >> 1) - 2) + 0.024 + y * 0.952) / 6
]
export const panel = (tile, x = 0, y = 0, width = 1, height = 1) => [
  ...uv(tile, x, y + height),
  ...uv(tile, x + width, y + height),
  ...uv(tile, x + width, y),
  ...uv(tile, x, y)
]

export function* printSteps(group, { id, name }) {
  const sheet = yield* textureSteps(1536, 1536, function* (ctx) {
    const { sin } = Math
    const night = id === 'nami',
      desert = id === 'caldera',
      pass = id === 'spire',
      roman = id === 'delta',
      period = roman || id === 'vale'
    let seed = 93
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const ink = night ? '#170e39' : desert ? '#2f211c' : roman ? '#58202a' : '#073b58'
    const accent = night ? '#f42679' : desert ? '#ff5614' : period ? '#842028' : pass ? '#10443d' : '#da3c27'
    const trim = night ? '#63fff8' : desert ? '#ffca3f' : period ? '#e1ad54' : pass ? '#b8e356' : '#51e8d5'
    function tile(n, w = 256, h = 256) {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.translate(n * 256 + 6, 6)
      ctx.scale(244 / w, 244 / h)
    }
    function fill(color, ...rect) {
      ctx.fillStyle = color
      ctx.fillRect(...rect)
    }
    function oval(color, x, y, rx, ry, rotation = 0) {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2)
      ctx.fill()
    }
    function shape(color, ...points) {
      ctx.fillStyle = color
      ctx.beginPath()
      for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
      ctx.fill()
    }
    // Embroidered standards at the two period courses. The neighbours
    // repeat the local arms, leaving one clear name on the centre cloth.
    function crest(x) {
      if (roman) {
        for (const sign of [-1, 1]) {
          for (let j = 0; j < 7; j++) {
            const t = j * 0.34 - 1.09
            const a = x + sign * (65 * Math.cos(t) - 16)
            const b = 119 - 74 * sin(t)
            oval(trim, a, b, 9, 18, -sign * (0.66 - t))
            oval(trim, a + sign * 16, b + 6, 8, 18, sign * (0.52 + t))
          }
        }
        shape(trim, x, 91, x + 14, 120, x, 149, x - 14, 120)
      } else {
        shape(trim, x - 55, 56, x + 55, 56, x + 52, 140, x, 190, x - 52, 140)
        fill(accent, x - 31, 85, 62, 49)
        for (const d of [-31, -5, 21]) fill(accent, x + d, 73, 10, 14)
        oval(trim, x, 122, 10, 11)
        fill(trim, x - 10, 122, 20, 16)
      }
    }
    fill('#fff', 0, 0, 1536, 1536)
    for (let n = 0; n < 2; n++) {
      yield
      tile(n, 960, 240)
      const bg = n ? ink : accent
      fill(bg, -10, -2, 980, 244)
      if (period) {
        for (const x of n ? [152, 480, 808] : [78, 882]) crest(x)
        for (const y of [22, 215]) fill(trim, 0, y, 960, 5)
      } else {
        for (let i = 0; i < 5; i++) {
          const x = i * 30 - 42
          shape(i % 2 ? trim : '#fff', x, 0, x + 14, 0, x + 80, 240, x + 66, 240)
          shape(i % 2 ? '#fff' : trim, 960 - x, 0, 946 - x, 0, 880 - x, 240, 894 - x, 240)
        }
      }
      if (!period || !n) {
        ctx.save()
        if (!period) ctx.transform(1, 0, -0.16, 1, 20, 0)
        ctx.textAlign = 'center'
        ctx.font = period ? 'bold 105px Georgia, serif' : '900 115px Barlow, Arial, sans-serif'
        ctx.fillStyle = period ? '#ffe0a1' : '#fff'
        ctx.fillText(n ? 'TURBOLIDO' : name.toUpperCase(), 480, 159, 608)
        ctx.restore()
      }
      for (const y of [4, 235]) fill(trim, 0, y, 960, 2)
      for (let y = 6; y < 235; y += 7) fill('rgba(0,0,0,.09)', 0, y, 960, 1)
      for (let i = 0; i < 700; i++)
        fill('rgba(255,255,255,.12)', rand() * 960, rand() * 240, 1 + rand() * 5, rand() * 1.4)
    }
    yield
    // Brushed steel, sawn pine and marine canvas share one neutral texture.
    tile(2)
    fill('#f1f1f1', 0, 0, 256, 256)
    for (let i = 0; i < 1300; i++) {
      const x = rand() * 256,
        y = rand() * 256
      fill(
        rand() > 0.5 ? 'rgba(40,33,21,.05)' : 'rgba(255,255,255,.20)',
        x,
        y,
        Math.min(256 - x, rand() * (desert ? 110 : 31)),
        rand() * 1.5
      )
    }
    for (const y of [2, 251]) {
      fill('#c0c0c0', 0, y, 256, 2)
      fill('#fff', 0, y + 1, 256, 1)
    }
    yield
    tile(3)
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) if ((i + j) % 2) fill(ink, i * 32, j * 32, 32, 32)
    // The cloth on the two period circuits keeps the natural course of
    // the fabric. Leave the sixth island white for unprinted material.
    tile(4)
    for (let x = 0; x < 256; x++) {
      const a = 0.19 + 0.087 * sin(x * 0.21) + 0.044 * sin(x * 0.47)
      fill('rgba(20,15,10,' + a + ')', x, 0, 1, 256)
    }
    for (let y = 0; y < 256; y += 2) fill('rgba(60,54,26,.07)', 0, y, 256, 1)

    if (period) {
      yield
      ctx.setTransform(1, 0, 0, 1, 1286, 518)
      // Tension folds across the shoulders, vertical pleats below
      // the belt. Keep two fine bands of braid on the leading edge.
      fill('#e9e2d8', 0, 0, 244, 133)
      for (let i = 0; i < 7; i++) {
        const y = i * 15
        for (const [offset, width, colour] of [
          [-4, 8, 'rgba(255,250,239,.24)'],
          [1, 6, 'rgba(84,64,44,.074)'],
          [3, 2, 'rgba(68,47,29,.101)']
        ]) {
          ctx.strokeStyle = colour
          ctx.lineWidth = width
          ctx.beginPath()
          ctx.moveTo(0, y + offset + 7)
          ctx.bezierCurveTo(72, y + offset + 28 + i * 4, 149, y + offset + 61 - i * 3, 244, y + offset + 6)
          ctx.stroke()
        }
      }
      for (let x = 0; x < 244; x++) {
        const fold = x * 0.224 + 0.779 * sin(x * 0.309) + 0.361 * sin(x * 0.59)
        const value = Math.round(222 + 11 * sin(fold) - 25 * Math.max(0, -sin(fold)) ** 4)
        fill('rgb(' + value + ',' + (value - 3) + ',' + (value - 10) + ')', x, 133, 1, 111)
        fill('rgba(70,45,20,.065)', x, 0, 1, rand() * 127)
      }
      fill(roman ? '#84382e' : '#634630', 0, 125, 244, 12)
      for (const y of [8, 13, 126, 134, 229, 234]) fill('#bf8740', 0, y, 244, 2)
      for (let x = 1; x < 244; x += 8) oval('#e5be73', x, 131, 1.5, 1.5)
    }

    yield
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    skinTones.forEach((tone, slot) => {
      fill('#' + tone.toString(16).padStart(6, '0'), (slot % 4) * 256, 256 + (slot >> 2) * 256, 256, 256)
      fill('#61564c', (slot % 4) * 384, 768 + (slot >> 2) * 384, 384, 384)
    })
  })
  yield
  if (inWorker || typeof Image !== 'undefined') {
    const loader = courseTextures(group)
    // The mesh and the two portrait sheets stream independently. A warm
    // skeleton must not reveal a row of unpainted faces on a slow link.
    sheet.userData.wardrobePending = 2
    const patch = (file, y, w, h, x, wardrobe = false) =>
      loader.load(file, map => {
        const ctx = sheet.image.getContext('2d')
        ctx.clearRect(x, y, w, h)
        ctx.drawImage(map.image, x, y, w, h)
        if (wardrobe) sheet.userData.wardrobePending--
        sheet.needsUpdate = true
        map.dispose()
      })
    patch('/faces.webp', 256, 1024, 512, 0, true)
    const clothes = id === 'delta' || id === 'vale' ? '/people/linen.webp' : '/people/gallery.webp'
    patch(clothes, 768, 1536, 768, 0, true)
    if (['delta', 'vale', 'spire', 'caldera'].includes(id)) patch('/caldera/timber.webp', 256, 256, 256, 1024)
    if (id === 'delta') patch('/lido/ashlar.webp', 256, 256, 256, 1280)
    if (id === 'vale') patch('/lido/roof.webp', 512, 256, 256, 1024)
    if (id === 'spire') patch('/caldera/siding.webp', 512, 256, 256, 1024)
  }
  return sheet
}
