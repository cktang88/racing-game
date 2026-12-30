import * as T from 'three'
import { uploadPrefix } from './wet-buffer.js'

const { sin, cos, abs, min, max } = Math
const { smoothstep } = T.MathUtils

// Cut the reflection into the lit faces of the existing moving ripples.
// A standard alpha texture keeps the pass identical on both backends.
function streaks(chart) {
  const { width, height, data } = chart.image
  const pixels = new Uint8Array(data.length).fill(255)
  for (let i = 0; i < data.length; i += 4) {
    const edge = 0.39 * data[i] + 0.41 * data[i + 2] + 0.2 * data[i + 3]
    const light = smoothstep(edge, 112, 152)
    pixels[i] = pixels[i + 1] = pixels[i + 2] = 41 + 214 * light
    pixels[i + 3] = 109 + 146 * light
  }
  const map = new T.DataTexture(pixels, width, height)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.generateMipmaps = true
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.needsUpdate = true
  return map
}

// Forward station, distance from centre, foam width, strength.
const wave = [
  [10, 0, 0.05, 0],
  [9.24, 0.42, 0.4, 0.74],
  [8.4, 0.79, 1, 0.99],
  [7.5, 1.09, 1.49, 1],
  [6.14, 1.61, 1.76, 0.91],
  [4.81, 1.93, 2.03, 0.84],
  [3.43, 2.2, 1.82, 0.67],
  [0.08, 2.38, 1.1, 0.34],
  [-3.4, 2.44, 0.86, 0.17],
  [-6, 2.38, 0.83, 0.34],
  [-8, 2.04, 0.78, 0.64],
  [-9, 1.54, 1.04, 0.81]
]
const ages = [0.44, 1, 1.85, 2.9, 4.4, 6.3, 8.4]
const rows = 8

