import { oreLine, oreTravel } from './rail.js'
import { rimCrossing, rimSpan } from './caldera-crossing.js'
import { geothermal } from './caldera-thermal.js'
import { foundation } from './caldera-geology.js'
import { refiningYard } from './caldera-salt.js'
import { reclaimer } from './caldera-reclaimer.js'
import { gallery } from './caldera-gallery.js'
import { windPump, hopperTrain } from './caldera-works.js'
import { spanWire } from './overhead.js'
import { randomSource } from './caldera-materials.js'

const ash = 0x303238,
  steel = 0x56656a,
  ochre = 0xe99132,
  red = 0xb4462b,
  iron = 0x633b30,
  cream = 0xf9e0ab
const { sin, cos, PI, hypot } = Math

// Rectangular sections for mine timbers, steel trusses and bridge bents.
// The same profile works in world space between two points on a curve.
function beam(mesh, a, b, width, depth, color) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2]
  const h = hypot(dx, dz),
    len = hypot(dx, dy, dz)
  const c = h ? dx / h : 1,
    s = h ? dz / h : 0
  const u = [(s * width) / 2, 0, (-c * width) / 2]
  const v = [(-c * dy * depth) / (2 * len), (h * depth) / (2 * len), (-s * dy * depth) / (2 * len)]
  function ends(p) {
    const corner = (x, y) => [
      p[0] + u[0] * x + v[0] * y,
      p[1] + u[1] * x + v[1] * y,
      p[2] + u[2] * x + v[2] * y
    ]
    return [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)]
  }
  const start = ends(a),
    end = ends(b)
  for (let j = 0; j < 4; j++) {
    const k = (j + 1) % 4
    const offset = (a[0] + a[1] + a[2]) * 0.057
    const u = offset + len / 5,
      v = offset + (j % 2 ? depth : width) / 5
    mesh.face([start[j], end[j], end[k], start[k]], color, j === 0 ? 0.57 : j === 2 ? 1 : 0.86, [
      offset,
      offset,
      u,
      offset,
      u,
      v,
      offset,
      v
    ])
  }
  mesh.face(start, color)
  mesh.face(end.reverse(), color)
}

// Profiles for the taper of the double stacks and the riveted water tank.
// The last duplicated vertex shares its normal with the first across the UV seam.
function turnedShell(mesh, place, x, z, rings, slices = 24) {
  const repeat = Math.max(1, Math.round(Math.max(...rings.map(row => row[1]))))
  let last
  for (const [y, r, tone, shade = 1] of rings) {
    const row = []
    for (let i = 0; i < slices; i++) {
      const a = (2 * PI * i) / slices
      row.push(
        mesh.vertex(place(x + r * sin(a), y, z - r * cos(a)), tone, shade, (repeat * i) / slices, y / 5)
      )
    }
    row.push(mesh.repeat(row[0], repeat, y / 5))
    if (last) mesh.join(row, last)
    last = row
  }
}

// Each sign occupies one eighth of the sheet, including curved panels
// on the tank. Turn the clearance paint with the tunnel uprights.
function printUV(slot, { left = 0.003, right = 0.997, vertical = false } = {}) {
  const top = 1 - slot * 0.125 - 0.001,
    bottom = top - 0.123
  return vertical
    ? [left, top, left, bottom, right, bottom, right, top]
    : [left, bottom, right, bottom, right, top, left, top]
}

function plate(mesh, place, slot, x, y, z, w, h) {
  mesh.face(
    [
      place(x - w / 2, y - h / 2, z),
      place(x + w / 2, y - h / 2, z),
      place(x + w / 2, y + h / 2, z),
      place(x - w / 2, y + h / 2, z)
    ],
    0xffffff,
    1,
    printUV(slot, { vertical: h > w })
  )
}

