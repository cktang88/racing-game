import { BufferGeometry, BufferAttribute } from 'three'
import { actors } from './face-data.js'
export { skinTones } from './face-data.js'

export function faceUV(slot, u, v) {
  return [((slot % 4) + u) / 4, (1 - (slot >> 2) + v) / 2]
}

// Decode a portrait once at first use. Both meshes are relative to the
// same neck joint and use the same region of the atlas.
const meshes = []
export function headMesh(slot, compact = false) {
  const key = slot * 2 + Number(compact)
  if (meshes[key]) return meshes[key]
  const base64 = actors[slot][compact ? 1 : 0]
  const bytes = Uint8Array.fromBase64
    ? Uint8Array.fromBase64(base64)
    : Uint8Array.from(atob(base64), ch => ch.charCodeAt(0))
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const count = view.getUint16(0, true),
    skin = view.getUint16(2, true)
  const positions = new Float32Array(count * 3),
    uv = new Float32Array(count * 2)
  for (let i = 0; i < count; i++) {
    const row = 4 + 10 * i
    for (let k = 0; k < 3; k++) positions[i * 3 + k] = view.getInt16(row + k * 2, true) / 4000
    uv[2 * i] = view.getInt16(row + 6, true) / 4096
    uv[2 * i + 1] = view.getInt16(row + 8, true) / 4096
  }
  const indices = new Uint16Array(bytes.buffer, bytes.byteOffset + 4 + 10 * count)
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(positions, 3))
  geo.setIndex(new BufferAttribute(indices, 1))
  geo.computeVertexNormals()
  const normals = geo.attributes.normal.array
  const result = { positions, normals, uv, indices, skin }
  meshes[key] = result
  return result
}
