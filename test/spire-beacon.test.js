import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { stationBeacon } from '../client/spire-beacon.js'

test('Spire sweeps the lantern through the second flock and restores it on a seek', () => {
  const group = new T.Group()
  const lamp = new T.MeshBasicMaterial({ color: new T.Color(3, 2.3, 1.8) })
  const steady = lamp.color.clone()
  const track = TRACKS.spire
  const origin = new T.Vector3().copy(track.sample(3240, 35))
  origin.y += 21
  const camera = new T.PerspectiveCamera()
  camera.position.copy(track.sample(3138))
  const render = stationBeacon(group, track, lamp, origin)
  const shaft = group.getObjectByName('Spire · lantern sweep')
  const halo = group.getObjectByName('Spire · Fresnel glow')
  assert.equal(group.children.length, 2)
  for (const mesh of [shaft, halo]) {
    assert.equal(mesh.visible, false)
    assert.equal(mesh.material.depthTest, true)
    assert.equal(mesh.material.depthWrite, false)
  }
  const seek = age => render('condors', 3170, 1, age, camera)
  seek(0.5)
  const rising = shaft.quaternion.clone()
  const glow = halo.material.opacity
  seek(1.24)
  assert.ok(shaft.visible && halo.visible)
  assert.ok(lamp.color.r > steady.r && halo.material.opacity > glow)
  const axis = new T.Vector3(1, 0, 0).applyQuaternion(shaft.quaternion)
  const bearing = camera.position.clone().sub(origin).setY(0).normalize()
  assert.ok(axis.dot(bearing) > 0.99)
  seek(1.9)
  assert.ok(shaft.quaternion.angleTo(rising) > 1)
  seek(0.5)
  assert.ok(shaft.quaternion.equals(rising))
  for (const args of [[null], ['condors', 2425, 1, 1.24], ['condors', 3170, 1, 3]]) {
    seek(1.24)
    render(args[0], args[1], args[2], args[3], camera)
    assert.ok(!shaft.visible && !halo.visible)
    assert.deepEqual(lamp.color, steady)
  }
  camera.position.copy(track.sample(30))
  seek(1.24)
  assert.ok(!shaft.visible && !halo.visible)
})
