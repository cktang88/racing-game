import { Color, Matrix4, Path, Vector2 } from 'three'
import { fabrication, rectangle, disc } from './festival.js'
import { nearbyInstances } from './instances.js'
import { brakingZones } from './braking.js'
import { roadSetting } from './road-setting.js'
import { block, dyes, post, tablet, waymarks } from './waymarks.js'

// Cut aluminium numerals remain legible under bloom or coarse mip levels.
const zero = [
  [0.24, 1, 0.76, 1, 1, 0.84, 1, 0.16, 0.76, 0, 0.24, 0, 0, 0.16, 0, 0.84],
  [0.35, 0.78, 0.35, 0.22, 0.42, 0.18, 0.58, 0.18, 0.65, 0.22, 0.65, 0.78, 0.58, 0.82, 0.42, 0.82]
]
const six = [
  [
    0.24, 1, 0.76, 1, 1, 0.84, 1, 0.71, 0.65, 0.71, 0.65, 0.78, 0.58, 0.82, 0.42, 0.82, 0.35, 0.78, 0.35, 0.6,
    0.78, 0.6, 1, 0.47, 1, 0.16, 0.76, 0, 0.24, 0, 0, 0.16, 0, 0.84
  ],
  [0.35, 0.42, 0.35, 0.22, 0.42, 0.18, 0.58, 0.18, 0.65, 0.22, 0.65, 0.37, 0.58, 0.42]
]
const three = [
  [
    0, 1, 0.77, 1, 1, 0.85, 1, 0.6, 0.84, 0.51, 1, 0.42, 1, 0.15, 0.77, 0, 0, 0, 0, 0.19, 0.57, 0.19, 0.65,
    0.24, 0.65, 0.36, 0.57, 0.41, 0.23, 0.41, 0.23, 0.6, 0.57, 0.6, 0.65, 0.65, 0.65, 0.76, 0.57, 0.81, 0,
    0.81
  ]
]
function digit(sheet, glyph, x) {
  const shape = glyph.map(points => {
    const ring = []
    for (let i = 0; i < points.length; i += 2)
      ring.push(new Vector2(x + (points[i] - 0.5) * 0.69, (points[i + 1] - 0.5) * 1.02 - 0.035))
    return ring
  })
  sheet.plate(shape, 0.068, 0, 0x08111b)
}
const metal = 0x949eaa,
  frame = 0x162334
const lip = (x, y) => [
  [-x + 0.1, -y],
  [-x, -y + 0.1],
  [-x, y - 0.1],
  [-x + 0.1, y],
  [x - 0.1, y],
  [x, y - 0.1],
  [x, -y + 0.1],
  [x - 0.1, -y]
]

function highwayMounts() {
  const rack = fabrication()
  rack.panel(lip(1.07, 0.88), 0, 0.15, metal, frame)
  rack.panel(lip(1.034, 0.844), 0.025, 0.05, frame, metal)
  rack.panel(rectangle(0, -1.97, 1.4, 0.119), 0.074, 0.349, metal, frame)
  for (const x of [-0.61, 0.61]) {
    rack.panel(rectangle(x, -1.12, 0.102, 1.78), -0.124, 0.095, frame, metal)
    rack.panel(rectangle(x, -0.955, 0.19, 0.145), -0.065, 0.218, metal)
    rack.rod([x, -1.36, -0.16], [0, -1.964, -0.085], 0.045, frame, 4)
    for (const y of [-0.786, 0.79]) rack.panel(disc(x, y, 0.023, 6), 0.04, 0.03, metal)
  }
  // Unlike the plate, the foot must point squarely into the road slab
  // even when the driver approaches around a hairpin.
  const shoe = fabrication()
  shoe.panel(rectangle(0, 0.01, 0.19, 0.184), 1.09, 1.19, frame, metal)
  shoe.panel(rectangle(0, 0.03, 0.26, 0.46), 1.18, 0.23, metal, frame)
  return { rack, shoe }
}

function highwayPlate(track, d) {
  const plates = fabrication()
  const night = track.id === 'nami'
  const white = new Color(0xf4f8f7).multiplyScalar(night ? 0.56 : 1.08)
  plates.panel(lip(0.97, 0.74), 0.042, 0, white)
  const ink = new Color(d === 60 ? 0xffaa15 : 0xff3c18).multiplyScalar(night ? 1.32 : 1.3)
  plates.panel(rectangle(0, 0.62, 1.88, 0.18), 0.062, 0, ink)
  for (let i = 0; i < 7; i++) {
    const x = -0.825 + i * 0.26
    plates.panel(
      [
        [x - 0.083, -0.69],
        [x + 0.08, -0.69],
        [x + 0.15, -0.575],
        [x - 0.013, -0.575]
      ],
      0.062,
      0,
      ink
    )
  }
  digit(plates, d === 60 ? six : three, -0.41)
  digit(plates, zero, 0.41)
  return plates
}

