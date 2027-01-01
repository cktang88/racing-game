// Run from the repository root after changing rival body geometry.
// Meshoptimizer runs offline. Every decoded index must match its output.
import assert from 'node:assert/strict'
import { packTraffic } from './traffic-pack.mjs'
import { readTraffic } from '../client/traffic-data.js'
import { writeFile } from 'node:fs/promises'
import { MeshoptSimplifier as simplify } from 'three/addons/libs/meshopt_simplifier.module.js'
import { MODELS } from '../shared/models.js'
import { rivalBody, prepareBody } from '../client/car.js'
import { partKey, stamp, parts } from '../client/traffic.js'

await simplify.ready

// Let the rear bumper and seats reject hidden interior fragments in the
// chase view. Only move complete, disjoint runs so vertex reuse survives.
// Half-metre bands retain the authored order of closely layered hardware.
function chaseTrim(indices, position) {
  const last = new Uint32Array(position.count)
  for (let i = 0; i < indices.length; i++) last[indices[i]] = i
  const panels = []
  let start = 0, end = 0, depth = 0
  for (let i = 0; i < indices.length; i++) {
    const vertex = indices[i]
    end = Math.max(end, last[vertex])
    depth += position.getZ(vertex) + 0.3 * position.getY(vertex)
    if (i !== end || i % 3 !== 2) continue
    const run = indices.subarray(start, i + 1)
    panels.push({ run, band: Math.floor(2 * depth / run.length) })
    start = i + 1
    depth = 0
  }
  const sorted = new Uint16Array(indices.length)
  let offset = 0
  for (const { run } of panels.sort((a, b) => b.band - a.band)) {
    sorted.set(run, offset)
    offset += run.length
  }
  assert.equal(offset, indices.length)
  return sorted
}

function reduce(geometry, name, tolerance, mergeSeams) {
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
  if (mergeSeams) flags.push('Permissive')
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
  for (const id of [...MODELS, 'formula']) {
    for (const trike of id === 'formula' ? [false] : [false, true]) {
      const body = focus ? prepareBody(id, trike).body : rivalBody(id, trike)
      console.log(id, trike ? 'trike' : 'standard')
      for (const name of parts) {
        const g = body.get(name)
        // The prototype has many disconnected pod and diffuser seams.
        // Collapse matching seams on its distant copy, preserving locked
        // doors and paint edges. 16 mm covers 0.48 px at the 30 px/m switch.
        const pods = !focus && (id === 'prototype' || id === 'formula')
        const entry = reduce(g, name, focus ? 0.006 : pods ? 0.016 : 0.014, pods)
        if (focus && name === 'trim') entry.indices = chaseTrim(entry.indices, g.attributes.position)
        all[partKey(id, trike, name)] = entry
      }
    }
  }
  const data = packTraffic(all)
  assert.deepEqual(readTraffic(data), all)
  await writeFile(focus ? 'public/rivals/approach.bin' : 'public/rivals/distance.bin', data)
}
await bake(false)
await bake(true)
