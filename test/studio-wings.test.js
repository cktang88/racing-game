import test from 'node:test'
import assert from 'node:assert/strict'
import { createCar } from '../client/car.js'
import { tailKits } from '../client/aero-layout.js'

const brush = new Proxy({}, { get: () => () => brush })
globalThis.document = { createElement: () => ({ getContext: () => brush }) }

test('garage wing hardware stays on its deck and leaves the race mesh cached', () => {
  const mounts = [
    ['drag', 'street'],
    ['touring', 'circuit'],
    ['estate', 'trike'],
    ['prototype', 'formula']
  ]
  for (const [model, chassis] of mounts)
    for (const aero of [...Object.keys(tailKits), 'wing']) {
      const label = [model, chassis, aero].join(' ')
      const cars = [false, true, false].map(studio =>
        createCar('#e24e38', true, model, chassis, aero, 'gloss', 'stock', 'none', { studio })
      )
      try {
        const [race, display, again] = cars.map(car => car.userData.cabin.children[0])
        assert.deepEqual(display.position, race.position, label)
        assert.deepEqual(display.scale, race.scale, label)
        assert.ok(display.children.length <= race.children.length, label)
        const pieces = wing => wing.children.map(piece => piece.geometry)
        const mesh = pieces(race)
        for (const [index, g] of pieces(again).entries()) assert.equal(g, mesh[index], label)
        const size = wing => pieces(wing).reduce((sum, g) => sum + g.index.count, 0)
        assert.ok(size(display) > size(race), label)
        for (const g of pieces(display)) {
          assert.ok(!mesh.includes(g), label)
          assert.ok(
            g.index.array.every(i => i < g.attributes.position.count),
            label
          )
          for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite), label)
        }
      } finally {
        for (const car of cars) car.userData.dispose()
      }
    }
})

test('the Sprint blade follows the accent without altering the shared carbon Swan neck', () => {
  globalThis.Path2D = class {}
  for (const [full, studio] of [
    [true, true],
    [true, false],
    [false, false]
  ]) {
    const build = (wrap, accent) =>
      createCar('#dedede', full, 'pack', 'circuit', 'swan', 'gloss', wrap, 'none', { studio, accent })
    const cars = [
      build('wave', '#fbff01'),
      build('blossom', '#f01f26'),
      build('blossom', '#00aab5'),
      build('wave', '#e5771a')
    ]
    try {
      const parts = cars.map(car => car.userData.cabin.children[0].children)
      const [carbon, sprint, custom, again] = parts
      assert(sprint.length <= carbon.length)
      carbon.forEach(({ geometry }, i) => assert.equal(geometry, again[i].geometry))
      sprint.forEach(({ geometry }, i) => assert.equal(geometry, custom[i].geometry))
      const vinyl = sprint.find(o => o.material.vinylInk)
      assert.ok(vinyl)
      const { uv, position } = vinyl.geometry.attributes
      assert.equal(uv.count, position.count)
      for (let i = 0; i < uv.count; i++) assert(uv.getY(i) > 0.04 && uv.getY(i) < 0.16)
      assert.notEqual(
        vinyl.material.vinylInk.getHex(),
        custom.find(o => o.material.vinylInk).material.vinylInk.getHex()
      )
    } finally {
      for (const car of cars) car.userData.dispose()
    }
  }
})
