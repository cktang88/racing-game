import { Frustum, Matrix4 } from 'three'

// All tyre and impact pools use world space. Test the live camera once
// per frame, including a replay's shifted lens and either depth convention.
export function particleView() {
  const frustum = new Frustum()
  const clip = new Matrix4()
  function outside(point, radius) {
    // Near plane first for wakes left behind the camera. Return the
    // separating plane so strips can reject only matching endpoint pairs.
    for (let i = 5; i >= 0; i--) {
      if (frustum.planes[i].distanceToPoint(point) < -radius - 0.04) return i + 1
    }
    return 0
  }
  return camera => {
    if (!camera?.isPerspectiveCamera) return
    camera.updateMatrixWorld()
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(clip, camera.coordinateSystem, camera.reversedDepth)
    return outside
  }
}
