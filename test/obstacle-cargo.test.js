import test from 'node:test'
import assert from 'node:assert/strict'
import { buildModels } from '../client/obstacle-models.js'

test('cargo keeps the road footprint, impact pivots and five intact fragments at the detail switch', () => {
  const city = buildModels()
  const rig = m => m.pieces.map(({ x, y, z, w, h, d }) => [x, y, z, w, h, d])
  for (const setting of ['roman', 'medieval', 'wild', 'beach', 'volcanic']) {
    const models = buildModels(setting)
    for (const [type, model] of Object.entries(models)) {
      const base = city[type]
      assert.equal(model.pivot, base.pivot)
      assert.deepEqual(rig(model), rig(base))
      assert.ok(model.near.index.count > model.far.index.count)
      for (const level of ['near', 'far']) {
        const g = model[level]
        const reference = base[level]
        g.computeBoundingBox()
        reference.computeBoundingBox()
        const box = g.boundingBox,
          expected = reference.boundingBox
        assert.ok(Math.abs(box.min.y + model.pivot) < 0.002)
        for (const edge of ['min', 'max'])
          for (const axis of ['x', 'y', 'z']) {
            assert.ok(
              Math.abs(box[edge][axis] - expected[edge][axis]) < 0.08,
              setting + ' ' + type + ' ' + axis
            )
          }
        assert.ok(g.attributes.uv.array.every(n => n > 0 && n < 1))
        assert.ok(g.attributes.normal.array.every(Number.isFinite))
        assert.ok(g.index.count / 3 <= (level === 'near' ? 2000 : 1000))
      }
    }
    assert.equal(
      models.break.pieces.reduce((sum, m) => sum + m.geometry.index.count, 0),
      models.break.near.index.count
    )
  }
  const fresh = buildModels()
  assert.equal(fresh.barrel.near.index.count, city.barrel.near.index.count)
  assert.notEqual(fresh.barrel.near, city.barrel.near)
})
