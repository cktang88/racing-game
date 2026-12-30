import test from 'node:test'
import assert from 'node:assert/strict'
import { TRACKS } from '../shared/track.js'
import { surfaceAt } from '../client/districts.js'
import { landscape } from '../client/lido-land.js'
import { sandProfile } from '../client/lido-cove.js'
import { duneSteps } from '../client/lido-dunes.js'
import { strandSteps } from '../client/lido-strand.js'
import { finishBuild } from '../client/build-steps.js'

const track = TRACKS.lido

test('wrack stays above the sea and outside the tyre line within the near-detail budget', () => {
  const road = Array.from({ length: 360 }, (_, i) => track.sample(710 + i * 0.45))
  for (const compact of [false, true]) {
    const vertices = []
    let tris = 0,
      branches = 0
    const sink = {
      face(points) {
        vertices.push(...points)
        tris += points.length - 2
      },
      beam(a, b, r, t, shade, sides) {
        vertices.push(a, b)
        tris += sides * 2
        branches++
      },
      sheet(rows) {
        for (const row of rows) vertices.push(...row)
        tris += (rows.length - 1) * (rows[0].length - 1) * 2
      }
    }
    finishBuild(strandSteps(sink, track, compact))
    assert.ok(branches > 10 && tris > 1500 && tris < (compact ? 2600 : 4000))
    let distance = Infinity
    for (const [x, y, z] of vertices) {
      assert.ok(y > 0.2)
      for (const p of road) distance = Math.min(distance, (p.x - x) ** 2 + (p.z - z) ** 2)
    }
    assert.ok(distance > 9.5 ** 2)
  }
})

test('the cove runs from the buried lip of the sand lane to the sea with no folds or open wet seam', () => {
  const beds = []
  const sink = {
    sheet(rows, color, material) {
      if (material === 'dune' || material === 'strand') beds.push({ rows, material })
    },
    face() {},
    beam() {}
  }
  const land = landscape(sink, track)
  const wet = beds.find(b => b.material === 'strand').rows
  const dry = beds.find(b => b.rows[0].at(-1) === wet[0][0]).rows
  assert.ok(dry.length > 90)
  const area = (a, b, c) => (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])
  for (const { rows } of beds) {
    for (let i = 1; i < rows.length; i++) {
      for (let j = 1; j < rows[i].length; j++) {
        const a = rows[i - 1][j - 1],
          b = rows[i - 1][j],
          c = rows[i][j],
          d = rows[i][j - 1]
        assert.ok(area(a, b, c) > 0 && area(a, c, d) > 0)
      }
    }
  }
  for (let i = 0; i < wet.length; i++) {
    assert.deepEqual(dry[i].at(-1), wet[i][0])
    assert.equal(wet[i].at(-1)[1], 0)
  }
  const lip = beds.find(b => b.material === 'dune' && b.rows[0][0] === dry.at(-1)[0]).rows
  const period = track.length / Math.round(track.length / 18)
  const start = lip.at(-1)[0][4] * period
  assert.equal(surfaceAt(track, start + 0.01), 'beach')
  assert.notEqual(surfaceAt(track, start - 0.01), 'beach')
  for (const [inner, outer] of [...lip, ...dry]) {
    const s = inner[4] * period
    const road = track.sample(s).y
    assert.ok((0.5 - inner[3]) * 18 < track.edge(s, -1))
    assert.ok(inner[1] < road && outer[1] > road)
  }
  const bank = beds.find(b => b.material === 'dune' && b.rows[0][0][3] > 0.5).rows
  for (const row of bank) {
    const s = row[0][4] * period
    if (s < 758 || s > 852) continue
    const road = track.sample(s).y
    assert.ok(row[0][1] < road - 0.1 && row[2][1] > road - 0.13)
    assert.ok(row.at(-1)[1] < road + land.shoulder(s))
    for (let i = 1; i < row.length; i++) {
      const p = row[i],
        q = row[i - 1]
      const grade = Math.abs((p[1] - q[1]) / ((p[3] - q[3]) * 18))
      assert.ok(grade < 0.63)
    }
  }
})

test('the berm grades into the tidal slope below the angle of repose and both palms meet the dune', () => {
  for (let s = 722; s < 859; s++) {
    const { shore, ridge, elevation } = sandProfile(track, s)
    for (let d = ridge; d < shore; d += 0.2) {
      const slope = (elevation(d) - elevation(d + 0.2)) / 0.2
      assert.ok(slope > 0 && slope < 0.58)
    }
  }
  for (const s of [727, 736]) {
    const { p, elevation } = sandProfile(track, s)
    assert.ok(elevation(14.53) > p.y - 0.49)
  }
})

test('the grass roots, shrubs and rock heads keep clear of the driving lane on both tiers', () => {
  const road = Array.from({ length: 230 }, (_, i) => track.sample(695 + i * 0.8))
  function clearance([x, y, z]) {
    assert.ok([x, y, z].every(Number.isFinite))
    let distance = Infinity
    for (const p of road) distance = Math.min(distance, (p.x - x) ** 2 + (p.z - z) ** 2)
    return Math.sqrt(distance)
  }
  for (const compact of [false, true]) {
    let blades = 0,
      ledges = 0
    const sink = {
      face(points, paint, material, uv) {
        if (material !== 'leaf') return
        assert.ok(uv.every(u => u > 0 && u < 1))
        for (const p of points) assert.ok(clearance(p) > 9.5)
        blades++
      },
      sheet() {}
    }
    const stone = {
      stack(p, yaw, rx, rz) {
        assert.ok(clearance(p) - 1.6 * Math.max(rx, rz) > 9)
        ledges++
      }
    }
    const plants = {
      foliage(p) {
        assert.ok(clearance(p) > 9.7)
      }
    }
    finishBuild(duneSteps(sink, track, stone, plants, compact, () => 1.25))
    assert.ok(ledges > 6)
    assert.ok(blades > 200 && blades < (compact ? 975 : 2000))
  }
})
