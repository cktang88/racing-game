import assert from 'node:assert/strict'
import test from 'node:test'
import { TRACKS } from '../shared/track.js'
import { arcades } from '../client/lido-marina.js'

function masonry() {
  const recesses = [],
    vaults = [],
    caps = [],
    pillars = [],
    bases = [],
    walls = []
  arcades(
    {
      face(points, colour) {
        if (colour === 0x183346) recesses.push(points)
      },
      sheet([soffit, edge], colour) {
        if (colour === 0x776957) vaults.push([soffit, edge])
        if (colour === 0xede2d2) walls.push(edge)
      },
      box(p, w, h, d, colour, yaw) {
        if (colour === 0xc3b39b) caps.push({ p, w, d, yaw })
        if (colour === 0xae9e82) pillars.push({ p, h })
        if (colour === 0x817d73) bases.push({ p, w, h, d, yaw })
      },
      beam() {}
    },
    TRACKS.lido
  )
  return { recesses, vaults, caps, walls, pillars, bases }
}

function covers({ p, w, d, yaw }, [x, , z]) {
  const dx = x - p[0],
    dz = z - p[2]
  return (
    Math.abs(dx * Math.cos(yaw) + dz * Math.sin(yaw)) <= w / 2 &&
    Math.abs(dz * Math.cos(yaw) - dx * Math.sin(yaw)) <= d / 2
  )
}

test('Lido viaduct piers support each stepped capital down to the water', () => {
  const { pillars, caps, bases } = masonry()
  assert.equal(bases.length, 28)
  assert.equal(caps.length, 56)
  for (const cap of caps) {
    const support = pillars.find(({ p, h }) => covers(cap, p) && Math.abs(p[1] + h / 2 - cap.p[1]) < 1e-7)
    assert.ok(support, 'floating cap')
    const foot = bases.find(base => covers(base, support.p))
    assert.ok(foot && foot.p[1] - foot.h / 2 <= 0, 'foot above the water')
    assert.ok(support.p[1] - support.h / 2 <= foot.p[1] + foot.h / 2)
  }
})

test('Lido shortcut vaults remain level on the climbs and land on the pier capitals', () => {
  const { vaults, walls, caps } = masonry()
  assert.equal(vaults.length, 25)
  for (const [outer, inner] of vaults) {
    const wall = walls.shift()
    let imbalance = 0
    for (let i = 0; i < outer.length; i++) {
      const y = outer[i][1]
      assert.ok(Math.abs(y - outer.at(-1 - i)[1]) < 1e-7, 'skewed vault')
      assert.equal(y, inner[i][1])
      assert.ok(wall[i][1] - y > 0.57, 'arch cuts through the deck')
      if (i) {
        const delta = j => (outer[i][j] + inner[i][j] - outer[i - 1][j] - inner[i - 1][j]) / 2
        imbalance += Math.hypot(delta(0), delta(2)) * (i < outer.length / 2 ? 1 : -1)
      }
    }
    assert.ok(Math.abs(imbalance) < 0.03, 'off-centre keystone on a bend')
    for (const point of [outer[0], inner[0], outer.at(-1), inner.at(-1)]) {
      const seated = caps.some(cap => Math.abs(cap.p[1] - point[1]) < 1e-7 && covers(cap, point))
      assert.ok(seated, 'arch ends outside the capital')
    }
  }
})

test('Lido waterfront recesses rise symmetrically from a common waterline', () => {
  const { recesses } = masonry()
  assert.equal(recesses.length, 72 * 14)
  while (recesses.length) {
    const arch = recesses.splice(0, 14)
    for (const [i, [a, b, c]] of arch.entries()) {
      assert.equal(a[1], 0)
      assert.equal(b[1], 0)
      assert.ok(Math.abs(c[1] - arch[13 - i][3][1]) < 1e-7)
    }
  }
})
