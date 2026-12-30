import * as T from 'three'
import { uploadPrefix } from './wet-buffer.js'

const { sin, cos } = Math
const alpha = x => Math.min(1, Math.max(0, x))

// Keep dust, steam and both eruption layers on one shader. Most of
// the spatter atlas is clear. Skip those blends after the vertex fade,
// with a cutoff at the smallest normal half-float to keep fine wisps.
export function cloudMaterial(map) {
  return new T.MeshBasicMaterial({
    map,
    vertexColors: true,
    transparent: true,
    alphaTest: 1 / 16384,
    depthWrite: false
  })
}

// Reuse four turbulent shapes from the Caldera dust atlas. Each layer
// has its own size, colour, opacity and spin in the camera plane.
export function cloudSheet(group, name, capacity, material) {
  const geometry = new T.BufferGeometry()
  const dynamic = (name, size) => {
    const attr = new T.BufferAttribute(new Float32Array(capacity * 4 * size), size)
    attr.setUsage(T.StreamDrawUsage)
    geometry.setAttribute(name, attr)
    return attr
  }
  const positions = dynamic('position', 3),
    colors = dynamic('color', 4)
  const uv = dynamic('uv', 2),
    indices = new Uint16Array(capacity * 6)
  for (let i = 0; i < capacity; i++) {
    const k = 4 * i
    indices.set([k, k + 1, k + 2, k, k + 2, k + 3], i * 6)
  }
  geometry.setIndex(new T.BufferAttribute(indices, 1))
  geometry.setDrawRange(0, 0)
  const mesh = new T.Mesh(geometry, material)
  mesh.name = name
  mesh.visible = false
  mesh.frustumCulled = false
  group.add(mesh)
  const upload = uploadPrefix(positions, colors, uv)
  let cursor, eye, rightX, rightY, rightZ, upX, upY, upZ, backX, backY, backZ, lens
  function distance(x, z) {
    const dx = x - eye.x,
      dz = z - eye.z
    return dx * dx + dz * dz
  }
  function puff(variant, x, y, z, width, height, roll, r, g, b, a) {
    if (cursor === capacity || a <= 0.002) return
    const dx = eye.x - x,
      dy = eye.y - y,
      dz = eye.z - z
    const range = dx * dx + dy * dy + dz * dz
    const fade = a * alpha((range - 22) * 0.004)
    if (fade < 0.001) return
    // Each corner is at the same depth in the lens. Reject a whole
    // puff before rotating or uploading it, including on off-axis views.
    if (lens) {
      const depth = dx * backX + dy * backY + dz * backZ
      if (depth <= 0) return
      const margin = width + height
      const across = dx * rightX + dy * rightY + dz * rightZ
      if (Math.abs(across * lens[0] + depth * lens[8]) > depth + margin * lens[0]) return
      const above = dx * upX + dy * upY + dz * upZ
      if (Math.abs(above * lens[5] + depth * lens[9]) > depth + margin * lens[5]) return
    }
    // Leave two texels of filtering room inside the atlas's ten
    // transparent outer rows. Trim geometry and UVs together.
    const inset = variant === null ? 0 : 8 / 512
    if (inset) {
      width *= 1 - 4 * inset
      height *= 1 - 4 * inset
    }
    const c = cos(roll),
      s = sin(roll)
    const ux = width * (rightX * c + upX * s),
      uy = width * (rightY * c + upY * s),
      uz = width * (rightZ * c + upZ * s)
    const vx = height * (upX * c - rightX * s),
      vy = height * (upY * c - rightY * s),
      vz = height * (upZ * c - rightZ * s)
    const k = cursor++ * 4
    // A puff keeps its shape when another source enters or leaves range.
    const size = variant === null ? 1 : 0.5 - 2 * inset
    const u = variant === null ? 0 : (variant % 2) * 0.5 + inset,
      v = variant === null ? 0 : ((variant >> 1) % 2) * 0.5 + inset
    uv.setXY(k, u, v)
    uv.setXY(k + 1, u + size, v)
    uv.setXY(k + 2, u + size, v + size)
    uv.setXY(k + 3, u, v + size)
    positions.setXYZ(k, x - ux - vx, y - uy - vy, z - uz - vz)
    positions.setXYZ(k + 1, x + ux - vx, y + uy - vy, z + uz - vz)
    positions.setXYZ(k + 2, x + ux + vx, y + uy + vy, z + uz + vz)
    positions.setXYZ(k + 3, x - ux + vx, y - uy + vy, z - uz + vz)
    for (let i = k; i < k + 4; i++) colors.setXYZW(i, r, g, b, fade)
  }
  function begin(camera) {
    if (!camera) {
      mesh.visible = false
      return false
    }
    eye = camera.position
    const e = camera.matrixWorld.elements
    rightX = e[0]
    rightY = e[1]
    rightZ = e[2]
    upX = e[4]
    upY = e[5]
    upZ = e[6]
    backX = e[8]
    backY = e[9]
    backZ = e[10]
    lens = camera.isPerspectiveCamera && camera.projectionMatrix.elements
    cursor = 0
    return true
  }
  function finish() {
    mesh.visible = cursor > 0
    geometry.setDrawRange(0, cursor * 6)
    if (cursor) upload(cursor * 4)
  }
  return { mesh, begin, distance, puff, finish }
}
