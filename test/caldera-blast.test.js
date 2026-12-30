import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS, HALF_WIDTH } from '../shared/track.js'
import { finishBuild } from '../client/build-steps.js'
import { calderaTerrain } from '../client/caldera.js'
import { quarrySteps, quarryShow } from '../client/caldera-blast.js'
import { arc } from '../client/stone-flight.js'
import { cues, blastBeats, driverShow } from '../client/course-cues.js'
import { actionAudio } from '../client/action-audio.js'

const track = TRACKS.caldera
const blasts = cues.caldera.filter(c => c[0] === 'blast')

test('quarry bursts start on the rendered sandstone shelf and fall back outside the rails', () => {
  const { ground } = finishBuild(calderaTerrain(() => ({ vertex() {}, join() {} }), track))
  const sites = finishBuild(quarrySteps(track, ground, false))
  const p = new T.Vector3()
  for (const [, , station, side] of blasts) {
    const { row, pieces } = sites.get(station)
    const edge = Array.from({ length: 90 }, (_, i) => track.sample(station - 15 + i * 0.5, side * HALF_WIDTH))
    assert.deepEqual(
      row.map(hole => hole.start),
      blastBeats
    )
    for (const hole of row) assert.equal(hole.p.y, ground(hole.p.x, hole.p.z))
    for (const { origin, hit, rest, r, h, start, flight, bounce } of pieces) {
      assert.equal(origin.y, ground(origin.x, origin.z))
      assert.ok(start + flight + bounce < 4.7)
      assert.ok(Math.abs(rest.y - ground(rest.x, rest.z)) < h)
      for (const [a, b, d] of [
        [origin, hit, flight],
        [hit, rest, bounce]
      ]) {
        for (let i = 0; i <= 12; i++) {
          arc(p, a, b, (d * i) / 12, d)
          assert.ok(p.y >= ground(p.x, p.z) - 0.01, 'under the slope')
          assert.ok(
            edge.every(q => (p.x - q.x) ** 2 + (p.z - q.z) ** 2 > (1.5 * r) ** 2),
            'over the rail'
          )
        }
      }
    }
  }
})

test('each local quarry replay uses the same slabs with a smaller gravel and powder budget on phone', () => {
  const camera = new T.PerspectiveCamera()
  const group = new T.Group()
  group.userData.calderaDust = new T.Texture()
  const draw = quarryShow(group, track, false)
  const slabs = group.getObjectByName('Caldera · quarry · slabs')
  const chips = group.getObjectByName('Caldera · quarry · chips')
  const powder = group.getObjectByName('Caldera · powder')
  for (const [kind, , site, side] of blasts) {
    camera.position.copy(track.sample(site - 37))
    camera.lookAt(new T.Vector3().copy(track.sample(site, side * 18)))
    camera.updateMatrixWorld()
    for (let i = 0; i < 100; i++) {
      const scale = i % 2 ? 0.7 : 1
      draw(kind, site, side, i / 20, camera, scale)
      assert.ok(slabs.count + chips.count <= (scale < 0.8 ? 128 : 315))
      for (const mesh of [slabs, chips]) {
        assert.ok(mesh.count <= mesh.instanceMatrix.count)
        assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
      }
      const g = powder.geometry
      assert.ok(g.drawRange.count <= g.index.count)
      assert.ok(g.drawRange.count / 6 <= (scale < 0.8 ? 84 : 152))
    }
    draw(kind, site, side, 1.24, camera, 1)
    assert.ok(slabs.visible && chips.visible && powder.visible)
    const shot = slabs.instanceMatrix.array.slice()
    draw(null)
    assert.ok(group.children.every(m => !m.visible))
    draw(kind, site, side, 1.24, camera, 0.7)
    assert.deepEqual(slabs.instanceMatrix.array, shot)
  }
})

test('four local reports follow the release sequence at both sites, regardless of rival position or pace', () => {
  for (const [kind, trigger, site, side] of blasts) {
    for (const v of [18, 40, 78]) {
      const encounters = driverShow(c => c.id === 'me')
      const car = { id: 'me', v },
        other = { id: 'other', s: trigger, v }
      const race = { track: track.id, cars: [other, car] }
      const mix = []
      let age
      const play = actionAudio(
        (wave, hz, to, duration, gain, delay, pan) => {
          if (delay === 0 && wave === 'noise') mix.push({ age, pan })
        },
        () => {},
        encounters
      )
      const index = cues.caldera.findIndex(c => c[0] === kind && c[2] === site)
      for (let tick = 0; tick < 1200; tick++) {
        race.time = tick / 120 + 1
        car.s = trigger - 75 + (v * tick) / 120
        if (car.s > site + 5) break
        assert.equal(encounters(track, other, 3 + race.time), null)
        age = encounters(track, car, 3 + race.time)[index]
        play(car, race, false)
      }
      assert.equal(mix.length, 4)
      for (const [i, n] of mix.entries()) {
        assert.equal(Math.sign(n.pan), side)
        assert.ok(Math.abs(n.age - blastBeats[i]) < 0.01)
      }
    }
  }
})