// Painted figures have a wide downstroke and a finer return stroke. Keep
// the same 60/30 countdown as the dashboard, including on the Roman road.
function figures(sheet, d, paint) {
  const oval = (x, y, w, h) =>
    Array.from(
      { length: 18 },
      (_, i) => new Vector2(x + w * Math.cos((i * Math.PI) / 9), y + h * Math.sin((i * Math.PI) / 9))
    )
  const line = new Path()
  const holes = []
  if (d === 60) {
    line.moveTo(0.31, 0.55)
    line.bezierCurveTo(-0.03, 0.56, -0.38, 0.29, -0.38, -0.08)
    line.bezierCurveTo(-0.38, -0.68, 0.37, -0.68, 0.37, -0.18)
    line.bezierCurveTo(0.37, 0.13, 0.07, 0.26, -0.14, 0.1)
    line.bezierCurveTo(-0.08, 0.33, 0.12, 0.39, 0.31, 0.44)
    holes.push(oval(-0.001, -0.17, 0.154, 0.23))
  } else {
    line.moveTo(-0.34, 0.24)
    line.bezierCurveTo(-0.31, 0.7, 0.36, 0.64, 0.33, 0.28)
    line.bezierCurveTo(0.33, 0.17, 0.26, 0.09, 0.13, 0.04)
    line.bezierCurveTo(0.5, -0.05, 0.45, -0.54, -0.06, -0.54)
    line.bezierCurveTo(-0.28, -0.54, -0.42, -0.39, -0.31, -0.27)
    line.lineTo(-0.21, -0.27)
    line.bezierCurveTo(-0.01, -0.59, 0.24, -0.28, 0.08, -0.12)
    line.lineTo(-0.18, -0.045)
    line.lineTo(-0.18, 0.075)
    line.bezierCurveTo(0.36, 0.24, 0.02, 0.6, -0.21, 0.24)
  }
  const draw = (x, rings) =>
    sheet.plate(
      rings.map(ring => ring.map(p => new Vector2(p.x + x, p.y + 0.047))),
      0.085,
      0,
      paint
    )
  draw(-0.409, [line.getPoints(5), ...holes])
  draw(0.409, [oval(0, 0, 0.367, 0.55), oval(0, 0, 0.149, 0.402)])
}

export function brakeBoards(scene, track, mark) {
  const groups = new Map()
  const updates = []
  for (const d of [60, 30]) {
    for (const { s, side } of brakingZones(track)) {
      const setting = roadSetting(track, s - d)
      if (!groups.has(setting)) groups.set(setting, { anchors: [], all: [], 60: [], 30: [] })
      const group = groups.get(setting)
      const p = track.sample(s - d, -side * 10.34)
      const mount = new Matrix4().makeRotationY(-p.heading + (side * Math.PI) / 2)
      group.anchors.push(mount.setPosition(p.x, p.y, p.z))
      const back = track.sample(s - d - 23)
      const m = new Matrix4().makeRotationY(Math.atan2(back.x - p.x, back.z - p.z))
      m.setPosition(p.x, p.y + 2.01, p.z)
      group[d].push(m)
      group.all.push(m)
      mark?.(m, 2.14, 1.76, 0, setting ? 0.085 : 0.06)
    }
  }
  for (const [setting, group] of groups) {
    const { anchors, all } = group
    if (setting) {
      const { wood, edge, field, paint } = dyes[setting]
      const shoe = fabrication()
      block(shoe, 0, 0, 0.28, 0.24, 1.13, 1.41, wood, edge)
      block(shoe, 0, 0, 0.34, 0.52, 1.18, 0.26, edge, wood)
      updates.push(waymarks(shoe, scene, 'Brake brackets', anchors, setting, 158))
      for (const d of [60, 30]) {
        if (!group[d].length) continue
        const sheet = fabrication()
        post(sheet, setting, -2.03)
        block(sheet, 0, -1.96, 0.53, 0.25, 0.18, 0.56, wood, edge)
        const background = d === 30 ? 0x731722 : setting === 'medieval' ? 0x193862 : field
        tablet(sheet, setting, 1.07, 0.88, background)
        figures(sheet, d, paint)
        updates.push(waymarks(sheet, scene, 'Brake ' + d, group[d], setting, 158))
      }
    } else {
      const { rack, shoe } = highwayMounts()
      for (const d of [60, 30]) {
        if (!group[d].length) continue
        const mesh = highwayPlate(track, d).assemble(scene, 'Brake ' + d, true, group[d])
        updates.push(nearbyInstances(mesh, group[d], 158))
      }
      updates.push(nearbyInstances(rack.assemble(scene, 'Brake mounts', false, all), all, 158))
      updates.push(nearbyInstances(shoe.assemble(scene, 'Brake brackets', false, anchors), anchors, 158))
    }
  }
  return (camera, frustum, sunMap) => {
    for (const update of updates) update(camera, frustum, sunMap)
  }
}
