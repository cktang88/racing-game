import { BufferGeometry, MathUtils } from 'three'
import { axles, mix } from './car-curves.js'

// Only the raised combination needs deeper wheel wells. Pull the return
// behind the bolt-on arches. The original positions, UVs, colours, indices
// and vertex order are shared with the unmodified car wherever possible.
function tuck(x, y, z) {
  const w = Math.abs(x),
    front = z < 0
  if (w < 0.674 || y > 0.812) return x
  const distance = Math.abs(z - axles[front ? 0 : 1])
  if (distance > 0.704) return x
  const lateral = front ? 0.44 + 0.082 * Math.min(1, distance / 0.413) : 0.485
  const height = Math.hypot(distance / lateral, Math.max(0, y - 0.246) / 0.52)
  const fade = (1 - MathUtils.smoothstep(height, 0.968, 1.291)) * (1 - MathUtils.smoothstep(y, 0.724, 0.812))
  if (!fade) return x
  const inner = front ? 0.768 + 0.046 * (1 - Math.min(1, distance / 0.391)) : 0.859
  const target = inner + (w - 0.985) * 0.22
  return Math.sign(x) * mix(w, Math.min(w, target), fade)
}

function reline(p, n, floorStart) {
  let position, normal
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const next = i >= floorStart && i < floorStart + 4 ? x * 0.92 : tuck(x, y, z)
    if (next === x) continue
    position ??= p.clone()
    normal ??= n.clone()
    position.setX(i, next)
    // Transform the hand-finished normals with the inverse transpose
    // of the local deformation. Preserve the smooth bonnet seam.
    const h = 0.001
    const dx = (tuck(x + h, y, z) - tuck(x - h, y, z)) / (2 * h)
    const dy = (tuck(x, y + h, z) - tuck(x, y - h, z)) / (2 * h)
    const dz = (tuck(x, y, z + h) - tuck(x, y, z - h)) / (2 * h)
    const a = n.getX(i),
      b = n.getY(i) * dx - a * dy,
      c = n.getZ(i) * dx - a * dz
    const k = 1 / (Math.hypot(a, b, c) || 1)
    normal.setXYZ(i, k * a, k * b, k * c)
  }
  return position ? { position, normal } : null
}

const kits = new WeakMap()
export function liftedBody(data) {
  if (kits.has(data)) return kits.get(data)
  const body = new Map()
  const panels = new Map()
  for (const [name, original] of data.body) {
    if (name === 'light' || name === 'lamp' || name === 'canopy') {
      body.set(name, original)
      continue
    }
    const { position, normal } = original.attributes
    if (!panels.has(position))
      panels.set(position, reline(position, normal, name === 'trim' ? data.floorStart : -4))
    const moved = panels.get(position)
    if (!moved) {
      body.set(name, original)
      continue
    }
    const part = new BufferGeometry()
    for (const [key, attr] of Object.entries(original.attributes)) part.setAttribute(key, moved[key] ?? attr)
    part.setIndex(original.index)
    part.setDrawRange(original.drawRange.start, original.drawRange.count)
    part.userData = original.userData
    body.set(name, part)
  }
  const result = { ...data, body }
  kits.set(data, result)
  return result
}
