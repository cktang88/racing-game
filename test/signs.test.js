import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { lapsFor } from '../shared/tuning.js'
import { TRACKS } from '../shared/track.js'
import { chevrons, fabrication, gantry, sails } from '../client/festival.js'
import { sightlines } from '../client/sightlines.js'
import { nearbyInstances } from '../client/instances.js'
import { roadSetting } from '../client/road-setting.js'
import { brakeTablet, dyes, turnTablet } from '../client/waymarks.js'

const turns = root => root.children.filter(m => ['Turn tablets', 'Chevron cabinets'].includes(m.name))

test('trackside instances keep a dense, stable subset including nearby shadow casters', () => {
  const placements = [4, 2, 40, -250, -30, 28, -60].map(z => new T.Matrix4().makeTranslation(0, 0, z))
  const model = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), placements.length)
  const cam = new T.PerspectiveCamera()
  const cull = nearbyInstances(model, placements, 70)
  const shown = () => Array.from({ length: model.count }, (_, i) => model.instanceMatrix.array[i * 16 + 14])
  cull(cam)
  assert.deepEqual(shown(), [4, 2, -30, 28, -60])
  const serial = model.instanceMatrix.version
  cull(cam)
  assert.equal(model.instanceMatrix.version, serial)
  cam.position.z = -50
  cull(cam)
  assert.deepEqual(shown(), [-30, -60])
  cam.position.x = 110
  cull(cam)
  assert.equal(model.visible, false)
  cam.position.set(0, 0, 0)
  cam.rotation.y = Math.PI
  cull(cam)
  assert.equal(model.visible, true)
  assert.deepEqual(shown(), [4, 2, 40, 28])
})

test('countdown signals and moving cloth stay in sync on all six grids', t => {
  // Only CanvasTexture creation needs a DOM. Geometry and placement use Three.
  const brush = new Proxy({}, { get: () => () => brush })
  const old = globalThis.document
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  t.after(() => {
    if (old) globalThis.document = old
    else delete globalThis.document
  })
  const cam = new T.PerspectiveCamera()
  for (const track of Object.values(TRACKS)) {
    const root = new T.Group()
    const light = gantry(root, track),
      flags = sails(root, track),
      boards = chevrons(root, track)
    const lamps = root.getObjectByName('Start lights'),
      cloth = root.getObjectByName('Course flags')
    const p = track.sample(-12),
      a = track.sample(12)
    cam.position.set(p.x, p.y + 2, p.z)
    cam.lookAt(a.x, a.y + 2, a.z)
    const state = () => {
      let red = 0,
        green = 0
      const colour = new T.Color()
      for (let i = 0; i < 6; i++) {
        lamps.getColorAt(i, colour)
        if (colour.r > 1 && colour.b < 0.5) red++
        if (colour.g > 1 && colour.r < 0.5) green++
      }
      return [red, green]
    }
    const signalColours = lamps.instanceColor
    assert.equal(signalColours.count, 6)
    assert.deepEqual(state(), [0, 0])
    for (const [ticks, r, g] of [
      [null, 0, 0],
      [-180, 2, 0],
      [-121, 2, 0],
      [-120, 4, 0],
      [-60, 6, 0],
      [0, 0, 6],
      [239, 0, 6],
      [240, 0, 0]
    ]) {
      light(ticks, cam)
      assert.equal(lamps.instanceColor, signalColours)
      assert.deepEqual(state(), [r, g])
    }
    flags(0, cam)
    const initial = cloth.geometry.attributes.position.array.slice()
    flags(1, cam)
    assert.ok(initial.some((p, i) => p !== cloth.geometry.attributes.position.array[i]))
    const markers = turns(root)
    const total = markers.reduce((n, m) => n + m.count, 0)
    let visible = 0
    for (let s = 0; s < track.length; s += 12) {
      const p = track.sample(s),
        q = track.sample(s + 18)
      cam.position.set(p.x, p.y + 2, p.z)
      cam.lookAt(q.x, q.y + 2, q.z)
      boards(cam)
      visible = Math.max(visible, markers.reduce((n, m) => n + m.count, 0))
    }
    assert.ok(visible >= 3 && visible < total, track.id + ' side markers')
    root.traverse(o => {
      if (o.geometry) {
        o.geometry.computeBoundingSphere()
        assert.ok(Number.isFinite(o.geometry.boundingSphere.radius), o.name)
      }
    })
  }
})

