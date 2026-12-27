import { aimBay, carOutline } from './bay-camera.js'

// Local frame at three distinct landmarks. Use the same station for the
// reflection probe so polished paint picks up the right surroundings.
export const paddockSpots = {
  lido: { s: 626, lane: 0, height: 1.41, yaw: -0.77 },
  caldera: { s: 1724, lane: 0, height: 1.39, yaw: 0.927 },
  nami: { s: 1135, lane: 0, height: 1.39, yaw: 0.927 }
}

// Shared by the title screen and starting grid. Fit a three-quarter view
// of the actual build between the controls, including roof and wing options.
export function aimPaddock(camera, car, spot, t, w, h) {
  const tall = w / h <= 0.98
  const pose = {
    yaw: spot.yaw + 0.064 * Math.sin(t * 0.26),
    distance: 6.85,
    height: spot.height + 0.075 * Math.sin(t * 0.5),
    x: 0,
    y: 0.76,
    z: 0,
    weight: 1,
    scale: 1,
    minWidth: 0,
    cx: tall ? 0.5 : 0.692,
    cy: tall ? 0.391 : 0.523,
    width: tall ? 0.94 : 0.551,
    heightLimit: tall ? 0.259 : 0.504
  }
  aimBay(camera, pose, carOutline(car), w, h)
  // The outline is car-local even on sloping and banked start straights.
  camera.position.applyQuaternion(car.quaternion).add(car.position)
  camera.quaternion.premultiply(car.quaternion)
  camera.updateMatrixWorld()
}
