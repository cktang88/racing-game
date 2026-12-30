import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { villageBatch } from '../client/hamlet.js'
import { citadel, citadelSteps } from '../client/citadel.js'
import { TRACKS } from '../shared/track.js'

test('Bellfort keeps arrow loops dark and batches rubble with the village foundations', t => {
  t.mock.method(T.TextureLoader.prototype, 'load', url => {
    const texture = new T.Texture()
    texture.name = url
    return texture
  })
  const track = TRACKS.vale
  for (const software of [true, false]) {
    const group = new T.Group()
    const b = villageBatch(group, software)
    if (software) citadel(group, track, software, b)
    else {
      let steps = 0
      for (const _ of citadelSteps(group, track, software, b)) steps++
      assert.ok(steps >= 20, 'break the fortress into sections before batching')
    }
    b.finish(track)
    const walls = group.children.filter(m => m.name.includes('· masonry '))
    assert.ok(walls.length)
    assert.equal(new Set(walls.map(m => m.material)).size, 1)
    const material = walls[0].material
    assert.match(material.map.name, /rubble\.webp/)
    if (software) assert.equal(material.normalMap, null)
    else assert.match(material.normalMap.name, /rubble-normal\.webp/)
    assert.ok(walls.every(mesh => mesh.castShadow))
    assert.ok(!group.children.some(mesh => mesh.name.includes('· glass ')))
    // Eroded parapets and their deepened supports must still clear a car
    // moving along either edge of the bridge or through the gate.
    const ray = new T.Raycaster(undefined, new T.Vector3(0, 1, 0), 0, 4)
    for (const s of [946, 970, 1010, 1024, 1040, 1460]) {
      for (const lane of [-9, 0, 9]) {
        const { x, y, z } = track.sample(s, lane)
        ray.ray.origin.set(x, y + 0.18, z)
        assert.equal(
          ray.intersectObjects(group.children, false).length,
          0,
          'clearance at ' + s + 'm, lane ' + lane
        )
      }
    }
    // The drawbridge climbs and turns between the sockets and the gate.
    // Both sockets should clear the shoulder and receive the bottom stay.
    const trim = group.children.filter(m => m.name.includes('· trim '))
    for (const side of [-1, 1]) {
      const shoulder = track.sample(1013.6, side * 9.61)
      ray.ray.origin.set(shoulder.x, shoulder.y, shoulder.z)
      assert.equal(ray.intersectObjects(group.children, false).length, 0)
      const height = (s, lane) => {
        const p = track.sample(s, side * lane)
        ray.ray.origin.set(p.x, p.y, p.z)
        return ray.intersectObjects(trim, false)[0]?.distance
      }
      const socket = height(1013.6, 10.25)
      assert.ok(socket >= 0.99 && socket <= 1.26, 'iron socket on side ' + side)
      const stay = height(1014.8, 10.62)
      assert.ok(stay > 1.3 && stay < 1.8, 'drawbridge stay on side ' + side)
    }
  }
})
