// Node 22.19 or newer. Compare against a previous checkout with
// node scripts/snapshot-perf.mjs /path/to/revision .
// Generate every packet once so all readers see the same simulation.
import assert from 'node:assert/strict'
import { threadCpuUsage } from 'node:process'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createRace, stepRace } from '../shared/sim.js'
import { TRACKS } from '../shared/track.js'
import { frame } from '../server/rooms.js'

const roots = process.argv.slice(2)
if (!roots.length) roots.push('.')
const readers = await Promise.all(
  roots.map(async root => ({
    root,
    ...(await import(pathToFileURL(join(root, 'shared/snapshot.js')))),
    bytes: 0,
    packets: [],
    encode: [],
    decode: []
  }))
)
const raw = []
for (const track of Object.keys(TRACKS)) {
  const race = createRace([], track)
  // Eight long online IDs exercise attacker, target and projectile owner.
  for (let i = 0; i < race.cars.length; i++) race.cars[i].id = '1a558a41-894c-47a5-b22f-16ff012b021' + i
  const room = { race, phase: 'race', deadline: 360 }
  for (let ticks = 1; ticks <= 7200; ticks++) {
    stepRace(race)
    if (ticks % 3) continue
    const packet = structuredClone(frame({ ...room, ticks }))
    const truth = JSON.parse(JSON.stringify(packet))
    raw.push(packet)
    for (const reader of readers) {
      const json = JSON.stringify(reader.compactFrame(packet))
      assert.deepStrictEqual(reader.readFrame(JSON.parse(json)), truth)
      reader.packets.push(json)
      reader.bytes += Buffer.byteLength(json)
    }
  }
}
function measure(packets, transform) {
  const start = threadCpuUsage()
  for (const packet of packets) transform(packet)
  const { user, system } = threadCpuUsage(start)
  return (user + system) / packets.length
}
for (let i = -3; i < 9; i++) {
  for (const reader of i % 2 ? readers.toReversed() : readers) {
    const write = measure(raw, p => JSON.stringify(reader.compactFrame(p)))
    const read = measure(reader.packets, p => reader.readFrame(JSON.parse(p)))
    if (i >= 0) {
      reader.encode.push(write)
      reader.decode.push(read)
    }
  }
}
const median = ns => +ns.sort((a, b) => a - b)[4].toFixed(2)
for (const { root, WIRE_VERSION, bytes, encode, decode } of readers)
  console.log(
    JSON.stringify({
      root,
      wire: WIRE_VERSION,
      frames: raw.length,
      bytes,
      kBps: +((bytes * 20) / raw.length / 1000).toFixed(2),
      encodeUs: median(encode),
      decodeUs: median(decode)
    })
  )
