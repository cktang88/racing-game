import * as T from 'three'
import { texture } from './textures.js'

function paintRoad(c, w, h, track) {
  let seed = 173
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const wet = track.id === 'nami',
    desert = track.id === 'caldera'
  c.fillStyle = wet ? '#292e40' : desert ? '#5a534f' : '#4b5058'
  c.fillRect(0, 0, w, h)
  // Seams from successive resurfacing and different aggregate mixtures.
  for (let i = 0; i < 13; i++) {
    c.fillStyle = i % 2 ? '#100e1c09' : '#d9d8c509'
    c.fillRect(rand() * w, 0, (rand() * 0.2 + 0.015) * w, h)
  }
  if (wet) {
    // Anisotropic streaks of reflected lamps in the wet aggregate.
    for (const side of [-1, 1]) {
      const light = side === -1 ? '77c9ff' : 'ff6480'
      for (let i = 0; i < 70; i++) {
        const x = w * (0.5 + side * (0.1 + rand() * 0.38)),
          r = (0.02 + rand() * 0.065) * w
        const g = c.createLinearGradient(x - r, 0, x + r, 0)
        g.addColorStop(0, '#' + light + '00')
        g.addColorStop(0.5, '#' + light + '0b')
        g.addColorStop(1, '#' + light + '00')
        c.fillStyle = g
        c.fillRect(x - r, 0, r * 2, h)
      }
    }
  }
  // Accumulated rubber on both wheel paths in each lane.
  for (const lane of [0.2, 0.5, 0.8])
    for (const wheel of [-1, 1]) {
      const x = w * (lane + 0.052 * wheel),
        r = w * 0.042
      const g = c.createLinearGradient(x - r, 0, x + r, 0)
      g.addColorStop(0, '#10142000')
      g.addColorStop(0.45, '#10142037')
      g.addColorStop(0.6, '#10142031')
      g.addColorStop(1, '#10142000')
      c.fillStyle = g
      c.fillRect(x - r, 0, r * 2, h)
    }
  for (let i = 0; i < 320; i++) {
    c.fillStyle = 'rgba(8,15,27,.07)'
    c.fillRect(rand() * w, rand() * h, rand() * 4, rand() * 500)
  }
  for (let i = 0; i < 9; i++) {
    const x = rand() * w,
      y = rand() * h
    for (let side = 0; side < 2; side++) {
      c.beginPath()
      c.moveTo(x + side * 100, y)
      c.quadraticCurveTo(x + side * 100 - 30, y - 150, x + side * 100 + 40, y - 360)
      c.lineWidth = 9
      c.strokeStyle = 'rgba(10,15,24,.12)'
      c.stroke()
    }
  }
  for (const side of [1, -1]) {
    c.fillStyle = desert ? 'rgba(255,191,82,.93)' : 'rgba(246,247,237,.85)'
    c.fillRect(w * (0.5 + side * 0.45) - 6, 0, 12, h)
    for (let i = 0; i < 2; i++) c.fillRect(w * (0.5 + side * 0.15) - 4, (i * h) / 2, 8, h / 5)
    const grad = c.createLinearGradient(w / 2 + (side * w) / 2, 0, w / 2 + side * w * 0.39, 0)
    grad.addColorStop(0, '#091323be')
    grad.addColorStop(1, '#08122200')
    c.fillStyle = grad
    c.fillRect(w / 2, 0, (side * w) / 2, h)
  }
  // Chipped paint, tar patches and fine longitudinal cracks. Leave subtle
  // enough that the chevrons for jump and boost pads always read first.
  for (let i = 0; i < 12; i++) {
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
  const size = map.image.width / 2
  loader.load('/road/diff.jpg', source => {
    // Coat the lane markings and wheel paths with a tiled scan in UV space.
    const ctx = map.image.getContext('2d')
    ctx.save()
    ctx.globalCompositeOperation = 'overlay'
    ctx.globalAlpha = 0.43
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) ctx.drawImage(source.image, size * i, size * j, size, size)
    ctx.restore()
    map.needsUpdate = true
    source.dispose()
  })
  if (light && !wet) return new T.MeshLambertMaterial({ map, vertexColors: true })
  function roadMap(file) {
    const t = loader.load('/road/' + file + '.jpg')
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.repeat.set(2, 2)
    t.anisotropy = 4
    return t
  }
  const arm = roadMap('arm')
  return new T.MeshStandardMaterial({
    map,
    vertexColors: true,
    roughnessMap: arm,
    envMapIntensity: wet ? 1.95 : 0.8,
    metalness: wet ? 0.13 : 0.02,
    roughness: wet ? 0.42 : 0.88,
    aoMap: arm,
    normalMap: roadMap('nor_gl'),
    normalScale: new T.Vector2(1, 1).multiplyScalar(wet ? 0.31 : 0.62)
  })
}
