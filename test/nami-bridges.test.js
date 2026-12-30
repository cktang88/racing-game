import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TRACKS } from '../shared/track.js'
import { finishBuild } from '../client/build-steps.js'
import { southSpan } from '../client/nami-span.js'
import { mirrorBridge } from '../client/nami.js'

const track = TRACKS.nami
const ignore = () => {}
const yard = operations => new Proxy(operations, { get: (o, name) => o[name] ?? ignore })

test('Hibana cables sag in a vertical plane between the actual shoes and tower saddles', () => {
  const links = [],
    shoes = []
  const bridge = yard({
    box(p, w, h) {
      if (w === 1.94 && h === 0.94) shoes.push(p)
    },
    cable(a, b, width) {
      if (width === 0.62) links.push([a, b])
    }
  })
  finishBuild(southSpan(bridge, track, ignore))
  for (const side of [-1, 1]) {
    let start = shoes.shift()
    for (const [length, station] of [
      [24, 1932],
      [64, 2192],
      [24, 0]
    ]) {
      const tower = track.sample(station, side * 14.3)
      const end = station ? [tower.x, tower.y + 57.04, tower.z] : shoes.shift()
      const dx = end[0] - start[0],
        dz = end[2] - start[2]
      let slope = -Infinity
      let previous = start
      for (let i = 0; i < length; i++) {
        const [a, b] = links.shift()
        assert.ok(a.every((x, j) => Math.abs(x - previous[j]) < 1e-7))
        const drift = ((b[0] - start[0]) * dz - (b[2] - start[2]) * dx) / Math.hypot(dx, dz)
        assert.ok(Math.abs(drift) < 1e-7, 'cable bent sideways')
        const next = (b[1] - a[1]) / Math.hypot(b[2] - a[2], b[0] - a[0])
        assert.ok(next > slope, 'cable kinked upwards')
        if (station === 2192 && i === 31) assert.ok(b[1] > track.sample(2062).y + 9.8)
        slope = next
        previous = b
      }
      assert.ok(end.every((x, j) => Math.abs(x - previous[j]) < 1e-7))
      start = end
    }
  }
  assert.equal(links.length, 0)
})

test('both Nami girder runs share their cross sections on bends and meet the deck skirt', () => {
  for (const [build, start, end, count] of [
    [mirrorBridge, 7, 215, 52],
    [southSpan, 1834, 2292, 66]
  ]) {
    const sections = []
    const bridge = yard({
      join(a, b) {
        // The upper girder is the wide box beam alongside the road skirt.
        if (a[0][1] !== a[2][1] && Math.hypot(a[0][0] - a[1][0], a[0][2] - a[1][2]) > 3) sections.push([a, b])
      }
    })
    finishBuild(build(bridge, track, ignore))
    assert.equal(sections.length, 2 * count)
    for (const side of [-1, 1]) {
      let previous
      for (let i = 0; i < count; i++) {
        const [a, b] = sections.shift()
        if (previous) assert.deepEqual(a, previous)
        const j = side === 1 ? 1 : 0
        for (const u of [0, 0.5, 1]) {
          const p = track.sample(start + ((end - start) * (i + u)) / count)
          const dx = a[j][0] + u * (b[j][0] - a[j][0]) - p.x
          const dz = a[j][2] + u * (b[j][2] - a[j][2]) - p.z
          const offset = side * (dx * Math.cos(p.heading) + dz * Math.sin(p.heading))
          assert.ok(offset > 9 && offset < 9.53, 'girder detached from the deck or crossing a lane')
        }
        previous = b
      }
    }
  }
})
