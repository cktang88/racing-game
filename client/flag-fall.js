import * as T from 'three'
import { uploadPrefix } from './wet-buffer.js'
import { lapsFor } from '../shared/tuning.js'

const stations = [24, 49, 78, 105]
const { cos, sin, exp, max, min } = Math

// Fired in pairs down the run-off. Streamers trail a twisting helix behind
// their leading edge, loose foil tumbles about its long axis. Both share
// the timing bridge's unlit vertex colour program and one indexed draw.
export function flagFall(scene, track, palette) {
  // Allocate on the final lap, outside the crossing itself. A replay
  // seek or a cut to another car must work without a warm-up frame.
  let display
  return (car, time, calm) => {
    const last = track.length * (lapsFor(track, car) - 1)
    if (!display && !calm && (car?.s >= last || car?.finish != null))
      display = createDisplay(scene, track, palette)
    display?.(car, time, calm)
  }
}

function createDisplay(scene, track, { red, cool }) {
  const palette = [red, cool, 0xffc437, 0xffdf8a, 0xfbfcff].map(c => new T.Color(c))
  const rows = []
  let seed = 42911,
    vertices = 0
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (const [n, s] of stations.entries()) {
    for (const side of [-1, 1]) {
      const origin = track.sample(s, side * (track.edge(s) + 0.32))
      const placements = []
      for (let i = 0; i < 102; i++) {
        const ribbon = i < 8,
          steps = ribbon ? 12 : 1
        vertices += (steps + 1) * 2
        placements.push({
          tint: palette[i % palette.length],
          steps,
          wait: n * 0.23 + n * n * 0.01 + random() * 0.15,
          up: (ribbon ? 13 : 8) + random() * 14,
          inward: (ribbon ? 11 : 4) + random() * 14,
          depth: (random() - 0.5) * (ribbon ? 14 : 32),
          width: 0.04 + 0.043 * random(),
          length: ribbon ? 2.2 + random() * 2.6 : 0.17 + random() * 0.27,
          offset: random() * 6.28,
          roll: (i % 2 ? -1 : 1) * (9 + 10 * random())
        })
      }
      rows.push({ origin, side, placements, u: cos(origin.heading), v: sin(origin.heading) })
    }
  }
  const geometry = new T.BufferGeometry()
  const xyz = new T.BufferAttribute(new Float32Array(vertices * 3), 3).setUsage(T.DynamicDrawUsage)
  const rgb = new T.BufferAttribute(new Float32Array(vertices * 3), 3).setUsage(T.DynamicDrawUsage)
  const elements = new T.BufferAttribute(new Uint16Array(vertices * 3), 1).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position', xyz).setAttribute('color', rgb).setIndex(elements)
  const upload = uploadPrefix(xyz, rgb),
    uploadIndices = uploadPrefix(elements)
  const faces = elements.array
  const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
  mesh.name = 'Finish streamers'
  mesh.frustumCulled = mesh.visible = false
  scene.add(mesh)
  let count, indices, lastAge
  function burst(row, t) {
    const { u, v, side, origin, placements } = row
    for (const piece of placements) {
      const age = t - piece.wait
      if (age <= 0 || age >= 1.95) continue
      const { tint, steps } = piece
      // Drag limits the horizontal reach and separates each burst's crest
      // from its slow fall. Shrink flakes before they could hit the road.
      const motion = (1 - exp(-2.45 * age)) / 2.45
      const fade = min(1, age * 22, (1.95 - age) * 3)
      const roll = piece.offset + piece.roll * age
      const a = sin(roll),
        b = cos(roll)
      const across = -side * motion * piece.inward
      const depth = motion * piece.depth
      const height = 0.96 + (piece.up + 3.6) * motion - 3.6 * age
      const half = piece.width * fade
      const span = piece.length * fade
      for (let k = 0; k <= steps; k++) {
        let x, y, z, w, h, d, shade
        if (steps === 1) {
          const r = span * (k - 0.5)
          x = across + a * r
          y = height + b * r
          z = depth
          const twist = piece.offset + 0.61 * piece.roll * age
          const f = sin(twist)
          w = half * b * f
          h = -half * a * f
          d = half * cos(twist)
          shade = 0.47 + 1.73 * f * f + 2 * f ** 12
        } else {
          const part = k / steps
          const r = span * part
          const twist = roll + part * 9.4
          const f = sin(twist),
            g = cos(twist)
          x = across + side * 0.42 * r + f * 0.14 * fade
          y = height - r * 0.88
          z = depth + g * 0.18 * fade
          w = half * g
          h = side * 0.42 * w
          d = half * f
          shade = 0.49 + 2.34 * g * g
        }
        if (k) {
          faces[indices++] = count - 2
          faces[indices++] = count - 1
          faces[indices++] = count
          faces[indices++] = count
          faces[indices++] = count - 1
          faces[indices++] = count + 1
        }
        const px = origin.x + u * x - v * z,
          pz = origin.z + v * x + u * z
        const dx = u * w - v * d,
          dz = v * w + u * d,
          py = origin.y + max(0.16, y)
        xyz.setXYZ(count, px - dx, py - h, pz - dz)
        xyz.setXYZ(count + 1, px + dx, py + h, pz + dz)
        rgb.setXYZ(count, tint.r * shade, tint.g * shade, tint.b * shade)
        rgb.setXYZ(count + 1, tint.r * shade, tint.g * shade, tint.b * shade)
        count += 2
      }
    }
  }
  return (car, time, calm) => {
    mesh.visible = false
    if (calm || car?.finish == null) return
    const age = time - car.finish
    if (!(age > 0 && age < 2.88)) return
    if (age === lastAge) {
      mesh.visible = indices > 0
      return
    }
    lastAge = age
    count = indices = 0
    for (const row of rows) burst(row, age)
    if (!indices) return
    geometry.setDrawRange(0, indices)
    upload(count)
    uploadIndices(indices)
    mesh.visible = true
  }
}
