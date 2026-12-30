import assert from 'node:assert/strict'
import test from 'node:test'
import { TRACKS } from '../shared/track.js'
import { landscape, limestone } from '../client/lido-land.js'
import { nursery, orchards } from '../client/lido-plants.js'
import { marina } from '../client/lido-marina.js'
import { terraces } from '../client/lido-town.js'

test('the texture follows every closed sea stack over shelves and undercuts', () => {
  let stacks = 0,
    triangles = 0
  function inspect(rows, _paint, material) {
    if (!['islet', 'fault', 'crag'].includes(material)) return
    const length = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    // Each stack has a closed base and converges at the summit.
    if (length(rows[0][0], rows[0].at(-1)) > 1e-4 || length(rows.at(-1)[0], rows.at(-1)[1]) > 1e-4) return
    stacks++
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      const wrap = row.at(-1)[3] - row[0][3]
      assert.ok(wrap > 0 && Math.abs(wrap - Math.round(wrap)) < 1e-6, 'integer repeat at seam')
      assert.ok(Math.abs(row.at(-1)[4] - row[0][4]) < 1e-6, 'vertical seam')
      if (!i) continue
      for (let j = 0; j < row.length; j++) {
        const a = rows[i - 1][j],
          b = row[j]
        // Both sides of each quad must climb monotonically in texture space,
        // including where the rock folds back below an overhang.
        assert.equal(a[3], b[3])
        assert.ok(b[4] > a[4], 'inverted chart')
        assert.ok(length(a, b) <= 14 * (b[4] - a[4]), 'stretched texture')
        if (j) {
          assert.ok(row[j][3] > row[j - 1][3])
          triangles += 2
        }
      }
    }
  }
  const sink = { sheet: inspect, face() {}, beam() {}, box() {} }
  const stone = limestone(sink, TRACKS.lido)
  marina(sink, TRACKS.lido, stone, { bush() {}, contact() {} })
  assert.ok(stacks > 80 && triangles > 30000)
})

test('palm leaves reach the crown, bend under gravity and stay within the UV atlas', () => {
  let leaves = 0,
    high = 0,
    low = 0
  const sink = {
    face() {},
    sheet(rows, _paint, material) {
      if (material !== 'leaf') return
      leaves++
      const base = rows[0][1],
        tip = rows.at(-1)[1]
      const delta = tip[1] - base[1]
      if (delta > 2) high++
      if (delta < -2) low++
      assert.ok(Math.abs(base[1] - 10) < 0.5, 'leaf attached to the crown')
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i]
        for (const p of row) {
          assert.ok(p.every(Number.isFinite))
          assert.ok(p[3] > 0 && p[3] < 0.75 && p[4] > 0.25 && p[4] < 0.5)
          assert.ok(p[5] >= 0)
        }
        if (i) assert.ok(rows[i - 1][1][4] > row[1][4])
      }
    }
  }
  const track = TRACKS.lido
  const p = track.sample(1412, -14.53)
  nursery(sink, track).palm([p.x, 0, p.z], 10, p.heading + Math.PI, 1412)
  assert.ok(leaves > 20 && high > 0 && low > 0, 'layered canopy')
})

