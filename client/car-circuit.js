import { BufferGeometry, MathUtils } from 'three'
import { circuitFloor } from './car-circuit-floor.js'
import { liveryTrim } from './livery-trim.js'

// Keep the tyre shoulders, splitters, lamps and plate at their street
// positions. Only the tall glasshouses give up headroom. The last few
// centimetres move rigidly so that roof gutters retain their thickness.
export const circuitDrop = model => (model === 'estate' ? 0.092 : model === 'volt' ? 0.076 : 0)
const sill = 1.044,
  header = 1.402
export const circuitHeight = (model, y) => y - circuitDrop(model) * MathUtils.smoothstep(y, sill, header)

function lowerRoof(model, p, n) {
  let position, normal
  const drop = circuitDrop(model)
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    if (y <= sill) continue
    position ??= p.clone()
    normal ??= n.clone()
    position.setY(i, circuitHeight(model, y))
    if (y >= header) continue
    // Apply the inverse transpose of the local vertical scale. Retain
    // welded seam normals and the direction of the specular highlight.
    const t = (y - sill) / (header - sill)
    const dy = 1 - (6 * drop * t * (1 - t)) / (header - sill)
    const x = n.getX(i),
      b = n.getY(i) / dy,
      z = n.getZ(i)
    const k = 1 / (Math.hypot(x, b, z) || 1)
    normal.setXYZ(i, x * k, b * k, z * k)
  }
  return position ? { position, normal } : null
}

const shells = new WeakMap()
export function circuitBody(model, source) {
  if (!circuitDrop(model)) return source
  if (shells.has(source)) return shells.get(source)
  const altered = new Map()
  function panel(original, name) {
    const { position, normal } = original.attributes
    if (!altered.has(position)) altered.set(position, lowerRoof(model, position, normal))
    const changed = altered.get(position)
    // The wagon carries its brake strip on the lowered wing. Give the
    // lamp batch its own identity even though the tail lenses stay put.
    if (!changed && name !== 'lamp') return original
    const part = new BufferGeometry()
    for (const [k, a] of Object.entries(original.attributes)) part.setAttribute(k, changed?.[k] ?? a)
    part.setIndex(original.index)
    part.setDrawRange(original.drawRange.start, original.drawRange.count)
    part.userData = original.userData
    return part
  }
  const body = new Map()
  for (const [name, g] of source.body) body.set(name, panel(g, name))
  const data = { ...source, body, stripes: panel(source.stripes) }
  shells.set(source, data)
  return data
}

const floors = new Map()
export function circuitKit(Panels, model, detailed) {
  const wide = model === 'estate' || model === 'volt' || model === 'prototype'
  const deepNose = model === 'touring' || model === 'drag'
  const key = [wide, deepNose, detailed].join('/')
  if (!floors.has(key)) {
    const m = new Panels()
    m.outlines = []
    for (const sign of [-1, 1]) circuitFloor(m, sign, detailed, wide, deepNose)
    const parts = m.geometry()
    for (const [kind, part] of parts) part.name = 'Circuit ' + kind
    parts.get('trim').userData.outlines = m.outlines
    floors.set(key, parts)
  }
  return floors.get(key)
}

// The car owns this paint variant, just like a set of repainted wheels.
// Never key the shared floor cache by user colours.
export function matchCircuitKit(parts, livery, ink, finishes) {
  const floor = liveryTrim[livery]?.floor
  if (!floor) return parts
  const base = parts.get('trim')
  const kit = base.clone()
  const color = kit.attributes.color
  for (const [start, end, field] of base.userData.outlines) {
    if (floor === 'clip' && field !== 'clip') continue
    if (field === 'outlet' && floor !== 'outlet') continue
    for (let i = start; i < end; i++) color.setXYZ(i, ink.r, ink.g, ink.b)
  }
  finishes.set(base, kit)
  return new Map(parts).set('trim', kit)
}
