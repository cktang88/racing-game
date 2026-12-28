import test from 'node:test'
import assert from 'node:assert/strict'
import { TRACKS, trackFor, HALF_WIDTH, CUT_CENTER, CUT_WIDTH, angleDelta } from '../shared/track.js'
const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)

test('track keys from untrusted clients select only playable circuits', () => {
  for (const key of ['constructor', '__proto__', null, 'no', {}]) assert.equal(trackFor(key), TRACKS.lido)
  assert.equal(new Set(Object.values(TRACKS).map(t => t.length)).size, 3)
})

for (const track of Object.values(TRACKS)) {
  const { sample, length, cuts, name } = track
  test(name + ' has a closed, smooth, metre-spaced centreline', () => {
    let previous = sample(-0.5),
      actual = 0
    for (let s = 0; s < length; s += 0.5) {
      const p = sample(s)
      actual += distance(p, previous)
      assert.ok(Math.abs(angleDelta(previous.heading, p.heading)) < 0.03)
      assert.ok(Math.abs(p.pitch) < 0.26)
      previous = p
    }
    assert.ok(Math.abs(actual - length) < 0.3)
    assert.deepEqual(sample(0), sample(2 * length))
    assert.equal(track.gap(2 * length - 6), -6)
  })
  test(name + ' uses exactly the same bend for driving and full road samples', () => {
    for (let lap = -1; lap < 6; lap++) {
      for (const d of [-0.001, 0, 0.001, 0.5]) {
        const s = lap * length + d
        assert.equal(track.bend(s), sample(s).curvature)
      }
    }
    for (let s = -0.2 * length; s < length * 5; s += 0.127195) {
      assert.equal(track.bend(s), sample(s).curvature)
    }
  })
  for (const cut of cuts)
    test(name + ' / ' + cut.name + ' saves distance without jumps in position or direction', () => {
      for (const s of [cut.start, cut.end]) {
        const p = sample(s, cut.side * CUT_CENTER),
          q = sample(s, 0, cut.route)
        assert.ok(distance(p, q) < 0.001)
        assert.ok(Math.abs(angleDelta(p.heading, q.heading)) < 0.01)
        assert.equal(track.edge(s, cut.side, cut), HALF_WIDTH - 2 * CUT_WIDTH)
      }
      assert.ok(cut.length < cut.end - cut.start - 8)
      let actual = 0
      for (let s = cut.start; s < cut.end; s += 0.5) {
        const p = sample(s, 0, cut.route)
        const q = sample(s + 0.5, 0, cut.route)
        assert.equal(track.branch(s), cut)
        assert.ok(p.rate > 0.5 && p.rate < 1.35)
        assert.ok(Math.abs(p.curvature) < 0.06)
        actual += distance(p, q)
      }
      assert.ok(Math.abs(actual - cut.length) < 0.01)
      assert.equal(track.branch(cut.end), undefined)
    })
}
test('Nami’s upper deck clears the lower road, cars and camera', () => {
  const { sample } = TRACKS.nami
  const find = s =>
    Array.from({ length: 48 }, (_, i) => sample(s + i)).sort(
      (a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)
    )[0]
  const upper = find(96),
    lower = find(708)
  assert.ok(upper.y - lower.y > 11)
  assert.ok(Math.hypot(upper.x - lower.x, upper.z - lower.z) < 3)
})
