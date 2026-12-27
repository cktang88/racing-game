import { Matrix4, Vector2, Vector3, Vector4 } from 'three'

// All dimensions are in metres. The projection includes the garage camera's
// off-centre crop. The chase shutter follows the nose of the nearest vehicle,
// independent of frame rate or packet arrival time.
export function lens() {
  const axis = new Vector3(),
    direction = new Vector3()
  const capture = {
    // Centres and outer radii of the nearest item row in view space.
    // A spherical falloff keeps the edges of spinning items legible.
    devices: Array.from({ length: 3 }, () => new Vector4(0, 0, 100, 0)),
    focusDevices(pickups, camera) {
      for (const sphere of this.devices) sphere.set(0, 0, 100, 0)
      for (const bay of pickups) {
        if (!bay.visible) continue
        const device = bay.children[0]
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
    shutter: 0,
    focusLimit: 0,
    night: 0,
    desert: 0,
    update(camera, sun, car, track, driver, calm, cars, race) {
      camera.updateMatrixWorld()
      const p = camera.projectionMatrix.elements
      this.projection.set(2 / p[0], 2 / p[5], (p[8] - 1) / p[0], (p[9] - 1) / p[5])
      this.range.set(camera.near, camera.far)
      this.night = track.id === 'nami' ? 1 : 0
      this.desert = track.id === 'caldera' ? 1 : 0
      direction.subVectors(sun.position, sun.target.position).normalize()
      this.source.copy(direction)
      direction.transformDirection(camera.matrixWorldInverse)
      const front = Math.max(0.05, -direction.z)
      this.light.set(
        (1 - p[8] + (p[0] * direction.x) / front) / 2,
        (1 - p[9] + (p[5] * direction.y) / front) / 2,
        (1 - this.night) * Math.max(0, -direction.z)
      )
      this.shutter = 0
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
      axis.set(0, 0, -1).transformDirection(car.matrixWorld).transformDirection(camera.matrixWorldInverse)
      const z = Math.max(0.45, -axis.z)
      this.vanishing.set(0.5 + (p[0] * axis.x) / (2 * z), 0.5 + (p[5] * axis.y) / (2 * z))
      if (!calm) this.shutter = Math.min(0.98, Math.max(0, driver.v - 17) * (driver.boosting ? 0.016 : 0.01))
    }
  }
  return capture
}
