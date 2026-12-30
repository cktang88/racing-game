import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TRACKS } from '../shared/track.js'
import { finishBuild } from '../client/build-steps.js'
import { southSpan } from '../client/nami-span.js'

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
