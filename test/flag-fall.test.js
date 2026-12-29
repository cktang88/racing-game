import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { lapsFor } from '../shared/tuning.js'
import { flagFall } from '../client/flag-fall.js'
import { raceColours } from '../client/festival.js'

test('one finish burst tracks the official crossing, resets on a seek and leaves calm mode clear', () => {
  for (const track of Object.values(TRACKS)) {
    const group = new T.Group()
    const draw = flagFall(group, track, raceColours(track.id))
    const car = { s: 0, finish: null }
    draw(car, 23, false)
    assert.equal(group.children.length, 0)
    car.s = lapsFor(track) * track.length
    draw(car, 230.016, true)
    assert.equal(group.children.length, 0)
    draw(car, 230.016, false)
    const [cloud] = group.children
    assert.equal(cloud.visible, false)
    const g = cloud.geometry,
      index = g.index
    const { position, color } = g.attributes
    car.finish = 230.017
    draw(car, 230.016, false)
    assert.equal(cloud.visible, false)
    const snapshot = () => {
      draw(car, 230.65, false)
      const active = position.updateRanges[0].count
      return [
        position.array.slice(0, active),
        color.array.slice(0, active),
        index.array.slice(0, g.drawRange.count)
      ]
    }
    const first = snapshot()
    const version = position.version
    draw(car, 230.65, false)
    assert.equal(position.version, version)
    assert.equal(cloud.visible, true)
    for (const age of [0.04, 0.11, 0.36, 0.64, 0.84, 1.01, 1.44, 1.66, 1.99, 2.35, 2.6]) {
      draw(car, car.finish + age, false)
      assert.equal(cloud.visible, true)
      const n = g.drawRange.count
      const xyz = position.updateRanges[0].count
      assert.ok(xyz > 0 && xyz <= position.array.length)
      assert.equal(color.updateRanges[0].count, xyz)
      assert.ok(n > 0 && n <= index.array.length && n % 6 === 0)
      assert.equal(index.updateRanges[0].count, n)
      assert.ok(index.array.subarray(0, n).every(i => 3 * i < xyz))
      for (const a of [position, color]) assert.ok(a.array.subarray(0, xyz).every(Number.isFinite))
    }
    for (const [subject, time, calm] of [
      [car, 234, false],
      [car, 231, true],
      [null, 231, false],
      [{ s: 1, finish: null }, 231, false],
      [car, undefined, false]
    ]) {
      draw(subject, time, calm)
      assert.equal(cloud.visible, false)
    }
    assert.deepEqual(snapshot(), first)
    assert.equal(group.children.length, 1)
  }
})
