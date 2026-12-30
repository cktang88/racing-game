import { finishBuild } from './build-steps.js'
import * as T from 'three'
import { CUT_WIDTH } from '../shared/track.js'
import { CALDERA_SUN } from './daylight.js'
import { bakeDeckSteps } from './deck-shade.js'
import { wearAtlas } from './wear.js'
const { abs, min, max, ceil, round, sin, cos } = Math
const clamp = x => max(0, min(1, x))
const cliffs = new Set(['rock', 'fault', 'basalt', 'tube'])

// Project the cliffs onto the basin along the stage sun (-32,24,-28).
// A small CPU depth buffer is sufficient for the broad colour of bounced
// light under the outcrops. Dispose it before the first rendered frame.
// The moving shadow map still handles close bridge and arch silhouettes.
export function groundLight(tiles, batch, track) {
  return finishBuild(groundLightSteps(tiles, batch, track))
}

export function* groundLightSteps(tiles, batch, track, group, ink) {
  const size = 1088
  const depth = new Float32Array(size * size).fill(-100)
  const [sx, sy, sz] = CALDERA_SUN
  const projectX = (x, y) => 0.86 * (x - (sx / sy) * y + 452)
  const projectZ = (z, y) => 0.86 * (z - (sz / sy) * y + 500)
  for (const { label, cast, mesh } of tiles.values()) {
    yield
    if (!cast && !cliffs.has(label)) continue
    const p = mesh.positions,
      ix = mesh.indices
    for (let i = 0; i < mesh.used; i += 3) {
      const a = 3 * ix[i],
        b = 3 * ix[i + 1],
        c = 3 * ix[i + 2]
      const h = p[a + 1],
        hu = p[b + 1],
        hv = p[c + 1]
      const x = projectX(p[a], h),
        z = projectZ(p[a + 2], h)
      const xu = projectX(p[b], hu),
        zu = projectZ(p[b + 2], hu)
      const xv = projectX(p[c], hv),
        zv = projectZ(p[c + 2], hv)
      const ux = xu - x,
        uz = zu - z,
        vx = xv - x,
        vz = zv - z
      const det = ux * vz - uz * vx
      if (abs(det) < 0.2) continue
      const x0 = Math.max(0, Math.ceil(Math.min(x, xu, xv)))
      const x1 = Math.min(size - 1, Math.max(x, xu, xv))
      const z0 = Math.max(0, Math.ceil(Math.min(z, zu, zv)))
      const z1 = Math.min(size - 1, Math.max(z, zu, zv))
      for (let j = z0; j <= z1; j++) {
        for (let k = x0; k <= x1; k++) {
          const u = ((k - x) * vz - (j - z) * vx) / det
          const v = ((j - z) * ux - (k - x) * uz) / det
          if (u >= 0 && v >= 0 && u + v <= 1) {
            const pos = k + size * j
            depth[pos] = Math.max(depth[pos], h + (hu - h) * u + (hv - h) * v)
          }
        }
      }
    }
  }
  // Low-pass in light space. A slight bias prevents the steep sandstone
  // walls from shadowing themselves across a single coarse texel.
  function cover(x, y, z) {
    const u = round(projectX(x, y)),
      v = round(projectZ(z, y))
    if (u < 1 || u >= size - 1 || v < 1 || v >= size - 1) return 0
    const k = u + v * size,
      d = y + 1.95
    const center = clamp((depth[k] - d) * 0.28)
    let occluded = center * 3
    for (let j = k - size; j <= k + size; j += size) {
      occluded +=
        clamp((depth[j - 1] - d) * 0.28) + clamp((depth[j] - d) * 0.28) + clamp((depth[j + 1] - d) * 0.28)
    }
    return occluded / 12
  }
  for (const { label, mesh } of tiles.values()) {
    yield
    if (
      label === 'incandescent' ||
      label === 'current' ||
      label === 'earth' ||
      label === 'print' ||
      label === 'glow' ||
      label === 'bulbs'
    )
      continue
    const p = mesh.positions,
      c = mesh.colors
    const foliage = label === 'brush'
    for (let i = 0; i < mesh.count * 3; i += 3) {
      const shade = cover(p[i], p[i + 1], p[i + 2])
      if (!shade) continue
      c[i] *= 1 - 0.62 * shade
      c[i + 1] *= 1 - 0.43 * shade
      c[i + 2] *= 1 + (foliage ? -0.19 : 0.28) * shade
    }
  }

  if (group?.bakeDeckShade) {
    // The tunnel already has a darkened deck. Recover its exact
    // distance interval on the shortcut, separate from the surface road.
    const { strips, length } = wearAtlas(track)
    const entry = (strips[1].origin + 309) / length
    const exit = (strips[1].origin + 392) / length
    yield* bakeDeckSteps(group, ink.color, ink.opacity, (x, y, z, v) => {
      const amount = cover(x, y, z) * (v > entry && v < exit ? 0.31 : 1)
      // Match the texel centres of the linear 64-step penumbra.
      return clamp((amount * 64 - 0.5) / 63)
    })
    return
  }

  // Keep the shade continuous across the forks with an independent
  // depth-tested sheet. Only allocate rows touching a projected shadow.
  function* sweep(start, end, route) {
    const steps = ceil((end - start) / 1.35),
      across = route ? 5 : 12
    let last,
      previous,
      covered = false,
      previousMesh
    for (let i = 0; i <= steps; i++) {
      if (i % 128 === 0) yield
      const s = start + ((end - start) * i) / steps
      const p = track.sample(s, 0, route),
        u = cos(p.heading),
        v = sin(p.heading)
      const left = route ? -CUT_WIDTH : -track.edge(s, -1),
        right = route ? CUT_WIDTH : track.edge(s, 1)
      const row = []
      let dark = false
      for (let j = 0; j <= across; j++) {
        const lateral = left + ((right - left) * j) / across
        const x = p.x + u * lateral,
          y = p.y + 0.011,
          z = p.z + v * lateral
        const interior = route === 1 && s > 309 && s < 392
        const mask = cover(x, y, z) * (interior ? 0.31 : 1)
        dark ||= mask > 0.001
        row.push({ point: [x, y, z], mask })
      }
      if (i && (covered || dark)) {
        const m = batch('umbra', p.x, p.z)
        const put = q => m.vertex(q.point, 0xffffff, 1, q.mask, 0.5)
        if (m !== previousMesh || !last) last = previous.map(put)
        const next = row.map(put)
        m.join(last, next)
        previousMesh = m
        last = next
      } else last = null
      covered = dark
      previous = row
    }
  }
  yield* sweep(0, track.length, 0)
  for (const cut of track.cuts) yield* sweep(cut.start, cut.end, cut.route)
}

export function penumbra() {
  const a = new Uint8Array(64 * 4).fill(255)
  for (let i = 0; i < 64; i++) a[i * 4 + 3] = round((255 * i) / 63)
  const map = new T.DataTexture(a, 64, 1)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return new T.MeshBasicMaterial({
    map,
    color: 0x100d21,
    opacity: 0.46,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  })
}
