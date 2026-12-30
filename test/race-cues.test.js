import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ITEMS } from '../shared/items.js'
import { TUNE } from '../shared/tuning.js'
import { trackFor } from '../shared/track.js'
import { instructions, itemCue, opportunity, powerCue, seconds, stripReadout } from '../client/race-cues.js'

test('the live strip readout and the exit notice use the same speed and free time', () => {
  assert.equal(stripReadout(0.01, 0.003), '')
  assert.equal(stripReadout(TUNE.padKick / 2, TUNE.pad / 2), '+20 km/h · 1.5 s')
  assert.equal(stripReadout(11.111, 3), '+40 km/h · 3.0 s')
})

test('each pickup has a hold hint and a distinct activation cue', () => {
  for (const [item, { name }] of Object.entries(ITEMS)) {
    assert.ok(instructions[item])
    const used = itemCue({ type: 'use', item })
    assert.equal(used.source, name)
    assert.ok(used.text)
  }
  for (const id of ['mine', 'turbo', 'pulse', 'shield', 'hop'])
    assert.ok(instructions[id].includes(String(TUNE[id])))
  assert.equal(itemCue({ type: 'use', item: 'pulse', cleared: 3 }).text, 'Cleared 3')
  assert.equal(itemCue({ type: 'use', item: 'cell', gain: 0 }).text, 'Tank full')
})

test('tracking hints show the launch range until a rival can be targeted', () => {
  const track = trackFor('lido')
  for (const item of ['bolt', 'siphon']) {
    const me = { id: 'a', route: 0, item, s: 20, x: 0 }
    const range = TUNE[item + 'Range']
    const rival = { id: 'b', name: 'Ivy', x: 1, s: me.s + 2.8 + range + 0.1, route: 0 }
    const hint = () => opportunity(me, { cars: [me, rival] }, track) || instructions[item]
    assert.ok(hint().includes(range + ' m'))
    assert.ok(ITEMS[item].description.includes(range + ' m'))
    rival.s -= 0.2
    assert.equal(hint(), 'Aim · Ivy')
    rival.air = 1
    assert.equal(hint(), instructions[item])
  }
})

test('opportunity guidance accounts for lane, height, immunity, route and lap wrap', () => {
  const track = trackFor('lido')
  const me = { id: 'a', route: 0, item: 'bolt', s: track.length - 7, x: 0 }
  const rival = { id: 'b', name: 'Ivy', x: 1, s: 5, route: 0 }
  const race = { cars: [me, rival] }
  const hint = () => opportunity(me, race, track)
  assert.match(hint(), /Ivy/)
  rival.air = 1
  assert.equal(hint(), '')
  rival.air = 0
  rival.route = 1
  assert.equal(hint(), '')
  rival.route = 0
  me.item = 'pulse'
  assert.equal(hint(), '1 in range')
  rival.immunity = 0.5
  assert.equal(hint(), '')
  rival.immunity = 0
  rival.s = me.s + TUNE.pulse + 0.1
  assert.equal(hint(), '')
  me.item = 'mine'
  rival.s = me.s - 8
  assert.equal(hint(), 'Rival behind')
  rival.x = 3
  assert.equal(hint(), '')
})

test('held powers signal once per entry and ignore countdown, jitter and short crossings', () => {
  const cue = powerCue()
  const car = { power: 'pack', active: true, v: 52 }
  assert.equal(cue.update(car, 0.1, false).cue, false)
  assert.equal(cue.update(car, 0.8).cue, false)
  const active = cue.update(car, 1)
  assert.equal(active.label, '+' + Math.round(3.6 * TUNE.pack) + ' km/h max')
  assert.equal(active.cue, true)
  assert.equal(cue.update(car, 0.98).cue, false)
  assert.equal(cue.update(car, 6).cue, false)
  car.active = false
  assert.equal(cue.update(car, 6.1).active, false)
  car.active = true
  assert.equal(cue.update(car, 6.2).cue, false)
  assert.equal(cue.update(car, 6.4).cue, false)
  car.active = false
  cue.update(car, 6.5)
  car.active = true
  assert.equal(cue.update(car, 7.3).cue, false)
  assert.equal(cue.update(car, 7.44).cue, true)
  assert.equal(cue.update({ ...car, finish: 7.5 }, 7.5).active, false)
})

test('readiness, cooldown, capped and conditional rewards follow the car state', () => {
  const cue = powerCue()
  const me = { power: 'sling', v: 50, meter: 1, active: true }
  assert.equal(cue.update(me, 3).label, 'Pull out now')
  assert.equal(cue.update({ ...me, power: 'relay', meter: 0.5 }, 4).fraction, 0.5)
  assert.equal(cue.update({ ...me, power: 'relay', manualBurn: true }, 4).label, 'Slower drain')
  assert.equal(cue.update({ ...me, power: 'aegis', shield: 0 }, 5).active, false)
  assert.equal(cue.update({ ...me, power: 'clean', active: false, meter: 2 }, 6).fraction, 0.5)
  assert.equal(cue.update({ ...me, power: 'flow', driftTime: 0 }, 7).active, false)
  assert.equal(
    cue.update({ ...me, power: 'vault', active: false, powerCooldown: 1.35 }, 8).label,
    'Ready in 1.4 s'
  )
  cue.award({ item: 'magnet', gain: 3 })
  assert.equal(cue.update({ ...me, power: 'magnet' }, 9).label, '+3 boost')
  cue.award({ item: 'magnet', gain: 0 })
  assert.equal(cue.update({ ...me, power: 'magnet' }, 10).label, 'Tank full')
  assert.equal(cue.update({ ...me, power: 'future' }, 11).label, 'Active')
  assert.equal(seconds(0.01), '0.1 s')
  assert.equal(seconds(1.10000000001), '1.1 s')
})

test('hit, parry, blocked shot and reward cues do not assume a full tank award', () => {
  const attack = { type: 'hit', item: 'bolt' }
  assert.equal(itemCue(attack, 'Ivy').text, 'Hit Ivy')
  assert.equal(itemCue(attack, null, 1, 'Jo').text, 'Hit by Jo')
  assert.equal(itemCue({ ...attack, type: 'block' }, 'Ivy').text, 'Blocked by Ivy')
  assert.equal(itemCue({ ...attack, type: 'block' }).text, 'Parry boost')
  assert.equal(itemCue({ type: 'power', item: 'vault', gain: 4, burst: 1.7 }).text, '1.7 s boost · +4%')
  assert.equal(itemCue({ type: 'hit', item: 'siphon', gain: 4 }, 'Jo').text, '+4 boost')
  assert.equal(itemCue({ type: 'hit', item: 'siphon', cost: 8 }).text, '−8 boost')
})
