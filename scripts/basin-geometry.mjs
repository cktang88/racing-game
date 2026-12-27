// Run this before scripts/bake-basin.py after moving static scenery.
// Export in metres with UVs for the rock relief and alpha-tested leaves.
import * as T from 'three'
import { mkdir, writeFile } from 'node:fs/promises'
import { basin } from '../client/caldera-basin.js'
import { CALDERA_SUN } from '../client/daylight.js'
import { addCaldera } from '../client/caldera.js'
import { roadSections } from '../client/ribbons.js'
import { TRACKS } from '../shared/track.js'

const noop = new Proxy({}, { get: () => () => noop, set: () => true })
globalThis.document = { createElement: () => noop, createElementNS: () => noop }
const track = TRACKS.caldera
const group = new T.Group()
addCaldera(group, track)
const layers = []
const chunks = []
for (const mesh of group.children) {
  if (!mesh.isMesh || mesh.material.transparent || mesh.name.endsWith('strand')) continue
  const { geometry, material } = mesh
  const { position, uv, uv1, normal } = geometry.attributes
  const detail = material.displacementMap
  const leaf = !!material.alphaTest
  const index = geometry.index.array
  const data = new Float32Array(index.length * (detail ? 8 : leaf ? 5 : 3))
  let at = 0
  for (const i of index) {
    data[at++] = position.getX(i)
    data[at++] = position.getY(i)
    data[at++] = position.getZ(i)
    if (detail) {
      data[at++] = normal.getX(i)
      data[at++] = normal.getY(i)
      data[at++] = normal.getZ(i)
      data[at++] = uv1.getX(i)
      data[at++] = uv1.getY(i)
    } else if (leaf) {
      data[at++] = uv.getX(i)
      data[at++] = uv.getY(i)
    }
  }
  layers.push({
    name: mesh.name,
    count: index.length,
    map: detail?.name.split(' / ')[1],
    scale: material.displacementScale,
    bias: material.displacementBias,
    alpha: material.alphaTest
  })
  chunks.push(Buffer.from(data.buffer))
}
const road = []
for (const { start, end, edge, route } of roadSections(track)) {
  const n = Math.ceil((end - start) / 1.25)
  let prev
  for (let i = 0; i <= n; i++) {
    const s = start + ((end - start) * i) / n
    const points = [-1, 1].map(side => {
      const bound = edge(side, 0.35)
      const p = track.sample(s, typeof bound === 'function' ? bound(s) : bound, route)
      return [p.x, p.y - 0.31, p.z]
    })
    if (prev) road.push(...prev[0], ...prev[1], ...points[1], ...prev[0], ...points[0], ...points[1])
    prev = points
  }
}
layers.push({ name: 'road', count: road.length / 3 })
chunks.push(Buffer.from(new Float32Array(road).buffer))
await mkdir('artifacts', { recursive: true })
await writeFile('artifacts/basin.f32', Buffer.concat(chunks))
await writeFile('artifacts/basin.json', JSON.stringify({ layers, basin, sun: CALDERA_SUN }))
