import { LOOSE } from '../shared/surfaces.js'
import { MINING_ROAD } from '../shared/spire.js'
import { rimSpan } from './caldera-crossing.js'

// Stations follow the race spline. Branches have their own deck all the
// way between expansion joints. The renderer and tyre mixer use the same
// boundaries, including where the last straight wraps around the grid.
const streets = {
  vale: [
    [0, 'court'], [154, 'town'], [460, 'quay'], [615, 'farmland'], [870, 'keep'],
    [1020, 'quay'], [1210, 'town'], [1410, 'keep'], [1580, 'farmland'], [1810, 'keep'],
    [2020, 'farmland'], [2270, 'quay'], [2370, 'farmland'], [2680, 'keep'], [2960, 'farmland'],
    [3160, 'town'], [3320, 'quay'], [3712, 'keep'], [3780, 'town'], [3975, 'court']
  ],
  spire: [
    [0, 'grid'], [198, 'logging'], [854, 'ridge'], [1170, 'trestle'],
    [1340, 'ridge'], [1650, 'wash'], [1850, 'trestle'], [2250, 'ridge'], [2420, 'works'],
    [2710, 'ridge'], [3110, 'wash'], [3300, 'ridge'], [MINING_ROAD[0], 'haul'], [MINING_ROAD[1], 'ridge'], [4110, 'grid']
  ],
  delta: [
    [0, 'circus'], [316, 'via'], [622, 'forum'], [958, 'via'], [1220, 'forum'],
    [1710, 'via'], [1840, 'arcus'], [2305, 'catch'], [2321, 'via'], [2560, 'ripa'],
    [2800, 'forum'], [3070, 'via'], [3500, 'ripa'], [3860, 'forum'], [4270, 'via'],
    [4580, 'forum'], [4880, 'ripa'], [5120, 'via'], [5790, 'forum'], [6010, 'circus']
  ],
  lido: [
    [0, 'grid'],
    // Keep the beach road and its approaches continuous from the first
    // seafront steps to the marina, including the market stalls.
    [134, 'cliff'],
    [644, 'strand'],
    [714, 'cove'],
    [858, 'cliff'],
    [1032, 'town'],
    // The jump's guides begin 9.5 m after the Marina Cut rejoins.
    // Keep the exposed headland on masonry through the aqueduct.
    [1210, 'cliff'],
    [1745, 'strand'],
    [1900, 'castello'],
    [1940, 'cliff'],
    [2260, 'quay'],
    [2418, 'cliff'],
    [2660, 'grid']
  ],
  caldera: [
    [0, 'grid'],
    [184, 'works'],
    [476, 'wash'],
    [666, 'ridge'],
    [832, 'ore'],
    [1030, 'works'],
    [1252, 'salt'],
    [1406, 'ridge'],
    [1520, 'wash'],
    [1746, 'trestle'],
    [1875, 'wash'],
    [1950, 'works'],
    [2142, 'ridge'],
    [2302, 'salt'],
    [2412, 'ridge'],
    [rimSpan.start, 'trestle'],
    [2695, 'works'],
    [2815, 'grid']
  ],
  nami: [
    [0, 'grid'],
    [203, 'yard'],
    [502, 'avenue'],
    [684, 'underpass'],
    [786, 'arcade'],
    [960, 'avenue'],
    [1084, 'arcade'],
    [1234, 'wharf'],
    [1430, 'containers'],
    [1620, 'yard'],
    [1810, 'skyway'],
    [2300, 'underpass'],
    [2500, 'wharf'],
    [2664, 'arcade'],
    [2790, 'grid']
  ]
}
const branches = {
  vale: ['tide', 'pontoon', 'town'],
  spire: ['hollow', 'highline', 'trestle'],
  delta: ['forum', 'via', 'catch'],
  lido: ['tide', 'pontoon', 'castello'],
  caldera: ['mine', 'highline', 'trestle'],
  nami: ['containers', 'skyway', 'containers']
}
export const districts = {
  court: { surface: 'piazza', rail: 0 },
  farmland: { surface: 'arena', rail: 2 },
  keep: { surface: 'basalt', rail: 1 },
  circus: { surface: 'arena', rail: 0 },
  via: { surface: 'basalt', rail: 1 },
  forum: { surface: 'piazza', rail: 3 },
  ripa: { surface: 'quayside', rail: 2 },
  arcus: { surface: 'basalt', rail: 1 },
  catch: { surface: 'pier', rail: 1 },
  grid: { surface: 'asphalt', rail: 0 },
  cliff: { surface: 'quayside', rail: 1 },
  quay: { surface: 'quayside', rail: 2 },
  town: { surface: 'piazza', rail: 3 },
  strand: { surface: 'piazza', rail: 3 },
  castello: { surface: 'piazza', rail: 3 },
  cove: { surface: 'beach', rail: 2 },
  tide: { surface: 'pier', rail: 1 },
  pontoon: { surface: 'pier', rail: 2 },
  works: { surface: 'cinder', rail: 1 },
  haul: { surface: 'hardpan', rail: 3 },
  logging: { surface: 'gravel', rail: 3 },
  hollow: { surface: 'forest', rail: 3 },
  wash: { surface: 'hardpan', rail: 3 },
  ridge: { surface: 'shale', rail: 0 },
  ore: { surface: 'cinder', rail: 1 },
  mine: { surface: 'steel', rail: 1 },
  highline: { surface: 'gravel', rail: 2 },
  salt: { surface: 'saltpan', rail: 2 },
  trestle: { surface: 'steel', rail: 1 },
  yard: { surface: 'dock', rail: 1 },
  containers: { surface: 'steel', rail: 1 },
  avenue: { surface: 'asphalt', rail: 2 },
  underpass: { surface: 'steel', rail: 3 },
  arcade: { surface: 'brick', rail: 3 },
  skyway: { surface: 'sky', rail: 2 },
  wharf: { surface: 'dock', rail: 1 }
}
export function district(id, s, route) {
  if (route) return branches[id][route - 1]
  const changes = streets[id]
  let i = changes.length - 1
  while (i > 0 && s < changes[i][0]) i--
  return changes[i][1]
}
function roadSurface(id, name) {
  if (id === 'spire' && name === 'works') return 'pier'
  if (name === 'grid' && (id === 'spire' || id === 'caldera')) return 'shale'
  return districts[name].surface
}
export function surfaceAt(track, s, route) {
  return roadSurface(track.id, district(track.id, track.local(s), route))
}
// Sample the centre of the deposit even when its tail crosses a deck joint.
// In particular, the last four metres of the drift at 1,335 m lie on shale.
export function loosePatch(track, station, x) {
  for (const p of track.dirt) {
    if (Math.abs(p.s - station) < LOOSE.span && Math.abs(x - p.x) < LOOSE.half) return p
  }
  return null
}

