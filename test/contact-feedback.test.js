import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { impactParticles } from '../client/impact-particles.js'
import { createRace, DT, predictCar } from '../shared/sim.js'
import { EDGE } from '../shared/contacts.js'
import { TRACKS } from '../shared/track.js'

function driver(track, power = 'aegis') {
  return createRace([{ id: 'me', model: 'pack', power }], track, 'sport', 0, false).cars[0]
}

test('the sustained wall cue uses the drag condition, excludes ramp rubs and clears on release', () => {
  for (const side of [-1, 1]) {
    for (const [railTime, steer, expected] of [
      [0.32, side, side],
      [0.22, side, 0],
      [0.32, -side, 0]
    ]) {
      const c = driver('lido')
      Object.assign(c, { s: 30, x: side * (EDGE - 0.35), v: 45, railTime, scrape: side * 0.5 })
      predictCar(c, { gas: true, steer }, DT, { obstacles: [] })
      assert.equal(c.grind, expected)
      predictCar(c, { gas: true, steer: -side }, DT, { obstacles: [] })
      assert.equal(c.grind, 0)
    }
  }
})

test('grinding throws sparks between rail impulses on the contact side at 30, 60 and 120 Hz', () => {
  for (const side of [-1, 1])
    for (const hz of [30, 60, 120]) {
      const scene = new T.Scene(),
        model = new T.Group(),
        camera = new T.PerspectiveCamera()
      camera.position.set(0, 3, 9)
      const fx = impactParticles(scene, { emit() {} }, { emit() {} })
      const c = Object.assign(driver('lido'), { v: 36, grind: side, scrape: 0 })
      const sparks = scene.getObjectByName('Contact sparks')
      for (let i = 0; i < hz / 10; i++) {
        fx.tick(c, model, 1 / hz)
        fx.render(1 / hz, camera)
      }
      assert.equal(sparks.count, 26)
      for (let i = 0; i < sparks.count; i++) assert.ok(side * sparks.instanceMatrix.array[i * 16 + 12] > 0)
      c.grind = 0
      for (let i = 0; i < hz / 2; i++) fx.render(1 / hz, camera)
      assert.equal(sparks.visible, false)
    }
})

test('surface warning covers dirt, water and mine gravel only when the tyres pay the penalty', () => {
  for (const id of ['lido', 'nami', 'spire']) {
    for (const power of ['trail', 'aegis']) {
      const c = driver(id, power)
      const { s, x } = id === 'spire' ? { s: TRACKS.spire.gravel[0] + 5, x: 0 } : TRACKS[id].dirt[0]
      Object.assign(c, { s, x, v: 40 })
      predictCar(c, { gas: true }, DT, { obstacles: [] })
      assert.equal(c.rough, power !== 'trail', id)
      c.air = 0.5
      predictCar(c, { gas: true }, DT, { obstacles: [] })
      assert.equal(c.rough, false)
    }
  }
})
