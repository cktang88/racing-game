import test from 'node:test'
import assert from 'node:assert/strict'
import { workerBuild } from '../client/worker-build.js'

function schedule() {
  const queue = []
  let time = 0
  const builder = workerBuild(
    task => queue.push(task),
    () => time
  )
  return {
    ...builder,
    queue,
    turn(ms = 0) {
      time += ms
      queue.shift()()
    }
  }
}

test('the render worker advances the course and cars in separate tasks then stops before uploads', () => {
  const worker = schedule()
  const work = ['road', 'scenery', 'cars']
  const order = []
  const world = {
    buildTask(mode) {
      assert.equal(mode, 'race')
      if (work.length) return () => order.push(work.shift())
    }
  }
  worker.resume(world, 'race', () => order.push('reply'))
  assert.deepEqual(order, [])
  worker.turn()
  assert.deepEqual(order, ['road'])
  worker.turn()
  worker.turn()
  assert.deepEqual(order, ['road', 'scenery', 'cars', 'reply'])
  assert.equal(worker.queue.length, 0)
  // Waiting for a texture, a shader or an actual frame must not poll.
  worker.resume(world, 'race', () => order.push('reply'))
  assert.equal(order.length, 5)
  assert.equal(worker.queue.length, 0)
})

test('progress returns to the page after four extra slices or 24 ms', () => {
  const worker = schedule()
  let slices = 0,
    replies = 0
  const world = { buildTask: () => () => slices++ }
  const reply = () => replies++
  worker.resume(world, 'preview', reply)
  for (let i = 0; i < 4; i++) worker.turn()
  assert.deepEqual([slices, replies, worker.queue.length], [4, 1, 0])
  worker.resume(world, 'preview', reply)
  worker.turn(6)
  worker.turn(18)
  assert.deepEqual([slices, replies, worker.queue.length], [5, 2, 0])
})

test('a command releases one outstanding reply and no queued slice can touch its replacement', () => {
  const worker = schedule()
  const order = []
  const reply = () => order.push('reply')
  worker.resume({ buildTask: () => () => order.push('old') }, 'preview', reply)
  worker.cancel()
  worker.cancel()
  assert.deepEqual(order, ['reply'])
  worker.resume({ buildTask: () => () => order.push('new') }, 'race', reply)
  worker.turn()
  assert.deepEqual(order, ['reply'])
  worker.turn()
  worker.cancel()
  worker.turn()
  assert.deepEqual(order, ['reply', 'new', 'reply'])
  assert.equal(worker.queue.length, 0)
})
