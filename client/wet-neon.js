import * as T from 'three'
import { uploadPrefix } from './wet-buffer.js'
import { asphaltMask } from './wet-surface.js'

const { max, min, sqrt } = Math
const taps = [0, 0.072, 0.5, 0.928, 1]
const stride = taps.length
const capacity = 4096

// The light boxes already use UVs on one sheet. Reuse that sheet and its
// mip chain, so the reflected lettering is actually the local business.
// One mesh, no scene capture and no screen-edge dependency.
export function neonSigns(group) {
  const display = group.getObjectByName('Nami · signs')
  if (!display) return null
  const { position, uv, normal } = display.geometry.attributes
  const panels = []
  for (let i = 0; i < position.count; i += 4) {
    const x = (position.getX(i) + position.getX(i + 1)) * 0.5
    const z = (position.getZ(i) + position.getZ(i + 1)) * 0.5
    const bottom = position.getY(i)
    const top = position.getY(i + 2)
    const w = Math.hypot(position.getX(i) - x, position.getZ(i) - z)
    if (top <= bottom || w < 0.5) continue
    const u0 = uv.getX(i)
    const v0 = uv.getY(i)
    panels.push({
      x,
      z,
      w,
      bottom,
      top,
      nx: normal.getX(i),
      nz: normal.getZ(i),
      u: (uv.getX(i + 1) + u0) * 0.5,
      v: v0,
      du: ((uv.getX(i + 1) - u0) / w) * 0.5,
      dv: (uv.getY(i + 2) - v0) / (top - bottom)
    })
  }
  const geo = new T.BufferGeometry()
  function buffer(name, size) {
    const a = new T.BufferAttribute(new Float32Array(capacity * size), size).setUsage(T.DynamicDrawUsage)
    geo.setAttribute(name, a)
    return a
  }
  const pos = buffer('position', 3)
  const print = buffer('uv', 2)
  const mask = buffer('uv1', 2)
  const color = buffer('color', 4)
  const index = new T.BufferAttribute(new Uint16Array(capacity * 6), 1).setUsage(T.DynamicDrawUsage)
  const upload = uploadPrefix(pos, print, mask, color)
  const elements = uploadPrefix(index)
  geo.setIndex(index)
  const m = new T.MeshBasicMaterial({
    map: display.material.map,
    alphaMap: asphaltMask(),
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
    side: T.DoubleSide,
    fog: false,
    blending: T.AdditiveBlending
  })
  const mesh = new T.Mesh(geo, m)
  mesh.name = 'Nami · Neon on asphalt'
  mesh.renderOrder = -4
  mesh.visible = mesh.frustumCulled = false
  group.add(mesh)
  let left, right, count, n
  // Clip a cross-section in road metres against the homogeneous bounds
  // of one vertical billboard. Keep perspective division until the end.
  function inside(offset, gradient) {
    if (offset + gradient * left < 0) {
      if (offset + gradient * right < 0) return false
      left = -offset / gradient
    } else if (offset + gradient * right < 0) right = -offset / gradient
    return true
  }
  function project(p, r, intensity, link) {
    const { nx, nz, w, bottom, top } = p
    const ex = r.mx - p.x,
      ez = r.mz - p.z
    const x = r.x - p.x,
      z = r.z - p.z
    const eye = ex * nx + ez * nz
    if (eye < 0.1 || r.my >= r.y || top <= r.y) return false
    const across = ex * nz - ez * nx
    const base = x * nx + z * nz,
      slope = r.u * nx + r.v * nz
    const q = eye - base,
      dq = -slope
    left = r.l
    right = r.r
    if (!inside(base, slope) || !inside(q - 0.06, dq)) return false
    // Cast from the reflected eye through each row, intersecting the
    // sign plane. Both numerators and their shared denominator are linear
    // along a row, including through an inclined shortcut.
    const h = r.y * eye - r.my * base,
      dh = -r.my * slope
    if (!inside(h - bottom * q, dh - bottom * dq) || !inside(top * q - h, top * dq - dh)) return false
    const u = (x * nz - z * nx) * eye - across * base,
      du = (r.u * nz - r.v * nx) * eye - across * slope
    if (!inside(u + w * q, du + w * dq) || !inside(w * q - u, w * dq - du)) return false
    for (let i = 0; i < taps.length; i++) {
      const t = left + (right - left) * taps[i]
      const scale = 1 / (q + t * dq)
      const px = (u + t * du) * scale
      const py = (h + t * dh) * scale
      const dx = r.x + r.u * t,
        dz = r.z + r.v * t
      const jitter = r.wave * 0.53
      pos.setXYZ(count, dx, r.y + 0.023, dz)
      print.setXY(
        count,
        p.u + p.du * max(-w, min(w, px + jitter * 0.44)),
        p.v + p.dv * max(0, min(top - bottom, py - bottom + jitter))
      )
      mask.setXY(count, (t + r.origin) / 18 + 0.5, r.tex)
      const edge = min(
        1,
        0.08 + min(((w - Math.abs(px)) * 8) / w, (min(py - bottom, top - py) * 13) / (top - bottom))
      )
      color.setXYZW(count, 0.84, 0.91, 1, intensity * max(0, edge) * (1 - r.film * 0.8))
      if (link && i) {
        const k = count
        index.array[n++] = k - stride - 1
        index.array[n++] = k - stride
        index.array[n++] = k
        index.array[n++] = k
        index.array[n++] = k - 1
        index.array[n++] = k - stride - 1
      }
      count++
    }
    return true
  }
  return function update(rows, eye, ahead, fast) {
    count = n = 0
    if (!rows) {
      mesh.visible = false
      return
    }
    const range = fast ? 65 : 97
    for (const p of panels) {
      const x = eye.x - p.x,
        z = eye.z - p.z
      const distance = x * x + z * z
      if (distance < 0.01 || distance > range * range || x * ahead.x + z * ahead.z > 0) continue
      const d = sqrt(distance)
      const cos = (x * p.nx + z * p.nz) / d
      if (cos < 0.075) continue
      const intensity = min(1, (range - d) * 0.04) * min(1, (cos - 0.075) * 2.6) * 0.67
      let link = false
      for (const r of rows) {
        if (count + taps.length > capacity) break
        link = r.eh > 0.1 && project(p, r, intensity, link && !r.first)
      }
    }
    mesh.visible = n > 0
    if (!n) return
    geo.setDrawRange(0, n)
    upload(count)
    elements(n)
  }
}
