// Straight, parallel ribs over the tangent before the rim bends away.
// End bents take the arch reactions. The curved viaduct then continues
// on piers, without twisting either arch around the turn.
export const rimSpan = { start: 2554, end: 2624, halfWidth: 12, rise: 17.8 }
const { min, hypot } = Math
const oxide = 0xbe492f,
  rust = 0x933627,
  iron = 0x662c26,
  ash = 0x312c35,
  zinc = 0x9cabb0,
  collar = 0x83513c,
  steel = 0x5b6870

// Measure the chord once. Every member, including the hangers at
// intermediate stations, is set out from the same horizontal datum.
export function archStations(track) {
  const { start, end, halfWidth, rise } = rimSpan
  const a = track.sample(start)
  const b = track.sample(end)
  const length = hypot(b.x - a.x, b.z - a.z)
  const dx = (b.x - a.x) / length
  const dz = (b.z - a.z) / length
  const grade = (a.y + b.y) * 0.5
  const panels = 16
  return Array.from({ length: panels + 1 }, (_, i) => {
    const t = i / panels
    const high = 4 * rise * t * (1 - t) + 0.23
    const here = (x, y, z = 0) => {
      const run = length * t + z
      return [a.x + dx * run - dz * x, grade + y, a.z + dz * run + dx * x]
    }
    const rib = (side, h = 0) => here(halfWidth * side, high + h)
    return { here, rib, high }
  })
}

// The webs and flanges share their cut edges at each panel point.
// Separate rotated boxes leave wedges of daylight at the joints.
function chord(mesh, joints, x, offset, width, depth, color) {
  let previous
  for (const { here, high } of joints) {
    const y = high + offset
    const row = [
      here(x + width / 2, y - depth / 2),
      here(x - width / 2, y - depth / 2),
      here(x - width / 2, y + depth / 2),
      here(x + width / 2, y + depth / 2)
    ]
    if (!previous) mesh.face(row, color)
    else
      for (let j = 0; j < 4; j++) {
        const k = (j + 1) % 4
        mesh.face([previous[j], row[j], row[k], previous[k]], color, j === 0 ? 0.57 : j === 2 ? 1 : 0.86)
      }
    previous = row
  }
  mesh.face(previous.reverse(), color)
}

export function rimCrossing({ batch, track, ground }, beam, plate) {
  const joints = archStations(track)
  const panels = joints.length - 1
  const [cx, , cz] = joints[panels / 2].here(0, 0)
  const web = batch('hardware', cx, cz, false, 313)
  const arch = batch('hardware', cx, cz, true, 449)
  const plates = batch('print', cx, cz)
  const lamps = batch('bulbs', cx, cz)
  const ribs = [-1, 1]
  for (const side of ribs) {
    const x = rimSpan.halfWidth * side
    chord(arch, joints, x, 0, 1.02, 1.48, oxide)
    chord(web, joints, x, 0.82, 1.3, 0.16, rust)
    chord(web, joints, x, -0.82, 1.3, 0.16, iron)
    for (let i = 0; i <= panels; i++) {
      const { here, rib } = joints[i]
      const end = i === 0 || i === panels
      // One transverse floor beam seats both ties under the deck.
      if (side === 1) {
        beam(web, here(-12.8, -1.53), here(12.8, -1.53), 1.08, 1.04, steel)
        if (end) beam(web, here(-12, -2.83), here(12, -2.83), 2.22, 1.8, ash)
      }
      beam(web, here(x, -1.03), here(x, 0.53), 1.12, 1.04, ash)
      if (end) {
        // Extrude along the span to keep the footprint square to the
        // floor beams, even where the road begins to turn away.
        const block = (mesh, base, top, width, depth, color) => {
          const mid = (base + top) / 2
          beam(mesh, here(x, mid, -depth / 2), here(x, mid, depth / 2), width, top - base, color)
        }
        let foot = -7
        for (const dx of [-1.95, 0, 1.95])
          for (const dz of [-1.85, 0, 1.85]) {
            const [u, y, v] = here(x + dx, 0, dz)
            foot = min(foot, ground(u, v) - y - 2)
          }
        block(arch, foot, -1.45, 3.9, 3.7, 0x847363)
        block(web, -2.11, -1.07, 4.62, 4.08, 0x655552)
        block(web, -1.12, 1.53, 2.69, 2.76, ash)
        block(web, 1.34, 1.66, 2.84, 2.9, iron)
      } else {
        beam(web, here(x, 0.41), rib(side, -0.63), 0.13, 0.13, zinc)
        // Cast shoes at the foot of the hangers, set into the edge beam.
        beam(web, here(x, 0.22), here(x, 1.46), 0.37, 0.4, iron)
        beam(web, here(x, 0.46), here(x, 0.67), 0.62, 0.62, ash)
        beam(web, here(x, 1.37), here(x, 1.56), 0.44, 0.46, collar)
        if (i % 2) {
          beam(web, rib(side, -1.56), rib(side, -0.87), 0.54, 0.47, ash)
          beam(web, rib(side, -1.43), rib(side, -1.26), 0.59, 0.52, zinc)
        }
      }
      if (!i) continue
      const previous = joints[i - 1]
      beam(web, previous.here(x, -0.77), here(x, -0.77), 1.12, 1.46, steel)
      beam(web, previous.here(x, -0.05), here(x, -0.05), 1.47, 0.21, ash)
      beam(web, rib(side, -0.76), rib(side, 0.76), 1.19, 0.23, iron)
    }
  }
  // Gusseted cross frames connect the two chords of the arch. Stagger
  // the diagonal ties in plan so the sky stays visible from the deck.
  for (let i = 4; i <= panels - 4; i += 2) {
    const { rib } = joints[i]
    const truss = (u, y) => {
      const a = rib(-1, y),
        b = rib(1, y)
      return a.map((v, j) => v + (b[j] - v) * u)
    }
    beam(arch, rib(-1, 0.56), rib(1, 0.56), 0.84, 0.69, oxide)
    beam(web, rib(-1, -0.94), rib(1, -0.94), 0.58, 0.35, iron)
    for (let k = 0; k < 8; k++)
      beam(
        web,
        truss(k / 8, k % 2 ? -0.93 : 0.44),
        truss((k + 1) / 8, k % 2 ? 0.44 : -0.93),
        0.26,
        0.28,
        rust
      )
    for (const side of ribs) {
      const f = side === 1 ? 0.886 : 0.114
      beam(web, truss(f - 0.035, -1.19), truss(f + 0.035, -1.19), 0.69, 0.31, ash)
      beam(lamps, truss(f - 0.03, -1.37), truss(f + 0.03, -1.37), 0.6, 0.11, 0xffd888)
    }
    if (i > 4) {
      const k = i % 4 === 0 ? 1 : -1
      beam(web, joints[i - 2].rib(-k, 0.03), rib(k, 0.03), 0.23, 0.21, zinc)
    }
  }
  // Only the upstream pair carry a plate. Keep the lamps and lettering
  // outside the sign corridor used by the racing line and jump flags.
  for (const side of ribs) {
    const { here } = joints[1]
    const x = rimSpan.halfWidth * side
    beam(web, here(x, 1.5), here(x, 3.72), 0.35, 0.33, rust)
    beam(web, here(x - 1.37, 3.2), here(x + 1.37, 3.2), 0.29, 0.94, ash)
    plate(plates, here, 6, x, 3.2, -0.17, 2.56, 0.68)
    beam(lamps, here(x - 0.67, 3.74), here(x + 0.67, 3.74), 0.14, 0.098, 0xffb039)
  }
}
