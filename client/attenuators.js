import { Color, Matrix4 } from 'three'
import { fabrication, rectangle, disc } from './festival.js'
import { nearbyInstances } from './instances.js'
import { dividerRoom } from './ribbons.js'
import { forkSetting } from './road-setting.js'
import { dyes, block, waymarks } from './waymarks.js'

// A laminated steel crash attenuator sits behind the tapered concrete toe.
// Orient it along the bisector, leaving room on both sides for the rails.
export function saddle(track, cut) {
  const center = s => track.sample(s, cut.side * (track.edge(s, cut.side, cut) + 0.5 * dividerRoom(cut, s)))
  let s = cut.start
  while (s < (cut.start + cut.end) / 2 && dividerRoom(cut, s) < 2.15) s += 0.25
  const nose = center(s)
  const back = center(s + 2.6)
  const bearing = Math.atan2(back.x - nose.x, nose.z - back.z)
  const grade = Math.atan2(back.y - nose.y, Math.hypot(back.x - nose.x, back.z - nose.z))
  return new Matrix4()
    .makeRotationY(-bearing)
    .multiply(new Matrix4().makeRotationX(grade))
    .setPosition(nose.x, nose.y, nose.z)
}

function crashCushions(scene, track, mounts) {
  const frame = fabrication(),
    lights = fabrication()
  const dark = 0x1b2532,
    steel = 0x69778a,
    bolt = 0xc5d1d8,
    amber = 0xf4620e
  const bright = new Color(track.id === 'nami' ? 0x67edff : 0xffc93e).multiplyScalar(2.1)
  const white = new Color(0xfffae2).multiplyScalar(1.7)
  const box = (x, y, w, h, z, d, color, edge) => frame.panel(rectangle(x, y, w, h), z, d, color, edge)
  const cap = (w, y, h, r) => [
    [-w + r, y - h],
    [-w, y - h + r],
    [-w, y + h - r],
    [-w + r, y + h],
    [w - r, y + h],
    [w, y + h - r],
    [w, y - h + r],
    [w - r, y - h]
  ]
  // The two decks can be metres apart vertically. Anchor the bracket
  // to the main structure at the end of the dividing wall.
  box(0, -0.087, 0.88, 0.2, 0.164, 2.74, 0x56606d, 0x303645)
  for (const z of [-0.24, -1.02, -2.12]) {
    box(0, -0.258, 1.94, 0.2, z, 0.16, steel, dark)
    box(0, -0.156, 1.94, 0.026, z + 0.036, 0.223, bolt, steel)
  }
  box(0, 0.17, 0.44, 0.22, -0.03, 2.42, steel, dark)
  for (let i = 0; i < 4; i++) {
    const z = -0.56 * i
    frame.panel(cap(0.324, 0.67, 0.516, 0.09), z, 0.535, amber, 0xb4360b)
    for (const x of [-0.28, 0.28]) {
      box(x, 0.22, 0.09, 0.38, z - 0.12, 0.13, dark, steel)
      box(x, 0.04, 0.19, 0.075, z - 0.073, 0.23, bolt, steel)
      box(x, 1.177, 0.048, 0.054, z - 0.04, 0.445, bolt, steel)
    }
    for (const y of [0.36, 0.58, 0.8, 1.02]) {
      box(0, y, 0.7, 0.084, z - 0.005, 0.541, 0xff9a2e, amber)
      for (const x of [-0.35, 0.35])
        frame.rod([x, y + 0.01, z - 0.1], [x, y + 0.01, z - 0.42], 0.014, bolt, 6)
    }
  }
  frame.panel(cap(0.339, 0.698, 0.531, 0.08), 0.042, 0.09, 0xff8a14, amber)
  frame.panel(cap(0.3, 0.752, 0.363, 0.047), 0.067, 0.033, dark, steel)
  for (const d of [-1, 1]) {
    for (const y of [0.278, 1.149]) frame.panel(disc(d * 0.224, y, 0.027, 8), 0.055, 0.022, bolt, dark)
    lights.panel(
      [
        [0.263 * d, 0.752],
        [0.033 * d, 0.984],
        [0.033 * d, 0.52]
      ],
      0.073,
      0,
      white
    )
    lights.panel(rectangle(d * 0.164, 0.447, 0.195, 0.048), 0.073, 0, bright)
  }
  box(0, 1.238, 0.492, 0.052, -0.08, 0.37, dark, steel)
  box(0, 1.286, 0.31, 0.057, -0.14, 0.25, steel, dark)
  lights.panel(cap(0.142, 1.365, 0.063, 0.03), -0.145, 0.216, bright, bright)
  return [
    nearbyInstances(frame.assemble(scene, 'Impact absorbers', false, mounts), mounts, 145),
    nearbyInstances(lights.assemble(scene, 'Divergence lamps', true, mounts), mounts, 216)
  ]
}

