import { frame, tau, MID } from './lido-batch.js'

const { PI, sin, cos } = Math
const timber = 0x674732,
  oak = 0xb08a61,
  iron = 0x382b29,
  ivory = 0xffeac2

// The Lautrec mill has a battered rubble shell below a rotating timber
// cap. Keep the beds horizontal as the tower narrows. The bottom courses
// hold moisture, and a much thinner band sits in the shadow of the skirt.
function tower(b, f) {
  const course = (y, r, light) =>
    Array.from({ length: 49 }, (_, i) => {
      const a = (i * tau) / 48
      const wear = sin(5 * a + 0.92 * y) * cos(9 * a - 0.27 * y)
      const radius = r + 0.028 * wear
      return [...f(radius * sin(a), y, radius * cos(a)), (9 * i) / 48, y / 3, light * (1 + 0.17 * wear)]
    })
  b.sheet(
    [
      course(-8, 4.9, 0.2),
      course(-1.35, 4.67, 0.43),
      course(0.68, 4.6, 0.84),
      course(4.5, 4.48, 0.96),
      course(9.72, 4.31, 1),
      course(12.73, 4.23, 0.91),
      course(13.53, 4.2, 0.23)
    ],
    0xffedd5,
    'masonry'
  )

  const rim = (a, y, r) => f(r * sin(a), y, r * cos(a))
  b.beam(f(0, 13.43), f(0, 14.09), 4.43, 4.52, timber, 48, 'bark')
  b.beam(f(0, 13.94), f(0, 14.11), 4.95, 4.95, 0x594332, 48)
  for (let i = 0; i < 48; i++) {
    const a = (i * tau) / 48,
      next = ((i + 1) * tau) / 48
    const foot = t => rim(t, 14.09, 4.95)
    const head = t => rim(t, 19.32, 0.22)
    b.face(
      [foot(a), foot(next), head(next), head(a)],
      i % 3 === 1 ? 0x987357 : 0x876a54,
      'bark',
      [0, 0, 0.24, 2.37],
      0.7,
      1
    )
    b.face([rim(a, 13.95, 4.36), rim(next, 13.95, 4.36), foot(next), foot(a)], iron)
    b.beam(foot(a), head(a), 0.062, 0.026, 0xc7ab8b, 4, 'trim', MID)
    if (i % 2 === 0) b.beam(rim(a, 13.31, 4.11), rim(a, 13.96, 4.86), 0.115, 0.084, oak, 5)
  }
  b.beam(f(0, 19.29), f(0, 20.56), 0.24, 0.042, iron)
  b.beam(f(-0.86, 20.02), f(1.06, 20.02), 0.054, 0.038, iron, 4)
  b.face([f(-0.97, 19.67), f(-0.24, 19.92), f(-0.24, 20.13), f(-0.97, 20.36)], 0xbd9853)
  b.face([f(0.77, 19.84), f(1.22, 20.02), f(0.77, 20.2)], 0xbd9853)
}

// Chestnut paling with a wide gap facing the delivery door.
function palings(b, f) {
  const stake = (i, dy) => {
    const a = 0.29 + ((tau - 0.58) * i) / 96
    const r = 8.1 + 0.26 * sin(a * 5)
    return f(r * sin(a), 0.38 * cos(a - 0.59) + dy, r * cos(a))
  }
  for (let i = 0; i <= 96; i++) {
    const post = i % 6 === 0
    const tip = stake(i, post ? 0.66 : 0.36 + 0.1 * sin(i * 9.3))
    b.beam(
      stake(i, -3.38),
      tip,
      post ? 0.17 : 0.095,
      post ? 0.15 : 0.063,
      i % 5 ? oak : timber,
      4,
      'trim',
      MID
    )
    if (i && post)
      for (const dy of [-0.89, 0.09])
        b.beam(stake(i - 6, dy), stake(i, dy), 0.09, 0.09, timber, 4, 'trim', MID)
  }
}

