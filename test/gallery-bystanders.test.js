import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { MeshStandardMaterial } from 'three'
import { readGallery } from '../client/gallery-data.js'
import { bystanderSteps } from '../client/gallery-people.js'

const data = readFileSync(new URL('../public/people/gallery.bin', import.meta.url))
const cast = readGallery(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength))

test('Meridian bystanders share the wardrobe, step through the build and keep their individual footing', () => {
  const material = new MeshStandardMaterial()
  const seats = ['watch', 'phone', 'listen', 'talk', 'wave', 'shade', 'clap', 'flag'].map((pose, slot) => ({
    slot,
    pose,
    x: slot * 4,
    floor: slot * 0.27 - 1,
    z: 0,
    turn: -0.6,
    gaze: -0.34
  }))
  for (const id of ['nami', 'vale']) {
    const steps = bystanderSteps(seats, id, material, cast)
    for (const seat of seats) assert.equal(steps.next().done, false, seat.pose)
    const { value: people, done } = steps.next()
    assert.equal(done, true)
    assert.equal(people.material, material)
    assert.equal(people.visible, false)
    const g = people.geometry,
      p = g.attributes.position
    assert.equal(g.morphAttributes.position.length, 6)
    assert.ok(p.array.buffer.byteLength < 3 * 32768 * 4)
    const floor = seats.map(() => Infinity)
    for (let i = 0; i < p.count; i++) {
      const slot = Math.round(p.getX(i) / 4)
      floor[slot] = Math.min(floor[slot], p.getY(i))
    }
    for (const seat of seats) assert.ok(Math.abs(floor[seat.slot] - seat.floor) < 1e-5)
    let count = Infinity
    for (const [start, size] of g.userData.ranges) {
      assert.ok(size < count && size > 0)
      count = size
      for (let i = start; i < start + size; i++) assert.ok(g.index.getX(i) < p.count)
    }
  }
})
