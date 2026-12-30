import { districtSetting } from './road-setting.js'
import { oldRoad, laidStone, splitFence } from './old-roads.js'
import { courseKit } from './course-kit.js'
// The same profiles drive the road ribbons and the supports. Local x grows
// toward the verge. Wall heights are measured from the road deck in metres.
import * as T from 'three'

const grid = {
  wall: 0.545,
  top: 0.8,
  leg: 0.17,
  pitch: 4.7,
  colour: 0xdde4ea,
  lens: 0xffbd47
}

const profiles = {
  lido: [
    grid,
    // Random rubble parapet with a flared limestone coping.
    { wall: 0.71, top: 0.82, leg: 0.39, pitch: 6.25, colour: 0xddc8a2, lens: 0xffe795, coping: true },
    // Painted steel at the water's edge. The gaps give a view of the boats.
    { wall: 0.32, top: 0.91, leg: 0.18, pitch: 3.15, colour: 0xd9edf2, lens: 0xff6035, twin: true },
    { wall: 0.455, top: 0.95, leg: 0.12, pitch: 2.5, colour: 0x24554c, lens: 0xffde85, twin: true }
  ],
  caldera: [
    grid,
    { wall: 0.62, top: 0.91, leg: 0.16, pitch: 3.55, colour: 0x755e54, lens: 0xffc045, beam: true },
    { wall: 0.215, top: 0.735, leg: 0.13, pitch: 4.2, colour: 0xf0e8cf, lens: 0x62deda, cable: true },
    { wall: 0.245, top: 0.835, leg: 0.19, pitch: 3.45, colour: 0x874932, lens: 0xffce7f, beam: true }
  ],
  nami: [
    { ...grid, lens: 0xff3d7b },
    { wall: 0.59, top: 0.83, leg: 0.22, pitch: 3.75, colour: 0xff6425, lens: 0xffc966, beam: true },
    { wall: 0.41, top: 0.93, leg: 0.135, pitch: 2.85, colour: 0xc3e4ec, lens: 0x7cffff, twin: true },
    { wall: 0.36, top: 0.85, leg: 0.185, pitch: 3.2, colour: 0xe52a51, lens: 0xff9eab, twin: true }
  ]
}

const historic = id => id === 'vale' || id === 'delta'
const logging = {
  wall: 0.22,
  top: 0.81,
  leg: 0.225,
  pitch: 4.25,
  colour: 0xb1a493,
  lens: 0xe6c496,
  wood: true
}
const cove = {
  wall: 0.16,
  top: 0.71,
  leg: 0.154,
  pitch: 4.12,
  colour: 0xffedcf,
  wood: true,
  rope: true
}
export function railProfile(track, rail, district) {
  const street = oldRoad(districtSetting(track.id, district), district)
  if (street) return street
  if (district === 'logging' || district === 'hollow') return logging
  if (district === 'cove') return cove
  return profiles[courseKit(track.id)][rail]
}

export function trailTimber(track, loader, light) {
  if (!historic(track.id) && track.id !== 'spire' && track.id !== 'lido') return null
  function map(file) {
    const tex = loader.load('/road/' + file + '.webp')
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.anisotropy = light ? 2 : 6
    return tex
  }
  const albedo = map('timber')
  albedo.colorSpace = T.SRGBColorSpace
  const common = {
    name: historic(track.id) ? 'Split oak' : 'Weathered timber',
    color: historic(track.id) ? 0xffbd87 : 0xffffff,
    side: T.DoubleSide,
    map: albedo
  }
  return light
    ? new T.MeshLambertMaterial(common)
    : new T.MeshStandardMaterial({
        ...common,
        roughness: 0.92,
        normalMap: map('timber-n')
      })
}
export const railPath = (id, component) =>
  '/road/' + (historic(id) ? 'heritage' : courseKit(id)) + '-rail-' + component + '.webp'

// The atlas runs parallel to the road and repeats along its entire height.
// Keep ten to twelve texels of copied margin at each side for mip filtering.
const panel = (kind, from, to) => [(kind * 320 + from) / 1280, (kind * 320 + to) / 1280]
const panels = Array.from({ length: 4 }, (_, i) => ({
  wall: panel(i, 12, 156),
  kerb: panel(i, 178, 246),
  cap: panel(i, 266, 310)
}))
export function crashRail(track, loader, light) {
  const wet = track.id === 'nami'
  const tile = part => {
    const t = loader.load(railPath(track.id, part))
    t.wrapT = T.RepeatWrapping
    t.anisotropy = light ? 2 : 6
    return t
  }
  const map = tile('diff')
  map.colorSpace = T.SRGBColorSpace
  const name = wet ? 'Nami barrier' : 'Crash rail'
  const common = {
    name,
    map,
    side: T.DoubleSide,
    color: track.id === 'vale' ? 0xab9377 : wet ? 0xffffff : 0xe2e1dc,
    emissiveMap: map,
    emissive: new T.Color().setScalar(wet ? 0.052 : 0.006)
  }
  if (light && !wet) return new T.MeshLambertMaterial(common)
  const packed = tile('orm')
  return new T.MeshStandardMaterial({
    ...common,
    metalness: historic(track.id) ? 0 : 1,
    roughness: wet ? 0.78 : 1,
    aoMap: packed,
    aoMapIntensity: 0.72,
    roughnessMap: packed,
    metalnessMap: packed,
    normalMap: tile('normal'),
    normalScale: new T.Vector2(0.83, 0.83)
  })
}

