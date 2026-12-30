import { outlet } from './caldera-gallery.js'

const { sin, cos, PI } = Math
const iron = 0x473e3d,
  blued = 0x2e6591,
  amber = 0xffac30,
  zinc = 0xc5d0cf,
  steel = 0x586b75
const radius = 0.79
const flare = 0.94
const throat = -13.27
const takeoff = 5.12

// The two pop valves sit on pipe saddles. The particle emitter uses the
// actual centre and tangent of the last ring on each discharge elbow.
export function saddles(start, end) {
  const count = Math.ceil((end - start) / 6.6)
  return Array.from({ length: count + 1 }, (_, i) => start + (i * (end - start)) / count)
}
export const reliefMain = saddles(1968, 2090)
// The uphill separator drains through a short blowdown line under its deck.
const drain = { x: -10.82, y: 2.69 }
export const vents = [
  [9, 0.8],
  [14, 0.55, drain]
].map(([bay, bend, drain]) => ({
  bend,
  drain,
  station: reliefMain[bay],
  x: throat + radius * sin(bend) + flare * cos(bend),
  y: takeoff + radius * (1 - cos(bend)) + flare * sin(bend),
  dx: cos(bend),
  dy: sin(bend)
}))

function elbow(mesh, place, bend) {
  let last
  function rim(turn, distance, r, color, shade = 1) {
    const row = []
    const x = throat + radius * sin(turn) + distance * cos(turn)
    const y = takeoff + radius * (1 - cos(turn)) + distance * sin(turn)
    for (let j = 0; j < 12; j++) {
      const a = (j * PI) / 6
      const part = place(x + r * cos(a) * sin(turn), y - r * cos(a) * cos(turn), -r * sin(a))
      row.push(mesh.vertex(part, color, shade * (0.82 - 0.18 * cos(a)), j / 12, 0.25 * (turn + distance)))
    }
    row.push(mesh.repeat(row[0], 1, 0.25 * (turn + distance)))
    if (last) mesh.join(row, last)
    last = row
  }
  for (let j = 0; j <= 5; j++) rim((j * bend) / 5, 0, 0.32, zinc)
  rim(bend, 0.58, 0.32, zinc)
  rim(bend, 0.59, 0.35, amber)
  rim(bend, 0.74, 0.35, amber)
  rim(bend, 0.75, 0.33, iron)
  rim(bend, flare - 0.11, 0.33, steel)
  rim(bend, flare - 0.08, 0.39, zinc)
  rim(bend, flare, 0.39, zinc)
  rim(bend, flare, 0.27, steel)
  rim(bend, flare - 0.08, 0.27, iron)
  rim(bend, 0.18, 0.27, iron, 0.23)
  rim(bend, 0.17, 0.01, iron, 0.11)
}

// A length of exposed helical spring inside the blue yoke. The brass
// lever above it, the flange nuts and the elbow all share the pipe batch.
function spring(mesh, place, x) {
  let last
  for (let i = 0; i <= 40; i++) {
    const a = (i * PI) / 4
    const row = []
    for (let j = 0; j < 4; j++) {
      const r = 0.238 + 0.061 * cos((j * PI) / 2)
      const y = 5.58 + i * 0.019 + 0.06 * sin((j * PI) / 2)
      row.push(mesh.vertex(place(x + r * sin(a), y, r * cos(a)), zinc, j ? 0.51 : 0.93, i / 16, j / 4))
    }
    row.push(mesh.repeat(row[0], i / 16, 1))
    if (last) mesh.join(row, last)
    last = row
  }
}

export function reliefValve(mesh, place, x, beam, turnedShell, { bend, drain }) {
  const bar = (a, b, w, h, c) => beam(mesh, place(...a), place(...b), w, h, c)
  turnedShell(
    mesh,
    place,
    x,
    0,
    [
      [3.96, 0.44, steel],
      [4.41, 0.44, zinc],
      [4.43, 0.69, blued],
      [4.53, 0.69, steel],
      [4.56, 0.66, iron],
      [4.62, 0.67, blued],
      [4.63, 0.42, blued],
      [5.12, 0.55, blued],
      [5.41, 0.39, blued],
      [5.42, 0.5, blued],
      [5.54, 0.5, blued],
      [5.55, 0.12, iron],
      [6.41, 0.12, steel],
      [6.42, 0.48, blued],
      [6.57, 0.48, blued],
      [6.61, 0.29, blued],
      [6.93, 0.29, blued],
      [7.02, 0.23, zinc],
      [7.03, 0.01, steel]
    ],
    12
  )
  for (let i = 0; i < 8; i++) {
    const u = x + 0.554 * sin((i * PI) / 4)
    const z = 0.554 * cos((i * PI) / 4)
    bar([u, 4.34, z], [u, 4.72, z], 0.102, 0.11, iron)
  }
  for (const s of [-1, 1]) bar([x + s * 0.38, 5.46], [x + s * 0.38, 6.5], 0.35, 0.156, blued)
  bar([x, 6.88, -0.23], [x, 6.74, -0.7], 0.11, 0.1, amber)
  bar([x, 6.74, -0.7], [x, 6.14, -0.9], 0.105, 0.1, amber)
  spring(mesh, place, x)
  outlet(mesh, place(x, takeoff), place(throat, takeoff), 0.322, blued, false, 12)
  outlet(mesh, place(x + 0.76, takeoff), place(x + 1.02, takeoff), 0.485, zinc, true, 12)
  outlet(mesh, place(x + 0.84, takeoff), place(x + 0.92, takeoff), 0.493, iron, false, 12)
  elbow(mesh, place, bend)
  if (drain) {
    const mouth = place(drain.x, drain.y)
    outlet(mesh, place(x, drain.y), mouth, 0.152, steel, false, 8)
    outlet(mesh, place(drain.x - 0.19, drain.y), mouth, 0.188, amber, false, 8)
  }

  // Open service deck, toe board and access ladder. Keep the rail well
  // behind the road barrier and brace both corners back to the saddle.
  bar([-12.31, 3.41, -2.7], [-12.31, 3.41, 2.7], 2.74, 0.19, steel)
  for (const z of [-2.58, 2.58]) {
    bar([x, 0.62, 0], [-11.08, 3.3, z], 0.19, 0.22, iron)
    bar([x, 2.38, 0], [-13.55, 3.31, z], 0.19, 0.17, iron)
    if (z < 0) {
      bar([-13.6, 4.69, z], [-12.76, 4.69, -2.82], 0.082, 0.082, amber)
      bar([-11.94, 4.69, -2.82], [-11.05, 4.69, z], 0.082, 0.082, amber)
    } else bar([-13.6, 4.69, z], [-11.05, 4.69, z], 0.082, 0.082, amber)
    bar([-13.6, 3.37, z], [-13.6, 4.71, z], 0.088, 0.086, amber)
  }
  for (const z of [-2.58, -1.3, 0, 1.3, 2.58]) bar([-11.05, 3.35, z], [-11.05, 4.7, z], 0.086, 0.092, amber)
  for (const y of [4.09, 4.69]) bar([-11.05, y, -2.6], [-11.05, y, 2.6], 0.078, 0.075, amber)
  bar([-10.99, 3.5, -2.71], [-10.99, 3.5, 2.71], 0.084, 0.24, amber)
  for (const u of [-12.76, -11.94]) bar([u, -2.6, -2.82], [u, 4.72, -2.82], 0.095, 0.099, zinc)
  for (let i = 0; i < 10; i++) bar([-12.79, i * 0.35, -2.82], [-11.91, i * 0.35, -2.82], 0.087, 0.077, zinc)
}
