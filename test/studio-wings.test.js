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

test('Track endplates meet along sealed edges without filtering between ink colours', () => {
  globalThis.Path2D = class {}
  for (const [full, studio] of [[true, true], [true, false], [false, false]]) {
    const build = (wrap, accent) =>
      createCar('#a8c5d5', full, 'pursuit', 'circuit', 'swan', 'pearl', wrap, 'none', { studio, accent })
    const cars = [build('wave', '#d5ff01'), build('tag', '#e92314'), build('wave', '#4378da')]
    try {
      const wings = cars.map(car => car.userData.cabin.children[0].children)
      const [track, stock, custom] = wings.map(wing => wing.find(o => o.material.vinylInk))
      assert.equal(wings[0].length, wings[1].length)
      assert.notEqual(track.geometry, stock.geometry)
      assert.equal(track.geometry, custom.geometry)
      assert.notEqual(track.material.vinylInk.getHex(), custom.material.vinylInk.getHex())
      const { index, attributes: { position, uv } } = track.geometry
      const edges = new Map()
      const zones = new Set()
      const point = i => [position.getX(i), position.getY(i), position.getZ(i)].join(',')
      // Each triangle stays entirely in one of three islands on the wrap.
      const zone = i => uv.getX(i) < 0.65 ? 'black' : uv.getX(i) < 0.86 ? 'clear' : 'accent'
      for (let i = 0; i < index.count; i += 3) {
        for (let j = 0; j < 3; j++) {
          const a = index.getX(i + j), b = index.getX(i + (j + 1) % 3)
          assert.equal(zone(a), zone(b))
          zones.add(zone(a))
          const key = [point(a), point(b)].sort().join('/')
          edges.set(key, (edges.get(key) ?? 0) + 1)
        }
      }
      assert.equal(zones.size, 3)
      for (const uses of edges.values()) assert.equal(uses, 2)
    } finally {
      for (const car of cars) car.userData.dispose()
    }
  }
})
