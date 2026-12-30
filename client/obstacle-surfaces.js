import { paintCanvas } from './paint-source.js'
import * as T from 'three'

// One atlas for all four objects. The linear companion packs relief in R,
// perceptual roughness in G and metalness in B. Leave a gutter on each tile.
const size = 1024
const tiles = {
  tread: [0, 0, 1024, 192],
  sidewall: [0, 868, 1024, 66],
  warning: [0, 192, 1024, 96],
  slat: [0, 288, 1024, 126],
  cone: [0, 414, 384, 454],
  drum: [384, 414, 640, 454]
}
const chips = {
  rubber: ['#303038', 211, 0],
  strap: ['#ffc028', 184, 0],
  chrome: ['#e5e2d9', 81, 210],
  iron: ['#545660', 147, 155],
  orange: ['#ff5212', 107, 0],
  red: ['#dc181b', 87, 0],
  amber: ['#ff9f10', 48, 0],
  recess: ['#11111b', 236, 0]
}
Object.keys(chips).forEach((name, i) => {
  tiles[name] = [i * 128, 934, 128, 90]
})

export function paintUV(array, name, u, v) {
  const [x, y, w, h] = tiles[name]
  array.push((x + 5 + u * (w - 10)) / size, 1 - (y + 5 + (1 - v) * (h - 10)) / size)
}

function canvas(w, h) {
  const image = paintCanvas()
  image.width = w
  image.height = h
  return image.getContext('2d', { willReadFrequently: true })
}
function texture(ctx, color = false) {
  const map = new T.CanvasTexture(ctx.canvas)
  if (color) map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  map.minFilter = T.LinearMipmapLinearFilter
  return map
}

