// The card is under 200px wide. Reduce its paths in track coordinates,
// keeping corners and split lanes within a metre of their sampled line.
function path(points) {
  const position = p => Math.round(p.x) + ' ' + Math.round(p.z)
  let d = 'M' + position(points[0])
  function line(start, end) {
    const a = points[start],
      b = points[end]
    const x = b.x - a.x,
      z = b.z - a.z
    const length2 = x * x + z * z
    let limit = 1,
      farthest
    for (let i = start + 1; i < end; i++) {
      const dx = points[i].x - a.x,
        dz = points[i].z - a.z
      const t = length2 && Math.max(0, Math.min(1, (dx * x + dz * z) / length2))
      const distance2 = (dx - x * t) ** 2 + (dz - z * t) ** 2
      if (distance2 > limit) {
        limit = distance2
        farthest = i
      }
    }
    if (farthest === undefined) d += 'L' + position(b)
    else {
      line(start, farthest)
      line(farthest, end)
    }
  }
  line(0, points.length - 1)
  return d
}

export function circuitSketch({ box, sample, length, cuts }) {
  const [x, y, right, bottom] = box
  const loop = []
  for (let s = 0; s < length; s += 5) loop.push(sample(s))
  const branches = cuts.map(cut => {
    const points = []
    for (let s = cut.start; s < cut.end; s += 4) points.push(sample(s, 0, cut.route))
    points.push(sample(cut.end, 0, cut.route))
    return path(points)
  })
  return {
    view: [x - 32, y - 32, right - x + 64, bottom - y + 64].map(Math.round).join(' '),
    route: path(loop) + 'Z',
    branches: branches.join(''),
    start: [loop[0].x, loop[0].z]
  }
}