test('only visible racing signs claim nameplate space in wide and upright chase cameras', () => {
  const { mark, reserve } = sightlines()
  mark(new T.Matrix4().makeTranslation(0, 0, 40))
  mark(new T.Matrix4().makeTranslation(0, 0, -260), 7, 2)
  mark(new T.Matrix4().makeTranslation(90, 0, -6))
  mark(new T.Matrix4().makeTranslation(0, 0, -16).scale(new T.Vector3(7.1, 2.2, 0.1)))
  const yaw = 0.87,
    facing = new T.Matrix4().makeRotationY(yaw).setPosition(1, 1, -22)
  mark(facing, 2.48, 1.32)
  for (const [width, height] of [
    [1280, 720],
    [390, 844]
  ]) {
    const camera = new T.PerspectiveCamera(60, width / height, 0.12, 720)
    camera.updateMatrixWorld()
    const visible = []
    reserve(camera, visible, width, height)
    assert.equal(visible.length, 2)
    const span = height / (2 * Math.tan(Math.PI / 6))
    assert.equal(visible[0].x, width * 0.5)
    assert.equal(visible[0].y, height * 0.5)
    assert.ok(Math.abs(visible[0].w - (3.55 * span) / 16) < 0.001)
    assert.ok(Math.abs(visible[0].h - (1.1 * span) / 16) < 0.001)
    assert.ok(visible[1].x > width / 2 && visible[1].y < height / 2)
    assert.ok(visible[1].w < (1.24 * span) / 22)
    camera.rotation.y = Math.PI
    camera.updateMatrixWorld()
    visible.length = 0
    reserve(camera, visible, width, height)
    assert.equal(visible.length, 1)
  }
})

test('timing bridge follows each driver through the flag, a replay seek and a fresh grid', t => {
  const brush = new Proxy({}, { get: () => () => brush })
  const old = globalThis.document
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  t.after(() => {
    if (old) globalThis.document = old
    else delete globalThis.document
  })
  for (const track of Object.values(TRACKS)) {
    const root = new T.Group()
    const { mark, reserve } = sightlines()
    const signal = gantry(root, track, mark)
    const board = root.getObjectByName('Lap indicator')
    const bridge = root.getObjectByName('Timing bridge')
    const light = root.getObjectByName('Start lights')
    const p = track.sample(-30),
      target = track.sample(0)
    const camera = new T.PerspectiveCamera(62, 16 / 9, 0.1, 340)
    camera.position.set(p.x, p.y + 2.5, p.z)
    camera.lookAt(target.x, target.y + 2.5, target.z)
    camera.updateMatrixWorld()
    const occupied = []
    reserve(camera, occupied, 1280, 720)
    assert.equal(occupied.length, 2)
    const colour = new T.Color()
    const ranges = new Set()
    const laps = lapsFor(track)
    const messages = ['LAP 02', 'LAP 03'].slice(0, laps - 2).concat('FINAL LAP', 'FINISH')
    for (let n = 1; n <= laps; n++) {
      const message = messages[n - 1]
      for (const d of [-150, -0.01, 0, 0.02, 100]) {
        signal(9000, camera, { s: n * track.length + d })
        assert.equal(board.visible, true)
        assert.equal(board.userData.legend, message)
        assert.ok(bridge.geometry.drawRange.count < bridge.geometry.attributes.position.count)
        const { start, count } = board.geometry.drawRange
        assert.ok(count > 0 && start + count <= board.geometry.attributes.position.count)
        ranges.add(start)
        light.getColorAt(0, colour)
        assert.equal(colour.b < 0.1, n === laps - 1)
      }
    }
    assert.equal(ranges.size, laps)
    signal(9000, camera, { s: 2 * track.length - 3 })
    assert.equal(board.userData.legend, messages[1])
    for (const ticks of [240, 120, 0, -180, null]) {
      signal(ticks, camera, { s: ticks === 240 ? 120 : track.length * laps })
      assert.equal(board.visible, false)
      assert.equal(bridge.geometry.drawRange.count, Infinity)
    }
  }
})

