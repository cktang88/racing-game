import { LIDO_SUN } from './daylight.js'
import { CUT_WIDTH } from '../shared/track.js'

const { min, max, floor, ceil, hypot } = Math
const width = 1536,
  height = 640
// Coarse orthographic depth bake. The sun and scenery are fixed so the
// field is needed only while building vertex colours. Coordinates are
// measured from the saddle between both headlands, in metres except U and V.
export function sunlight([sx, sy, sz] = LIDO_SUN, track) {
  // The two inland circuits extend past the original headlands. Fit their
  // projected cross-sun extents in this same scratch buffer, keeping the
  // finer vertical sampling for window reveals and road contact.
  const horizontalScale = track === 'vale' || track === 'delta' ? 1 : 1.25
  const centre = track === 'vale' ? 158 : track === 'delta' ? 32 : 0
  const horizontal = hypot(sx, sz)
  const x = sx / horizontal,
    z = sz / horizontal,
    slope = sy / horizontal
  const depth = new Float32Array(width * height).fill(-Infinity)
  const U = (px, pz) => width * 0.5 + ((pz - 41) * x - px * z - centre) * horizontalScale
  const D = (px, pz) => px * x + (pz - 41) * z
  const V = (py, d) => height * 0.5 + (py - 41 - d * slope) * 1.25
  function triangle(ax, ay, az, bx, by, bz, cx, cy, cz) {
    const ad = D(ax, az),
      bd = D(bx, bz),
      cd = D(cx, cz)
    const au = U(ax, az),
      bu = U(bx, bz),
      cu = U(cx, cz)
    const av = V(ay, ad),
      bv = V(by, bd),
      cv = V(cy, cd)
    const left = max(0, ceil(min(au, bu, cu))),
      right = min(width - 1, floor(max(au, bu, cu)))
    if (left > right) return
    const top = max(0, ceil(min(av, bv, cv))),
      bottom = min(height - 1, floor(max(av, bv, cv)))
    if (top > bottom) return
    const det = (bu - au) * (cv - av) - (cu - au) * (bv - av)
    if (det > -0.06 && det < 0.06) return
    const ia = (cv - av) / det,
      ib = (au - cu) / det,
      ic = (av - bv) / det,
      id = (bu - au) / det
    for (let v = top; v <= bottom; v++) {
      let p = (left - au) * ia + (v - av) * ib,
        q = (left - au) * ic + (v - av) * id
      for (let u = left; u <= right; u++, p += ia, q += ic) {
        if (p < 0 || q < 0 || p + q > 1) continue
        const k = v * width + u
        depth[k] = max(depth[k], ad + (bd - ad) * p + (cd - ad) * q)
      }
    }
  }
  function draw(vertices, index, count) {
    for (let i = 0; i < count; i += 3) {
      const a = 3 * index[i],
        b = 3 * index[i + 1],
        c = 3 * index[i + 2]
      triangle(
        vertices[a],
        vertices[a + 1],
        vertices[a + 2],
        vertices[b],
        vertices[b + 1],
        vertices[b + 2],
        vertices[c],
        vertices[c + 1],
        vertices[c + 2]
      )
    }
  }
  // Ignore shallow depth differences to avoid shadowing the collecting
  // face itself. A cross filter covers about two metres of elevation.
  function cover(px, py, pz) {
    const d = D(px, pz),
      u = floor(U(px, pz) + 0.5),
      v = floor(V(py, d) + 0.5)
    if (u < 1 || u >= width - 1 || v < 1 || v >= height - 1) return 0
    const k = v * width + u,
      bias = d + 3.6
    return (
      ((depth[k] > bias) * 2 +
        (depth[k - 1] > bias) +
        (depth[k + 1] > bias) +
        (depth[k - width] > bias) +
        (depth[k + width] > bias)) /
      6
    )
  }
  function tint(vertices, colors, count, weight) {
    for (let j = 0; j < count * 3; j += 3) {
      const shade = weight * cover(vertices[j], vertices[j + 1], vertices[j + 2])
      if (!shade) continue
      colors[j] *= 1 - shade
      colors[j + 1] *= 1 - shade * 0.93
      colors[j + 2] *= 1 - shade * 0.65
    }
  }
  return { draw, tint, cover }
}

// Reuse the soft occlusion falloff in the lower right of the canopy
// atlas for a continuous penumbra across the road and its shortcuts.
export function* shadeDeckSteps(sheet, track, cover) {
  function* section(start, end, route) {
    const count = ceil((end - start) / 1.8),
      columns = route ? 4 : 9
    let prev,
      dark = false,
      patch = []
    for (let i = 0; i <= count; i++) {
      if (i && i % 128 === 0) yield
      const s = start + ((end - start) * i) / count
      const left = route ? -CUT_WIDTH : -track.edge(s, -1),
        right = route ? CUT_WIDTH : track.edge(s, 1)
      const q = track.sample(s, 0, route),
        u = Math.cos(q.heading),
        v = Math.sin(q.heading)
      let covered = false
      const row = []
      for (let j = 0; j <= columns; j++) {
        const x = left + ((right - left) * j) / columns
        const p = [q.x + u * x, q.y + 0.011, q.z + v * x]
        const amount = cover(p[0], p[1], p[2])
        if (amount) covered = true
        row.push([...p, 0.994 - 0.143 * amount, 0.25])
      }
      if (i && (dark || covered)) {
        if (!patch.length) patch.push(prev)
        patch.push(row)
      }
      if (patch.length && (!covered || i === count || patch.length === 22)) {
        sheet(patch, 0xffffff, 'shade')
        patch = []
      }
      prev = row
      dark = covered
    }
  }
  yield* section(0, track.length, 0)
  for (const cut of track.cuts) yield* section(cut.start, cut.end, cut.route)
}
