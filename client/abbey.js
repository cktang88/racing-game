import { at, tau, frame } from './lido-batch.js'
import { bellFrame } from './abbey-bells.js'
import { abbeyGate } from './course-cues.js'
import { LIDO_SUN } from './daylight.js'

const stone = 0xdbc5a5,
  limestone = 0xffecc6,
  lead = 0x231e34
const gold = 0xe7a969
const bronze = 0x936143
const glass = [0xffe3cd, 0xe6e4ff, 0xffebff, 0xe3eeff, 0xfff2da, 0xd7ecfa]

// Place the window slightly forward of the portal on the approach side.
// Each ring has a different number of lights separated by dark stone tracery.
function portal(b, track, s, dir) {
  const yaw = track.sample(s).heading
  // Keep the tympanum planar, even on the sharp curve by the exit.
  const local = frame(at(track, s), yaw)
  const p = (x, y, z = 0) => local(x, y, -dir * z)
  b.box(p(0, 24), 25, 12, 1.6, stone, yaw, 'ashlar')
  for (const side of [-1, 1]) {
    const x = side * 14
    b.box(p(x, 11), 6, 42, 6, stone, yaw, 'walls')
    for (const y of [9, 18, 25, 31.8]) b.box(p(x, y), 6.7, 0.65, 6.8, limestone, yaw, 'ashlar')
    for (const dx of [-2.6, 2.6]) {
      b.beam(p(x + dx, -6, 3), p(x + dx, 33, 3), 0.68, 0.38, limestone, 8, 'ashlar')
      b.beam(p(x + dx, 33, 3), p(x + dx, 37, 3), 0.57, 0.03, 0x435365, 8, 'roof')
    }
    for (const dx of [-1.1, 1.1]) {
      const u = x + dx
      b.box(p(u, 28.4, 3.05), 1.32, 4.4, 0.24, lead, yaw)
      for (let i = 0; i < 10; i++)
        b.box(p(u, 26.52 + i * 0.41, 3.23), 1.18, 0.124, 0.21, 0x876148, yaw, 'trim', 149)
      for (const sign of [-1, 1])
        b.beam(p(u + 0.69 * sign, 26.11, 3.24), p(u + 0.69 * sign, 30.66, 3.24), 0.123, 0.123, limestone)
      b.box(p(u, 26, 3.21), 1.65, 0.26, 0.57, limestone, yaw, 'ashlar')
    }
    for (const [y, width] of [
      [4.12, 4.8],
      [4.67, 4.14],
      [14.67, 3.72],
      [15.04, 3.94]
    ]) {
      b.box(p(x, y, 3.03), width, 0.24, 0.48, limestone, yaw, 'ashlar')
    }
    for (const y of [6.33, 11.53, 20.27]) {
      b.box(p(x, y, 3.04), 0.47, 2.04, 0.13, lead, yaw)
      b.box(p(x, y + 1.18, 3.11), 1.17, 0.23, 0.5, limestone, yaw, 'ashlar')
      b.box(p(x, y - 1.17, 3.13), 1.19, 0.2, 0.56, limestone, yaw, 'ashlar')
      for (const dx of [-0.41, 0.41]) b.box(p(x + dx, y, 3.09), 0.34, 2.11, 0.44, stone, yaw, 'ashlar')
    }
    b.beam(p(x, 32), p(x, 46), 4.45, 0.12, 0x39425b, 8, 'roof')
    b.beam(p(x, 46), p(x, 48), 0.19, 0.04, 0xf4bd56)
  }
  const point = (a, r, z) => p(r * Math.cos(a), 24 + r * Math.sin(a), z)
  b.face(
    [p(-5.41, 18.59, 1), p(5.41, 18.59, 1), p(5.41, 29.41, 1), p(-5.41, 29.41, 1)],
    0xffffff,
    'jewel',
    [0.67, 0.505, 0.997, 0.996]
  )
  for (let i = 0; i < 48; i++) {
    const a = (i * tau) / 48,
      c = a + tau / 48
    for (const r of [1, 5.34, 5.68]) {
      const w = r === 1 ? 0.087 : 0.185
      b.beam(point(a, r, 1.24), point(c, r, 1.24), w, w, r > 5 ? limestone : gold)
    }
    // Carved spandrels mask the atlas outside the circular glazing.
    const edge = a => 5.53 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)))
    b.face(
      [point(a, 5.37, 1.05), point(c, 5.37, 1.05), point(c, edge(c), 1.05), point(a, edge(a), 1.05)],
      stone,
      'ashlar'
    )
    if (i % 4 === 2) b.beam(point(a, 1, 1.14), point(a, 5.27, 1.14), 0.086, 0.128, lead)
  }
  // Fill the old sky gaps where the curved vault meets the rectangular lintel.
  for (const side of [-1, 1]) {
    const profile = t =>
      p(
        side * 11.7 * Math.sin(t * Math.PI * 0.5),
        10 + 8 * Math.cos(t * Math.PI * 0.5) - 1.2 * t * (1 - t),
        0.49
      )
    for (let k = 0; k < 12; k++) {
      const a = profile(k / 12),
        c = profile((k + 1) / 12)
      const ceiling = pt => [pt[0], track.sample(s).y + 18.13, pt[2]]
      b.face([a, c, ceiling(c), ceiling(a)], stone, 'ashlar')
      b.beam(a, c, 0.41, 0.41, limestone, 9, 'ashlar')
    }
  }
  for (const y of [17.97, 18.26, 29.91, 30.28]) b.box(p(0, y, 1), 22.49, 0.28, 1.05, limestone, yaw, 'ashlar')
}

