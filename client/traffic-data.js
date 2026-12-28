// A distant surface reuses all of its close-range vertex buffers. Nearby
// triangle indices usually differ by only one or two rows of the same panel.
// Store signed differences in a byte, or 255 and the exact 16-bit index.
export const signature = 0x31494c54 // TLI1, little endian

export function checksum(indices, seed = indices.length) {
  let hash = seed
  for (let i = 0; i < indices.length; i++) hash = Math.imul(hash ^ indices[i], 16777619)
  return hash >>> 0
}

export function readTraffic(data) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  if (view.getUint32(0, true) !== signature) throw Error('Unknown traffic format')
  const entries = Object.create(null)
  let at = 4
  const count = view.getUint8(at++)
  for (let i = 0; i < count; i++) {
    const n = view.getUint8(at++)
    const key = String.fromCharCode(...data.subarray(at, at + n))
    at += n
    const stamp = view.getUint32(at, true)
    const hash = view.getUint32(at + 4, true)
    const size = view.getUint16(at + 8, true)
    at += 10
    if (!n || key in entries || !size || size % 3 || at + size > data.length)
      throw Error('Invalid traffic surface')
    const indices = new Uint16Array(size)
    let p = 0
    for (let j = 0; j < size; j++) {
      const d = view.getUint8(at++)
      if (d === 255) {
        p = view.getUint16(at, true)
        at += 2
      } else p += (d >>> 1) ^ -(d & 1)
      if (p < 0 || p > 65535) throw Error('Traffic index out of range')
      indices[j] = p
    }
    if (checksum(indices) !== hash) throw Error('Damaged traffic surface')
    entries[key] = { stamp, indices }
  }
  if (at !== data.length) throw Error('Wrong traffic length')
  return entries
}
