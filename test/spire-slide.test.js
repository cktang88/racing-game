import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS, HALF_WIDTH } from '../shared/track.js'
import { createRace } from '../shared/sim.js'
import { chaseCamera } from '../client/chase-camera.js'
import { finishBuild } from '../client/build-steps.js'
import { addSpire } from '../client/spire.js'
import { arc } from '../client/stone-flight.js'
import { slideSteps, rockslide } from '../client/spire-slide.js'
import { cueClock, cues, slideBeats } from '../client/course-cues.js'
import { actionAudio } from '../client/action-audio.js'

const track = TRACKS.spire
const slide = cues.spire.findIndex(c => c[0] === 'slide')
const [kind, trigger, station, side] = cues.spire[slide]

test('Spire rock splits from the rendered face and lands outside the rail on both terrain grids', t => {
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  const edge = Array.from({ length: 101 }, (_, i) => track.sample(station - 25 + i * 0.5, HALF_WIDTH))
  const p = new T.Vector3()
  for (const software of [true, false]) {
    const group = new T.Group()
    addSpire(group, track, software)
    const soil = group.userData.spireSoil
    const pieces = finishBuild(slideSteps(track, soil, software))
    group.userData.spireSlide = pieces
    assert.equal(side, 1)
    assert.deepEqual(
      pieces.slice(0, 4).map(r => r.strike),
      slideBeats.slice(2)
    )
    for (const { release, hit, seat, radius, height, strike, start, bounce, spray } of pieces) {
      assert.equal(release.y, soil(release.x, release.z))
      assert.ok(release.y - hit.y > 3)
      assert.ok(strike > start && strike + bounce < 5)
      for (const chip of spray) {
        assert.ok(edge.every(e => Math.hypot(chip.end.x - e.x, chip.end.z - e.z) > 0.65))
        assert.ok(Math.abs(chip.end.y - soil(chip.end.x, chip.end.z)) < chip.size)
      }
      for (const end of [hit, seat]) {
        const lift = end.y - soil(end.x, end.z)
        assert.ok(lift >= 0.8 * height && lift <= height)
      }
      for (const [a, b, d] of [
        [release, hit, strike - start],
        [hit, seat, bounce]
      ]) {
        for (let i = 0; i <= 10; i++) {
          arc(p, a, b, (d * i) / 10, d)
          assert.ok(p.y >= soil(p.x, p.z) - 0.01, 'buried in the bank')
          assert.ok(
            edge.every(e => Math.hypot(p.x - e.x, p.z - e.z) > 1.5 * radius),
            'reaches the lane'
          )
        }
      }
    }
    const show = rockslide(group, track, software)
    const camera = new T.PerspectiveCamera()
    camera.position.copy(track.sample(station - 43))
    camera.updateMatrixWorld()
    const slabs = group.getObjectByName('Spire · rockfall · slabs')
    const chips = group.getObjectByName('Spire · rockfall · chips')
    const dust = group.getObjectByName('Spire · rock dust')
    // At low speed the portrait chase camera looks less far into the bend.
    const me = createRace([{ id: 'me' }], track.id, 'tour', 0, false).cars[0]
    Object.assign(me, { s: station - 40, x: 0, v: 16 })
    camera.aspect = 9 / 16
    chaseCamera(camera, new T.Vector3()).aim(track, me, 1 / 60, 10, 1000, false, 'chase')
    camera.updateMatrixWorld()
    show(kind, station, side, cueClock(track)(me, 10)[slide], camera, 0.7)
    const matrix = new T.Matrix4()
    for (const i of [0, 1]) {
      slabs.getMatrixAt(i, matrix)
      p.setFromMatrixPosition(matrix).project(camera)
      assert.ok(p.x > 0 && p.x < 0.98 && Math.abs(p.y) < 1, 'impact outside portrait view')
    }
    let low
    for (const scale of [0.71, 1]) {
      show(kind, station, side, 2.69, camera, scale)
      assert.ok(slabs.visible && chips.visible && dust.visible)
      if (low) {
        assert.equal(chips.count === low, software)
      } else low = chips.count
      for (const mesh of [slabs, chips]) {
        assert.ok(mesh.count <= mesh.instanceMatrix.count)
        assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
      }
      assert.ok(dust.geometry.drawRange.count <= dust.geometry.index.count)
      assert.ok(slabs.count + chips.count <= (software || scale < 0.8 ? 128 : 315))
    }
    show(null)
    assert.ok(!slabs.visible && !chips.visible && !dust.visible)
  }
})

test('the main contact stays in view across paces and the right channel follows each strike', () => {
  for (const v of [16, 40, 72, 88]) {
    const clock = cueClock(track)
    const car = { id: 'me', v }
    const race = { track: track.id }
    const hits = []
    let age
    const play = actionAudio(
      (wave, _, end, _length, _gain, _delay, pan) => {
        if (wave === 'sine' && end === 38) hits.push({ age, pan, s: car.s })
      },
      () => {}
    )
    for (let frame = 0; frame < 1800; frame++) {
      race.time = 30 + frame / 120
      car.s = trigger - 110 + (frame * v) / 120
      age = clock(car, race.time)[slide]
      play(car, race, false)
    }
    assert.equal(hits.length, 4)
    for (const [i, hit] of hits.entries()) {
      assert.ok(Math.abs(hit.age - slideBeats[2 + i]) < 0.01)
      assert.ok(hit.pan > 0)
    }
    assert.ok(station - hits[1].s > 38 && station - hits[1].s < 48)
  }
})
