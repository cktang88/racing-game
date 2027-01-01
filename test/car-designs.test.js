import assert from 'node:assert/strict'
import test from 'node:test'
import { ClampToEdgeWrapping, MirroredRepeatWrapping } from 'three'
import { createCar } from '../client/car.js'
import { patterns } from '../client/car-patterns.js'
import { stickers } from '../client/car-stickers.js'
import { DECAL, LIVERY } from '../shared/styles.js'
import { MODELS } from '../shared/models.js'

// Capture the vector shapes submitted to each canvas. This catches a kit
// falling back to an unrelated built-in design even if its label is correct.
// Browser thumbnail baking exercises the same calls on a real rasterizer.
function recordSheets(t) {
  const { document, Path2D } = globalThis
  globalThis.Path2D = class {
    constructor(d) {
      this.path = d
    }
  }
  globalThis.document = {
    createElement() {
      const shapes = []
      function draw(path) {
        if (path?.path) shapes.push(path.path)
      }
      const ctx = new Proxy({ fill: draw, stroke: draw }, { get: (o, key) => o[key] ?? (() => ctx) })
      return { shapes, getContext: () => ctx }
    }
  }
  t.after(() => {
    if (document) globalThis.document = document
    else delete globalThis.document
    if (Path2D) globalThis.Path2D = Path2D
    else delete globalThis.Path2D
  })
}

test('offset and folded liveries keep their projection and dye when shared with an opponent', t => {
  recordSheets(t)
  const art = new Set()
  for (const [i, [id, design]] of Object.entries(patterns).entries()) {
    const cars = [true, false].map(full =>
      createCar('#111244', full, MODELS[i % MODELS.length], 'street', 'clean', 'gloss', id, 'none', {
        accent: full ? '#ff0123' : '#0304fd'
      })
    )
    const [hero, rival] = cars.map(car => {
      // The matching sunstrip also takes vinyl ink. Compare the actual
      // body panels, regardless of the order in which accessories attach.
      const { cabin, coachwork, shell } = car.userData
      const body = (coachwork ?? shell).body.get('paint')
      return cabin.children.find(o => o.geometry === body && o.material?.vinylAxis).material
    })
    assert.equal(hero.name, 'Vinyl · ' + LIVERY[id])
    assert.equal(rival.panelPrint, true)
    assert.equal(rival.map, hero.map)
    assert.equal(hero.vinylInk.getHex(), 0xff0123)
    assert.equal(rival.vinylInk.getHex(), 0x0304fd)
    assert.ok(hero.vinylAxis.equals(rival.vinylAxis))
    assert.ok(hero.vinylAxis.length() > 0)
    assert.equal(
      hero.vinylAxis.toArray().reduce((a, b) => a + b),
      0,
      'white lettering must stay neutral'
    )
    const { image, wrapT, repeat } = hero.map
    assert.equal(image.width, 1280)
    assert.equal(image.height, design.full ? 1024 : 512)
    assert.equal(wrapT, design.full ? ClampToEdgeWrapping : MirroredRepeatWrapping)
    assert.equal(repeat.y, design.full ? 1 : 2)
    assert.ok(image.shapes.length, id)
    art.add(image.shapes.join(' '))
    for (const car of cars) car.userData.dispose()
  }
  assert.equal(art.size, Object.keys(patterns).length)
})

test('each new sticker has its own vector artwork on a single two-door mesh', t => {
  recordSheets(t)
  const art = new Set()
  for (const [i, id] of Object.keys(stickers).entries()) {
    const car = createCar(
      '#241044',
      i % 2 === 0,
      MODELS[i % MODELS.length],
      'street',
      'clean',
      'gloss',
      'stock',
      id
    )
    const marks = car.userData.doorMarks
    assert.equal(marks.length, 1)
    const { name, map } = marks[0].material
    assert.equal(name, 'Sticker · ' + DECAL[id])
    assert.equal(map.image.width, 960)
    assert.equal(map.image.height, 384)
    assert.ok(map.image.shapes.length, id)
    art.add(map.image.shapes.join(' '))
    car.userData.dispose()
  }
  assert.equal(art.size, Object.keys(stickers).length)
})