export function trusses({ track, frame, spans, batch, ground }) {
  const ridge = track.cuts[1]
  // End each approach at its arch bearing. At Eagle Ridge use common
  // piers at the fork and merge, then support the two roads separately.
  const courses = []
  for (const [a, b] of spans) {
    if (a === rimSpan.start) courses.push([a - 23, a], [rimSpan.end, b + 23])
    else if (a <= ridge.start && b >= ridge.end)
      courses.push(
        [a - 23, ridge.start],
        [ridge.start, ridge.end],
        [ridge.end, b + 23],
        [ridge.start, ridge.end, ridge.route]
      )
    else courses.push([a - 23, b + 23])
  }
  for (const [start, end, route = 0] of courses) {
    const color = route ? ochre : iron
    const bays = Math.ceil((end - start) / 15)
    const joint = i => {
      const s = start + ((end - start) * i) / bays
      const p = track.sample(s, 0, route)
      // The lower carriageway narrows to 2.5 m on the left at both
      // junctions. Follow that edge instead of hanging out over the gap.
      const left = route
        ? -2.55
        : s >= ridge.start && s <= ridge.end
          ? -Math.min(7.5, track.edge(s, -1, ridge) - 0.8)
          : -7.5
      return { s, p, here: frame(p), width: [left, route ? 2.55 : 7.5] }
    }
    let current = joint(0)
    for (let i = 1; i <= bays; i++) {
      const { s, p, here, width } = current
      const next = joint(i)
      const m = batch('timber', p.x, p.z)
      // The rim arch has its own transverse bearing at each end.
      if (s !== rimSpan.end && !(route && i === 1)) {
        const fork = s === ridge.start || s === ridge.end
        const [left, right] = fork ? [-8.7, 7.5] : width
        beam(m, here(left, -1.6), here(right, -1.6), 1.58, 1.36, steel)
        if (fork) beam(m, here(left, -2.88), here(right, -2.88), 1.38, 1.6, iron)
        for (const x of [left, right]) {
          const foot = Math.min(-11.5, foundation(here, ground, x * 0.78))
          beam(m, here(x * 0.78, foot), here(x * 0.78, -1.12), 1.35, 1.25, 0xb98a67)
          beam(m, here(x * 0.78, -10), here(x, -2), 0.54, 0.7, color)
        }
        beam(m, here(left * 0.78, -11), here(right * 0.78, -11), 0.63, 0.7, iron)
        beam(m, here(left * 0.78, -10.8), here(right * 0.78, -2), 0.51, 0.4, iron)
      }
      for (let side = 0; side < 2; side++) {
        const x = width[side],
          nx = next.width[side]
        beam(m, here(x, -1.03), next.here(nx, -1.03), 0.54, 0.62, ash)
        beam(m, here(x, -3.5), next.here(nx, -3.5), 0.4, 0.5, color)
        beam(m, here(x, -1.25), next.here(nx, -3.45), 0.25, 0.3, color)
        beam(m, here(x, -3.45), next.here(nx, -1.25), 0.25, 0.3, color)
      }
      current = next
    }
  }
}

