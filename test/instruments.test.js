import assert from 'node:assert/strict'
import test from 'node:test'
import { revCounter, blindSides } from '../client/instruments.js'
import { trackFor } from '../shared/track.js'

const dialParts = () => {
  const node = () => ({
    textContent: '',
    setAttribute(key, value) {
      this[key] = String(value)
    }
  })
  return { gear: node(), tick: node(), sweep: node() }
}

test('gear display holds the ratio after a shift and resets on a new run', () => {
  const dash = revCounter(),
    ui = dialParts()
  const sample = (v, t, model = 'pack') => dash.update({ v, model }, t, ui)
  sample(18, 0)
  assert.equal(ui.gear.textContent, '1')
  assert.equal(ui.sweep['stroke-dashoffset'], '0')
  sample(18.2, 0.02)
  assert.equal(ui.gear.textContent, '2')
  assert.ok(Number(ui.sweep['stroke-dashoffset']) > 0)
  sample(13, 0.05)
  assert.equal(ui.gear.textContent, '2')
  sample(13, 0.34)
  assert.equal(ui.gear.textContent, '1')
  sample(79, 0.9)
  assert.equal(ui.gear.textContent, '6')
  sample(17, 0, 'flow')
  assert.equal(ui.gear.textContent, '2')
  sample(17, 0.02, 'pursuit')
  assert.equal(ui.gear.textContent, '1')
  dash.reset()
  sample(60, 0.1, 'pursuit')
  assert.equal(ui.gear.textContent, '4')
})

test('direct drive stays in D even on the first frame after switching from a seven-speed', () => {
  const dash = revCounter()
  const ui = dialParts()
  dash.update({ v: 73, model: 'estate' }, 12, ui)
  assert.equal(ui.gear.textContent, '7')
  dash.update({ v: 73, model: 'volt' }, 12.02, ui)
  assert.equal(ui.gear.textContent, 'D')
  dash.update({ v: 0, model: 'volt' }, 12.3, ui)
  assert.equal(ui.gear.textContent, 'D')
  assert.equal(ui.tick.transform, 'rotate(-112)')
  dash.update({ v: 0, model: 'pack' }, 12.4, ui)
  assert.equal(ui.gear.textContent, '1')
})

test('hover has a continuous gauge and no fictitious gear changes', () => {
  const dash = revCounter(),
    ui = dialParts()
  const sample = (v, t) => dash.update({ v, chassis: 'hover' }, t, ui)
  sample(0, 0)
  assert.equal(ui.gear.textContent, 'H')
  assert.equal(ui.tick.transform, 'rotate(-112)')
  sample(39, 0.1)
  assert.equal(ui.sweep['stroke-dashoffset'], '250')
  sample(90, 0.2)
  assert.equal(ui.tick.transform, 'rotate(96)')
  assert.equal(ui.gear.textContent, 'H')
})

test('quarter markers identify each side across the finish stripe', () => {
  const track = trackFor('lido')
  const me = { id: 1, s: 2, x: 0, v: 50, route: 0, lift: 0 }
  const far = { ...me, id: 2, x: 4, s: track.length - 12 }
  const left = { ...me, id: 3, x: -3, s: track.length - 2 }
  const right = { ...me, id: 4, x: 3, s: track.length + 3 }
  const marker = (...others) => blindSides([me, far, ...others], me, track)
  assert.equal(marker(), 0)
  assert.equal(marker(left), 1)
  assert.equal(marker(right), 2)
  assert.equal(marker(left, right), 3)
  for (const changes of [{ phase: 1 }, { finish: 22 }, { route: 1 }, { lift: 1.2 }, { x: -0.4 }, { s: 8 }]) {
    assert.equal(marker({ ...left, ...changes }), 0)
  }
  me.phase = 1
  assert.equal(marker(left, right), 0)
  me.phase = 0
  me.v = 0
  assert.equal(marker(left, right), 0)
})
