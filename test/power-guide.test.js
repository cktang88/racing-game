import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { guide, recovery } from '../client/power-guide.js'
import { POWERS } from '../shared/powers.js'
import { TUNE } from '../shared/tuning.js'
import { GATE } from '../shared/shiftgate.js'
import { plates } from '../scripts/power-plates.mjs'

test('every driver power has one photograph, two benefits and a matching cooldown', async () => {
  const ids = Object.keys(POWERS).sort()
  assert.deepEqual(Object.keys(guide).sort(), ids)
  assert.deepEqual(
    Object.values(plates)
      .flatMap(group => Object.keys(group))
      .sort(),
    ids
  )
  for (const id of ids) {
    const row = guide[id]
    assert.ok(row.length === 6 && row.every(s => s.trim().length > 0), id)
    const image = await readFile(new URL('../public/powers/' + id + '.webp', import.meta.url))
    assert.equal(image.toString('ascii', 8, 12), 'WEBP', id)
    assert.ok(image.length > 12000 && image.length < 160000, id)
    assert.doesNotMatch(row.join(' '), /\[object |undefined|NaN|Infinity/, id)
    if (TUNE[id]?.burst) assert.equal(row[2], TUNE[id].seconds + ' s')
    if (TUNE[id]?.charge !== undefined) assert.equal(row[4], '+' + TUNE[id].charge + '%', id)
    if (id === 'swap') assert.equal(row[4], '+' + GATE.charge + '%')
    assert.equal(recovery(id), id === 'swap' ? GATE.cooldown : TUNE[id]?.cooldown)
  }
})
