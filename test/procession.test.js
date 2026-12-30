import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { procession } from '../client/procession.js'
import { skinTones } from '../client/faces.js'
import { chaseCamera } from '../client/chase-camera.js'
import { createRace, DT } from '../shared/sim.js'
import { galea, crista } from '../client/galea.js'
import { legionary, leg, pilumGrip, upperArm, shieldGrip, scutum } from '../client/roman-costume.js'

const track = TRACKS.delta
const columnBends = [872, 2774, 3230, 5810]

// Both cuts live on the adaptive renderer. A formation uses just one
// active set of body meshes, even at a distance threshold.
const batches = (group, name) =>
  group.children.filter(mesh => mesh.name === 'Via · ' + name || mesh.name === 'Via · ' + name + ' far')
const active = (group, name) => batches(group, name).find(mesh => mesh.visible)
const count = (group, name) => batches(group, name).reduce((n, m) => n + m.count, 0)

test('guards and spectators turn without sliding either sandal on the tribune', () => {
  const group = new T.Group(),
    draw = procession(group, track, false)
  const steps = group.getObjectByName('Via · tribunes')
  const leg = new T.Matrix4(),
    base = new T.Matrix4()
  const p = new T.Vector3()
  for (const [at, first] of [
    [90, 52],
    [4093, 4055]
  ]) {
    for (const speed of [24, 40, 80]) {
      const stance = []
      for (let s = first; s <= at + 6; s++) {
        draw(3 + s / speed, { s }, 1, false)
        const feet = active(group, 'march')
        steps.getMatrixAt(1, base)
        const floor = base.elements[13] + base.elements[5] / 2
        for (let side = 0; side < 2; side++) {
          feet.getMatrixAt(side, leg)
          if (stance[side]) assert.ok(leg.equals(stance[side]), 'support foot moved on the stone')
          else stance[side] = leg.clone()
          let sole = Infinity
          const position = feet.geometry.attributes.position
          for (let i = 0; i < position.count; i++)
            sole = Math.min(sole, p.fromBufferAttribute(position, i).applyMatrix4(leg).y)
          assert.ok(Math.abs(sole - floor) < 0.001, 'sole misses its own platform at ' + s)
        }
      }
    }
  }
})

test('temple spectators stand at varied depths and react independently on replay', () => {
  const group = new T.Group()
  const draw = procession(group, track, false)
  const robes = group.getObjectByName('Via · senators')
  const arms = group.getObjectByName('Via · raised hands')
  const steps = group.getObjectByName('Via · tribunes')
  const read = (s, t, calm = false) => {
    draw(t, { s }, 1, calm)
    return group.children.map(mesh => ({
      pose: mesh.instanceMatrix.array.slice(0, mesh.count * 16),
      shape: mesh.morphTexture?.image.data.slice(0, mesh.count * mesh.morphTexture.image.width),
      tint: mesh.instanceColor.array.slice(0, mesh.count * 3)
    }))
  }
  const first = read(4075, 105)
  assert.equal(robes.count, 8)
  const person = new T.Matrix4(),
    base = new T.Matrix4(),
    arm = new T.Matrix4()
  const depth = [],
    along = [],
    hands = [],
    wool = new Set()
  for (let i = 0; i < robes.count; i++) {
    robes.getMatrixAt(i, person)
    steps.getMatrixAt(2 * i + 1, base)
    const offset = new T.Vector3().setFromMatrixPosition(person).applyMatrix4(base.invert())
    depth.push(offset.x * 2.78)
    along.push(offset.z * 2.1 * 1.08)
    arms.getMatrixAt(i, arm)
    hands.push(new T.Vector3(-0.31, 0.344, 0.141).applyMatrix4(arm).applyMatrix4(person.invert()).y)
    const c = new T.Color()
    robes.getColorAt(i, c)
    wool.add((c.g / c.r).toFixed(2))
  }
  const range = values => Math.max(...values) - Math.min(...values)
  assert.ok(range(depth) > 0.38 && range(along) > 0.36)
  assert.ok(range(hands) > 0.52)
  assert.ok(wool.size >= 5)
  const level = read(4090, 106)
  for (const mesh of [robes, arms]) {
    const index = group.children.indexOf(mesh)
    assert.notDeepEqual(first[index].shape, level[index].shape)
  }
  const reach = { morphTargetInfluences: [0] }
  arms.getMorphAt(0, reach)
  assert.ok(reach.morphTargetInfluences[0] > 0)
  arms.getMorphAt(1, reach)
  assert.equal(reach.morphTargetInfluences[0], 0)
  assert.deepEqual(first, read(4075, 105))
  assert.deepEqual(read(4075, 105, true), read(4075, 150, true))
  arms.getMorphAt(0, reach)
  assert.equal(reach.morphTargetInfluences[0], 0)
})

