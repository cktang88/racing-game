import { courseKit } from './course-kit.js'
import * as T from 'three'
import { pickupRows } from '../shared/course.js'
import { JUMP, LOOSE, PAD, shoulderInset } from '../shared/surfaces.js'

export const streetPaintPath = id => '/road/' + (id === 'delta' || id === 'vale' ? 'delta' : courseKit(id)) + '-paint.webp'

// Six edge treatments share the left half of a sheet. The second half
// holds three wide, one-off stamps. v=0 is behind a car facing forward.
const band = i => [(16 + 168 * i) / 2048, (152 + 168 * i) / 2048]
const ribbon = Array.from({ length: 6 }, (_, i) => band(i))
const stamp = i => [
  1040 / 2048,
  2032 / 2048,
  (1536 - 512 * (i + 1) + 16) / 1536,
  (1536 - 512 * i - 16) / 1536
]

// Offset to the inside of the painted kerb, width, repeat every n metres.
// The same shoulder runs either way round a corner and tapers at forks.
const edgePaint = {
  cliff: [0, 0.83, 0.58, 11.5],
  quay: [1, 0.82, 1.07, 16],
  regatta: [2, 1.08, 0.61, 27],
  tide: [3, 0.66, 0.38, 5.4],
  pontoon: [3, 0.66, 0.38, 5.4],
  town: [4, 0.84, 0.83, 10.2],
  works: [0, 0.86, 0.82, 9.8],
  ore: [1, 0.81, 1.22, 15],
  mine: [2, 0.66, 0.46, 7.5],
  trestle: [2, 0.83, 0.82, 7.5],
  highline: [3, 0.63, 0.49, 10],
  salt: [3, 0.89, 0.76, 13.8],
  wash: [4, 0.85, 0.84, 9.7],
  yard: [0, 0.83, 1.06, 16],
  wharf: [0, 0.83, 1.06, 16],
  containers: [1, 0.88, 0.74, 10.8],
  avenue: [2, 1.11, 0.72, 14.4],
  underpass: [3, 0.88, 0.81, 15],
  arcade: [4, 0.84, 0.63, 10.6],
  skyway: [5, 0.93, 0.58, 15.9]
}

const places = {
  vale: [[142, 0], [507, 1], [690, 2], [890, 0], [1160, 1], [1450, 2], [1520, 1], [1730, 0], [2150, 2], [2380, 1], [2700, 2], [2850, 0], [3090, 1], [3250, 0], [3690, 2], [3820, 1]],
  spire: [[320, 2], [530, 1], [1010, 0], [1380, 2], [1900, 1], [2240, 1], [2775, 0], [3350, 2], [4090, 0]],
  delta: [[370, 0], [610, 1], [787, 2], [1420, 1], [1970, 2], [2340, 0], [2830, 1], [3150, 2], [3980, 2], [4700, 1], [4930, 0], [5620, 0]],
  lido: [
    [511, 2],
    [640, 0],
    [715, 0],
    [760, 1],
    [914, 1],
    [1052, 0],
    [1391, 2],
    [1475, 1],
    [1655, 2],
    [1748, 0],
    [1849, 0],
    [1931, 1],
    [2276, 2],
    [2365, 0],
    [2448, 2],
    [2606, 1]
  ],
  caldera: [
    [603, 1],
    [891, 0],
    [1001, 1],
    [1347, 2],
    [1392, 2],
    [1645, 1],
    [1759, 0],
    [2327, 2],
    [2394, 2],
    [2602, 0],
    [2799, 1]
  ],
  nami: [
    [294, 1],
    [516, 0],
    [609, 2],
    [662, 0],
    [718, 1],
    [801, 0],
    [862, 0],
    [964, 0],
    [1035, 2],
    [1290, 1],
    [1383, 1],
    [1501, 1],
    [1830, 2],
    [1955, 2],
    [2140, 2],
    [2271, 2],
    [2424, 1],
    [2556, 1],
    [2697, 0],
    [2754, 0]
  ]
}

// Leave space around interactive artwork, even when stationing changes.
// Never project a broad marking over the split or a shortcut arrow.
export function streetStamps(track) {
  return places[track.id].filter(
    ([s]) =>
      s > 36 &&
      s < track.length - 46 &&
      !track.cuts.some(c => s > c.start - 30 && s < c.end + 18) &&
      !track.ramps.some(p => s >= p.s - JUMP.run - JUMP.guide - 6 && s <= p.s + 7) &&
      !track.dirt.some(p => Math.abs(p.s - s) < LOOSE.span + 6) &&
      !track.pads.some(p => Math.abs(p.s - s) < PAD.span + 6) &&
      !pickupRows[track.id].some(row => Math.abs(s - row) < 12)
  )
}

export function streetMarkings(track, strip, loader) {
  const map = loader.load(streetPaintPath(track.id))
  map.colorSpace = T.SRGBColorSpace
  map.wrapT = T.RepeatWrapping
  map.anisotropy = 6
  const wet = track.id === 'nami'
  const paint = new T.MeshStandardMaterial({
    name: wet ? 'Nami markings' : 'Worn markings',
    map,
    transparent: true,
    opacity: wet ? 0.72 : 0.79,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    roughness: wet ? 0.42 : 0.78,
    emissiveMap: map,
    emissive: new T.Color().setScalar(wet ? 0.16 : 0.035),
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  })
  paint.userData.painted = true
  const h = 0.011
  const decal = (x1, x2, from, to, repeat, step, route, region) =>
    strip(paint, x1, x2, h, h, from, to, repeat, step, route, false, region)
  for (const [at, slot] of streetStamps(track)) {
    decal(-7.99, 7.99, at - 4, at + 4, 1, 0.5, 0, stamp(slot))
  }
  return section => {
    const { id, edge, route, cut, start, end, divider } = section
    if (track.id === 'vale') return
    const info = edgePaint[id]
    if (!info) return
    const [key, from, width, every] = info
    const length = route ? cut.length : end - start
    for (const side of [-1, 1]) {
      if (divider(side)) continue
      // The local X direction goes from the outer line into the lane.
      const w = route ? Math.min(0.42, width) : width
      const boundary = offset => {
        const x = edge(side, -offset)
        if (route || cut) return x
        return s => x - side * Math.max(0, shoulderInset(track, s, side) - from + 0.06)
      }
      decal(
        boundary(from),
        boundary(from + w),
        start,
        end,
        Math.max(1, Math.round(length / every)),
        0.92,
        route,
        ribbon[key]
      )
    }
    // Inset crane tracks run through the harbour apron. The double line
    // separates delivery lanes in the works and the two sides of the arcade.
    if (!route && !cut && ['quay', 'works', 'yard', 'wharf', 'ore', 'arcade', 'underpass'].includes(id)) {
      for (const side of [-1, 1]) {
        const x = side * (wet ? 2.81 : track.id === 'lido' ? 4.36 : 3.14)
        decal(x - 0.26, x + 0.26, start, end, Math.max(1, Math.round(length / 12)), 1.02, route, ribbon[5])
      }
    }
  }
}