// The canvas is tied to every second lath. The wind loads the loose
// cloth between them while the air can still pass the bare leading edge.
function sail(m, hub, phase) {
  m.beam(hub(0, 0), hub(0, 11), 0.2, 0.11, timber, 8)
  for (const x of [-1.16, -0.47, 1.16]) m.beam(hub(x, 2), hub(x, 10.94), 0.06, 0.053, oak)
  for (let j = 0; j <= 15; j++) {
    const y = 2 + j * 0.59
    m.beam(hub(-1.2, y), hub(1.2, y), 0.052, 0.05, timber, 4)
  }
  const cloth = []
  for (let j = 0; j <= 28; j++) {
    const y = 2.59 + j * 0.295
    const pressure = 0.074 * sin(phase + 0.35 * j) + 0.148 * sin((PI * (j % 4)) / 4)
    cloth.push(
      [-0.47, -0.16, 0.09, 0.38, 0.74, 0.98, 1.01, 1.1, 1.13, 1.16].map(x => {
        const u = (x + 0.47) / 1.63
        const bow = sin(u * PI)
        const z = 0.092 + bow * (0.27 + pressure) + 0.033 * sin(y * 4 + x * 8)
        const crease = 0.91 - 0.15 * (j % 4 === 0) + 0.1 * sin(x * 13 + y * 2 + phase)
        const thread = x > 1 && x < 1.12 ? 0xb46b41 : ivory
        return [...hub(x - pressure * 0.35 * (1 - u), y - 0.14 * bow, z), u, y / 2, crease, thread]
      })
    )
  }
  m.sheet(cloth, ivory)
  for (let y = 2.59; y < 11; y += 1.18)
    for (const x of [-0.47, 1.16])
      m.beam(hub(x - 0.076, y, -0.09), hub(x + 0.076, y, 0.19), 0.037, 0.033, 0x876042, 4)
  m.beam(hub(1.16, 9.67), hub(5.3, 5.3), 0.034, 0.034, 0x9a7659, 4)
  m.beam(hub(5.3, 5.3), hub(9.67, 1.16), 0.034, 0.034, 0x9a7659, 4)
  m.beam(hub(0, 0.33), hub(0, 1.73), 0.31, 0.23, oak, 8)
  for (const y of [0.81, 1.51]) m.beam(hub(0, y), hub(0, y + 0.14), 0.31, 0.3, iron, 8)
}

export function mill(b, p, opening) {
  const yaw = p.heading + PI * 0.24
  const f = frame([p.x, p.y, p.z], yaw)
  tower(b, f)
  palings(b, f)
  for (let i = 0; i < 6; i++) {
    const a = yaw + (tau * i) / 6
    const g = frame([p.x, p.y, p.z], a)
    opening(b, g, 0, 7, 4.46, 0.42, 1.36, false, false, { backset: 0.36 })
    b.box(g(0, 6.89, 4.44), 1.36, 0.24, 0.6, 0xdfc59c, a, 'ashlar')
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 9; i++)
      b.box(
        f(1.32 * side, -1.48 + i * 0.45, 4.43),
        0.38 + 0.05 * sin(i * 4),
        0.44,
        0.68,
        0xddc5a2,
        yaw,
        'ashlar',
        MID
      )
  opening(b, f, 0, -1.7, 4.78, 1.13, 4, true, false, { style: 'door', depth: 0.04, yaw, backset: 0.7 })
  b.beam(f(0, 13.8, 3.8), f(0, 13.8, 6.19), 0.44, 0.39, timber, 12)
  const origin = f(0, 13.8, 6.1)
  let sails, angle
  b.rig(
    'Lautrec sails',
    'canvas',
    m => {
      for (let i = 0; i < 4; i++) {
        const g = frame([0, 0, 0], (i * PI) / 2)
        const hub = (x, y, z = 0) => {
          const [u, w, v] = g(x, z, y)
          return [u, v, w]
        }
        sail(m, hub, 1.75 * i)
      }
      m.beam([0, 0, -0.6], [0, 0, 0.55], 0.68, 0.57, iron, 18)
      m.box([0, 0, 0.47], 1.12, 1.12, 0.35, oak)
      m.box([0, 0, 0.62], 0.81, 0.81, 0.16, iron)
      m.box([0, 0, 0.71], 0.42, 0.42, 0.14, 0xd6ab62)
    },
    (mesh, t) => {
      sails = mesh
      angle = t * 0.49
      mesh.position.fromArray(origin)
      mesh.rotation.set(0, -yaw, angle, 'YXZ')
    },
    520
  )
  return offset => {
    sails.rotation.z = angle + offset
  }
}
