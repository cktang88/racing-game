import { black, silver, range, mix, section, doorPoint, deckRail } from './car-curves.js'

const { abs, max, min } = Math
export const pinch = (u, a, b) => max(0, min(1, (u - a) / (b - a)))
export const edge = (a, b, t) => a.map((v, i) => mix(v, b[i], t))

// Close the two folded bumper returns to the exact sill and shoulder
// rails used by the common shell. Keep the cap behind the light units.
export function closeEnds(m, row, fine, sections, lip) {
  const { lofts } = m.batches.get('paint')
  const deck = deckRail(row, fine)
  const count = fine ? 7 : 4
  const shell = range(count).map(t => doorPoint(row, t))
  const end = sections.at(-1)
  const tip = m.bridge(deck, sections.map(r => r[0]))
  // Both sides use the actual edge vertices in height order. Sampling
  // the analytic profile instead leaves slivers when the ends turn in.
  const flank = m.bridge(end.slice(0, lip + 1), shell, p => -p[1])
  const endRow = l => l.offset + (row.z > 0 ? l.height - 1 : 0) * l.width
  const hull = endRow(lofts.find(l => l.deck === row.s))
  const door = endRow(lofts.find(l => l.door === row.s))
  for (let k = 0; k < deck.length; k++) {
    if (abs(deck[k][0]) > 0.307) m.stitch(hull + k, tip + k)
  }
  for (let k = 0; k < shell.length; k++) m.stitch(door + k, flank + lip + 1 + k)
  const toe = shell.at(-1)
  m.patch('weave', [end.slice(lip), end.slice(lip).map(() => toe)])

  // Follow the painted strips all the way around the pressed corners.
  // The individual light wells need a sharp boundary at the glass.
  return (mat, first, last, color, strip = sections) => {
    m.patch(mat, strip.map(r => r.slice(first, last + 1)), color, true)
    if (mat !== 'paint') return
    const { offset, width } = lofts.at(-1)
    if (first === 0) {
      for (let i = 0; i < strip.length; i++) m.stitch(tip + deck.length + i, offset + i * width)
    }
    if (strip.at(-1) === end) {
      const base = offset + (strip.length - 1) * width
      for (let j = 0; j < width; j++) m.stitch(flank + first + j, base + j)
    }
  }
}

// Cast double-chevron crest. Opposing bevels catch two distinct bands
// of the environment even under very dark or very bright paint.
export function crest(m, s, y, base, face) {
  for (const h of [y, y + 0.024]) {
    const plate = range(6, 0, 0.053).map(x => {
      const z = base(x)
      const p = (v, w) => [s * x, h + v + 0.39 * x, z + face * w]
      return [p(-0.004, -0.013), p(-0.001, 0.002), p(0.008, 0.006), p(0.015, 0.002), p(0.016, -0.013)]
    })
    m.patch('trim', plate, black)
    for (const [j, c] of [
      [1, silver],
      [2, 0xaab6bf]
    ]) {
      m.patch(
        'trim',
        plate.map(r => r.slice(j, j + 2).map(([x, y, z]) => [x, y, z + 0.001 * face])),
        c
      )
    }
  }
}

export function hoodPoint(m, s, x, z, fine) {
  const deck = deckRail(section(max(-2.315, z), s, m.body), fine)
  let j = 1
  while (j < deck.length - 1 && abs(deck[j][0]) < x) j++
  const a = deck[j - 1],
    b = deck[j],
    f = pinch(x, abs(a[0]), abs(b[0]))
  const y = mix(a[1], b[1], f) + 0.56 * min(0, z + 2.315)
  return [s * x, y, z]
}
