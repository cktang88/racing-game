import assert from 'node:assert/strict'
import test from 'node:test'
import { DoubleSide, Group, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { batches, frame } from '../client/lido-batch.js'
import { insulaPlot, portico, shopGoods, shopWall } from '../client/insula.js'

const street = Array.from({ length: 7 }, (_, i) => insulaPlot(336, i, 1, 336 + i * 24))

const f = frame([0, 0, 0], 0)
const material = new MeshBasicMaterial({ side: DoubleSide })

// Draw all materials into one mesh so a ray sees even small details.
function build(draw) {
  const group = new Group()
  batches(group, { material }).rig('shop', 'material', draw, () => true)
  return group.children[0]
}

function wall(plot, end, grade = 0, w = 5) {
  const mesh = build(b => shopWall(b, f, w, plot, () => grade, end))
  const ray = new Raycaster(new Vector3(), new Vector3(0, 0, -1))
  return (x, y) => {
    ray.ray.origin.set(x, y, 2)
    return ray.intersectObject(mesh)[0]?.point.z
  }
}

test('A block varies the trades and keeps a recessed, weather-tight entrance on every lot', () => {
  assert.equal(new Set(street.map(p => p.trade)).size, 7)
  for (const plot of street) {
    const front = wall(plot, 0)
    assert.ok(front(0, 1) < -0.5)
    for (let x = -4.96; x < 5; x += 0.11)
      for (let y = 0.32; y < 3.71; y += 0.19) assert.ok(Number.isFinite(front(x, y)), plot.trade)
  }
})

test('Street shutters fold inside the jambs and clear the full width of the central landing', () => {
  for (const plot of street)
    for (const w of [5.8, 8.8]) {
      const front = wall(plot, 0, 0, w)
      const bays = plot.trade === 'merchant' ? 5 : 3
      const r = (0.68 * w) / bays
      for (const side of [-1, 1]) {
        const panel = front(side * (r - 0.05), 1)
        assert.ok(panel > -0.8 && panel < 0, plot.trade)
        for (const y of [0.37, 1.05, 1.98]) assert.ok(front(side * 0.11 * w, y) < -0.9, plot.trade)
      }
      if (plot.trade === 'granary' || plot.trade === 'house') assert.ok(front(0, 2.86) < -0.9)
    }
})

test('Only a low approach gets a side gate, with headroom under the crown of its arch', () => {
  const granary = street.find(p => p.trade === 'granary')
  for (const side of [-1, 1]) {
    const plot = { ...granary, side }
    const end = wall(plot, side)
    assert.ok(end(0, 2.86) < -0.5)
    assert.ok(end(1.81, 2.86) >= 0)
    assert.equal(wall(plot, -side)(0, 2.86), 0)
    assert.equal(wall(plot, side, -2.5)(0, 2.86), 0)
  }
})

test('Columns, wares and linen spare the three stair landings on both sides of the street', () => {
  assert.equal(new Set(street.map(p => p.porch)).size, 5)
  const sightline = new Raycaster(new Vector3(), new Vector3(0, 0, -1))
  for (const plan of street)
    for (const side of [-1, 1])
      for (const w of [5.8, 8.8]) {
        const plot = { ...plan, side }
        // Place the rear wall at z=0 and the sidewalk at 3.915.
        const shop = build(b => {
          b.face([f(-w, 0.1), f(w, 0.1), f(w, 0.1, 3.915), f(-w, 0.1, 3.915)], 0xffffff)
          portico(b, f, 0, w, 0, plot, 0xffffff, false)
          shopGoods(b, f, 0, w, 3.15, plot)
        })
        shop.geometry.computeBoundingBox()
        assert.ok(shop.geometry.boundingBox.max.z <= 3.916)
        for (const landing of [-0.8, 0, 0.8])
          for (const across of [-0.11, 0, 0.11])
            for (const y of [0.37, 1.05, 1.98]) {
              sightline.ray.origin.set((landing + across) * w, y, 4)
              assert.equal(sightline.intersectObject(shop).length, 0, plot.trade)
            }
      }
})

test('Grain sacks, loaves and bound bales rest on the paving beside the centre door', () => {
  for (const trade of ['granary', 'baker', 'merchant'])
    for (const side of [-1, 1])
      for (const w of [5.8, 8.8]) {
        const plot = { ...street.find(p => p.trade === trade), side }
        const goods = build(b => shopGoods(b, f, 0, w, 3.15, plot))
        const { geometry } = goods
        geometry.computeBoundingBox()
        const { min, max } = geometry.boundingBox
        assert.ok(Math.abs(min.y - 0.1) < 1e-6)
        assert.ok(max.y > 1.2 && max.y < 1.6, trade)
        assert.ok(min.z > 0.8 && max.z < 3.15)
        assert.ok(Math.min(side * min.x, side * max.x) > 0.11 * w)
        assert.ok(geometry.index.count / 3 <= 192, trade)
      }
})
