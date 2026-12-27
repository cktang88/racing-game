import test from 'node:test'
import assert from 'node:assert/strict'
import { TRACKS, CUT_WIDTH } from '../shared/track.js'
import { roadSections, dividerRoom } from '../client/ribbons.js'

test('all six dividers fit both railings between the driving lines at both ends', () => {
  for (const track of Object.values(TRACKS)) {
    const sections = roadSections(track)
    for (const cut of track.cuts) {
      const main = sections.find(section => section.cut === cut && !section.route)
      const fork = sections.find(section => section.route === cut.route)
      for (const d of [0.115, 0.3, 0.52, 1.46]) {
        const left = main.edge(cut.side, d)
        const right = fork.edge(-cut.side, d)
        for (let s = cut.start; s <= cut.end; s += 0.25) {
          const inner = cut.side * left(s) - track.edge(s, cut.side, cut)
          const outer = -cut.side * right(s) - CUT_WIDTH
          assert.ok(inner >= -1e-6 && outer >= -1e-6)
          assert.ok(inner + outer <= dividerRoom(cut, s) * 0.8 + 1e-6, track.id + ' at ' + s)
        }
      }
      assert.equal(fork.edge(cut.side, 0.52), cut.side * (CUT_WIDTH + 0.52))
    }
  }
})