export function depositKind(track, patch) {
  if (patch && track.surface === 'sand' && surfaceAt(track, patch.s) === 'steel')
    return track.id === 'caldera' ? 'ash' : 'scree'
  return track.surface
}

// Loose shoulders can begin before a change of terrain. The damp sand
// left by the surf starts on the last paving stones above the cove.
export function shoulderBed(track, [start, end]) {
  if (track.id === 'lido' && surfaceAt(track, end - 0.01) === 'beach') return 'beach'
  if (track.id === 'spire' && surfaceAt(track, start) === 'gravel') return 'forest'
}
export function splitStreets(track, sections) {
  const intervals = []
  for (const span of sections) {
    let start = span.start
    const add = end => {
      const id = district(track.id, (start + end) / 2, span.route)
      intervals.push({ ...span, start, end, id, rail: districts[id].rail, surface: roadSurface(track.id, id) })
      start = end
    }
    if (!span.route) for (const [s] of streets[track.id]) if (s > start && s < span.end) add(s)
    add(span.end)
  }
  return intervals
}

// Tiled survey patches. Keep true scale on both the primary spline and
// the shorter inner road. Three channels share exactly the same UVs.
export const scans = {
  arena: 'packed sand',
  beach: 'dense_sand',
  basalt: 'basoli',
  saltpan: 'mud_cracked_dry_03',
  cinder: 'dry_ground_rocks',
  slab: 'cracked_concrete_02',
  piazza: 'patterned_cobblestone',
  quayside: 'cobblestone_pavement',
  pier: 'dark_wooden_planks',
  steel: 'metal_plate_02',
  hardpan: 'road_damaged_2',
  gravel: 'gravel_ground_01',
  forest: 'forest_ground_04',
  foundry: 'hangar_concrete_floor',
  dock: 'chipped_concrete',
  brick: 'red_sandstone_pavement',
  sky: 'dirty_concrete'
}
// The exposed ridges use the same survey at a different stone size,
// mineral colour and compaction. Ship only one copy of each texture.
const source = name => name === 'shale' ? 'gravel' : name
export function tilesFor(id) {
  const names = [...streets[id].map(change => change[1]), ...branches[id]]
  return [...new Set(names.map(key => source(roadSurface(id, key))))].filter(tile => tile !== 'asphalt')
}
export const scanPath = (name, part) => '/road/sections/' + source(name) + '-' + part + '.webp'
