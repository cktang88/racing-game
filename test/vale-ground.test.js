import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { valeGround } from '../client/vale.js'
import { TRACKS } from '../shared/track.js'

for (const software of [false, true]) {
  test('Bellfort anchors its hedges and keeps both road edges clear, software=' + software, t => {
    t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
    const group = new T.Group()
    const track = TRACKS.vale
    let steps = 0
    for (const _ of valeGround(group, track, software)) steps++
    const [earth, grove] = group.children
    assert.ok(grove.geometry.index.count > 0)
    const g = earth.geometry
    assert.ok(steps > g.parameters.heightSegments, 'give input a turn between terrain rows')
    // Patch edges share the triangles on both sides when accumulating normals.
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
    // Indices are packed in patches. Check both triangles of every grid
    // square exactly once, including partial patches on the far edges.
    const offset = new Int32Array(stride * g.parameters.heightSegments).fill(-1)
    const grid = g.index.array
    assert.equal(grid.length, offset.length * 6)
    for (let k = 0; k < grid.length; k += 6) {
      const a = grid[k],
        b = a + stride + 1
      const square = a - Math.floor(a / (stride + 1))
      assert.ok(a % (stride + 1) < stride)
      assert.equal(offset[square], -1)
      offset[square] = k
      assert.ok(grid[k + 1] === b && grid[k + 2] === a + 1)
      assert.ok(grid[k + 3] === b && grid[k + 4] === b + 1 && grid[k + 5] === a + 1)
    }
    const step = software ? 6 : 4
    function surface({ x, y, z }) {
      const col = Math.floor((x - 144) / step) + stride / 2
      const row = Math.floor(z / step) + g.parameters.heightSegments / 2
      g.setDrawRange(offset[row * stride + col], 6)
      ray.ray.origin.set(x, y + 100, z)
      return ray.intersectObject(earth)[0]?.point.y
    }
    // A low shrub is a pair of crossed sprays. Check the opaque middle of
    // each against the actual terrain triangles, including the steep bank
    // behind the tournament. Use the uniform inner grid like the road below.
    const { position, uv } = leaves.attributes
    const vertex = k => new T.Vector3().fromBufferAttribute(position, k)
    const root = k => vertex(k).lerp(vertex(k + 1), 0.21)
    let shrubs = 0,
      hedgerows = 0
    const bank = new Set()
    for (let k = 0; k + 7 < position.count; k += 4) {
      if (uv.getX(k) > 0.01 || uv.getY(k) < 0.75 || uv.getY(k + 4) > 0.51) continue
      if (position.getY(k + 1) - position.getY(k) > 3.52) continue
      const a = root(k),
        b = root(k + 2)
      if (Math.abs(a.x - 144) > 660 || Math.abs(a.z) > 396) continue
      shrubs++
      const span = Math.hypot(a.x - b.x, a.z - b.z)
      if (span > step * 1.6) hedgerows++
      if (Math.abs(a.x + 487) < 20 && Math.abs(a.z - 254) < 32) {
        assert.ok(span < 5.5, 'a broad green bar above the lists')
        bank.add(Math.atan2(a.z - b.z, a.x - b.x).toFixed(1))
      }
      for (const i of [k, k + 4]) {
        for (const t of [0.25, 0.5, 0.75]) {
          const p = root(i).lerp(root(i + 2), t)
          if (!(p.y <= surface(p) + 0.01)) assert.fail('floating scrub at ' + p.toArray())
        }
      }
    }
    assert.ok(bank.size > 10, 'vary the orientation of the thicket')
    assert.ok(shrubs > 3000)
    assert.ok(hedgerows > 150, 'preserve long hedges beside level plots')
    for (const route of [{ start: 0, end: track.length, route: 0 }, ...track.cuts]) {
      for (let s = route.start; s < route.end; s += 2) {
        for (const side of [-1, 0, 1]) {
          const p = track.sample(s, side * (route.route ? 4 : 9), route.route)
          const ground = surface(p)
          assert.ok(ground < p.y, 'road clearance at ' + [s, side, route.route, ground, p.y])
        }
      }
    }
  })
}