// Each panel is submitted to one indexed mesh, including on shortcuts.
// The retaining shoe and rail use independent tapers at the two junctions.
export function railing(track, section, band, mat, trim, taper, timber) {
  const { rail, route } = section
  const profile = railProfile(track, rail, section.id)
  if (profile.stone || profile.split) {
    laidStone(profile, band, mat, panels[rail], taper)
    if (profile.split) splitFence(profile, band, timber, taper)
    return
  }
  const { wall, top, cable, coping, beam, twin, wood, rope, pitch } = profile
  if (wood) {
    if (rope) {
      // A beach fence sags from one pile to the next. Six samples per
      // span put both ends of every catenary on the posts.
      const spans = Math.ceil((section.end - section.start) / pitch)
      const step = (section.end - section.start) / (6 * spans)
      const edge = h => t => {
        const u = (t * spans) % 1
        return h - 0.53 * u * (1 - u)
      }
      for (const y of [0.36, top - 0.044]) {
        band(timber, 0.308, 0.344, edge(y), edge(y + 0.033), 0.41, 'rail', [0.05, 0.28], step)
        band(timber, 0.344, 0.373, edge(y + 0.033), edge(y), 0.41, 'rail', [0.28, 0.48], step)
      }
      return
    }
    // A single peeled timber on the forest road. Wrap the grain all the
    // way around the beam without a kerb or a metal sill below it.
    const beam = [
      [0.037, 0.53],
      [0.019, 0.61],
      [0.033, 0.72],
      [0.091, 0.78],
      [0.183, 0.78],
      [0.234, 0.71],
      [0.234, 0.53],
      [0.16, 0.47],
      [0.079, 0.47],
      [0.037, 0.53]
    ]
    for (let i = 1; i < beam.length; i++) {
      const [a, y] = beam[i - 1],
        [b, z] = beam[i]
      band(timber, a, b, y, z, 1.37, 'rail', [(i - 1) / 9, i / 9])
    }
    return
  }
  const skin = panels[rail]
  const rib = (a, b, y, z, size = 5.7, type = 'rail') => band(mat, a, b, y, z, size, type, skin.cap)
  band(mat, route ? -0.34 : -0.57, 0.025, 0.018, 0.07, 3.56, 'stripe', skin.kerb)
  band(mat, 0.05, 0.115, 0.04, wall, 8.4, 'shoe', skin.wall)
  rib(0.115, 0.51, wall, wall - 0.008, 4.2, 'shoe')
  if (coping) {
    rib(0.061, 0.058, wall - 0.02, top - 0.036, 3.15)
    rib(0.058, 0.087, top - 0.036, top, 3.15)
    rib(0.087, 0.519, top, top - 0.016, 3.15)
  } else if (cable) {
    for (const z of [wall + 0.15, wall + 0.315, top]) {
      rib(0.275, 0.275, z - 0.035, z)
      rib(0.275, 0.312, z, z - 0.01)
    }
  } else if (beam) {
    // Double corrugation of a pressed steel W-beam. The folds are actual
    // geometry so the two highlights move independently during a turn.
    const low = Math.max(wall + 0.036, top - 0.332)
    let x = 0.26
    for (let i = 0; i < 4; i++) {
      const next = i % 2 ? 0.26 : 0.103
      rib(x, next, low + ((top - low) * i) / 4, low + ((top - low) * (i + 1)) / 4)
      x = next
    }
    rib(x, 0.44, top, top - 0.022)
  } else {
    if (twin) {
      const y = (wall + top) / 2
      rib(0.235, 0.235, y - 0.05, y + 0.019)
      rib(0.235, 0.303, y + 0.019, y + 0.011)
    }
    rib(0.235, 0.235, top - (twin ? 0.087 : 0.175), top - 0.02)
    rib(0.235, 0.271, top - 0.02, top)
    rib(0.271, 0.467, top, top - 0.013)
  }
  if (track.id === 'nami' || taper) band(trim, 0.083, 0.096, wall - 0.071, wall - 0.034, 8, 'shoe')
}
