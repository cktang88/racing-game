import { BufferAttribute, BufferGeometry, InstancedMesh, Mesh, StreamDrawUsage } from 'three'
import { uploadPrefix } from './wet-buffer.js'

// A few hundred independently transformed flares can turn into hundreds
// of tiny raster jobs on a CPU driver. Expand the same unit plane corners
// into one indexed stream there. Hardware retains the instanced draw.
export function spriteBatch(plane, material, capacity, software) {
  if (!software) {
    const mesh = new InstancedMesh(plane, material, capacity)
    mesh.count = 0
    mesh.instanceMatrix.setUsage(StreamDrawUsage)
    mesh.setColorAt(0, material.color)
    mesh.instanceColor.setUsage(StreamDrawUsage)
    const upload = uploadPrefix(mesh.instanceMatrix, mesh.instanceColor)
    function add(matrix, tint) {
      mesh.setMatrixAt(mesh.count, matrix)
      mesh.setColorAt(mesh.count++, tint)
    }
    return { mesh, add, upload }
  }

  const geometry = new BufferGeometry()
  const attribute = () => new BufferAttribute(new Float32Array(capacity * 12), 3).setUsage(StreamDrawUsage)
  const position = attribute(),
    color = attribute()
  const index = new Uint16Array(capacity * 6)
  const uv = new Float32Array(capacity * 8)
  for (let i = 0; i < capacity; i++) {
    for (let j = 0; j < 6; j++) index[i * 6 + j] = i * 4 + plane.index.getX(j)
    uv.set(plane.attributes.uv.array, i * 8)
  }
  geometry.setIndex(new BufferAttribute(index, 1))
  geometry.setAttribute('uv', new BufferAttribute(uv, 2))
  geometry.setAttribute('position', position)
  geometry.setAttribute('color', color)
  geometry.setDrawRange(0, 0)
  material.vertexColors = true
  const mesh = new Mesh(geometry, material)
  mesh.count = 0
  const update = uploadPrefix(position, color)

  function add({ elements: m }, tint) {
    const base = 4 * mesh.count++
    for (let j = 0; j < 4; j++) {
      const x = plane.attributes.position.getX(j),
        y = plane.attributes.position.getY(j)
      position.setXYZ(
        base + j,
        m[12] + x * m[0] + y * m[4],
        m[13] + x * m[1] + y * m[5],
        m[14] + x * m[2] + y * m[6]
      )
      color.setXYZ(base + j, tint.r, tint.g, tint.b)
    }
  }

  function upload(count) {
    geometry.setDrawRange(0, count * 6)
    update(count * 4)
  }
  return { mesh, add, upload }
}
