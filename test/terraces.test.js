import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { finishBuild } from '../client/build-steps.js'
import { campagna } from '../client/delta.js'
import { valeGround } from '../client/vale.js'
import { TRACKS, HALF_WIDTH, CUT_WIDTH } from '../shared/track.js'

function inspect(track, group, soil, spans, software) {
  const layers = group.children.filter(m => /· (footpaths|verges)$/.test(m.name))
  assert.equal(layers.length, 2)
  const cost = layers.reduce((n, m) => n + m.geometry.index.count / 3, 0)
  assert.ok(cost < track.length * (software ? 14 : 20), cost + ' triangles')
  for (const layer of layers) {
    const attr = layer.geometry.attributes
    assert.equal(attr.position.count, attr.uv.count)
    assert.ok(attr.position.array.every(Number.isFinite))
    assert.ok(attr.normal.array.every(Number.isFinite))
  }
  for (let s = 0; s < track.length; s += 2) {
    const cut = track.branch(s)
    const raised = spans.some(([a, b]) => s >= a && s <= b)
    const landing = spans.some(([a, b]) => s > a - 14 && s < b + 14)
    for (const side of [-1, 1]) {
      const route = cut?.side === side ? cut.route : 0
      const width = route ? CUT_WIDTH : HALF_WIDTH
      const drop = (x, r = route) => {
        const p = track.sample(s, side * x, r)
        return p.y - soil(p.x, p.z)
      }
      assert.ok(drop(width) > 0.04, 'outside edge clear at ' + [s, side, route])
      if (route) {
        assert.ok(drop(track.edge(s, side), 0) > 0.04, 'main lane clear at ' + s)
        assert.ok(drop(-width) > 0.04, 'inner edge clear at ' + s)
      }
      if (raised) assert.ok(drop(width + 0.6) > 1, 'bridge open at ' + s)
      else if (!landing) {
        assert.ok(Math.abs(drop(width + 0.6)) < 0.2, 'soil meets the rail at ' + [s, side, route])
        assert.ok(Math.abs(drop(width + 2)) < 0.5, 'level approach at ' + [s, side, route])
      }
    }
  }
}

for (const software of [true, false]) {
  test('Bellfort joins farms and shopfronts to both lanes, software=' + software, t => {
    t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
    const group = new T.Group()
    const { soil } = finishBuild(valeGround(group, TRACKS.vale, software))
    inspect(TRACKS.vale, group, soil, [[950, 1024]], software)
  })
  test('Via Imperia keeps the Tiber and aqueduct open and the streets at grade, software=' + software, () => {
    const group = new T.Group()
    const b = { sheet() {}, materials: { grass: new T.MeshLambertMaterial({ map: new T.Texture() }) } }
    const { ground } = finishBuild(campagna(group, b, TRACKS.delta, software))
    // Survey the bend, landing and river craft. Land must emerge within
    // two metres of each bank, even across an oblique 10 m grid cell.
    for (const [x, z, half] of [
      [-48, -943, 40], [118, -513, 36], [224, -315, 43], [247, -286, 40],
      [269, -273, 38], [287, -272, 36], [463, -214, 39], [629, -271, 43]
    ]) {
      for (const side of [-1, 1]) {
        assert.ok(ground(x, z + side * (half - 2)) < 0.24, 'open water at ' + [x, side])
        assert.ok(ground(x, z + side * (half + 2)) > 0.24, 'bank emerges at ' + [x, side])
      }
    }
    inspect(
      TRACKS.delta,
      group,
      ground,
      [
        [1820, 2530],
        [2880, 3080]
      ],
      software
    )
  })
}
