import { DynamicDrawUsage, Vector3 } from 'three'

// Along a closed circuit a single instanced draw spans the entire lap. Keep
// the visible prefix dense and skip uploading its buffer until the set changes.
// Include props just behind the eye so their shadows can cross the road.
export function nearbyInstances(mesh, transforms, range = 240, tints) {
  const active = [],
    forward = new Vector3()
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  return camera => {
    camera.getWorldDirection(forward)
    const eye = camera.position
    let count = 0,
      changed = false
    for (let i = 0; i < transforms.length; i++) {
      const transform = transforms[i]
      const m = transform.elements
      const x = m[12] - eye.x,
        y = m[13] - eye.y,
        z = m[14] - eye.z
      if (x * x + y * y + z * z > range * range || x * forward.x + y * forward.y + z * forward.z < -28)
        continue
      if (active[count] !== transform) {
        mesh.setMatrixAt(count, transform)
        if (tints) mesh.setColorAt(count, tints[i])
        active[count] = transform
        changed = true
      }
      count++
    }
    if (changed) {
      mesh.instanceMatrix.needsUpdate = true
      if (tints) mesh.instanceColor.needsUpdate = true
    }
    mesh.count = count
    mesh.visible = count > 0
  }
}
