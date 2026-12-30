import { MID } from './lido-batch.js'

// Stone, clay coping and iron at the Scalinata Giulio Pezzali in Manarola.
// https://commons.wikimedia.org/wiki/File:Scalinata_Guilio_Pezzali_Manarola_-_Riomaggiore_(IT42)_-_2022-08-29_-_2.jpg
// Vary the flights by plot without drawing from the town or orchard seed.
const finishes = [
  // riser, tread, cheek, coping
  [0x8d847a, 0xbab7ac, 0xe2c3a1, 0xab6444],
  [0xb89571, 0xdac09e, 0xcf8e70, 0x924732],
  [0x847974, 0xaca29b, 0xf0d7ae, 0xcaac80],
  [0xa58871, 0xc9ac91, 0xe9d3b3, 0x906147]
]
const iron = 0x334039

export function shoreSteps(b, land, f, yaw, w, shop, index) {
  const p = f(0, 0, 0)
  const front = (x, z) => {
    const [u, , v] = f(x, 0, z)
    return land.ground(u, v)
  }
  const verge = Math.min(front(-w, 3.82).d, front(w, 3.82).d)
  const end = 3.82 + Math.min(1.03, Math.max(0, verge - 13.1))
  const style = index % finishes.length
  const [riser, tread, stucco, coping] = finishes[style]
  const porch = shop ? 1.48 : [1.32, 0.93, 1.17, 1.06][style]
  // A shop uses part of its broad landing for flower boxes. Keep the
  // original footprint reserved on both sides for the approach and trees.
  const left = -w + (shop && style !== 0 ? 1.2 : 0)
  const right = w - (shop && style !== 3 ? 1.41 : 0)
  const drop = Math.max(1.45, p[1] - front((left + right) * 0.5, end).y - 0.11)
  const count = Math.max(7, Math.round(drop / 0.21))
  const run = (end - porch) / count
  const rise = (drop - 0.04) / count
  const base = -drop - 0.9
  const box = (x, y, z, width, height, depth, colour, mat = 'trim') =>
    b.box(f(x, y, z), width, height, depth, colour, yaw, mat, MID)
  const face = (pts, colour, low = 0.63, high = 1, mat = 'trim', uv = null) =>
    b.face(pts, colour, mat, uv, low, high, MID)
  // The podium closes the space below the door. Sink the last riser
  // through the grade so both corners meet even a cross-sloping path.
  box(0, (base - 0.04) / 2, (porch - 0.02) / 2, w * 2 + 0.32, -base - 0.04, porch + 0.02, stucco, 'masonry')
  const step = (v, y, z, top, colour) =>
    face([f(left, y, v), f(right, y, v), f(right, top, z), f(left, top, z)], colour)
  for (let i = 0; i < count; i++) {
    const v = porch + i * run
    const y = -0.04 - (i + 1) * rise
    // The podium face is also the first riser.
    if (i) step(v, y, v, y + rise, riser)
    step(v, y, v + run, y, i % 3 ? tread : riser)
  }
  step(end, base, end, -drop, riser)

  for (const sign of [-1, 1]) {
    const x = sign === 1 ? right : left
    const display = w - sign * x
    if (display > 0) {
      const centre = x + sign * (0.08 + display * 0.5)
      const width = display - 0.21
      const ring = (y, scale) =>
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1]
        ].map(([u, v]) => f(centre + u * width * scale * 0.5, y, porch - 0.36 + v * scale * 0.28))
      const rim = ring(0.59, 1),
        foot = ring(-0.04, 0.84)
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4
        face([foot[i], foot[j], rim[j], rim[i]], 0xb6623b)
      }
      face(rim, 0x553324)
      // Crossed oleander boughs use the same two cells as the balconies.
      const u = style % 2 ? 0.25 : 0.75
      const leaf = [u + 0.003, 0.503, u + 0.247, 0.747]
      for (const turn of [-0.32, 0.32]) {
        const sprig = (side, y) => f(centre + side * width * 0.56, y, porch - 0.36 + side * turn)
        face(
          [sprig(-1, 0.48), sprig(1, 0.48), sprig(1, 1.53), sprig(-1, 1.53)],
          0xfff8e5,
          0.51,
          1,
          'leaf',
          leaf
        )
      }
    }
    const open = style === 0 || (style === 2 && sign === 1)
    const height = open ? 0.12 : 0.62
    const edge = (u, y, z) => f(x + sign * u, y, z)
    box(x + sign * 0.08, height / 2 - 0.04, porch / 2, 0.16, height, porch, stucco)
    // Alternate a continuous slope, a stepped parapet and an iron grille.
    // Only the outside needs the stone chart. The coping returns down
    // the front of each lift, including the final face at the garden.
    const tier = style === 1 || (style === 3 && sign === 1)
    for (let i = 0; i < count; ) {
      const j = tier ? Math.min(i + 3, count) : count
      const z = porch + i * run,
        v = porch + j * run
      const a = height - 0.04 - i * rise
      const next = height - 0.04 - j * rise
      const d = tier ? a : next
      for (const side of [0, 0.16])
        face(
          [edge(side, base, z), edge(side, base, v), edge(side, d, v), edge(side, a, z)],
          stucco,
          0.39,
          0.87,
          side ? 'masonry' : 'trim'
        )
      face([edge(0, a, z), edge(0.16, a, z), edge(0.16, d, v), edge(0, d, v)], coping)
      const foot = j === count ? base : next
      face([edge(0, foot, v), edge(0.16, foot, v), edge(0.16, d, v), edge(0, d, v)], stucco)
      i = j
    }
    if (open) {
      const rail = (y, z) => edge(0.08, y, z)
      const start = rail(0.82, porch),
        bottom = rail(0.86 - drop, end)
      for (let k = 1; k < 7; k++) {
        const z = porch + (k * (end - porch)) / 7
        const y = ((0.04 - drop) * k) / 7
        const post = (offset, h) => rail(y + h, z + offset)
        face([post(-0.022, 0.06), post(0.022, 0.06), post(0.022, 0.82), post(-0.022, 0.82)], iron)
      }
      b.beam(start, bottom, 0.044, 0.044, iron, 4, 'trim', MID)
      b.beam(rail(0.82, 0), start, 0.044, 0.044, iron, 4, 'trim', MID)
      b.beam(rail(0.04, porch), start, 0.047, 0.047, iron, 4, 'trim', MID)
      b.beam(rail(0.08 - drop, end), bottom, 0.047, 0.047, iron, 4, 'trim', MID)
    }
  }
  return { p, w, end, c: Math.cos(yaw), s: Math.sin(yaw) }
}
