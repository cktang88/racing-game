import { quenchWorks } from './caldera-quench.js'
import { outlet } from './caldera-gallery.js'
import { foundation } from './caldera-geology.js'
import { reliefMain, reliefValve, saddles, vents } from './caldera-valves.js'
const { min } = Math
const ash = 0x242933,
  dark = 0x413b3b,
  iron = 0x7b483d,
  rust = 0x9e4f33,
  blue = 0x305566,
  zinc = 0xa4bcc4,
  pearl = 0xe2e8dd,
  sand = 0xb59579,
  orange = 0xe76525,
  signal = 0xffb445
const room = (x, z, y, heading) => ({ x, y, z, heading })

// A pressure header follows the long way around the lava tube. Each
// loop gives the insulated steam main room to expand. The low return
// stays continuous on sliding shoes beneath the tall pipe.
function steamMain({ track, batch, frame, ground }, beam, plate, turnedShell, line, side) {
  const n = line.length - 1
  const p = track.sample((line[0] + line[n]) / 2, side * 14)
  const steel = batch('hardware', p.x, p.z, false, side === 1 ? 287 : 331)
  const marks = batch('print', p.x, p.z)
  let previous
  for (let i = 0; i <= n; i++) {
    const s = line[i]
    const here = frame(track.sample(s))
    const x = 14.8 * side
    const foot = min(0, foundation(here, ground, x))
    // Low concrete sleepers support forked steel saddles. Horizontal
    // stagger between the pipes exposes the thin black return in silhouette.
    beam(steel, here(x, foot), here(x, 1.27), 1.22, 1.74, sand)
    beam(steel, here(x - 1.03, 1.28), here(x + 1.03, 1.28), 1.27, 0.24, ash)
    for (const dx of [-1.1, 1.1]) beam(steel, here(x + dx, 1.25), here(x + dx, 2.47), 0.45, 0.24, iron)
    beam(steel, here(x - 1.37, 2.48), here(x + 1.37, 2.48), 0.69, 0.29, rust)
    const vent = vents.find(v => v.station === s)
    if (vent) reliefValve(steel, here, x, beam, turnedShell, vent.bend)
    if (previous) {
      outlet(steel, previous(x, 1.77), here(x, 1.77), 0.36, blue)
      outlet(steel, previous(x - 0.82 * side, 1.61), here(x - 0.82 * side, 1.61), 0.136, orange)
      outlet(steel, previous(x, 3.42), here(x, 3.42), 0.84, i % 3 ? pearl : zinc, false, 14)
      if (i % 3 === 2) {
        outlet(steel, here(x, 3.42, -0.32), here(x, 3.42, 0.38), 0.95, dark, true, 14)
        outlet(steel, here(x, 3.42, -0.16), here(x, 3.42, 0.18), 1.01, signal, false, 14)
      }
      if (i % 6 === 1) {
        const end = here(x + side * 6, 9.21)
        const start = previous(x + side * 6, 9.21)
        for (const f of [here, previous]) {
          outlet(steel, f(x, 3.42), f(x + side * 6, 3.42), 0.61, zinc, true, 12)
          turnedShell(
            steel,
            f,
            x + side * 6,
            0,
            [
              [2.81, 0.64, blue],
              [4.81, 0.64, pearl],
              [5.18, 0.71, orange],
              [5.31, 0.71, orange],
              [5.33, 0.65, zinc],
              [9.53, 0.65, zinc]
            ],
            12
          )
          const post = x + side * 6.81
          beam(steel, f(post, min(0, foundation(f, ground, post))), f(post, 9.6), 0.31, 0.38, iron)
          beam(steel, f(x + side * 6.81, 5.18), f(x + side * 6.04, 5.18), 0.26, 0.28, iron)
        }
        outlet(steel, start, end, 0.64, zinc, true, 12)
        beam(steel, here(x + side * 6.81, 8.1), previous(x + side * 6.81, 8.1), 0.39, 0.21, ash)
        beam(steel, here(x + side * 6.81, 8.1), previous(x + side * 6.81, 4.68), 0.21, 0.17, rust)
      }
    }
    if (!i || i === n) {
      const q = here(x + side * 3.61, 3.42)
      outlet(steel, here(x, 3.42), q, 0.86, pearl, true, 14)
      outlet(steel, here(x, 3.42, -0.55), here(x, 3.42, 0.55), 1.05, ash, true, 14)
      const d = i ? 0.58 : -0.58
      plate(marks, here, 3, x, 3.42, d, 1.65, 0.57)
      turnedShell(
        steel,
        here,
        x + side * 3.61,
        0,
        [
          [min(-4, foundation(here, ground, x + side * 3.61)), 1.01, dark],
          [0.81, 1.03, ash],
          [1.25, 1.14, orange],
          [1.4, 1, zinc],
          [3.94, 0.97, pearl],
          [4.25, 0.53, blue],
          [4.72, 0.17, orange]
        ],
        14
      )
    }
    previous = here
  }
}

