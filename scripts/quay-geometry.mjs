// Export the shadow casters in metres, with the actual light positions and
// the full width of each route. No GPU or DOM needed. See bake-quay.py.
import * as T from 'three'
import { mkdir, writeFile } from 'node:fs/promises'
import { addNami } from '../client/nami.js'
import { quay, railLines, onQuay } from '../client/nami-quay.js'
import { roadSections } from '../client/ribbons.js'
import { TRACKS } from '../shared/track.js'

const noop = new Proxy({}, { get: () => () => noop, set: () => true })
globalThis.document = { createElement: () => noop }
globalThis.Path2D = class {}
const track = TRACKS.nami
const scene = new T.Group()
const lights = [],
  faces = []
addNami(scene, track, (p, color, radius, gain) => {
  if (onQuay(p[0], p[2], -10)) lights.push([...p, color, radius, gain])
})
for (const mesh of scene.children) {
  if (!/Viaduct steel|East quay steel|Aquarium steel|cargo|Harbour lights steel/.test(mesh.name)) continue
  const pos = mesh.geometry.attributes.position
  const indices = mesh.geometry.index.array
  for (let i = 0; i < indices.length; i += 3) {
    const triangle = [indices[i], indices[i + 1], indices[i + 2]]
    if (!triangle.some(j => pos.getY(j) > quay.y + 0.015 && onQuay(pos.getX(j), pos.getZ(j), -12))) continue
    for (const j of triangle) faces.push(pos.getX(j), pos.getY(j), pos.getZ(j))
  }
}
// Use the deck soffits rather than top surfaces as the light blockers.
const piers = []
for (const { start, end, edge, route } of roadSections(track)) {
  const n = Math.ceil((end - start) / 1.25)
  let prev
  for (let i = 0; i <= n; i++) {
    const s = start + ((end - start) * i) / n
    const points = [-1, 1].map(side => {
      const bound = edge(side, 0.53)
      const p = track.sample(s, typeof bound === 'function' ? bound(s) : bound, route)
      return [p.x, p.y - 1.17, p.z]
    })
    if (prev && points.some(([x, , z]) => onQuay(x, z, -14)))
      faces.push(...prev[0], ...prev[1], ...points[1], ...prev[0], ...points[0], ...points[1])
    prev = points
  }
}
function pier(s, r) {
  const p = track.sample(s, 0, r)
  if (onQuay(p.x, p.z, 3)) piers.push([p.x, p.z, p.heading, r ? 1.3 : 2])
}
for (let s = 5; s < track.length; s += 24) pier(s, 0)
for (const c of track.cuts) for (let s = c.start + 52; s < c.end - 44; s += 26) pier(s, c.route)
await mkdir('artifacts', { recursive: true })
await writeFile('artifacts/quay.f32', Buffer.from(new Float32Array(faces).buffer))
await writeFile('artifacts/quay.json', JSON.stringify({ lights, piers, railLines, quay }))
console.log(faces.length / 9, 'caster triangles', piers.length, 'piers', lights.length, 'lamps')
