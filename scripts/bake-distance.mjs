// Run from the repository root after changing rival body geometry.
// Meshoptimizer is used only here. The game downloads plain index lists.
import { writeFile } from 'node:fs/promises'
import { MeshoptSimplifier as simplify } from 'three/addons/libs/meshopt_simplifier.module.js'
import { MODELS } from '../shared/models.js'
import { rivalBody } from '../client/car.js'
import { partKey, stamp, parts } from '../client/traffic.js'

await simplify.ready

function reduce(geometry, name) {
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
    0.014,
    flags
  )
  console.log(name, geometry.index.count / 3, '→', indices.length / 3, 'triangles at', error.toFixed(5))
  return { stamp: stamp(geometry), indices: Array.from(indices) }
}

const all = {}
for (const id of MODELS) {
  for (const trike of [false, true]) {
    const body = rivalBody(id, trike)
    console.log(id, trike ? 'trike' : 'standard')
    for (const name of parts) all[partKey(id, trike, name)] = reduce(body.get(name), name)
  }
}
await writeFile('public/rivals/distance.json', JSON.stringify(all) + '\n')
