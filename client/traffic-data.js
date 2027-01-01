// One-byte tags cover the most frequent triples and shared edges. A
// two-byte form covers the first triangle of a regular patch with an
// arbitrary starting index. A second two-byte form repeats a moving
// pair of triangles. Three bytes can repeat any recent batch of
// translated triangles. All other triangles use three literals.
export const signature = 0x36494c54 // TLI6, little endian
export const strip = 68
export const patterns = 84
export const sharedEdge = 230
export const run = 255
export const copy = 254
export const minCopy = 12

export function checksum(indices, seed = indices.length) {
  let hash = seed
  for (let i = 0; i < indices.length; i++) hash = Math.imul(hash ^ indices[i], 16777619)
  return hash >>> 0
}

export function readTraffic(data) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  if (view.getUint32(0, true) !== signature) throw Error('Unknown traffic format')
  const entries = Object.create(null)
  const count = view.getUint8(4)
  const tableLength = 3 * (sharedEdge - patterns)
  const table = new Int8Array(data.buffer, data.byteOffset + 9, tableLength)
  let at = 9 + tableLength
  if (!count || at > data.length || checksum(data.subarray(9, at)) !== view.getUint32(5, true))
    throw Error('Damaged traffic table')
  for (let i = 0; i < count; i++) {
    const n = view.getUint8(at++)
    const key = String.fromCharCode(...data.subarray(at, at + n))
    at += n
    const stamp = view.getUint32(at, true)
    const hash = view.getUint32(at + 4, true)
    const size = view.getUint16(at + 8, true)
    at += 10
    if (!n || key in entries || !size || size % 3 || at >= data.length)
      throw Error('Invalid traffic surface')
    const indices = new Uint16Array(size)
    let last = 0
    function literal(code, max, p) {
      if (code === max + 1) {
        const index = view.getUint16(at, true)
        at += 2
        return index
      }
      if (code === max) code += view.getUint8(at++)
      return p + ((code >>> 1) ^ -(code & 1))
    }
    for (let j = 0; j < size; ) {
      const code = view.getUint8(at++)
      let a, b, c
      if (code >= copy) {
        const token = view.getUint8(at++)
        let from, end, delta
        if (code === run) {
          // Advance the previous two triangles by one or two vertices.
          from = j - 6
          end = j + 3 * (3 + (token >>> 1))
          delta = 1 + (token & 1)
        } else {
          // Reuse an earlier triangle sequence relative to its previous index.
          from = j - 3 * view.getUint8(at++)
          end = j + 3 * (minCopy + token)
          delta = last - (indices[from - 1] ?? 0)
        }
        if (from < 0 || from >= j || end > size) throw Error('Invalid traffic run')
        for (; j < end; j++) {
          const v = indices[from++] + delta
          if (v >>> 16) throw Error('Traffic index out of range')
          indices[j] = v
        }
        last = indices[j - 1]
        continue
      }
      if (code >= sharedEdge) {
        if (!j) throw Error('Missing traffic edge')
        a = indices[j - 3]
        b = last
        const d = code - sharedEdge
        c = b + ((d >>> 1) ^ -(d & 1))
      } else if (code >= patterns) {
        const k = (code - patterns) * 3
        a = last + table[k]
        b = a + table[k + 1]
        c = b + table[k + 2]
      } else if (code >= strip) {
        a = literal(view.getUint8(at++), 254, last)
        b = a + 1
        c = b + 1 + code - strip
      } else {
        a = literal(code, strip - 2, last)
        b = literal(view.getUint8(at++), 254, a)
        c = literal(view.getUint8(at++), 254, b)
      }
      if ((a | b | c) >>> 16) throw Error('Traffic index out of range')
      indices[j] = a
      indices[j + 1] = b
      indices[j + 2] = c
      j += 3
      last = c
    }
    if (checksum(indices) !== hash) throw Error('Damaged traffic surface')
    entries[key] = { stamp, indices }
  }
  if (at !== data.length) throw Error('Wrong traffic length')
  return entries
}
