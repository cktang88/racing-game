import { BufferGeometry, Float32BufferAttribute } from 'three'

const strips = new WeakMap()

// Clip in the pane's own coordinates. Cutting both triangles of each cell
// retains the glass's diagonal, even across curved headers and A pillars.
function trim(face, axis, edge, sign) {
  const out = []
  let a = face.at(-1)
  for (const b of face) {
    const da = sign * (a[axis] - edge)
    const db = sign * (b[axis] - edge)
    if (da * db < 0) {
      const point = a.map((x, i) => x + (b[i] - x) * (da / (da - db)))
      point[axis] = edge
      out.push(point)
    }
    if (db >= 0) out.push(b)
    a = b
  }
  return out
}

export function screenStrip(modelId, canopy) {
  if (!canopy || modelId === 'formula') return null
  if (strips.has(canopy)) return strips.get(canopy)
  const p = canopy.attributes.position
  // Each half of the windscreen runs from centre to pillar, scuttle to
  // roof. Ignore lights, side glass and the hatch sharing this material.
  const rows = [[], []]
  for (let i = 0; i < p.count; i++) {
    if (p.getX(i) === 0 && p.getZ(i) < 0.2) rows[p.getX(i + 1) > 0 ? 1 : 0].push(i)
  }
  const steps = rows[0].length - 1
  if (steps < 12 || rows[1].length !== steps + 1) return null // compact traffic
  const width = rows[0][1] - rows[0][0]
  // Aster's glazing wraps down around the cockpit. Stop at the shoulder.
  const span = modelId === 'prototype' ? 0.72 : 0.96
  const top = modelId === 'prototype' ? 0.99 : 0.959
  const bottom = top - 0.15
  const points = []
  const uv = []
  const faces = []
  const shared = new Map()
  function vertex([x, y, z, t, v]) {
    const key = Math.round(t * 1e6) + ':' + Math.round(v * 1e6)
    if (!shared.has(key)) {
      shared.set(key, points.length / 3)
      points.push(x, y + 0.0016, z - 0.0006)
      // Looking at the nose from -Z, positive X is on the viewer's left.
      uv.push(0.5 - 0.5 * t, v)
    }
    return shared.get(key)
  }
  for (const [side, starts] of rows.entries()) {
    const line = j => {
      const start = starts[j]
      const half = Math.abs(p.getX(start + width - 1)) * span
      return Array.from({ length: width }, (_, i) => {
        const k = start + i
        return [p.getX(k), p.getY(k), p.getZ(k), p.getX(k) / half, (j / steps - bottom) / (top - bottom)]
      })
    }
    const sign = side ? 1 : -1
    function cut(triangle) {
      const band = trim(trim(triangle, 4, 0, 1), 4, 1, -1)
      const face = trim(band, 3, sign, -sign).map(vertex)
      if (side) face.reverse()
      for (let i = 2; i < face.length; i++) faces.push(face[0], face[i - 1], face[i])
    }
    let lower = line(Math.floor(bottom * steps))
    for (let j = Math.floor(bottom * steps) + 1; j <= Math.ceil(top * steps); j++) {
      const upper = line(j)
      for (let i = 1; i < width; i++) {
        cut([lower[i - 1], lower[i], upper[i]])
        cut([lower[i - 1], upper[i], upper[i - 1]])
      }
      lower = upper
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(points, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new Float32BufferAttribute(new Float32Array(points.length).fill(1), 3))
  g.setIndex(faces)
  g.computeVertexNormals()
  strips.set(canopy, g)
  return g
}
