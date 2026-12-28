// The structured clone algorithm preserves shared typed arrays and Maps
// but drops Three.js prototypes. Restore each attribute once so the default
// glazing and the custom stripe can still share every buffer.
import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three'

export function bodyTransfer({ body, stripes }) {
  const list = new Set()
  for (const part of [...body.values(), stripes]) {
    part.computeBoundingSphere()
    for (const a of Object.values(part.attributes)) list.add(a.array.buffer)
    list.add(part.index.array.buffer)
  }
  return [...list]
}

export function unpackBody({ body, stripes, floorStart }) {
  const attributes = new Map()
  function attribute(a) {
    if (!attributes.has(a)) attributes.set(a, new BufferAttribute(a.array, a.itemSize, a.normalized))
    return attributes.get(a)
  }
  function surface(source) {
    const g = new BufferGeometry()
    for (const [key, a] of Object.entries(source.attributes)) g.setAttribute(key, attribute(a))
    g.setIndex(attribute(source.index))
    g.userData = source.userData
    g.drawRange = source.drawRange
    const { center, radius } = source.boundingSphere
    g.boundingSphere = new Sphere(new Vector3().copy(center), radius)
    return g
  }
  for (const [key, g] of body) body.set(key, surface(g))
  return { body, stripes: surface(stripes), floorStart }
}
