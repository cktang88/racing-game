import test from 'node:test'
import assert from 'node:assert/strict'
import { championship, soloProfile } from '../client/solo.js'
import { readBuild, readSlots } from '../client/builds.js'
import { readRecords } from '../client/records.js'
import { localFiles, importDriver, exportDriver, saveLimit, playerName } from '../client/progress.js'
import { LEVELS } from '../shared/rivals.js'
import { GRID } from '../shared/sim.js'

test('legacy aliases stay valid when exported, including truncated astral letters', () => {
  assert.equal(playerName('---'), '')
  assert.equal(playerName('Ren 🏁'), 'Ren')
  assert.equal(playerName('晨星 1234567890𠀶'), '晨星 1234567890')
  assert.equal(playerName('晨星 123456789𠀶'), '晨星 123456789𠀶')
})

function memory() {
  const entries = new Map()
  return {
    entries,
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: key => entries.delete(key)
  }
}
function example() {
  const driver = {
    name: '柊 B',
    track: 'nami',
    ...readBuild({ model: 'estate', power: 'swap', chassis: 'lift', rims: '#ff8800' })
  }
  const records = readRecords(null)
  Object.assign(records.nami, {
    races: 4,
    wins: 2,
    podiums: 3,
    passes: 17,
    best: 225.111,
    sprintBest: 53.752,
    lap: 39.265,
    last: 'private',
    improved: true
  })
  const slots = [readBuild({ model: 'flow', chassis: 'trike' }), null, readBuild(driver), null]
  const season = soloProfile(
    () => null,
    () => {},
    LEVELS
  )
  season.choose('legend')
  const cup = championship('caldera', 'pro')
  cup.rounds.push(
    Array.from({ length: GRID }, (_, i) => ({ rank: i + 1, time: i === GRID - 1 ? null : 203 + i }))
  )
  season.honours.tour = 2
  season.save({ complete: true, cup })
  return { driver, slots, records, season }
}
function raw() {
  const { driver, slots, records, season } = example()
  return exportDriver(driver, slots, records, season)
}
test('driver file transfers a championship, personal bests and four slots while device preferences stay local', () => {
  const data = importDriver(raw())
  const { driver, slots, records, season } = example()
  const disk = memory()
  disk.setItem('mute', 'yes')
  disk.setItem('turbolido.settings', 'local')
  const storage = localFiles(() => disk)
  assert.equal(storage.restore(data), true)
  const resumed = soloProfile(storage.read, storage.write, LEVELS)
  assert.deepEqual(JSON.parse(storage.read('turbolido')), driver)
  assert.deepEqual(readSlots(storage.read('turbolido.cars')), slots)
  assert.deepEqual(resumed.saved, season.saved)
  assert.deepEqual(resumed.honours, season.honours)
  assert.equal(resumed.level, 'legend')
  Object.assign(records.nami, { last: null, improved: false })
  assert.deepEqual(readRecords(storage.read('turbolido.records')), records)
  assert.equal(disk.getItem('turbolido.settings'), 'local')
  assert.equal(disk.getItem('mute'), 'yes')
  assert.deepEqual(raw(), exportDriver(data.driver, data.slots, data.records, resumed))
})
test('runtime secrets, room IDs and extra file properties cannot enter driver saves or arbitrary keys', () => {
  const { driver, slots, records, season } = example()
  driver.token = 'private'
  driver.id = 'private'
  slots[0].image = 'private'
  season.saved.ticket = 'private'
  season.saved.rounds[0][1].name = 'private'
  records.nami.token = 'private'
  season.honours.socket = 'private'
  const json = exportDriver(driver, slots, records, season)
  assert.ok(!json.includes('private') && !json.includes('improved'))
  const obj = JSON.parse(json)
  obj.driver.id = obj.slots[0].code = obj.series.token = obj.records.nami.last = obj.titles.id = 'unsafe'
  obj['turbolido.settings'] = 'unsafe'
  const restored = importDriver(JSON.stringify(obj))
  assert.ok(restored)
  assert.ok(!JSON.stringify(restored).includes('unsafe'))
})
test('foreign, corrupted and incomplete files do not replace a good profile', () => {
  for (const bad of ['', null, '{', '{}', '[]', raw().padEnd(saveLimit + 1)])
    assert.equal(importDriver(bad), null)
  for (const change of [
    d => d.version++,
    d => (d.format = ''),
    d => (d.driver.name = '<img>'),
    d => (d.driver.name = '   '),
    d => (d.driver.track = 'constructor'),
    d => (d.driver.color = 'url()'),
    d => (d.driver.power = '__proto__'),
    d => d.slots.pop(),
    d => (d.slots[1] = {}),
    d => (d.slots[2].chassis = '!'),
    d => (d.records.nami.best = -1),
    d => (d.records.nami.sprintBest = '65'),
    d => delete d.records.lido,
    d => (d.titles.tour = 1.1),
    d => (d.level = 'constructor'),
    d => (d.series.rounds[0][1].rank = 1),
    d => d.series.order.reverse(),
    d => delete d.series
  ]) {
    const obj = JSON.parse(raw())
    change(obj)
    assert.equal(importDriver(JSON.stringify(obj)), null, String(change))
  }
})
test('denied storage preserves the current series, including a later write that clears it', () => {
  let disk
  const changes = []
  const storage = localFiles(
    () => {
      if (!disk) throw Error('blocked')
      return disk
    },
    v => changes.push(v)
  )
  assert.equal(storage.read('turbolido'), null)
  assert.equal(storage.write('turbolido.cars.paint.0', 'preview'), false)
  assert.equal(storage.transient, false)
  const data = importDriver(raw())
  assert.equal(storage.restore(data), false)
  assert.deepEqual(soloProfile(storage.read, storage.write, LEVELS).saved, data.series)
  assert.equal(storage.write('turbolido.series', ''), false)
  assert.equal(storage.read('turbolido.series'), '')
  assert.equal(storage.transient, true)
  disk = memory()
  assert.equal(storage.write('turbolido.level', 'sport'), true)
  assert.deepEqual(changes, [true, false])
  assert.equal(disk.getItem('turbolido.series'), '')
  assert.deepEqual(JSON.parse(disk.getItem('turbolido')), data.driver)
})
test('reclaim only optional garage pictures on quota errors and keep a complete old save on disk if still full', () => {
  for (const full of [true, false]) {
    const disk = memory()
    disk.setItem('turbolido', 'old')
    disk.setItem('turbolido.series', 'old series')
    disk.setItem('turbolido.cars.paint.0', 'optional')
    disk.setItem('turbolido.cars.paint.other', 'unrelated')
    disk.setItem('other', 'leave this alone')
    const write = disk.setItem
    disk.setItem = (k, v) => {
      if (k === 'turbolido.records' && (full || disk.entries.has('turbolido.cars.paint.0')))
        throw new DOMException('Full', 'QuotaExceededError')
      write(k, v)
    }
    const storage = localFiles(() => disk)
    const data = importDriver(raw())
    assert.equal(storage.restore(data), !full)
    assert.equal(storage.transient, full)
    assert.deepEqual(JSON.parse(storage.read('turbolido')), data.driver)
    assert.equal(disk.getItem('turbolido.cars.paint.0'), null)
    assert.equal(disk.getItem('turbolido.cars.paint.other'), 'unrelated')
    assert.equal(disk.getItem('other'), 'leave this alone')
    if (full) {
      assert.equal(disk.getItem('turbolido'), 'old')
      assert.equal(disk.getItem('turbolido.series'), 'old series')
      assert.equal(disk.getItem('turbolido.cars'), null)
      assert.equal(storage.write('turbolido.level', 'sport'), false)
      assert.equal(disk.getItem('turbolido.level'), null)
    } else {
      assert.deepEqual(JSON.parse(disk.getItem('turbolido')), data.driver)
      assert.deepEqual(JSON.parse(disk.getItem('turbolido.series')), data.series)
    }
  }
})

