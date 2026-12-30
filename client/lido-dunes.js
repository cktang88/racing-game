import { NEAR, randomSource, tau } from './lido-batch.js'
import { sandProfile } from './lido-cove.js'

const { sin, cos } = Math

// Half-bury the straw's cut edge along the slope. The roots share an
// anchor while each spray fans out in a different plane.
function marram(b, t, d, size, tile, light, track, random, compact) {
  const texU = (tile % 4) * 0.25
  const texV = (3 - Math.floor(tile / 4)) * 0.25
  const strands = compact ? 2 : 3
  const phase = random() * tau
  for (let j = 0; j < strands; j++) {
    const angle = phase + (Math.PI * j) / strands
    const spread = size * (0.56 + random() * 0.19)
    const along = spread * cos(angle)
    const across = spread * sin(angle)
    const lean = size * (0.03 + random() * 0.22)
    const h = size * (0.68 + random() * 0.41)
    function tip(side, top) {
      const reach = top ? 1.19 : 0.75
      const row = sandProfile(track, t + side * along * reach)
      const base = row.point(d + side * across * reach, top ? h : -0.13)
      if (top) {
        base[0] -= lean
        base[2] += lean * 0.37
      }
      return base
    }
    b.face(
      [tip(-1, false), tip(1, false), tip(1, true), tip(-1, true)],
      tile === 6 ? 0xfff6de : 0xf1daa1,
      'leaf',
      [texU + 0.006, texV + 0.006, texU + 0.244, texV + 0.245],
      light * 0.32,
      light,
      NEAR
    )
  }
}

// Low limestone arms frame the cove. Their bases overlap the ends of
// the sand profile and the outer shelves trail off into the sea.
export function* duneSteps(b, track, stone, plants, compact) {
  for (const [s, d, rx, rz, h] of [
    [720, 19.7, 3.1, 3.8, 8.87],
    [721, 25.4, 5.24, 4.7, 8.21],
    [722, 33.6, 5.73, 5.56, 5.13],
    [726, 38.9, 3.8, 3.48, 3.4],
    [715, 42.1, 4.6, 6.1, 5.46],
    [861, 17.25, 3.41, 4.7, 10.61],
    [860, 22.1, 5.34, 5.84, 9.4],
    [857, 29.1, 5.28, 5.4, 7.8],
    [858, 37.1, 6.91, 4.24, 6.06],
    [861, 46.1, 5.7, 7.7, 4.36],
    [855, 44.8, 3.7, 4.87, 3.38],
    [864, 51.1, 3.9, 6.42, 3.12]
  ]) {
    const p = track.sample(s, -d)
    stone.stack([p.x, -1.22, p.z], -p.heading, rx, rz, h, 'fault', true)
    yield
  }
  const random = randomSource(24937)
  // Tufts spread from the same buried rhizome. Uneven height, species
  // and density leave openings for the sea between patches of grass.
  for (let s = 725; s < 855; s += 1.35 + random() ** 1.46 * 9.2) {
    const width = 0.84 + random() * 1.48
    const centre = 10.83 + random() ** 2 * 6.4
    const scrub = random() < 0.47
    yield
    const count = compact ? 7 : 12
    for (let i = 0; i < count; i++) {
      const a = tau * random(),
        r = 0.18 + random() ** 1.3
      const t = s + cos(a) * r * width
      const { point } = sandProfile(track, t)
      const d = centre + sin(a) * r * width * 0.42
      const radius = (0.39 + random() * 0.39) * (1.23 - 0.49 * r)
      const tile = i === 0 && scrub ? 2 : random() < 0.61 ? 6 : random() < 0.8 ? 11 : 13
      const size = radius * (tile === 2 ? 1.64 : 1)
      const light = 0.73 + random() * 0.19
      if (tile === 2) plants.foliage(point(d, -0.12), size, size * 0.91, 2, 3, light, NEAR)
      else marram(b, t, d, size, tile, light, track, random, compact)
      // Project a contact oval along the same slope as the stem.
      const footprint = [-0.69, 0.69].map(delta => {
        const q = sandProfile(track, t + delta * size)
        return [-0.78, 0.78].map(offset => [
          ...q.point(d + offset * size, 0.052),
          offset < 0 ? 0.51 : 0.99,
          delta < 0 ? 0.01 : 0.49,
          0.75
        ])
      })
      b.sheet(footprint, 0xffffff, 'ground', NEAR)
    }
  }
}
