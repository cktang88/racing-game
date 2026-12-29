import assert from 'node:assert/strict'
import test from 'node:test'
import { DirectionalLight, Group, PerspectiveCamera, Vector3 } from 'three'
import { TRACKS } from '../shared/track.js'
import { LIDO_SUN } from '../client/daylight.js'
import { lens } from '../client/lens.js'
import { sunlight } from '../client/lido-light.js'

test('aerial scattering keeps the real sun direction through a pan and clears on entering the studio', () => {
  const camera = new PerspectiveCamera(58, 1.8, 0.12, 720)
  const car = new Group()
  const sun = new DirectionalLight()
  sun.position.fromArray(LIDO_SUN)
  const lensData = lens()
  const driver = { v: 0 }
  function sample(track) {
    lensData.update(camera, sun, car, track, driver, true, [car], { cars: [driver] })
    return lensData.scatter
  }
  const sunward = new Vector3().fromArray(LIDO_SUN).normalize()
  for (let i = 0; i < 12; i++) {
    camera.rotation.y = (i * Math.PI) / 6
    const s = sample(TRACKS.lido)
    const world = new Vector3(s.x, s.y, s.z).transformDirection(camera.matrixWorld)
    assert.ok(sunward.distanceTo(world) < 1e-6)
    assert.ok(s.w > 0)
  }
  assert.ok(sample(TRACKS.spire).w < sample(TRACKS.delta).w)
  assert.equal(sample(TRACKS.nami).w, 0)
  sample(TRACKS.vale)
  lensData.update(camera, sun, null, TRACKS.vale)
  assert.equal(lensData.scatter.w, 0)
})

test('the inland shadow bake reaches both shoulders through every sector', () => {
  for (const track of [TRACKS.delta, TRACKS.vale]) {
    const field = sunlight(LIDO_SUN, track.id)
    for (let s = 0; s < track.length; s += 32) {
      for (const offset of [-12, 12]) {
        const p = track.sample(s, offset)
        const [x, y, z] = LIDO_SUN.map((v, i) => v * 0.8 + [p.x, p.y, p.z][i])
        const rect = [x - 8, y - 7, z, x + 8, y - 7, z, x + 8, y + 7, z, x - 8, y + 7, z]
        field.draw(rect, [0, 1, 2, 0, 2, 3], 6)
        assert.ok(field.cover(p.x, p.y, p.z) > 0.85, track.id + ' at ' + s)
      }
    }
  }
})