test('every wrap offers a distinct matching palette which survives save slots', async () => {
  const { palettes } = await import('../client/livery-palettes.js')
  const { readSlots, readBuild } = await import('../client/builds.js')
  assert.deepEqual(Object.keys(palettes), Object.keys(LIVERY))
  const looks = new Set()
  for (const [livery, paint] of Object.entries(palettes)) {
    const original = readBuild({
      model: 'flow',
      chassis: 'hover',
      power: 'relay',
      wheelStyle: 'wire',
      livery
    })
    const next = { ...original, ...paint }
    for (const k of ['color', 'accent', 'rims']) assert.match(paint[k], /^#[0-9a-f]{6}$/)
    assert.deepEqual(readSlots(JSON.stringify([next]))[0], next)
    looks.add(Object.values(paint).join())
  }
  assert.equal(looks.size, Object.keys(LIVERY).length)
})

test('a chosen sticker has a clear door and replaces conflicting printed numbers on both detail levels', t => {
  recordSheets(t)
  const fit = (id, decal, full, model = 'pack') => {
    const car = createCar('#202634', full, model, 'circuit', 'clean', 'gloss', id, decal)
    t.after(() => car.userData.dispose())
    const { cabin, doorMarks, coachwork, shell } = car.userData
    const body = (coachwork ?? shell).body.get('paint')
    const print = cabin.children.find(o => o.geometry === body && o.material?.vinylAxis).material.map
    return { print, sticker: doorMarks?.[0].material.name }
  }
  for (const id of ['apex', 'oval', 'tag', 'flame', 'pop']) {
    const team = fit(id, 'auto', true)
    const custom = fit(id, 'gt12', true)
    const remote = fit(id, 'four', false)
    const clear = fit(id, 'none', false)
    assert.equal(custom.sticker, 'Sticker · ' + DECAL.gt12)
    assert.equal(remote.sticker, 'Sticker · ' + DECAL.four)
    assert.equal(clear.sticker, undefined)
    assert.equal(remote.print, custom.print)
    assert.notEqual(team.print, custom.print)
    assert.ok(team.print.image.shapes.length > custom.print.image.shapes.length)
    if (id === 'apex' || id === 'oval') assert.equal(clear.print, custom.print)
    else assert.equal(clear.print, team.print)
  }
  const rosa = (model, sticker) => fit('pop', sticker, true, model).print.image.shapes.length
  const letters = rosa('pack', 'auto')
  assert.equal(rosa('pack', 'gt12'), letters - 2)
  assert.equal(rosa('prototype', 'auto'), letters - 1)
  assert.equal(rosa('prototype', 'gt12'), letters - 3)
  // The split nose and square shoulders are one sheet. Swapping
  // the supplied number must only touch the separate door meshes.
  const touring = fit('slalom', 'auto', true)
  assert.equal(touring.sticker, 'Sticker · ' + DECAL.twentyfour)
  assert.equal(touring.print.wrapT, ClampToEdgeWrapping)
  assert.equal(fit('slalom', 'none', false).print, touring.print)
  assert.equal(fit('slalom', 'four', false).sticker, 'Sticker · ' + DECAL.four)
  const cup = fit('apex', 'auto', true)
  assert.equal(cup.sticker, 'Sticker · ' + DECAL.twentyfour)
  assert.equal(fit('apex', 'twentyfour', false).print, cup.print)
  assert.equal(fit('apex', 'auto', true, 'prototype').print, fit('apex', 'none', false).print)
  const eight = fit('oval', 'auto', true).print.image.shapes
  const open = fit('oval', 'auto', false, 'prototype').print.image.shapes
  assert.ok(open.length < eight.length)
  assert.ok(open.length > fit('oval', 'none', true).print.image.shapes.length)
})