test('shop landings and treads are clear of street trees', () => {
  const track = TRACKS.lido
  const roots = [],
    surfaces = []
  const plant = p => roots.push(p)
  const plants = {
    palm: plant,
    cypress: plant,
    contact() {},
    bush() {},
    pine: plant,
    foliage() {},
    ledge() {}
  }
  // Project each trunk onto the horizontal footprint in the shop's local
  // frame. Include the flared foot and the initial lean of the tree.
  function record(p, w, d, yaw) {
    if (w >= 1.5 && d >= 0.17) surfaces.push([p, w, d, yaw])
  }
  function check(p, w, d, yaw) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    for (const [x, y, z] of roots) {
      if (p[1] < y - 0.25 || p[1] > y + 3.5) continue
      const dx = Math.abs((x - p[0]) * c + (z - p[2]) * s) - w * 0.5
      const dz = Math.abs((z - p[2]) * c - (x - p[0]) * s) - d * 0.5
      const gap = Math.hypot(Math.max(0, dx), Math.max(0, dz))
      assert.ok(gap > 0.8, 'blocked shop access at ' + p.join(', '))
    }
  }
  const sink = {
    sheet() {},
    beam() {},
    box(p, w, h, d, color, yaw, material) {
      if (material === 'trim') record(p, w, d, yaw)
    },
    face(points, color, material) {
      if (material !== 'trim' || points.length !== 4 || !points.every(p => p[1] === points[0][1])) return
      const [a, b, c, d] = points
      const middle = a.map((x, i) => (x + c[i]) * 0.5)
      const side = p => Math.hypot(p[0] - a[0], p[2] - a[2])
      record(middle, side(b), side(d), Math.atan2(b[2] - a[2], b[0] - a[0]))
    }
  }
  const land = landscape(sink, track)
  const plots = terraces(sink, track, land, plants)
  orchards(track, land, limestone(sink, track), plants, plots)
  assert.ok(roots.length > 200 && surfaces.length > 300)
  for (const surface of surfaces) check(...surface)
})

test('tilted boughs meet their limb at the baked branch root', () => {
  const root = [3, 9, -7]
  let count = 0
  const b = {
    face(points, colour, finish, uv) {
      const v = Math.floor(uv[1] * 4) * 0.25 + 0.21 * 0.25
      const t = (v - uv[1]) / (uv[3] - uv[1])
      for (let i = 0; i < 3; i++) {
        const bottom = (points[0][i] + points[1][i]) / 2
        const top = (points[2][i] + points[3][i]) / 2
        assert.ok(Math.abs(bottom + t * (top - bottom) - root[i]) < 1e-6)
      }
      count++
    }
  }
  const tree = nursery(b, TRACKS.delta)
  for (const tile of [0, 1, 2, 4]) tree.foliage(root, 2, 4, tile)
  assert.equal(count, 12)
})

test('stone extends to the water beside the coastal steps and market, with no iron promenade posts', () => {
  const track = TRACKS.lido
  let spans = 0
  const posts = []
  landscape({
    sheet(rows, color, mat) {
      if (color !== 0xe9d3af || mat !== 'walls') return
      spans++
      for (const r of rows) {
        assert.ok(r.every(p => p.every(Number.isFinite)))
        assert.ok(Math.abs(r[4][1] - r[0][1] - 0.93) < 1e-5)
        assert.ok(Math.abs(Math.hypot(r[4][0] - r[3][0], r[4][2] - r[3][2]) - 0.50) < 1e-5)
      }
    },
    face() {}, box() {},
    beam(p, q, w, d, color) { if (color === 0x323f45) posts.push(p) }
  }, track)
  assert.ok(spans > 95)
  assert.ok(posts.length > 10, 'keep the ironwork beside the harbour')
  for (let s = 138; s <= 722; s++) {
    const {x, z} = track.sample(s, -16.3)
    assert.ok(posts.every(p => Math.hypot(x-p[0], z-p[2]) > 1), 'modern promenade at ' + s)
  }
})

test('the inland terrace turns one course of limestone over its cap at the beach exit', () => {
  const track = TRACKS.lido
  const anchor = track.sample(856, 11.71)
  let seen = false
  landscape({
    sheet(rows, _color, material) {
      if (rows.length !== 4) return
      const base = rows[0]
      if (!base.some(p => Math.hypot(p[0] - anchor.x, p[2] - anchor.z) < 2.5)) return
      seen = true
      assert.equal(material, 'ashlar')
      for (let i = 1; i < base.length; i++) {
        const edge = rows.map(row => row[i])
        assert.ok(edge.every(p => p[3] === base[i][3] && p.every(Number.isFinite)))
        assert.ok(base[i][3] > base[i - 1][3])
        for (let j = 1; j < edge.length; j++) assert.ok(edge[j][4] > edge[j - 1][4])
        assert.equal(edge[2][1], edge[3][1])
      }
    },
    face() {},
    beam() {}
  }, track)
  assert.ok(seen)
})
