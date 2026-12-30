import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS, CUT_WIDTH, FORK_X, HALF_WIDTH } from '../shared/track.js'
import { splitStreets } from '../client/districts.js'
import { roadSections, ribbons } from '../client/ribbons.js'
import { finishBuild } from '../client/build-steps.js'
import { spillMaterial, stoneJoins } from '../client/stone-joins.js'
import { looseSurface, looseSurfaceSteps } from '../client/loose-surface.js'

test('only the spur brings a narrow fan onto either side of the shared junction', () => {
  for (const track of [TRACKS.spire, TRACKS.caldera]) {
    for (const section of roadSections(track).filter(s => s.route)) {
      const scene = new T.Group()
      const { strip, flush } = ribbons(scene, track)
      const road = new T.MeshLambertMaterial()
      road.wearMap = new T.Texture()
      const join = stoneJoins(track, strip, () => road)
      const [lane] = splitStreets(track, [section])
      join(lane)
      flush()
      if (lane.surface === 'steel') {
        assert.equal(scene.children.length, 0)
        continue
      }
      const { uv, uv1 } = scene.children[0].geometry.attributes
      const inside = lane.cut.side === 1 ? 0 : 6
      const outside = 6 - inside
      const x = j => (uv.getX(j) - 0.5) * lane.cut.side * (2 * HALF_WIDTH)
      assert.ok(Math.abs(x(inside) - FORK_X) < 1e-5)
      assert.ok(Math.abs(x(outside) - HALF_WIDTH) < 1e-5)
      assert.ok(Math.abs(Math.abs(uv1.getX(6) - uv1.getX(0)) - CUT_WIDTH / HALF_WIDTH) < 1e-5)
      let seams = 0,
        folded = 0
      for (let row = 0; row < uv.count; row += 7) {
        const edge = uv1.getY(row + inside)
        const verge = uv1.getY(row + outside)
        if (verge === 0 && edge === 0) seams++
        if (edge === 1 && verge < 0.25) folded++
      }
      assert.equal(seams, 2)
      assert.ok(folded > 2, 'fade quickly toward the median stripe')
    }
  }
})

test('a single sliced fan leaves full coverage at the source and broken wheel marks beyond it', async () => {
  const { approachDust } = await import('../client/approach-dust.js?cold')
  const work = approachDust()
  assert.equal(work.next().done, false)
  const first = finishBuild(work)
  const next = finishBuild(approachDust())
  assert.notEqual(first, next)
  assert.equal(first.image.data, next.image.data)
  assert.equal(first.channel, 1)
  const { data, width, height } = first.image
  const row = y => Array.from({ length: width }, (_, x) => data[(y * width + x) * 4 + 1])
  for (let y = 0; y < 4; y++) {
    assert.ok(row(y).every(a => a === 255))
    assert.ok(row(height - 1 - y).every(a => a === 0))
  }
  const lip = row(Math.round(height * 0.21))
  assert.ok(lip.filter(a => a > 211).length > 48)
  assert.ok(lip.filter(a => a < 97).length > 48)
  const tail = row(Math.round(height * 0.59))
  const tracks = tail.filter(a => a > 82).length
  assert.ok(tracks > 10 && tracks < 90)
})

test('the loose bank sits above the approach fan no matter where the camera points', () => {
  const scene = new T.Group()
  const track = TRACKS.vale
  const { strip, flush } = ribbons(scene, track)
  const road = new T.MeshLambertMaterial()
  road.wearMap = new T.Texture()
  const paint = new T.MeshLambertMaterial()
  paint.userData.painted = true
  strip(paint, -4, -3, 0.01, 0.01, 610, 615)
  const fan = spillMaterial(track, road)
  strip(fan, -9, 9, 0.012, 0.012, 605, 615, 1, 0.35, 0, true, [0, 1, 1, 0])
  const sand = spillMaterial(track, road, true)
  strip(sand, 5, 9, 0.041, 0.041, 610, 620, 1, 0.48, 0, true, [1, 0, 0, 1])
  let earth
  looseSurface(scene, track, false, { load: () => new T.Texture() }, bank => {
    earth = bank
    strip(bank, -9, -3, 0.041, 0.041, 610, 620, 1, 0.55, 0, false, [0, 1, 0, 1])
  })
  flush()
  const order = mat => scene.children.find(m => m.material === mat).renderOrder
  assert.ok(order(paint) < order(fan))
  assert.ok(order(fan) < order(earth))
  assert.equal(order(earth), order(sand))
})

