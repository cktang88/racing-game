import { Vector3 } from 'three'

const right = new Vector3()
const up = new Vector3()

function correction(value, step) {
  return Math.round(value / step) * step - value
}

// Follow the car in whole shadow texels in the plane perpendicular to
// sunlight. Moving the target and source together leaves the sky aligned.
export function alignShadow(sun, focus, direction) {
  const { camera, mapSize } = sun.shadow
  const dx = (camera.right - camera.left) / (mapSize.x * camera.zoom)
  const dy = (camera.top - camera.bottom) / (mapSize.y * camera.zoom)
  right.crossVectors(camera.up, direction).normalize()
  up.crossVectors(direction, right).normalize()
  sun.target.position
    .copy(focus)
    .addScaledVector(right, correction(focus.dot(right), dx))
    .addScaledVector(up, correction(focus.dot(up), dy))
  sun.position.addVectors(direction, sun.target.position)
}
