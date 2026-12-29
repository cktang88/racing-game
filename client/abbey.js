import { at, tau } from './lido-batch.js'

const stone = 0xdbc5a5,
  limestone = 0xffecc6,
  lead = 0x231e34
const glass = [0x305aca, 0xe94743, 0xf3ac37, 0x3ca8ef, 0x7f274b, 0x374bb0]

// Place the window slightly forward of the portal on the approach side.
// Each ring has a different number of lights separated by dark stone tracery.
function portal(b, track, s, dir) {
  const p = (x, y, z = 0) => at(track, s + dir * z, x, y)
  const yaw = track.sample(s).heading
  b.box(p(0, 24), 25, 12, 1.6, stone, yaw, 'ashlar')
  for (const side of [-1, 1]) {
    const x = side * 14
    b.box(p(x, 11), 6, 42, 6, stone, yaw, 'walls')
    for (const y of [9, 18, 25, 31.8]) b.box(p(x, y), 6.7, 0.65, 6.8, limestone, yaw, 'ashlar')
    for (const dx of [-2.6, 2.6]) {
      b.beam(p(x + dx, -6, 3), p(x + dx, 33, 3), 0.68, 0.38, limestone, 8, 'ashlar')
      b.beam(p(x + dx, 33, 3), p(x + dx, 37, 3), 0.57, 0.03, 0x435365, 8, 'roof')
    }
    for (const dx of [-1.1, 1.1]) b.box(p(x + dx, 28.4, 3.05), 1.32, 4.4, 0.24, lead, yaw)
    b.beam(p(x, 32), p(x, 46), 4.45, 0.12, 0x39425b, 8, 'roof')
    b.beam(p(x, 46), p(x, 48), 0.19, 0.04, 0xf4bd56)
  }
  const point = (a, r, z) => p(r * Math.cos(a), 24 + r * Math.sin(a), z)
  for (let i = 0; i < 48; i++) {
    const a = (i * tau) / 48,
      c = ((i + 1) * tau) / 48
    for (const r of [1, 3.2, 5.3, 5.8])
      b.beam(point(a, r, 1.24), point(c, r, 1.24), 0.18, 0.18, r > 5 ? limestone : lead)
    for (const [j, r, t] of [
      [0, 0, 1],
      [1, 1, 3.2],
      [2, 3.2, 5.3]
    ]) {
      b.face(
        [point(a, r, 1), point(c, r, 1), point(c, t, 1), point(a, t, 1)],
        j ? glass[(Math.floor(i / 2) + j) % 6] : 0xffd766,
        'jewel'
      )
      if (i % (j === 2 ? 2 : 4) === 0) b.beam(point(a, r, 1.16), point(a, t, 1.16), 0.1, 0.1, lead)
    }
  }
}

// Follow the turn station by station so the vault clears both shoulders.
export function* abbey(track, b) {
  const start = 3580,
    span = 12,
    bays = 11
  const pier = 11.7
  const arch = (s, u) =>
    at(
      track,
      s,
      pier * Math.sin((u * Math.PI) / 2),
      10 + 8 * Math.cos((u * Math.PI) / 2) - 1.2 * Math.abs(u) * (1 - Math.abs(u))
    )
  for (let i = 0; i <= bays; i++) {
    const s = start + span * i
    const next = s + span
    if (i === 0 || i === bays) portal(b, track, s, i ? 1 : -1)
    for (const side of [-1, 1]) {
      const p = (z, y, inset = 0) => at(track, s + z, side * (pier - inset), y)
      b.beam(p(0, -9), p(0, 10), 1.1, 0.85, stone, 10, 'walls')
      for (const z of [-0.48, 0, 0.48])
        b.beam(p(z, 0, 0.79), p(z, 10, 0.79), 0.24, 0.18, limestone, 7, 'ashlar')
      for (const h of [1.4, 9.6, 10])
        b.beam(p(0, h - 0.15), p(0, h + 0.15), 1.32, 1.32, limestone, 10, 'ashlar')
      if (i === bays) continue
      b.face([p(0, -10), p(span, -10), p(span, 10), p(0, 10)], 0x918580, 'walls')
      for (let lane = 0; lane < 3; lane++) {
        const z = 2.5 + lane * 3.5
        const pane = (u, row) => p(z + u * 1.47, 1.7 + row * (1.56 - 0.31 * u * u), 0.34)
        for (let column = -2; column < 2; column++) {
          const u = column / 2,
            v = u + 0.5
          for (let row = 0; row < 5; row++) {
            const tone =
              Math.abs(column + 0.5) === 0.5
                ? [0x475edd, 0xdf273d, 0xffcf60, 0xbe2744, 0x569bff][row]
                : glass[(row + lane + i) % 6]
            b.face([pane(u, row), pane(v, row), pane(v, row + 1), pane(u, row + 1)], tone, 'jewel')
            b.beam(pane(u, row), pane(v, row), 0.046, 0.046, lead, 4)
          }
          b.beam(pane(u, 5), pane(v, 5), 0.15, 0.15, limestone)
        }
        for (const u of [-1, -0.5, 0, 0.5, 1]) {
          const r = Math.abs(u) === 1 ? 0.14 : 0.055
          b.beam(pane(u, 0), pane(u, 5), r, r, r > 0.1 ? limestone : lead)
        }
      }
    }
    for (let j = -8; j < 8; j++) {
      const u = j / 8,
        v = (j + 1) / 8
      b.beam(arch(s, u), arch(s, v), 0.47, 0.47, limestone, 8, 'ashlar')
      if (i === bays) continue
      b.face([arch(s, u), arch(s, v), arch(next, v), arch(next, u)], 0x92817c, 'walls')
      for (const dir of [-1, 1]) {
        const rib = t => arch(s + (span * (1 + dir * t)) / 2, t)
        b.beam(rib(u), rib(v), 0.22, 0.22, stone)
      }
    }
    if (i < bays) b.beam(at(track, s + 6, 0, 17.2), arch(s + 6, 0), 0.47, 0.82, 0xd4a454, 10)
    yield
  }
}
