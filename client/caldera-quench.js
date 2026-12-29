import { outlet } from './caldera-gallery.js'
import { foundation } from './caldera-geology.js'
const { PI, cos, sin, hypot } = Math
const tau = 2 * PI
const dark = 0x26282e,
  bronze = 0x6e483d,
  iron = 0x694136,
  oxide = 0xb63c1b,
  blue = 0x264c59,
  steel = 0x748690,
  zinc = 0xb5c2bd,
  snow = 0xeae7dd,
  orange = 0xeb7727

// x, z, height of the outlet above datum, shell height, foot radius.
// Share the mouths with the wind simulation. The western tower rises
// from the crater rim, the others sit on the low side of the divide.
export const coolingBank = [
  [-116, 89, 73.5, 39, 16.2],
  [-78.5, 64, 59, 46, 18.4],
  [-91, 118.5, 54, 31, 13.2]
]

function tower({ frame, batch }, beam, turnedShell, [x, z, y, h, r]) {
  const base = y - h
  const f = frame({ x, z, y: base, heading: 0.62 })
  const concrete = batch('hardware', x, z, false, 299)
  const paint = batch('siding', x, z)
  const theta = t => (tau * t) / 18
  const spoke = (i, v, k = 1) => f(r * k * cos(theta(i)), v, r * k * sin(theta(i)))
  // Water tray and air intake posts below the hyperboloid. Open spaces
  // reveal the dark inner drum while racing around the far side.
  turnedShell(
    concrete,
    f,
    0,
    0,
    [
      [-19, r * 1.04, bronze],
      [0.3, r * 1.06, steel],
      [0.5, r * 1.1, zinc],
      [0.87, r * 1.1, zinc],
      [1.04, r * 0.86, dark],
      [h * 0.16, r * 0.86, dark],
      [h * 0.16, r * 0.976, dark],
      [h * 0.18, r * 0.976, blue],
      [h * 0.19, r * 0.97, steel]
    ],
    32
  )
  for (let i = 0; i < 18; i++) {
    beam(concrete, spoke(i, 0.68), spoke(i + 0.42, 0.17 * h, 0.94), 0.47, 0.53, steel)
    beam(concrete, spoke(i, 0.68), spoke(i - 0.42, 0.17 * h, 0.94), 0.46, 0.53, zinc)
  }
  // Use a true surface of revolution. A continuous UV strip keeps the
  // turbine bays vertical and the two orange warning bands level.
  const radius = t => r * hypot(0.49, 1.39 * (t - 0.76))
  const rings = []
  for (const t of [
    0.16, 0.184, 0.23, 0.31, 0.39, 0.47, 0.55, 0.63, 0.7, 0.775, 0.828, 0.837, 0.9, 0.91, 0.948, 0.96, 0.991
  ]) {
    const color = (t >= 0.837 && t <= 0.9) || t >= 0.96 ? oxide : t <= 0.23 ? steel : t < 0.31 ? zinc : snow
    rings.push([h * t, radius(t), color, t < 0.23 ? 0.62 : 1])
  }
  rings.push(
    [h - 0.25, radius(1) + 0.36, dark],
    [h + 0.16, radius(1) + 0.36, blue],
    [h + 0.16, radius(1) - 0.5, zinc],
    [h - 2, radius(1) - 0.65, dark],
    [h * 0.67, r * 0.4, dark, 0.26]
  )
  turnedShell(paint, f, 0, 0, rings, 32)
  const ledge = radius(0.775)
  turnedShell(
    concrete,
    f,
    0,
    0,
    [
      [h * 0.772, ledge - 0.21, dark],
      [h * 0.773, ledge + 0.41, iron],
      [h * 0.782, ledge + 0.41, blue],
      [h * 0.783, ledge - 0.21, zinc]
    ],
    32
  )
  // Steel supply pipes leave below the flared skirt.
  for (const sign of [-1, 1]) {
    outlet(concrete, f(sign * 1.26, 1.7, -r * 0.68), f(sign * 1.26, 1.7, -r * 1.28), 0.92, blue, true)
    turnedShell(
      concrete,
      f,
      sign * 1.26,
      -r * 1.28,
      [
        [-12, 0.94, bronze],
        [0.5, 0.94, blue],
        [1.2, 1.09, oxide],
        [1.41, 1.11, oxide],
        [2.42, 0.91, blue],
        [2.64, 0.45, blue],
        [2.67, 0.05, steel]
      ],
      12
    )
  }
}

