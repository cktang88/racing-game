// Run from the repository root after changing rival body geometry.
// Meshoptimizer runs offline. Every decoded index must match its output.
import assert from 'node:assert/strict'
import { signature, checksum, readTraffic } from '../client/traffic-data.js'
import { writeFile } from 'node:fs/promises'
import { MeshoptSimplifier as simplify } from 'three/addons/libs/meshopt_simplifier.module.js'
import { MODELS } from '../shared/models.js'
import { rivalBody, prepareBody } from '../client/car.js'
import { partKey, stamp, parts } from '../client/traffic.js'

await simplify.ready

function reduce(geometry, name, tolerance) {
  const { position: p, normal: n, color: c, uv: u } = geometry.attributes
  const packed = new Float32Array(p.count * 8)
  for (let i = 0; i < p.count; i++) {
    packed.set(
      [
        n.getX(i),
        n.getY(i),
        n.getZ(i),
        c?.getX(i) ?? 0,
        c?.getY(i) ?? 0,
        c?.getZ(i) ?? 0,
        u.getX(i),
        u.getY(i)
      ],
      i * 8
    )
  }
  // Preserve the exact topology under the stand-off door graphics. On
  // painted panels keep every joint with the glazing and the other trims.
  const pin = new Uint8Array(p.count)
  for (const { door, offset, width, height } of geometry.userData.lofts || []) {
    if (door) pin.fill(1, offset, offset + width * height)
  }
  const flags = ['ErrorAbsolute']
  if (name === 'paint') flags.push('LockBorder')
  const weights = [0.022, 0.022, 0.022, 0.015, 0.015, 0.015, 0.15, 0.15]
  const [indices, error] = simplify.simplifyWithAttributes(
    geometry.index.array,
    p.array,
    3,
    packed,
    8,
    weights,
    pin,
    0,
    tolerance,
    flags
  )
  console.log(name, geometry.index.count / 3, '→', indices.length / 3, 'triangles at', error.toFixed(5))
  assert.ok(indices.length < 65536 && p.count <= 65536)
  return { stamp: stamp(geometry), indices: new Uint16Array(indices) }
}

async function bake(focus) {
  const all = Object.create(null)
  for (const id of MODELS) {
    for (const trike of [false, true]) {
      const body = focus ? prepareBody(id, trike).body : rivalBody(id, trike)
      console.log(id, trike ? 'trike' : 'standard')
      for (const name of parts)
        all[partKey(id, trike, name)] = reduce(body.get(name), name, focus ? 0.006 : 0.014)
    }
  }
  const keys = Object.keys(all)
  const header = Buffer.alloc(5)
  header.writeUInt32LE(signature)
  header.writeUInt8(keys.length, 4)
  const chunks = [header]
  for (const key of keys) {
    const { stamp, indices } = all[key]
    const row = Buffer.alloc(11 + key.length + indices.length * 3)
    let at = row.writeUInt8(key.length)
    at += row.write(key, at, 'ascii')
    at = row.writeUInt32LE(stamp, at)
    at = row.writeUInt32LE(checksum(indices), at)
    at = row.writeUInt16LE(indices.length, at)
    let last = 0
    for (const i of indices) {
      const delta = i - last
      const d = (delta << 1) ^ (delta >> 31)
      if (d < 255) row[at++] = d
      else {
        row[at++] = 255
        at = row.writeUInt16LE(i, at)
      }
      last = i
    }
    chunks.push(row.subarray(0, at))
  }
  const data = Buffer.concat(chunks)
  assert.deepEqual(readTraffic(data), all)
  await writeFile(focus ? 'public/rivals/approach.bin' : 'public/rivals/distance.bin', data)
}
await bake(false)
await bake(true)
