import { Box3, Frustum, Matrix4, Vector3 } from 'three'

// Each long strip lives in one indexed mesh per material. Keep all vertices
// fixed for smooth normals across cut boundaries and junctions. Only compact
// complete cells of triangles into the front of the GPU's index buffer.
// Their original order is preserved, including on transparent surfaces.
// The optional guard covers vertex displacement after the CPU frustum test.
export function indexCells(mesh, ends, margin = 0.06) {
  const g = mesh.geometry
  if (g.index.count < 640 || ends.length < 2) return
  const source = g.index.array.slice()
  const point = new Vector3()
  const cells = []
  let start = 0
  for (const end of ends) {
    const box = new Box3()
    for (let j = start; j < end; j++)
      box.expandByPoint(point.fromBufferAttribute(g.attributes.position, source[j]))
    box.expandByScalar(margin)
    cells.push({ box, indices: source.subarray(start, end), visible: true })
    start = end
  }
  let count = source.length
  return function compact(frustum) {
    let changed = false
    for (const cell of cells) {
      const visible = !frustum || frustum.intersectsBox(cell.box)
      if (visible !== cell.visible) {
        changed = true
        cell.visible = visible
      }
    }
    if (!changed) return count > 0
    const dest = g.index
    count = 0
    for (const { indices, visible } of cells)
      if (visible) {
        dest.array.set(indices, count)
        count += indices.length
      }
    g.setDrawRange(0, count)
    if (count) {
      // Unlike DynamicDrawUsage, an unchanged attribute costs no
      // additional writeBuffer on WebGPU.
      dest.clearUpdateRanges()
      dest.addUpdateRange(0, count)
      dest.needsUpdate = true
    }
    return count > 0
  }
}

export function roadVisibility(farDepth = Infinity) {
  const batches = []
  const frustum = new Frustum(),
    projection = new Matrix4()
  function register(mesh, ends) {
    const compact = indexCells(mesh, ends)
    if (compact) batches.push({ mesh, compact })
  }

  function update(camera) {
    // A panorama baker may supply only a position, or an orthographic view.
    const cull = camera?.isPerspectiveCamera
    if (cull) {
      camera.updateMatrixWorld()
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      frustum.setFromProjectionMatrix(projection, camera.coordinateSystem, camera.reversedDepth)
      // Cap view-space depth, not distance. A city batch in thick fog
      // can stop early without altering perspective precision, shadow
      // cameras, or anyone else's matrices. Keep cells crossing the plane.
      if (farDepth < camera.far) {
        const plane = frustum.planes[4]
        const e = camera.matrixWorld.elements,
          n = plane.normal
        plane.constant = farDepth - n.x * e[12] - n.y * e[13] - n.z * e[14]
      }
    }
    for (const { mesh, compact } of batches) mesh.visible = compact(cull ? frustum : null)
  }
  return { register, update }
}
