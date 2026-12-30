import test from 'node:test'
import assert from 'node:assert/strict'
import { TRACKS } from '../shared/track.js'
import { LAPS } from '../shared/tuning.js'
import { readRecords, recordResult, raceTime, timingLog } from '../client/records.js'

const completed = { rank: 1, finish: 63.75, stats: { laps: [32.5, 31.25], passes: 12 } }
test('race and per-lap records survive a reload, a rematch and a replayed results packet', () => {
  const race = { id: 'heat1', track: 'nami' }
  const records = readRecords(null)
  assert.ok(recordResult(records, race, completed))
  const second = readRecords(JSON.stringify(records))
  assert.deepEqual(second, records)
  assert.equal(recordResult(second, race, completed), false)
  assert.ok(
    recordResult(
      second,
      { ...race, id: 'heat2' },
      { ...completed, rank: 3, finish: 67, stats: { laps: [36, 31], passes: 6 } }
    )
  )
  assert.deepEqual(second.nami, {
    layout: TRACKS.nami.length + 'x' + LAPS,
    races: 2,
    passes: 18,
    wins: 1,
    podiums: 2,
    lap: 31,
    best: 63.75,
    improved: false,
    last: 'heat2'
  })
  assert.equal(second.lido.races, 0)
})
test('new lengths keep lifetime records without comparing against faster short courses', () => {
  const records = readRecords(
    JSON.stringify({ lido: { races: 23, wins: 12, best: 46.4, lap: 22, improved: true } })
  )
  assert.equal(records.lido.races, 23)
  assert.equal(records.lido.best, null)
  assert.equal(records.lido.lap, null)
  assert.equal(records.lido.improved, false)
  const driver = { rank: 1, finish: 235, stats: { laps: [52, 46, 46, 47, 44], passes: 12 } }
  assert.ok(recordResult(records, { id: 'long', track: 'lido' }, driver))
  const { lido } = readRecords(JSON.stringify(records))
  assert.equal(lido.wins, 13)
  assert.equal(lido.best, 235)
  assert.equal(lido.lap, 44)
  assert.ok(lido.improved)
})

test('an unfinished race can record one good lap but never a podium or a race record', () => {
  const records = readRecords('bad json')
  recordResult(
    records,
    { id: 'ab', track: 'lido' },
    { rank: 1, finish: null, stats: { laps: [33], passes: 3 } }
  )
  assert.equal(records.lido.lap, 33)
  assert.equal(records.lido.best, null)
  assert.equal(records.lido.podiums, 0)
  assert.equal(records.lido.wins, 0)
  assert.equal(records.lido.races, 1)
})
test('saved numeric fields reject strings, negative numbers, fractions and out-of-range values', () => {
  const r = readRecords(
    '{"lido":{"best":"<img src=x>","lap":1e16,"races":-3,"passes":2.5,"last":{}},"caldera":null}'
  )
  assert.equal(r.lido.lap, null)
  assert.equal(r.lido.last, null)
  assert.equal(r.lido.races, 0)
  assert.equal(r.lido.passes, 0)
  assert.equal(r.lido.best, null)
  assert.equal(r.caldera.races, 0)
})
test('show the next minute at a rounded photo finish', () => {
  assert.equal(raceTime(59.9997), '1:00.000')
  assert.equal(raceTime(59.998), '0:59.998')
  assert.equal(raceTime(119.999, 2), '2:00.00')
  assert.equal(raceTime(null), 'DNF')
})

test('sub-millisecond gains retain full precision without announcing a tied clock as a new PB', () => {
  const records = readRecords(null)
  const run = (id, finish) => recordResult(records, { id, track: 'nami' }, { ...completed, finish })
  run('h1', 216.2234)
  run('h2', 216.2229)
  assert.equal(records.nami.improved, false)
  assert.equal(records.nami.best, 216.2229)
  run('h3', 216.2224)
  assert.equal(records.nami.improved, true)
})

test('two open drivers retain all records, even if results arrive in the middle of a rematch', () => {
  const disk = new Map()
  const open = () =>
    timingLog(
      k => disk.get(k),
      (k, v) => disk.set(k, v)
    )
  const a = open(),
    b = open()
  const tracks = Object.keys(TRACKS)
  const first = { id: 'a', track: tracks[0] }
  const tie = { id: 'b', track: tracks[0] }
  for (const track of tracks) a.score({ ...first, track, id: track === tracks[0] ? 'a' : track }, completed)
  const next = b.score(tie, { ...completed, rank: 8, finish: null, stats: { laps: [] } })
  assert.equal(next.previous, completed.finish)
  assert.equal(a.score(first, completed), undefined)
  assert.equal(b.score(tie, completed), undefined)
  const records = open().read()
  assert.deepEqual(
    Object.values(records).map(r => r.races),
    tracks.map((_, i) => (i === 0 ? 2 : 1))
  )
  assert.ok(
    Object.values(records).every(
      r => r.best === completed.finish && r.lap === 31.25 && r.wins === 1 && r.passes === 12
    )
  )
  const third = b.score({ id: '3', track: tracks[0] }, { ...completed, finish: 91 })
  assert.equal(third.records[tracks[0]].improved, false)
})
test('a stand-in preserves the official position but cannot set personal records or replay as a human', () => {
  let raw
  const book = timingLog(
    () => raw,
    (_, v) => (raw = v)
  )
  const e = { track: 'lido', id: 'assisted' }
  const { records } = book.score(e, { ...completed, assisted: true })
  assert.deepEqual(records, readRecords(null))
  assert.equal(book.score(e, completed), undefined)
  assert.equal(raw, undefined)
  book.score({ ...e, id: 'earned' }, completed)
  const after = raw
  const receipt = book.score({ ...e, id: '2' }, { ...completed, assisted: true, finish: 1 })
  assert.equal(receipt.records.lido.improved, false)
  assert.equal(raw, after)
  assert.equal(book.read().lido.races, 1)
})

test('sprint and full times remain separate when alternating races on the same track', () => {
  let data
  const book = timingLog(
    () => data,
    (_, value) => {
      data = value
    }
  )
  const heat = { id: 'full', track: 'lido' }
  const short = { id: 'dash', track: 'lido', oneLap: true }
  book.score(heat, { ...completed, finish: 211.3 })
  const result = book.score(short, { ...completed, finish: 29.1, stats: { laps: [29.1] } })
  assert.equal(result.previous, null)
  const slower = book.score({ ...short, id: 'next' }, { ...completed, finish: 32.4 })
  assert.equal(slower.previous, 29.1)
  assert.equal(slower.records.lido.improved, false)
  const again = book.score({ ...heat, id: 'last' }, { ...completed, finish: 210.9 })
  assert.equal(again.previous, 211.3)
  const row = book.read().lido
  assert.equal(row.best, 210.9)
  assert.equal(row.lap, 31.25)
  assert.equal(row.sprintBest, 29.1)
  assert.equal(row.races, 4)
  assert.equal(row.wins, 4)
  assert.equal(row.improved, true)
  assert.equal(readRecords(JSON.stringify({ lido: { ...row, layout: 'old' } })).lido.sprintBest, undefined)
})
