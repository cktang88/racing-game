import * as T from 'three'
import { penumbra } from './caldera-light.js'

export function randomSource(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

function canvasMap(width, height, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d', { willReadFrequently: true }), randomSource(width + height))
  const t = new T.CanvasTexture(canvas)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function markings(c, rand) {
  const cream = '#ffedbb',
    yellow = '#ffb627',
    orange = '#ed4b24',
    slate = '#16262b'
  const rect = (color, x, y, w, h) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function type(value, x, y, maxWidth, size, color) {
    c.fillStyle = color
    c.font = '900 ' + size + 'px "Barlow Condensed", "Arial Black", sans-serif'
    c.textAlign = 'center'
    c.fillText(value, x, y, maxWidth)
  }
  function stripe(x, y, w, h) {
    c.save()
    c.beginPath()
    c.rect(x, y, w, h)
    c.clip()
    rect(yellow, x, y, w, h)
    for (let i = -h; i < w; i += h * 0.8) {
      c.fillStyle = slate
      c.beginPath()
      c.moveTo(x + i, y)
      c.lineTo(x + i + h * 0.42, y)
      c.lineTo(x + i + h * 0.94, y + h)
      c.lineTo(x + i + h * 0.52, y + h)
      c.fill()
    }
    c.restore()
  }
  function symbol(x, y, scale) {
    c.save()
    c.translate(x, y)
    c.scale(scale, scale)
    for (let i = 0; i < 3; i++) {
      c.fillStyle = i === 2 ? yellow : orange
      c.beginPath()
      c.moveTo(-98, -89 + i * 57)
      c.lineTo(0, -46 + i * 57)
      c.lineTo(98, -89 + i * 57)
      c.lineTo(98, -48 + i * 57)
      c.lineTo(0, -5 + i * 57)
      c.lineTo(-98, -48 + i * 57)
      c.fill()
    }
    c.restore()
  }
  rect(slate, 0, 0, 1024, 1024)
  symbol(124, 125, 0.82)
  type('RED VEIN', 540, 185, 548, 190, cream)
  rect(yellow, 847, 50, 132, 149)
  type('MINE', 913, 151, 110, 84, slate)
  rect(cream, 0, 256, 1024, 256)
  rect(slate, 20, 276, 216, 216)
  symbol(128, 376, 0.84)
  type('RED VEIN', 628, 416, 718, 150, slate)
  type('M I N E R A L S     /     C A L D E R A     0 3', 628, 476, 710, 42, '#9a3320')
  rect('#a22d15', 0, 512, 1024, 256)
  rect(cream, 29, 566, 540, 3)
  type('C I N D E R', 296, 675, 518, 108, cream)
  rect(cream, 29, 706, 540, 3)
  type('08', 831, 709, 295, 186, cream)
  stripe(0, 768, 1024, 256)
  for (let i = 0; i < 3; i++) {
    c.strokeStyle = i === 1 ? slate : cream
    c.lineWidth = 4
    c.strokeRect(9, i * 256 + 9, 1006, 238)
    for (const x of [18, 1006])
      for (const y of [20, 236]) {
        rect('#1a0e11', x - 5, 256 * i + y - 5, 10, 10)
        rect('#aba69d', x - 4, 256 * i + y - 5, 8, 5)
      }
  }
  for (let j = 0; j < 10500; j++)
    rect(rand() < 0.55 ? '#21111429' : '#ffffed1c', rand() * 1024, rand() * 1024, 1 + rand() * 5, rand() * 6)
  for (let j = 0; j < 180; j++) rect('#36181615', rand() * 1024, rand() * 1024, rand() * 18, rand() * 125)
}

function lampHalo(c) {
  const bloom = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [r, a] of [
    [0, 0.9],
    [0.08, 0.63],
    [0.26, 0.24],
    [0.58, 0.075],
    [1, 0]
  ]) {
    bloom.addColorStop(r, 'rgba(255,255,255,' + a + ')')
  }
  c.fillStyle = bloom
  c.fillRect(0, 0, 128, 128)
}

// The colours of the sedimentary beds and machinery are authored as
// vertex tints. The scans supply granular colour changes, relief and wear.
export function calderaMaterials(group, software) {
  const loader = new T.TextureLoader()
  const base = { vertexColors: true, side: T.DoubleSide }
  let pending = 0
  const complete = () => {
    pending--
    if (pending === 0) group.userData.sceneryRevision = 1
  }
  function texture(name, srgb = false, repeat = true) {
    pending++
    const t = loader.load('/caldera/' + name + '.webp', complete, undefined, complete)
    t.name = 'Caldera / ' + name
    if (srgb) t.colorSpace = T.SRGBColorSpace
    if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping
    t.anisotropy = 4
    return t
  }
  function surface(name, depth, roughness = 1, metalness = 0, height = 0) {
    // A software rasterizer spends most of its frame on the many
    // overlapping layers of sandstone. Retain relief, self-occlusion
    // and direct light, without a specular environment lookup per layer.
    const arm = software && name === 'wash' ? null : texture(name + '-arm')
    const options = {
      ...base,
      map: texture(name, true),
      aoMap: arm,
      aoMapIntensity: 0.84
    }
    if (!software || name === 'ochre' || name === 'seam') {
      options.normalMap = texture(name + '-n')
      options.normalScale = new T.Vector2(depth, depth)
    }
    const material = software
      ? new T.MeshLambertMaterial(options)
      : new T.MeshStandardMaterial({ ...options, roughness, metalness, roughnessMap: arm })
    if (software) material.color.setScalar(1.13)
    if (height) {
      material.displacementMap = texture(name + '-h')
      material.displacementScale = height
      material.displacementBias = -height * 0.52
    }
    return material
  }
  const rock = surface('ochre', 0.76, 1, 0, 1.04)
  const fault = surface('seam', 0.53, 1, 0, 1.22)
  const talus = surface('plate', 0.75, 0.98, 0, 0.24)
  const earth = surface('wash', 0.83)
  const hardware = surface('oxide', 0.43, 0.79, 0.36)
  const siding = surface('siding', 0.65, 0.79, 0.34)
  const timber = surface('timber', 0.53)
  const brush = new T.MeshBasicMaterial({ ...base, map: texture('scrub', true, false), alphaTest: 0.32 })
  const dust = new T.MeshBasicMaterial({
    vertexColors: true,
    map: texture('dust', true, false),
    transparent: true,
    depthWrite: false
  })
  const skin = new T.MeshLambertMaterial({ ...base })
  const print = new T.MeshBasicMaterial({ ...base, map: canvasMap(1024, 1024, markings) })
  const bulbs = new T.MeshBasicMaterial({ ...base, toneMapped: false })
  const glow = new T.MeshBasicMaterial({
    ...base,
    map: canvasMap(128, 128, lampHalo),
    toneMapped: false,
    fog: false,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    forceSinglePass: true
  })
  return {
    rock,
    fault,
    talus,
    earth,
    hardware,
    siding,
    timber,
    brush,
    skin,
    dust,
    print,
    bulbs,
    glow,
    umbra: penumbra()
  }
}
