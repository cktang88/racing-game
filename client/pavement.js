import { surfaceLoader } from './surface-loader.js'
import { finishBuild } from './build-steps.js'
import { courseKit } from './course-kit.js'
import * as T from 'three'
import { scanPath } from './districts.js'
import { roadWear } from './wear.js'
import { textureSteps } from './textures.js'
import { wetGrainSteps } from './wet-surface.js'

function* paintRoad(c, w, h, track) {
  let seed = 173
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const wet = track.id === 'nami',
    desert = courseKit(track.id) === 'caldera'
  c.fillStyle = wet ? '#1b2230' : desert ? '#485061' : '#585855'
  c.fillRect(0, 0, w, h)
  // Seams from successive resurfacing and different aggregate mixtures.
  for (let i = 0; i < 13; i++) {
    c.fillStyle = i % 2 ? '#100e1c09' : '#d9d8c509'
    c.fillRect(rand() * w, 0, (rand() * 0.2 + 0.015) * w, h)
  }
  yield
  // Accumulated rubber on both wheel paths in each lane.
  for (const lane of [0.2, 0.5, 0.8])
    for (const wheel of [-1, 1]) {
      const x = w * (lane + 0.052 * wheel),
        r = w * 0.042
      const g = c.createLinearGradient(x - r, 0, x + r, 0)
      g.addColorStop(0, '#10142000')
      g.addColorStop(0.45, wet ? '#10142037' : '#10142022')
      g.addColorStop(0.6, wet ? '#10142031' : '#10142019')
      g.addColorStop(1, '#10142000')
      c.fillStyle = g
      c.fillRect(x - r, 0, r * 2, h)
    }
  for (let i = 0; i < 320; i++) {
    c.fillStyle = 'rgba(8,15,27,.07)'
    c.fillRect(rand() * w, rand() * h, rand() * 4, rand() * 500)
  }
  for (const side of [1, -1]) {
    yield
    c.fillStyle = desert ? 'rgba(255,191,82,.93)' : 'rgba(246,247,237,.85)'
    c.fillRect(w * (0.5 + side * 0.45) - 6, 0, 12, h)
    const centre = w * (0.5 + side * 0.15)
    for (let i = 0; i < 2; i++) c.fillRect(centre - 5, i * h * 0.5, 10, h * 0.2)
    // Abrasion bites into the paint most often at the outer edges.
    c.fillStyle = '#26252cb8'
    for (let j = 0; j < 360; j++) {
      const p = rand()
      const d = rand() > 0.5 ? 1 : -1
      c.fillRect(
        centre + d * 4 * (1 - p * p) - rand(),
        h * ((j % 2) * 0.5 + rand() * 0.2),
        0.4 + rand() * 2.9,
        rand() ** 2 * 10 + 0.8
      )
    }
    const grad = c.createLinearGradient(w / 2 + (side * w) / 2, 0, w / 2 + side * w * 0.39, 0)
    grad.addColorStop(0, '#091323be')
    grad.addColorStop(1, '#08122200')
    c.fillStyle = grad
    c.fillRect(w / 2, 0, (side * w) / 2, h)
  }
  // Chipped paint, tar patches and fine longitudinal cracks. Leave subtle
  // enough that the chevrons for jump and boost pads always read first.
  for (let i = 0; i < (wet ? 12 : 5); i++) {
    let x = rand() * w,
      y = rand() * h
    c.beginPath()
    c.moveTo(x, y)
    for (let k = 0; k < 7 + 52 * rand(); k++) {
      x += rand() * 27 - 12
      y += rand() * 32
      c.lineTo(x, y)
    }
    c.lineJoin = 'round'
    c.lineWidth = 2 + rand() * 4
    c.strokeStyle = '#1d192052'
    c.stroke()
    c.lineWidth = 1
    c.strokeStyle = '#12111a6b'
    c.stroke()
  }
  for (let i = 0; i < 15500; i++) {
    if (i && i % 768 === 0) yield
    const x = i < 7500 ? rand() * w : w * (0.5 + (rand() > 0.5 ? 1 : -1) * (0.45 + rand() * 0.05))
    c.fillStyle = i < 7500 ? '#1c172030' : desert ? '#d9a07791' : '#877d7470'
    c.fillRect(x, rand() * h, rand() * 4, rand() * 7)
  }
}