test('the nearest spears, shield bindings and hands stay outside the shoulder during a pass', () => {
  const group = new T.Group(),
    draw = procession(group, track, false)
  const cast = ['legionaries', 'scuta', 'raised hands', 'gathered hands', 'column legs', 'vexilla']
    .flatMap(name => batches(group, name))
    .map(mesh => [mesh, new T.Mesh(mesh.geometry, mesh.material)])
  const pose = new T.Matrix4(),
    v = new T.Vector3()
  for (const station of [110, 1740, 4110, 6040, ...columnBends]) {
    for (let d = -69; d <= 29; d += 3) {
      const s = station + d
      draw(s / 40, { s }, 1, false)
      for (const [mesh, shape] of cast) {
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, pose)
          const p = new T.Vector3().setFromMatrixPosition(pose)
          let at = station
          for (let k = 0; k < 4; k++) {
            const r = track.sample(at)
            at += (p.x - r.x) * Math.sin(r.heading) - (p.z - r.z) * Math.cos(r.heading)
          }
          const r = track.sample(at),
            x = Math.cos(r.heading),
            z = Math.sin(r.heading)
          const side = Math.sign((p.x - r.x) * x + (p.z - r.z) * z)
          const edge = track.edge(at, side)
          const position = mesh.geometry.attributes.position
          if (mesh.morphTexture) mesh.getMorphAt(i, shape)
          for (let k = 0; k < position.count; k++) {
            shape.getVertexPosition(k, v).applyMatrix4(pose)
            assert.ok(((v.x - r.x) * x + (v.z - r.z) * z) * side > edge)
          }
        }
      }
    }
  }
})

test('the spear salute travels down each rank and stays still in calm mode', () => {
  const group = new T.Group()
  const draw = procession(group, track, false)
  const sample = (s, i, calm = false) => {
    const guard = { morphTargetInfluences: [0, 0] }
    draw(s / 54, { s }, 1, calm)
    const guards = active(group, 'legionaries')
    assert.ok(i < guards.count)
    guards.getMorphAt(i, guard)
    return guard.morphTargetInfluences
  }
  const before = sample(45, 0)
  const lead = sample(70, 0)
  const following = sample(70, 7)
  assert.ok(lead[0] > before[0] + 0.3)
  assert.ok(lead[0] > following[0] + 0.18)
  assert.equal(before[1], lead[1])
  assert.ok(following[1] > lead[1] + 0.5)
  assert.deepEqual(sample(45, 0, true), sample(84, 0, true))
})

test('cloth cuts follow their owners when the cast is culled and restored', () => {
  const group = new T.Group()
  const draw = procession(group, track, false)
  const portraits = scale => {
    draw(30, { s: 4080 }, scale, false)
    const robes = active(group, 'senators')
    const portrait = { morphTargetInfluences: [0, 0, 0, 0] }
    return Array.from({ length: robes.count }, (_, i) => {
      robes.getMorphAt(i, portrait)
      return [...portrait.morphTargetInfluences]
    })
  }
  const full = portraits(1)
  for (const [shallow, deep, low, high] of full) {
    assert.ok(shallow >= 0 && deep >= 0 && shallow + deep <= 1)
    assert.ok(low >= 0 && high >= 0 && low + high <= 1)
  }
  assert.ok(full.some(([shallow]) => shallow > 0.7))
  assert.ok(full.some(([, deep]) => deep > 0.7))
  assert.equal(full.length, 8)
  assert.deepEqual(portraits(0.68), full)
  draw(70, { s: 1740 }, 1, false)
  assert.deepEqual(portraits(1), full)
  for (const robes of batches(group, 'senators'))
    for (const [name, shapes] of Object.entries(robes.geometry.morphAttributes)) {
      for (const shape of shapes) {
        assert.equal(shape.count, robes.geometry.attributes[name].count)
        assert.ok(shape.array.every(Number.isFinite))
      }
    }
})

