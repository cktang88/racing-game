import { VisibleGroup } from './visible-group.js'
import { wheelSight } from './wheel-sight.js'

// A stable road transform owns the simulation, shields, airborne contact,
// and light maps through both live racing and replay. Only one model is in
// the scene at any time. Keep the other detached from renderer traversals.
export function tracksideCar(compact, close = null) {
  const car = new VisibleGroup()
  const data = car.userData
  let active = compact,
    screen
  const base = compact.userData
  base.batchLamps()
  car.add(compact)
  data.rideHeight = base.rideHeight
  data.chassis = base.chassis
  data.polished = [...base.polished]
  function link() {
    const { cabin, wheels, shadow, update, updateLinkage } = active.userData
    Object.assign(data, { cabin, wheels, shadow, update, updateLinkage })
    data.screenWheels = active === close ? screen : undefined
  }
  link()
  data.equip = model => {
    close = model
    close.userData.batchLamps()
    screen = wheelSight(car, model.userData)
    data.polished.push(...model.userData.polished)
  }
  if (close) data.equip(close)
  // The detached body still needs its shaders before it is swapped in.
  Object.defineProperty(data, 'spares', { get: () => [active === close ? compact : close] })

  data.project = (pixels, subject, promoted, priority = true, resolved = Infinity) => {
    const next = close && (subject || promoted) ? close : compact
    if (next !== active) {
      const before = active.userData,
        after = next.userData
      for (let i = 0; i < after.wheels.length; i++)
        after.wheels[i].userData.angle = before.wheels[i].userData.angle
      Object.assign(after.motion, before.motion)
      after.shadow.visible = before.shadow.visible
      after.shadow.position.y = before.shadow.position.y
      car.remove(active)
      active = next
      car.add(active)
      link()
    }
    // A crowded close pack can reuse shortened index lists without
    // losing the full running gear, lighting, finish or moving parts.
    const data = active.userData
    // While the close model is still loading, its compact stand-in
    // always uses the tighter cutoffs on the subject and nearby rivals.
    const waiting = active === compact && (subject || promoted)
    data.project?.(subject ? resolved : pixels, priority || waiting)
    // A 134 mm plate projects to less than two pixels here. Keep full
    // wraps and lights, then restore fine print before a close pass.
    if (data.plate) data.plate.visible = subject || pixels >= (data.plate.visible ? 12 : 14)
    if (data.doorMarks)
      for (const mark of data.doorMarks) mark.visible = subject || pixels >= (mark.visible ? 9 : 11)
  }
  data.resetDetail = () => {
    // A seek or director cut should look the same whichever car the
    // previous camera happened to follow. Start both hysteresis bands
    // at their normal initial values without changing wheel positions.
    data.preferred = data.primary = false
    compact.userData.project?.(36)
    close?.userData.project?.(Infinity)
  }
  data.dispose = () => {
    compact.userData.dispose()
    close?.userData.dispose()
  }
  return car
}

// Give the nearest cars first access to dense meshes. In a close pack,
// rank affects only the index threshold, never the glass or finish.
// A wheel-to-wheel pass earns full indices regardless of rank.
export function focusTraffic(cars, subject, camera, focalLength, quality, scale) {
  const low = quality === 'speed' || scale < 0.7
  const view = camera.matrixWorldInverse.elements,
    clip = camera.projectionMatrix.elements
  // Only the best one or two scores receive priority. Strict comparisons
  // preserve grid order on a tie, even when the camera changes drivers.
  let first,
    second,
    best = 0,
    runnerUp = 0
  for (const car of cars) {
    const data = car.userData
    data.close = false
    if (!car.visible || car === subject) continue
    const { x, y, z } = car.position
    const distance = -(view[2] * x + view[6] * y + view[10] * z + view[14])
    const px = focalLength / Math.max(1, distance - 2.4)
    data.pixels = px
    const side = Math.abs(view[0] * x + view[4] * y + view[8] * z + view[12])
    // Keep the incumbent while overtaking. Judge the size at the
    // bumper, including a margin for the front wheel and tip of the wing.
    if (data.preferred ? px < (low ? 39 : 31) : px < (low ? 52 : 41)) continue
    if ((side - 2) * clip[0] > distance + 2) continue
    const score = (data.primary ? 1.38 : 1) / (Math.max(1, distance - 1.45) * (1 + 0.045 * side))
    data.close = px >= (data.preferred ? (low ? 42 : 34) : 57)
    if (score > best) {
      second = first
      runnerUp = best
      first = data
      best = score
    } else if (score > runnerUp) {
      second = data
      runnerUp = score
    }
  }
  for (const car of cars) {
    const data = car.userData
    data.primary = data === first || (quality === 'ultra' && data === second)
    data.close ||= data.primary
    data.preferred = data.close
    if (!car.visible) continue
    // At small drawing sizes the chase camera resolves less than one
    // pixel across the 6 mm error tolerance of the close index set.
    // Keep the full shell, paint, wheels and animation on the followed
    // car, only changing the triangulation. Ultra keeps every index.
    const mine = car === subject
    let resolved = Infinity
    if (mine && quality !== 'ultra') {
      const { x, y, z } = car.position
      const depth = -(view[2] * x + view[6] * y + view[10] * z + view[14])
      resolved = focalLength / Math.max(1, depth - 2.4)
    }
    // Small frames can use the compact rival's shorter index list
    // right up to its promotion. Keep normal and Ultra cutoffs intact.
    const priority = data.primary || (!low && !mine && !data.close)
    data.project(data.pixels, mine, data.close, priority, resolved)
  }
}