export function pavement(track, light, loader) {
  return finishBuild(pavementSteps(track, light, loader))
}
function* pavementSteps(track, light, loader = surfaceLoader()) {
  const wet = track.id === 'nami'
  const map = yield* textureSteps(1536, 1536, (...params) => paintRoad(...params, track))
  // High anisotropy leaves visible rows of motion samples at the
  // screen edges. Keep the nearby stones and soften distant grit.
  if (!wet) map.anisotropy = light ? 1 : 2
  // A 4.5 m dry tile combines four variations of the same scan.
  // The wet stone repeats at 2.25 m, independent of its water film.
  const tiles = wet ? 8 : 4
  const size = map.image.width / tiles
  loader.load(wet ? '/road/diff.webp' : '/road/aggregate.webp', source => {
    // Coat the lane markings and wheel paths with a tiled scan in UV space.
    const ctx = map.image.getContext('2d')
    ctx.save()
    ctx.globalCompositeOperation = 'overlay'
    ctx.globalAlpha = wet ? 0.81 : light ? 0.76 : 0.89
    for (let i = 0; i < tiles; i++)
      for (let j = 0; j < tiles; j++) ctx.drawImage(source.image, size * i, size * j, size, size)
    ctx.restore()
    map.needsUpdate = true
    source.dispose()
  })
  if (light && !wet) return roadWear(new T.MeshLambertMaterial({ map, vertexColors: true }), track, loader)
  function roadMap(file) {
    const t = loader.load('/road/' + (wet ? '' : 'aggregate-') + file + '.webp')
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.repeat.set(tiles, tiles)
    t.anisotropy = 4
    return t
  }
  const arm = roadMap('arm')
  const surface = wet ? yield* wetGrainSteps() : arm
  return roadWear(
    new T.MeshPhysicalMaterial({
      name: wet ? 'Wet asphalt' : 'Asphalt',
      map,
      vertexColors: true,
      roughnessMap: surface,
      ...binder(wet, surface, 'asphalt'),
      envMapIntensity: wet ? 0.26 : track.id === 'spire' ? 0.86 : 1,
      metalness: 0,
      // The dry scan averages 0.83. Broaden the reflection toward the Lido
      // lighthouse so the low sun leaves the paint and palm shadow visible.
      roughness: wet ? 0.61 : track.id === 'spire' ? 1.03 : 0.94,
      aoMap: arm,
      normalMap: roadMap('nor_gl'),
      normalScale: new T.Vector2(1, 1).multiplyScalar(wet ? 1.48 : 1.38)
    }),
    track,
    loader
  )
}

// The diffuse lobe describes the grain. A second, smoother interface
// forms in local depressions. Use the water mask twice without another
// texture, red for depth and green for the width of the reflected lights.
function binder(wet, surface, deck) {
  const dirt = deck === 'hardpan' || deck === 'gravel' || deck === 'forest' || deck === 'beach'
  const scatter = dirt ? 0.44 : deck === 'steel' ? 0.08 : 0.29
  if (!wet) return { ior: 1.48, diffuseRoughness: scatter }
  return {
    ior: 1.39,
    diffuseRoughness: scatter * 0.57,
    clearcoat: 0.39,
    clearcoatMap: surface,
    clearcoatRoughness: 0.55,
    clearcoatRoughnessMap: surface
  }
}

