import { readBuild, readSlots } from './builds.js'
import { readRecords } from './records.js'
import { readCup } from './solo.js'
import { LEVELS } from '../shared/rivals.js'
import { TRACKS } from '../shared/track.js'

export function playerName(raw) {
  if (typeof raw !== 'string') return ''
  const name = raw
    .replace(/[^\p{L}\p{N}_ .-]/gu, '')
    .trim()
    .slice(0, 14)
    .replace(/[\ud800-\udbff]$/u, '')
    .trim()
  return /[\p{L}\p{N}]/u.test(name) ? name : ''
}

const format = 'turbolido-driver'
export const saveLimit = 32 * 1024
const optional = /^turbolido\.cars\.paint\.[0-3]$/
const progressKeys = new Set([
  'turbolido',
  'turbolido.cars',
  'turbolido.records',
  'turbolido.series',
  'turbolido.level',
  'turbolido.titles'
])

// Keep this tab playable if the browser blocks access or the quota is
// exhausted. An import and any later writes travel together until every
// driver field can be saved, even when a second change is much smaller.
export function localFiles(storage = () => localStorage, changed = () => {}) {
  const pending = new Map()
  function read(key) {
    if (pending.has(key)) return pending.get(key)
    try {
      return storage().getItem(key)
    } catch {
      return null
    }
  }
  function persist(items) {
    const disk = storage()
    const previous = []
    try {
      for (const [key, value] of items) {
        const old = disk.getItem(key)
        if (old === value) continue
        disk.setItem(key, value)
        previous.push([key, old])
      }
    } catch (error) {
      // Restore the previous save before retrying or playing in memory.
      for (const [key, old] of previous.reverse()) {
        if (old === null) disk.removeItem(key)
        else disk.setItem(key, old)
      }
      throw error
    }
  }
  function update(items) {
    const dirty = !!pending.size
    for (const [key, value] of items) pending.set(key, value)
    try {
      try {
        persist(pending)
      } catch (error) {
        if (error?.name !== 'QuotaExceededError') throw error
        // Garage photos can be recreated. Never clear any other data.
        for (let i = 0; i < 4; i++) storage().removeItem('turbolido.cars.paint.' + i)
        persist(pending)
      }
      pending.clear()
    } catch {
      // A later change retries this entire save.
    }
    if (dirty !== !!pending.size) changed(!!pending.size)
    return !pending.size
  }
  function write(key, value) {
    if (progressKeys.has(key)) return update([[key, value]])
    try {
      if (optional.test(key) && pending.size) return false
      storage().setItem(key, value)
      return true
    } catch {
      return false
    }
  }
  return {
    read,
    write,
    get transient() {
      return !!pending.size
    },
    restore(data) {
      return update([
        ['turbolido', JSON.stringify(data.driver)],
        ['turbolido.cars', JSON.stringify(data.slots)],
        ['turbolido.level', data.level],
        ['turbolido.series', data.series ? JSON.stringify(data.series) : ''],
        ['turbolido.titles', JSON.stringify(data.titles)],
        ['turbolido.records', JSON.stringify(data.records)]
      ])
    }
  }
}

function times(records) {
  const results = {}
  for (const id of Object.keys(TRACKS)) {
    const { layout, best, lap, races, wins, podiums, passes } = records[id]
    results[id] = { layout, best, lap, races, wins, podiums, passes }
  }
  return results
}
function titles(raw) {
  const out = {}
  for (const level of Object.keys(LEVELS)) out[level] = raw[level]
  return out
}
// Select only player-owned data. No online identity, room code, connection
// token, pictures, settings or race identifiers cross devices.
export function exportDriver(driver, slots, records, season) {
  return JSON.stringify(
    {
      format,
      version: 1,
      driver: { name: driver.name, track: driver.track, ...readBuild(driver) },
      slots: slots.map(s => s && readBuild(s)),
      records: times(records),
      level: season.level,
      titles: titles(season.honours),
      series: season.saved ? readCup(JSON.stringify(season.saved), LEVELS) : null
    },
    null,
    2
  )
}

function matches(raw, clean) {
  return raw && Object.keys(clean).every(k => raw[k] === clean[k])
}

// Be strict with imported files. Startup can recover an older or partial
// save, but loading a broken file over a good one should never be offered.
export function importDriver(text) {
  if (typeof text !== 'string' || text.length > saveLimit) return null
  try {
    const data = JSON.parse(text)
    if (data?.format !== format || data.version !== 1) return null
    const { name, track } = data.driver
    if (!name || name !== playerName(name)) return null
    if (typeof track !== 'string' || !Object.hasOwn(TRACKS, track)) return null
    const driver = { name, track, ...readBuild(data.driver) }
    if (!matches(data.driver, driver)) return null
    const slots = readSlots(JSON.stringify(data.slots))
    if (!Array.isArray(data.slots) || data.slots.length !== slots.length) return null
    if (slots.some((build, i) => (build ? !matches(data.slots[i], build) : data.slots[i] !== null)))
      return null
    const { level } = data
    if (typeof level !== 'string' || !Object.hasOwn(LEVELS, level)) return null
    const honours = titles(data.titles)
    if (Object.values(honours).some(n => !Number.isSafeInteger(n) || n < 0 || n >= 1e9)) return null
    const series = readCup(JSON.stringify(data.series), LEVELS)
    if (data.series !== null && !series) return null
    const history = times(data.records)
    const records = readRecords(JSON.stringify(history))
    for (const [id, row] of Object.entries(times(records))) {
      if (!matches(history[id], row)) return null
    }
    return { driver, slots, level, titles: honours, series, records }
  } catch {
    return null
  }
}
