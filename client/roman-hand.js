import * as hands from './roman-hand-data.js'

// Both index lists use the same wrist space, in millimetres. Pull only
// vertices referenced by the selected list into this costume piece.
export function stitchHand({ vertex, faces }, pose, small, point) {
  const data = hands[pose]
  const bytes = Uint8Array.fromBase64
    ? Uint8Array.fromBase64(data)
    : Uint8Array.from(atob(data), c => c.charCodeAt(0))
  const indices = new Int32Array(bytes[0]).fill(-1)
  const start = 3 + 4 * indices.length + (small ? bytes[1] * 3 : 0)
  const end = start + bytes[small ? 2 : 1] * 3
  for (let i = start; i < end; i++) {
    const id = bytes[i]
    if (indices[id] < 0) {
      const k = 3 + id * 4
      const position = point((bytes[k] - 128) / 1000, (bytes[k + 1] - 32) / 1000, (bytes[k + 2] - 128) / 1000)
      indices[id] = vertex(...position, 0xffffff, bytes[k + 3] / 160)
    }
    faces.push(indices[id])
  }
}
