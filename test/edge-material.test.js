import test from 'node:test'
import assert from 'node:assert/strict'
import { TRACKS } from '../shared/track.js'
import { JUMP } from '../shared/surfaces.js'
import { DT, createRace, predictCar } from '../shared/sim.js'
import { roadSetting } from '../client/road-setting.js'
import { edgeMaterial, rampContact } from '../client/edge-material.js'

test('the Spire forest has two soft banks, with timber only between lanes at Fir Hollow', () => {
  const track = TRACKS.spire
  for (const side of [-1, 1]) {
    assert.equal(edgeMaterial(track, { s: 555 }, side), 'earth')
    assert.equal(edgeMaterial(track, { s: 702 }, side), side > 0 ? 'timber' : 'earth')
    assert.equal(edgeMaterial(track, { s: 702, route: 1 }, side), side < 0 ? 'timber' : 'earth')
    assert.equal(edgeMaterial(track, { s: 900 }, side), 'gravel')
  }
})

test('contact material follows both ends of the beach, including the next lap', () => {
  for (const [s, bed] of [
    [133, 'metal'], [134, 'stone'], [713.9, 'stone'], [714, 'sand'], [857.9, 'sand'],
    [858, 'stone'], [2659, 'stone'], [2660, 'metal']
  ]) {
    assert.equal(edgeMaterial('lido', { s }, -1), bed)
    assert.equal(edgeMaterial(TRACKS.lido, { s: s + TRACKS.lido.length }, 1), bed)
  }
})

test('only city sections use metal contact effects, including all 18 shortcuts', () => {
  const expected = {
    lido: ['timber', 'timber', 'stone'],
    caldera: ['timber', 'gravel', 'timber'],
    nami: ['metal', 'metal', 'metal'],
    spire: ['earth', 'timber', 'timber'],
    delta: ['stone', 'stone', 'timber'],
    vale: ['timber', 'timber', 'stone']
  }
  for (const t of Object.values(TRACKS)) {
    for (let s = 0; s < t.length; s++) {
      const city = t.id === 'nami' || (t.id === 'lido' && (s < 134 || s >= 2660))
      assert.equal(edgeMaterial(t, { s }, 1) === 'metal', city, t.id + ' at ' + s)
    }
    for (const { route, start, end, side } of t.cuts) {
      const bed = edgeMaterial(t.id, { route, s: (start + end) / 2 }, side)
      assert.equal(bed, expected[t.id][route - 1], t.id + ' shortcut ' + route)
    }
  }
})

test('old and unpositioned contact messages retain the default metal response', () => {
  assert.equal(edgeMaterial(null, { s: 370 }, 1), 'metal')
  assert.equal(edgeMaterial('spire', {}, 1), 'metal')
  assert.equal(edgeMaterial('unknown', { s: 200 }, 1), 'metal')
})

test('an approach to the rim arch can scrape the wood ramp or the gravel bank', () => {
  const road = TRACKS.caldera
  const at = { s: 2462.09, x: 0.22 }
  assert.equal(edgeMaterial('caldera', at, 1), 'timber')
  assert.equal(rampContact(road, at, 1), true)
  assert.equal(rampContact(road, { ...at, x: 7.85 }, 1), false)
  assert.equal(edgeMaterial('caldera', { ...at, x: 7.85 }, 1), 'gravel')
  assert.equal(edgeMaterial('caldera', { ...at, x: -7.85 }, -1), 'gravel')
})

test('actual flank impacts use planks or metal according to the launch structure', () => {
  for (const road of Object.values(TRACKS)) {
    for (const ramp of road.ramps.filter(r => !r.width)) {
      for (const side of [-1, 1]) {
        const car = createRace([], road.id).cars[0]
        Object.assign(car, {
          s: ramp.s - 4, x: ramp.x + side * (JUMP.half + 0.04), v: 57, vx: -side * 11
        })
        const events = []
        predictCar(car, { steer: -side }, DT, {
          obstacles: [],
          notify: (c, e) => events.push({ ...e, s: c.s, x: c.x, route: c.route })
        })
        assert.equal(events.length, 1)
        const [hit] = events
        const material = roadSetting(road, ramp.s) ? 'timber' : 'metal'
        assert.ok(rampContact(road, hit, hit.side), road.id + ' ramp ' + ramp.s)
        assert.equal(edgeMaterial(road, hit, hit.side), material, road.id + ' ramp ' + ramp.s)
      }
    }
  }
})
