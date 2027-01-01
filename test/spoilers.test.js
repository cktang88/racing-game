import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Vector3, PerspectiveCamera } from 'three'
import { createCar } from '../client/car.js'
import { tailKits } from '../client/aero-layout.js'
import { chaseCamera } from '../client/chase-camera.js'
import { alignToRoad } from '../client/road-pose.js'
import { AERO, CHASSIS } from '../shared/styles.js'
import { MODELS } from '../shared/models.js'
import { createRace } from '../shared/sim.js'
import { TRACKS } from '../shared/track.js'

const brush = new Proxy({}, { get: () => () => brush })
globalThis.document = { createElement: () => ({ getContext: () => brush }) }

test('custom wings meet the painted deck on both sides in detailed and traffic builds', () => {
  const ray = new Raycaster()
  const down = new Vector3(0, -1, 0)
  const styles = Object.keys(tailKits)
  assert.ok(styles.length >= 8)
  for (const id of styles) assert.ok(Object.hasOwn(AERO, id))
  for (const model of MODELS)
    for (const detailed of [true, false])
      for (const chassis of ['street', 'trike', 'lift', 'formula']) {
        const shapes = new Set()
        for (const id of styles) {
          const car = createCar('#cc3388', detailed, model, chassis, id)
          const label = [model, chassis, id, detailed].join(' ')
          car.updateMatrixWorld()
          const cabin = car.userData.cabin
          const wing = cabin.children[0]
          const shell = cabin.children.find(o => o.geometry?.userData.lofts?.some(l => l.deck))
          const bases = [null, null]
          let triangles = 0
          for (const piece of wing.children) {
            const {
              index,
              attributes: { position: p, uv }
            } = piece.geometry
            triangles += index.count / 3
            assert.ok(index.array.every(i => i < p.count) && p.array.every(Number.isFinite), label)
            for (let i = 0; i < p.count; i++) {
              const x = p.getX(i),
                y = p.getY(i),
                z = p.getZ(i)
              if (Math.abs(x) < 0.31 || Math.abs(x) > 0.717 || z < 1.799 || z > 2.156) continue
              const side = x < 0 ? 0 : 1
              if (!bases[side] || y < bases[side].y) bases[side] = new Vector3(x, y, z)
            }
            if (piece.material !== car.userData.polished[0]) continue
            // The upright ends and painted bridge also carry custom wraps.
            shapes.add(piece.geometry)
            for (let i = 0; i < p.count; i++) {
              if (p.getX(i) === 0) assert.equal(uv.getY(i), 0.5)
              assert.ok(uv.getX(i) >= 0 && uv.getX(i) <= 1, label)
            }
            for (let n = 0; n < index.count; n += 3) {
              const a = index.array[n],
                b = index.array[n + 1],
                c = index.array[n + 2]
              const area =
                (uv.getX(b) - uv.getX(a)) * (uv.getY(c) - uv.getY(a)) -
                (uv.getY(b) - uv.getY(a)) * (uv.getX(c) - uv.getX(a))
              assert.ok(Math.abs(area) > 1e-10, label)
            }
          }
          assert.ok(triangles <= (detailed ? 2450 : 450), label + ' triangles ' + triangles)
          assert.ok(wing.children.length <= (detailed ? 4 : 3), label)
          for (const base of bases) {
            assert.ok(base, label)
            ray.set(wing.localToWorld(new Vector3(base.x, 2.5, base.z)), down)
            const hit = ray.intersectObject(shell)[0]
            assert.ok(hit && wing.worldToLocal(hit.point).y > base.y + 0.002, label + ' ' + base.toArray())
          }
          car.userData.dispose()
        }
        assert.equal(shapes.size, styles.length)
      }
})

test('close, chase and wide can see the road twelve metres ahead over the new kits and Sky wing', () => {
  const track = TRACKS.lido
  const me = Object.assign(createRace([], track.id).cars[0], { v: 63, s: 95, x: 0 })
  const camera = new PerspectiveCamera(50, 1, 0.12, 720)
  const point = new Vector3()
  for (const model of MODELS)
    for (const chassis of Object.keys(CHASSIS))
      for (const aero of [...Object.keys(tailKits), 'wing']) {
        const car = createCar('#cb510e', true, model, chassis, aero)
        Object.assign(me, { model, chassis, aero })
        car.userData.update(0, me.v, 0, false, false)
        alignToRoad(car, me, track.sample(me.s, me.x), track)
        car.updateMatrixWorld()
        const { cabin } = car.userData
        const wing = cabin.children[0]
        for (const aspect of [16 / 9, 390 / 844])
          for (const view of ['close', 'chase', 'wide']) {
            camera.aspect = aspect
            const rig = chaseCamera(camera, new Vector3())
            rig.aim(track, me, 1 / 60, 6, 360, false, view)
            const eye = car.worldToLocal(camera.position.clone())
            // Project each vertex onto the road plane along the sightline
            // from the actual camera. The same bound holds inside the face.
            for (const piece of wing.children) {
              const position = piece.geometry.attributes.position
              for (let i = 0; i < position.count; i++) {
                point.fromBufferAttribute(position, i).applyMatrix4(wing.matrix).applyMatrix4(cabin.matrix)
                if (point.y * (eye.z + 12) >= eye.y * (point.z + 12))
                  assert.fail([model, chassis, aero, aspect, view, point.toArray()].join(' '))
                if (aero === 'split') assert.ok(Math.abs(point.x) > 0.25)
              }
            }
          }
        car.userData.dispose()
      }
})

test('the outer wing tip stays below the driving line on the steep Nami hairpin under boost', () => {
  const track = TRACKS.nami
  const me = Object.assign(createRace([], track.id).cars[0], {
    model: 'estate',
    chassis: 'lift',
    x: -3,
    steer: -1,
    yaw: -0.18,
    boosting: true,
    v: 62
  })
  const point = new Vector3()
  for (const aero of ['wing', 'split', 'vector']) {
    me.aero = aero
    const car = createCar('#cb510e', true, me.model, me.chassis, aero)
    const wing = car.userData.cabin.children[0]
    for (const view of ['chase', 'close'])
      for (const aspect of [390 / 844, 16 / 9]) {
        const camera = new PerspectiveCamera(50, aspect, 0.12, 720)
        const rig = chaseCamera(camera, new Vector3())
        for (let tick = 0; tick <= 66; tick++) {
          me.s = 2350 + (tick * me.v) / 60
          alignToRoad(car, me, track.sample(me.s, me.x), track)
          car.updateMatrixWorld()
          rig.aim(track, me, 1 / 60, 4 + tick / 60, 240 + tick, false, view)
          const road = track.sample(me.s + 16, me.x)
          const target = new Vector3(road.x, road.y, road.z).project(camera)
          for (const piece of wing.children) {
            const p = piece.geometry.attributes.position
            for (let i = 0; i < p.count; i++) {
              point.fromBufferAttribute(p, i).applyMatrix4(piece.matrixWorld).project(camera)
              if (Math.abs(point.x - target.x) < 0.055 && point.y >= target.y)
                assert.fail([aero, view, aspect, me.s, point.y, target.y].join(' '))
            }
          }
        }
      }
    car.userData.dispose()
  }
})