// The mine follows the tighter, lower line. Separate rows are used for the
// excavation and the daylight face so the roof and portals close the shell.
export function* adit({ track, frame, batch }) {
  const start = 308,
    end = 392
  const cut = track.cuts[0]
  const pos = s => frame(cut.point(s, 0))
  const m = batch('hardware', 85, -280, true),
    timber = batch('timber', 85, -280, true),
    rock = batch('vault', 85, -280, true)
  const lamps = batch('bulbs', 85, -280),
    sign = batch('print', 85, -280),
    glow = batch('glow', 85, -280)
  const haloUV = [0, 0, 1, 0, 1, 1, 0, 1]
  const rand = randomSource(216)
  const opening = [
    [-5.85, -5],
    [-5.85, 1.3],
    [-6.1, 4.65],
    [-5.98, 8],
    [-5.8, 10.9],
    [-4, 12.1],
    [-1.5, 12.8],
    [2, 12.8],
    [4.4, 12.2],
    [5.8, 11],
    [6.1, 8],
    [6.25, 5],
    [5.99, 2],
    [5.8, -5]
  ]
  // Heavy sleeper cribbing braces the loose bank on the approach.
  // Ribbed piles sit outside the crash rail and step down ahead of
  // the jamb, with an exposed water main on separate brackets.
  for (let i = 0; i <= 5; i++) {
    const s = 288 + 3.86 * i
    const at = pos(s),
      next = pos(s + 3.92)
    const width = 8.72 + 0.39 * sin(i * 0.8)
    const back = 8.72 + 0.39 * sin((i + 1) * 0.8)
    const level = 0.92 + 0.52 * sin(i * 0.58)
    for (const x of [width - 0.28, width + 0.06]) beam(m, at(x, -3), at(x, level + 0.19), 0.31, 0.104, iron)
    beam(m, at(width - 0.13, -2.97), at(width - 0.13, level + 0.17), 0.107, 0.38, steel)
    beam(m, at(width - 0.27, level + 0.18), at(width + 0.12, level + 0.18), 0.35, 0.09, ochre)
    for (const y of [level - 0.14, level - 0.46, level - 0.92]) {
      beam(m, at(width - 0.36, y), at(width - 0.22, y), 0.117, 0.132, steel)
    }
    beam(m, at(width - 0.23, 0.22), at(width - 1.14, 0.22), 0.21, 0.143, iron)
    beam(m, at(width - 0.27, -0.39), at(width - 0.96, 0.21), 0.141, 0.11, steel)
    beam(m, at(width - 0.83, 0.34, -0.12), at(width - 0.83, 0.34, 0.14), 0.44, 0.44, ochre)
    if (i === 5) continue
    for (let j = 0; j < 9; j++) {
      const y = 0.88 + 0.5 * sin(i * 0.58) - j * 0.306
      beam(timber, at(width + 0.15, y), next(back + 0.15, y), 0.23, 0.294, j % 3 === 1 ? 0x98745c : 0x77574a)
    }
    const a = at(width - 0.83, 0.38),
      b = next(back - 0.83, 0.38)
    const yaw = cut.point(s, 0).heading,
      turn = cut.point(s + 3.92, 0).heading
    const corner = (p, f, k) => [
      p[0] + 0.171 * cos(k) * cos(f),
      p[1] + 0.171 * sin(k),
      p[2] + 0.171 * cos(k) * sin(f)
    ]
    for (let n = 0; n < 10; n++) {
      const u = (n * PI) / 5,
        v = ((n + 1) * PI) / 5
      m.face(
        [corner(a, yaw, u), corner(a, yaw, v), corner(b, turn, v), corner(b, turn, u)],
        0x758489,
        0.83 + 0.23 * sin(u)
      )
    }
  }
  let inside, outside
  for (let s = start; s <= end; s += 2) {
    if ((s - start) % 32 === 0) yield
    const t = (s - start) / (end - start),
      height = sin(t * PI)
    const hf = pos(s)
    const roof = 16 + 7 * height + 2 * sin(t * PI * 4) + 1.3 * rand()
    const lo = -7.28 - 4.48 * height
    const shell = [
      [lo, -8],
      [lo, 3],
      [lo - 0.33, 6],
      [lo, 9],
      [lo + 0.33, 15],
      [lo + 0.91, roof + 1],
      [lo + 3, roof + 1.3],
      [1, roof + 2],
      [8, roof + 2.3],
      [14, roof + 3],
      [22, roof + 2],
      [27, roof - 3],
      [31, roof - 7],
      [35, -8]
    ]
    const bore = [],
      skin = []
    for (let i = 0; i < opening.length; i++) {
      const [x, y] = opening[i]
      const [x1, y1] = shell[i]
      const daylight = Math.max(0, 1 - Math.min(s - start, end - s) / 16)
      const lamp = Math.max(0, cos(((s - start) * PI) / 4))
      const power = lamp * (y > 4 && y < 6 ? 0.87 : y < 10 ? 0.12 : 0.32)
      const light = 0.147 + 0.44 * daylight + 0.059 * rand() + power
      const insideTint = power > 0.15 ? 0xff9960 : daylight > 0.1 ? 0xb37c67 : 0x726674
      bore.push(
        rock.vertex(hf(x + (rand() - 0.5) * 0.44, y + rand() * 0.37), insideTint, light, s / 10, i * 0.26)
      )
      const tint = i === 3 ? 0xfbaf71 : i < 3 ? 0xcb7645 : 0xe69759
      skin.push(rock.vertex(hf(x1 + rand() * 0.65, y1), tint, 0.76 + rand() * 0.23, s / 13, i * 0.34))
    }
    if (s === start || s === end) {
      // Fan a front wall from the arch to the exposed rim, preserving the
      // stone's horizontal bedding on the broad face of the portal.
      const rim = [],
        jamb = []
      for (let i = 0; i < opening.length; i++) {
        for (const [a, b] of [
          [bore, jamb],
          [skin, rim]
        ]) {
          const j = a[i] * 3
          const p = rock.positions.slice(j, j + 3)
          const vertex = rock.vertex(p, 0xe7945b, b === rim ? 0.94 : 0.64, p[2] / 14, p[1] / 10)
          rock.seams.push(a[i], vertex)
          b.push(vertex)
        }
      }
      rock.join(rim, jamb)
    }
    if (inside) {
      rock.join(inside, bore)
      rock.join(skin, outside)
    }
    inside = bore
    outside = skin
  }
  for (let s = start; s <= end; s += 4) {
    if ((s - start) % 24 === 0) yield
    const here = pos(s),
      next = pos(s + 4)
    const portal = s === start || s === end
    for (const side of [-1, 1]) {
      // At the inside of the portal the long portrait boom swings
      // wider than the lamp cage. Recess the first two bays into the wall.
      const setback = d => (side < 0 ? Math.min(0.68, Math.max(0, (328 - d) * 0.055)) : 0)
      const shift = setback(s),
        following = setback(s + 4)
      const place = (x, h, d) => here(x + shift * side, h, d)
      const after = (x, h, d) => next(x + following * side, h, d)
      const sideBeam = (x, y, u, v, width, color) =>
        beam(width > 0.3 ? timber : m, place(side * x, y), place(side * u, v), width, width, color)
      if (portal || s % 8 === 4) {
        sideBeam(5.08, -2, 5.08, 10.8, portal ? 0.68 : 0.42, portal ? ochre : 0x392d30)
        sideBeam(5, 8.8, 3.5, 10.8, 0.35, portal ? ash : 0x44353b)
        sideBeam(5.08, -1.2, 5.08, 1.53, 0.71, ash)
        sideBeam(5.08, 1.56, 5.08, 1.76, 0.72, ochre)
        beam(m, place(side * 4.98, 4.78, -0.34), place(side * 4.98, 4.78, 0.41), 0.79, 0.62, ash)
        beam(m, place(side * 4.82, 5.12, -0.47), place(side * 4.82, 5.12, 0.5), 0.97, 0.12, 0x7b563b)
        beam(lamps, place(side * 4.53, 4.81, -0.35), place(side * 4.53, 4.81, 0.35), 0.14, 0.35, 0xffefd2)
        for (const z of [-0.23, 0, 0.23])
          beam(m, place(side * 4.43, 4.58, z), place(side * 4.43, 5.06, z), 0.038, 0.046, ash)
        // One angled quad per lamp adds a soft pool of light without an
        // array of real-time shadow casters down the inside of the tunnel.
        const corner = (a, b) => place(side * (4.33 + a * 0.75), 4.8 + 1.29 * b, -0.39 - a * 1.05)
        glow.face([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], 0xffa959, 1.04, haloUV)
        // The work lights graze the aggregate at the edge of the deck.
        // Follow the actual grade, leaving a clean strip at the centre.
        let prev
        for (let row = 0; row <= 6; row++) {
          const v = row / 6,
            sample = pos(s + (v - 0.5) * 8.4)
          const points = []
          for (let column = 0; column <= 4; column++) {
            const u = column / 4
            points.push(glow.vertex(sample(side * u * 3.08, 0.019), 0xff974d, 0.293, 0.036 + 0.52 * u, v))
          }
          if (prev) glow.join(prev, points)
          prev = points
        }
        if (!portal) {
          for (const h of [3.51, 6.49]) {
            beam(m, place(side * 4.84, h, -0.36), place(side * 4.84, h, 0.36), 0.25, 0.54, steel)
            for (const z of [-0.22, 0.22]) {
              beam(m, place(side * 4.62, h, z), place(side * 4.82, h, z), 0.14, 0.15, iron)
            }
          }
          beam(m, place(side * 4.31, 8.57), place(side * 4.75, 7.74), 0.125, 0.115, ochre)
        }
      }
      if (s < end) {
        for (const [y, r, color] of [
          [2.06, 0.15, 0xad6025],
          [2.38, 0.14, ash],
          [8.7, 0.12, ash],
          [9, 0.19, steel]
        ]) {
          beam(m, place(side * 4.7, y), after(side * 4.7, y), r, r, color)
        }
        // The caged work lights above each bay illuminate the mine.
        // Overlap the timber joints below the water pipes at each frame.
        beam(timber, place(side * 4.64, 1.11), after(side * 4.64, 1.11), 0.25, 0.32, 0x966336)
        if (portal || s % 8 === 4)
          beam(timber, place(side * 4.62, 1.12, -0.18), place(side * 4.62, 1.12, 0.18), 0.29, 0.39, 0x593a27)
        sideBeam(4.62, 1.82, 4.62, 2.61, 0.12, ash)
        for (const y of [1.95, 2.51]) sideBeam(4.67, y, 5.91, y, 0.14, 0x42353a)
        beam(m, place(side * 3.15, 11.1), after(side * 3.15, 11.1), 0.25, 0.3, ash)
        const sag = s % 8 === 4 ? 0 : 0.38
        for (let j = 0; j < 2; j++) {
          const u = side * (3.73 + j * 0.25 + shift * 1.55)
          beam(
            m,
            here(u, 8.94 - sag),
            next(u + side * (following - shift) * 1.55, 8.56 + sag),
            0.103,
            0.093,
            j ? 0xab6436 : 0x27343c
          )
        }
        if (s % 8 === 4)
          beam(m, here((3.46 + 1.65 * shift) * side, 8.77), place(5.18 * side, 8.77), 0.13, 0.129, steel)
      }
    }
    if (portal || s % 8 === 4) {
      beam(m, here(s < 320 ? -6.15 : -5.52, 10.97), here(5.52, 10.97), 0.85, 0.59, portal ? ochre : ash)
      beam(lamps, here(-2.25, 10.58), here(2.25, 10.58), 0.24, 0.13, 0xffe2b2)
      glow.face(
        [
          here(-3.4, 10.22, -0.49),
          here(3.4, 10.22, -0.49),
          here(3.4, 11.07, -0.49),
          here(-3.4, 11.07, -0.49)
        ],
        0xffb479,
        1.35,
        haloUV
      )
    }
    if (portal) {
      const front = s === start ? -1 : 1
      beam(m, here(-6.5, 12.2, front * 0.68), here(6.5, 12.2, front * 0.68), 0.54, 3.06, ash)
      plate(sign, here, 0, 0, 12.21, front, 12.54, 2.92)
      for (const side of [-1, 1]) {
        plate(sign, here, 3, side * 5.1, 3.55, front * 0.37, 0.62, 2.2)
        beam(m, here(side * 4.8, 13.9), here(side * 4.8, 13.9, front * 1.51), 0.17, 0.17, steel)
        beam(
          lamps,
          here(side * 4.8 - 0.53, 13.9, front * 1.56),
          here(side * 4.8 + 0.53, 13.9, front * 1.56),
          0.35,
          0.31,
          0xffeaad
        )
      }
    }
  }
}

