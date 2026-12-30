// Coordinates in metres. The spline is resampled by distance once, so that
// simulation, minimap and road meshes share a constant-speed centre line.
export const HALF_WIDTH = 9
import { circuits } from './circuits.js'
function coordinate(a, b, c, d, t) {
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
}

function spline(knots, u, out) {
  const i = Math.floor(u),
    t = u - i,
    n = knots.length
  const a = knots[(i - 1 + n) % n],
    b = knots[i % n],
    c = knots[(i + 1) % n],
    d = knots[(i + 2) % n]
  for (let k = 0; k < 3; k++) out[k] = coordinate(a[k], b[k], c[k], d[k], t)
}

// The six circuits share a 73-tap Gaussian at half-metre spacing.
const radius = 36
const weights = Float64Array.from({ length: radius * 2 + 1 }, (_, i) =>
  Math.exp(-0.5 * ((i - radius) / 14) ** 2)
)
const weightSum = weights.reduce((a, b) => a + b)

function smoothPoint(wrapped, line, i) {
  let x = 0,
    y = 0,
    z = 0
  for (let j = 0, k = i; j < weights.length; j++, k += 3) {
    const w = weights[j]
    x += wrapped[k] * w
    y += wrapped[k + 1] * w
    z += wrapped[k + 2] * w
  }
  line[i] = x / weightSum
  line[i + 1] = y / weightSum
  line[i + 2] = z / weightSum
}

function* bake(knots) {
  // Only the final road samples escape the bake. Pack the two temporary
  // lines as XYZ triples to avoid allocating objects for every half metre.
  const raw = []
  let length = 0,
    station = 0,
    prev = new Float64Array(3),
    p = new Float64Array(3)
  spline(knots, 0, prev)
  for (let k = 1; k <= knots.length * 240; k++) {
    if (k % 512 === 0) yield
    spline(knots, k / 240, p)
    const segment = Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2])
    while (station < length + segment) {
      const t = (station - length) / segment
      raw.push(
        prev[0] + t * (p[0] - prev[0]),
        prev[1] + t * (p[1] - prev[1]),
        prev[2] + t * (p[2] - prev[2])
      )
      station += 0.5
    }
    length += segment
    const last = prev
    prev = p
    p = last
  }
  if ((length * 2) % 1 < 0.5) raw.length -= 3
  // Relax the Catmull–Rom curvature spikes over about half a second of
  // driving. Resample the smoothed path so motion remains in metres/second.
  // Keep the wrapped ends contiguous for the filter. Maintaining
  // accumulation order keeps bends and replay positions bit-for-bit equal.
  const wrapped = raw.slice(-3 * radius).concat(raw, raw.slice(0, 3 * radius))
  const line = new Float64Array(raw.length)
  for (let i = 0; i < line.length; i += 3) {
    if (i % 384 === 0) yield
    smoothPoint(wrapped, line, i)
  }
  length = 0
  const samples = []
  for (let i = 0; i < line.length; i += 3) {
    if (i % 1536 === 0) yield
    const j = i + 3 === line.length ? 0 : i + 3
    const dx = line[j] - line[i],
      dy = line[j + 1] - line[i + 1],
      dz = line[j + 2] - line[i + 2]
    const distance = Math.hypot(dx, dy, dz)
    while (samples.length / 2 < length + distance) {
      const t = (samples.length / 2 - length) / distance
      samples.push({
        x: line[i] + dx * t,
        y: line[i + 1] + dy * t,
        z: line[i + 2] + dz * t,
        heading: 0,
        pitch: 0,
        curvature: 0
      })
    }
    length += distance
  }
  if ((length * 2) % 1 < 0.5) samples.pop()
  const get = i => samples[(i + samples.length) % samples.length]
  for (let i = 0; i < samples.length; i++) {
    if (i % 512 === 0) yield
    const p = samples[i]
    const a = get(i - 2),
      b = get(i + 2)
    p.heading = Math.atan2(b.x - a.x, a.z - b.z)
    p.pitch = Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z))
  }
  for (let i = 0; i < samples.length; i++) {
    if (i % 512 === 0) yield
    const p = samples[i]
    p.curvature = angleDelta(get(i - 6).heading, get(i + 6).heading) / 6
  }
  return samples
}

export function angleDelta(a, b) {
  const d = b - a
  return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d
}