test('each senator keeps the same skin on both arms and the same grip on the folds', () => {
  for (const software of [false, true]) {
    const group = new T.Group()
    const draw = procession(group, track, software)
    const matrix = new T.Matrix4()
    for (const scale of [1, 0.7]) {
      draw(6, { s: 4075 }, scale, false)
      const robe = active(group, 'senators')
      const wave = active(group, 'raised hands')
      const grip = active(group, 'gathered hands')
      assert.equal(wave.count, robe.count)
      assert.equal(grip.count, robe.count)
      const people = []
      for (const mesh of group.children) {
        if (!mesh.name.startsWith('Via · portrait ')) continue
        const actor = Number(mesh.name.split(' ')[3])
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, matrix)
          const light = new T.Color()
          mesh.getColorAt(i, light)
          const skin = new T.Color(skinTones[actor]).multiplyScalar(light.r / 1.13)
          people.push({ neck: new T.Vector3().setFromMatrixPosition(matrix), skin })
        }
      }
      for (let i = 0; i < robe.count; i++) {
        robe.getMatrixAt(i, matrix)
        const collar = new T.Vector3(0, 1.563, -0.004).applyMatrix4(matrix)
        const person = people.find(p => p.neck.distanceTo(collar) < 0.03)
        assert.ok(person)
        for (const mesh of [wave, grip]) {
          const skin = new T.Color()
          mesh.getColorAt(i, skin)
          for (const channel of ['r', 'g', 'b'])
            assert.ok(Math.abs(skin[channel] - person.skin[channel]) < 1e-6)
        }
        const fit = { morphTargetInfluences: [0, 0, 0, 0] }
        const hand = { morphTargetInfluences: [0, 0] }
        robe.getMorphAt(i, fit)
        grip.getMorphAt(i, hand)
        assert.deepEqual(hand.morphTargetInfluences, fit.morphTargetInfluences.slice(0, 2))
      }
    }
  }
})

test('Meridian heads keep their neck joint, actor and atlas tile across a distance change', () => {
  const group = new T.Group()
  const draw = procession(group, track, false)
  const actors = new Set()
  const point = new T.Matrix4()
  const portraits = group.children.filter(m => m.name.startsWith('Via · portrait '))
  const read = (s, scale) => {
    draw(7, { s }, scale, false)
    let portraitsInUse = 0
    const seen = new Map()
    for (const head of portraits) {
      if (!head.visible) continue
      const slot = Number(head.name.split(' ')[3])
      assert.ok(head.material.alphaTest > 0 && head.material.alphaTest < 0.5)
      const uv = head.geometry.attributes.uv
      for (let i = 0; i < uv.count; i++) {
        assert.ok(
          Math.floor(4 * Math.min(0.999999, uv.getX(i))) === slot % 4 ||
            Math.abs(uv.getX(i) - ((slot % 4) + 1) / 4) < 0.0001
        )
      }
      actors.add(slot)
      if (scale < 0.8) assert.ok(head.geometry.index.count <= 188 * 3)
      for (let i = 0; i < head.count; i++) {
        head.getMatrixAt(i, point)
        seen.set(point.elements.slice(12, 15).join(','), slot)
        portraitsInUse++
      }
    }
    assert.equal(portraitsInUse, count(group, 'legionaries') + count(group, 'senators'))
    return seen
  }
  for (const s of [51, 52, 56, 76, 83, 92, 115, 126, 1714, 1737, 4075, 4108, 6018, 6052]) {
    const full = read(s, 1)
    if (s <= 92) assert.equal(full.size, 22)
    assert.deepEqual(read(s, 0.68), full)
    assert.deepEqual(read(s, 1), full)
  }
  assert.equal(actors.size, 8)
})

