import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { readGallery } from '../client/gallery-data.js'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { audience, spectatorSlot } from '../client/spectator-poses.js'
import { addFans } from '../client/trackside.js'
import { printSteps } from '../client/trackside-print.js'

test('the stand print can pause between the two banners, the timber and the spectator clothes', t => {
  let marks = 0
  const ctx = new Proxy(
    {},
    {
      get: () => () => {
        marks++
      }
    }
  )
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  t.after(() => delete globalThis.document)
  const steps = printSteps(new T.Group(), TRACKS.vale)
  let total = 0
  for (;;) {
    marks = 0
    const step = steps.next()
    assert.ok(marks < 1600)
    total += marks
    if (step.done) {
      assert.equal(step.value.image.width, 1536)
      assert.ok(total > 3800)
      break
    }
  }
})

test('galleries keep spectators off the road and animate only in view', t => {
  const data = readFileSync(new URL('../public/people/gallery.bin', import.meta.url))
  const cast = readGallery(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength))
  const lettering = []
  const brush = new Proxy(
    {},
    { get: (_, key) => (key === 'fillText' ? label => lettering.push(label) : () => brush) }
  )
  const old = globalThis.document
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  t.after(() => {
    if (old) globalThis.document = old
    else delete globalThis.document
  })
  const cam = new T.PerspectiveCamera(52, 16 / 9, 0.12, 720)
  for (const track of Object.values(TRACKS)) {
    lettering.length = 0
    const root = new T.Group()
    const update = addFans(root, track, cast)
    assert.equal(lettering[0], track.name.toUpperCase())
    assert.equal(lettering.includes('TURBOLIDO'), track.id === 'lido' || track.id === 'nami')
    let draws = 0,
      triangles = 0
    root.traverse(m => {
      if (!m.isMesh) return
      draws++
      triangles += Math.min(m.geometry.drawRange.count, m.geometry.index.count) / 3
      assert.ok(Number.isFinite(m.geometry.boundingSphere.radius), m.name)
    })
    assert.ok(draws <= 6 && triangles <= 15000, track.id)
    assert.equal(root.children.length, 2)
    for (const stand of root.children) {
      const crowd = stand.getObjectByName('Cheering section')
      const bounds = crowd.geometry.boundingBox
      // Project each road edge into the gallery's local frame. The road is
      // nearest the front rail, which runs on the local x axis. Sample
      // around the *actual* stand, including those far from the grid.
      const station = Number(stand.name.split(' ').at(-1))
      assert.ok(Number.isFinite(station))
      const deck = stand.getObjectByName('Race deck').geometry.boundingBox
      // The deck supplies the gallery culling box before the actors arrive.
      // It must also enclose hats, hands and the full reach of a pennant.
      assert.ok(deck.clone().expandByScalar(0.33).containsBox(bounds), track.id + ' ' + station)
      if (track.id === 'nami' && station > 0) assert.ok(deck.min.y + stand.position.y < -1)
      if (track.id === 'delta' || track.id === 'vale') assert.ok(deck.min.y < -1)
      for (let s = station - 60; s < station + 80; s += 0.5) {
        for (const side of [-1, 1]) {
          const p = track.sample(s, side * track.edge(s, side))
          const q = stand.worldToLocal(new T.Vector3(p.x, p.y, p.z))
          assert.ok(bounds.distanceToPoint(q) > 2, track.id + ' ' + stand.name)
        }
      }
      const look = distance => {
        cam.position.copy(stand.localToWorld(new T.Vector3(0, 2.5, distance)))
        cam.lookAt(stand.localToWorld(new T.Vector3(0, 2.5, -1)))
      }
      look(12)
      const pose = (time, calm) => {
        update(time, cam, 1, calm)
        return crowd.morphTargetInfluences.slice()
      }
      assert.notDeepEqual(pose(0, false), pose(0.2, false))
      assert.ok(stand.visible && crowd.visible)
      const { userData } = crowd.material.map
      for (const waiting of [2, 1, 0]) {
        userData.wardrobePending = waiting
        update(0.3, cam, 1, false)
        assert.equal(crowd.visible, !waiting)
        assert.ok(stand.visible)
      }
      assert.equal(crowd.geometry.drawRange.start, 0)
      assert.ok(crowd.geometry.drawRange.count / 3 < 36000)
      // Sweep the gaze and gesture channels together. The visible crowd
      // must never leave the culling envelope, even between the two poses.
      const vertex = new T.Vector3()
      const count = crowd.geometry.attributes.position.count
      assert.ok(count > 24000 && count <= 32768)
      assert.ok(crowd.geometry.index.array.every(i => i < count))
      assert.ok(crowd.geometry.attributes.normal.array.every(Number.isFinite))
      for (const direction of [-1, 1]) {
        cam.position.copy(stand.localToWorld(new T.Vector3(direction * 14, 2.5, 16)))
        cam.lookAt(stand.localToWorld(new T.Vector3(0, 2.5, -1)))
        update(1.42 + direction, cam, 0.65, false)
        assert.equal(crowd.geometry.drawRange.start, crowd.geometry.userData.ranges[1][0])
        assert.ok(crowd.geometry.drawRange.count / 3 < 17500)
        for (let i = 0; i < count; i += 11) {
          crowd.getVertexPosition(i, vertex)
          assert.ok(bounds.distanceToPoint(vertex) < 0.0001)
        }
      }
      assert.deepEqual(pose(0.3, true), pose(1.2, true))
      look(60)
      update(1.5, cam, 1, false)
      assert.equal(crowd.geometry.drawRange.start, crowd.geometry.userData.ranges[2][0])
      assert.ok(stand.visible && crowd.visible)
      look(132)
      update(2, cam, 1, false)
      assert.ok(stand.visible && !crowd.visible)
      look(200)
      update(3, cam, 1, false)
      assert.equal(stand.visible, false)
    }
  }
})