// Unpierced lower arcade, set back behind the sill. Each pair of
// pointed lights shares a gilded mullion over a painted star ground.
function blindArcade(b, p, z, seed) {
  for (const sign of [-1, 1]) {
    const shade = 0.63 + 0.32 * Math.sin(seed * 2.35 + sign * 1.19)
    const q = (x, y, d = 0.36) => p(z + 0.735 * sign + x, y, d)
    b.face(
      [q(-0.735, 0.59), q(0.735, 0.59), q(0.735, 3.11), q(-0.735, 3.11)],
      0xf2d8bd,
      'painted',
      [0.68, 0.02, 0.794, 0.327],
      shade * 0.49,
      shade
    )
    const moulding = (t, r, d) => q(t * r, 2.11 + (1 - Math.abs(t) * 0.33 - t * t * 0.67) * r * 1.27, d)
    const edge = (r, d, l) => Array.from({ length: 7 }, (_, j) => [...moulding(j / 3 - 1, r, d), 0, 0, l])
    b.sheet(
      [
        edge(0.575, 0.42, 0.24),
        edge(0.59, 0.6, 1),
        edge(0.622, 0.64, 1.25),
        edge(0.672, 0.54, 0.23),
        edge(0.713, 0.57, 0.82),
        edge(0.73, 0.39, 0.13)
      ],
      0xd19968,
      'gilding'
    )
    for (const x of [-0.63, 0.63]) {
      // Bells, shafts and flared bases share one turned profile. Tarnish
      // pools against the sill and the edge of the capital catches light.
      // Omit the back faces against the wall.
      const ring = (y, r, l) =>
        Array.from({ length: 5 }, (_, k) => {
          const angle = (tau * (k - 2)) / 6
          return [...q(x + r * Math.sin(angle), y, 0.52 + r * Math.cos(angle)), 0, 0, l]
        })
      b.sheet(
        [
          ring(0.61, 0.117, 0.11),
          ring(0.8, 0.108, 0.79),
          ring(0.85, 0.073, 0.46),
          ring(1.92, 0.062, shade),
          ring(1.98, 0.084, 0.21),
          ring(2.084, 0.146, 1.32),
          ring(2.15, 0.117, 0.38)
        ],
        0xc98f5a,
        'gilding'
      )
    }
    b.face(
      [q(-0.25, 2.15, 0.43), q(0.25, 2.15, 0.43), q(0.25, 2.65, 0.43), q(-0.25, 2.65, 0.43)],
      0xffdfa0,
      'painted',
      [0.003, 0.064, 0.081, 0.188]
    )
  }
  for (const h of [0.63, 3])
    b.beam(p(z - 1.62, h, 0.58), p(z + 1.62, h, 0.58), 0.063, 0.063, bronze, 6, 'gilding')
}

