import * as T from 'three'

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

// Periodic cubic interpolation. Crossing the edge samples the opposite side
// for all octaves, including the normals derived from the finished relief.
function noiseField(rx, ry, rand) {
  const data = Float32Array.from({ length: rx * ry }, () => rand() * 2 - 1)
  return (u, v) => {
    const x = u * rx,
      y = v * ry
    const i = Math.floor(x),
      j = Math.floor(y)
    const fx = x - i,
      fy = y - j
    const sx = fx * fx * (3 - 2 * fx),
      sy = fy * fy * (3 - 2 * fy)
    const a = i & (rx - 1),
      b = (i + 1) & (rx - 1)
    const c = (j & (ry - 1)) * rx,
      d = ((j + 1) & (ry - 1)) * rx
    return (
      (1 - sy) * ((1 - sx) * data[c + a] + sx * data[c + b]) +
      sy * ((1 - sx) * data[d + a] + sx * data[d + b])
    )
  }
}

function materialMaps(stone) {
  const rand = randomSource(stone ? 0x8fa1 : 0xd8a9)
  const n = 512,
    mask = n - 1
  const heights = new Float32Array(n * n)
  const albedo = new Uint8ClampedArray(n * n * 4),
    normals = new Uint8Array(n * n * 4)
  const warp = noiseField(4, 4, rand),
    clouds = noiseField(8, 8, rand)
  const lamina = noiseField(8, 64, rand),
    fractures = noiseField(16, 8, rand)
  const chips = noiseField(64, 64, rand),
    grain = noiseField(128, 128, rand)
  for (let i = 0; i < n * n; i++) {
    const u = (i & mask) / n,
      v = Math.floor(i / n) / n
    const swell = warp(u, v),
      strata = clouds(u, v)
    const flakes = chips(u, v),
      grit = grain(u, v),
      sand = rand() - 0.5
    const micro = flakes * 0.003 + grit * 0.002
    let luminance, warmth
    if (stone) {
      const y = v + 0.039 * swell + 0.006 * strata + micro
      const bedding = lamina(u, y),
        ripples = lamina(u * 2, y * 3)
      const split = Math.abs(fractures(u + 0.018 * strata + micro * 1.8, y + 0.018 * flakes))
      const crack = Math.max(0, 1 - 16 * split) * Math.max(0, 0.74 + strata)
      const joint = Math.max(0, -bedding - 0.28) * (0.95 + 0.54 * flakes)
      const oxidation =
        Math.max(0, 0.5 - 2.3 * Math.abs(clouds(3 * u + micro + 0.012 * swell, 0.95 * y + 0.05 * v))) *
        Math.max(0, 0.5 + swell)
      const detail = 21 * flakes + 14 * grit + 22 * sand + 18 * ripples
      heights[i] = 0.16 * strata + 0.073 * bedding - 0.36 * joint - 0.2 * crack + 0.003 * detail
      luminance =
        230 + 14 * swell + 11 * strata + 15 * bedding + detail - 88 * crack - 105 * joint - 90 * oxidation
      warmth = 5 + 14 * strata - 5 * grit + 14 * oxidation
    } else {
      const grains = Math.max(0, 0.65 + grit) * Math.max(0, flakes)
      heights[i] = 0.08 * grains + 0.04 * grit + 0.06 * flakes + sand * 0.04
      luminance = 218 + 14 * swell + 15 * strata + 18 * flakes + 15 * grit + 48 * sand - 65 * grains
      warmth = 8 + 13 * swell - 12 * grains
    }
    albedo[4 * i] = luminance
    albedo[4 * i + 1] = luminance - warmth * 0.5
    albedo[4 * i + 2] = luminance - warmth
    albedo[4 * i + 3] = 255
  }
  for (let i = 0; i < n * n; i++) {
    const x = i & mask,
      row = i - x
    const nx = (heights[row + ((x - 1) & mask)] - heights[row + ((x + 1) & mask)]) * 2
    const ny = (heights[(i - n) & (n * n - 1)] - heights[(i + n) & (n * n - 1)]) * 2.5
    const nz = 127 / Math.sqrt(1 + nx * nx + ny * ny)
    normals[4 * i] = 128 + nx * nz
    normals[4 * i + 1] = 128 + ny * nz
    normals[4 * i + 2] = 128 + nz
    normals[4 * i + 3] = 255
  }
  function tile(bytes, colorSpace) {
    const t = new T.DataTexture(bytes, n, n)
    t.colorSpace = colorSpace
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.generateMipmaps = true
    t.minFilter = T.LinearMipmapLinearFilter
    t.magFilter = T.LinearFilter
    t.anisotropy = 4
    t.needsUpdate = true
    return t
  }
  return {
    map: tile(new Uint8Array(albedo.buffer), T.SRGBColorSpace),
    normalMap: tile(normals, T.NoColorSpace)
  }
}