test('a resting shield meets the step and both ends of its supporting arm follow the brace', () => {
  const group = new T.Group()
  const draw = procession(group, track, false)
  const steps = group.getObjectByName('Via · tribunes')
  const point = new T.Vector3()
  const joint = new T.Vector3()
  const torso = new T.Matrix4()
  const shield = new T.Matrix4()
  const matrix = new T.Matrix4()
  for (const [station, from] of [
    [90, 48],
    [1724, 1682],
    [6026, 5984]
  ]) {
    for (const calm of [true, false]) {
      for (let s = from; s <= station; s++) {
        draw(4.3 + s / 47, { s }, 1, calm)
        const guards = active(group, 'legionaries')
        const shields = active(group, 'scuta')
        const hands = active(group, 'shield hands')
        const arms = active(group, 'shield arms')
        const { position } = shields.geometry.attributes
        assert.equal(guards.count, hands.count)
        assert.equal(shields.count, arms.count)
        guards.getMatrixAt(0, torso)
        shields.getMatrixAt(0, shield)
        hands.getMatrixAt(0, matrix)
        assert.ok(matrix.equals(shield))
        arms.getMatrixAt(0, matrix)
        joint.set(0.133, 0.555, -0.107).applyMatrix4(shield)
        assert.ok(joint.distanceTo(point.set(0, 1, 0).applyMatrix4(matrix)) < 0.0002)
        joint.set(0.24, 1.39, 0).applyMatrix4(torso)
        assert.ok(joint.distanceTo(point.set(0, 0, 0).applyMatrix4(matrix)) < 0.0002)
        steps.getMatrixAt(1, matrix)
        const floor = matrix.elements[13] + matrix.elements[5] / 2
        let contact = Infinity
        for (let k = 0; k < position.count; k++)
          contact = Math.min(contact, point.fromBufferAttribute(position, k).applyMatrix4(shield).y - floor)
        if (calm || s === from) assert.ok(Math.abs(contact) < 0.001, 'shield hovers ' + contact)
        if (!calm && s === station) assert.ok(contact > 0.055)
        assert.ok(contact >= -0.001 && contact < 0.108)
      }
    }
  }
})

test('plate, linen and leather do not bleed into one another at costume seams', () => {
  const group = new T.Group()
  procession(group, track, false)
  for (const mesh of ['legionaries', 'scuta', 'senators', 'march', 'helmets', 'transverse crests'].flatMap(
    name => batches(group, name)
  )) {
    const { attributes, index, morphAttributes } = mesh.geometry
    assert.equal(attributes.uv.count, attributes.position.count)
    const tile = i => {
      const j = index.getX(i)
      const u = 2 * attributes.uv.getX(j),
        v = 2 * attributes.uv.getY(j)
      assert.ok(u % 1 > 0.03 && u % 1 < 0.97 && v % 1 > 0.03 && v % 1 < 0.97)
      return Math.floor(u) + 2 * Math.floor(v)
    }
    for (let i = 0; i < index.count; i += 3) {
      assert.equal(tile(i), tile(i + 1))
      assert.equal(tile(i), tile(i + 2))
    }
    for (const [key, offsets] of Object.entries(morphAttributes))
      for (const offset of offsets) assert.equal(offset.count, attributes[key].count)
  }
})

