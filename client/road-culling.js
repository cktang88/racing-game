import { finishBuild } from './build-steps.js'
import { Box3, BufferAttribute, Frustum, Matrix4, Vector3 } from 'three'

// The circuit root stays at the origin. These vertices are already
// in world coordinates, including those culled by the camera this frame.
// Do not mark local rigs, moving platforms or vehicle meshes as fixed.
export function fixedTile(mesh) {
  mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false
}

// An axis-aligned envelope keeps the fine mesh a little longer near
// diagonal sightlines. Most distant cells need only one comparison.
function outside(box, eye, radius) {
  return (
    eye.x < box.min.x - radius || eye.x > box.max.x + radius ||
    eye.z < box.min.z - radius || eye.z > box.max.z + radius ||
    eye.y < box.min.y - radius || eye.y > box.max.y + radius
  )
}

// For each span, pass only the planes it actually crosses down to
// its children. A span entirely in view has no remaining plane tests.
// The corner signs and strict comparisons match Frustum.intersectsBox.
function planesForSpan(planes, { min, max }) {
  let mask = 0
  for (let i = 0; i < 6; i++) {
    const { normal: n, constant } = planes[i]
    const x = n.x > 0, y = n.y > 0, z = n.z > 0
    const high = n.x * (x ? max.x : min.x) + n.y * (y ? max.y : min.y) + n.z * (z ? max.z : min.z)
    if (high + constant < 0) return -1
    const low = n.x * (x ? min.x : max.x) + n.y * (y ? min.y : max.y) + n.z * (z ? min.z : max.z)
    if (low + constant < 0) mask |= 1 << i
  }
  return mask
}

function clipped(planes, mask, { min, max }) {
  while (mask) {
    const i = 31 - Math.clz32(mask)
    const { normal: n, constant } = planes[i]
    const x = n.x > 0 ? max.x : min.x
    const y = n.y > 0 ? max.y : min.y
    const z = n.z > 0 ? max.z : min.z
    if (n.x * x + n.y * y + n.z * z + constant < 0) return true
    mask ^= 1 << i
  }
  return false
}

// Course scenes can reference several million points. Keep the six
// extrema in locals across each cell instead of updating a Box3 for
// every triangle corner. Packed or interleaved attributes still need
// Three's accessor to decode their values.
function boundCell(box, positions, indices, start, end) {
  let x0 = Infinity, y0 = Infinity, z0 = Infinity
  let x1 = -Infinity, y1 = -Infinity, z1 = -Infinity
  for (let j = start; j < end; j++) {
    const k = indices[j] * 3
    const x = positions[k], y = positions[k + 1], z = positions[k + 2]
    x0 = Math.min(x0, x)
    y0 = Math.min(y0, y)
    z0 = Math.min(z0, z)
    x1 = Math.max(x1, x)
    y1 = Math.max(y1, y)
    z1 = Math.max(z1, z)
  }
  box.min.set(x0, y0, z0)
  box.max.set(x1, y1, z1)
}

// A camera pan can drop the first few cells while the rest of a tile
// stays put. Anchor the longer unchanged end inside the existing buffer.
// No extra index storage, and sliding either end preserves triangle order.
function windowStart(cells, size, count, capacity) {
  const head = cells[0].offset
  const last = cells[size - 1]
  const tail = last.offset + last.size - count
  const start = head >= 0 && head + count <= capacity ? head : 0
  if (tail === start || tail < 0 || tail + count > capacity) return start
  let prefix = 0, suffix = 0
  for (let j = 0; j < size && cells[j].offset === start + prefix; j++) prefix += cells[j].size
  for (let j = size - 1; j >= 0 && cells[j].offset + cells[j].size === tail + count - suffix; j--)
    suffix += cells[j].size
  return suffix > prefix ? tail : start
}

// Each long strip lives in one indexed mesh per material. Keep all vertices
// fixed for smooth normals across cut boundaries and junctions. Only compact
// complete cells of triangles into a contiguous run of the index buffer.
// Their original order is preserved, including on transparent surfaces.
// The optional guard covers vertex displacement after the CPU frustum test.
export function indexCells(mesh, ends, margin) {
  return finishBuild(indexCellSteps(mesh, ends, margin))
}