function pumpRoom({ frame, batch, ground }, beam, plate) {
  const f = frame({ x: -64, z: 119, y: 26.5, heading: -0.938 })
  const casing = batch('siding', -64, 119, false, 397)
  const steelwork = batch('hardware', -64, 119, false, 397)
  const marks = batch('print', -64, 119)
  const lamps = batch('bulbs', -64, 119)
  const bar = (a, b, w, h, c) => beam(steelwork, f(...a), f(...b), w, h, c)
  // Staggered rectangular fan housings follow the road up to the grid.
  // The projectors over the service walk face the roadway.
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 7.68
    const top = 10.4 + 0.97 * i
    const base = Math.min(-18, foundation(f, ground, x - 3.84, 8.3), foundation(f, ground, x + 3.84, 8.3))
    beam(
      casing,
      f(x - 3.84, (top + base) / 2, 1.3),
      f(x + 3.84, (top + base) / 2, 1.3),
      14,
      top - base,
      i === 0 ? blue : zinc
    )
    bar([x - 3.91, top, 1.3], [x + 3.91, top, 1.3], 14.4, 0.48, blue)
    bar([x - 3.83, top - 3.01, -5.82], [x + 3.83, top - 3.01, -5.82], 0.38, 5.45, dark)
    for (const h of [1.23, 2.08, 2.93, 3.78, 4.63, 5.48])
      bar([x - 3.82, top - h, -6.23], [x + 3.82, top - h, -6.23], 0.69, 0.21, steel)
    bar([x - 3.92, top - 6.32, -6.34], [x + 3.92, top - 6.32, -6.34], 2.26, 0.31, blue)
    for (const side of [-1, 1]) {
      const u = x + 3.72 * side
      bar([u, -7, -6.16], [u, top + 0.71, -6.16], 0.88, 0.23, i === 0 ? bronze : oxide)
      bar([u, top - 6.24, -7.24], [u, top - 5.16, -7.24], 0.087, 0.092, dark)
    }
    bar([x - 3.72, top - 5.25, -7.24], [x + 3.72, top - 5.25, -7.24], 0.12, 0.12, orange)
    beam(lamps, f(x - 1.37, top - 6.56, -7.19), f(x + 1.37, top - 6.56, -7.19), 0.24, 0.13, 0xffe6a6)
  }
  bar([-19.48, 3.2, -5.96], [19.48, 3.2, -5.96], 0.54, 0.44, blue)
  for (const x of [-11.1, -2.5, 6.1, 14.7]) {
    bar([x - 3.72, 1.17, -6.3], [x + 3.72, 1.17, -6.3], 1.11, 3.34, dark)
    plate(marks, f, 7, x, 1.77, -6.93, 6.37, 1.59)
  }
  // Twin vertical, flanged risers discharge into the bank underground.
  for (const x of [-20.61, 20.61]) {
    for (const z of [-4.3, 0.91]) {
      bar([x, Math.min(-9, foundation(f, ground, x, z)), z], [x, 8.77, z], 1.75, 1.74, blue)
      bar([x, 6.78, z], [x, 7.52, z], 2.16, 2.16, orange)
      outlet(steelwork, f(x, 8.12, z), f(x * 0.43, 8.12, z), 0.93, zinc, true, 12)
    }
  }
}

export function quenchWorks(context, beam, plate, turnedShell) {
  for (const mouth of coolingBank) tower(context, beam, turnedShell, mouth)
  pumpRoom(context, beam, plate)
}
