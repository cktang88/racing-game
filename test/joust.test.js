import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { actionAudio } from '../client/action-audio.js'
import { finishBuild } from '../client/build-steps.js'
import { cues, joustCue, joustStrike } from '../client/course-cues.js'
import { duelSteps } from '../client/joust.js'

const bytes = readFileSync(new URL('../public/vale/coursers.bin', import.meta.url)).buffer
for (const compact of [false, true]) {
  test('two mounted charges, broken shafts and a seek back to the impact, compact=' + compact, () => {
    const group = new T.Group()
    const duel = finishBuild(duelSteps(group, bytes, compact))
    const find = n => group.getObjectByName('Bellfort · ' + n)
    const camera = new T.PerspectiveCamera()
    camera.position.set(31, 3, 23)
    function pose(t) {
      duel(t, camera)
      group.updateMatrixWorld()
      const matrices = []
      group.traverse(o => {
        if (o.isBone) matrices.push(...o.matrixWorld.elements)
      })
      assert.ok(matrices.length >= 104 * 16 && matrices.every(Number.isFinite))
      return matrices
    }
    const red = find('bay')
    const blue = find('dapple grey')
    const lances = [find('crimson lance'), find('azure lance')]
    const gap = () => red.matrixWorld.elements[14] - blue.matrixWorld.elements[14]
    pose(-1.6)
    assert.ok(gap() > 30)
    const sand = find('churned sand').geometry
    const plumes = () => sand.attributes.position.array.slice(0, sand.drawRange.count * 2)
    const impact = pose(0)
    assert.ok(gap() > 3 && gap() < 3.2)
    const intact = lances.map(lance => lance.geometry.drawRange.count)
    const contact = plumes()
    const fibres = () => plumes().filter((v, i) => i % 3 === 1 && v > 1.35)
    assert.equal(fibres().length, 0)
    pose(0.055)
    assert.equal(fibres().length, 2 * 5 * 4)
    // A faint subpixel spray at the rail would disappear in the chase
    // view. Check its footprint without adding more sprites or moving bones.
    camera.position.set(0, 2, 8)
    const rail = pose(0.13)
    const close = fibres()
    const count = sand.drawRange.count
    camera.position.set(0, 2, 60)
    assert.deepEqual(pose(0.13), rail)
    assert.equal(sand.drawRange.count, count)
    const far = fibres()
    assert.equal(far.length, close.length)
    for (let i = 0; i < close.length; i += 4) {
      assert.ok(far[i + 2] - far[i] > 1.5 * (close[i + 2] - close[i]))
      assert.ok(Math.abs(far[i] + far[i + 2] - close[i] - close[i + 2]) < 1e-5)
    }
    pose(0.33)
    assert.equal(fibres().length, 0)
    const fall = pose(0.91)
    const kicked = plumes()
    assert.ok(kicked.length > contact.length)
    assert.ok(kicked.every(Number.isFinite))
    // A single draw and no full-buffer overflows during the two impacts.
    for (let f = -170; f < 230; f += 5) {
      duel(f / 60, camera)
      assert.ok(sand.drawRange.count > 0 && sand.drawRange.count < sand.index.count)
    }
    assert.ok(gap() < -13)
    lances.forEach((lance, i) => assert.ok(lance.geometry.drawRange.count > intact[i]))
    pose(3.8)
    assert.deepEqual(pose(0.91), fall)
    assert.deepEqual(plumes(), kicked)
    assert.deepEqual(pose(0), impact)
    lances.forEach((lance, i) => assert.equal(lance.geometry.drawRange.count, intact[i]))
  })
}

test('a skipped audio frame still cracks the lances once, only for the rider passing the lists', () => {
  const notes = []
  const ages = new Float64Array(cues.vale.length).fill(-Infinity)
  const index = cues.vale.indexOf(joustCue)
  const me = { s: joustCue[2] - 40, id: 'me' }
  const mix = actionAudio(
    (...args) => notes.push(args),
    () => {},
    (_, car) => car === me && ages
  )
  let time = 20
  const cross = (driver, offset, calm = false) => {
    ages[index] = joustStrike + offset
    mix(driver, { track: 'vale', time: (time += 0.15) }, calm)
    return notes.splice(0)
  }
  const crack = sounds => sounds.filter(note => note[1] === 4270)
  const rival = { ...me, id: 'rival' }
  for (const t of [-0.03, 0.13]) assert.deepEqual(cross(rival, t), [])
  cross(me, -0.03)
  assert.equal(crack(cross(me, 0.13)).length, 1)
  assert.deepEqual(cross(me, -0.03), [])
  assert.deepEqual(cross(me, 0.13), [])
  assert.deepEqual(cross(me, 0.73, true), [])
})
