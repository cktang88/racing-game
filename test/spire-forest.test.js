import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { addSpire } from '../client/spire.js'
import { addLandmarkSteps } from '../client/spire-landmarks.js'
import { finishBuild } from '../client/build-steps.js'
import { SPIRE_SUN } from '../client/daylight.js'

test('Spire keeps the summit clear of the track and streams only roadside tree positions', t => {
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  const track = TRACKS.spire
  for (const software of [true, false]) {
    const group = new T.Group()
    const update = addSpire(group, track, software)
    const soil = group.userData.spireSoil
    const cliff = group.getObjectByName('Spire · exposed granite')
    const summit = group.getObjectByName('Spire · north face')
    assert.equal(cliff.material.map, summit.material.map)
    assert.ok(cliff.renderOrder < summit.renderOrder && summit.renderOrder < 5)
    const { position: wall, uv: chart } = cliff.geometry.attributes
    let faces = 0
    for (let i = 1; i < cliff.geometry.index.count; i++) {
      if (i % 3 === 0) continue
      const a = cliff.geometry.index.getX(i - 1), b = cliff.geometry.index.getX(i)
      const h = Math.abs(wall.getY(a) - wall.getY(b))
      if (h < 10) continue
      assert.ok(Math.abs(chart.getY(a) - chart.getY(b)) > h / 19, 'vertical rock chart')
      faces++
    }
    assert.ok(faces > 10)
    let drifts = 0,
      low = 0
    for (let s = 0; s < track.length; s += 2) {
      const cut = track.branch(s)
      for (const side of [-1, 1]) {
        const route = cut?.side === side ? cut.route : 0
        const edge = route ? 3.25 : 9
        const a = track.sample(s, side * edge, route)
        const b = track.sample(s, side * (edge + 0.57), route)
        assert.ok(soil(a.x, a.z) < a.y, 'edge clear at ' + s)
        // The last steel bay ends at 2272. Check the exposed soil up
        // to each abutment, including the ends of the approach trestle.
        if (s < 1835 || s >= 2272)
          assert.ok(Math.abs(b.y - soil(b.x, b.z)) < 0.25, 'soil meets the toe of the rail at ' + s)
        if (s >= 220 && s <= 832) {
          const outside = track.sample(s, side * (edge + 2.5), route)
          assert.ok(soil(outside.x, outside.z) > outside.y - 0.65, 'unprotected drop at ' + s)
          const height = soil(b.x, b.z) - b.y
          if (height > 0.04) drifts++
          if (height < 0) low++
        }
        if (s > 1900 && s < 2200) assert.ok(b.y - soil(b.x, b.z) > 5, 'viaduct open at ' + s)
        if (cut) {
          const inner = track.sample(s, side * track.edge(s, side))
          assert.ok(soil(inner.x, inner.z) < inner.y, 'earth spine stays off the lane at ' + s)
        }
      }
    }
    assert.ok(drifts > 300 && low > 15, 'raised duff alternating with lower pockets')
    finishBuild(addLandmarkSteps(group, track, software))
    assert.equal(group.userData.spireSoil, undefined)
    const ground = group.userData.spireGround
    assert.equal(ground.castFirs, undefined)
    assert.equal(ground.castRock, undefined)
    // Check the transition from the road cut to the high peak behind it.
    const step = software ? 6.25 : 4
    // The two spurs meet the inlet at different heights. Look for
    // abrupt jumps at both ends of the coastal falloff.
    for (const [x, z] of [[-360, -204], [-140, -292], [-300, 200]]) {
      assert.ok(Math.abs(ground(x, z) - ground(x, z + step)) < step * 3)
    }
    for (let x = 200; x < 425; x += step) {
      for (let z = -300; z < -100; z += step) {
        const h = ground(x, z)
        const rise = Math.max(Math.abs(h - ground(x + step, z)), Math.abs(h - ground(x, z + step)))
        assert.ok(rise < 4.1 * step, 'continuous slope at ' + x + ', ' + z)
      }
    }
    for (const road of [{ start: 0, end: track.length, route: 0 }, ...track.cuts]) {
      const half = road.route ? 4 : 9
      for (let s = road.start; s < road.end; s += 2) {
        for (const x of [-half, 0, half]) {
          const p = track.sample(s, x, road.route)
          assert.ok(ground(p.x, p.z) < p.y - 2, 'clear road at ' + s)
        }
      }
    }
    // The shoulder above the redwood entrance used to be a curtain of
    // dirt 50 m deep, visible even from the opposite side of the valley.
    for (let s = 1210; s <= 1350; s += 2) {
      const shoulder = track.sample(s, -15)
      assert.ok(ground(shoulder.x, shoulder.z) > shoulder.y - 6, 'rock supports switchback at ' + s)
    }
    for (let s = 530; s < 812; s += 2) {
      const bank = track.sample(s, -24)
      assert.ok(Math.abs(ground(bank.x, bank.z) - bank.y) < 5, 'planting bench at ' + s)
      if (s >= 550 && s <= 780) {
        const roots = track.sample(s, -22)
        assert.ok(Math.abs(ground(roots.x, roots.z) - roots.y) < 2, 'visible root bed at ' + s)
      }
      for (const x of [-10, 0, 10]) {
        const p = track.sample(s, x)
        assert.ok(ground(p.x, p.z) < p.y, 'clear carriageway at ' + s)
      }
    }
    const trees = group.children.filter(mesh => mesh.name === 'Spire · subalpine firs')
    const light = group.children.filter(mesh => mesh.name.includes('· shafts '))
    const sun = new T.Vector3(...SPIRE_SUN).normalize()
    // Check the actual triangles from the grove to the boundary of the
    // massif, including the ridge outside the dynamic shadow camera.
    for (let s = 450; s <= 530; s += 2) {
      const p = track.sample(s)
      for (let t = 0; t < 1200; t += 2) {
        const x = p.x + t * sun.x, z = p.z + t * sun.z
        if (Math.abs(x) >= 799 || Math.abs(z) >= 799) break
        assert.ok(soil(x, z) < p.y + t * sun.y, 'sunlit opening at ' + s + ' blocked at ' + t)
      }
    }
    assert.equal(light.length, 1, 'the whole grove fits in one translucent draw')
    const trunks = group.children.filter(mesh => mesh.name.includes('· bark '))
    assert.ok(trunks.some(m => m.castShadow))
    group.updateMatrixWorld(true)
    const { geometry, material } = light[0]
    assert.equal(material.depthWrite, false)
    assert.ok(geometry.index.count / 3 <= 1200)
    const { position, color, uv } = geometry.attributes
    const lengths = []
    const probe = new T.Raycaster()
    const vertex = new T.Vector3()
    for (let i = 0; i < position.count; i += 6) {
      const far = new T.Vector3().fromBufferAttribute(position, i + 5)
      const centre = uv.getY(i) === 0
      let lastLit = -1
      // Check every vertex to a millimetre, including the faint edges.
      probe.set(far, sun)
      for (let j = i; j < i + 5; j++) {
        vertex.fromBufferAttribute(position, j)
        assert.ok(probe.ray.distanceToPoint(vertex) < 0.001, 'strand follows the setting sun')
        if (color.getX(j)) lastLit = j
      }
      assert.equal(color.getX(i) + color.getX(i + 5), 0)
      if (uv.getY(i) > -1) assert.ok(position.getY(i) > position.getY(i - 6), 'positive opening height')
      if (centre) {
        lengths.push(vertex.fromBufferAttribute(position, i).distanceTo(far))
        assert.ok(color.getX(i + 3) > 0)
      }
      // A clear ray from the last lit point also clears all the points
      // between it and the sun. Test the entire length of the core.
      if (lastLit < 0) continue
      if (!centre) probe.set(vertex.fromBufferAttribute(position, lastLit), sun)
      assert.equal(probe.intersectObjects(trunks, false).length, 0, 'lit beam clears solid wood')
    }
    assert.ok(lengths.length >= 12)
    assert.ok(Math.max(...lengths) > 1.6 * Math.min(...lengths), 'mist varies in depth across the road')
    // The lower edge of a beam can brush the uphill lane even if
    // it clears the camera in the middle of the road.
    for (const lane of [-7, 0, 7]) {
      for (let s = 436; s < 526; s += 5) {
        const eye = new T.Vector3().copy(track.sample(s, lane))
        const path = new T.Vector3().copy(track.sample(s + 5, lane)).sub(eye)
        eye.y += 3.2
        const ray = new T.Raycaster(eye, path.clone().normalize(), 0, path.length())
        assert.equal(ray.intersectObject(light[0]).length, 0, 'clear lens at ' + s + ' in lane ' + lane)
      }
    }
    const boughs = group.children.filter(mesh => mesh.name.includes('· leaf '))
    assert.ok(trees.length && boughs.length)
    const atlas = trees[0].material.map
    assert.ok(boughs.every(m => m.material.map === atlas))
    const coves = group.getObjectByName('Spire · Sheltered coves')
    assert.equal(coves.material.map, atlas)
    const stacks = group.getObjectByName('Spire · Pacific sea stacks')
    for (const attr of [coves.geometry.attributes.position, stacks.geometry.attributes.position]) {
      assert.ok(attr.array.every(Number.isFinite))
      for (let i = 0; i < attr.count; i++) assert.ok(attr.getY(i) >= 0)
    }
    let fans = 0
    for (const mesh of [...trees, ...boughs]) {
      const { uv } = mesh.geometry.attributes
      for (let i = 0; i < uv.count; i++) {
        if (uv.getX(i) <= 0.75) continue
        assert.notEqual(mesh.material, trees[0].material)
        fans++
      }
    }
    assert.ok(fans > 0)
    const camera = new T.PerspectiveCamera()
    camera.position.copy(track.sample(550))
    update(0, 0, camera)
    camera.position.copy(track.sample(555))
    update(0.1, 0.1, camera)
    let updated = 0,
      total = 0,
      stretch = 0
    for (const tree of trees) {
      const { position: pos, uv } = tree.geometry.attributes
      // Both fixed and rotating cards must keep the same texel scale
      // from roots to tips, including the asymmetrical crowns.
      for (let i = 0; i < pos.count; i += 4) {
        const width = uv.getX(i + 1) - uv.getX(i)
        const tip = (uv.getX(i + 2) - uv.getX(i + 3)) / width
        const left = (uv.getX(i + 3) - uv.getX(i)) / width
        const dx = pos.getX(i + 1) - pos.getX(i)
        const dz = pos.getZ(i + 1) - pos.getZ(i)
        assert.ok(tip > 0 && tip < 0.75)
        stretch = Math.max(stretch,
          Math.abs(pos.getX(i + 2) - pos.getX(i + 3) - dx * tip),
          Math.abs(pos.getZ(i + 2) - pos.getZ(i + 3) - dz * tip),
          Math.abs(pos.getZ(i + 3) - pos.getZ(i) - dz * left)
        )
      }
      if (pos.usage !== T.StreamDrawUsage) continue
      assert.equal(pos.updateRanges.length, 1)
      const [{ start, count }] = pos.updateRanges
      assert.equal(start, 0)
      assert.equal(count % 12, 0)
      updated += count
      total += pos.array.length
    }
    assert.ok(stretch < 0.0002, 'fir tips stay registered with the atlas after a camera pan')
    assert.ok(updated > 0 && updated < total / 2)

    const piers = group.getObjectByName('Spire · concrete piers')
    const walls = group.children.find(mesh => mesh.name.includes('· masonry '))
    assert.equal(piers.material.map, walls.material.map)
    for (const attr of Object.values(piers.geometry.attributes)) {
      assert.ok(attr.array.every(Number.isFinite))
    }

    // A panorama following a chase frame needs every member back in its
    // original slot, including instance colours after the array was packed.
    const bridge = group.getObjectByName('Spire · high crossing')
    update(0, 0, null)
    const rock = group.getObjectByName('Spire · north face').geometry
    const all = rock.index.array.slice()
    const point = new T.Vector3()
    for (const system of [T.WebGLCoordinateSystem, T.WebGPUCoordinateSystem]) {
      const lens = new T.PerspectiveCamera(54, 16 / 9, 0.12, 720)
      lens.coordinateSystem = system
      lens.updateProjectionMatrix()
      for (const s of [478, 2124]) {
        lens.position.copy(track.sample(s))
        lens.position.y += 3
        lens.lookAt(new T.Vector3().copy(track.sample(s + 22)))
        update(0, 0, lens)
        const frustum = new T.Frustum().setFromProjectionMatrix(
          new T.Matrix4().multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse),
          system
        )
        const drawn = rock.index.array.subarray(0, rock.drawRange.count)
        assert.ok(drawn.length && drawn.length < all.length / 2)
        let next = 0
        for (let i = 0; i < all.length; i += 3) {
          if (all[i] === drawn[next] && all[i + 1] === drawn[next + 1] && all[i + 2] === drawn[next + 2]) {
            next += 3
            continue
          }
          for (let j = i; j < i + 3; j++) {
            point.fromBufferAttribute(rock.attributes.position, all[j])
            if (frustum.containsPoint(point)) assert.fail('visible rock omitted at ' + s)
          }
        }
        assert.equal(next, drawn.length)
      }
      update(0, 0, null)
      assert.deepEqual(rock.index.array, all)
    }
    const streams = [bridge.instanceMatrix, bridge.instanceColor]
    for (const attribute of streams) {
      assert.equal(attribute.usage, T.StreamDrawUsage)
      attribute.clearUpdateRanges()
    }
    const full = bridge.count
    const transforms = bridge.instanceMatrix.array.slice()
    const tints = bridge.instanceColor.array.slice()
    camera.position.copy(track.sample(2100))
    camera.position.y += 3
    camera.lookAt(new T.Vector3().copy(track.sample(2124)))
    update(0, 0, camera)
    assert.ok(bridge.count > 0 && bridge.count < full)
    const versions = streams.map(a => a.version)
    for (const attribute of streams) {
      assert.equal(attribute.updateRanges.length, 1)
      const [{ start, count }] = attribute.updateRanges
      assert.ok(count > 0 && start + count <= bridge.count * attribute.itemSize)
    }
    update(0, 0, camera)
    assert.deepEqual(streams.map(a => a.version), versions)
    const lit = bridge.count
    const litPiers = piers.geometry.drawRange.count
    update(0, 0, camera, 0.6, false)
    assert.ok(bridge.count > 0 && bridge.count < lit, 'skip unseen spans without a sun map')
    assert.ok(piers.geometry.drawRange.count <= litPiers)
    update(0, 0, camera, 1, true)
    assert.equal(bridge.count, lit)
    assert.equal(piers.geometry.drawRange.count, litPiers)
    update(0, 0, null)
    assert.equal(bridge.count, full)
    assert.deepEqual(bridge.instanceMatrix.array, transforms)
    assert.deepEqual(bridge.instanceColor.array, tints)
  }
})
