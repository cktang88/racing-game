// Distant road geometry shares all material attributes with the driving
// surface. Never move the boundaries between strips or sections.
function deck(indices) {
  const rows = indices.length / 36
  if (rows < 2) return
  // Leave the shoulder samples and centreline in every row. Fan out to
  // the complete first and last rows so adjacent detail levels meet
  // along exactly the same edges, including the tapered forks.
  const result = new indices.constructor(rows * 24 + 12)
  let k = 0
  for (let row = 0; row < rows; row++) {
    const a = indices[row * 36]
    const b = a + 7
    for (let x = 0; x < 6; ) {
      const step = x === 1 || x === 3 ? 2 : 1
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

// Join two consecutive rail segments only when both edges stay within
// 5 cm of their original chord. Retain the tightest curves, the sag of a
// rope fence and the changing height of a splitter without another draw.
function rail(indices, positions) {
  const result = new indices.constructor(indices.length)
  let k = 0
  for (let i = 0; i < indices.length; ) {
    const a = indices[i]
    let join = i + 12 <= indices.length
    for (let j = 3 * a; join && j < 3 * a + 6; j += 3) {
      const x = positions[j] + positions[j + 12] - 2 * positions[j + 6]
      const y = positions[j + 1] + positions[j + 13] - 2 * positions[j + 7]
      const z = positions[j + 2] + positions[j + 14] - 2 * positions[j + 8]
      join = x * x + y * y + z * z <= 0.1 ** 2
    }
    const b = a + (join ? 4 : 2)
    result[k++] = a
    result[k++] = a + 1
    result[k++] = b
    result[k++] = b
    result[k++] = a + 1
    result[k++] = b + 1
    i += join ? 12 : 6
  }
  if (k < indices.length) return result.subarray(0, k)
}

export function roadDetail(positions, widths) {
  if (!widths.some(Boolean)) return
  return {
    distance: 118,
    reduce(indices, cell) {
      if (widths[cell] === 6) return deck(indices)
      if (widths[cell] === 1) return rail(indices, positions)
    }
  }
}
