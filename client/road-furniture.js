import * as T from 'three'
import { launchers } from './launchers.js'
import { gridSlots } from '../shared/surfaces.js'
import { texture } from './textures.js'
import { roadSections } from './ribbons.js'
import { markJunctions, medianBand } from './median.js'
import { looseSurface } from './loose-surface.js'
import { paving } from './pavement.js'
import { splitStreets } from './districts.js'
import { pool, standingWater } from './wet-surface.js'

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
  const accent = wet ? '#84a1b9' : desert ? '#ffa631' : '#dc3932'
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
    wet ? 0.042 : 0.03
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
    wet ? 0.035 : 0.06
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
  if (wet) {
    kerb.name = 'Nami kerb'
    face.name = 'Nami barrier'
    metal.name = 'Nami guard rail'
  }
  return { kerb, face, metal, skirt }
}

export function buildDeck(track, strip, light, loader) {
  const materials = barriers(track)
  const { kerb, face, metal, skirt } = materials
  const pavement = paving(track, light, loader)
  const isNami = track.id === 'nami'
  const trim = new T.MeshBasicMaterial({ color: isNami ? '#bfdfff' : '#f7e2c3', side: T.DoubleSide })
  if (isNami) trim.name = 'Nami reflector'
  const inside = new T.MeshLambertMaterial({ color: '#303746', side: T.DoubleSide })
  const line = markJunctions(track, strip)
  for (const section of splitStreets(track, roadSections(track))) {
    const { start, end, route, edge, cut, divider } = section
    const lido = track.id === 'lido' && !route
    const length = route ? cut.length : end - start
    const depth = lido ? -27 : -1.17
    const mesh = (mat, left, right, h1, h2, size = 8, step = 1.72, road = false) =>
      strip(mat, left, right, h1, h2, start, end, Math.max(1, Math.round(length / size)), step, route, road)
    mesh(pavement(section.surface), edge(-1), edge(1), 0, 0, 18, 1.2, true)
    if (!lido) mesh(inside, edge(-1, 0.53), edge(1, 0.53), depth, depth, 1, 2.4)
    for (const side of [-1, 1]) {
      const x = d => edge(side, d)
      const taper = divider(side)
      const band = (mat, a, b, h1, h2, size) => {
        if (!taper || mat === skirt) return mesh(mat, x(a), x(b), h1, h2, size)
        const part = mat === kerb ? 'stripe' : mat === metal && h1 > 0.6 ? 'rail' : 'shoe'
        medianBand(strip, section, mat, a, b, h1, h2, size, part)
      }
      if (taper) {
        const inset = route ? -0.34 : -0.57
        mesh(line, x(inset - 0.18), x(inset - 0.065), 0.023, 0.023, 5.66, 0.89)
      }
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
  const booth = lit(
    texture(256, 600, (c, w, h) => {
      // A worn pair of stop bars. Their open sides keep lane markings visible.
      c.fillStyle = '#edf2e8'
      for (const i of [0, 1]) {
        c.fillRect(5 + i * 233, 10, 13, 105)
        c.fillRect(5 + i * 233, h - 114, 13, 103)
        c.fillRect(5, 11 + i * (h - 35), w - 10, 13)
        c.fillStyle = isNami ? '#76fcff' : '#ffdc76'
        c.fillRect(5 + i * 233, 302, 13, 39)
        c.fillStyle = '#edf2e8'
      }
      c.globalCompositeOperation = 'destination-out'
      let seed = 713
      const rand = () => (seed = Math.imul(16807, seed) >>> 0) / 4294967296
      for (let i = 0; i < 5100; i++) {
        c.globalAlpha = rand()
        c.fillRect(rand() * w, rand() * h, rand() * 3, 1 + rand() * 6)
      }
    }),
    isNami ? 0.44 : 0.77,
    0.02,
    0.17
  )
  booth.alphaTest = 0.31
  for (const [x, d] of gridSlots(track))
    strip(booth, x - 1.17, x + 1.17, 0.026, 0.026, -d - 2.86, -d + 2.86, 1, 0.68)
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
export function roadFeatures(track, strip, owner, light, loader) {
  owner.userData.runway = launchers(owner, track, strip, light)
  if (track.id !== 'nami') {
    owner.userData.gravel = looseSurface(owner, track, light, loader)
    return
  }
  const patch = standingWater()
  for (const { s, x } of track.dirt) {
    const { half, span, step, orientation } = pool
    strip(patch, x - half, x + half, 0.019, 0.019, s - span, s + span, orientation(s), step)
  }
}