// Light enters high in the sunward lancets. Keep its direction fixed in
// world space around the bend. Stagger thin layers through the opening
// so their colours still separate as the driver passes underneath.
function transmittedLight(track, b, station, bay) {
  const [sx, sy, sz] = LIDO_SUN
  const heading = track.sample(station).heading
  const across = sx * Math.cos(heading) + sz * Math.sin(heading)
  const reach = (8.1 + 0.58 * Math.cos(bay * 3.23)) / across
  const opening = 1.32 + 0.03 * Math.max(across - 30, 0)
  const samples = [0, 0.06, 0.18, 0.43, 0.68, 0.86, 1]
  for (const layer of [-1, 1]) {
    const rows = []
    for (let k = 0; k <= 22; k++) {
      const u = k / 22
      const aperture = Math.sin(u * Math.PI) ** 1.6
      const p = track.sample(station + 0.29 * layer + 0.34 * (u - 0.5), 11.28)
      const glint = Math.sin(k * 1.72 + bay * 7.2 + layer)
      const tint = glint > 0.55 ? 0xff856d : glint < -0.4 ? 0x76aaff : 0xffedc6
      const light = aperture * (0.58 + 0.39 * Math.sin(k * 0.73 + layer + bay))
      rows.push(
        samples.map(t => {
          const distance = t * reach
          const fade = Math.min(1, t * 11) * (1 - t) ** 0.94
          const y = 9.23 + 0.09 * layer - (1 - u) * opening + (u - 0.5) * 1.64 * t
          return [p.x - distance * sx, p.y + y - distance * sy, p.z - distance * sz, u, t, light * fade, tint]
        })
      )
    }
    b.sheet(rows, 0xffeec6, 'shafts', 123)
  }
}

