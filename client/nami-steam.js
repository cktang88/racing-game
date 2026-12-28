import * as T from 'three'
import { seeded, tau } from './nami-batch.js'

function vapour() {
  const size = 96,
    pixels = new Uint8Array(size * size * 4)
  for (let i = 0; i < size; i++)
    for (let j = 0; j < size; j++) {
      const x = ((i + 0.5) * 2) / size - 1,
        y = ((j + 0.5) * 2) / size - 1
      const dx = x + 0.17 * Math.cos(y * 6 + x * 3) + 0.09 * Math.sin(8 * x + y * 14)
      const r = Math.max(0, 1 - x * x - y * y)
      const texture =
        0.64 +
        0.15 * Math.sin(12 * dx + 8 * y) +
        0.13 * Math.cos(29 * y + 24 * dx) +
        0.08 * Math.cos(58 * x + 37 * y)
      const a = r * r * Math.exp(-3 * dx * dx) * texture
      const k = (j * size + i) * 4
      pixels[k] = pixels[k + 1] = pixels[k + 2] = 255
      pixels[k + 3] = Math.round(a * 255)
    }
  const sheet = new T.DataTexture(pixels, size, size)
  sheet.generateMipmaps = sheet.needsUpdate = true
  sheet.minFilter = T.LinearMipmapLinearFilter
  sheet.magFilter = T.LinearFilter
  return sheet
}

// Cooker steam and the taller industrial plumes share one sheet and draw.
// Each plume unrolls around a wind-blown centreline. Avoid repeated planes
// with sharp edges by fading through both ends before recycling a puff.
export function steam(group, sources) {
  const material = new T.MeshBasicMaterial({
    map: vapour(),
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    fog: false
  })
  const pieces = 9
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(), material, sources.length * pieces)
  mesh.name = 'Nami · Harbour steam'
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.visible = false
  group.add(mesh)
  const rand = seeded(83675)
  const plumes = sources.map(({ at, colour, rise, width, wind, period, reach, gain }) => ({
    p: new T.Vector3(...at),
    tint: new T.Color(colour),
    rise,
    width,
    wind,
    period,
    reach,
    gain,
    phase: rand()
  }))
  const matrix = new T.Matrix4(),
    tint = new T.Color()
  mesh.setColorAt(0, tint)
  mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  return (time, camera) => {
    if (!camera?.matrixWorld) {
      mesh.visible = false
      return
    }
    const e = camera.matrixWorld.elements
    let index = 0
    for (const a of plumes) {
      const d = camera.position.distanceToSquared(a.p)
      if (d > a.reach * a.reach) continue
      const facing = (a.p.x - e[12]) * e[8] + (a.p.y - e[13]) * e[9] + (a.p.z - e[14]) * e[10]
      if (facing > a.rise + a.width) continue
      const visibility = a.gain * Math.min(1, (1 - d / (a.reach * a.reach)) * 1.65)
      for (let j = 0; j < pieces; j++) {
        const t = (time / a.period + a.phase + j / pieces) % 1
        const curl = t * 5.37 + time * 1.4 + a.phase * tau
        const angle = 0.58 * Math.sin(curl) + j * 2.4
        const w = a.width * (0.51 + t * 1.52)
        const x = a.p.x + a.wind * t * t + w * 0.14 * Math.sin(curl * 1.31)
        const z = a.p.z + a.wind * 0.21 * t + w * 0.21 * Math.cos(curl * 0.72)
        const y = a.p.y + a.rise * t
        const u = Math.cos(angle) * w,
          v = Math.sin(angle) * w
        // Camera-facing basis, turned in the image plane.
        matrix.set(
          e[0] * u + e[4] * v,
          e[4] * u - e[0] * v,
          e[8],
          x,
          e[1] * u + e[5] * v,
          e[5] * u - e[1] * v,
          e[9],
          y,
          e[2] * u + e[6] * v,
          e[6] * u - e[2] * v,
          e[10],
          z,
          0,
          0,
          0,
          1
        )
        mesh.setMatrixAt(index, matrix)
        const opacity = visibility * Math.min(1, t * 7) * (1 - t) ** 1.36
        mesh.setColorAt(index++, tint.copy(a.tint).multiplyScalar(opacity))
      }
    }
    mesh.visible = index > 0
    if (!index) return
    mesh.count = index
    mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor.needsUpdate = true
  }
}
