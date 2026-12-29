import { Matrix4, Vector2, Vector3, Vector4 } from 'three'

// All dimensions are in metres. The projection includes the garage camera's
// off-centre crop. The chase shutter follows the velocity of the driver,
// independent of frame rate or packet arrival time.
export function lens() {
  const axis = new Vector3(),
    direction = new Vector3()
  const outward = new Vector3()
  const relevance = new Float32Array(4)
  const capture = {
    // In one pan only a few wheel faces span enough pixels to resolve their
    // spokes. Pick the four most exposed using projected area and angle.
    hubs: Array.from({ length: 4 }, () => new Vector4(0, 0, 100, 0)),
    spin: Array.from({ length: 4 }, () => new Vector4(0, 0, 0, 0)),
    wheels(camera, cars) {
      relevance.fill(0)
      for (const h of this.hubs) h.set(0, 0, 100, 0)
      for (const model of cars) {
        if (!model.visible || !model.userData.wheels?.length) continue
        for (const wheel of model.userData.wheels) {
          const { radius, omega, opposite } = wheel.userData
          if (!(omega > 28)) continue
          axis.copy(wheel.position).applyMatrix4(model.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
          if (axis.z > -0.5 || axis.z < -25) continue
          const p = camera.projectionMatrix.elements
          if ((Math.abs(axis.x) - radius) * p[0] > -axis.z || (Math.abs(axis.y) - radius) * p[5] > -axis.z)
            continue
          const { y } = wheel.rotation
          outward
            .set(Math.cos(y), 0, -Math.sin(y))
            .transformDirection(model.matrixWorld)
            .transformDirection(camera.matrixWorldInverse)
          if (opposite && outward.dot(axis) > 0) axis.addScaledVector(outward, -opposite)
          const distance = axis.length()
          const cosine = -outward.dot(axis) / distance
          if ((opposite ? Math.abs(cosine) : cosine * Math.sign(wheel.position.x)) < 0.13) continue
          const score = (Math.abs(cosine) * radius * radius) / (axis.z * axis.z)
          let slot = 0
          for (let i = 1; i < 4; i++) if (relevance[i] < relevance[slot]) slot = i
          if (score <= relevance[slot]) continue
          relevance[slot] = score
          this.hubs[slot].set(axis.x, axis.y, axis.z, radius)
          this.spin[slot].set(outward.x, outward.y, outward.z, Math.min(0.54, (omega - 28) * 0.0045))
        }
      }
    },
    // Centres and outer radii of the nearest item row in view space.
    // A spherical falloff keeps the edges of spinning items legible.
    devices: Array.from({ length: 3 }, () => new Vector4(0, 0, 100, 0)),
    focusDevices(pickups, camera) {
      for (const sphere of this.devices) sphere.set(0, 0, 100, 0)
      for (const bay of pickups) {
        if (!bay.visible) continue
        const device = bay.children[0]
        if (!device.visible) continue
        axis.copy(bay.position)
        axis.y += device.position.y
        axis.applyMatrix4(camera.matrixWorldInverse)
        if (axis.z >= 0 || axis.z < -38) continue
        let farthest = this.devices[0]
        for (const s of this.devices) {
          if (!s.w) {
            farthest = s
            break
          }
          if (s.z < farthest.z) farthest = s
        }
        if (farthest.w && farthest.z > axis.z) continue
        farthest.set(axis.x, axis.y, axis.z, 1.53 * device.scale.x)
      }
    },
    // The bottom row carries relative speed instead of homogeneous w.
    // This is an affine transform only. Never do a perspective divide.
    rivalFromView: Array.from({ length: 7 }, () => new Matrix4().makeTranslation(0, 0, 1000)),
    carFromView: new Matrix4(),
    projection: new Vector4(),
    range: new Vector2(),
    vanishing: new Vector2(),
    light: new Vector3(),
    source: new Vector3(),
    scatter: new Vector4(),
    shutter: 0,
    focusLimit: 0,
    night: 0,
    desert: 0,
    update(camera, sun, car, track, driver, calm, cars, race, rig) {
      camera.updateMatrixWorld()
      const p = camera.projectionMatrix.elements
      this.projection.set(2 / p[0], 2 / p[5], (p[8] - 1) / p[0], (p[9] - 1) / p[5])
      this.range.set(camera.near, camera.far)
      this.night = track.id === 'nami' ? 1 : 0
      this.desert = track.id === 'caldera' ? 1 : 0
      direction.subVectors(sun.position, sun.target.position).normalize()
      this.source.copy(direction)
      direction.transformDirection(camera.matrixWorldInverse)
      // World sunlight in camera space. Preserve the signed direction
      // even when the sun leaves the projection. The sunset panorama
      // already has strong haze. Keep sea stacks dark against the sun.
      const haze = track.id === 'spire' ? 0.035 : track.id === 'lido' ? 0.14 : 0.15
      this.scatter.set(direction.x, direction.y, direction.z, driver && !this.night ? haze : 0)
      const front = Math.max(0.05, -direction.z)
      this.light.set(
        (1 - p[8] + (p[0] * direction.x) / front) / 2,
        (1 - p[9] + (p[5] * direction.y) / front) / 2,
        (1 - this.night) * Math.max(0, -direction.z)
      )
      this.shutter = 0
      for (const hub of this.hubs) hub.w = 0
      if (!driver || !car) return
      car.updateWorldMatrix(true, false)
      this.carFromView.copy(car.matrixWorld).invert().multiply(camera.matrixWorld)
      let index = 0
      for (let i = 0; i < cars.length; i++) {
        const rival = cars[i]
        if (rival === car) continue
        if (!rival.visible) continue
        rival.updateWorldMatrix(true, false)
        const slot = this.rivalFromView[index++]
        slot.copy(rival.matrixWorld).invert().multiply(camera.matrixWorld)
        slot.elements[15] = Math.min(1, Math.abs(driver.v - race.cars[i].v) / Math.max(1, driver.v))
      }
      while (index < 7) this.rivalFromView[index++].makeTranslation(0, 0, 1000)
      // During countersteer the body can point across the path of
      // travel. Use the road tangent and lateral velocity for the
      // projection, plus the vertical speed relative to the grade.
      const { roadHeading, roadPitch } = car.userData
      const thrust = rig?.thrust ?? (driver.boosting ? 1 : 0)
      if (!calm && roadHeading !== undefined && roadPitch !== undefined && driver.v > 1) {
        const right = Math.cos(roadHeading),
          forward = Math.sin(roadHeading),
          along = driver.v * Math.cos(roadPitch),
          rise = rig?.verticalSpeed ?? driver.vy ?? 0,
          drift = rig?.lateralSpeed ?? driver.vx ?? 0
        axis.set(
          forward * along + right * drift,
          driver.v * Math.sin(roadPitch) + rise,
          -right * along + forward * drift
        )
      } else axis.set(0, 0, -1).transformDirection(car.matrixWorld)
      axis.transformDirection(camera.matrixWorldInverse)
      const z = Math.max(0.45, -axis.z)
      this.vanishing.set(0.5 + (p[0] * axis.x) / (2 * z), 0.5 + (p[5] * axis.y) / (2 * z))
      if (!calm)
        this.shutter = Math.min(
          0.98,
          Math.max(0, (rig?.forwardSpeed ?? driver.v) - 17) * (0.01 + 0.006 * thrust)
        )
      if (this.shutter > 0.01) this.wheels(camera, cars)
    }
  }
  return capture
}