export function* addMineworks(context) {
  yield* adit(context)
  yield
  gallery(context, beam, plate)
  yield
  geothermal(context, beam, plate, turnedShell)
  yield
  rimCrossing(context, beam, plate)
  yield
  reclaimer(context, beam, turnedShell, plate)
  yield
  refiningYard(context, beam, turnedShell, plate)
  yield
  trusses(context)
  yield
  headframe(context)
  yield
  waterTank(context)
  yield
  windPump(context, beam)
  yield
  telegraph(context)
  yield
  const moveTrain = railway(context)
  const pivot = context.hoist,
    cutter = context.head,
    hub = context.hub
  return elapsed => {
    moveTrain(elapsed)
    cutter.rotation.z = 0.73 * elapsed + 0.023 * sin(elapsed * 4.52)
    // A short deceleration at each end of the winch's travel.
    pivot.rotation.z = 4.84 * sin(elapsed * 0.41)
    hub.rotation.z = elapsed * 1.08 + 0.29 * sin(elapsed * 0.71)
  }
}

// Gilahina-style battered bents, with a separate deep girder for the
// roadway span. A continuous ore train disappears inside both abutments.
function railway({ track, frame, batch, mesa, train, cars, ground }) {
  const { station, deck, spacing } = oreLine
  const p = track.sample(station)
  const here = frame(p),
    m = batch('hardware', p.x, p.z, true)
  const sign = batch('print', p.x, p.z),
    lights = batch('bulbs', p.x, p.z)
  const girder = (a, b, w, h, c) => beam(m, here(...a), here(...b), w, h, c)
  for (const side of [-1, 1]) {
    const [x, y, z] = here(side * 77, 0)
    mesa(x, z, 35, 43, y + 44, p.heading)
    // The girders land on masonry piers. Short covered approaches hide
    // the last hopper on both sides of the loop, even from an oblique view.
    const front = side * 42
    girder([front, 1.4, 0], [side * 68, 1.4, 0], 7.82, 25.5, 0x9a6c55)
    girder([front, 14.25, 0], [side * 68, 14.25, 0], 8.46, 0.73, 0xb38060)
    for (const face of [-1, 1]) {
      const z = face * 3.4
      girder([front, deck - 2.3, z], [front, deck + 5.8, z], 1.15, 1.35, iron)
      girder([front, deck + 2.8, z], [side * 70, deck + 2.8, z], 1.2, 6.1, 0x945032)
      girder([front, deck - 1.92, z], [side * 70, deck - 1.92, z], 1.22, 3.65, 0x683724)
      girder([front, -13, z], [front, deck - 2.3, z], 1.35, 2.11, 0xa46648)
      for (let x = 43; x < 65; x += 3) {
        girder([x * side, deck - 0.46, face * 4], [x * side, deck + 5.7, face * 4], 0.21, 0.24, iron)
      }
      girder([front, deck - 0.3, face * 4], [side * 66, deck - 0.3, face * 4], 0.3, 0.18, steel)
      girder([front - side * 0.68, deck + 3, z], [front - side * 0.68, deck + 4.3, z], 0.18, 0.16, ochre)
    }
    girder([front - side * 0.5, deck + 5.75, 0], [side * 70, deck + 5.75, 0], 8.85, 0.78, ash)
    girder([front - side * 0.5, deck + 5.32, -4.2], [front - side * 0.5, deck + 5.32, 4.2], 0.35, 0.42, ochre)
    girder([front, deck - 3.59, -4.2], [front, deck - 3.59, 4.2], 2.43, 0.85, ash)
    for (let k = 0; k < 3; k++) {
      const x = side * (16 + 14 * k)
      for (const face of [-1, 1]) {
        const u = face * 2.05
        const foot = Math.min(-12, foundation(here, ground, x, face * 4.4))
        girder([x - 1.1, foot, face * 4.4], [x - 0.27, deck - 1.85, u], 0.65, 0.73, iron)
        girder([x + 1.1, foot, face * 4.4], [x + 0.27, deck - 1.85, u], 0.65, 0.73, iron)
        for (let j = 0; j < 4; j++) {
          const h = 15 - 6 * j,
            v = face * (2.1 + j * 0.43)
          girder([x - 1.4, h, v], [x + 1.4, h, v], 0.28, 0.37, steel)
          girder([x, h, v], [x, h - 6, -v - face * 0.43], 0.28, 0.31, iron)
          if (k < 2) {
            girder([x, h, v], [x + 14 * side, h, v], 0.42, 0.43, iron)
            girder([x, h, v], [x + 14 * side, h - 6, v + face * 0.43], 0.33, 0.3, steel)
            girder([x, h - 6, v + face * 0.43], [x + 14 * side, h, v], 0.33, 0.3, steel)
          }
        }
        girder([x, deck - 5, u], [x + side * 4.6, deck - 1.9, u], 0.45, 0.54, iron)
      }
    }
    for (const y of [deck - 0.18, deck - 2.4]) girder([-75, y, side * 2], [75, y, side * 2], 0.53, 0.57, ash)
    girder([-75, deck - 1.25, side * 2], [75, deck - 1.25, side * 2], 0.23, 2, red)
    girder([-75, deck - 1.21, side * 2.136], [75, deck - 1.21, side * 2.136], 0.05, 0.11, ochre)
    for (let x = -68; x <= 69; x += 2)
      girder([x, deck - 2.4, side * 2.16], [x, deck - 0.17, side * 2.16], 0.14, 0.17, iron)
    girder([-66, deck + 0.65, side * 2.36], [66, deck + 0.65, side * 2.36], 0.1, 0.12, steel)
    for (let x = -65; x <= 66; x += 3.2)
      girder([x, deck - 0.1, side * 2.36], [x, deck + 0.67, side * 2.36], 0.12, 0.12, ash)
    for (let x = -14; x < 14; x += 4) {
      girder([x, deck - 2.4, side * 2], [x + 2, deck - 5, side * 2], 0.31, 0.33, steel)
      girder([x + 2, deck - 5, side * 2], [x + 4, deck - 2.4, side * 2], 0.31, 0.33, steel)
    }
    girder([-16, deck - 5, side * 2], [16, deck - 5, side * 2], 0.34, 0.48, ash)
    girder([-65, deck + 0.33, side * 0.85], [65, deck + 0.33, side * 0.85], 0.25, 0.26, ash)
    plate(sign, here, 3, side * 10, deck - 1.23, -2.28, 6, 1.63)
    beam(
      lights,
      here(side * 13.5, deck - 2.4, -2.4),
      here(side * 13.5, deck - 2.4, -1.85),
      0.55,
      0.36,
      0xff4a19
    )
  }
  girder([-74, deck, 0], [74, deck, 0], 4.2, 0.4, iron)
  for (let x = -61; x <= 61; x += 1.55)
    girder([x, deck - 0.04, -2.42], [x, deck - 0.04, 2.42], 0.46, 0.52, iron)
  plate(sign, here, 2, 0, deck - 1.17, -2.32, 10, 2.39)
  // Paired hoppers repeat under the rock. The model moves as one group,
  // with no per-frame mesh creation or changes to individual cars.
  hopperTrain({ cars }, here, deck, spacing, beam, plate)
  return t => {
    const travel = oreTravel(t)
    train.position.set(cos(p.heading) * travel, 0, sin(p.heading) * travel)
  }
}

