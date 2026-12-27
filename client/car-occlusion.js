// Soft ambient visibility in object space. Car geometry is immutable, so
// sample a compact set of overhead directions once when building a body.
// This is independent of the sun, track, camera and renderer.
const blocked = new Set(['paint', 'trim', 'weave', 'glass'])
export function shadeCar(body, detailed) {
  const parts = []
  let count = 0
  for (const [kind, g] of body) {
    if (!blocked.has(kind)) continue
    parts.push({ g, kind, start: count })
    count += g.attributes.position.count
  }
  const p = new Float32Array(count * 3)
  const n = new Float32Array(count * 3)
  for (const { g, start } of parts) {
    p.set(g.attributes.position.array, start * 3)
    n.set(g.attributes.normal.array, start * 3)
  }
  const grid = 128,
    scale = 21
  const depth = new Float32Array(grid * grid)
  const visible = new Float32Array(count * 2)
  const weight = new Float32Array(count * 2)
  const at = new Uint16Array(count)
  const range = new Float32Array(count)
  // Vertex splats are about 9 cm across. A depth bias rejects grazing samples
  // on the same panel. Choose the brighter side of a double-sided shell.
  const samples = detailed ? 12 : 6
  for (let step = 0; step < samples; step++) {
    const angle = (step % 2 ? 1 : -1) * (0.287 + Math.floor(step / 2) * 2.39996322972865)
    const y = ((step & ~1) + 1) / samples
    const h = Math.sqrt(1 - y * y)
    const sx = Math.sin(angle),
      sz = Math.cos(angle)
    depth.fill(-8)
    for (let i = 0, j = 0; i < count; i++, j += 3) {
      const x = p[j],
        u = p[j + 1] - 0.61,
        z = p[j + 2]
      const v = x * sx + z * sz
      const a = 64 + (x * sz - z * sx) * scale
      const b = 64 + (u * h - v * y) * scale
      const d = v * h + u * y
      const k = (a | 0) + grid * (b | 0)
      at[i] = Math.round(a) + grid * Math.round(b)
      range[i] = d
      if (d > depth[k]) depth[k] = d
      if (d > depth[k + 1]) depth[k + 1] = d
      if (d > depth[k + grid]) depth[k + grid] = d
      if (d > depth[k + grid + 1]) depth[k + grid + 1] = d
    }
    for (let i = 0, j = 0; i < count; i++, j += 3) {
      const dot = (n[j] * sx + n[j + 2] * sz) * h + n[j + 1] * y
      const w = Math.abs(dot)
      if (w < 0.12) continue
      const k = at[i]
      const delta = depth[k] - range[i] - 0.032 - 0.024 / w
      const fraction = delta <= 0 ? 1 : Math.max(0, 1 - delta * 8.6)
      const index = 2 * i + (dot > 0 ? 1 : 0)
      visible[index] += w * fraction
      weight[index] += w
    }
  }
  for (const { g, start, kind } of parts) {
    const { color, position } = g.attributes
    if (!color) continue
    const shade = new Float32Array(position.count)
    for (let i = 0; i < position.count; i++) {
      const k = (start + i) * 2
      const a = visible[k] / Math.max(0.867, weight[k])
      const b = visible[k + 1] / Math.max(0.867, weight[k + 1])
      const openness = Math.max(a, b)
      const visibility = Math.max(0, Math.min(1, (openness - 0.073) * 1.235))
      shade[i] = visibility
    }
    // Smooth along a continuous panel only. A crease or a material
    // boundary owns separate indices and cannot bleed onto the next panel.
    const sums = new Float32Array(position.count)
    const size = new Uint16Array(position.count)
    const ix = g.index.array
    for (let pass = 0; pass < 3; pass++) {
      sums.fill(0)
      for (let j = 0; j < ix.length; j += 3) {
        const a = ix[j],
          b = ix[j + 1],
          c = ix[j + 2]
        const mean = (shade[a] + shade[b] + shade[c]) / 3
        sums[a] += mean
        sums[b] += mean
        sums[c] += mean
        if (pass === 0) {
          size[a]++
          size[b]++
          size[c]++
        }
      }
      for (let j = 0; j < size.length; j++) if (size[j]) shade[j] = sums[j] / size[j]
    }
    for (let i = 0; i < position.count; i++) {
      const factor = kind === 'paint' ? 0.392 + 0.608 * shade[i] : 0.187 + 0.813 * shade[i]
      const c = i * 3
      color.array[c] *= factor
      color.array[c + 1] *= factor
      color.array[c + 2] *= factor
    }
  }
}
