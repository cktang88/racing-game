import * as T from 'three'
import { SPIRE_SUN } from './daylight.js'
import { randomSource } from './lido-batch.js'

const { floor, hypot, min, max } = Math
const [sx, sy, sz] = SPIRE_SUN
const span = hypot(sx, sz)
const x = sx / span,
  z = sz / span,
  slope = sy / span

// The two axes are perpendicular to the sun. A gap in the crown throws
// one continuous shape across the raised bank and both lanes of the fork.
// Shear the grid to follow the climbing road, keeping a dark border.
const left = 172,
  base = -23,
  width = 336,
  height = 80,
  shear = 0.23

function sample(a, stride, u, v) {
  const i = floor(u),
    j = floor(v),
    k = i + j * stride
  const s = u - i,
    t = v - j
  return ((1 - s) * a[k] + s * a[k + 1]) * (1 - t) + ((1 - s) * a[k + stride] + s * a[k + stride + 1]) * t
}

export function* sunflecks(group, light, compact) {
  // Project the receiving surfaces onto a metre grid. For overlapping
  // receivers use the one furthest from the sun so a trunk in between
  // still shades the road. Query the same depth field as the airborne rays.
  const layers = group.children.filter(
    m =>
      m.material?.userData?.deck === 'gravel' ||
      m.material?.userData?.deck === 'forest' ||
      m.material?.name === 'Forest ruts' ||
      m.name === 'Spire · redwood duff'
  )
  const depth = new Float32Array(width * height).fill(Infinity)
  for (const mesh of layers) {
    const { position } = mesh.geometry.attributes
    const uv = new Float32Array(position.count * 2)
    // The duff shares its buffer with the rest of the mountain. Only
    // include its indexed triangles, never a crossing high above us.
    const used = new Uint8Array(position.count)
    const indices = mesh.geometry.index.array
    for (let n = 0; n < indices.length; n++) {
      if (n % 4800 === 0) yield
      const i = indices[n]
      if (used[i]) continue
      used[i] = 1
      const px = position.getX(i),
        py = position.getY(i),
        pz = position.getZ(i)
      const d = px * x + pz * z
      const u = pz * x - px * z - left,
        v = py - d * slope - base - shear * u
      uv[2 * i] = u / width
      uv[2 * i + 1] = v / height
      if (v < 0 || u < 0 || u >= width || v >= height) continue
      const lo = max(1, floor(u) - 3),
        hi = min(width - 2, floor(u) + 4)
      for (let j = max(1, floor(v) - 2); j <= min(height - 2, floor(v) + 3); j++) {
        for (let k = j * width + lo; k <= j * width + hi; k++) if (d < depth[k]) depth[k] = d
      }
    }
    mesh.geometry.setAttribute('uv2', new T.BufferAttribute(uv, 2))
  }
  const exposure = new Float32Array(depth.length)
  for (let k = 0; k < depth.length; k++) {
    if (k % 8192 === 0) yield
    const d = depth[k]
    if (d === Infinity) continue
    const u = (k % width) + left,
      v = floor(k / width) + base + (k % width) * shear
    exposure[k] = 1 - light.cover(d * x - u * z, v + d * slope, d * z + u * x)
  }
  yield

  // Small gaps between sprays of needles are below the shadow grid's
  // resolution. Break up the light at three scales in the same projection,
  // never add light where the cliff or a solid crown cuts it off.
  const seed = randomSource(28413)
  const fringe = Float32Array.from({ length: 128 * 128 }, () => seed() - 0.5)
  for (let i = 0; i < 128; i++) {
    fringe[i * 128 + 127] = fringe[i * 128]
    fringe[127 * 128 + i] = fringe[i]
  }
  const noise = (u, v) => sample(fringe, 128, u % 127, v % 127)
  function opening(u, y, sky) {
    const leaf =
      0.79 * noise(0.53 * u + 0.43 * y, 1.91 * y + 0.1 * u) +
      1.65 * noise(1.41 * u + 1.16 * y, 3.1 * y + 0.46 * u) +
      1.37 * noise(3.17 * u + 2.17 * y, 6.12 * y + 0.08 * u)
    return sky * T.MathUtils.smoothstep(sky + leaf, 0.64, 1.31)
  }
  const nx = compact ? 2 : 4,
    ny = nx * 2
  const w = width * nx,
    h = height * ny
  const data = new Uint8Array(w * h * 4)
  // Only visit texels next to a clear line of sight.
  for (let row = 1; row < height - 1; row++) {
    yield
    for (let col = 1; col < width - 1; col++) {
      const k = row * width + col
      if (!(exposure[k] + exposure[k + 1] + exposure[k + width] + exposure[k + width + 1])) continue
      for (let j = row * ny; j < (row + 1) * ny; j++) {
        const v = (j + 0.5) / ny
        for (let i = col * nx; i < (col + 1) * nx; i++) {
          const u = (i + 0.5) / nx
          const sky = sample(exposure, width, u, v)
          if (sky < 0.04) continue
          const y = v + shear * u
          const flux = 255 * opening(u, y, sky)
          const p = 4 * (i + j * w)
          data[p] = flux
          data[p + 1] = 0.71 * flux
          data[p + 2] = 0.43 * flux
          data[p + 3] = 255
        }
      }
    }
  }
  const texture = new T.DataTexture(data, w, h)
  texture.channel = 2
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  for (const { material } of layers) {
    material.lightMap = texture
    // Compact Lambert gravel omits the normal and occlusion scans.
    // Match the exposed grains to the darker, rough full-detail deck.
    material.lightMapIntensity = material.isMeshLambertMaterial ? 2.25 : 3.75
  }

  // A gap can pass well above the road. Use the same needle pattern
  // there, testing the depth of the air sample instead of the ground.
  return (px, py, pz) => {
    const u = pz * x - px * z - left
    const y = py - (px * x + pz * z) * slope - base
    const v = y - shear * u
    if (v < 0 || u < 0 || u >= width || v >= height) return 0
    return opening(u, y, 1 - light.cover(px, py, pz))
  }
}

// Backlit foliage picks up the warmth of the same gaps. Work on the
// existing vertex colours so the fronds need no extra texture samples.
export function* frondLight(group, fern) {
  const { image } = group.getObjectByName('Spire · redwood duff').material.lightMap
  for (const mesh of group.children) {
    if (mesh.material !== fern) continue
    const { position, color } = mesh.geometry.attributes
    const pos = position.array,
      rgb = color.array
    for (let i = 0; i < pos.length; i += 3) {
      if (i % 30000 === 0) yield
      const d = pos[i] * x + pos[i + 2] * z
      const u = pos[i + 2] * x - pos[i] * z - left
      const v = pos[i + 1] - d * slope - base - shear * u
      if (v < 0 || u < 0 || u >= width || v >= height) continue
      const pixel = floor((u * image.width) / width) + image.width * floor((v * image.height) / height)
      const light = image.data[4 * pixel] / 255
      if (light === 0) continue
      rgb[i] = min(255, rgb[i] * (1 + 2.41 * light))
      rgb[i + 1] = min(255, rgb[i + 1] * (1 + 1.22 * light))
      rgb[i + 2] = min(255, rgb[i + 2] * (1 + 0.4 * light))
    }
  }
}
