import * as T from 'three'
import { texture } from './textures.js'
import { roadSections } from './ribbons.js'
import { pavement } from './pavement.js'

function grain(c, w, h, n, salt = 1) {
  let seed = 38228 * salt
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  for (let i = 0; i < n; i++) {
    c.fillStyle = i % 2 ? '#eeebe42e' : '#221c2742'
    c.fillRect(random() * w, random() * h, 1 + random() * 3, 1 + random() * 5)
  }
}
const lit = (map, roughness = 0.68, metalness = 0.05, emission = 0) =>
  new T.MeshStandardMaterial({
    map,
    side: T.DoubleSide,
    roughness,
    metalness,
    emissiveMap: emission ? map : null,
    emissive: new T.Color().setScalar(emission)
  })
const flat = map => new T.MeshBasicMaterial({ map, side: T.DoubleSide })
function barriers(track) {
  const wet = track.id === 'nami',
    desert = track.id === 'caldera'
  const base = wet ? '#223042' : desert ? '#2a2e33' : '#e4e9eb'
  const accent = wet ? '#32c9f8' : desert ? '#ffa631' : '#dc3932'
  const outer = wet ? '#8493ac' : '#fcfcf0'
  const kerb = lit(
    texture(128, 512, (c, w, h) => {
      c.fillStyle = accent
      c.fillRect(0, 0, w, h)
      c.fillStyle = wet || desert ? base : outer
      c.fillRect(0, 0, w, h * 0.5)
      for (let i = 0; i < 2; i++) {
        c.fillStyle = '#23232a88'
        c.fillRect(0, h * i * 0.5, w, 4)
        c.fillStyle = '#ffffff5b'
        c.fillRect(0, h * i * 0.5 + 4, w, 4)
      }
      c.fillStyle = '#0e11245e'
      c.fillRect(0, 0, 8, h)
      c.fillStyle = '#14172d24'
      c.fillRect(w * 0.69, 0, w * 0.32, h)
      grain(c, w, h, 3900)
    }),
    wet ? 0.31 : 0.74,
    0.05,
    wet ? 0.32 : 0.03
  )
  const face = lit(
    texture(160, 1536, (c, w, h) => {
      c.fillStyle = base
      c.fillRect(0, 0, w, h)
      c.fillStyle = accent
      c.fillRect(0, 0, w, h / 2)
      c.fillStyle = '#0d192f5a'
      c.fillRect(0, 0, 34, h)
      c.fillStyle = '#11162888'
      c.fillRect(0, 0, 11, h)
      c.fillStyle = '#fafdff5c'
      c.fillRect(w - 7, 0, 5, h)
      for (let i = 0; i < 4; i++) {
        const y = (h * i) / 4
        c.fillStyle = '#101820c9'
        c.fillRect(0, y, w, 4)
        c.fillStyle = '#e6f1ff99'
        c.fillRect(0, y + 5, w, 2)
        for (const x of [46, 135]) {
          for (const d of [23, h / 4 - 23]) {
            c.fillStyle = '#2023319c'
            c.beginPath()
            c.arc(x, y + d, 7, 0, Math.PI * 2)
            c.fill()
            c.fillStyle = '#b9c4cc'
            c.fillRect(x - 5, y + d - 4, 8, 8)
          }
        }
      }
      c.fillStyle = '#2f221b29'
      for (let j = 0; j < 25; j++)
        c.fillRect(26 + 21 * Math.sin(j * 81) + j * 3, (h * ((j * 83) % 70)) / 79, 1 + (j % 3), 220 + j * 7)
      grain(c, w, h, 4600)
    }),
    wet ? 0.36 : 0.64,
    0.08,
    wet ? 0.28 : 0.06
  )
  const metal = lit(
    texture(64, 512, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, 0)
      for (const [u, col] of [
        [0, '#4a535d'],
        [0.25, '#90969a'],
        [0.48, '#e5edf1'],
        [0.6, '#afbdc6'],
        [1, '#536571']
      ])
        g.addColorStop(u, col)
      c.fillStyle = g
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#171c24'
      c.fillRect(0, 0, w, 4)
      grain(c, w, h, 1270)
    }),
    0.38,
    0.63
  )
  const skirt = lit(
    texture(256, 1024, (c, w, h) => {
      c.fillStyle = desert ? '#745447' : wet ? '#333c4e' : '#aa9985'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#090e2666'
      c.fillRect(0, 0, 48, h)
      c.fillStyle = '#11142449'
      c.fillRect(w - 52, 0, 30, h)
      for (let j = 0; j < 4; j++) {
        c.fillStyle = '#16141b80'
        c.fillRect(0, j * h * 0.25, w, 5)
        c.fillStyle = '#eef6ff47'
        c.fillRect(0, j * h * 0.25 + 5, w, 2)
        c.fillStyle = '#1313207f'
        for (let x = 36; x < 220; x += 50)
          for (let y = 35; y < 256; y += 80) {
            c.beginPath()
            c.arc(x, j * h * 0.25 + y, 3, 0, Math.PI * 2)
            c.fill()
          }
      }
      grain(c, w, h, 11040)
    }),
    0.89,
    0.01
  )
  return { kerb, face, metal, skirt }
}