test('a driver imported in a different tab cannot inherit this tab’s edits, times or photographs', () => {
  const disk = memory()
  const left = localFiles(() => disk)
  const first = importDriver(raw())
  left.restore(first)
  const events = []
  const right = localFiles(
    () => disk,
    v => events.push(v)
  )
  for (const k of disk.entries.keys()) right.read(k)
  const newer = importDriver(raw())
  newer.driver.name = 'Juno'
  newer.records.nami.races = 19
  assert.equal(left.restore(newer), true)
  assert.equal(right.read('turbolido.records'), JSON.stringify(first.records))
  assert.equal(right.conflict, true)
  assert.equal(right.write('turbolido', 'stale'), false)
  assert.equal(right.write('turbolido.cars.paint.0', 'old photo'), false)
  assert.equal(right.read('turbolido'), 'stale')
  assert.equal(left.read('turbolido'), JSON.stringify(newer.driver))
  assert.equal(JSON.parse(left.read('turbolido.records')).nami.races, 19)
  assert.deepEqual(events, [true])
  assert.equal(right.restore(first), true)
  assert.deepEqual(events, [true, false])
  assert.equal(localFiles(() => disk).read('turbolido'), JSON.stringify(first.driver))
})
test('a pending quota retry never overwrites another tab’s newer copy of the same key', () => {
  const disk = memory()
  const f = localFiles(() => disk)
  const k = 'turbolido.records'
  f.write(k, '1')
  const save = disk.setItem
  disk.setItem = () => {
    throw new DOMException('full', 'QuotaExceededError')
  }
  assert.equal(f.write(k, '2'), false)
  assert.equal(f.read(k), '2')
  disk.setItem = save
  disk.setItem(k, '3')
  assert.equal(f.write('turbolido.level', 'pro'), false)
  assert.equal(f.read(k), '2')
  assert.equal(f.conflict, true)
  assert.equal(disk.getItem(k), '3')
  assert.equal(disk.getItem('turbolido.level'), null)
})

