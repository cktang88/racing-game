import { inWorker } from './paint-source.js'
import * as T from 'three'
import { courseTextures } from './textures.js'

// Metal, linen, hide and a plain patch for the small skin transitions.
// Copy vertices at a change of material so interpolation never runs
// through another tile. Share the original normal along those seams.
export function dress(geometry, panels, centre, scale) {
  const { position, color, normal } = geometry.attributes
  const p = [],
    rgb = [],
    n = [],
    uv = []
  const seen = new Int32Array(position.count * 4).fill(-1)
  const vertex = (i, panel) => {
    const key = i * 4 + panel
    if (seen[key] >= 0) return seen[key]
    const x = position.getX(i)
    const y = position.getY(i)
    const z = position.getZ(i)
    const u = T.MathUtils.clamp(0.5 + 1.11 * x + 0.22 * z, 0.04, 0.96)
    const v = T.MathUtils.clamp(0.5 + (y - centre) * scale + 0.17 * z, 0.04, 0.96)
    uv.push(((panel & 1) + u) * 0.5, (1 - (panel >> 1) + v) * 0.5)
    p.push(x, y, z)
    rgb.push(color.getX(i), color.getY(i), color.getZ(i))
    n.push(normal.getX(i), normal.getY(i), normal.getZ(i))
    return (seen[key] = p.length / 3 - 1)
  }
  const indices = geometry.index.array
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2]
    const panel = panels[b] === panels[c] ? panels[b] : panels[a]
    indices[i] = vertex(a, panel)
    indices[i + 1] = vertex(b, panel)
    indices[i + 2] = vertex(c, panel)
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  geometry.setAttribute('normal', new T.Float32BufferAttribute(n, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  return geometry
}

export function costumeMaterial(group, compact) {
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.69,
    metalness: 0.12,
    side: T.DoubleSide
  })
  if (!inWorker && typeof Image === 'undefined') return material
  const loader = courseTextures(group)
  // Start with the base dyes while the small surface sheets stream in.
  // An incomplete or failed fetch must never make the cast black.
  const load = (part, ready) =>
    loader.load('/people/armour-' + part + '.webp', map => {
      ready(map)
      material.needsUpdate = true
    })
  load('dye', map => {
    map.colorSpace = T.SRGBColorSpace
    material.map = map
    material.color.setScalar(1.23)
  })
  load('orm', map => {
    material.roughnessMap = material.metalnessMap = map
    material.roughness = material.metalness = 1
  })
  if (!compact)
    load('relief', map => {
      material.normalMap = map
      material.normalScale.setScalar(0.83)
    })
  return material
}