// Sample the visible paint and the cut ends of the assembled board.
function front(sheet) {
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 0, -1))
  const mesh = sheet.assemble(new T.Group(), 'board', false)
  return (x, y) => {
    ray.ray.origin.set(x, y, 1)
    const hit = ray.intersectObject(mesh)[0]
    if (hit) return new T.Color().fromBufferAttribute(mesh.geometry.attributes.color, hit.face.a).getHex()
  }
}

test('brake boards read LX then XXX in Rome and two marks then one elsewhere', () => {
  for (const [setting, { paint }] of Object.entries(dyes)) {
    for (const d of [60, 30]) {
      const sheet = fabrication()
      brakeTablet(sheet, setting, d)
      const sample = front(sheet)
      const runs = (height = 0) => {
        let count = 0,
          last = false
        for (let i = -18; i <= 18; i++) {
          const t = i / 20
          const ink = (setting === 'medieval' ? sample(0, t) : sample(t, height)) === paint
          if (ink && !last) count++
          last = ink
        }
        return count
      }
      if (setting === 'roman') {
        // Each X has one stroke at mid-height and two above the cross.
        assert.equal(runs(), d === 60 ? 2 : 3)
        assert.equal(runs(0.4), d === 60 ? 3 : 6)
      } else assert.equal(runs(-0.31), d / 30, setting)
    }
  }
})

test('the wood and brushstroke both point into the turn on trail, beach and cinder boards', () => {
  for (const setting of ['wild', 'beach', 'volcanic']) {
    const { paint } = dyes[setting]
    for (const side of [-1, 1]) {
      const sheet = fabrication()
      turnTablet(sheet, setting, side)
      const at = front(sheet)
      assert.ok(sheet.count / 3 <= 182, 'keep within the former turn board budget')
      assert.equal(at(side * 1.07, 0.29), undefined)
      assert.ok(at(-side * 1.07, 0.29))
      assert.equal(at(side * 0.78, 0), paint)
      for (const y of [-0.3, 0.3]) {
        assert.equal(at(side * 0.11, y), paint)
        assert.notEqual(at(-side * 0.57, y), paint)
      }
    }
    const [early, late] = [60, 30].map(distance => {
      const sheet = fabrication()
      brakeTablet(sheet, setting, distance)
      return front(sheet)(0.91, 0.25)
    })
    assert.ok(early && late && early !== late, 'keep the two braking distances distinct')
  }
})

test('chevron feet return to the road slab around bends on both sides of every circuit', () => {
  const anchor = new T.Vector3()
  for (const track of Object.values(TRACKS)) {
    const signs = []
    const root = new T.Group()
    let station
    chevrons(root, {
      ...track,
      sample(s, x, route) {
        if (Math.abs(x) > 10) station = s
        return track.sample(s, x, route)
      }
    }, matrix => signs.push({ matrix, station }))
    const feet = new Map()
    for (const mesh of turns(root)) {
      const { position } = mesh.geometry.attributes
      const shoe = new T.Box3()
      for (let i = 0; i < position.count; i++) {
        if (position.getZ(i) > 1.2) shoe.expandByPoint(anchor.fromBufferAttribute(position, i))
      }
      assert.ok(!shoe.isEmpty())
      const setting = mesh.userData.roadSetting ?? null
      if (setting) {
        assert.equal(mesh.name, 'Turn tablets')
        assert.equal(mesh.material.metalness, 0)
        assert.equal(mesh.material.emissive.getHex(), 0)
      }
      for (let i = 0; i < mesh.count; i++) {
        const pose = new T.Matrix4()
        mesh.getMatrixAt(i, pose)
        feet.set(pose.elements.join(), { setting, shoe })
      }
    }
    assert.equal(feet.size, signs.length)
    for (const { matrix, station } of signs) {
      const { setting, shoe } = feet.get(matrix.elements.map(Math.fround).join())
      assert.equal(setting, roadSetting(track, station))
      shoe.getCenter(anchor).applyMatrix4(matrix)
      // Find the nearest road station underneath the shoe. The face
      // is turned toward traffic, so it sits behind the actual sign.
      let s = station
      for (let i = 0; i < 6; i++) {
        const { x, z, heading } = track.sample(s)
        s += (anchor.x - x) * Math.sin(heading) - (anchor.z - z) * Math.cos(heading)
      }
      const p = track.sample(s)
      const offset = Math.hypot(anchor.x - p.x, anchor.z - p.z)
      const where = track.id + ' ' + station
      assert.ok(offset > 9.08 && offset < 9.5, where + ' lateral ' + offset)
      const base = matrix.elements[13] + shoe.min.y
      const top = matrix.elements[13] + shoe.max.y
      assert.ok(base < p.y && top > p.y + 0.04, where + ' vertical ' + (p.y - base))
    }
  }
})