export function* indexCellSteps(mesh, ends, margin = 0.06, detail, slide = false) {
  const g = mesh.geometry
  if (g.index.count < 640 || ends.length < 2) return
  const source = g.index.array.slice()
  const p = g.attributes.position
  const plain = p.isBufferAttribute && p.itemSize === 3 && !p.normalized && p.array instanceof Float32Array
  const point = plain ? null : new Vector3()
  const cells = []
  let start = 0,
    nextSlice = 48000
  for (const end of ends) {
    const box = new Box3()
    if (plain) boundCell(box, p.array, source, start, end)
    else for (let j = start; j < end; j++) box.expandByPoint(point.fromBufferAttribute(p, source[j]))
    box.expandByScalar(margin)
    // A distant road patch reuses the same vertex and material buffers.
    // Keep both index lists immutable so a camera cut can restore the
    // fine silhouette in this draw, even when the last upload was skipped.
    const indices = source.subarray(start, end)
    const distant = detail?.reduce(indices, cells.length)
    const levels = distant && { fine: indices, distant }
    cells.push({ box, indices, levels, offset: start, size: end - start })
    start = end
    if (start >= nextSlice) {
      yield
      nextSlice = start + 48000
    }
  }
  // Neighbouring road strips and terrain rows are usually out of view
  // together. Reject entire spans first, then test only their leaves.
  // A hidden span's old offsets are invalid once another span moves in.
  const spans = []
  if (cells.length >= 128) {
    for (let i = 0; i < cells.length; i += 8) {
      const stop = Math.min(i + 8, cells.length)
      const box = new Box3()
      for (let j = i; j < stop; j++) box.union(cells[j].box)
      spans.push({ start: i, stop, box, hidden: false })
    }
  } else spans.push({ start: 0, stop: cells.length, box: null, hidden: false })
  const selected = slide && new Array(cells.length)
  let previous = source.length
  return function compact(frustum, camera, hidden) {
    const depth = camera && detail ? detail.distance * Math.max(1, camera.projectionMatrix.elements[5] / 2) : 0
    const dest = g.index
    let count = 0,
      size = 0,
      first = Infinity,
      end = 0
    const planes = frustum instanceof Frustum && frustum.planes
    for (const span of spans) {
      const mask = planes && span.box ? planesForSpan(planes, span.box) : 63
      if (mask < 0 || (!planes && frustum && span.box && !frustum.intersectsBox(span.box, true))) {
        span.hidden = true
        continue
      }
      for (let i = span.start; i < span.stop; i++) {
        const cell = cells[i]
        const outsideView = planes ? mask && clipped(planes, mask, cell.box) : frustum && !frustum.intersectsBox(cell.box)
        if (outsideView || hidden?.(cell.box)) {
          cell.offset = -1
          continue
        }
        if (cell.levels) {
          const far = depth && outside(cell.box, camera.position, depth)
          const list = far ? cell.levels.distant : cell.levels.fine
          if (cell.indices !== list) {
            cell.indices = list
            cell.size = list.length
            cell.offset = -1
            detail.select?.(i, !!far)
          }
        }
        // Earlier changes need not move every visible cell. Two equal
        // sections entering and leaving cancel their shift farther along.
        const n = cell.size
        if (selected) {
          if (span.hidden) cell.offset = -1
          selected[size++] = cell
        } else if (span.hidden || cell.offset !== count) {
          dest.array.set(cell.indices, count)
          cell.offset = count
          first = Math.min(first, count)
          end = count + n
        }
        count += n
      }
      span.hidden = false
    }
    const base = size ? windowStart(selected, size, count, dest.count) : 0
    for (let i = 0, at = base; i < size; i++) {
      const cell = selected[i]
      if (cell.offset !== at) {
        dest.array.set(cell.indices, at)
        cell.offset = at
        first = Math.min(first, at)
        end = at + cell.size
      }
      at += cell.size
    }
    if (previous !== count || g.drawRange.start !== base) {
      g.setDrawRange(base, count)
      previous = count
    }
    // Trimming an unchanged run only changes the draw range.
    if (end) {
      // The renderer can skip a mesh or a whole frame. Carry forward
      // any pending range until WebGL or WebGPU actually uploads it.
      for (const range of dest.updateRanges) {
        first = Math.min(first, range.start)
        end = Math.max(end, range.start + range.count)
      }
      dest.clearUpdateRanges()
      dest.addUpdateRange(first, end - first)
      dest.needsUpdate = true
    }
    return count > 0
  }
}

export function roadVisibility(farDepth = Infinity, deck) {
  const batches = []
  const frustum = new Frustum(),
    projection = new Matrix4()
  // Keep nearby casters behind the eye. A flag or launch rail can still
  // shade the road even after the whole prop has left the chase view.
  const casters = {
    eye: null,
    intersectsBox(box) {
      return frustum.intersectsBox(box) || box.distanceToPoint(this.eye) < 72
    }
  }
  function register(mesh, ends, margin, companion, detail) {
    return finishBuild(registerSteps(mesh, ends, margin, companion, detail))
  }

  function* registerSteps(mesh, ends, margin, companion, detail) {
    const g = mesh.geometry
    if (ends.length < 2) return
    if (!g.index) {
      // Fabricated hardware uses independent face normals. A sequential
      // index lets us select whole props without welding those edges.
      const n = g.attributes.position.count
      const index = n > 65535 ? new Uint32Array(n) : new Uint16Array(n)
      for (let i = 0; i < n; i++) index[i] = i
      g.setIndex(new BufferAttribute(index, 1))
    }
    const compact = yield* indexCellSteps(mesh, ends, margin, detail)
    if (compact) batches.push({ mesh, compact, companion })
  }

  function update(camera, sunMap = true, scale = 1) {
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
    const hidden = deck?.forView(camera)
    casters.eye = camera?.position
    for (const { mesh, compact, companion } of batches) {
      const view = cull ? (sunMap && mesh.castShadow ? casters : frustum) : null
      mesh.visible = compact(view, cull && scale < 0.9 ? camera : null, hidden)
      if (companion) companion.visible = mesh.visible
    }
    return cull ? frustum : null
  }
  return { register, registerSteps, update }
}
