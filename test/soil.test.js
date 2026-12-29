import test from 'node:test'
import assert from 'node:assert/strict'
import { soilLookup } from '../client/soil.js'
import { finishBuild } from '../client/build-steps.js'

test('Plant to the higher surface and darken shared vertices only once per footprint', () => {
  // A sloping square, two triangles, stretching across four grid cells.
  const position = [-3, 4, -3, 3, 5, -3, 3, 6, 3, -3, 5, 3]
  const colors = new Float32Array(12).fill(1)
  const soil = finishBuild(soilLookup(position, [0, 1, 2, 0, 2, 3], () => 4.25, colors))
  assert.equal(soil(-3, -3), 4.25)
  assert.equal(soil(0, 0), 5)
  assert.equal(soil(3, 3), 6)
  assert.equal(soil(3.01, 3), 4.25)
  soil.shade(3, 3, 5, 0.5)
  assert.deepEqual([...colors], [1, 1, 1, 1, 1, 1, 0.5, 0.5, 0.5, 1, 1, 1])
  soil.shade(3, 3, 5, 0.5)
  assert.equal(colors[6], 0.25)
})
