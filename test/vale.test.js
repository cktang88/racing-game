import test from 'node:test'
import assert from 'node:assert/strict'
import { TRACKS } from '../shared/track.js'
import { makeObstacles, pickupRows } from '../shared/course.js'
import { lapsFor } from '../shared/tuning.js'
import { onShoulder } from '../shared/surfaces.js'

const track = TRACKS.vale

test('Bellfort Vale climbs to an unobstructed gatehouse before descending into the fields', () => {
  assert.equal(lapsFor(track), 3)
  assert.ok(track.sample(1260).y - track.sample(2580).y > 80)
  const gate = track.sample(1040)
  for (let s = 920; s <= 1050; s++) {
    const p = track.sample(s)
    const lateral = (p.x - gate.x) * Math.cos(gate.heading) + (p.z - gate.z) * Math.sin(gate.heading)
    assert.ok(Math.abs(lateral) < 5, s)
    assert.ok(!track.branch(s))
    assert.ok(track.ramps.every(r => Math.abs(r.s - s) > 65))
  }
})

test('Bellfort wagons leave a paved escape lane and enough sight distance after a jump', () => {
  const props = makeObstacles(track)
  const wagons = props.filter(p => p.wagon)
  assert.deepEqual(wagons.map(p => p.side), [1, -1])
  for (const wagon of wagons) {
    assert.ok(track.ramps.every(r => wagon.s - r.s > 90 || r.s - wagon.s > 65))
    assert.ok(pickupRows.vale.every(s => Math.abs(s - wagon.s) > 60))
    for (let s = wagon.s - 50; s <= wagon.s + 30; s++) {
      assert.ok(!track.branch(s))
      const x = -4 * wagon.side
      assert.ok(!onShoulder(track, s, x))
      assert.ok(props.every(p => p === wagon || Math.abs(p.s - s) > 4 || Math.abs(p.x - x) > 2))
    }
  }
})
