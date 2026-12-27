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
