import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { chaseCamera } from '../client/chase-camera.js'
import { chevrons } from '../client/festival.js'

// Station, offset and approximate paving height at the occupied counters.
// Check both sides of the supper counter and both terraces in Pier Town.
const people = {
  nami: [
    [1083.8, 12, -0.15], [1104.7, 14.54, -0.2], [1112.7, 11.42, -0.15],
    [1113.5, 11.41, -0.18], [1185.1, 12, -0.24], [1198.75, 14.54, -0.19]
  ],
  lido: [
    [609.8, -12.91, -0.32], [612.1, -11.67, -0.3], [629.1, -11.93, -0.3],
    [646.07, -11.75, -0.3], [646.82, -13.47, -0.33]
  ],
  vale: [[237, -11.47, 0], [283, -13.1, 0], [3227, -13.5, 0], [3510, -14.35, 0], [3527, -13.76, 0]]
}

// At least two cues, with one close to the apex of each turn.
const bends = {
  nami: [[1018, 1128, 1041, 1112], [1168, 1218, 1204.5]],
  lido: [[618, 655, 645.5], [690, 735, 714.5], [845, 945, 867.5, 933.5], [1251, 1296, 1274]],
  vale: [
    [235, 285, 270], [340, 386, 372], [511, 566, 541.5], [617, 649, 638],
    [3190, 3225, 3210.5], [3258, 3295, 3276.5], [3420, 3535, 3451.5, 3528], [3688, 3740, 3706]
  ]
}

for (const [id, sites] of Object.entries(people)) {
  test(id + ' keeps market guests visible between the entry and apex boards', () => {
    const track = TRACKS[id]
    const boards = []
    let station, turn
    chevrons(new T.Group(), {
      ...track,
      sample(s, x, route) {
        if (Math.abs(x) > 10) {
          station = s
          turn = -Math.sign(x)
        }
        return track.sample(s, x, route)
      }
    }, (m, w, h, y, z) => boards.push({ station, turn, inverse: m.clone().invert(), w, h, y, z }))
    const stations = boards.map(b => b.station).sort((a, b) => a - b)
    for (const [start, end, ...apexes] of bends[id]) {
      const row = stations.filter(s => s >= start && s <= end)
      assert.ok(row.length >= 2 && row[0] <= start + 12 && row.at(-1) >= end - 15, 'entry and exit at ' + start)
      for (const apex of apexes) {
        const side = Math.sign(track.bend(apex))
        assert.ok(boards.some(b => b.turn === side && Math.abs(apex - b.station) < 8), 'apex at ' + apex)
      }
      assert.ok(row.every((s, i) => !i || s - row[i - 1] <= 20), 'gap at ' + start)
      assert.ok(row.length <= Math.ceil((end - start) / 14), 'crowded at ' + start)
    }
    if (id === 'vale') {
      const joust = stations.filter(s => s > 2920 && s < 2961)
      assert.deepEqual(joust.map(s => Math.round(s * 10)), [29273, 29350, 29427])
    }

    const camera = new T.PerspectiveCamera(55, 16 / 9, 0.12, 720)
    const rig = chaseCamera(camera, new T.Vector3())
    for (const [s, x, floor] of sites) {
      const p = track.sample(s, x)
      const nearby = boards.filter(b => b.station > s - 44 && b.station < s + 3)
      let visible = 0
      for (const lane of [-4, 0, 4]) for (const distance of [14, 22, 30, 38]) {
        rig.reset()
        rig.aim(track, { s: s - distance, x: lane, v: 47, steer: 0 }, 1 / 60, 6, 360, false, 'chase')
        // Intersect sightlines to chest, shoulders and head with each
        // actual sign plane, including its yaw towards the approaching car.
        for (const h of [1, 1.31, 1.58]) {
          const point = new T.Vector3(p.x, p.y + floor + h, p.z)
          const screen = point.clone().project(camera)
          if (Math.max(Math.abs(screen.x), Math.abs(screen.y), Math.abs(screen.z)) > 1) continue
          visible++
          for (const b of nearby) {
            const eye = camera.position.clone().applyMatrix4(b.inverse)
            const actor = point.clone().applyMatrix4(b.inverse)
            const t = (b.z - actor.z) / (eye.z - actor.z)
            if (t <= 0 || t >= 1) continue
            const hit = actor.lerp(eye, t)
            assert.ok(Math.abs(hit.x) > b.w / 2 || Math.abs(hit.y - b.y) > b.h / 2, b.station + ' hides ' + s)
          }
        }
      }
      assert.ok(visible > 0, 'guest out of shot at ' + s)
    }
  })
}