test('four ceremonial gates leave full race clearance and show the local sprint finish on cloth', t => {
  const old = globalThis.document
  const brush = new Proxy({}, { get: () => () => brush })
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  t.after(() => {
    if (old) globalThis.document = old
    else delete globalThis.document
  })
  for (const track of Object.values(TRACKS)) {
    const root = new T.Group()
    const signal = gantry(root, track)
    const frame = root.getObjectByName('Timing bridge')
    const lights = root.getObjectByName('Start lights')
    const page = root.getObjectByName('Lap indicator')
    const city = track.id === 'lido' || track.id === 'nami'
    assert.equal(!!root.getObjectByName('Marquee'), city)
    if (city) continue
    assert.equal(frame.material.metalness, 0)
    assert.ok(lights.material.vertexColors && !lights.material.map)
    assert.ok(frame.material.map && frame.material.map === page.material.map)
    const { position, uv } = frame.geometry.attributes
    assert.equal(position.count, uv.count)
    assert.ok(uv.array.every(v => Number.isFinite(v) && v >= 0 && v <= 1))
    // Check whole faces, including one that might span the entire road.
    for (let i = 0; i < position.count; i += 3) {
      const xs = [0, 1, 2].map(k => position.getX(i + k))
      const ys = [0, 1, 2].map(k => position.getY(i + k))
      assert.ok(Math.min(...ys) >= 3.65 || Math.min(...xs) > 9 || Math.max(...xs) < -9)
    }
    const camera = new T.PerspectiveCamera()
    camera.position.copy(frame.parent.position)
    signal(8000, camera, { s: track.length - 90, oneLap: true })
    assert.equal(page.userData.legend, 'FINISH')
    assert.equal(frame.geometry.drawRange.count + 6, position.count)
    signal(8000, camera, { s: track.length - 90 })
    assert.equal(page.userData.legend, lapsFor(track) === 2 ? 'FINAL LAP' : 'LAP 02')
  }
})

test('banner hems stay on their wooden crosspieces and Lido keeps adverts away from the beach', t => {
  const old = globalThis.document
  const brush = new Proxy({}, { get: () => () => brush })
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  t.after(() => {
    if (old) globalThis.document = old
    else delete globalThis.document
  })
  const camera = new T.PerspectiveCamera()
  for (const track of Object.values(TRACKS)) {
    const scene = new T.Group()
    const animate = sails(scene, track)
    const mesh = scene.getObjectByName('Course flags')
    const { position } = mesh.geometry.attributes
    const standard = !!roadSetting(track, 0)
    assert.equal(!!mesh.material.emissiveMap, !standard)
    if (standard) {
      assert.equal(scene.getObjectByName('Flagpoles').material.metalness, 0)
      camera.position.copy(track.sample(0))
      const data = position.array.slice()
      animate(1, camera)
      for (let i = 16 * 7; i < position.count; i += 17 * 7) {
        assert.deepEqual(position.array.slice(3 * i, 3 * (i + 7)), data.slice(3 * i, 3 * (i + 7)))
      }
    }
    if (track.id !== 'lido') continue
    for (const { s } of track.ramps)
      for (const at of [s - 17, s + 5])
        if ([at - 24, at, at + 24].some(station => roadSetting(track, station))) {
          for (const side of [-1, 1]) {
            const p = track.sample(at, 9.6 * side)
            for (let i = 0; i < position.count; i += 17 * 7)
              assert.ok(Math.hypot(p.x - position.getX(i), p.z - position.getZ(i)) > 0.2)
          }
        }
  }
})