// Follow the turn station by station so the vault clears both shoulders.
export function* abbey(track, b) {
  const start = abbeyGate,
    span = 12,
    bays = 11
  const pier = 11.7
  bellFrame(b, track, start)
  const arch = (s, u, inset = 0) =>
    at(
      track,
      s,
      (pier - inset) * Math.sin((u * Math.PI) / 2),
      10 + (8 - inset) * Math.cos((u * Math.PI) / 2) - 1.2 * Math.abs(u) * (1 - Math.abs(u))
    )
  for (let i = 0; i <= bays; i++) {
    const s = start + span * i
    const next = s + span
    if (i > 0 && i < bays - 1 && i % 4 !== 3) transmittedLight(track, b, s + 2.5 + 3.5 * (i % 3), i)
    if (i === 0 || i === bays) portal(b, track, s, i ? 1 : -1)
    for (const side of [-1, 1]) {
      const p = (z, y, inset = 0) => at(track, s + z, side * (pier - inset), y)
      b.beam(p(0, -9), p(0, 10), 1.1, 0.85, stone, 10, 'walls')
      for (const z of [-0.48, 0, 0.48])
        b.beam(p(z, 0, 0.79), p(z, 10, 0.79), 0.24, 0.18, z === 0 ? 0x593530 : bronze, 7, 'gilding')
      for (const h of [0.71, 3.28, 9.6, 10])
        b.beam(
          p(0, h - 0.15),
          p(0, h + 0.15),
          1.32,
          1.32,
          h < 1 ? 0xb39178 : gold,
          10,
          h < 1 ? 'ashlar' : 'gilding'
        )
      if (i === bays) continue
      // Subdivide the masonry with the road, keeping off the glass even on the tight exit curve.
      b.sheet(
        [-10, 0.72, 3.35, 9.6, 10].map(y =>
          Array.from({ length: 5 }, (_, k) => [...p(k * 3, y), k * 0.86, y * 0.275, y < 1 ? 0.62 : 0.87])
        ),
        0xb69c81,
        'walls'
      )
      for (let lane = 0; lane < 3; lane++) {
        const z = 2.5 + lane * 3.5
        blindArcade(b, p, z, i * 3 + lane + side)
        const tile = (i * 5 + lane * (i % 2 ? 3 : 1) + (side > 0 ? 1 : 2)) % 4
        const tone = glass[(i + lane + 3 * tile) % glass.length]
        const crown = u => 9.62 - 0.38 * Math.abs(u) - 1.33 * u * u
        const pane = (u, v, d = 0.34) => p(z + u * 1.47, 3.33 + v * (crown(u) - 3.33), d)
        // Each pane is 2.94 m wide. Sample the atlas at its native
        // aspect up to the pointed crown, clipping the last medallion
        // against the arch instead of stretching it into the tip.
        const base = 0.257 + ((tile % 2) * 185) / 1024
        const row = v =>
          Array.from({ length: 9 }, (_, k) => {
            const u = k / 4 - 1
            const h = v === 1 ? crown(u) : 3.33 + v * 5.08
            return [
              ...p(z + u * 1.47, h, 0.34),
              (tile + 0.023 + (0.954 * k) / 8) / 6,
              base + ((h - 3.33) * 0.954 * 256) / (2.94 * 1024),
              v === 0 ? 0.59 : v === 1 ? 0.8 : 1
            ]
          })
        b.sheet([row(0), row(0.25), row(0.5), row(0.75), row(1)], tone, 'jewel')
        for (const v of [0.443, 0.89]) {
          const bar = u => p(z + u * 1.47, 3.33 + v * 5.08, 0.393)
          b.beam(bar(-1), bar(1), 0.044, 0.044, lead, 4)
        }
        for (let k = -4; k < 4; k++) {
          const u = k / 4,
            v = u + 0.25
          b.beam(pane(u, 1, 0.58), pane(v, 1, 0.58), 0.151, 0.151, gold, 6, 'gilding')
          b.face([pane(u, 1, 0.34), pane(v, 1, 0.34), pane(v, 1, 0.58), pane(u, 1, 0.58)], 0xb19981, 'ashlar')
        }
        for (const u of [-1, 1]) {
          b.face([pane(u, 0), pane(u, 1), pane(u, 1, 0.58), pane(u, 0, 0.58)], 0xaa957a, 'ashlar')
          b.beam(pane(u, 0, 0.58), pane(u, 1, 0.58), 0.142, 0.119, bronze, 6, 'gilding')
          b.beam(pane(u, 0, 0.74), pane(u, 1, 0.74), 0.04, 0.04, gold, 4, 'gilding')
        }
        b.beam(pane(-1, 0, 0.41), pane(1, 0, 0.41), 0.24, 0.24, limestone, 6, 'ashlar')
        b.beam(pane(0, 0, 0.386), pane(0, 1, 0.386), 0.044, 0.044, lead, 4)
      }
    }
    for (let j = -8; j < 8; j++) {
      const u = j / 8,
        v = (j + 1) / 8
      b.beam(arch(s, u), arch(s, v), 0.47, 0.47, bronze, 8)
      b.beam(arch(s, u, 0.42), arch(s, v, 0.42), 0.132, 0.132, gold, 6, 'gilding')
      if (i === bays) continue
      // Painted stars radiate from the keystone in each vaulted bay.
      const uv = t => 0.671 + 0.322 * ((t + 1) % 1)
      const right = v === 0 || v === 1 ? 0.993 : uv(v)
      b.face([arch(s, u), arch(s, v), arch(next, v), arch(next, u)], 0xffebca, 'painted', [
        uv(u),
        0.005,
        right,
        0.495
      ])
      for (const dir of [-1, 1]) {
        const rib = t => arch(s + (span * (1 + dir * t)) / 2, t)
        b.beam(rib(u), rib(v), 0.22, 0.22, gold, 8, 'gilding')
      }
    }
    // Diffuse streaks from the sun-facing windows spread across the floor
    // with the grade. The projected footprint softens before the outside rail.
    if (i < bays - 1)
      for (const side of [-1, 1]) {
        // Shafts miss alternating windows and fall short of the racing line.
        const intensity = 0.71 + 0.27 * Math.sin(i * 4.43 + side * 1.3)
        const width = 5.67 + 2.4 * Math.sin(i * 2.24 + side * 2.03)
        const rows = []
        for (let j = 0; j <= 8; j++) {
          const v = j / 8,
            x = side * (8.85 - width * v)
          const row = []
          for (let k = 0; k <= 6; k++) {
            const u = k / 6
            row.push([
              ...at(track, s + 0.84 + 9.58 * u + 3.74 * v, x, 0.066),
              u,
              v,
              intensity * (0.66 + 0.34 * Math.sin(12.45 * u + 5.35 * v + 2.43 * i))
            ])
          }
          rows.push(row)
        }
        b.sheet(rows, 0xffdbad, 'caustic', 123)
      }
    if (i < bays) b.beam(at(track, s + 6, 0, 17.2), arch(s + 6, 0), 0.47, 0.82, 0xd4a454, 10)
    yield
  }
}
