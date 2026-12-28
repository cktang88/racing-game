import assert from 'node:assert/strict'
import test from 'node:test'
import { Group } from 'three'
import { flightShadows } from '../client/flight-shadow.js'
import { CUT_WIDTH, TRACKS } from '../shared/track.js'

function rig() {
  const scene = new Group()
  const fx = flightShadows(scene)
  const mesh = scene.getObjectByName('Flight shadows')
  const { position, uv, color } = mesh.geometry.attributes
  const draw = c => {
    fx.tick(c)
    fx.render()
  }
  return { scene, fx, mesh, draw, position, uv, color }
}
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-4, a + ' versus ' + b)

test('flight occlusion follows the deck below a jumping car and fades with separation', () => {
  const { mesh, draw, position, color } = rig()
  for (const track of Object.values(TRACKS)) {
    for (const { s, x } of track.ramps) {
      const c = { s: s + 18, x, track: track.id, air: 0.3, lift: 0.13, yaw: 0.19, route: 0 }
      draw(c)
      assert.ok(mesh.visible)
      const site = track.sample(c.s, c.x)
      const center = (a, k) => 0.5 * (a[k](8) + a[k](9))
      close(center(position, 'getY'), site.y + 0.046)
      close(center(position, 'getX'), site.x)
      close(center(position, 'getZ'), site.z)
      const alpha = color.getW(8)
      c.lift = 2.8
      draw(c)
      assert.ok(color.getW(8) > 0 && color.getW(8) < alpha / 2)
      close(center(position, 'getY'), site.y + 0.046)
      c.air = 0
      draw(c)
      assert.ok(!mesh.visible)
    }
  }
})

test('steep and narrow lanes crop the shadow at the edge without compressing its texture', () => {
  const { draw, position, uv } = rig()
  for (const track of Object.values(TRACKS)) {
    for (const cut of track.cuts) {
      for (const side of [-1, 1]) {
        const s = (cut.start + cut.end) / 2
        const car = { s, track: track.id, x: 2.2 * side, route: cut.route, air: 0.4, lift: 1.9 }
        draw(car)
        const p = track.sample(s, side * (CUT_WIDTH - 0.03), cut.route)
        const k = side < 0 ? 8 : 9
        close(position.getX(k), p.x)
        close(position.getZ(k), p.z)
        close(position.getY(k), p.y + 0.046)
        close(uv.getY(k), 0.5)
        assert.ok(uv.getX(k) > 0.1 && uv.getX(k) < 0.9)
        for (let i = 0; i < 18; i++) assert.ok(Number.isFinite(position.getY(i)))
      }
    }
  }
})

test('flight shadows share a single bounded batch and never stay after a reset or missing car', () => {
  const { mesh, fx, scene } = rig()
  const car = { s: 348, track: 'caldera', x: 1, route: 0, air: 0.32, lift: 1.2 }
  for (let i = 0; i < 10; i++) fx.tick(car)
  fx.render()
  assert.equal(scene.children.length, 1)
  assert.ok(mesh.visible)
  assert.equal(mesh.geometry.drawRange.count, 8 * 8 * 6)
  fx.render()
  assert.ok(!mesh.visible)
  fx.tick(car)
  fx.reset()
  fx.render()
  assert.ok(!mesh.visible)
  fx.tick(car)
  fx.render()
  assert.equal(mesh.geometry.drawRange.count, 8 * 6)
})
