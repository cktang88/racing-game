import { test } from 'node:test'
import assert from 'node:assert/strict'
import { soloRace } from '../client/solo.js'
import { compactFrame, readFrame } from '../shared/snapshot.js'
import { createRace, stepRace } from '../shared/sim.js'
import { customColour, wheelOptions, WHEELS, CHASSIS } from '../shared/styles.js'

test('paint choices accept only six-digit RGB, and wheel selectors only known scalar keys', () => {
  assert.equal(customColour('#AABef2'), '#aabef2')
  assert.deepEqual(wheelOptions(), { accent: 'factory', rims: 'factory', wheelStyle: 'factory' })
  for (const bad of [
    undefined,
    null,
    true,
    4,
    {},
    ['mono'],
    ['#ffeedd'],
    'color',
    '#123',
    '#12345678',
    '#123456\n',
    ' #123456',
    'red',
    '__proto__',
    'constructor',
    'toString'
  ]) {
    assert.equal(customColour(bad), 'factory')
    assert.deepEqual(wheelOptions({ accent: bad, rims: bad, wheelStyle: bad }), wheelOptions())
  }
})

test('solo races retain custom wheels and vinyl colours on every circuit', () => {
  for (const track of ['lido', 'nami', 'caldera']) {
    const selected = { wheelStyle: 'lace', accent: '#ff9f87', rims: '#1720ed', livery: 'tide', decal: 'koi' }
    const driver = soloRace({ track, ...selected }, 'sport').me
    for (const key in selected) assert.equal(driver[key], selected[key])
  }
})

test('personal details stay off the frame channel and do not affect collisions, ranking or traction', () => {
  const entries = Object.keys(CHASSIS).map((chassis, i) => ({ id: 'A' + i, chassis }))
  const wheels = Object.keys(WHEELS)
  const custom = entries.map((d, i) => ({ ...d, wheelStyle: wheels[i], accent: '#123a41', rims: '#ffaa70' }))
  const plain = createRace(entries)
  const tuned = createRace(custom)
  const input = {}
  for (let i = 0; i < 360; i++) {
    for (const [index, { id }] of entries.entries()) {
      input[id] = {
        gas: true,
        steer: Math.sin(i * 0.071 + index * 2) * 0.86,
        boost: (i + index * 22) % 90 < 30,
        drift: i % 150 < 63
      }
    }
    stepRace(plain, input)
    stepRace(tuned, input)
    if (i % 30 === 0) {
      const frame = r => compactFrame({ type: 'frame', cars: r.cars })
      assert.deepEqual(frame(tuned), frame(plain))
      assert.deepEqual(tuned.events, plain.events)
      assert.ok(!Object.hasOwn(readFrame(frame(tuned)).cars[0], 'rims'))
    }
  }
})