export function harbourWater(group, boats, wind, chart) {
  const geometry = new T.BufferGeometry()
  let capacity = 0
  for (const boat of boats) {
    const points = boat.rail?.length ?? boat.waterline
    if (!boat.rail) capacity += 6 * (wave.length + ages.length)
    capacity += rows * points
  }
  function attribute(key, size) {
    const a = new T.BufferAttribute(new Float32Array(size * capacity), size)
    geometry.setAttribute(key, a.setUsage(T.DynamicDrawUsage))
    return a
  }
  const position = attribute('position', 3)
  const color = attribute('color', 4)
  const uv = attribute('uv', 2)
  const faces = new T.BufferAttribute(new Uint16Array(6 * capacity), 1)
  geometry.setIndex(faces.setUsage(T.DynamicDrawUsage))
  const vertices = uploadPrefix(position, color, uv)
  const triangles = uploadPrefix(faces)
  const material = new T.MeshBasicMaterial({
    map: streaks(chart),
    vertexColors: true,
    transparent: true,
    side: T.DoubleSide,
    forceSinglePass: true,
    depthWrite: false
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'Costa · Waterline'
  mesh.renderOrder = -3
  mesh.visible = false
  mesh.frustumCulled = false
  group.add(mesh)
  const point = new T.Vector3()
  const frustum = new T.Frustum()
  const view = new T.Matrix4()
  const sphere = new T.Sphere()
  let count, used, eye, time, fade

  function put(x, z, r, g, b, a, y = 0.006) {
    position.setXYZ(count, x, y, z)
    color.setXYZW(count, r, g, b, a * fade)
    const u = x * wind[0] + z * wind[1] - 1.36 * time
    const v = z * wind[0] - x * wind[1] + 0.14 * time
    uv.setXY(count++, u / 14, v / 12)
  }

  function join(n) {
    for (let i = count - n; i < count - 1; i++) {
      faces.array[used++] = i - n
      faces.array[used++] = i - n + 1
      faces.array[used++] = i
      faces.array[used++] = i
      faces.array[used++] = i - n + 1
      faces.array[used++] = i + 1
    }
  }

  // A reflected point h above sea level meets the water h/(eye.y+h)
  // of the way towards the observer. Only the near rail casts a strip.
  // Taper the higher image into streaks as the surface roughens.
  function mirror(boat) {
    const { rail, x, z, scale } = boat
    const length = rail?.length ?? boat.waterline
    const depth = (scale * (rail ? 4.8 : 1.55)) / max(0.1, eye.y)
    const side = boat.mesh?.scale.z < 0 ? -1 : 1
    const c = cos(boat.heading),
      s = sin(boat.heading)
    const dx = x - eye.x,
      dz = z - eye.z
    const run = abs(c * dz - s * dx)
    const beam = abs(c * dx + s * dz)
    const span = scale * (rail ? 51 * run + 8.5 * beam : 9.5 * run + 2.15 * beam)
    let a, b, px, pz, flicker
    function reflect(h, width, r, g, blue, opacity) {
      const t = 1 / (1 + depth * h)
      const u = x + (a - x) * width + h * flicker * 0.26
      const v = z + (b - z) * width - h * flicker * 0.17
      put(eye.x + (u - eye.x) * t, eye.z + (v - eye.z) * t, r, g, blue, opacity)
    }
    for (let i = 0; i < length; i++) {
      if (rail) point.fromArray(rail[i])
      else point.fromBufferAttribute(boat.mesh.geometry.attributes.position, i).applyMatrix4(boat.mesh.matrix)
      a = point.x
      b = point.z
      const offset = abs((a - x) * dz - (b - z) * dx)
      const edge = 1 - smoothstep(offset / max(1, span), 0.62, 1)
      flicker = sin(a * 1.13 + b * 0.47 - 1.9 * time)
      reflect(0, 1, 0.001, 0.012, 0.024, 1)
      reflect(0.21, 1, 0.003, 0.025, 0.041, 1)
      reflect(0.48, 0.99, 0.009, 0.055, 0.084, 0.75)
      reflect(0.76, 0.98, 0.36, 0.58, 0.69, edge * (0.4 + 0.26 * flicker))
      reflect(1.06, 0.93, 0.04, 0.11, 0.18, 0.21 * edge)
      reflect(1.49, 0.81, 0.56, 0.84, 0.94, edge * (0.26 - 0.22 * flicker))
      reflect(2.14, 0.68, 0.79, 0.91, 0.89, edge * (0.17 + 0.14 * flicker))
      reflect(rail ? 3.6 : 4.7, 0.32, 0.87, 0.89, 0.85, 0)
      if (i && side * ((a - px) * (eye.z - pz) - (b - pz) * (eye.x - px)) > 0) join(rows)
      px = a
      pz = b
    }
  }

  function wake(boat, side) {
    const { x, z, scale, speed, heading, radius, turn } = boat
    const c = cos(heading),
      s = sin(heading)
    const strength = min(1, speed * 0.26)
    let first = true
    function foam(cx, cz, vx, vz, width, alpha, lift) {
      const burst = 0.83 + 0.17 * sin(1.52 * cx - cz - time * 2.4)
      const r = width * scale * burst
      put(cx - vx * r * 0.54, cz - vz * r * 0.54, 0.062, 0.26, 0.32, 0)
      put(cx, cz, 1.46, 1.87, 1.98, alpha * strength * burst, 0.017 + lift * burst)
      put(cx + vx * r, cz + vz * r, 0.32, 0.71, 0.82, 0)
      if (!first) join(3)
      first = false
    }
    for (const [d, r, width, alpha] of wave) {
      const cx = x + (d * c - side * r * s) * scale
      const cz = z + (d * s + side * r * c) * scale
      foam(cx, cz, -side * s, side * c, width, alpha, (d > 4 ? 0.49 : 0.14) * alpha)
    }
    // Sample the actual earlier stern positions. A fading wake stays
    // on the curve after a tack, including when seeking through a replay.
    const now = boat.station(time)
    for (const age of ages) {
      const delta = boat.station(time - age) - now
      const u = cos(heading + delta),
        v = sin(heading + delta)
      const dx = (v - s) * Math.sign(turn) * radius
      const dz = (c - u) * Math.sign(turn) * radius
      const spread = side * (1.54 * scale + age * 0.91)
      const cx = x + dx - 9 * scale * u - spread * v
      const cz = z + dz - 9 * scale * v + spread * u
      const alpha = 0.79 * (1 - age / ages.at(-1)) ** 1.5
      foam(cx, cz, -side * v, side * u, 1.04 + age * 0.68, alpha, 0.14 * alpha)
    }
  }

  return function update(t, camera, live) {
    mesh.visible = false
    if (!camera) return
    count = used = 0
    eye = camera.position
    time = t
    if (camera.isPerspectiveCamera) {
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      frustum.setFromProjectionMatrix(view, camera.coordinateSystem, camera.reversedDepth)
    }
    for (const boat of boats) {
      if (boat.mesh && !boat.mesh.visible) continue
      const d = point.set(boat.x, 0, boat.z).distanceTo(eye)
      const range = boat.rail ? 315 : 244
      if (d > range) continue
      if (camera.isPerspectiveCamera && !frustum.intersectsSphere(sphere.set(point, boat.rail ? 64 : 47)))
        continue
      fade = (1 - smoothstep(d, range * 0.66, range)) * smoothstep(eye.y, 0.012 * d, 0.06 * d)
      mirror(boat)
      if (live && !boat.rail) {
        wake(boat, -1)
        wake(boat, 1)
      }
    }
    if (!used) return
    geometry.setDrawRange(0, used)
    vertices(count)
    triangles(used)
    mesh.visible = true
  }
}
