import { MathUtils } from 'three'

const { floor, min, max, abs, hypot } = Math
const { smoothstep } = MathUtils

// Transient construction grid over the roadside triangles. Pick the
// highest surface, including the coarser landscape beneath each bank,
// so plants and their contact shadows follow the actual rendered slope.
export function* soilLookup(pos, indices, ground, colors) {
  const grid = new Map()
  const cell = x => floor(x / 10)
  for (let i = 0; i < indices.length; i += 3) {
    if (i % 18000 === 0) yield
    const a = indices[i] * 3,
      b = indices[i + 1] * 3,
      c = indices[i + 2] * 3
    const x0 = cell(min(pos[a], pos[b], pos[c])),
      x1 = cell(max(pos[a], pos[b], pos[c]))
    const z0 = cell(min(pos[a + 2], pos[b + 2], pos[c + 2])),
      z1 = cell(max(pos[a + 2], pos[b + 2], pos[c + 2]))
    for (let x = x0; x <= x1; x++)
      for (let z = z0; z <= z1; z++) {
        const key = x + 256 * z
        if (!grid.has(key)) grid.set(key, [])
        grid.get(key).push(i)
      }
  }
  const at = (x, z) => {
    let h = ground(x, z)
    const patch = grid.get(cell(x) + 256 * cell(z))
    if (!patch) return h
    for (const i of patch) {
      const a = indices[i] * 3,
        b = indices[i + 1] * 3,
        c = indices[i + 2] * 3
      const u = pos[b] - pos[a],
        v = pos[b + 2] - pos[a + 2]
      const m = pos[c] - pos[a],
        n = pos[c + 2] - pos[a + 2]
      const det = u * n - v * m
      if (abs(det) < 1e-7) continue
      const dx = x - pos[a],
        dz = z - pos[a + 2]
      const f = (dx * n - dz * m) / det,
        g = (dz * u - dx * v) / det
      if (min(f, g, 1 - f - g) < -1e-6) continue
      h = max(h, pos[a + 1] * (1 - f - g) + pos[b + 1] * f + pos[c + 1] * g)
    }
    return h
  }
  // Shade each vertex at most once per footprint, even where it
  // belongs to several triangles or falls in several adjacent cells.
  const stamped = new Uint32Array(pos.length / 3)
  let stamp = 0
  at.shade = (x, z, radius, opacity) => {
    stamp++
    for (let u = cell(x - radius); u <= cell(x + radius); u++)
      for (let v = cell(z - radius); v <= cell(z + radius); v++) {
        const patch = grid.get(u + 256 * v)
        if (!patch) continue
        for (const triangle of patch) {
          for (let i = triangle; i < triangle + 3; i++) {
            const vertex = indices[i]
            if (stamped[vertex] === stamp) continue
            stamped[vertex] = stamp
            const a = 3 * vertex
            const d = hypot(pos[a] - x, pos[a + 2] - z)
            if (d >= radius) continue
            const shade = 1 - opacity + opacity * smoothstep(d, 0, radius)
            for (let j = a; j < a + 3; j++) colors[j] = max(0.065, shade * colors[j])
          }
        }
      }
  }
  return at
}
