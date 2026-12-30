import test from 'node:test'
import assert from 'node:assert/strict'
import { TRACKS as server } from '../shared/track.js'
import { circuitSketch } from '../client/circuit-sketch.js'
import { circuits } from '../shared/circuits.js'

test('menu sketches include every shortcut and follow each racing line to within two metres', () => {
  const dist = (p, [x, z], [x1, z1]) => {
    const dx = x1 - x,
      dz = z1 - z
    const t = Math.max(0, Math.min(1, ((p.x - x) * dx + (p.z - z) * dz) / (dx * dx + dz * dz || 1)))
    return Math.hypot(p.x - x - t * dx, p.z - z - t * dz)
  }
  for (const track of Object.values(server)) {
    const { route, branches, start } = circuitSketch(track)
    assert.deepEqual(start, [track.sample(0).x, track.sample(0).z])
    const paths = (route + branches).split('M').slice(1)
    assert.equal(paths.length, track.cuts.length + 1)
    paths.forEach((path, i) => {
      const points = path
        .replace('Z', '')
        .split('L')
        .map(p => p.split(' ').map(Number))
      const cut = track.cuts[i - 1]
      if (!i) points.push(points[0])
      for (let s = cut?.start ?? 0; s < (cut?.end ?? track.length); s += 1) {
        const p = track.sample(s, 0, i)
        assert.ok(
          points.some((b, j) => j > 0 && dist(p, points[j - 1], b) <= 2),
          track.id + ' at ' + s
        )
      }
    })
  }
})

test('bundled track cards keep centre lines cold, then realise one identical route once', async t => {
  globalThis.__CIRCUIT_LENGTHS__ = Object.fromEntries(Object.entries(server).map(([k, v]) => [k, v.length]))
  t.after(() => delete globalThis.__CIRCUIT_LENGTHS__)
  const { TRACKS, LENGTH, sample, trackFor, trackSteps } = await import('../shared/track.js?test-menu')
  assert.equal(LENGTH, server.lido.length)
  for (const [id, track] of Object.entries(TRACKS)) {
    assert.equal(trackFor(id), track)
    assert.equal(track.length, server[id].length)
    assert.equal(track.name, circuits[id].name)
    assert.ok(Object.getOwnPropertyDescriptor(track, 'sample').get)
  }
  // A direct join during preparation must drain the same iterator.
  const job = trackSteps(TRACKS.lido)
  assert.equal(job.next().done, false)
  assert.equal(job, trackSteps(TRACKS.lido))
  assert.deepEqual(sample(83), server.lido.sample(83))
  assert.equal(trackSteps(TRACKS.lido), undefined)
  assert.ok(job.next().done)
  assert.ok(Object.getOwnPropertyDescriptor(TRACKS.vale, 'sample').get)
  for (const [id, track] of Object.entries(TRACKS)) {
    if (id !== 'lido') {
      const steps = trackSteps(track)
      let chunks = 0
      while (!steps.next().done) chunks++
      assert.ok(chunks > 50)
      assert.equal(trackSteps(track), undefined)
    }
    const { cuts, sample } = track
    assert.equal(Object.getOwnPropertyDescriptor(track, 'sample').get, undefined)
    assert.equal(cuts, track.cuts)
    assert.equal(sample, track.sample)
    assert.deepEqual(track.box, server[id].box)
    for (const cut of cuts) {
      const s = (cut.start + cut.end) / 2
      assert.deepEqual(sample(s, 1, cut.route), server[id].sample(s, 1, cut.route))
    }
  }
})
