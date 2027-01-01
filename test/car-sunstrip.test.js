import assert from 'node:assert/strict'
import test from 'node:test'
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Triangle } from 'three'
import { createCar, prepareBody } from '../client/car.js'
import { screenStrip } from '../client/car-sunstrip.js'
import { MODELS } from '../shared/models.js'

test('each racing sunstrip follows the upper glass and covers one upright, unmirrored print', () => {
  const material = new MeshBasicMaterial({ side: DoubleSide })
  const probe = new Raycaster(undefined, undefined, 0, 0.002)
  const triangle = new Triangle()
  for (const id of MODELS) {
    const glass = prepareBody(id, false).body.get('canopy')
    const pane = new Mesh(glass, material)
    const g = screenStrip(id, glass)
    assert.ok(g?.isBufferGeometry, id)
    assert.equal(screenStrip(id, glass), g, id)
    const { position, normal, color, uv } = g.attributes
    assert.equal(position.count, normal.count)
    assert.equal(position.count, uv.count)
    assert.equal(position.count, color.count)
    assert.ok(color.array.every(x => x === 1))
    assert.ok(uv.array.every(x => x >= 0 && x <= 1))
    const edge = []
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i)
      const v = uv.getY(i)
      assert.ok(normal.getY(i) > 0 && normal.getZ(i) < 0, id)
      assert.ok((0.5 - u) * position.getX(i) >= 0, id)
      if (u === 0.5 && (v === 0 || v === 1)) edge[v] = position.getZ(i)
    }
    const depth = edge[1] - edge[0]
    assert.ok(depth > 0.085 && depth < 0.17 && edge[1] < 0.1, id)
    let area = 0
    const indices = g.index.array
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i],
        b = indices[i + 1],
        c = indices[i + 2]
      const cross =
        (uv.getX(b) - uv.getX(a)) * (uv.getY(c) - uv.getY(a)) -
        (uv.getY(b) - uv.getY(a)) * (uv.getX(c) - uv.getX(a))
      assert.ok(cross > 0, id)
      area += cross / 2
      // Check inside every face, catching bridges across the pane's folds.
      triangle.setFromAttributeAndIndices(position, a, b, c)
      triangle.getMidpoint(probe.ray.origin)
      triangle.getNormal(probe.ray.direction).negate()
      const [hit] = probe.intersectObject(pane)
      assert.ok(hit?.distance > 0.001, id)
    }
    assert.ok(Math.abs(area - 1) < 1e-6, id)
  }
})

test('open-wheel and compact traffic bodies skip sunstrips', () => {
  assert.equal(screenStrip('formula', prepareBody('formula', false).body.get('canopy')), null)
  for (const id of MODELS)
    assert.equal(screenStrip(id, prepareBody(id, false, false).body.get('canopy')), null)
})

test('the two team wraps share one banner print but keep independent ink and release the car material', t => {
  const context = new Proxy({}, { get: () => () => context })
  globalThis.document = { createElement: () => ({ getContext: () => context }) }
  globalThis.Path2D = class {}
  t.after(() => {
    delete globalThis.document
    delete globalThis.Path2D
  })
  const fit = (livery, accent, full = true, chassis = 'circuit') => {
    const car = createCar('#a3a3a3', full, 'flow', chassis, 'sport', 'gloss', livery, 'none', { accent })
    t.after(() => car.userData.dispose())
    return car
  }
  const band = car => car.userData.cabin.children.find(o => o.material?.name === 'Lido Sport sunstrip')
  const stripe = fit('stripes', '#ff7219')
  const next = fit('tag', '#38bce8')
  const a = band(stripe)
  const b = band(next)
  assert.equal(a.geometry, b.geometry)
  assert.equal(a.material.map, b.material.map)
  assert.equal(a.material.vinylInk.getHex(), 0xff7219)
  assert.equal(b.material.vinylInk.getHex(), 0x38bce8)
  assert.equal(band(fit('stock')), undefined)
  assert.equal(band(fit('stripes', 'factory', false)), undefined)
  assert.equal(band(fit('tag', 'factory', true, 'formula')), undefined)
  let disposed = 0
  a.material.addEventListener('dispose', () => disposed++)
  a.material.map.addEventListener('dispose', () => assert.fail('shared banner was released'))
  stripe.userData.dispose()
  assert.equal(disposed, 1)
})
