import { MathUtils, Matrix4, Vector3 } from 'three'

// Distances in metres. The wheels and the rear wing have deliberately
// tighter shots. Use the projection to zoom rather than crossing the car.
const presets = {
  hero: [-0.973, 6.748, 1.457, 0.828, 0, 0],
  nose: [-2.393, 6.684, 1.251, 0.756, 0, -0.15],
  side: [-Math.PI / 2, 6.743, 1.02, 0.795, 0, 0],
  aero: [0.12, 4.25, 1.24, 0.88, 0, 1.12],
  wheel: [1.201, 3.758, 0.784, 0.568, 0.718, 1.252],
  roof: [0, 0.685, 4.127, 0.623, 0, 0]
}
export const angles = Object.keys(presets)
// The hover intake is horizontal and sits outside the rear haunch.
const fanLens = [1.13, 2.24, 3.32, 0.712, 1.14, 1.41]
const { clamp, lerp, smoothstep } = MathUtils

// Reuse the measured outline for the life of a build. Boxes spanning the
// whole car waste space around the windscreen and the nose on a 3/4 view.
// Twenty short sections keep that tighter silhouette while moving the lens.
const forms = new WeakMap()
export function carOutline(car) {
  if (forms.has(car)) return forms.get(car)
  const bins = new Map()
  const local = new Matrix4(),
    p = new Vector3()
  car.updateWorldMatrix(true, true)
  const inverse = car.matrixWorld.clone().invert()
  car.traverseVisible(node => {
    if (!node.isMesh || node.material.transparent) return
    const positions = node.geometry.attributes.position
    local.multiplyMatrices(inverse, node.matrixWorld)
    for (let i = 0; i < positions.count; i++) {
      p.fromBufferAttribute(positions, i).applyMatrix4(local)
      const k = Math.floor(p.z * 4)
      let bin = bins.get(k)
      if (!bin)
        bins.set(k, (bin = { width: 0, top: -Infinity, bottom: Infinity, front: Infinity, back: -Infinity }))
      bin.width = Math.max(bin.width, Math.abs(p.x))
      bin.top = Math.max(bin.top, p.y)
      bin.bottom = Math.min(bin.bottom, p.y)
      bin.front = Math.min(bin.front, p.z)
      bin.back = Math.max(bin.back, p.z)
    }
  })
  const points = []
  for (const { width, top, bottom, front, back } of bins.values())
    for (const x of [-width, width])
      for (const y of [top + 0.036, bottom - 0.036])
        for (const z of [front, back]) points.push(new Vector3(x, y, z))
  forms.set(car, points)
  return points
}

export function bayLayout(w, h, full = false) {
  const tall = w / h < 0.98
  if (full) return { cx: 0.5, cy: 0.5, width: 0.88, heightLimit: 0.758 }
  if (tall) return { cx: 0.5, cy: 0.212, width: 0.92, heightLimit: 0.25 }
  // Keep the same control width as --bay-panel in garage.css.
  const panel = clamp(Math.min(550, Math.max(300, 0.34 * w)) / w, 0.27, 0.43)
  return { cx: (1 + panel) * 0.5, cy: 0.415, width: 1 - panel - 0.062, heightLimit: 0.53 }
}
export function bayPose({ view = 'hero', zoom = 1, angle = 0, lift = 0, full = false }, w, h, hover = false) {
  const [yaw, d, height, y, x, z] = hover && view === 'wheel' ? fanLens : presets[view] || presets.hero
  const close = view === 'wheel' || view === 'aero'
  // Keep a pivot on the chosen part. Pull it back to the centre when
  // looking at the opposite side of the car.
  const amount = smoothstep(Math.cos(angle), -0.9, 0.84)
  const pivotX = x * amount,
    pivotZ = z * amount
  const a = yaw + angle
  const roof = view === 'roof'
  const pitch = hover && !close && !roof ? (view === 'side' ? 1.25 : 1.68) : 0
  const elevation = clamp(height + lift + pitch, roof ? 3.79 : 0.26, 4.14)
  const layout = bayLayout(w, h, full)
  return {
    yaw: a,
    distance: d,
    height: elevation,
    x: pivotX,
    y,
    z: pivotZ,
    weight: close ? 0 : 1,
    scale: clamp(zoom, 0.89, 2.65),
    minWidth: close ? (view === 'aero' ? 4.487 : hover ? 2.5 : 2.877) : roof ? 3.4 : 4.16,
    ...layout
  }
}

const v = new Vector3()
export function aimBay(camera, pose, outline, w, h) {
  const { yaw, distance, height, x, y, z, weight, scale, minWidth, width, heightLimit, cx, cy } = pose
  const px = x + Math.sin(yaw) * distance,
    pz = z + Math.cos(yaw) * distance
  // Check the interpolated path too. A wheel-to-roof move must clear the
  // outer light strips before the lens can climb above the rear wing.
  const radius = Math.hypot(px, pz)
  const floor = lerp(4.01, 0.26, smoothstep(radius, 2.795, 3.382))
  const ceiling = lerp(4.14, 3.29, smoothstep(radius, 3.43, 4.146))
  camera.position.set(px, clamp(height, floor, ceiling), pz)
  camera.lookAt(x, y, z)
  camera.updateMatrixWorld()
  let l = Infinity,
    r = -Infinity,
    b = Infinity,
    t = -Infinity,
    far = 0
  for (const p of outline) {
    v.copy(p).applyMatrix4(camera.matrixWorldInverse)
    // The selected part may be closer than the near shoulder of the wing
    // during a close-up. Keep that point from taking over the whole lens.
    const zEye = Math.max(-v.z, 1.275)
    const u = v.x / zEye,
      j = v.y / zEye
    l = Math.min(l, u)
    r = Math.max(r, u)
    b = Math.min(b, j)
    t = Math.max(t, j)
    far = Math.max(far, -v.z)
  }
  const aspect = w / h
  const min = minWidth / Math.hypot(distance, camera.position.y - y)
  const fit = Math.max(min / (width * aspect), (r - l) / (width * aspect), (t - b) / heightLimit)
  const halfTan = lerp(Math.max(min / (width * aspect), 0.52), fit, weight) * 0.5
  const desiredX = ((l + r) * weight) / (4 * halfTan * aspect)
  const desiredY = ((b + t) * weight) / (4 * halfTan)
  camera.fov = (2 * Math.atan(halfTan / scale) * 180) / Math.PI
  camera.setViewOffset(w, h, (0.5 - cx + desiredX * scale) * w, (0.5 - cy - desiredY * scale) * h, w, h)
  return far
}

// Smooth camera cuts through polar coordinates so opposite views never
// take the shortcut through the cabin. Direct input stays under the finger.
export function bayCamera() {
  let pose
  return function aim(camera, car, controls, w, h, dt, instant) {
    const target = bayPose(controls, w, h, car.userData.wheels?.length === 0)
    let moving = false
    if (!pose || instant) pose = target
    else {
      target.yaw = pose.yaw + Math.atan2(Math.sin(target.yaw - pose.yaw), Math.cos(target.yaw - pose.yaw))
      const u = 1 - Math.exp(-15 * Math.min(dt, 0.09))
      for (const k of Object.keys(pose)) {
        const done = Math.abs(pose[k] - target[k]) < 0.0008
        pose[k] = done ? target[k] : lerp(pose[k], target[k], u)
        moving ||= !done
      }
    }
    const far = aimBay(camera, pose, carOutline(car), w, h)
    return { moving, far }
  }
}