// Each surface is one indexed batch. These are the measured tile counts
// per 18 m, colour multipliers in linear light, roughness, metalness and
// tangent-space relief. Worn steel and ochre pavers reflect the same sky
// as the wet lanes. The original tyre atlas spans every transition.
const materials = {
  arena: [5, [0.855, 0.468, 0.22], 0.99, 0, 0.91],
  beach: [10, [1.46, 1.31, 1.13], 1, 0, 0.95],
  slab: [7, [1.16, 1.34, 1.52], 0.91, 0.015, 1.07],
  piazza: [5, [1.85, 1.53, 1.24], 0.77, 0.025, 0.8],
  quayside: [6, [0.72, 0.85, 1.06], 0.75, 0.028, 1.34],
  pier: [7, [1.66, 1.17, 0.84], 1.05, 0.06, 1.32],
  hardpan: [6, [2.03, 1.94, 1.93], 0.99, 0.01, 0.88],
  gravel: [6, [0.86, 0.72, 0.61], 1, 0, 1.14],
  shale: [4, [0.65, 0.62, 0.6], 1.04, 0, 1.35],
  forest: [6, [1.59, 1.42, 1.27], 1, 0, 1.22],
  steel: [7, [0.95, 1.02, 1.1], 0.83, 0.58, 1.76],
  foundry: [6, [1.61, 1.49, 1.42], 0.93, 0.14, 1.33],
  dock: [5, [0.245, 0.273, 0.356], 0.87, 0.08, 0.77],
  sky: [5, [0.19, 0.26, 0.41], 0.82, 0.08, 0.92],
  brick: [5, [0.44, 0.31, 0.42], 0.84, 0.04, 0.93]
}
const historicDecks = {
  basalt: [4, [0.91, 0.86, 0.82], 1.03, 0, 1.14],
  piazza: [3, [1.92, 1.66, 1.38], 0.86, 0, 1.28],
  quayside: [4, [1.02, 0.96, 0.87], 0.89, 0, 1.58]
}
const farmLane = [4, [0.71, 0.46, 0.29], 1.04, 0, 1.38]

export function paving(track, light, loader) {
  return finishBuild(pavingSteps(track, light, loader))
}
export function* pavingSteps(track, light, loader) {
  const wet = track.id === 'nami'
  // Avoid building the 1536 px painted atlas on unsealed and historic roads.
  const historic = track.id === 'delta' || track.id === 'vale'
  const unsealed = track.id === 'caldera' || track.id === 'spire'
  const ash = historic || unsealed ? {} : yield* pavementSteps(track, light, loader)
  const table = new Map([['asphalt', ash]])
  return function material(name, gravel = false) {
    if (unsealed && name === 'asphalt') return material('shale')
    const key = gravel ? 'haul' : name
    if (historic && name === 'asphalt') return material(track.id === 'vale' ? 'piazza' : 'basalt')
    if (table.has(key)) return table.get(key)
    const [repeat, albedo, roughness, metalness, relief] =
      name === 'arena' && track.id === 'vale'
        ? farmLane
        : (historic && historicDecks[name]) || materials[name]
    function tile(part) {
      const sand = { diff: 'diffuse', orm: 'arm', normal: 'nor_gl' }
      const tex = loader.load(gravel ? '/road/sand-' + sand[part] + '.webp' : scanPath(name, part))
      tex.wrapS = tex.wrapT = T.RepeatWrapping
      tex.repeat.set(repeat, repeat)
      tex.anisotropy = light ? 1 : historic ? 8 : 4
      return tex
    }
    const map = tile('diff')
    map.colorSpace = T.SRGBColorSpace
    const base = { map, color: gravel ? new T.Color(0xeeb681) : new T.Color(...albedo), vertexColors: true }
    let mat
    if (light && !wet) mat = new T.MeshLambertMaterial(base)
    else {
      const packed = tile('orm')
      mat = new T.MeshPhysicalMaterial({
        ...binder(wet, ash.roughnessMap, name),
        ...base,
        name: wet ? 'Wet asphalt' : 'Road deck',
        roughness,
        metalness,
        metalnessMap: name === 'steel' ? packed : null,
        aoMap: packed,
        aoMapIntensity: 0.75,
        roughnessMap: wet ? ash.roughnessMap : packed,
        normalMap: tile('normal'),
        normalScale: new T.Vector2(relief, relief),
        envMapIntensity: wet ? 0.29 : track.id === 'spire' ? 0.86 : 1
      })
    }
    if (wet && name === 'steel') mat.color.multiplyScalar(0.38)
    if (track.id === 'caldera' && name === 'shale') mat.color.multiply(new T.Color(1.09, 0.59, 0.45))
    if (courseKit(track.id) === 'caldera' && name === 'slab') mat.color.multiply(new T.Color(1.4, 1.41, 1.38))
    mat.userData.deck = name
    roadWear(mat, track, loader, ash.wearMap)
    if (!ash.wearMap) ash.wearMap = mat.wearMap
    table.set(key, mat)
    return mat
  }
}
