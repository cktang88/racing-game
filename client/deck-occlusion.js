import { BackSide, Matrix4 } from 'three'

// Only the connected, opaque seven-vertex driving strips in ribbons.js
// are blockers. Paint, transparent shoulders and the gaps between planks
// must never fill a hole in the silhouette.
function solid(mesh, camera) {
  const m = mesh.material
  return mesh.layers.test(camera.layers) && m.visible && m.colorWrite && m.depthWrite && m.depthTest &&
    m.side !== BackSide && !m.transparent && !m.alphaTest && !m.alphaHash && !m.wireframe &&
    !m.displacementMap && !m.clippingPlanes && !m.transmission && !m.polygonOffset
}

// Use view slopes (x/depth, y/depth) instead of screen coordinates.
// The rectangle is inside the strip as long as each of the four edges
// stays beyond its side. Perspective preserves straight edges in front
// of the eye. Interior vertices may even fold over a crest. Coarse road
// detail retains both side edges and only omits interior row samples.
export function deckOcclusion(length) {
  const strips = [], rectangles = []
  const view = new Matrix4()
  let eye, count, highest

  function project(camera, station, { mesh, first, start, end, rows }) {
    if (station < start - 70 || station > end + 12 || !solid(mesh, camera)) return
    const p = mesh.geometry.attributes.position.array, e = view.elements
    const density = rows / (end - start)
    const from = Math.max(0, Math.ceil((station - 12 - start) * density))
    const to = Math.min(rows, Math.floor((station + 70 - start) * density))
    let left = -Infinity, right = Infinity, bottom = Infinity, depth = 0, next = 0
    row: for (let j = from; j <= to; j++) {
      const a = first + 21 * j
      let lo = Infinity, hi = -Infinity
      for (let i = a; i <= a + 18; i += 3) {
        const x = p[i], y = p[i + 1], z = p[i + 2]
        const d = -(e[2] * x + e[6] * y + e[10] * z + e[14])
        if (!(d > camera.near + 0.05 && d < camera.far - 0.05)) {
          // A clipped row breaks continuity. Start over on the next one.
          left = -Infinity
          right = bottom = Infinity
          depth = next = 0
          continue row
        }
        const v = (e[1] * x + e[5] * y + e[9] * z + e[13]) / d
        lo = Math.min(lo, v)
        hi = Math.max(hi, v)
        if (i === a || i === a + 18) {
          const u = (e[0] * x + e[4] * y + e[8] * z + e[12]) / d
          if (i === a) left = Math.max(left, u)
          else right = Math.min(right, u)
        }
        depth = Math.max(depth, d)
      }
      if (left >= right) break
      if (bottom === Infinity) bottom = hi
      if (lo <= bottom + 0.004 || (depth < next && j < to)) continue
      // Inset for vertex rounding and reserve a depth margin even with
      // a 16-bit buffer. Reuse the same slots across cuts.
      const rect = (rectangles[count] ??= {})
      rect.left = left + 0.002
      rect.right = right - 0.002
      rect.bottom = bottom + 0.002
      rect.top = lo - 0.002
      rect.depth = depth + 0.25 + depth * depth / (32767 * camera.near)
      highest = Math.max(highest, rect.top)
      count++
      next = depth * 1.25 + 1
    }
  }

  // Bound the whole box in view space, then take its most extreme
  // slopes. Most scenery reaches above the road and exits on top alone.
  function hidden({ min, max }) {
    const e = view.elements
    const x = (min.x + max.x) * 0.5, y = (min.y + max.y) * 0.5, z = (min.z + max.z) * 0.5
    const rx = max.x - x, ry = max.y - y, rz = max.z - z
    const d = -(e[2] * x + e[6] * y + e[10] * z + e[14])
    const dz = Math.abs(e[2]) * rx + Math.abs(e[6]) * ry + Math.abs(e[10]) * rz
    const near = d - dz, far = d + dz
    if (near <= 0) return false
    const v = e[1] * x + e[5] * y + e[9] * z + e[13]
    const dy = Math.abs(e[1]) * rx + Math.abs(e[5]) * ry + Math.abs(e[9]) * rz
    const top = (v + dy) / (v + dy > 0 ? near : far)
    if (top >= highest) return false
    const bottom = (v - dy) / (v - dy < 0 ? near : far)
    const u = e[0] * x + e[4] * y + e[8] * z + e[12]
    const dx = Math.abs(e[0]) * rx + Math.abs(e[4]) * ry + Math.abs(e[8]) * rz
    const left = (u - dx) / (u - dx < 0 ? near : far)
    const right = (u + dx) / (u + dx > 0 ? near : far)
    for (let i = count - 1; i >= 0; i--) {
      const r = rectangles[i]
      if (near > r.depth && top < r.top && bottom > r.bottom && left > r.left && right < r.right) return true
    }
    return false
  }

  return {
    add(mesh, sections) {
      for (const section of sections) strips.push({ ...section, mesh })
    },
    update(camera, s) {
      count = 0
      if (!camera?.isPerspectiveCamera || !Number.isFinite(s)) return
      camera.updateMatrixWorld()
      eye = camera
      view.copy(camera.matrixWorldInverse)
      highest = -Infinity
      const station = ((s % length) + length) % length
      for (const strip of strips) {
        project(camera, station, strip)
        if (station < 12) project(camera, station + length, strip)
        if (station > length - 70) project(camera, station - length, strip)
      }
    },
    forView(camera) {
      // A second pass can reuse the same camera after moving it.
      return count && camera === eye && view.equals(camera.matrixWorldInverse) ? hidden : null
    }
  }
}
