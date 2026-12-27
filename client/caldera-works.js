import { randomSource } from './caldera-materials.js'
const { cos, sin, PI } = Math
const rust = 0x974a37,
  iron = 0x493736,
  steel = 0x697780,
  cream = 0xffe8b0,
  ash = 0x202229

// A water-pumping wind engine on the high saddle. Keep the tail, gearbox,
// pump rod and tower fixed while the curved vanes turn on their own shaft.
export function windPump({ track, batch, ground, frame, hub, rotor }, beam) {
  const p = track.sample(1357, -19.5)
  const yaw = 2.68
  const f = frame(p, yaw - p.heading)
  const m = batch('hardware', p.x, p.z)
  const height = 17.8
  const bar = (a, b, w, color) => beam(m, f(...a), f(...b), w, w, color)
  const r = y => 0.44 + (height - y) * 0.092
  for (const ix of [-1, 1])
    for (const iz of [-1, 1]) {
      const [x, y, z] = f(ix * r(0), 0, iz * r(0))
      const foot = Math.min(0.1, ground(x, z) - y - 1.28)
      const point = v => [r(v) * ix, v, r(v) * iz]
      bar(point(foot), point(height - 0.9), 0.18, rust)
      bar(point(foot), point(foot + 1.94), 0.49, steel)
      for (let j = 0; j < 5; j++) {
        const a = j * 3.5,
          b = a + 3.5
        const side = j % 2 === 0
        const prev = point(a),
          next = point(b)
        const other = ([u, v, d]) => (side ? [-u, v, d] : [u, v, -d])
        bar(prev, other(next), 0.068, iron)
        bar(prev, ix === iz ? [-ix * r(a), a, iz * r(a)] : [ix * r(a), a, -iz * r(a)], 0.124, steel)
      }
    }
  const bottom = ground(p.x, p.z) - p.y - 2
  bar([0, bottom, 0], [0, height, 0], 0.22, iron)
  bar([0, bottom, 0], [0, 1.2, 0], 0.67, steel)
  bar([0, 1.17, 0], [0, 1.17, 7], 0.34, steel)
  bar([0, 1.17, 7], [0, bottom - 0.5, 7], 0.34, steel)
  beam(m, f(-1.24, height - 2.1, 0), f(1.24, height - 2.1, 0), 1.9, 0.23, iron)
  bar([0, height - 1.65, 0], [0, height + 0.28, 0], 0.81, steel)
  bar([0, height, -1.38], [0, height, 1.19], 0.56, iron)
  const tail = (d, h) => f(0.61 * d, height + h, d)
  for (const sign of [-1, 1]) {
    beam(m, tail(0, 0), tail(6.4, 1.18 * sign), 0.105, 0.11, iron)
    const band = (a, b, r, c) => m.face([tail(a, -r), tail(b, -r), tail(b, r), tail(a, r)], c)
    if (sign === 1) {
      band(3.7, 4.83, 0.93, cream)
      band(4.83, 5.14, 0.98, rust)
      band(5.14, 6.36, 1.17, cream)
      band(6.36, 6.67, 1.19, rust)
    }
  }
  hub.position.set(...f(0, height, -1.4))
  hub.scale.setScalar(0.91)
  hub.rotation.set(0, -yaw, 0, 'YXZ')
  const n = 18,
    step = (PI * 2) / n
  const spoke = (a, r, z) => [cos(a) * r, sin(a) * r, z]
  for (let j = 0; j < n; j++) {
    const a = step * j
    if (j % 3 === 0) {
      beam(rotor, spoke(a, 0.15, 0), spoke(a, 5, -0.19), 0.14, 0.11, iron)
      beam(rotor, spoke(a, 0.19, 0.53), spoke(a, 2.27, 0.08), 0.097, 0.09, rust)
    }
    for (const r of [2.1, 4.21])
      beam(rotor, spoke(a, r, -0.11), spoke(a + step, r, -0.11), 0.087, 0.095, steel)
    let last
    for (const [distance, extent, sweep, tip] of [
      [1.86, 0.033, 0, 0.06],
      [3.7, 0.11, -0.039, 0.27],
      [4.61, 0.121, -0.071, 0.39],
      [5.02, 0.121, -0.08, 0.42]
    ]) {
      const line = [
        spoke(a + sweep - extent, distance, tip),
        spoke(a + sweep, distance, 0.05),
        spoke(a + sweep + extent, distance, -tip * 0.61)
      ]
      if (last)
        for (let i = 0; i < 2; i++)
          rotor.face(
            [last[i], last[i + 1], line[i + 1], line[i]],
            distance > 4.9 ? rust : cream,
            i ? [0.66, 0.54, 0.72, 0.94] : [0.83, 0.72, 1.14, 1.28]
          )
      last = line
    }
    rotor.face([spoke(a, 0.63, 0.43), spoke(a + step, 0.63, 0.43), [0, 0, 0.71]], rust)
  }
}

