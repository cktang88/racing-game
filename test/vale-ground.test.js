import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { valeGround } from '../client/vale.js'
import { TRACKS } from '../shared/track.js'

for (const software of [false, true]) {
  test('Bellfort terrain stays below both road edges with a sparse horizon, software=' + software, t => {
    t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
    const group = new T.Group()
    const track = TRACKS.vale
    let steps = 0
    for (const _ of valeGround(group, track, software)) steps++
    const [earth, grove] = group.children
    assert.ok(grove.geometry.index.count > 0)
    const g = earth.geometry
    assert.ok(steps > g.parameters.heightSegments, 'give input a turn between terrain rows')
    // Row-wise normals still include the triangles on both sides of a row.
    const normals = g.attributes.normal.array.slice()
    g.computeVertexNormals()
    assert.deepEqual(normals, g.attributes.normal.array)
    const leaves = grove.geometry
    assert.equal(leaves.attributes.position.count, leaves.attributes.color.count)
    assert.equal(leaves.attributes.position.count, leaves.attributes.uv.count)
    assert.equal(leaves.index.count * 2, leaves.attributes.position.count * 3)
    assert.equal(leaves.index.array.at(-1), leaves.attributes.position.count - 3)
    assert.ok(g.index.count / 3 < (software ? 90000 : 201000))
    const ray = new T.Raycaster(undefined, new T.Vector3(0, -1, 0))
    // Restrict intersection tests to the two triangles under the sample.
    const stride = g.parameters.widthSegments
    const step = software ? 6 : 4
    for (const route of [{ start: 0, end: track.length, route: 0 }, ...track.cuts]) {
      for (let s = route.start; s < route.end; s += 2) {
        for (const side of [-1, 0, 1]) {
          const p = track.sample(s, side * (route.route ? 4 : 9), route.route)
          const col = Math.floor((p.x - 144) / step) + stride / 2
          const row = Math.floor(p.z / step) + g.parameters.heightSegments / 2
          g.setDrawRange((row * stride + col) * 6, 6)
          ray.ray.origin.set(p.x, p.y + 100, p.z)
          const [hit] = ray.intersectObject(earth)
          assert.ok(hit && hit.point.y < p.y, 'road clearance at ' + [s, side, route.route, hit?.point.y, p.y])
        }
      }
    }
  })
}