// Bed a single dressed milestone or split post on two transverse bearers.
// They key into the end of the main verge even on a climbing side road.
function forkPost(scene, setting, mounts) {
  const m = fabrication()
  const { field, paint, edge, wood, trim } = dyes[setting]
  const stone = setting === 'roman'
  for (const z of [0.06, -0.36]) block(m, 0, -0.144, 1.91, 0.218, z, 0.21, edge, edge)
  block(m, 0, 0.048, 0.75, 0.19, 0.07, 0.74, wood, edge)
  if (stone) {
    block(m, 0, 0.179, 0.651, 0.08, 0.035, 0.63, edge, wood)
    block(m, 0, 0.747, 0.57, 1.096, 0.01, 0.56, wood, edge)
    block(m, 0, 1.289, 0.65, 0.094, 0.048, 0.64, trim, edge)
    m.panel(
      [
        [-0.334, 1.322],
        [0.334, 1.322],
        [0, 1.514]
      ],
      0.054,
      0.656,
      wood,
      edge
    )
    m.panel(disc(0, 1.398, 0.055, 10), 0.064, 0.025, field, edge)
  } else {
    m.panel(
      [
        [-0.23, 0.11],
        [0.21, 0.11],
        [0.24, 1.36],
        [0.092, 1.456],
        [-0.073, 1.49],
        [-0.246, 1.414]
      ],
      0.009,
      0.46,
      wood,
      edge
    )
    for (const y of [0.258, 1.24]) {
      for (let i = 0; i < 3; i++)
        block(m, 0, y + i * 0.041, 0.518, 0.039, 0.031, 0.505, i === 1 ? edge : trim, edge)
    }
    m.panel(
      [
        [-0.145, 1.436],
        [-0.117, 1.306],
        [-0.094, 1.46]
      ],
      0.013,
      0,
      edge
    )
  }
  // A pair of opposing hand-painted barbs reads from either racing line.
  block(m, 0, 0.782, 0.66, 0.734, 0.042, 0.108, trim, edge)
  block(m, 0, 0.782, 0.6, 0.676, 0.045, 0, field)
  for (const d of [-1, 1]) {
    m.panel(
      [
        [0.025, 0.516],
        [0.266, 0.782],
        [0.025, 1.048],
        [0.025, 0.892],
        [0.114, 0.782],
        [0.025, 0.672]
      ].map(([x, y]) => [d * x, y]),
      0.05,
      0,
      paint
    )
  }
  return waymarks(m, scene, 'Fork marker', mounts, setting, 158)
}

export function attenuators(scene, track) {
  const groups = new Map()
  for (const cut of track.cuts) {
    const setting = forkSetting(track, cut)
    if (!groups.has(setting)) groups.set(setting, [])
    groups.get(setting).push(saddle(track, cut))
  }
  const update = []
  for (const [setting, mounts] of groups) {
    if (setting) update.push(forkPost(scene, setting, mounts))
    else update.push(...crashCushions(scene, track, mounts))
  }
  return (camera, frustum, sunMap) => {
    for (const tick of update) tick(camera, frustum, sunMap)
  }
}
