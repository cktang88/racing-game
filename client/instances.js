import { Box3, Sphere, StreamDrawUsage, Vector3 } from 'three'

// A hidden draw may retain edits for several simulation steps. Merge
// overlapping or adjacent runs until the renderer consumes the ranges,
// including a longer prefix that might be reused after a camera cut.
// Arguments and ranges are in scalar components, with an exclusive end.
export function queueRange(attribute, start, end) {
  const pending = attribute.updateRanges
  for (let i = pending.length - 1; i >= 0; i--) {
    const r = pending[i]
    if (r.start > end || r.start + r.count < start) continue
    start = Math.min(start, r.start)
    end = Math.max(end, r.start + r.count)
    pending[i] = pending[pending.length - 1]
    pending.pop()
  }
  attribute.addUpdateRange(start, end - start)
}

export function uploadInstances(mesh, first, end) {
  const matrix = mesh.instanceMatrix
  queueRange(matrix, first * 16, end * 16)
  matrix.needsUpdate = true
  // Three allocates colours at the first setColorAt, which can happen
  // several frames after the empty mesh was created.
  const colour = mesh.instanceColor
  if (colour) {
    if (colour.usage !== StreamDrawUsage) colour.setUsage(StreamDrawUsage)
    queueRange(colour, first * 3, end * 3)
    colour.needsUpdate = true
  }
}

// Along a closed circuit a single instanced draw spans the entire lap. Keep
// the visible prefix dense and skip uploading its buffer until the set changes.
// Include props just behind the eye so their shadows can cross the road.
export function nearbyInstances(mesh, transforms, range = 240, tints) {
  const active = [],
    forward = new Vector3()
  mesh.frustumCulled = false
  // DynamicDrawUsage forces a WebGPU upload even at an unchanged
  // version. Stream permits frequent WebGL writes and keeps version gating.
  mesh.instanceMatrix.setUsage(StreamDrawUsage)
  mesh.instanceColor?.setUsage(StreamDrawUsage)
  // Posts, reflectors and gravel are authored in road order. Bound
  // short consecutive runs by their centres, retaining the original
  // instance order and the same per-prop distance cut at either end.
  const spans = []
  const bounds = new Sphere()
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere()
  const local = mesh.geometry.boundingSphere
  // The posts have nonuniform scale and many signs are mounted off axis.
  // Measure from each transform's origin so the direction of the bend,
  // sign overhang and a little rounding in the GPU matrices are all safe.
  const radius = local.radius + local.center.length()
  const radii = new Float32Array(transforms.length)
  for (let start = 0; start < transforms.length; start += 24) {
    const stop = Math.min(start + 24, transforms.length)
    const box = new Box3()
    for (let i = start; i < stop; i++) {
      box.expandByPoint(bounds.center.setFromMatrixPosition(transforms[i]))
      radii[i] = radius * transforms[i].getMaxScaleOnAxis() + 0.01
    }
    spans.push({ start, stop, box: box.expandByScalar(range) })
  }
  return (camera, frustum, sunMap = true) => {
    if (frustum) forward.setFromMatrixColumn(camera.matrixWorld, 2).normalize().negate()
    else camera.getWorldDirection(forward)
    const shadows = sunMap && mesh.castShadow
    const eye = camera.position
    let count = 0,
      first = Infinity,
      end = 0
    for (const { start, stop, box } of spans) {
      if (!box.containsPoint(eye)) continue
      for (let i = start; i < stop; i++) {
        const transform = transforms[i]
        const m = transform.elements
        const x = m[12] - eye.x,
          y = m[13] - eye.y,
          z = m[14] - eye.z
        const d = x * x + y * y + z * z
        if (d > range * range || x * forward.x + y * forward.y + z * forward.z < -28) continue
        // A post outside the frame may still shade the road. Keep the
        // same 72 m margin as the static strips around the sun camera.
        if (frustum && !(shadows && d < (72 + radii[i]) ** 2)) {
          bounds.center.set(m[12], m[13], m[14])
          bounds.radius = radii[i]
          if (!frustum.intersectsSphere(bounds)) continue
        }
        if (active[count] !== transform) {
          mesh.setMatrixAt(count, transform)
          if (tints) mesh.setColorAt(count, tints[i])
          active[count] = transform
          first = Math.min(first, count)
          end = count + 1
        }
        count++
      }
    }
    if (end) uploadInstances(mesh, first, end)
    mesh.count = count
    mesh.visible = count > 0
  }
}
