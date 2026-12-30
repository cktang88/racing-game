import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { exposeStill, stillPlate } from '../client/still.js'

function camera() {
  const view = new PerspectiveCamera(39, 1.74, 0.12, 148)
  view.setViewOffset(1630, 927, -150, -46, 1630, 927)
  return view
}

test('the rotated pattern covers each quadrant and keeps a shifted lens centred', () => {
  const v = camera(),
    projection = v.projectionMatrix.clone(),
    inverse = v.projectionMatrixInverse.clone()
  const covered = new Set()
  let x = 0,
    y = 0
  for (let i = 0; i < 8; i++) {
    exposeStill(v, i, 1630, 927, () => {
      const dx = (v.projectionMatrix.elements[8] - projection.elements[8]) * 1630 * 0.5
      const dy = (v.projectionMatrix.elements[9] - projection.elements[9]) * 927 * 0.5
      x += dx
      y += dy
      assert.ok(Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5)
      covered.add(Math.sign(dx) + '/' + Math.sign(dy))
      assert.notDeepEqual(v.projectionMatrixInverse, inverse)
    })
    assert.deepEqual(v.projectionMatrix, projection)
    assert.deepEqual(v.projectionMatrixInverse, inverse)
    if (i === 3 || i === 7) {
      assert.equal(covered.size, 4)
      assert.ok(Math.abs(x) + Math.abs(y) < 1e-10)
      covered.clear()
    }
  }
  assert.throws(
    () =>
      exposeStill(v, 2, 100, 75, () => {
        throw new Error('lost')
      }),
    /lost/
  )
  assert.deepEqual(v.projectionMatrix, projection)
  assert.deepEqual(v.projectionMatrixInverse, inverse)
})

function setup(t, software = false) {
  const v = camera()
  const source = {
    width: 1024,
    height: 640,
    disposed: false,
    shows: 0,
    toBlob(cb, type) {
      cb({ type })
    }
  }
  let draws = 0
  const opacities = []
  const plate = stillPlate({ domElement: source }, software, () => ({
    blend(weight, draw) {
      opacities.push(weight)
      draw({})
    },
    show() {
      source.shows++
    },
    dispose() {
      source.disposed = true
    }
  }))
  return {
    plate,
    source,
    opacities,
    draws: () => draws,
    step: (quality = 'auto') =>
      plate.step(0.016, quality, v, () => {
        draws++
      })
  }
}

test('one sample per frame, discard old framing on edits, release on departure', async t => {
  const { plate, source, opacities, draws, step } = setup(t)
  for (let i = 0; i < 12; i++) step()
  assert.equal(draws(), 0)
  for (let i = 0; i < 170; i++) step()
  assert.equal(draws(), 4)
  assert.equal(source.disposed, false)
  assert.deepEqual(opacities, [1, 1 / 2, 1 / 3, 1 / 4])
  assert.deepEqual(await plate.request(), { type: 'image/png' })
  assert.equal(draws(), 4)
  plate.reset()
  assert.equal(source.shows, 1)
  const first = plate.request()
  step()
  plate.reset()
  for (let i = 0; i < 8; i++) step('ultra')
  assert.equal(draws(), 13)
  assert.equal(opacities[5], 1)
  assert.deepEqual(await first, { type: 'image/png' })
  plate.reset(true)
  assert.ok(source.disposed)
  const leave = plate.request()
  plate.reset(true)
  assert.equal(await leave, null)
})
test('software and performance modes sample only when explicitly taking a photo', async t => {
  for (const [cpu, q] of [
    [true, 'auto'],
    [false, 'speed']
  ]) {
    const { plate, draws, step } = setup(t, cpu)
    for (let i = 0; i < 200; i++) step(q)
    assert.equal(draws(), 0)
    const pending = plate.request()
    for (let i = 0; i < 200; i++) step(q)
    assert.equal(draws(), 4)
    assert.deepEqual(await pending, { type: 'image/png' })
  }
})

test('idle signalling waits for all exposures, including a forced software export', async t => {
  for (const software of [false, true]) {
    const { plate, step } = setup(t, software)
    assert.equal(plate.settled('auto'), software)
    const result = plate.request()
    for (let i = 0; i < 4; i++) {
      assert.equal(plate.settled('auto'), false)
      step()
    }
    assert.ok(plate.settled('auto'))
    assert.deepEqual(await result, { type: 'image/png' })
    plate.reset()
    assert.equal(plate.settled('auto'), software)
    assert.equal(plate.settled('speed'), true)
  }
})