test('small groups leave room for the stairs, paired conversations and viewing the race', () => {
  let seed = 17032
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (const side of [-1, 1])
    for (const front of [true, false])
      for (let i = 0; i < 96; i++) {
        const period = i % 2 === 1
        const row = audience(rand, side, front, period)
        const gaps = row.slice(1).map(({ x }, j) => x - row[j].x)
        assert.ok(Math.min(...gaps) > 0.48 && Math.max(...gaps) > 1)
        assert.ok(
          row.every(p => Math.abs(p.x) < 5 && p.z < (front ? -0.33 : -1.47) && p.z > (front ? -1.2 : -2.5))
        )
        const neighbours = row.filter(p => ['talk', 'listen'].includes(p.pose))
        assert.equal(neighbours.length, 2)
        assert.equal(row.filter(p => p.pose === 'flag').length, 1)
        assert.ok(row.every((p, i) => p.pose === 'watch' || row[i - 1]?.pose !== p.pose))
        assert.ok(neighbours[0].gaze > 1 && neighbours[1].gaze < -1)
        assert.ok(row.every(p => ['talk', 'listen'].includes(p.pose) || p.gaze * side > 0))
        if (period) assert.ok(row.every(p => p.pose !== 'phone'))
      }
})

test('a familiar face gets a different gesture without rerolling the rest of the stand', () => {
  let seed = 72865, calls = 0, repeats = 0, stands = 0
  const rand = () => {
    calls++
    return (seed = (seed * 16807) % 2147483647) / 2147483647
  }
  for (const id of ['nami', 'lido', 'delta', 'vale', 'spire', 'caldera'])
    for (let i = 0; i < 64; i++) {
      const played = []
      const period = id === 'delta' || id === 'vale'
      const side = i % 2 ? -1 : 1
      stands++
      for (const front of [true, false]) {
        for (const seat of audience(rand, side, front, period)) {
          const before = calls
          seat.slot = spectatorSlot(rand, id, seat, played)
          assert.equal(calls - before, 8)
          for (const other of played) {
            if (other.slot !== seat.slot) continue
            assert.ok(Math.abs(other.x - seat.x) >= 1.25)
            if (other.pose === seat.pose) repeats++
          }
          played.push(seat)
        }
      }
    }
  // In a busy row more people can watch quietly than there are faces.
  assert.ok(repeats < stands / 4)
})
