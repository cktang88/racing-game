// Quads on either slope start at A, with their second triangle starting
// at B one row below. Only interior vertices have all six references.
// This protects the road, shoreline, material seams and cell boundaries.
export function* registerSlope(visibility, mesh, ends, distance, tolerance) {
  const p = mesh.geometry.attributes.position.array
  const uses = new Uint8Array(p.length / 3)
  const row = new Int32Array(uses.length)
  const limit = 4 * tolerance * tolerance
  function close(a, b, c, d) {
    const x = p[3 * a] + p[3 * b] - p[3 * c] - p[3 * d]
    const y = p[3 * a + 1] + p[3 * b + 1] - p[3 * c + 1] - p[3 * d + 1]
    const z = p[3 * a + 2] + p[3 * b + 2] - p[3 * c + 2] - p[3 * d + 2]
    return x * x + y * y + z * z <= limit
  }
  function reduce(indices) {
    for (let i = 0; i < indices.length; i++) {
      const v = indices[i]
      uses[v]++
      row[v] = v
    }
    let size = indices.length
    for (let i = 0; i < indices.length; i += 6) {
      const a = indices[i], b = indices[i + 3]
      // Negative entries point to the preceding quad until this vertex
      // is visited. The final entries are retained vertex indices.
      if (uses[b] === 6) row[b] = -i - 1
      if (row[a] >= 0) continue
      const above = -row[a] - 1, prev = indices[above]
      row[a] = a
      // Skip at most one row. Test both new diagonals against the old
      // surface at their crossings too, to preserve sloping ridges.
      if (row[prev] !== prev || !close(prev, b, a, a)) continue
      const right = indices[i + 1] === b ? 2 : 1
      if (!close(prev, indices[i + right], a, indices[above + right])) continue
      if (!close(prev, indices[i - 3], a, indices[i - 6])) continue
      row[a] = prev
      size -= 6
    }
    for (let i = 0; i < indices.length; i++) uses[indices[i]] = 0
    // Keep the original list on rugged faces with little to save.
    if (size > indices.length * 0.875) return
    const out = new indices.constructor(size)
    let k = 0
    for (let i = 0; i < indices.length; i += 3) {
      const a = row[indices[i]], b = row[indices[i + 1]], c = row[indices[i + 2]]
      if (a === b || b === c || c === a) continue
      out[k++] = a
      out[k++] = b
      out[k++] = c
    }
    return out
  }
  const detail = { distance, reduce }
  yield* visibility.registerSteps(mesh, ends, undefined, null, detail)
  // Only the cutoff is queried at race time. Release the scratch tables.
  detail.reduce = null
}
