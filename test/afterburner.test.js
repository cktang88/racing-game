import test from 'node:test'
import assert from 'node:assert/strict'
import { afterburner, fire } from '../client/afterburner.js'
import { exhaustFor } from '../client/coachwork.js'
import { MODELS } from '../shared/models.js'
import { Vector3 } from 'three'

test('exhaust stays anchored to every pipe while the wake moves', () => {
  for (const nozzle of MODELS.map(exhaustFor)) {
    const mesh = afterburner(nozzle)
    const other = afterburner(nozzle)
    assert.equal(mesh.geometry, other.geometry)
    assert.notEqual(mesh.morphTargetInfluences, other.morphTargetInfluences)
    assert.equal(mesh.visible, false)
    assert.equal(mesh.position.y, nozzle.y)
    assert.equal(mesh.position.z, nozzle.z)
    const vertices = mesh.geometry.attributes.position
    const centers = new Set()
    for (let i = 0; i < vertices.count; i++) {
      const p = new Vector3().fromBufferAttribute(vertices, i)
      assert.ok(Number.isFinite(p.length()) && p.z >= 0)
      if (p.z !== 0) continue
      for (const layer of mesh.geometry.morphAttributes.position) {
        assert.equal(new Vector3().fromBufferAttribute(layer, i).length(), 0)
      }
      const closest = nozzle.banks.find(x => Math.abs(Math.abs(p.x) - x) < 0.072 * nozzle.width)
      assert.ok(closest != null)
      centers.add(closest * Math.sign(p.x))
    }
    assert.equal(centers.size, nozzle.banks.length * 2)
    fire(mesh, true, 2.32, 48)
    assert.equal(mesh.visible, true)
    assert.equal(other.visible, false)
    assert.ok(mesh.morphTargetInfluences.some(v => v !== 0))
    fire(mesh, false, 4, 55)
    assert.equal(mesh.visible, false)
  }
})
