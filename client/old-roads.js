import * as T from 'three'

// The raised footway at Minturnae is low and broad. Keep the taller
// block parapets for the aqueduct, the banks and Bellfort's fortifications.
// Dimensions are local to an edge of the road, in metres.
const footway = (wall, top, pitch, leg, colour) => ({
  stone: true,
  wall,
  top,
  pitch,
  leg,
  colour
})

export const enclosure = (wall, top, pitch, leg, colour, bars = 2) => ({
  split: true,
  wall,
  top,
  pitch,
  leg,
  colour,
  bars
})

const appia = footway(0.16, 0.29, 14, 0.44, 0xd4bc96)
const roman = {
  circus: enclosure(0.16, 0.88, 3.22, 0.25, 0xecd4ba),
  via: appia,
  arcus: footway(0.58, 0.76, 0, 0, 0),
  ripa: footway(0.36, 0.55, 8.6, 0.4, 0xc1ae96),
  forum: footway(0.25, 0.41, 8.4, 0.52, 0xe9d2ae),
  catch: enclosure(0.12, 0.78, 3.72, 0.24, 0xe6c09a)
}
const ferry = enclosure(0.15, 0.83, 3.4, 0.24, 0xe0b281)
const bellfort = {
  court: footway(0.28, 0.41, 0, 0, 0),
  town: footway(0.16, 0.27, 9.1, 0.32, 0xd8ae7f),
  keep: footway(0.57, 0.73, 0, 0, 0),
  farmland: enclosure(0.08, 0.78, 3.75, 0.22, 0xedb67c),
  quay: ferry,
  tide: ferry,
  pontoon: ferry
}

export function oldRoad(setting, district) {
  if (setting === 'medieval') return bellfort[district]
  if (setting === 'roman') return roman[district]
}

// Close the back face too. A descending branch can look back at the
// other lane's kerb from below. Keep the cross section numeric at the
// fork so the shared median taper can retract each course in turn.
export function laidStone(profile, band, mat, skin, taper) {
  const { wall, top } = profile
  const chip = h => (taper ? h : (_, s) => h - 0.018 * (1 + Math.sin(1.57 * s) * Math.sin(0.67 * s)))
  band(mat, -0.21, 0.027, 0.009, 0.036, 3.6, 'stripe', skin.kerb)
  band(mat, 0.027, 0.081, 0.036, wall, 5.33, 'shoe', skin.wall)
  if (profile.split) {
    band(mat, 0.081, 0.51, wall, wall - 0.025, 2.68, 'shoe', skin.cap)
    return
  }
  const cap = (x, z, a, b) => band(mat, x, z, a, b, 2.68, 'rail', skin.cap)
  cap(0.081, 0.017, wall, wall + 0.028)
  cap(0.017, 0.03, wall + 0.028, chip(top - 0.037))
  cap(0.03, 0.094, chip(top - 0.037), chip(top))
  cap(0.094, 0.47, chip(top), chip(top - 0.007))
  cap(0.47, 0.51, chip(top - 0.007), chip(top - 0.061))
  cap(0.51, 0.51, chip(top - 0.061), wall)
  band(mat, 0.51, 0.51, wall, 0.023, 5.33, 'shoe', skin.wall)
}

// Two adze-cut oak rails pass through mortises. The grain runs along
// the timber and each rail has a different bow between the uprights.
export function splitFence(profile, band, timber, taper) {
  const { wall, top, bars } = profile
  for (let i = 0; i < bars; i++) {
    const crown = top - (top - wall) * 0.5 * i
    const edge = h => (taper ? h : (_, s) => h - 0.028 * (1 + Math.sin(1.45 * s + 3.7 * i)))
    const beam = (x, z, a, b, u, v) => band(timber, x, z, edge(a), edge(b), 1.89, 'rail', [u, v])
    const u = 0.055 + i * 0.45
    beam(0.22, 0.19, crown - 0.135, crown - 0.029, u, u + 0.13)
    beam(0.19, 0.235, crown - 0.029, crown, u + 0.13, u + 0.17)
    beam(0.235, 0.36, crown, crown - 0.012, u + 0.17, u + 0.25)
    beam(0.36, 0.36, crown - 0.012, crown - 0.135, u + 0.25, u + 0.37)
  }
}

export function bankStone(loader, light, rock, name, colour, scale) {
  const tile = suffix => {
    const map = loader.load('/' + rock + suffix + '.webp')
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.anisotropy = light ? 2 : 4
    return map
  }
  const map = tile('')
  map.colorSpace = T.SRGBColorSpace
  const options = { name, map, side: T.DoubleSide, color: colour }
  const mat = light
    ? new T.MeshLambertMaterial(options)
    : new T.MeshStandardMaterial({
        ...options,
        roughness: 0.95,
        normalMap: tile(rock.startsWith('caldera/') ? '-n' : '-normal')
      })
  mat.userData.wallScale = scale
  return mat
}
