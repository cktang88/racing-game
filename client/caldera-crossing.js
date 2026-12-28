// A tied arch wraps around the right bank of the lower caldera.
// The outer rib takes a longer path and rises higher. Both ribs lean
// towards the centre. The transverse ties begin above the jump envelope.
const { min } = Math
const oxide = 0xbe492f,
  rust = 0x933627,
  iron = 0x662c26,
  ash = 0x312c35,
  zinc = 0x9cabb0,
  yellow = 0xffb831,
  steel = 0x5b6870

export function rimCrossing({ batch, track, frame, ground }, beam, plate) {
  const web = batch('hardware', -147, 174, false, 313)
  const arch = batch('hardware', -147, 174, true, 449)
  const plates = batch('print', -147, 174)
  const lamps = batch('bulbs', -147, 174)
  const panels = 18
  const ribs = [-1, 1]
  const joints = []
  for (let i = 0; i <= panels; i++) {
    const t = i / panels
    const s = 2592 + t * 103
    const point = track.sample(s)
    const here = frame(point)
    const curve = 4 * t * (1 - t)
    const rib = (side, h = 0, z = 0) =>
      here(side * (12.31 - curve * 2.32), h - 1.3 + (33 + side * 4.6) * curve, z)
    joints.push({ here, rib })
  }
  for (const side of ribs) {
    const x = 12.31 * side
    for (let i = 0; i <= panels; i++) {
      const { here, rib } = joints[i]
      const end = i === 0 || i === panels
      // The blue-grey tie follows the curved outside rail. Each floor
      // beam projects beyond the deck, under a bolted bearing or hanger.
      beam(web, here(side * 7.4, -1.52), here(side * 13.15, -1.52), 1.08, 1.04, steel)
      beam(web, here(x, -1.03), here(x, 0.53), 1.12, 1.04, ash)
      if (end) {
        const [u, y, v] = here(x, 0)
        const foot = min(-7, ground(u, v) - y - 2)
        beam(arch, here(x, foot), here(x, -1.45), 3.9, 3.7, 0x847363)
        beam(web, here(x, -2.11), here(x, -1.07), 4.62, 4.08, 0x655552)
        beam(web, here(x, -1.12), here(x, 1.53), 2.69, 2.76, ash)
        beam(web, here(x, 1.34), here(x, 1.66), 2.84, 2.9, yellow)
      } else {
        beam(web, here(x, 0.41), rib(side, -0.63), 0.163, 0.174, zinc)
        beam(web, here(x, 0.22), here(x, 2.24), 0.39, 0.4, rust)
        for (const h of [0.59, 2.08]) beam(web, here(x, h - 0.087), here(x, h + 0.087), 0.47, 0.47, yellow)
        if (i % 2) {
          beam(web, rib(side, -1.56), rib(side, -0.87), 0.54, 0.47, ash)
          beam(web, rib(side, -1.43), rib(side, -1.26), 0.59, 0.52, zinc)
        }
      }
      if (!i) continue
      const previous = joints[i - 1]
      beam(arch, previous.rib(side), rib(side), 1.26, 1.91, oxide)
      // Warm light on the upper flange, deep oxide on its underside.
      beam(web, previous.rib(side, 1.03), rib(side, 1.03), 1.55, 0.23, rust)
      beam(web, previous.rib(side, -1.03), rib(side, -1.03), 1.55, 0.23, iron)
      beam(web, previous.here(x, -0.77), here(x, -0.77), 1.12, 1.46, steel)
      beam(web, previous.here(x, -0.05), here(x, -0.05), 1.47, 0.21, ash)
      beam(web, rib(side, -0.93), rib(side, 0.93), 1.51, 0.27, iron)
    }
  }
  // Gusseted cross frames connect the two chords of the arch. Stagger
  // the diagonal ties in plan so the sky stays visible from the deck.
  for (let i = 4; i <= 14; i += 2) {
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
    const x = 12.31 * side
    beam(web, here(x - 1.37, 3.2), here(x + 1.37, 3.2), 0.29, 0.94, ash)
    plate(plates, here, 6, x, 3.2, -0.17, 2.56, 0.68)
    beam(lamps, here(x - 0.67, 3.74), here(x + 0.67, 3.74), 0.14, 0.098, 0xffb039)
  }
}