// The hoist sheave and its cables read at the first fork. The low mill and
// its striped stack mark the main road after the tunnel has split away.
function headframe({ track, frame, batch, ground, hoist, wheels }) {
  const station = track.sample(330, -35)
  const f = frame(station, -0.35)
  const m = batch('hardware', station.x, station.z)
  const siding = batch('siding', station.x, station.z)
  const letters = batch('print', station.x, station.z)
  const lamps = batch('bulbs', station.x, station.z)
  const bar = (a, b, w, h, c) => beam(m, f(...a), f(...b), w, h, c)
  for (const sign of [-1, 1]) {
    for (const side of [-1, 1]) {
      bar(
        [side * 7, Math.min(-14, foundation(f, ground, side * 7, sign * 6)), sign * 6],
        [side * 3, 28, sign * 3.7],
        0.71,
        0.68,
        red
      )
      bar([side * 3, 27, sign * 3.7], [0, 31, sign * 3.7], 0.53, 0.5, steel)
      for (let k = 0; k < 5; k++) {
        const y = 2 + k * 5.1,
          r = 5.48 - k * 0.49,
          z = 4.94 - k * 0.29
        bar([side * r, y, sign * z], [-side * (r - 0.49), y + 5.1, sign * (z - 0.29)], 0.32, 0.29, iron)
        bar([side * r, y, sign * z], [side * (r - 0.49), y + 5.1, -sign * (z - 0.29)], 0.25, 0.27, steel)
      }
    }
    for (let k = 0; k < 6; k++) {
      const y = 2 + k * 5.1,
        r = 5.48 - k * 0.49,
        z = 4.94 - k * 0.29
      bar([-r, y, sign * z], [r, y, sign * z], 0.47, 0.44, ochre)
      bar([r * sign, y, -z], [r * sign, y, z], 0.48, 0.4, red)
    }
  }
  // Align the hoist's local Z axis to its shaft. Both sheaves turn in
  // the same mesh, preserving the position of the two cable tangents.
  hoist.position.set(...f(0, 31))
  hoist.rotation.set(0, 0.35 - station.heading, 0, 'YXZ')
  bar([0, 31, -5.32], [0, 31, 4.07], 0.72, 0.74, ash)
  for (const z of [-4.68, 2.31]) {
    const wheel = (a, r) => [cos(a) * r, sin(a) * r, -z]
    for (let k = 0; k < 20; k++) {
      const a = (k * PI) / 10
      beam(wheels, wheel(a, 3.23), wheel(a + PI / 10, 3.23), 0.61, 0.39, ochre)
      if (k % 2 === 0) beam(wheels, wheel(a, 0.3), wheel(a, 3.17), 0.26, 0.22, k === 0 ? cream : red)
    }
    bar([0, 31, z - 0.6], [0, 31, z + 0.6], 1.12, 1.2, ash)
    bar([3.23, 31, z], [3.23, 8, z], 0.13, 0.13, ash)
    bar([-1.5, 33.84, z], [-29, 5, z + 8], 0.12, 0.12, ash)
  }
  // The cables lead to a separate winch room and a shaft cage below
  // the sheaves. Both buildings extend below the sloping dune surface.
  bar([-37, -5, 8], [-24, -5, 8], 14, 23, red)
  bar([-37.5, 6.6, 8], [-23.5, 6.6, 8], 15, 0.55, steel)
  for (let x = -36; x < -24; x += 2.6) bar([x, 4.4, 0.92], [x + 1.7, 4.4, 0.92], 0.25, 2.5, ash)
  bar([-5.5, 7.37, 0], [5.5, 7.37, 0], 10.3, 1.65, ash)
  bar([-5, -6, 0], [5, -6, 0], 9, 25.6, red)
  bar([-5.7, 27.5, 0], [5.7, 27.5, 0], 11, 0.68, ash)
  bar([-6.15, 22, 0], [6.15, 22, 0], 10, 6.3, red)
  for (let x = -5.6; x < 6; x += 1.38) {
    bar([x, 23.9, -5.06], [x + 1.05, 23.9, -5.06], 0.11, 0.72, ash)
    bar([x, 24.34, -5.06], [x + 1.05, 24.34, -5.06], 0.12, 0.05, cream)
  }
  plate(letters, f, 1, 0, 21, -5.16, 11.1, 2.81)
  bar([4.75, 27, 0], [4.75, 35.3, 0], 0.16, 0.16, steel)
  beam(lamps, f(4.75, 35.2, 0), f(4.75, 35.95, 0), 0.5, 0.5, 0xff4021)
  const b = frame(track.sample(390, -37), -0.55)
  const building = (x, y, z, w, d) => {
    const point = (i, j, k) => b(x + i, j, z + k)
    const bar = (a, v, width, h, c) => beam(m, point(...a), point(...v), width, h, c)
    beam(siding, point(-w, 0, 0), point(w, 0, 0), 2 * d, 2 * y, 0xd06549)
    for (const side of [-1, 1]) {
      bar([0, y + 2.6, 0], [side * (w + 0.69), y - 0.15, 0], d * 2 + 1.1, 0.43, steel)
      bar([side * w, y, -d], [side * w, y, d], 0.42, 0.65, iron)
      m.face([point(-w, y, d * side), point(w, y, d * side), point(0, y + 2.53, d * side)], 0x8c3724)
    }
    for (let i = -w + 1.2; i <= w - 1; i += 2.65) {
      bar([i, y - 2, -d - 0.1], [i + 1.64, y - 2, -d - 0.1], 0.2, 1.8, cream)
      m.face(
        [
          point(i + 0.12, y - 2.78, -d - 0.23),
          point(i + 1.52, y - 2.78, -d - 0.23),
          point(i + 1.52, y - 1.22, -d - 0.23),
          point(i + 0.12, y - 1.22, -d - 0.23)
        ],
        0x62777c,
        [0.22, 0.25, 0.92, 0.82]
      )
      bar([i, y - 2, -d - 0.28], [i + 1.64, y - 2, -d - 0.28], 0.08, 0.08, steel)
      bar([i + 0.82, y - 2.8, -d - 0.28], [i + 0.82, y - 1.2, -d - 0.28], 0.08, 0.08, steel)
    }
    for (let i = -w; i < w; i += 0.75) bar([i, -1, -d], [i, y - 3, -d], 0.11, 0.13, iron)
  }
  building(2, 22, 6, 11, 6)
  building(-11, 12, 1, 7, 8)
  building(10, 8.2, -5, 6, 6)
  for (let x = 18; x <= 22; x += 4) {
    const h = x === 18 ? 38 : 30
    const rings = [
      [Math.min(-2, foundation(b, ground, x, 4)), 1.51, ash],
      [2, 1.47, ash],
      [2.08, 1.3, iron],
      [h * 0.57, 1.09, iron],
      [h * 0.6, 1.08, iron]
    ]
    for (let i = 0; i < 4; i++) {
      const color = i % 2 ? cream : red
      rings.push(
        [h * (0.6 + i * 0.1) + 0.05, 1.08 - i * 0.044, color],
        [h * (0.7 + i * 0.1), 1.04 - i * 0.044, color]
      )
    }
    rings.push([h + 0.05, 1.12, ash], [h + 0.42, 1.12, ash], [h + 0.47, 0.86, ash], [h - 0.72, 0.84, ash])
    turnedShell(m, b, x, 4, rings, 16)
    for (let i = 0; i < 2; i++)
      beam(m, b(x - 0.23 + i * 0.46, 0, 2.55), b(x - 0.23 + i * 0.46, h, 2.9), 0.08, 0.076, ash)
    for (let y = 1; y < h; y += 0.78)
      beam(
        m,
        b(x - 0.26, y, 2.55 + (0.35 * y) / h),
        b(x + 0.26, y, 2.55 + (0.35 * y) / h),
        0.075,
        0.075,
        steel
      )
    for (const side of [-1, 1]) {
      const foot = foundation(b, ground, x - 7, 4 + side * 10)
      beam(m, b(x, h * 0.58, 4 + side), b(x - 7, foot, 4 + side * 10), 0.054, 0.052, steel)
    }
  }
  plate(letters, b, 1, 2, 15.55, -0.45, 17, 4.25)
  const start = f(3.5, 22, 1),
    end = b(-9, 9, 5)
  const belt = (t, y = 0) => start.map((v, i) => v + (end[i] - v) * t + (i === 1 ? y : 0))
  beam(m, start, end, 2.85, 2.12, iron)
  beam(m, belt(0, 1.35), belt(1, 1.35), 3.37, 0.55, steel)
  beam(m, belt(0, -1.14), belt(1, -1.14), 3.37, 0.22, ochre)
  for (let i = 1; i < 18; i++) {
    const t = i / 18
    beam(m, belt(t - 0.0018), belt(t + 0.0018), 3.04, 2.47, ash)
    beam(m, belt(t, 0.71), belt(t + 0.031, 0.71), 2.9, 0.47, steel)
  }
}

