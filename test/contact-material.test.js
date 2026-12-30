import test from 'node:test'
import assert from 'node:assert/strict'
import { TRACKS } from '../shared/track.js'
import { makeObstacles } from '../shared/course.js'
import { contactMaterial } from '../client/contact-material.js'
import { roadSetting } from '../client/road-setting.js'

test('contact material follows the struck prop on both approaches and after a lap', () => {
  const materials = new Set()
  for (const track of Object.values(TRACKS)) {
    for (const p of makeObstacles(track)) {
      const setting = roadSetting(track, p.s, p.route)
      const cargo = {
        cone: 'straw',
        barrel: setting === 'roman' ? 'clay' : 'cask',
        tire: 'wicker',
        break: 'hurdle'
      }
      const expected = setting ? cargo[p.type] : undefined
      for (const offset of [-3, 3]) {
        const event = { source: p.type, s: p.s + track.length + offset, route: p.route }
        const actual = contactMaterial(track, event)
        assert.equal(actual, expected, track.id + ' ' + p.s)
        materials.add(actual)
      }
    }
  }
  assert.deepEqual(materials, new Set([undefined, 'straw', 'clay', 'cask', 'wicker', 'hurdle']))
})

test('the original station wins over a late car pose without changing car or unknown impacts', () => {
  const car = { s: 861 }
  const hit = { source: 'rail', side: 1, s: 855 }
  assert.equal(contactMaterial('lido', hit, car), 'sand')
  assert.equal(contactMaterial('lido', { source: 'rail', side: 1 }, car), 'stone')
  assert.equal(contactMaterial('delta', { source: 'car', s: 855 }), undefined)
  assert.equal(contactMaterial(undefined, hit), 'metal')
  assert.equal(contactMaterial(undefined, { source: 'cone', s: 855 }), undefined)
})