test('chips on both grades touch the deck and share the existing culled gravel draw', () => {
  const track = {
    ...TRACKS.caldera,
    dirt: [],
    sample: (s, x) => ({ x, y: 0.02 * s, z: -s, heading: 0 })
  }
  const road = new T.MeshLambertMaterial()
  road.wearMap = new T.Texture()
  const join = stoneJoins(
    track,
    () => {},
    () => road
  )
  const fans = splitStreets(track, roadSections(track)).map(join).filter(Boolean)
  const loader = { load: () => new T.Texture() }
  const matrix = new T.Matrix4()
  const point = new T.Vector3()
  const camera = new T.PerspectiveCamera()
  for (const light of [false, true]) {
    const scene = new T.Group()
    const show = finishBuild(looseSurfaceSteps(scene, track, light, loader, () => {}, fans))
    assert.equal(scene.children.filter(m => m.isInstancedMesh).length, 1)
    const mesh = scene.getObjectByName('Scattered gravel')
    const positions = mesh.geometry.attributes.position
    for (const { start, run } of fans) {
      camera.position.set(0, 0.02 * start + 2, -start + 9)
      show(camera)
      assert.ok(mesh.count > 0 && mesh.count <= (light ? 24 : 48))
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix)
        const d = (-matrix.elements[14] - start) / run
        assert.ok(d > 0 && d < 1)
        let below = false,
          above = false
        for (let j = 0; j < positions.count && !(below && above); j++) {
          point.fromBufferAttribute(positions, j).applyMatrix4(matrix)
          const height = point.y + 0.02 * point.z
          if (height < 0) below = true
          if (height > 0.012) above = true
        }
        assert.ok(below && above, 'a chip must meet the road and break the dust surface')
      }
    }
    camera.position.set(0, 2, 0)
    show(camera)
    assert.equal(mesh.count, 0)
  }
})

test('clay, salt, beach and farm tracks carry their own scan onto the next deck without crossing a split', () => {
  const cases = {
    caldera: [
      [666, 'hardpan', 1],
      [1252, 'saltpan', -1],
      [1520, 'hardpan', -1]
    ],
    vale: [
      [615, 'arena', -1],
      [870, 'arena', 1],
      [1810, 'arena', 1]
    ],
    lido: [
      [714, 'beach', -1],
      [858, 'beach', 1]
    ],
    spire: [
      [854, 'gravel', 1],
      [1650, 'hardpan', -1],
      [3590, 'haul', -1],
      [4040, 'haul', 1]
    ],
    delta: [
      [316, 'arena', 1],
      [6010, 'arena', -1]
    ]
  }
  for (const [id, transitions] of Object.entries(cases)) {
    const track = TRACKS[id]
    const maps = new Map()
    const paving = (deck, haul) => {
      const key = haul ? 'haul' : deck
      if (!maps.has(key)) {
        const road = new T.MeshLambertMaterial({ map: new T.Texture() })
        road.wearMap = new T.Texture()
        maps.set(key, road)
      }
      return maps.get(key)
    }
    const deposits = new Map()
    const masks = new Set()
    const strip = (material, left, right, low, high, a, b, repeats, step, route, road, panel) => {
      if (!material.userData.spill) return
      masks.add(material.alphaMap)
      assert.equal(route, 0)
      assert.ok(road && a < b && a >= 0 && b <= track.length)
      assert.equal(material.depthWrite, false)
      for (const cut of track.cuts)
        for (const boundary of [cut.start, cut.end])
          assert.ok(a >= boundary || b <= boundary, id + ' ' + boundary)
      const forward = panel[2] === 0
      deposits.set(forward ? a : b, { material, direction: forward ? 1 : -1, length: b - a })
    }
    const join = stoneJoins(track, strip, paving, new T.MeshLambertMaterial())
    for (const section of splitStreets(track, roadSections(track))) join(section)
    assert.equal(masks.size, 1, id)
    for (const [seam, name, dir] of transitions) {
      const { material, direction, length } = deposits.get(seam)
      assert.equal(direction, dir)
      assert.equal(material.map, maps.get(name).map)
      assert.equal(material.wearMap, maps.get(name).wearMap)
      assert.ok(length > 7 && length < 15)
    }
  }
})