function paintTile(c, surface, name, rand, film) {
  const [x, y, w, h] = tiles[name]
  for (const brush of [c, surface]) {
    brush.save()
    brush.translate(x, y)
    brush.beginPath()
    brush.rect(0, 0, w, h)
    brush.clip()
  }
  function fill(color, rough, metal = 0) {
    c.fillStyle = color
    surface.fillStyle = 'rgb(139,' + rough + ',' + metal + ')'
    c.fillRect(0, 0, w, h)
    surface.fillRect(0, 0, w, h)
  }
  function stroke(path, width, color, relief) {
    c.strokeStyle = color
    surface.strokeStyle = relief
    c.lineWidth = surface.lineWidth = width
    c.stroke(path)
    surface.stroke(path)
  }
  if (name === 'tread') {
    fill('#34343a', 180)
    // Each shoulder has a sweeping water channel, a step at the rib, and a
    // thin secondary sipe. Reverse the pattern at the opposing shoulder.
    for (let i = -1; i <= 24; i++) {
      const a = 5 + (i * (w - 10)) / 24
      for (const side of [1, -1]) {
        const vertical = d => (side === 1 ? d : h - d)
        const p = new Path2D()
        p.moveTo(a - 15, vertical(-4))
        p.lineTo(a + 2, vertical(39))
        p.lineTo(a + 8, vertical(46))
        p.lineTo(a + 17, vertical(79))
        stroke(p, 11, '#48464b', '#a7d100')
        stroke(p, 7, '#101117', '#18fb00')
        const sipe = new Path2D()
        sipe.moveTo(a + 14, vertical(22))
        sipe.lineTo(a + 25, vertical(51))
        stroke(sipe, 2, '#16191f', '#49d800')
      }
    }
    for (const d of [43, 82, 110, 149]) {
      const p = new Path2D()
      p.moveTo(0, d)
      p.lineTo(w, d)
      stroke(p, 10, '#424149', '#a4b900')
      stroke(p, 7, '#131419', '#18fc00')
    }
  } else if (name === 'sidewall') {
    fill('#323236', 201)
    for (const brush of [c, surface]) {
      const layer = brush === surface
      brush.font = 'bold 19px monospace'
      brush.fillStyle = layer ? '#a8b300' : '#c6b897'
      for (const start of [15, 530]) {
        brush.fillText('320/710  R18', start, 38)
        brush.fillStyle = layer ? '#a8b300' : '#e2ab34'
        brush.fillText('XR   //   COMPETITION', start + 169, 38)
        brush.fillStyle = layer ? '#a8b300' : '#c6b897'
        for (let i = 0; i < 3; i++) brush.fillRect(start + 425 + 13 * i, 23, 7, 14)
      }
    }
  } else if (name === 'warning' || name === 'slat') {
    const rail = name === 'slat'
    fill(rail ? '#ff4c0e' : '#ffbe12', 133)
    for (const brush of [c, surface]) {
      const metal = brush === surface
      brush.fillStyle = metal ? '#925502' : rail ? '#fffbe9' : '#191822'
      for (let i = 0; i < 8; i++) {
        const left = 5 + (i * (w - 10)) / 8
        const path = new Path2D()
        const step = i < 4 ? 1 : -1
        path.moveTo(left + 7, 0)
        path.lineTo(left + 70, 0)
        path.lineTo(left + 70 + step * 51, h / 2)
        path.lineTo(left + 70, h)
        path.lineTo(left + 7, h)
        path.lineTo(left + 7 + step * 51, h / 2)
        brush.fill(path)
      }
      brush.fillStyle = metal ? '#61af04' : '#241b1c'
      for (const v of [5, h - 17]) brush.fillRect(0, v, w, 12)
      brush.fillStyle = metal ? '#977700' : rail ? '#ffc43c' : '#ffeb98'
      for (const v of [9, h - 13]) brush.fillRect(0, v, w, 4)
    }
    if (rail) {
      // Microprismatic film. Keep the orange/white read at small mip sizes.
      c.fillStyle = film
      c.fillRect(0, 18, w, h - 34)
    }
  } else if (name === 'drum' || name === 'cone') {
    const cone = name === 'cone'
    fill(cone ? '#ff5010' : '#df1520', cone ? 101 : 94)
    for (const [lo, hi] of cone
      ? [
          [0.34, 0.46],
          [0.56, 0.73]
        ]
      : [
          [0.21, 0.37],
          [0.63, 0.79]
        ]) {
      const y = Math.round((1 - hi) * h)
      const height = Math.round((hi - lo) * h)
      c.fillStyle = '#66231b'
      c.fillRect(0, y - 2, w, height + 4)
      c.fillStyle = '#fffef0'
      c.fillRect(0, y, w, height)
      surface.fillStyle = '#af5200'
      surface.fillRect(0, y, w, height)
      c.fillStyle = film
      c.fillRect(0, y, w, height)
      c.fillStyle = '#37252a55'
      c.fillRect(w * 0.19, y, 2, height)
      c.fillRect(w * 0.79, y, 2, height)
    }
    if (!cone) {
      c.fillStyle = '#76151e'
      c.fillRect(272, 205, 96, 48)
      c.fillStyle = '#ffca79'
      c.font = 'bold 13px monospace'
      c.fillText('TRACK   04', 279, 221)
      for (let i = 0; i < 69; i += 3) c.fillRect(281 + i, 227, 1 + rand() * 2, 16)
      c.fillStyle = '#ffde9b'
      c.fillRect(354, 227, 5, 16)
    }
    // Road dust and the baked occlusion from the moulded foot.
    const dust = c.createLinearGradient(0, h * 0.64, 0, h)
    dust.addColorStop(0, '#351f1200')
    dust.addColorStop(0.73, '#511f1755')
    dust.addColorStop(1, '#130e17c8')
    c.fillStyle = dust
    c.fillRect(0, 0, w, h)
  } else {
    fill(...chips[name])
    if (name === 'strap') {
      for (let v = 0; v < h; v += 4) {
        c.fillStyle = '#40221133'
        surface.fillStyle = '#71e300'
        c.fillRect(0, v, w, 1)
        surface.fillRect(0, v, w, 1)
      }
      for (const u of [12, w - 15]) {
        c.fillStyle = '#251f1e'
        c.fillRect(u, 0, 3, h)
      }
    }
  }
  // Broken scrape marks, varying their angle and exposing the material below.
  for (let j = 0; j < (w * h) / 1250; j++) {
    const x = rand() * w,
      y = rand() * h
    const pale = rand() > 0.72
    const p = new Path2D()
    p.moveTo(x, y)
    p.lineTo(x + rand() * 36, y + rand() * 7 - 3.5)
    stroke(p, 0.5 + rand() * 2, pale ? '#d7c2ae5a' : '#1b14223d', '#6fd801')
  }
  c.restore()
  surface.restore()
}