function roadPoint(points, s, lateral = 0) {
  const u = (((s * 2) % points.length) + points.length) % points.length
  const i = Math.floor(u),
    a = points[i],
    b = points[(i + 1) % points.length]
  const f = u - i
  const heading = a.heading + f * angleDelta(a.heading, b.heading)
  return {
    x: a.x + (b.x - a.x) * f + (lateral ? lateral * Math.cos(heading) : 0),
    y: a.y + (b.y - a.y) * f,
    z: a.z + (b.z - a.z) * f + (lateral ? lateral * Math.sin(heading) : 0),
    heading,
    pitch: a.pitch + (b.pitch - a.pitch) * f,
    curvature: a.curvature + (b.curvature - a.curvature) * f
  }
}
// Split lanes start and end in the outside third of the main carriageway.
// Their longitudinal coordinates still represent race progress, so a driver
// in a cut never jumps ahead on the standings when the roads meet again.
export const CUT_WIDTH = 3.25
export const CUT_CENTER = HALF_WIDTH - CUT_WIDTH
export const FORK_X = CUT_CENTER - CUT_WIDTH
export const signedDistance = (d, length) => d - length * Math.round(d / length)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const mod = (x, n) => ((x % n) + n) % n
function separation(cut, s) {
  const t = clamp((s - cut.start) / (cut.end - cut.start), 0, 1)
  return Math.sin(t * Math.PI) ** 2
}
function* makeCut(data, route, points) {
  const cut = { ...data, route }
  const span = cut.end - cut.start
  function center(s) {
    const bulge = separation(cut, s)
    const p = roadPoint(points, s, cut.side * (CUT_CENTER + cut.offset * bulge))
    p.y += cut.rise * bulge
    return p
  }
  const n = span * 2,
    line = []
  for (let i = 0; i <= n; i++) {
    if (i % 256 === 0) yield
    line.push(center(cut.start + i / 2))
  }
  const along = i => line[i] ?? center(cut.start + i / 2)
  let length = 0
  for (let i = 0; i <= n; i++) {
    if (i % 256 === 0) yield
    const a = along(i - 1),
      p = line[i],
      b = along(i + 1)
    // Curb tips share an exact transverse line with the main road. A
    // centred difference at either endpoint includes half a sample of bend.
    if (i > 0 && i < n) p.heading = Math.atan2(b.x - a.x, a.z - b.z)
    p.pitch = Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z))
    if (i) length += Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z)
    p.rate = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)
  }
  for (let i = 0; i <= n; i++) {
    if (i % 256 === 0) yield
    const a = along(i - 5),
      b = along(i + 5)
    line[i].curvature = angleDelta(a.heading, b.heading) / Math.max(1, Math.hypot(b.x - a.x, b.z - a.z))
  }
  function point(s, x) {
    if (s < cut.start || s > cut.end) return roadPoint(points, s, cut.side * CUT_CENTER + x)
    const u = (s - cut.start) * 2,
      i = Math.min(n - 1, Math.floor(u)),
      f = u - i
    const a = line[i],
      b = line[i + 1]
    const heading = a.heading + angleDelta(a.heading, b.heading) * f
    return {
      x: a.x + (b.x - a.x) * f + (x ? x * Math.cos(heading) : 0),
      y: a.y + (b.y - a.y) * f,
      z: a.z + (b.z - a.z) * f + (x ? x * Math.sin(heading) : 0),
      heading,
      pitch: a.pitch + (b.pitch - a.pitch) * f,
      curvature: a.curvature + (b.curvature - a.curvature) * f,
      rate: a.rate + (b.rate - a.rate) * f
    }
  }
  return { ...cut, length, point }
}
function* makeTrack(config) {
  const points = yield* bake(config.knots)
  const length = points.length / 2
  const cuts = []
  for (const [i, cut] of config.cuts.entries()) cuts.push(yield* makeCut(cut, i + 1, points))
  const local = s => mod(s, length)
  const gap = d => signedDistance(d, length)
  // A car needs just the curvature before it moves. Mirror the exact
  // half-metre interpolation in roadPoint, including wraparound rounding.
  const curvature = new Float64Array(points.length + 1)
  for (let i = 0; i <= points.length; i++) curvature[i] = points[i % points.length].curvature
  function bend(s) {
    const u = local(s) * 2
    const i = Math.floor(u)
    return curvature[i] + (curvature[i + 1] - curvature[i]) * (u - i)
  }
  const sample = (s, x = 0, route = 0) =>
    route && cuts[route - 1] ? cuts[route - 1].point(local(s), x) : roadPoint(points, s, x)
  function branch(s) {
    const at = local(s)
    for (const cut of cuts) if (at >= cut.start && at < cut.end) return cut
  }
  function edge(s, side, cut = branch(s)) {
    if (!cut || cut.side !== side) return HALF_WIDTH
    return FORK_X + (HALF_WIDTH - FORK_X) * separation(cut, local(s))
  }
  const box = [Infinity, Infinity, -Infinity, -Infinity]
  for (let i = 0; i < points.length; i++) {
    if (i % 1024 === 0) yield
    const p = points[i]
    box[0] = Math.min(box[0], p.x)
    box[1] = Math.min(box[1], p.z)
    box[2] = Math.max(box[2], p.x)
    box[3] = Math.max(box[3], p.z)
  }
  return { ...config, cuts, length, sample, bend, local, gap, branch, edge, box }
}
// A built client has exact lap lengths for its menus, record keys and
// loading screens. Prepare only the route actually requested by a driver.
// Replace the getters together so there is no lookup cost on later frames.
const lengths = typeof __CIRCUIT_LENGTHS__ === 'undefined' ? null : __CIRCUIT_LENGTHS__
const pending = new WeakMap()
export function trackSteps(track) {
  return pending.get(track)
}
function finish(steps) {
  let step
  do step = steps.next()
  while (!step.done)
  return step.value
}
function trackEntry(config) {
  if (!lengths) return finish(makeTrack(config))
  const track = { ...config, length: lengths[config.id] }
  // Menus can yield to a tap between chunks. A reconnect or seek that
  // needs the road synchronously resumes the same partially finished job.
  function* build() {
    const full = yield* makeTrack(config)
    Object.defineProperties(track, Object.getOwnPropertyDescriptors(full))
    pending.delete(track)
  }
  const steps = build()
  pending.set(track, steps)
  for (const field of ['cuts', 'sample', 'bend', 'local', 'gap', 'branch', 'edge', 'box']) {
    Object.defineProperty(track, field, {
      configurable: true,
      enumerable: true,
      get() {
        finish(steps)
        return track[field]
      }
    })
  }
  return track
}
export const TRACKS = Object.fromEntries(
  Object.entries(circuits).map(([id, config]) => [id, trackEntry(config)])
)
export function trackFor(id) {
  return typeof id === 'string' && Object.hasOwn(TRACKS, id) ? TRACKS[id] : TRACKS.lido
}
export const LENGTH = TRACKS.lido.length
export const sample = (s, x, route) => TRACKS.lido.sample(s, x, route)
