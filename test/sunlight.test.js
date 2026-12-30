import { alignShadow } from '../client/sun-grid.js'
import { LIDO_SUN, CALDERA_SUN, SPIRE_SUN } from '../client/daylight.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { batches, NEAR } from '../client/lido-batch.js'
import { seasideMaterials } from '../client/lido-materials.js'
import { TRACKS } from '../shared/track.js'

test('off-camera canopy casts on the road without drawing in the chase view', t => {
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  const group = new T.Group()
  const materials = seasideMaterials(group, true)
  const { face, finish } = batches(group, materials)
  const plane = [
    [0, 0, 12],
    [1, 0, 12],
    [1, 6, 12],
    [0, 6, 12]
  ]
  face(plane, 0x7fff95, 'leaf')
  face(plane, 0x7fff95, 'leaf', null, 1, 1, NEAR)
  const update = finish(TRACKS.lido)
  const [canopy, grass] = group.children
  const lens = new T.PerspectiveCamera(55, 1, 0.12, 720)
  const sun = new T.DirectionalLight()
  sun.shadow.camera.layers.enable(1)
  const draw = enabled => update(0, 0, lens, 1, enabled)
  draw(true)
  assert.ok(canopy.visible && canopy.castShadow)
  assert.ok(canopy.layers.test(sun.shadow.camera.layers))
  assert.ok(!canopy.layers.test(lens.layers))
  assert.ok(!grass.visible && !grass.castShadow)
  const nearShade = materials.shade.opacity
  // Reject clear atlas cells, preserving a single alpha step even when
  // the sun map has reduced the strength of the projected shadow.
  assert.ok(materials.shade.alphaTest > 0 && materials.shade.alphaTest < nearShade / 255)
  draw(false)
  assert.ok(!canopy.visible)
  assert.ok(materials.shade.opacity > nearShade)
  lens.rotation.y = Math.PI
  draw(true)
  assert.ok(canopy.visible && canopy.layers.test(lens.layers))
  assert.ok(grass.visible && grass.layers.test(lens.layers))
  lens.rotation.y = 0
  lens.position.z = -135
  draw(true)
  assert.ok(!canopy.visible)
})

test('the cloud map goes around the circuit once and aligns with the daylight and glints', async () => {
  const { LIDO_SUN, LIDO_LENS: lens } = await import('../client/daylight.js')
  const [x, y, z] = LIDO_SUN
  // Full-resolution image, in pixel coordinates from the source's top left.
  const u = Math.atan2(x, -z) * lens.azimuth + lens.rotation
  const h = Math.atan2(y, Math.hypot(x, z))
  const v = 1 - lens.offset - h * lens.elevation
  assert.ok(Math.abs(u * 4096 - 578.5) < 0.5)
  assert.ok(Math.abs(v * 1408 - 888) < 0.5)
  // Three's underlying equirectangular conversion must see the same
  // bearing on the wet road and the directional light.
  assert.ok(Math.abs(u - (0.5 + Math.atan2(z, x) / (2 * Math.PI))) < 1e-6)
  assert.ok(Math.abs(lens.azimuth * 2 * Math.PI - 1) < 1e-6)
})

test('the sun follows the car in whole shadow pixels without rotating', () => {
  const sun = new T.DirectionalLight()
  const { camera, mapSize } = sun.shadow
  mapSize.set(2048, 1024)
  Object.assign(camera, { left: -24, right: 24, bottom: -15, top: 15, zoom: 1.25 })
  camera.updateProjectionMatrix()
  for (const source of [LIDO_SUN, CALDERA_SUN, SPIRE_SUN, [-32, 42, -28]]) {
    const direction = new T.Vector3(...source)
    const focus = new T.Vector3(584.315, 14.212, -311.655)
    const project = () => {
      const original = focus.clone()
      alignShadow(sun, focus, direction)
      assert.deepEqual(focus, original)
      assert.ok(sun.target.position.distanceTo(focus) < 0.016)
      assert.ok(sun.position.clone().sub(sun.target.position).distanceTo(direction) < 1e-9)
      sun.updateMatrixWorld()
      sun.target.updateMatrixWorld()
      sun.shadow.updateMatrices(sun)
      return new T.Vector3(581, 12, -309).applyMatrix4(sun.shadow.matrix)
    }
    const start = project()
    for (const step of [0.002, 0.021, 1.37]) {
      focus.x += step
      focus.y += step * 0.29
      const delta = project().sub(start)
      for (const pixels of [delta.x * mapSize.x, delta.y * mapSize.y])
        assert.ok(Math.abs(pixels - Math.round(pixels)) < 1e-6)
    }
  }
})