export function buildDeck(track, strip, light) {
  const materials = barriers(track)
  const { kerb, face, metal, skirt } = materials
  const asphalt = pavement(track, light)
  const isNami = track.id === 'nami'
  const trim = new T.MeshBasicMaterial({ color: isNami ? '#92faff' : '#f7e2c3', side: T.DoubleSide })
  const inside = new T.MeshLambertMaterial({ color: '#303746', side: T.DoubleSide })
  for (const { start, end, route, edge, cut } of roadSections(track)) {
    const lido = track.id === 'lido' && !route
    const length = route ? cut.length : end - start
    const depth = lido ? -27 : -1.17
    const mesh = (mat, left, right, h1, h2, size = 8, step = 1.72, road = false) =>
      strip(mat, left, right, h1, h2, start, end, Math.max(1, Math.round(length / size)), step, route, road)
    mesh(asphalt, edge(-1), edge(1), 0, 0, 18, 1.2, true)
    if (!lido) mesh(inside, edge(-1, 0.53), edge(1, 0.53), depth, depth, 1, 2.4)
    for (const side of [-1, 1]) {
      const x = d => edge(side, d)
      const taper = (route && cut.side === -side) || (!route && cut?.side === side)
      const band = (mat, a, b, h1, h2, size) => mesh(mat, x(a), x(b), h1, h2, size)
      band(kerb, route ? -0.34 : -0.57, 0.025, 0.018, 0.07, 3.56)
      band(skirt, 0, lido ? 1.46 : 0.61, 0.029, 0.005)
      band(skirt, lido ? 1.46 : 0.61, lido ? 1.46 : 0.55, 0.005, depth, 10.5)
      band(face, 0.05, 0.115, 0.04, 0.545, 9)
      band(metal, 0.115, 0.48, 0.545, 0.54, 5.7)
      band(metal, 0.3, 0.3, 0.625, 0.8, 5.7)
      band(metal, 0.3, 0.52, 0.8, 0.795, 5.7)
      if (isNami || taper) band(trim, 0.115, 0.115, 0.478, 0.526)
    }
  }
  const check = flat(
    texture(256, 128, (c, w, h) => {
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 2; j++) {
          c.fillStyle = (i + j) % 2 === 0 ? '#f4f4ef' : '#141820'
          c.fillRect(i * 64, j * 64, 64, 64)
        }
      grain(c, w, h, 2200)
    })
  )
  check.map.repeat.x = 8
  strip(check, -8.54, 8.54, 0.025, 0.025, -0.6, 0.6)
}
function arrows(c, w, h, color) {
  c.fillStyle = '#131b24'
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 2; i++) {
    c.fillStyle = '#465064'
    const x = i ? w - 33 : 0
    c.fillRect(x, 0, 33, h)
    c.fillStyle = '#b9c9ce'
    c.fillRect(x + 12, 0, 9, h)
    for (let j = 0; j < 12; j++) {
      c.fillStyle = '#16191b'
      c.fillRect(x, (j * h) / 12, 33, 5)
      c.fillStyle = color
      c.fillRect(x + 6, (j * h) / 12 + 14, 21, h / 12 - 20)
    }
  }
  for (let i = 0; i < 3; i++) {
    const y = (i * h) / 3
    c.fillStyle = i === 0 ? '#ffffff' : color
    c.beginPath()
    c.moveTo(49, y + h * 0.145)
    for (const p of [
      [w / 2, y + 22],
      [w - 49, y + h * 0.145],
      [w - 49, y + h * 0.29],
      [w / 2, y + h * 0.17],
      [49, y + h * 0.29]
    ])
      c.lineTo(...p)
    c.shadowColor = color
    c.shadowBlur = 13
    c.fill()
    c.shadowBlur = 0
  }
  grain(c, w, h, 12500)
}