test('the two centurions have transverse brushes and every helmet turns with its own actor', () => {
  const group = new T.Group()
  const draw = procession(group, track, false)
  const faces = group.children.filter(mesh => mesh.name.includes('portrait'))
  const token = (mesh, i) => mesh.instanceMatrix.array.slice(16 * i, 16 * i + 16).join(' ')
  for (const scale of [1, 0.68]) {
    for (let s = 69; s <= 129; s += 2) {
      draw(s / 38, { s }, scale, false)
      const people = new Set(
        faces.flatMap(mesh => Array.from({ length: mesh.count }, (_, i) => token(mesh, i)))
      )
      const helmets = active(group, 'helmets')
      const crests = active(group, 'transverse crests')
      assert.equal(helmets.count, count(group, 'legionaries'))
      const labels = new Set()
      for (let i = 0; i < helmets.count; i++) {
        const helm = token(helmets, i)
        labels.add(helm)
        assert.ok(people.has(helm))
      }
      assert.equal(labels.size, helmets.count)
      if (crests) for (let i = 0; i < crests.count; i++) assert.ok(labels.has(token(crests, i)))
      if (s === 87) assert.equal(crests.count, 2)
    }
  }
})

test('distant armour keeps each silhouette and joint within two centimetres of the close mesh', () => {
  for (const make of [legionary, leg, pilumGrip, upperArm, shieldGrip, scutum, galea, crista]) {
    const full = make()
    const small = make(true)
    assert.ok(small.index.count < 0.4 * full.index.count, make.name)
    assert.ok(
      small.index.array.every(i => i < small.attributes.position.count),
      make.name
    )
    for (const [key, shapes] of Object.entries(small.morphAttributes)) {
      for (const shape of shapes) {
        assert.equal(shape.count, small.attributes[key].count)
        assert.ok(shape.array.every(Number.isFinite))
      }
    }
    for (const key of ['position', 'normal', 'color'])
      assert.ok(small.attributes[key].array.every(Number.isFinite))
    full.computeBoundingBox()
    small.computeBoundingBox()
    for (const corner of ['min', 'max'])
      assert.ok(full.boundingBox[corner].distanceTo(small.boundingBox[corner]) < 0.021, make.name)
  }
})

test('the software chase sees both guard ranks and the Senate before the first salute', () => {
  const group = new T.Group()
  const draw = procession(group, track, true)
  const camera = new T.PerspectiveCamera(55, 640 / 360, 0.12, 720)
  const rig = chaseCamera(camera, new T.Vector3())
  const me = createRace([{ id: 'me', model: 'pack', power: 'pack' }], 'delta', 'tour', 0, false).cars[0]
  const matrix = new T.Matrix4()
  const p = new T.Vector3()
  for (const [s, expected] of [
    [51, 22],
    [52, 22],
    [76, 22],
    [92, 18]
  ]) {
    Object.assign(me, { s, v: 40, x: 0 })
    rig.reset()
    rig.aim(track, me, DT, s / me.v, 1000, false, 'chase')
    draw(3 + s / me.v, me, 0.7, false, camera)
    let visible = 0,
      triangles = 0,
      draws = 0
    for (const mesh of group.children) {
      if (!mesh.visible) continue
      assert.ok(!mesh.castShadow && !mesh.receiveShadow)
      draws++
      triangles += (mesh.geometry.index.count / 3) * mesh.count
      if (!mesh.name.startsWith('Via · portrait ')) continue
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix)
        p.setFromMatrixPosition(matrix).project(camera)
        if (Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && Math.abs(p.z) < 1) visible++
      }
    }
    assert.equal(visible, expected, s + ' m')
    assert.ok(draws <= 20 && triangles < 40000, draws + ' draws, ' + triangles + ' triangles')
  }
})

test('the phone skips unseen ranks and uploads stationary pairs only when the visible cast changes', () => {
  const group = new T.Group()
  const draw = procession(group, track, true)
  const camera = new T.PerspectiveCamera(55, 640 / 360, 0.12, 720)
  const look = s => {
    const p = track.sample(s)
    return new T.Vector3(p.x, p.y + 2, p.z)
  }
  camera.position.copy(look(70))
  camera.lookAt(look(120))
  draw(3, { s: 76 }, 0.7, false, camera)
  const steps = active(group, 'tribunes')
  const legs = active(group, 'march')
  const fixed = [steps, legs]
  const versions = () => fixed.map(m => [m.instanceMatrix.version, m.instanceColor.version])
  const placements = () => fixed.map(m => m.instanceMatrix.array.slice(0, m.count * 16))
  const saved = placements()
  const first = versions()
  assert.equal(legs.count, 44)
  draw(3.02, { s: 76.8 }, 0.7, false, camera)
  assert.deepEqual(versions(), first)
  camera.lookAt(look(30))
  draw(3.04, { s: 77.6 }, 0.7, false, camera)
  assert.equal(legs.count, 0)
  assert.equal(count(group, 'legionaries'), 0)
  assert.equal(count(group, 'senators'), 0)
  draw(102, { s: 4075 }, 0.7, false)
  assert.ok(fixed.every((m, i) => m.instanceMatrix.version > first[i][0]))
  camera.lookAt(look(120))
  draw(3, { s: 76 }, 0.7, false, camera)
  assert.deepEqual(placements(), saved)
})