// Pressed side panels turn in to the discharge chutes below. The loads
// vary by car, with hard sun on the ore and a dark band below the rim.
export function hopperTrain({ cars }, here, deck, spacing, beam, plate) {
  const chassis = cars('hardware'),
    letters = cars('print'),
    ore = cars('talus')
  const rand = randomSource(19358)
  for (let k = -6; k <= 6; k++) {
    const x = k * spacing,
      y = deck + 1.13
    const tone = k % 2 === 0 ? 0x98321b : 0xdb852a
    const bar = (a, b, w, h, c) => beam(chassis, here(...a), here(...b), w, h, c)
    bar([x - 5.1, y, 0], [x + 5.1, y, 0], 1.88, 0.29, ash)
    bar([x - 4.74, y + 0.14, 0], [x + 4.74, y + 0.14, 0], 3.23, 0.26, iron)
    bar([x - 4.77, y + 2.04, 0], [x + 4.77, y + 2.04, 0], 3.23, 1.93, tone)
    bar([x - 4.83, y + 3.1, 0], [x + 4.83, y + 3.1, 0], 3.42, 0.19, iron)
    for (const side of [-1, 1]) {
      const z = side * 1.67
      bar([x - 4.66, y + 1.1, z], [x + 4.66, y + 1.1, z], 0.087, 0.14, iron)
      for (const j of [-4.41, -3.12, 3.12, 4.41]) {
        bar([x + j, y + 0.52, z], [x + j, y + 3.11, z], 0.15, 0.14, iron)
      }
      for (const u of [-3.03, 0, 3.03]) {
        chassis.face(
          [
            here(x + u - 1.08, y + 0.24, z * 0.57),
            here(x + u + 1.08, y + 0.24, z * 0.57),
            here(x + u + 1.58, y + 1.13, z * 0.96),
            here(x + u - 1.58, y + 1.13, z * 0.96)
          ],
          tone,
          [0.29, 0.31, 0.93, 0.85]
        )
      }
      for (const j of [-3.19, 3.19]) {
        bar([x + j - 1.02, y - 0.33, z * 0.65], [x + j + 1.02, y - 0.33, z * 0.65], 0.44, 0.44, ash)
        for (const u of [-0.73, 0.73]) {
          const cx = x + j + u
          const wheel = []
          for (let n = 0; n < 10; n++) {
            const a = PI * n * 0.2
            wheel.push(here(cx + 0.46 * cos(a), deck + 0.82 + 0.46 * sin(a), z * 0.82))
          }
          chassis.face(wheel, steel, 0.56)
        }
      }
    }
    for (let h = 0; h < 7; h++)
      bar([x - 4.32, y + 0.61 + h * 0.34, -1.76], [x - 3.2, y + 0.61 + h * 0.34, -1.76], 0.074, 0.076, steel)
    if (k % 2 === 0) plate(letters, here, 1, x, y + 2.07, -1.67, 5.84, 1.52)
    else {
      plate(letters, here, 3, x - 1.63, y + 1.93, -1.67, 2.26, 0.68)
      bar([x + 0.12, y + 2.27, -1.66], [x + 2.64, y + 2.27, -1.66], 0.05, 0.18, cream)
      bar([x + 0.12, y + 1.88, -1.66], [x + 1.35, y + 1.88, -1.66], 0.05, 0.13, cream)
    }
    let last
    for (let j = 0; j <= 10; j++) {
      const row = []
      const u = (j - 5) * 0.9
      for (let i = 0; i <= 4; i++) {
        const v = (i - 2) * 0.74
        const crest = sin((PI * i) / 4) * sin((PI * j) / 10)
        const level = y + 3.075 + crest * (0.49 + rand() * 0.95)
        row.push(
          ore.vertex(here(x + u, level, v), 0x584239, 0.51 + 0.21 * rand() + 0.46 * crest, u / 4, v / 3)
        )
      }
      if (last) ore.join(last, row)
      last = row
    }
  }
}
