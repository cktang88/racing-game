import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { batches, NEAR } from '../client/lido-batch.js'
import { TRACKS } from '../shared/track.js'

test('off-camera canopy casts on the road without drawing in the chase view', () => {
  const group = new T.Group()
  const materials = {
    shade: new T.MeshBasicMaterial({ transparent: true }),
    leaf: new T.MeshBasicMaterial({ alphaTest: 0.36 }),
    surf: new T.MeshBasicMaterial({ map: new T.Texture() })
  }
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
