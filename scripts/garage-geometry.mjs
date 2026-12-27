// Bake input has real-world positions, smoothed normals, packed UVs and
// per-face colour. No drawing context is necessary for geometry generation.
import * as T from 'three'
import { mkdir, writeFile } from 'node:fs/promises'
import { workshop } from '../client/showroom.js'

const noop = new Proxy({}, { get: () => () => noop })
globalThis.document = { createElement: () => ({ getContext: () => noop }) }
T.TextureLoader.prototype.load = () => new T.Texture()
const room = new T.Group()
workshop(room)
room.updateMatrixWorld()
console.log('Atlas', room.userData.layout)
const data = []
const normal = new T.Matrix3(),
  pos = new T.Vector3(),
  n = new T.Vector3()
room.traverse(o => {
  if (!o.isMesh || o.geometry.type === 'SphereGeometry') return
  const { geometry: g, material: m } = o
  const { position, normal: N, uv2, color } = g.attributes
  const stride = 12
  const vertices = new Float32Array(position.count * stride)
  normal.getNormalMatrix(o.matrixWorld)
  for (let i = 0; i < position.count; i++) {
    const j = i * stride
    pos.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld).toArray(vertices, j)
    n.fromBufferAttribute(N, i)
      .applyMatrix3(normal)
      .normalize()
      .toArray(vertices, j + 3)
    vertices[j + 6] = uv2 ? uv2.getX(i) : -1
    vertices[j + 7] = uv2 ? uv2.getY(i) : -1
    const rgb = color ? new T.Color().fromBufferAttribute(color, i) : m.color
    rgb.toArray(vertices, j + 8)
    vertices[j + 11] = m.isMeshBasicMaterial ? 1 : 0
  }
  const packed = new Float32Array(g.index.count * stride)
  for (let i = 0; i < g.index.count; i++) {
    const a = g.index.getX(i) * stride
    packed.set(vertices.subarray(a, a + stride), i * stride)
  }
  data.push(Buffer.from(packed.buffer))
})
await mkdir('artifacts', { recursive: true })
const file = Buffer.concat(data)
console.log(file.length / 144, 'triangles')
await writeFile('artifacts/garage-geometry.f32', file)