// Local silhouettes at three scales. Fine stems break the cutout edges in
// close views and the densely stippled cores survive trilinear filtering.
function dryland(c, rand) {
  for (let slot = 0; slot < 4; slot++) {
    c.save()
    c.translate(256 + 512 * (slot % 2), 502 + 512 * Math.floor(slot / 2))
    c.beginPath()
    c.rect(-252, -496, 504, 502)
    c.clip()
    const cluster = (x, y, size, tone) => {
      for (let j = 0; j < 100; j++) {
        const a = 6.283 * rand(),
          d = Math.sqrt(rand())
        const dx = d * Math.cos(a) * size,
          dy = d * Math.sin(a) * size * 0.66
        const light = Math.max(0.25, 0.53 + 0.71 * rand() - (0.55 * dy) / size)
        c.fillStyle = 'rgb(' + tone.map(b => light * b).join(',') + ')'
        c.beginPath()
        c.ellipse(x + dx, y + dy, 1 + size * (0.035 + 0.111 * rand()), size * 0.062, rand() * 3.14, 0, 6.283)
        c.fill()
      }
    }
    const line = (x0, y0, x1, y1, w, color) => {
      c.strokeStyle = color
      c.lineWidth = w
      c.beginPath()
      c.moveTo(x0, y0)
      c.quadraticCurveTo(x0 * 0.75 + x1 * 0.25 + 14 * (rand() - 0.5), (y0 + y1) * 0.5, x1, y1)
      c.stroke()
    }
    if (slot === 0 || slot === 1) {
      const tree = slot === 1
      const tint = tree ? [100, 116, 72] : [174, 170, 100]
      for (let i = 0; i < (tree ? 8 : 19); i++) {
        const x = (rand() - 0.5) * 263,
          y = (tree ? -180 : -95) - rand() * 119 + Math.abs(x) * 0.48
        line(0, 0, x, y, tree ? 8 + rand() * 9 : 4, tree ? '#493530' : '#6a4831')
        for (let k = 0; k < (tree ? 13 : 4); k++) {
          const dx = x + 164 * (rand() - 0.5),
            dy = y - 20 - rand() * (tree ? 125 : 175)
          line(x, y, dx, dy, tree ? 4 : 2, tree ? '#492e24' : '#825736')
          cluster(dx, dy, tree ? 21 + rand() * 38 : 14 + rand() * 28, tint)
        }
      }
      if (!tree)
        for (let i = 0; i < 36; i++)
          cluster(370 * (rand() - 0.5), -110 * rand(), 12 + 12 * rand(), [111, 111, 55])
    } else {
      for (let k = 0; k < (slot === 2 ? 5 : 1); k++) {
        const x = slot === 2 ? 310 * (rand() - 0.5) : 0
        for (let i = 0; i < (slot === 2 ? 105 : 54); i++) {
          const a = (rand() - 0.5) * 2.9,
            l = (slot === 2 ? 0.6 : 1) * (240 + 185 * rand())
          const dx = Math.sin(a) * l * 0.64,
            dy = -l * Math.cos(a)
          const w = slot === 2 ? 1 + 5 * rand() : 10 + 22 * rand()
          const grad = c.createLinearGradient(x, 0, x + dx, dy)
          grad.addColorStop(0, slot === 2 ? '#634429' : '#293321')
          grad.addColorStop(0.6, slot === 2 ? '#c49e5d' : rand() < 0.5 ? '#849149' : '#a1a861')
          grad.addColorStop(1, slot === 2 ? '#ffe2a6' : '#e3cb79')
          c.fillStyle = grad
          c.beginPath()
          c.moveTo(x - w / 2, 0)
          c.quadraticCurveTo(x + 0.35 * dx - w, 0.68 * dy, x + dx, dy)
          c.quadraticCurveTo(x + 0.35 * dx + w, 0.68 * dy, x + w / 2, 0)
          c.fill()
        }
      }
    }
    c.restore()
  }
}

// Four strips shared by the portal header, mill, wagons and hazard boards.
// All dimensions are in texels so the border survives when the sign recedes.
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

// Oil and mineral streaks collect around fasteners and the welded edges.
// Reuse the finer grain of the earth map at low relief on painted metal.
function metal(c, rand) {
  const stroke = (color, width, length) => {
    c.fillStyle = color
    const x = 256 * rand(),
      y = 256 * rand()
    for (const dx of [0, -256]) for (const dy of [0, -256]) c.fillRect(x + dx, y + dy, width, length)
  }
  c.fillStyle = '#fff8ee'
  c.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 340; i++) stroke(rand() < 0.5 ? '#5b361815' : '#5036350f', rand() * 4, rand() * 96)
  for (let i = 0; i < 2500; i++)
    stroke(rand() < 0.44 ? '#50210a44' : '#fffffda1', 0.3 + rand() * 2, 0.4 + rand() * 4)
  for (let j = 4; j < 256; j += 128) {
    c.fillStyle = '#54453133'
    c.fillRect(0, j, 256, 1.2)
    c.fillStyle = '#fffffb'
    c.fillRect(0, j + 1.3, 256, 1.1)
    for (let i = 16; i < 256; i += 32) {
      c.fillStyle = '#29140866'
      c.fillRect(i, j + 4, 2.6, 3.3)
      c.fillStyle = '#fff2b7db'
      c.fillRect(i, j + 4, 2.1, 1.4)
    }
  }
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

export function calderaMaterials() {
  const base = { vertexColors: true, side: T.DoubleSide }
  // Matte sandstone stays below the SSR mask in the WebGPU pass.
  const rock = new T.MeshStandardMaterial({ ...base, ...materialMaps(true), roughness: 0.92 })
  const earth = new T.MeshStandardMaterial({ vertexColors: true, ...materialMaps(false), roughness: 0.94 })
  const panel = canvasMap(256, 256, metal)
  panel.wrapS = panel.wrapT = T.RepeatWrapping
  const hardware = new T.MeshStandardMaterial({
    ...base,
    map: panel,
    normalMap: earth.normalMap,
    normalScale: new T.Vector2(0.28, 0.28),
    metalness: 0.22,
    roughness: 0.65
  })
  const brush = new T.MeshBasicMaterial({ ...base, map: canvasMap(1024, 1024, dryland), alphaTest: 0.375 })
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
  return { rock, earth, hardware, brush, print, bulbs, glow }
}