let previous
function* atlasImages() {
  const existing = previous?.deref()
  if (existing) return existing
  const paint = canvas(size, size),
    packed = canvas(size, size)
  let seed = 119
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const dots = canvas(10, 10)
  dots.fillStyle = '#31536926'
  for (let i = 0; i < 4; i++) dots.fillRect((i % 2) * 5 + (i > 1 ? 2 : 0), i > 1 ? 5 : 0, 2, 2)
  const film = paint.createPattern(dots.canvas, 'repeat')
  for (const name of Object.keys(tiles)) {
    paintTile(paint, packed, name, rand, film)
    yield
  }
  // Tile micro-grain. Reading back two full resolution GPU canvases just
  // to perturb each channel costs more than drawing this small pattern.
  const grain = canvas(128, 128)
  const image = grain.createImageData(128, 128)
  for (let i = 0; i < image.data.length; i += 4) {
    const light = rand() > 0.5 ? 255 : 0
    image.data[i] = image.data[i + 1] = image.data[i + 2] = light
    image.data[i + 3] = rand() * 11
  }
  grain.putImageData(image, 0, 0)
  for (const c of [paint, packed]) {
    yield
    c.fillStyle = c.createPattern(grain.canvas, 'repeat')
    c.fillRect(0, 0, size, size)
  }
  // Restrict the low-light visibility boost to reflective tape and markers.
  yield
  const retro = canvas(size / 2, size / 2)
  retro.scale(0.5, 0.5)
  for (const name of ['slat', 'warning', 'amber', 'strap', 'cone', 'drum']) {
    const [x, y, w, h] = tiles[name]
    const bands =
      name === 'cone'
        ? [
            [0.34, 0.46],
            [0.56, 0.73]
          ]
        : name === 'drum'
          ? [
              [0.21, 0.37],
              [0.63, 0.79]
            ]
          : [[0, 1]]
    for (const [a, b] of bands) {
      const top = y + (1 - b) * h,
        height = (b - a) * h
      retro.drawImage(paint.canvas, x, top, w, height, x, top, w, height)
    }
  }
  const images = { paint, packed, retro }
  if (typeof WeakRef !== 'undefined') previous = new WeakRef(images)
  return images
}

export function* surfaceSteps(night) {
  // Share immutable pixels across a grid restart. Every instance owns
  // its Three textures and can be disposed independently.
  const images = yield* atlasImages()
  const { paint, packed, retro } = images
  const reflectors = texture(retro, true)
  const map = texture(paint, true)
  const channels = texture(packed)
  const material = new T.MeshStandardMaterial({
    name: 'Course hardware',
    map,
    roughness: 1,
    roughnessMap: channels,
    metalness: 1,
    metalnessMap: channels,
    bumpMap: channels,
    bumpScale: 0.013,
    vertexColors: true,
    emissive: 0xffffff,
    emissiveMap: reflectors,
    emissiveIntensity: night ? 0.28 : 0.065
  })
  return {
    images,
    material,
    dispose() {
      material.dispose()
      map.dispose()
      channels.dispose()
      reflectors.dispose()
    }
  }
}

// Contact darkness remains visible on the software renderer with its sun
// shadow pass disabled. A wide skirt softens the shapes where they meet tarmac.
export function makeOcclusion(type) {
  const c = canvas(128, 128)
  function patch(x, y, w, h, strength) {
    c.save()
    c.translate(x, y)
    c.scale(w, h)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    for (const [at, alpha] of [
      [0, 0.9],
      [0.42, 0.82],
      [0.59, 0.41],
      [0.78, 0.1],
      [1, 0]
    ])
      g.addColorStop(at, 'rgba(6,7,15,' + alpha * strength + ')')
    c.fillStyle = g
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  if (type === 'break') {
    patch(64, 64, 61, 35, 0.44)
    for (const x of [41, 87]) patch(x, 64, 10, 65, 0.91)
  } else if (type === 'tire' || type === 'cone') {
    patch(64, 64, 61, 61, 0.7)
    for (const x of [48, 80]) for (const y of [48, 80]) patch(x, y, 36, 36, 0.64)
  } else patch(64, 64, 62, 62, 0.85)
  return new T.MeshBasicMaterial({
    name: 'Ground contact',
    map: texture(c, true),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  })
}