function patches(track) {
  const wet = track.id === 'nami',
    sand = track.id === 'caldera'
  let seed = 835973
  const rand = () => (seed = Math.imul(16807, seed) >>> 0) / 4294967296
  const tones = wet
    ? ['#689fc5', '#4074a1', '#617d9a', '#87c8d8']
    : sand
      ? ['#db9c5a', '#efb470', '#b37040', '#ce8653']
      : ['#875435', '#764932', '#a66539', '#714329']
  const map = texture(384, 1024, (c, w, h) => {
    c.fillStyle = tones[0]
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 5300; i++) {
      c.fillStyle = tones[i % 4]
      c.beginPath()
      c.ellipse(
        rand() * w,
        rand() * h,
        1 + rand() * (wet ? 8 : 19),
        1 + rand() * (wet ? 114 : 41),
        0,
        0,
        Math.PI * 2
      )
      c.fill()
    }
    for (let j = 0; j < 2; j++) {
      const x = (0.28 + j * 0.41) * w
      for (let i = 0; i < 5; i++) {
        c.fillStyle = wet ? '#72889b5c' : '#2c13162e'
        c.fillRect(x - 10 + i * 7, 0, i === 3 ? 13 : 8, h)
      }
    }
    if (wet) {
      for (let i = 0; i < 70; i++) {
        c.beginPath()
        c.ellipse(rand() * w, rand() * h, rand() * 32 + 5, rand() * 10 + 2, 0, 0, Math.PI * 2)
        c.strokeStyle = '#c6faffce'
        c.lineWidth = 2
        c.stroke()
      }
    } else grain(c, w, h, 22300)
    c.globalCompositeOperation = 'destination-out'
    for (let i = 0; i < 1800; i++) {
      c.beginPath()
      c.ellipse(
        i % 2 ? rand() * w : i % 4 ? 0 : w,
        i % 2 ? (i % 3 ? h : 0) : rand() * h,
        rand() * 30,
        rand() * 78,
        0,
        0,
        Math.PI * 2
      )
      c.fill()
    }
  })
  const mat = lit(map, wet ? 0.12 : sand ? 0.93 : 0.49, wet ? 0.25 : 0.02, wet ? 0.4 : 0.13)
  mat.alphaTest = 0.43
  mat.envMapIntensity = wet ? 2.4 : 0.87
  return mat
}

export function roadFeatures(track, strip) {
  const boost = flat(texture(384, 768, (c, w, h) => arrows(c, w, h, '#22edff')))
  const ramp = flat(texture(384, 768, (c, w, h) => arrows(c, w, h, '#ffb627')))
  const metal = lit(
    texture(128, 512, (c, w, h) => {
      c.fillStyle = '#273648'
      c.fillRect(0, 0, w, h)
      for (let i = 0; i < 12; i++) {
        c.fillStyle = '#ffb73b'
        c.beginPath()
        c.moveTo(12, i * 44)
        c.lineTo(w - 12, i * 44 + 25)
        c.lineTo(w - 12, i * 44 + 42)
        c.lineTo(12, i * 44 + 17)
        c.fill()
      }
      grain(c, w, h, 3900)
    })
  )
  for (const { s, x } of track.pads) strip(boost, x - 1.6, x + 1.6, 0.041, 0.041, s - 4, s + 4, 1, 0.78)
  const climb = t => t * 1.7 + 0.04
  for (const { s, x } of track.ramps) {
    strip(ramp, x - 2.1, x + 2.1, climb, climb, s - 12, s, 1, 0.84)
    for (const d of [-2.1, 2.1]) strip(metal, x + d, x + d, -0.02, climb, s - 12, s)
  }
  const patch = patches(track)
  for (const { s, x } of track.dirt) strip(patch, x - 2.5, x + 2.5, 0.034, 0.034, s - 9, s + 9, 1, 0.84)
}
