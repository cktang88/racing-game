import test from 'node:test'
import assert from 'node:assert/strict'
import { gridPreview } from '../client/grid-preview.js'

const local = Object.freeze({ id: 'own', model: 'flow', power: 'vault', color: '#e2f2ff', track: 'nami' })
const friend = {
  id: 'host',
  model: 'pack',
  power: 'magnet',
  color: '#0faaff',
  chassis: 'six',
  track: 'caldera'
}
const room = { track: 'lido', players: [friend, local] }
function setup() {
  const calls = []
  const world = { select: track => calls.push(track), customize: entry => calls.push(entry) }
  return { preview: gridPreview(world, local), calls }
}

test('a host leaving restores the local car without switching the room circuit', () => {
  const { preview, calls } = setup()
  assert.equal(preview.view(room, 'own'), 'own')
  assert.equal(preview.view(room, 'own', 'host'), 'host')
  // A repeat tap or position change needs no new geometry.
  preview.view({ ...room, players: [local, friend] }, 'own')
  preview.view(room, 'own', 'host')
  const next = { ...room, track: 'caldera' }
  preview.view(next, 'own')
  assert.equal(preview.view({ ...next, players: [local] }, 'own'), 'own')
  assert.deepEqual(calls, ['lido', { ...friend, track: 'lido' }, 'caldera', { ...local, track: 'caldera' }])
})

test('quick exit, start and rematch leave the local setup intact', () => {
  const { preview, calls } = setup()
  preview.view({ ...room, quick: true }, 'own', 'host')
  preview.close()
  assert.deepEqual(calls.at(-1), local)
  preview.view(room, 'own', 'host')
  preview.close(room.track)
  assert.deepEqual(calls.at(-1), { ...local, track: 'lido' })
  assert.equal(preview.view(room, 'own'), 'own')
  assert.equal(calls.at(-1), 'lido')
  preview.close()
  assert.equal(calls.length, 5)
})

test('an inspected car updates when its driver changes paint without leaving', () => {
  const { preview, calls } = setup()
  preview.view(room, 'own', 'host')
  const edited = { ...friend, color: '#765432' }
  preview.view({ ...room, players: [edited, local] }, 'own')
  assert.equal(calls.length, 2)
  assert.deepEqual(calls.at(-1), { ...edited, track: room.track })
})

test('a parked plate follows only the driver being inspected and retains the room circuit', () => {
  const calls = []
  const mine = { ...local, name: 'Ben' }
  const preview = gridPreview({ select() {}, customize: driver => calls.push(driver) }, mine)
  preview.view(room, 'own')
  mine.name = 'Milo'
  preview.view(room, 'own')
  assert.deepEqual(calls, [{ ...mine, track: room.track }])
  preview.view(room, 'own', 'host')
  mine.name = 'Ria'
  preview.view(room, 'own')
  assert.equal(calls.length, 2)
  const renamed = { ...friend, name: 'Mira' }
  const changed = { ...room, players: [mine, renamed] }
  preview.view(changed, 'own')
  preview.view(changed, 'own')
  assert.equal(calls.length, 3)
  assert.deepEqual(calls.at(-1), { ...renamed, track: room.track })
  preview.view(changed, 'own', 'own')
  assert.deepEqual(calls.at(-1), { ...mine, track: room.track })
})