function telegraph({ track, batch, frame, ground }) {
  for (const [a, b, side] of [
    [165, 516, -1],
    [753, 908, -1],
    [1305, 1450, 1],
    [1545, 1740, 1]
  ]) {
    let previous
    for (let s = a; s <= b; s += 25) {
      const p = track.sample(s, 15.6 * side),
        f = frame(p)
      const m = batch('timber', p.x, p.z)
      beam(m, f(0, Math.min(-1, foundation(f, ground, 0))), f(0, 10.3), 0.39, 0.38, iron)
      beam(m, f(-2.64, 9.8), f(2.64, 9.8), 0.24, 0.28, ash)
      for (const x of [-2.32, -1.18, 2.32]) {
        beam(m, f(x, 9.9), f(x, 10.62), 0.17, 0.17, steel)
        beam(m, f(x, 10.23), f(x, 10.5), 0.36, 0.36, 0x7dc2bd)
        if (!previous) continue
        spanWire(batch('strand', p.x, p.z), previous(x, 10.57), f(x, 10.57))
      }
      previous = f
    }
  }
}

// A patinated header tank above the wash marks the long tightening turn
// after Eagle Ridge. The company name follows the curved shell facing the turn.
export function waterTank({ track, batch, frame, ground }) {
  const p = track.sample(1383, -24)
  const f = frame(p, 2.64 - p.heading)
  const m = batch('hardware', p.x, p.z)
  const tank = 0x458f89,
    rust = 0x8c4731
  const radial = (angle, r, h) => f(r * sin(angle), h, -r * cos(angle))
  const rings = [
    [7.2, 0.68, ash, 0.6],
    [8.5, 2.6, steel, 0.72],
    [10.09, 4.3, tank, 0.74],
    [10.14, 4.4, ash],
    [10.48, 4.4, ash],
    [10.54, 4.38, rust],
    [11.1, 4.35, rust],
    [11.13, 4.36, tank],
    [11.76, 4.35, tank],
    [11.81, 4.37, cream],
    [12.16, 4.37, cream],
    [12.19, 4.35, tank],
    [15.56, 4.35, tank],
    [15.61, 4.37, cream],
    [15.98, 4.37, cream],
    [16, 4.35, tank],
    [16.95, 4.35, tank],
    [17.02, 4.65, ash],
    [17.29, 4.65, ash],
    [17.32, 4.58, steel],
    [18.91, 0.44, steel],
    [19.06, 0.44, ash],
    [19.08, 0.67, ash],
    [19.34, 0.67, ash],
    [19.57, 0.01, steel]
  ]
  turnedShell(m, f, 0, 0, rings, 32)
  for (let i = 0; i < 4; i++) {
    const a = PI * (0.25 + i * 0.5),
      b = a + PI * 0.5
    const foot = foundation(f, ground, 4.95 * sin(a), -4.95 * cos(a))
    beam(m, radial(a, 4.95, Math.min(-4, foot)), radial(a, 3.8, 10.25), 0.43, 0.47, rust)
    for (let j = 0; j < 2; j++) {
      const r = 4.64 - j * 0.41,
        h = j * 5
      beam(m, radial(a, r, h), radial(b, r, h), 0.27, 0.27, rust)
      beam(m, radial(a, r, h), radial(b, r - 0.41, h + 5), 0.15, 0.17, steel)
      beam(m, radial(b, r, h), radial(a, r - 0.41, h + 5), 0.15, 0.17, steel)
    }
  }
  beam(m, f(0, Math.min(-4, foundation(f, ground, 0))), f(0, 8.6), 1.16, 1.16, tank)
  for (let i = 0; i < 20; i++) {
    const a = i * PI * 0.1,
      b = a + PI * 0.1
    beam(m, radial(a, 4.6, 10.34), radial(b, 4.6, 10.34), 1.14, 0.2, steel)
    beam(m, radial(a, 5.03, 10.38), radial(a, 5.03, 11.28), 0.094, 0.097, ash)
    beam(m, radial(a, 5.03, 11.27), radial(b, 5.03, 11.27), 0.094, 0.097, cream)
  }
  for (const x of [4.5, 5.11]) {
    beam(m, f(x, Math.min(-3, foundation(f, ground, x, -1.4)), -1.4), f(x, 11.46, -1.4), 0.09, 0.1, steel)
  }
  for (let i = 0; i < 28; i++) {
    const h = 0.41 * i
    beam(m, f(4.5, h, -1.4), f(5.11, h, -1.4), 0.08, 0.09, ochre)
  }
  const letters = batch('print', p.x, p.z)
  for (let i = 0; i < 10; i++) {
    const a = (i - 5) * 0.21,
      b = a + 0.21
    const u = 0.005 + i * 0.099
    letters.face(
      [radial(a, 4.42, 12.62), radial(b, 4.42, 12.62), radial(b, 4.42, 14.93), radial(a, 4.42, 14.93)],
      0xfff8e8,
      0.92,
      printUV(1, { left: u, right: u + 0.099 })
    )
  }
}
