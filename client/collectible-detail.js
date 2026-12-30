import { BufferGeometry } from 'three'

// Coils and small turned parts are built as regular grids. Collapse alternate
// samples within each patch, keeping both UV edges, poles, caps and the
// last sector of an open arc. Engraving, decals and shaped plates stay put.
function collapse(g) {
  const p = g.parameters
  let columns,
    rows,
    cylinder = false
  switch (g.type) {
    case 'TorusGeometry':
      columns = p.tubularSegments
      rows = p.radialSegments
      break
    case 'TubeGeometry':
      columns = p.radialSegments
      rows = p.tubularSegments
      break
    case 'SphereGeometry':
      columns = p.widthSegments
      rows = p.heightSegments
      break
    case 'LatheGeometry':
      columns = p.points.length - 1
      rows = p.segments
      break
    case 'CylinderGeometry':
      if (p.radialSegments < 16) return
      cylinder = true
      columns = p.radialSegments
      rows = p.heightSegments
      break
    default:
      return
  }
  const stride = columns + 1
  const map = new Uint16Array(g.attributes.position.count)
  for (let y = 0; y <= rows; y++) {
    const row = y < rows ? y - (y & 1) : y
    for (let x = 0; x <= columns; x++) {
      const col = x < columns ? x - (x & 1) : x
      map[y * stride + x] = row * stride + col
    }
  }
  // Cylinder caps have one centre per face followed by a closed rim.
  for (let start = stride * (rows + 1); cylinder && start < map.length; start += columns + stride) {
    for (let i = 0; i < columns; i++) map[start + i] = start + i
    for (let x = 0; x <= columns; x++) map[start + columns + x] = start + columns + map[x]
  }
  return map
}

export function distanceIndices(dst, g, offset, original, start) {
  const map = collapse(g)
  if (!map) {
    for (let j = start; j < original.length; j++) dst.push(original[j])
    return
  }
  for (let j = start; j < original.length; j += 3) {
    const a = map[original[j] - offset],
      b = map[original[j + 1] - offset],
      c = map[original[j + 2] - offset]
    if (a !== b && b !== c && c !== a) dst.push(offset + a, offset + b, offset + c)
  }
}

// Both levels refer to the same vertex buffers. All copies of a pickup
// share these two index lists, even on a rematch with different lanes.
export function storeDistance(levels, full, indices) {
  if (indices.length >= full.index.count) return
  const g = new BufferGeometry()
  for (const [name, attr] of Object.entries(full.attributes)) g.setAttribute(name, attr)
  g.setIndex(indices)
  g.boundingSphere = full.boundingSphere
  levels.set(full, g)
}

export function pickupDetail(levels, object) {
  const parts = []
  object.traverse(mesh => {
    const far = levels.get(mesh.geometry)
    if (far) parts.push({ mesh, far, full: mesh.geometry })
  })
  let distant = false
  return useFar => {
    if (distant === useFar) return
    distant = useFar
    for (const { mesh, far, full } of parts) mesh.geometry = distant ? far : full
  }
}
