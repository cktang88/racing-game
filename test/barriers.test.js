import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { crashRail, railing, railPath, railProfile } from '../client/barriers.js'
import { medianBand } from '../client/median.js'
import { ribbons, roadSections } from '../client/ribbons.js'
import { splitStreets } from '../client/districts.js'
import { districtSetting } from '../client/road-setting.js'
import { buildDeck } from '../client/road-furniture.js'
import { finishBuild } from '../client/build-steps.js'
import { signSteps } from '../client/signs.js'
import { villageBatch } from '../client/hamlet.js'

const loader = { load: () => new T.Texture() }

for (const track of Object.values(TRACKS)) {
  test(track.name + ' batches its roadside materials and uses the matching starter scans', async t => {
    const old = globalThis.document
    t.after(() => {
      if (old) globalThis.document = old
      else delete globalThis.document
    })
    const brush = new Proxy({}, { get: () => () => brush })
    globalThis.document = { createElement: () => ({ getContext: () => brush }) }
    const group = new T.Group()
    const { strip, flush } = ribbons(group, track)
    buildDeck(track, strip, false, loader)
    flush()
    const city = track.id === 'lido' || track.id === 'nami'
    const court = track.id === 'delta' || track.id === 'vale'
    const materials = new Set(group.children.map(o => o.material.name))
    const underside = group.children.find(o => o.material.name === 'Road underside')
    assert.equal(underside.material.side, T.DoubleSide)
    const quay = group.children.find(o => o.material.name === 'Quay retaining wall')
    assert.equal(!!quay, city)
    const decks = group.children.filter(o => o.material.wearMap && !o.material.transparent)
    assert.ok(decks.length > 0)
    for (const mesh of group.children) {
      if (mesh !== underside && mesh !== quay && !mesh.material.userData.wallScale) continue
      assert.ok(decks.every(deck => deck.renderOrder < mesh.renderOrder), 'paving writes depth first')
      assert.ok(mesh.renderOrder < 4, 'visible retaining walls occlude the far terrain')
    }
    assert.equal(materials.has('Grid paint'), city)
    assert.equal(materials.has('Finish paint'), city)
    assert.equal(materials.has('Finish inlay'), court)
    if (track.id === 'lido') {
      const deck = new T.Box3().setFromObject(group)
      assert.equal(deck.min.y, 0, 'retaining walls must stop at the projected waterline')
    }
    const trail = group.children.filter(m => ['Weathered timber', 'Split oak'].includes(m.material.name))
    assert.equal(trail.length, Number(track.id !== 'nami'))
    if (trail.length) {
      const { position, uv } = trail[0].geometry.attributes
      assert.ok(uv.count > 200 && uv.count === position.count)
      assert.ok(position.array.every(Number.isFinite))
      assert.equal(trail[0].material.map.wrapT, T.RepeatWrapping)
      const kit = JSON.parse(
        await readFile(new URL('../public/first/' + track.id + '.json', import.meta.url))
      )
      assert.ok(kit['/road/timber.webp'] && kit['/road/timber-n.webp'])
    }
    if (track.id === 'spire' || track.id === 'lido') {
      const beach = track.id === 'lido'
      // The front-facing scans must still be visible from above when
      // seen from the opposite lane on the seaward or forest side.
      const deck = group.children.find(
        m => !m.material.transparent && m.material.userData.deck === (beach ? 'beach' : 'forest')
      )
      const { uv, normal } = deck.geometry.attributes
      const sides = [0, 0]
      for (let i = 0; i < uv.count; i++) {
        const x = (uv.getX(i) - 0.5) * 18
        if (Math.abs(x) < 9.05) continue
        assert.ok(normal.getY(i) > 0.35, 'bank faces down at ' + x)
        sides[Number(x > 0)]++
      }
      assert.ok(sides.every(count => count > 500), 'shoulder on both sides of the lane')
      t.mock.method(T.TextureLoader.prototype, 'load', loader.load)
      const timber = trail[0]
      const props = new T.Group()
      finishBuild(signSteps(props, track, timber.material))
      const posts = props.children.filter(m => m.isInstancedMesh && m.material === timber.material)
      const camera = new T.PerspectiveCamera()
      const point = new T.Vector3()
      const matrix = new T.Matrix4()
      const rail = timber.geometry.attributes.position
      for (const s of beach ? [725, 738, 765, 790, 835, 850] : [266, 461, 493, 705]) {
        camera.position.copy(track.sample(s))
        camera.lookAt(new T.Vector3().copy(track.sample(s + 10)))
        camera.updateMatrixWorld()
        props.userData.signals(null, camera, 0, null, 0, true)
        let beam = Infinity,
          post = Infinity
        for (let i = 0; i < rail.count; i++)
          beam = Math.min(beam, point.fromBufferAttribute(rail, i).distanceTo(camera.position))
        for (const mesh of posts)
          for (let i = 0; i < mesh.count; i++) {
            mesh.getMatrixAt(i, matrix)
            post = Math.min(post, point.setFromMatrixPosition(matrix).distanceTo(camera.position))
          }
        // Only the step down to the shortcut needs protection in the grove.
        assert.equal(beam < 16, !!track.branch(s), 'raised beam at ' + s)
        assert.equal(post < 16, !!track.branch(s), 'timber post at ' + s)
      }
    }
    if (track.id === 'vale') {
      t.mock.method(T.TextureLoader.prototype, 'load', loader.load)
      const walls = group.children.filter(m => m.material.name === 'Bellfort retaining wall')
      assert.equal(walls.length, 1)
      const { material, geometry } = walls[0]
      const { masonry } = villageBatch(group, false).materials
      assert.equal(material.map, masonry.map)
      assert.equal(material.normalMap, masonry.normalMap)
      const { uv, position } = geometry.attributes
      const p = i => new T.Vector3().fromBufferAttribute(position, i)
      for (let i = 0; i < uv.count; i += 2) {
        assert.equal(uv.getX(i), uv.getX(i + 1), 'stone courses run along the road')
        const depth = p(i).distanceTo(p(i + 1))
        assert.ok(Math.abs(uv.getY(i + 1) - uv.getY(i) + 0.216 * depth) < 0.00005)
      }
    }
    const rails = group.children.filter(o => ['Nami barrier', 'Crash rail'].includes(o.material.name))
    const starter = JSON.parse(
      await readFile(new URL('../public/first/' + track.id + '.json', import.meta.url))
    )
    if (track.id === 'spire' || track.id === 'caldera') {
      assert.equal(rails.length, 0, 'no metal guard or hazard paint atlas on a wild course')
      assert.ok(!Object.keys(starter).some(url => url.includes('-rail-')))
      const name = track.id === 'spire' ? 'Shale bank' : 'Volcanic bank'
      const banks = group.children.filter(o => o.material.name === name)
      assert.equal(banks.length, 1, 'the banks and retaining wall share a single draw')
      const { material, geometry } = banks[0]
      assert.equal(material.metalness, 0)
      assert.equal(material.normalMap.wrapT, T.RepeatWrapping)
      const scan = track.id === 'spire' ? 'seam' : 'plate'
      assert.ok(starter['/caldera/' + scan + '.webp'] && starter['/caldera/' + scan + '-n.webp'])
      const { position, uv, normal } = geometry.attributes
      assert.ok(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite))
      for (let i = 0; i < uv.count; i += 2) {
        assert.equal(uv.getX(i), uv.getX(i + 1))
        assert.ok(uv.getY(i + 1) <= uv.getY(i))
      }
      return
    }
    assert.equal(rails.length, 1)
    const { material, geometry } = rails[0]
    assert.equal(material.normalMap.wrapT, T.RepeatWrapping)
    assert.equal(material.roughnessMap, material.metalnessMap)
    assert.equal(material.roughnessMap, material.aoMap)
    const panels = new Set()
    const { uv, position } = geometry.attributes
    for (let j = 0; j < uv.count; j += 2) {
      const a = uv.getX(j),
        b = uv.getX(j + 1)
      assert.ok(a > 0 && b < 1 && b > a)
      assert.equal(Math.floor(4 * a), Math.floor(4 * b))
      panels.add(a)
    }
    assert.equal(panels.size, track.id === 'lido' ? 3 : 12)
    if (track.id === 'lido') {
      assert.equal(group.children.filter(o => o.material.name === 'Travertine abutment').length, 1)
      for (const u of panels)
        assert.equal(Math.floor(4 * u), 0, 'the start grid is the only city barrier on Lido')
    }
    assert.ok(position.array.every(Number.isFinite))
    assert.ok(geometry.attributes.normal.array.every(Number.isFinite))
    let bytes = 0
    for (const pass of ['diff', 'orm', 'normal']) {
      const url = railPath(track.id, pass)
      const map = await readFile(new URL('../public' + url, import.meta.url))
      assert.equal(map.toString('ascii', 8, 12), 'WEBP')
      bytes += map.length
      assert.equal(Buffer.from(starter[url], 'base64').toString('ascii', 8, 12), 'WEBP')
    }
    assert.ok(bytes < 555000, bytes + ' byte rail set')
  })

  test(track.name + ' reserves metal beams and reflectors for modern streets', () => {
    const trim = {}
    for (const section of splitStreets(track, roadSections(track))) {
      const profile = railProfile(track, section.rail, section.id)
      const setting = districtSetting(track.id, section.id)
      if (!setting) {
        assert.ok(profile.lens)
        continue
      }
      assert.ok(profile.stone || profile.split || profile.wood || profile.rock || profile.dune)
      assert.ok(!profile.lens && !profile.beam && !profile.twin)
      const check = (material, a, b, left, right) => {
        assert.ok(!profile.dune, 'no rail geometry on the open beach')
        assert.notEqual(material, trim, 'no luminous strip')
        for (const h of [left, right]) {
          for (const t of [0, 0.26, 0.5, 0.91, 1]) {
            const s = section.start + (section.end - section.start) * t
            const height = typeof h === 'function' ? h(t, s) : h
            assert.ok(height > 0 && height <= profile.top + 1e-6, section.id + ' height ' + height)
          }
        }
      }
      railing(track, section, check, {}, trim, false, {})
    }
  })

  test(track.name + ' retracts every rail cross-section under both overhangs at splits and merges', () => {
    const trim = new T.MeshBasicMaterial()
    const mat = crashRail(track, loader, false)
    const sections = splitStreets(track, roadSections(track)).filter(s => s.cut)
    for (const section of sections) {
      const { start, end, cut, route, rail } = section
      const { wall, top } = railProfile(track, rail, section.id)
      let pieces = 0
      const check = (material, x1, x2, left, right) => {
        pieces++
        for (let s = start; s <= end; s += 0.25) {
          const t = (s - start) / (end - start)
          const d = Math.min(s - cut.start, cut.end - s)
          for (const height of [left(t, s), right(t, s)]) {
            assert.ok(height > 0 && height <= top + 1e-6)
            if (d < 2.6) assert.ok(height <= 0.06)
          }
          if (d === 0) {
            assert.ok(left(t, s) <= 0.0241 && right(t, s) <= 0.0241)
            const x = a => (typeof a === 'function' ? a(s) : a)
            assert.ok(Math.abs(x(x1) - x(x2)) < 1e-6)
          }
        }
      }
      const band = (material, a, b, y, z, size, type, uv) =>
        medianBand(check, section, material, a, b, y, z, size, type, uv, wall)
      railing(track, section, band, mat, trim, true)
      assert.ok(pieces >= 7)
    }
  })
}

test('the Lido sand lip varies across the beach and meets both existing edges', () => {
  const { dune } = railProfile(TRACKS.lido, 2, 'cove')
  for (const side of [-1, 1]) {
    const levels = []
    for (let s = 714; s <= 858; s += 0.25) {
      const sample = t => dune(s, side * (9 + t * 1.46), side < 0 ? 1 - t : t)
      assert.equal(sample(0), 0.004)
      assert.equal(sample(1), -0.15)
      const high = Math.max(...[1, 2, 3, 4, 5].map(i => sample(i / 6)))
      assert.ok(high > 0.015 && high < 0.36, s + ' m crest ' + high)
      levels.push(high)
    }
    assert.ok(Math.max(...levels) - Math.min(...levels) > 0.2)
  }
})
