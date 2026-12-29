import { texture } from './textures.js'

// One mipmapped sheet per paddock. Every island has a white gutter so
// the lettering cannot bleed onto the faces or sleeves in the next row.
export const uv = (tile, x = 0.5, y = 0.5) => [
  ((tile % 4) + 0.024 + x * 0.952) / 4,
  1 - (Math.floor(tile / 4) + 0.024 + y * 0.952) / 2
]
export const panel = (tile, x = 0, y = 0, width = 1, height = 1) => [
  ...uv(tile, x, y + height),
  ...uv(tile, x + width, y + height),
  ...uv(tile, x + width, y),
  ...uv(tile, x, y)
]

export function prints({ id, name }) {
  return texture(1024, 512, ctx => {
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
      ctx.translate((n % 4) * 256 + 6, (n >> 2) * 256 + 6)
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
    function chevron(x, y, size, color) {
      const d = size
      shape(
        color,
        x,
        y,
        x + d * 0.39,
        y,
        x + d * 0.82,
        y + d * 0.5,
        x + d * 0.39,
        y + d,
        x,
        y + d,
        x + d * 0.43,
        y + d * 0.5
      )
    }
    function wash(hex, x, y, w, h, amount) {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(w, h)
      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
      gradient.addColorStop(0, hex)
      gradient.addColorStop(1, hex + '00')
      ctx.globalAlpha = amount
      fill(gradient, -1, -1, 2, 2)
      ctx.restore()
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
    fill('#fff', 0, 0, 1024, 512)
    for (let n = 0; n < 2; n++) {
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
    tile(3)
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) if ((i + j) % 2) fill(ink, i * 32, j * 32, 32, 32)
    // A knitted jersey seen wrapped all the way around a torso.
    tile(4)
    for (let x = 0; x < 256; x++) {
      const a = 0.064 + 0.037 * sin(x * 0.21) + 0.027 * sin(x * 0.47)
      fill('rgba(12,18,24,' + a + ')', x, 0, 1, 256)
    }
    for (const x of [0, 177])
      for (let i = 0; i < 3; i++)
        shape(ink, x + i * 18, 6, x + i * 18 + 10, 6, x + i * 18 + 34, 256, x + i * 18 + 22, 256)
    shape('#f5f5f5', 77, 0, 182, 0, 152, 70, 101, 70)
    shape(ink, 101, 0, 154, 0, 128, 42)
    chevron(107, 90, 57, ink)
    chevron(132, 90, 57, ink)
    for (const y of [166, 190, 210]) {
      shape('rgba(28,21,42,.13)', 68, y - 9, 133, y + 12, 170, y, 131, y + 17)
      shape('rgba(255,255,255,.39)', 68, y - 10, 133, y + 12, 170, y, 146, y + 8)
    }
    for (const side of [-1, 1]) {
      wash('#101114', 128 + side * 53, 80, 15, 72, 0.3)
      wash('#455163', 128 + side * 37, 204, 42, 34, 0.24)
      shape(ink, 128 + side * 46, 12, 128 + side * 70, 64, 128 + side * 58, 72)
    }
    fill(ink, 0, 236, 256, 6)
    // A contrasting cut with broad racing bands and stitched shoulders.
    tile(7)
    shape(ink, 65, 19, 104, 12, 200, 212, 185, 244)
    shape(ink, 115, 5, 125, 5, 208, 181, 205, 202)
    wash('#182c36', 71, 112, 31, 103, 0.21)
    wash('#182c36', 191, 112, 27, 103, 0.22)
    fill(ink, 0, 224, 256, 3)
    for (let y = 232; y < 250; y += 7) fill(ink, 0, y, 256, 3)
    for (let k = 0; k < 5; k++) {
      const y = 91 + k * 17
      shape('rgba(232,236,246,.28)', 47, y, 141, y + 12, 208, y + 3, 138, y + 17)
    }
    // Soft eye sockets, brows, smile, ears and beard shadows. The temple
    // stays neutral so a head turned down-track doesn't reveal a seam.
    for (let frame = 5; frame < 7; frame++) {
      tile(frame)
      for (let side of [-1, 1]) {
        const mid = 128 + side * 20
        wash('#7d5742', mid, 105, 22, 38, 0.64)
        wash('#dca17f', mid + side * 12, 151, 22, 45, 0.4)
        wash('#552719', 128 + side * 59, 150, 15, 120, 0.28)
        shape(
          '#422926',
          mid - side * 13,
          99,
          mid - side * 8,
          90,
          mid + side * 6,
          87,
          mid + side * 16,
          93,
          mid + side * 4,
          93
        )
        oval('#976654', mid, 111, 12, 8)
        oval('#fff', mid, 111, 10, 5.8)
        oval('#251723', mid, 111, 4.1, 6.3)
        shape(
          '#3b262a',
          mid - side * 10,
          111,
          mid - side * 5,
          104,
          mid + side * 9,
          104,
          mid + side * 13,
          109,
          mid - side * 3,
          107
        )
        oval('#fff', mid - 1, 108, 1.4, 1.3)
        oval('#b58567', 128 + side * 54, 139, 5.3, 29, 0.1 * side)
        oval('#6c402e', 128 + side * 54, 136, 3, 11)
        shape('#eccfba', 128 + side * 16, 162, 128 + side * 23, 182, 128 + side * 16, 170)
        wash('#512716', 128 + side * 8, 143, 8, 26, 0.32)
        oval('#8e5943', 128 + side * 5, 155, 3.1, 2.6)
      }
      wash('#642f1c', 128, 160, 13, 9, 0.27)
      wash('#ffffff', 128, 143, 6, 19, 0.5)
      wash('#724433', 128, 195, 34, 14, 0.27)
      if (frame === 6) {
        wash('#522f1d', 128, 219, 53, 46, 0.48)
        shape(
          '#d4c0b4',
          87,
          150,
          104,
          186,
          116,
          177,
          139,
          177,
          154,
          186,
          168,
          151,
          154,
          227,
          129,
          256,
          104,
          226
        )
        shape(
          '#463932',
          87,
          111,
          116,
          108,
          128,
          114,
          139,
          108,
          169,
          111,
          165,
          138,
          141,
          139,
          128,
          122,
          114,
          139,
          92,
          138
        )
        for (const x of [97, 145]) oval('#84919b', x, 115, 8, 3, -0.19)
      }
      shape('#9b5245', 110, 176, 122, 173, 128, 175, 134, 173, 146, 176, 136, 191, 121, 191)
      shape('#482521', 109, 175, 120, 177, 136, 177, 147, 175, 136, 187, 120, 187)
      if (frame === 5) {
        oval('#572e2c', 128, 184, 11, 8.7)
        oval('#f9f8f1', 128, 179, 13, 3)
      }
      wash('#fdf6ec', 128, 196, 11, 4, 0.56)
    }
  })
}