test('a championship final replayed in another tab keeps the first title and a separate local finish', () => {
  const disk = memory()
  const first = localFiles(() => disk),
    second = localFiles(() => disk)
  const row = Array.from({ length: GRID }, (_, i) => ({ rank: i + 1, time: 224 + i }))
  const cup = championship('nami', 'pro')
  for (let i = 1; i < cup.order.length; i++) cup.rounds.push(row)
  first.write('turbolido.series', JSON.stringify(cup))
  const season = s => soloProfile(s.read, s.write, LEVELS, s.isolate)
  const a = season(first),
    b = season(second)
  const finish = (profile, time) => {
    const cup = profile.saved
    cup.rounds.push(row.map((r, i) => (i ? r : { ...r, time })))
    profile.save({ cup, complete: true })
  }
  finish(a, 209)
  assert.equal(season(first).honours.pro, 1)
  finish(b, 206)
  assert.equal(second.conflict, true)
  assert.equal(season(first).honours.pro, 1)
  assert.equal(season(second).honours.pro, 1)
  assert.equal(season(first).saved, null)
})
test('a replacement or resume button cannot keep targeting a previous round', () => {
  const disk = memory(),
    first = localFiles(() => disk),
    second = localFiles(() => disk)
  const cup = championship('nami', 'legend')
  const row = Array.from({ length: GRID }, (_, i) => ({ rank: i + 1, time: 224 + i }))
  cup.rounds.push(row)
  first.write('turbolido.series', JSON.stringify(cup))
  const view = soloProfile(second.read, second.write, LEVELS, second.isolate)
  assert.equal(view.refresh(), false)
  cup.rounds.push(row)
  first.write('turbolido.series', JSON.stringify(cup))
  assert.equal(view.refresh(), true)
  assert.equal(view.saved.rounds.length, 2)
  assert.equal(view.refresh(), false)
  first.write('turbolido.series', '')
  assert.equal(view.refresh(), true)
  assert.equal(view.saved, null)
})

test('a driver file from before one-lap racing keeps every existing time', () => {
  const legacy = JSON.parse(raw())
  for (const row of Object.values(legacy.records)) delete row.sprintBest
  const data = importDriver(JSON.stringify(legacy))
  assert.equal(data.records.nami.best, 225.111)
  assert.equal(data.records.nami.lap, 39.265)
  assert.equal(data.records.nami.sprintBest, undefined)
})
