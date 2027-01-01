import { signature, checksum, strip, patterns, sharedEdge, run, copy, minCopy } from '../client/traffic-data.js'

const signed = d => (d << 1) ^ (d >> 31)
// Most cells are two triangles [a,b,c] [a,c,d]. The second triangle
// needs only the last step. Use the remaining short codes for common
// triples of differences, learned per file rather than per model.
function triangles(indices, emit) {
  const seen = new Map()
  let last = 0
  for (let i = 0; i < indices.length; i += 3) {
    // Emit a two-byte run only when it replaces at least three tags.
    // Match raw indices so neither winding nor triangle order can change.
    const step = i >= 6 ? indices[i] - indices[i - 6] : 0
    if (step === 1 || step === 2) {
      let end = i
      // Seven bits for 3–130 triangles and one bit for the step.
      const limit = Math.min(i + 130 * 3, indices.length)
      while (end < limit && indices[end] === indices[end - 6] + step) end++
      const count = Math.floor((end - i) / 3)
      if (count >= 3) {
        emit(run, null, i, 2 * (count - 3) + step - 1)
        i += 3 * (count - 1)
        last = indices[i + 2]
        continue
      }
    }
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2]
    // Repeated panels often build the same sequence one spoke or
    // socket further around. The key is only a hint: check each index
    // before writing a three-byte back-reference, even on collisions.
    const row = ((a - last) << 18) ^ ((b - a) << 9) ^ (c - b)
    const prev = seen.get(row)
    seen.set(row, i)
    if (prev !== undefined && i - prev <= 3 * 255) {
      const delta = last - (indices[prev - 1] ?? 0)
      let end = i
      const limit = Math.min(i + 3 * (minCopy + 255), indices.length)
      while (end < limit && indices[end] === indices[prev + end - i] + delta) end++
      const count = Math.floor((end - i) / 3)
      if (count >= minCopy) {
        emit(copy, null, i, count - minCopy, (i - prev) / 3)
        i += 3 * (count - 1)
        last = indices[i + 2]
        continue
      }
    }
    const edge = signed(c - b)
    if (i && a === indices[i - 3] && b === last && edge < copy - sharedEdge) {
      emit(sharedEdge + edge, null, i)
    } else {
      const offsets = [a - last, b - a, c - b]
      const key = offsets.every(x => x >= -128 && x <= 127) ? offsets.join(',') : null
      emit(null, key, i)
    }
    last = c
  }
}

export function packTraffic(surfaces) {
  const entries = Object.entries(surfaces)
  const counts = new Map()
  for (const [, { indices }] of entries) {
    if (!indices.length || indices.length % 3 || !(indices instanceof Uint16Array))
      throw Error('Expected 16-bit triangles')
    triangles(indices, (_, key) => {
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1)
    })
  }
  const table = Buffer.alloc(3 * (sharedEdge - patterns))
  const lookup = new Map()
  const common = [...counts].sort((a, b) => b[1] - a[1]).slice(0, sharedEdge - patterns)
  for (const [i, [key]] of common.entries()) {
    lookup.set(key, patterns + i)
    table.set(key.split(',').map(Number), i * 3)
  }
  const header = Buffer.alloc(9)
  header.writeUInt32LE(signature)
  header.writeUInt8(entries.length, 4)
  header.writeUInt32LE(checksum(table), 5)
  const chunks = [header, table]
  for (const [key, { stamp, indices }] of entries) {
    const row = Buffer.alloc(11 + key.length + indices.length * 3)
    let at = row.writeUInt8(key.length)
    at += row.write(key, at, 'ascii')
    at = row.writeUInt32LE(stamp, at)
    at = row.writeUInt32LE(checksum(indices), at)
    at = row.writeUInt16LE(indices.length, at)
    triangles(indices, (code, sequence, i, token, distance) => {
      const tag = code ?? lookup.get(sequence)
      if (tag != null) {
        row[at++] = tag
        if (tag >= copy) row[at++] = token
        if (tag === copy) row[at++] = distance
        return
      }
      // A quad strip frequently advances one index then jumps to
      // the next row. Encode its stride in the opcode itself.
      const stride = indices[i + 2] - indices[i + 1]
      const rowStart = indices[i + 1] === indices[i] + 1 && stride > 0 && stride <= patterns - strip
      if (rowStart) row[at++] = strip + stride - 1
      for (let j = i; j < i + (rowStart ? 1 : 3); j++) {
        const d = signed(indices[j] - (indices[j - 1] ?? 0))
        // The second and third positions have no triangle opcodes.
        const limit = (j === i && !rowStart ? strip : 256) - 2
        if (d < limit) row[at++] = d
        else if (d < limit + 256) {
          row[at++] = limit
          row[at++] = d - limit
        } else {
          row[at++] = limit + 1
          at = row.writeUInt16LE(indices[j], at)
        }
      }
    })
    chunks.push(row.subarray(0, at))
  }
  return Buffer.concat(chunks)
}
