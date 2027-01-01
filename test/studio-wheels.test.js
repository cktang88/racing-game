import test from 'node:test'
import assert from 'node:assert/strict'
import { Color } from 'three'
import { createCar } from '../client/car.js'
import { MODELS } from '../shared/models.js'
import { WHEELS, CHASSIS } from '../shared/styles.js'

const ctx = new Proxy({}, { get: () => () => ctx })
globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
globalThis.Path2D = class {}

function build(id, options, chassis = 'street', wrap = 'wave', detailed = true) {
  return createCar('#c8d9dd', detailed, id, chassis, 'sport', 'gloss', wrap, 'none', options)
}
test('inspection wheels keep the size, cache and material of each race design independent', () => {
  for (const id of [...MODELS, ...Object.keys(WHEELS).slice(1), 'formula']) {
    const model = id in WHEELS ? 'pack' : id === 'formula' ? 'prototype' : id
    const wheelStyle = id in WHEELS ? id : 'factory'
    const chassis = id === 'formula' ? id : 'street'
    const race = build(model, { wheelStyle }, chassis, 'stock')
    const studio = build(model, { wheelStyle, studio: true }, chassis, 'stock')
    const again = build(model, { wheelStyle }, chassis, 'stock')
    for (const [i, wheel] of studio.userData.wheels.entries()) {
      const base = race.userData.wheels[i]
      assert.equal(base.geometry, again.userData.wheels[i].geometry)
      assert.notEqual(wheel.geometry, base.geometry)
      assert.deepEqual(wheel.position, base.position)
      assert.deepEqual(wheel.scale, base.scale)
      assert.equal(wheel.material, base.material)
      const { position: p, uv1 } = wheel.geometry.attributes
      assert(p.count > base.geometry.attributes.position.count)
      assert.equal(p.count, uv1.count)
      let max = 0
      for (let j = 0; j < p.count; j++) max = Math.max(max, Math.hypot(p.getY(j), p.getZ(j)))
      assert(Math.abs(max - 0.366) < 1e-5)
    }
    for (const car of [race, studio, again]) car.userData.dispose()
  }
})
test('track-spec tyre transfers rotate with each axle and take only the accent', () => {
  for (const studio of [false, true])
    for (const chassis of Object.keys(CHASSIS)) {
      const id = chassis === 'street' ? 'drag' : 'prototype'
      const base = build(id, { studio }, chassis, 'stock')
      const original = build(id, { studio }, chassis)
      const custom = build(id, { studio, accent: '#019ab1' }, chassis)
      const alloy = build(id, { studio, accent: '#019ab1', rims: '#fa240d' }, chassis)
      const enemy = build(id, { studio }, chassis, 'wave', false)
      for (const car of [base, enemy, ...(chassis === 'hover' ? [original, custom, alloy] : [])]) {
        car.traverse(o => assert.equal(o.geometry?.userData.sidewallBand, undefined))
      }
      for (const [i, wheel] of custom.userData.wheels.entries()) {
        const g = wheel.geometry
        const alt = original.userData.wheels[i].geometry
        const repaint = alloy.userData.wheels[i].geometry
        assert.equal(wheel.material, base.userData.wheels[i].material)
        assert.equal(g.groups.length, 0)
        assert.equal(g.attributes.position.count, alt.attributes.position.count)
        const [first, last] = g.userData.sidewallBand
        assert(first >= 0 && last > first && last <= g.attributes.color.array.length)
        assert(g.userData.rimBands.every(([a, b]) => b <= first || a >= last))
        const expected = new Color('#019ab1').toArray().map(v => Math.round(65535 * v))
        const colors = g.attributes.color.array
        for (let j = 0; j < colors.length; j++) {
          if (j >= first && j < last) {
            assert.equal(colors[j], expected[j % 3])
            assert.equal(colors[j], repaint.attributes.color.array[j])
          } else assert.equal(colors[j], alt.attributes.color.array[j])
        }
      }
      for (const car of [base, original, custom, alloy, enemy]) car.userData.dispose()
    }
})

test('Sprint circles the bead in white independently of the segmented Track spec transfer', () => {
  for (const studio of [false, true]) {
    const paint = { studio, accent: '#fc4c04', rims: '#36363c' }
    const sprint = build('pack', paint, 'circuit', 'blossom')
    const track = build('pack', paint, 'circuit')
    const ring = car => {
      const g = car.userData.wheels[0].geometry
      const { position, color } = g.attributes
      const [first, last] = g.userData.sidewallBand
      const radii = []
      const angles = []
      for (let i = first / 3; i < last / 3; i++) {
        const y = position.getY(i)
        const z = position.getZ(i)
        radii.push(Math.hypot(y, z))
        angles.push(Math.atan2(y, z))
      }
      const width = Math.max(...radii) - Math.min(...radii)
      const ink = color.array.slice(first, first + 3)
      const atTop = angles.some(a => Math.abs(a - Math.PI / 2) < 0.1)
      return { width, ink, atTop }
    }
    const circle = ring(sprint)
    const flashes = ring(track)
    assert(circle.atTop && !flashes.atTop)
    assert(circle.width < 0.012 && flashes.width > 0.029)
    assert.deepEqual([...circle.ink], new Color('#f5f5f3').toArray().map(v => Math.round(65535 * v)))
    assert.deepEqual([...flashes.ink], new Color(paint.accent).toArray().map(v => Math.round(65535 * v)))
    for (const car of [sprint, track]) car.userData.dispose()
  }
})
