import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { aimPaddock, paddockSpots } from '../client/paddock-camera.js'
import { carOutline } from '../client/bay-camera.js'
import { createCar } from '../client/car.js'
import { AERO, CHASSIS } from '../shared/styles.js'
import { MODELS } from '../shared/models.js'
import { TRACKS } from '../shared/track.js'

const noop = new Proxy({}, { get: () => () => noop })
globalThis.document = { createElement: () => ({ getContext: () => noop }) }
globalThis.Path2D = class {}

// Include tall builds, the narrowest menus and both extremes of the orbit.
// Project the local outline through the actual grid rotation at each venue.
test('every paddock camera clears the logo, race choices and driver setup', () => {
  const camera = new PerspectiveCamera(50, 1, 0.12, 720)
  const p = new Vector3()
  for (const model of MODELS)
    for (const chassis of Object.keys(CHASSIS))
      for (const aero of Object.keys(AERO)) {
        const car = createCar('#fac122', true, model, chassis, aero)
        car.userData.update(0, 0, 0, false, false)
        for (const track of Object.values(TRACKS)) {
          const spot = paddockSpots[track.id]
          const loc = track.sample(spot.s, spot.lane)
          car.rotation.set(loc.pitch, -loc.heading, 0, 'YXZ')
          car.position.set(loc.x, loc.y + 0.03, loc.z)
          car.updateMatrixWorld()
          for (const [w, h] of [
            [320, 568],
            [390, 844],
            [768, 1024],
            [568, 320],
            [1024, 770],
            [1280, 720],
            [3440, 1440]
          ]) {
            for (const t of [0, 6, 18]) {
              aimPaddock(camera, car, spot, t, w, h)
              for (const v of carOutline(car)) {
                p.copy(v).applyMatrix4(car.matrixWorld).project(camera)
                const x = (1 + p.x) * 0.5,
                  y = (1 - p.y) * 0.5
                const inside =
                  w / h <= 0.98
                    ? x > 0.02 && x < 0.98 && y > 0.26 && y < 0.528
                    : x > 0.416 && x < 0.97 && y > 0.26 && y < 0.78
                if (!inside || !(Math.abs(p.z) < 1))
                  assert.fail([track.id, model, chassis, aero, w, h, t, x, y, p.z].join(' '))
              }
            }
          }
        }
        car.userData.dispose()
      }
})