// White separator domes and graded flues above corrugated heat exchangers.
// Set the turbine hall back far enough to retain a clear sightline from the
// downhill through to the fork. Tall steam columns mark its working bays.
function turbineYard({ batch, frame, ground }, beam, plate, turnedShell) {
  const here = frame(room(-197, 403, 6.1, -2.9))
  const zincwork = batch('hardware', -197, 403)
  const cladding = batch('siding', -197, 403)
  const marks = batch('print', -197, 403)
  const lamps = batch('bulbs', -197, 403)
  const bar = (p, q, w, h, color) => beam(zincwork, here(...p), here(...q), w, h, color)
  // Fan deck. Open horizontal slots and projecting lintels make the
  // silhouette read from the jumping lane a hundred metres away.
  const n = 8,
    half = 26
  const pane = (x, z, y, w, h, color) => {
    cladding.face(
      [
        here(x - w / 2, y - h / 2, z),
        here(x + w / 2, y - h / 2, z),
        here(x + w / 2, y + h / 2, z),
        here(x - w / 2, y + h / 2, z)
      ],
      color,
      [0.62, 0.64, 0.92, 1],
      [0, 0, w / 5, 0, w / 5, h / 6, 0, h / 6]
    )
  }
  for (let j = 0; j < n; j++) {
    const x = (j + 0.5 - n / 2) * 6.5
    const tone = j > 4 ? blue : pearl
    pane(x, -8, 1.72, 6.51, 19.38, tone)
    pane(x, -8, 15.48, 6.51, 4.5, tone)
    bar([x - 3.23, -7, -8.2], [x - 3.23, 18.03, -8.2], 0.48, 0.32, iron)
    bar([x - 3.29, 12.28, -8.13], [x + 3.29, 12.28, -8.13], 0.3, 2.08, ash)
    for (const y of [11.71, 12.36, 13.01]) bar([x - 3.2, y, -8.32], [x + 3.2, y, -8.32], 0.38, 0.092, zinc)
    bar([x - 3.1, 17.67, -8.39], [x + 3.1, 17.67, -8.39], 0.42, 0.28, orange)
    if (j % 2 === 0) {
      bar([x - 2.28, 1.44, -8.27], [x + 2.28, 1.44, -8.27], 0.34, 11.72, dark)
      bar([x - 2.52, 7.24, -8.68], [x + 2.52, 7.24, -8.68], 1.63, 0.23, blue)
      beam(lamps, here(x - 0.63, 7.06, -9.16), here(x + 0.63, 7.06, -9.16), 0.21, 0.18, 0xffeba4)
    }
  }
  for (const side of [-1, 1]) {
    const x = side * half
    cladding.face(
      [here(x, -8, -8), here(x, -8, 8), here(x, 17.72, 8), here(x, 17.72, -8)],
      pearl,
      1,
      [0, 0, 3, 0, 3, 4.2, 0, 4.2]
    )
    bar([x, -7.5, -8.15], [x, 17.91, -8.15], 0.46, 0.48, iron)
  }
  pane(0, 8, 4.86, 52, 25.72, blue)
  bar([-26.58, 17.96], [26.58, 17.96], 17.24, 0.42, zinc)
  bar([-26.46, 18.11, -8.96], [26.46, 18.11, -8.96], 0.51, 0.52, ash)
  for (const x of [-18.11, 13.47]) {
    const f = (u, y, z) => here(x + u, y, z)
    // Pressure housings and the narrow red band follow the dome profile.
    turnedShell(
      zincwork,
      f,
      0,
      0,
      [
        [18.16, 6.27, ash],
        [18.45, 6.27, pearl],
        [20.41, 6.27, pearl],
        [20.57, 6.36, orange],
        [21.22, 6.34, orange],
        [22.1, 6.16, pearl],
        [23.48, 5.86, zinc],
        [24.81, 5.24, pearl],
        [25.99, 4.26, pearl],
        [26.93, 2.67, zinc],
        [27.27, 0.72, blue],
        [27.32, 0.06, ash]
      ],
      24
    )
    outlet(zincwork, f(-5, 18.84, -5.3), f(5.3, 18.84, -5.3), 0.68, zinc, true)
  }
  for (const [x, h] of [
    [-23, 34],
    [-13.86, 30],
    [17, 43],
    [21.11, 39]
  ]) {
    turnedShell(
      zincwork,
      here,
      x,
      8,
      [
        [min(-8, foundation(here, ground, x, 8)), 2.16, dark],
        [7.43, 2.08, sand],
        [7.53, 1.75, blue],
        [h - 10, 1.22, pearl],
        [h - 9.9, 1.21, orange],
        [h - 7.54, 1.16, orange],
        [h - 7.53, 1.14, pearl],
        [h - 3.8, 1.12, pearl],
        [h - 3.78, 1.15, orange],
        [h - 0.58, 1.16, orange],
        [h - 0.57, 1.26, ash],
        [h, 1.26, ash],
        [h, 0.97, dark],
        [h - 4, 0.93, ash]
      ],
      16
    )
  }
  // A circular service road threads around the flash vessels.
  for (const [x, z] of [
    [-31, -6.5],
    [-39, -2.1],
    [32, -4],
    [39, 1.21]
  ]) {
    turnedShell(
      zincwork,
      here,
      x,
      z,
      [
        [-12, 2.89, dark],
        [1.6, 2.83, dark],
        [1.78, 3.74, zinc],
        [3, 4.06, pearl],
        [12.4, 4.06, pearl],
        [13.3, 4.3, blue],
        [13.46, 4.3, blue],
        [13.7, 4.06, orange],
        [15, 3.92, orange],
        [15.69, 3.71, zinc],
        [17.11, 2.55, pearl],
        [17.52, 0.33, pearl],
        [18.23, 0.31, blue]
      ],
      18
    )
    outlet(zincwork, here(x, 5, z - 6), here(x, 5, z + 3.78), 0.76, zinc, true)
  }
  plate(marks, here, 4, -7.58, 15.38, -8.14, 13.29, 3.09)
}

export function geothermal(context, beam, plate, turnedShell) {
  steamMain(context, beam, plate, turnedShell, reliefMain, -1)
  turbineYard(context, beam, plate, turnedShell)
  steamMain(context, beam, plate, turnedShell, saddles(2709, 2807), 1)
  quenchWorks(context, beam, plate, turnedShell)
}
