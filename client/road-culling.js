import { Box3, Frustum, Matrix4, Vector3 } from 'three'

// Each long strip lives in one indexed mesh per material. Keep all vertices
// fixed for smooth normals across cut boundaries and junctions. Only compact
// complete cells of triangles into the front of the GPU's index buffer.
// Their original order is preserved, including on transparent surfaces.
export function roadVisibility() {
  const batches = []
  const frustum = new Frustum(),
    projection = new Matrix4(),
    point = new Vector3()
  function register(mesh, ends) {
    const g = mesh.geometry
    const count = g.index.count
    if (count < 640 || ends.length < 2) return
    const source = g.index.array.slice()
    const cells = []
    let start = 0
    for (const end of ends) {
      const box = new Box3()
      for (let j = start; j < end; j++)
        box.expandByPoint(point.fromBufferAttribute(g.attributes.position, source[j]))
      box.expandByScalar(0.06)
      cells.push({ box, indices: source.subarray(start, end), visible: true })
      start = end
    }
    batches.push({ mesh, cells })
  }

  function update(camera) {
    // A panorama baker may supply only a position, or an orthographic view.
    const cull = camera?.isPerspectiveCamera
    if (cull) {
      camera.updateMatrixWorld()
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      frustum.setFromProjectionMatrix(projection, camera.coordinateSystem, camera.reversedDepth)
    }
    for (const { mesh, cells } of batches) {
      let changed = false
      for (const cell of cells) {
        const visible = !cull || frustum.intersectsBox(cell.box)
        if (visible !== cell.visible) {
          changed = true
          cell.visible = visible
        }
      }
      if (!changed) continue
      const g = mesh.geometry
      const dest = g.index
      let n = 0
      for (const { indices, visible } of cells)
        if (visible) {
          dest.array.set(indices, n)
          n += indices.length
        }
      mesh.visible = n > 0
      g.setDrawRange(0, n)
      if (n) {
        // Unlike DynamicDrawUsage, an unchanged attribute costs no
        // additional writeBuffer on WebGPU. Quads also keep writes aligned.
        dest.clearUpdateRanges()
        dest.addUpdateRange(0, n)
        dest.needsUpdate = true
      }
    }
  }
  return { register, update }
}
