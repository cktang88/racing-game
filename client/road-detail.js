// Distant road geometry shares all material attributes with the driving
// surface. Never move the boundaries between strips or sections.
function deck(indices, runoff = false) {
  const rows = indices.length / 36
  if (rows < 2) return
  // A narrow sheet of runoff needs only its two edges at distance.
  // Keep the shoulder samples and centreline on the full road. Both
  // fan out to complete first and last rows to meet neighbouring cells.
  const result = new indices.constructor(runoff ? rows * 6 + 30 : rows * 24 + 12)
  let k = 0
  for (let row = 0; row < rows; row++) {
    const a = indices[row * 36]
    const b = a + 7
    for (let x = 0; x < 6; ) {
      const step = runoff ? 6 : x === 1 || x === 3 ? 2 : 1
      for (let i = x; i < x + step; ) {
        result[k++] = a + i
        i += row === 0 ? 1 : step
        result[k++] = a + i
        result[k++] = b + x
      }
      for (let i = x; i < x + step; ) {
        result[k++] = b + i
        result[k++] = a + x + step
        i += row + 1 === rows ? 1 : step
        result[k++] = b + i
      }
      x += step
    }
  }
  return result
}

// Each row holds two XYZ points. Check every intermediate row on BOTH
// edges at its original fraction of the strip. A midpoint check alone
// would miss a ridge on just one side or a double bend in the road.
function followsChord(p, start, steps) {
  const span = 6 * steps
  for (let row = 1; row < steps; row++) {
    const t = row / steps
    for (let a = start; a < start + 6; a += 3) {
      const b = a + span, i = a + row * 6
      const x = p[i] - p[a] - t * (p[b] - p[a])
      const y = p[i + 1] - p[a + 1] - t * (p[b + 1] - p[a + 1])
      const z = p[i + 2] - p[a + 2] - t * (p[b + 2] - p[a + 2])
      if (x * x + y * y + z * z > 0.05 ** 2) return false
    }
  }
  return true
}

// Keep the original 5 cm tolerance, strip ends and texture coordinates.
// Straight retaining walls and fence runs can span up to eight intervals.
function rail(indices, positions, result) {
  let k = 0
  for (let i = 0; i < indices.length; ) {
    const a = indices[i]
    let steps = Math.min(8, (indices.length - i) / 6)
    while (steps > 1 && !followsChord(positions, 3 * a, steps)) steps--
    const b = a + steps * 2
    result[k++] = a
    result[k++] = a + 1
    result[k++] = b
    result[k++] = b
    result[k++] = a + 1
    result[k++] = b + 1
    i += steps * 6
  }
  if (k < indices.length) return result.slice(0, k)
}

export function roadDetail(positions, widths, runoff = false) {
  if (!runoff && !widths.some(Boolean)) return
  let scratch
  return {
    // Reflected lamps still resolve in the water past the road cutoff.
    distance: runoff ? 175 : 118,
    reduce(indices, cell) {
      if (runoff || widths[cell] === 6) return deck(indices, runoff)
      if (widths[cell] === 1) {
        // Only the shortened list stays resident for each cell.
        if (!scratch || scratch.length < indices.length) scratch = new indices.constructor(indices.length)
        return rail(indices, positions, scratch)
      }
    }
  }
}
