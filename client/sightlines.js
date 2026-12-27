import { Vector3 } from 'three'

// Direction boards are instanced and many face across the road. Project
// their actual corners instead of guessing a radius from distance to the car.
// Retain four vertices and a reusable screen box per board.
export function sightlines() {
  const boards = []
  const position = new Vector3()
  function mark(matrix, width = 1, height = 1, y = 0, z = 0) {
    const corners = []
    for (const side of [-0.5, 0.5])
      for (const edge of [-0.5, 0.5])
        corners.push(new Vector3(side * width, y + edge * height, z).applyMatrix4(matrix))
    const center = new Vector3(0, y, z).applyMatrix4(matrix)
    boards.push({ center, corners, box: {} })
  }
  function reserve(camera, occupied, width, height) {
    for (const { center, corners, box } of boards) {
      if (center.distanceToSquared(camera.position) > 158 ** 2) continue
      position.copy(center).applyMatrix4(camera.matrixWorldInverse)
      if (position.z > -1) continue
      let left = Infinity,
        right = -Infinity,
        top = Infinity,
        bottom = -Infinity
      for (const corner of corners) {
        position.copy(corner).project(camera)
        if (position.z > 1 || position.z < -1) continue
        const x = (position.x + 1) * width * 0.5
        const y = (1 - position.y) * height * 0.5
        left = Math.min(left, x)
        right = Math.max(right, x)
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
      }
      if (right < 0 || left > width || top > height || bottom < 0 || right - left < 6) continue
      box.x = (right + left) * 0.5
      box.y = (bottom + top) * 0.5
      box.w = (right - left) * 0.5
      box.h = (bottom - top) * 0.5
      occupied.push(box)
    }
  }
  return { mark, reserve }
}
