import * as T from 'three'
import { roadWear } from './wear.js'
import { texture } from './textures.js'
import { wetGrain } from './wet-surface.js'

function paintRoad(c, w, h, track) {
  let seed = 173
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const wet = track.id === 'nami',
    desert = track.id === 'caldera'
  c.fillStyle = wet ? '#1b2230' : desert ? '#57585e' : '#625e59'
  c.fillRect(0, 0, w, h)
  // Seams from successive resurfacing and different aggregate mixtures.
  for (let i = 0; i < 13; i++) {
    c.fillStyle = i % 2 ? '#100e1c09' : '#d9d8c509'
    c.fillRect(rand() * w, 0, (rand() * 0.2 + 0.015) * w, h)
  }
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
    const x = i < 7500 ? rand() * w : w * (0.5 + (rand() > 0.5 ? 1 : -1) * (0.45 + rand() * 0.05))
    c.fillStyle = i < 7500 ? '#1c172030' : desert ? '#d9a07791' : '#877d7470'
    c.fillRect(x, rand() * h, rand() * 4, rand() * 7)
  }
}

export function pavement(track, light) {
  const wet = track.id === 'nami'
  const loader = new T.TextureLoader()
  const map = texture(1536, 1536, (...params) => paintRoad(...params, track))
  // High anisotropy leaves visible rows of motion samples at the
  // screen edges. Keep the nearby stones and soften distant grit.
  if (!wet) map.anisotropy = light ? 1 : 2
  // Eight repeats across an 18 m carriageway put each dry scan at 2.25 m.
  const tiles = wet ? 2 : 8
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
  return roadWear(
    new T.MeshStandardMaterial({
      name: wet ? 'Wet asphalt' : 'Asphalt',
      map,
      vertexColors: true,
      roughnessMap: wet ? wetGrain() : arm,
      envMapIntensity: wet ? 0.74 : 0.8,
      metalness: wet ? 0.045 : 0.02,
      // The dry scan averages 0.83. Broaden the reflection toward the Lido
      // lighthouse so the low sun leaves the paint and palm shadow visible.
      roughness: wet ? 0.55 : track.id === 'caldera' ? 0.81 : 0.92,
      aoMap: arm,
      normalMap: roadMap('nor_gl'),
      normalScale: new T.Vector2(1, 1).multiplyScalar(wet ? 1.35 : 1.38)
    }),
    track,
    loader
  )
}
