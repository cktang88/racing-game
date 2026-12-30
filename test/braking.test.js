import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, Vector3, PerspectiveCamera, Matrix4 } from 'three'
import { TRACKS } from '../shared/track.js'
import { brakeIndicator, brakingZones } from '../client/braking.js'
import { brakeBoards } from '../client/brake-boards.js'
import { chevrons } from '../client/festival.js'
import { roadSetting } from '../client/road-setting.js'

const car = (s, v, options = {}) => ({ id: 'a', model: 'pack', route: 0, s, v, ...options })
const cue = (track, s, v, options) => brakeIndicator().update(TRACKS[track], car(s, v, options), 12)

test('corner warnings advance with speed and clear on a safe line, a jump or the flag', () => {
  assert.equal(cue('lido', 1605, 53), 0)
  assert.equal(cue('lido', 1605, 70), 1)
  assert.equal(cue('lido', 1645, 53), 1)
  assert.equal(cue('lido', 1645, 70), 2)
  assert.equal(cue('lido', 1658, 53), 2)
  assert.equal(cue('lido', 1658, 38), 0)
  assert.equal(cue('lido', 1658 + TRACKS.lido.length * 2, 53), 2)
  assert.equal(cue('nami', 2370, 53), -2)
  assert.equal(cue('nami', 2394, 53), 0)
  for (const options of [{ air: 0.8 }, { lift: 0.7 }, { finish: 165 }])
    assert.equal(cue('lido', 1658, 66, options), 0)
})

test('the corner call uses this carriageway and its true remaining length', () => {
  assert.equal(cue('lido', 1090, 55), 0)
  assert.equal(cue('lido', 1068, 55, { x: -5.75 }), -1)
  assert.equal(cue('lido', 1068, 55, { x: 0 }), 0)
  assert.equal(cue('lido', 1068, 55, { x: -4, vx: 6 }), 0)
  assert.equal(cue('lido', 1090, 55, { route: 2 }), -2)
  assert.equal(cue('caldera', 1090, 53), 0)
  assert.equal(cue('caldera', 1090, 53, { route: 2 }), -1)
  assert.equal(cue('caldera', 1090, 68, { route: 2 }), -2)
  assert.equal(cue('lido', 140, 72, { route: 2 }), 0)
})

test('a warning does not flicker off near its threshold or leak into the next spectator', () => {
  const lights = brakeIndicator()
  const lido = TRACKS.lido
  assert.equal(lights.update(lido, car(1645, 50), 10), 1)
  assert.equal(lights.update(lido, car(1646, 50), 10.02), 1)
  assert.equal(lights.update(lido, car(1662, 53), 10.22), 2)
  // Too late to start a new call. The existing one remains visible.
  assert.equal(lights.update(lido, car(1674, 53), 10.44), 2)
  assert.equal(lights.update(lido, car(1674, 53, { id: 'b' }), 10.45), 0)
  lights.reset()
  assert.equal(lights.update(lido, car(1674, 53), 10.46), 0)
})

test('60 and 30 metre boards face the approach, remain outside the road and do not cover the arrows', () => {
  const at = m => new Vector3().setFromMatrixPosition(m)
  for (const track of Object.values(TRACKS)) {
    const scene = new Group(),
      markers = [],
      arrows = []
    const update = brakeBoards(scene, track, m => markers.push(m))
    const boards = scene.children.slice()
    chevrons(scene, track, m => arrows.push(at(m)))
    const zones = brakingZones(track)
    const feet = []
    for (const bracket of boards.filter(o => o.name === 'Brake brackets')) {
      const mount = new Matrix4()
      for (let i = 0; i < bracket.count; i++) {
        bracket.getMatrixAt(i, mount)
        feet.push({
          point: new Vector3(0, 0, 1.07).applyMatrix4(mount),
          setting: bracket.userData.roadSetting ?? null
        })
      }
    }
    assert.equal(feet.length, markers.length)
    assert.equal(markers.length, 2 * zones.length)
    assert.ok(zones.length >= 5)
    for (const [i, m] of markers.entries()) {
      const zone = zones[i % zones.length]
      const station = zone.s - (i < zones.length ? 60 : 30)
      const p = track.sample(station),
        eye = track.sample(station - 23)
      const centre = at(m)
      const heading = new Vector3(0, 0, 1).transformDirection(m)
      const toward = new Vector3(eye.x - centre.x, 0, eye.z - centre.z).normalize()
      assert.ok(heading.dot(toward) > 0.995)
      assert.ok(Math.hypot(centre.x - p.x, centre.z - p.z) > 10.2)
      assert.ok(arrows.every(q => q.distanceTo(centre) > 4.5))
      const shoe = track.sample(station, -zone.side * 9.27)
      const setting = roadSetting(track, station)
      assert.ok(feet.some(f => f.setting === setting && f.point.distanceTo(shoe) < 0.001))
      const face = boards.find(
        o =>
          o.name === (i < zones.length ? 'Brake 60' : 'Brake 30') &&
          (o.userData.roadSetting ?? null) === setting
      )
      assert.ok(face)
      if (setting) {
        assert.equal(face.material.metalness, 0)
        assert.equal(face.material.emissive.getHex(), 0)
      }
    }
    const cam = new PerspectiveCamera()
    cam.position.set(1e4, 2, 1e4)
    update(cam)
    for (const board of boards) assert.equal(board.count, 0)
  }
})

test('Via Imperia warns a flat-out Falco before the first exposed sweeper and clears at entry speed', () => {
  assert.equal(cue('delta', 358, 55, { model: 'pursuit' }), -2)
  assert.equal(cue('delta', 358, 42, { model: 'pursuit' }), 0)
})
