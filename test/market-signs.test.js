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

function survey(track) {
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
  }, (m, w, h, y, z) => boards.push({ station, turn, matrix: m, inverse: m.clone().invert(), w, h, y, z }))
  return boards.sort((a, b) => a.station - b.station)
}

for (const [id, sites] of Object.entries(people)) {
  test(id + ' keeps market guests visible between the entry and apex boards', () => {
    const track = TRACKS[id]
    const boards = survey(track)
    const stations = boards.map(b => b.station)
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

// Entry, exit and apex stations for runs that had five or more tablets
// less than ten metres apart. Include both peaks of the double bends.
const sweeps = {
  lido: [
    [319, 360, 353], [460, 514, 487], [1656, 1695, 1681], [1880, 1922, 1901.5],
    [1951, 2006, 1988], [2620, 2657, 2640]
  ],
  caldera: [
    [290, 349, 329], [572, 622, 611], [685, 790, 705, 770], [842, 891, 864.5],
    [1123, 1177, 1144], [1295, 1354, 1320], [1393, 1484, 1466], [2010, 2118, 2027.5, 2108],
    [2299, 2338, 2322], [2386, 2423, 2407], [2616, 2711, 2636, 2672]
  ],
  spire: [
    [1562, 1602, 1582], [2750, 2790, 2773.5], [2891, 2923, 2914.5], [3127, 3176, 3152],
    [3485, 3539, 3505.5], [3844, 3884, 3860.5], [3931, 3961, 3950.5]
  ],
  delta: [[3243, 3283, 3267.5], [5280, 5319, 5309]],
  vale: [[720, 759, 740], [1557, 1606, 1581], [1652, 1689, 1674.5], [3088, 3127, 3117]]
}

for (const [id, runs] of Object.entries(sweeps)) {
  test(id + ' opens long turns without losing the approach, apex or exit', () => {
    const track = TRACKS[id]
    const boards = survey(track)
    for (const [start, end, ...apexes] of runs) {
      const row = boards.filter(b => b.station >= start - 0.1 && b.station <= end + 0.1)
      assert.ok(row.length >= 2 && row[0].station <= start + 1 && row.at(-1).station >= end - 1, start)
      for (const apex of apexes) {
        const turn = Math.sign(track.bend(apex))
        assert.ok(row.some(b => b.turn === turn && Math.abs(apex - b.station) < 5), 'apex at ' + apex)
      }
      let dense = 1
      for (let i = 1; i < row.length; i++) {
        const gap = row[i].station - row[i - 1].station
        assert.ok(gap < 20, 'blind gap at ' + row[i].station)
        dense = gap < 10 ? dense + 1 : 1
        assert.ok(dense < 5, 'crowded at ' + row[i].station)
      }
      for (const aspect of [16 / 9, 390 / 844]) {
        const camera = new T.PerspectiveCamera(55, aspect, 0.12, 720)
        const rig = chaseCamera(camera, new T.Vector3())
        for (const x of [-4, 0, 4]) {
          rig.reset()
          rig.aim(track, { s: start - 32, x, v: 40, steer: 0 }, 1 / 60, 6, 360, false, 'chase')
          const inView = row.some(b => {
            const point = new T.Vector3().setFromMatrixPosition(b.matrix).project(camera)
            return Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) < 1
          })
          assert.ok(inView, 'approach at ' + start)
        }
      }
    }
  })
}

test('Lido keeps a clear line through Marina Cut, the yacht bend and Bella Riva', () => {
  const track = TRACKS.lido
  const boards = survey(track)
  // The yachts line one long right with two peaks. Two braking numbers
  // also stand between them, so six arrows are enough for the whole turn.
  for (const [start, end, limit, peaks, approaches] of [
    [1178, 1198, 2, [1194], [1148, 1160, 1172]],
    [2244, 2357, 6, [2262.5, 2345.5], [2212, 2240, 2254, 2264, 2278, 2300, 2315, 2334]],
    [2389, 2435, 4, [2413.5], [2357, 2380, 2394, 2401]]
  ]) {
    const row = boards.filter(b => b.station >= start && b.station <= end)
    assert.ok(row.length <= limit, 'crowded at ' + start)
    assert.ok(row[0].station <= start + 1 && row.at(-1).station >= end - 1, 'entry and exit at ' + start)
    for (const apex of peaks) {
      const turn = Math.sign(track.bend(apex))
      assert.ok(row.some(b => b.turn === turn && Math.abs(b.station - apex) < 4), 'apex at ' + apex)
    }
    for (const aspect of [16 / 9, 390 / 844]) {
      const camera = new T.PerspectiveCamera(55, aspect, 0.12, 720)
      const rig = chaseCamera(camera, new T.Vector3())
      for (const x of [-4, 0, 4]) for (const s of approaches) {
        rig.reset()
        rig.aim(track, { s, x, v: 40, steer: 0 }, 1 / 60, 6, 360, false, 'chase')
        const visible = row.some(b => {
          if (b.station <= s || b.station > s + 60) return false
          const p = new T.Vector3(0, b.y, b.z).applyMatrix4(b.matrix).project(camera)
          return Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) < 1
        })
        assert.ok(visible, 'missing turn cue within 60 m at ' + s)
      }
    }
  }
})