test('the compact chase sees the inside column through each bend', () => viewColumns(640 / 360))
test('an upright phone sees both files before the car reaches the bend', () => viewColumns(390 / 844))

function viewColumns(aspect) {
  const group = new T.Group()
  const draw = procession(group, track, true)
  const camera = new T.PerspectiveCamera(55, aspect, 0.12, 720)
  const rig = chaseCamera(camera, new T.Vector3())
  const me = createRace([{ id: 'me', model: 'pack', power: 'pack' }], 'delta', 'tour', 0, false).cars[0]
  const matrix = new T.Matrix4()
  const point = new T.Vector3()
  for (const center of columnBends) {
    const side = Math.sign(track.sample(center).curvature)
    const counts = aspect < 1 ? [[44, 14], [30, 8]] : [[44, 16], [24, 16], [12, 10], [6, 7]]
    for (const [distance, minimum] of counts) {
      const s = center - distance
      Object.assign(me, { s, v: 40, x: 0 })
      rig.reset()
      rig.aim(track, me, DT, s / me.v, 1000, false, 'chase')
      draw(3 + s / me.v, me, 0.7, false, camera)
      const helmets = active(group, 'helmets')
      assert.equal(count(group, 'column legs'), 2 * helmets.count)
      if (distance >= 24) assert.equal(count(group, 'vexilla'), 2)
      let visible = 0
      for (let i = 0; i < helmets.count; i++) {
        helmets.getMatrixAt(i, matrix)
        point.setFromMatrixPosition(matrix).project(camera)
        if (point.x * side > 0 && point.x * side < 1 && Math.abs(point.y) < 1 && Math.abs(point.z) < 1)
          visible++
      }
      assert.ok(visible >= minimum, visible + ' helmets at ' + s + ' m')
      const meshes = group.children.filter(mesh => mesh.visible)
      assert.ok(meshes.length <= 14)
      assert.ok(meshes.reduce((n, m) => n + (m.geometry.index.count / 3) * m.count, 0) < 28000)
    }
  }
}

test('marching alternates planted sandals on a grade and is stable on seeks and in calm mode', () => {
  const group = new T.Group()
  const draw = procession(group, track, false)
  const matrix = new T.Matrix4()
  const pose = { morphTargetInfluences: [0, 0, 0, 0] }
  function stance(s, scale, calm = false) {
    draw(s / 40, { s }, scale, calm)
    const legs = active(group, 'column legs')
    return [0, 1].map(i => {
      legs.getMatrixAt(i, matrix)
      legs.getMorphAt(i, pose)
      const [x, y, z] = pose.morphTargetInfluences
      return new T.Vector3(x, y - 0.914, z).applyMatrix4(matrix)
    })
  }
  const bend = columnBends[2]
  const first = stance(bend - 18, 1)
  const second = stance(bend - 13, 1)
  assert.ok(first[0].distanceTo(second[0]) < 0.001)
  assert.ok(first[1].distanceTo(second[1]) > 0.1)
  const third = stance(bend, 1)
  const fourth = stance(bend + 4, 1)
  assert.ok(third[1].distanceTo(fourth[1]) < 0.001)
  assert.ok(third[0].distanceTo(fourth[0]) > 0.1)
  assert.deepEqual(stance(bend - 18, 0.68), first)
  assert.deepEqual(stance(bend - 18, 1, true), stance(bend - 13, 0.68, true))
})
