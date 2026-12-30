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
const edition = 'turbolido.import'
const progressKeys = new Set([
  edition,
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
  const known = new Map()
  const base = new Map()
  let privateCopy = false
  function peek(key) {
    try {
      return storage().getItem(key)
    } catch {
      return undefined
    }
  }
  // An imported driver is a separate history. Preserve a race already
  // running in the older tab, but never write it over the new profile.
  function isolate() {
    const notify = !privateCopy && !pending.size
    privateCopy = true
    if (notify) changed(true)
  }
  function check() {
    const current = peek(edition)
    if (current === undefined) return
    if (known.has(edition) && current !== known.get(edition)) isolate()
    else known.set(edition, current)
  }
  check()
  function read(key) {
    if (progressKeys.has(key)) check()
    if (pending.has(key)) return pending.get(key)
    if (privateCopy && progressKeys.has(key)) return known.get(key) ?? null
    const value = peek(key)
    if (!progressKeys.has(key)) return value ?? null
    if (value !== undefined) known.set(key, value)
    return known.get(key) ?? null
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
    check()
    const dirty = !!pending.size
    for (const [key, value] of items) {
      if (!pending.has(key)) base.set(key, peek(key) ?? known.get(key) ?? null)
      pending.set(key, value)
    }
    // A quota failure can hold a write across several edits. If the
    // original values have changed in the meantime, offer this tab's
    // complete save as an export instead of silently replacing new data.
    if (!privateCopy && dirty) {
      for (const [key, old] of base) {
        const current = peek(key)
        if (current !== undefined && current !== old && current !== pending.get(key)) isolate()
      }
    }
    if (privateCopy) return false
    try {
      try {
        persist(pending)
      } catch (error) {
        if (error?.name !== 'QuotaExceededError') throw error
        // Garage photos can be recreated. Never clear any other data.
        for (let i = 0; i < 4; i++) storage().removeItem('turbolido.cars.paint.' + i)
        persist(pending)
      }
      for (const [key, value] of pending) known.set(key, value)
      base.clear()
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
      if (optional.test(key)) {
        check()
        if (privateCopy || pending.size) return false
      }
      storage().setItem(key, value)
      return true
    } catch {
      return false
    }
  }
  return {
    read,
    write,
    isolate,
    check,
    get transient() {
      return privateCopy || !!pending.size
    },
    get conflict() {
      return privateCopy
    },
    restore(data) {
      // An explicit load is the only action allowed to replace all fields.
      const detached = privateCopy || !!pending.size
      privateCopy = false
      known.clear()
      base.clear()
      pending.clear()
      check()
      const saved = update([
        ['turbolido', JSON.stringify(data.driver)],
        ['turbolido.cars', JSON.stringify(data.slots)],
        ['turbolido.level', data.level],
        ['turbolido.series', data.series ? JSON.stringify(data.series) : ''],
        ['turbolido.titles', JSON.stringify(data.titles)],
        ['turbolido.records', JSON.stringify(data.records)],
        [edition, Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)]
      ])
      if (detached && saved) changed(false)
      return saved
    }
  }
}

// Merge explicit edits with the current driver. Other tabs may be
// choosing a circuit or editing a car while this one renames the driver.
export function savedDriver(raw, fallback) {
  let row
  try {
    row = JSON.parse(raw)
  } catch {}
  if (!row || typeof row !== 'object') return { ...fallback }
  return {
    name: playerName(row.name) || fallback.name,
    track: typeof row.track === 'string' && Object.hasOwn(TRACKS, row.track) ? row.track : fallback.track,
    ...readBuild(row)
  }
}
export function writeEdits(files, driver, keys) {
  const next = savedDriver(files.read('turbolido'), driver)
  for (const k of keys) next[k] = driver[k]
  return files.write('turbolido', JSON.stringify(next))
}

function times(records) {
  const results = {}
  for (const id of Object.keys(TRACKS)) {
    const { layout, best, lap, sprintBest = null, races, wins, podiums, passes } = records[id]
    results[id] = { layout, best, lap, sprintBest, races, wins, podiums, passes }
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
