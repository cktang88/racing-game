import * as T from 'three'
import { uploadPrefix } from './wet-buffer.js'

// A flight is specified by its two measured contacts and its duration.
// The midpoint rises g·t²/8 above the chord even if the slope falls away.
export function arc(out, from, to, elapsed, duration) {
  out.lerpVectors(from, to, elapsed / duration)
  out.y += 4.905 * elapsed * (duration - elapsed)
  return out
}

// A tilted parting plane, a split corner and smaller planes where the
// edges have spalled. Displace coincident vertices together across UV
// seams. Keep a separate colour per face for the freshly exposed stone.
function slab(detail) {
  const n = detail ? 3 : 1
  const geo = new T.BoxGeometry(2, 2, 2, n, n, n).toNonIndexed()
  const { position: p, uv } = geo.attributes
  const tint = new T.BufferAttribute(new Float32Array(p.count * 3), 3)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const edge = Math.max(0, Math.abs(x) + Math.abs(y) + Math.abs(z) - 1.91)
    const breakage = Math.max(0, 0.72 * x + 0.47 * y - 0.46 * z - 0.75)
    const r = 1 - edge * (0.19 + 0.065 * Math.sin(3 * x + 5 * y - 7 * z))
    p.setXYZ(
      i,
      r * x + 0.18 * y - 0.55 * breakage,
      r * y - 0.23 * breakage,
      r * z + 0.26 * breakage + 0.12 * x
    )
    uv.setXY(i, 0.39 * uv.getX(i) + 0.15, 0.39 * uv.getY(i) + 0.49)
    const fresh = breakage * 1.5 + 0.22 * edge
    tint.setXYZ(i, 1 + fresh, 1 + 0.92 * fresh, 1 + 0.85 * fresh)
  }
  geo.computeVertexNormals()
  geo.setAttribute('color', tint)
  return geo
}

// Two draw calls including gravel. Instance order is independent of
// frame rate and camera cuts. Only upload the visible prefix of each.
export function fallingStone(group, name, material, slabs, chips, blocks = slab(true)) {
  const pose = new T.Object3D()
  function pool(count, detail) {
    const mesh = new T.InstancedMesh(detail ? blocks : slab(false), material, count)
    mesh.name = name + (detail ? ' · slabs' : ' · chips')
    mesh.visible = mesh.frustumCulled = false
    mesh.receiveShadow = true
    mesh.castShadow = detail
    mesh.setColorAt(0, new T.Color())
    mesh.instanceColor.setUsage(T.StreamDrawUsage)
    mesh.instanceMatrix.setUsage(T.StreamDrawUsage)
    group.add(mesh)
    return { mesh, upload: uploadPrefix(mesh.instanceMatrix, mesh.instanceColor) }
  }
  const big = pool(slabs, true),
    small = pool(chips, false)
  const pools = [big, small]
  function reset() {
    for (const { mesh } of pools) {
      mesh.visible = false
      mesh.count = 0
    }
  }
  function add(large, colour) {
    const { mesh } = large ? big : small
    pose.updateMatrix()
    mesh.setMatrixAt(mesh.count, pose.matrix)
    mesh.setColorAt(mesh.count++, colour)
  }
  function finish() {
    for (const { mesh, upload } of pools) {
      if (mesh.count > 0) {
        upload(mesh.count)
        mesh.visible = true
      }
    }
  }
  return { pose, reset, add, finish }
}
