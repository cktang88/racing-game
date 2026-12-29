import { BufferAttribute } from 'three'

// Accumulate the same area-weighted normals as BufferGeometry on the
// original topology. Finish all triangles before normalizing vertices
// shared by two chunks so even a long sweep has no seam in the lighting.
export function* normalSteps(geometry) {
  const { position } = geometry.attributes
  const indices = geometry.index?.array
  if (
    !indices ||
    indices.length < 12000 ||
    !position.isBufferAttribute ||
    position.normalized ||
    position.itemSize !== 3
  ) {
    geometry.computeVertexNormals()
    return
  }
  const p = position.array
  const n = new Float32Array(p.length)
  for (let start = 0; start < indices.length; start += 24000) {
    const end = Math.min(indices.length, start + 24000)
    for (let i = start; i < end; i += 3) {
      const a = 3 * indices[i],
        b = 3 * indices[i + 1],
        c = 3 * indices[i + 2]
      const x = p[c] - p[b],
        y = p[c + 1] - p[b + 1],
        z = p[c + 2] - p[b + 2]
      const u = p[a] - p[b],
        v = p[a + 1] - p[b + 1],
        w = p[a + 2] - p[b + 2]
      const nx = y * w - z * v,
        ny = z * u - x * w,
        nz = x * v - y * u
      for (let j = i; j < i + 3; j++) {
        const at = 3 * indices[j]
        n[at] += nx
        n[at + 1] += ny
        n[at + 2] += nz
      }
    }
    yield
  }
  for (let start = 0; start < n.length; start += 48000) {
    if (start) yield
    const end = Math.min(n.length, start + 48000)
    for (let j = start; j < end; j += 3) {
      const x = n[j],
        y = n[j + 1],
        z = n[j + 2]
      const inverse = 1 / (Math.sqrt(x * x + y * y + z * z) || 1)
      n[j] *= inverse
      n[j + 1] *= inverse
      n[j + 2] *= inverse
    }
  }
  geometry.setAttribute('normal', new BufferAttribute(n, 3))
}
