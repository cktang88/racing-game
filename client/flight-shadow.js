import * as T from 'three'
import { CUT_WIDTH, trackFor } from '../shared/track.js'

// Short-range sky occlusion below an airborne car. The directional sun
// still projects its own silhouette, often several lanes to the side.
// Keep this broad and soft, with no tyre contacts until the car lands.
function footprint() {
  const side = 64
  const pixels = new Uint8Array(side * side * 4)
  for (let i = 0; i < side; i++)
    for (let j = 0; j < side; j++) {
      const x = (2 * i + 1) / side - 1
      const z = (2 * j + 1) / side - 1
      const r = x * x + z * z
      const edge = Math.max(0, 1 - r)
      pixels[(i + side * j) * 4 + 3] = 255 * edge * edge * (1 + 0.63 * r)
    }
  const texture = new T.DataTexture(pixels, side, side)
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = texture.needsUpdate = true
  return texture
}

const rows = 9
const capacity = 8
const points = 2 * rows
export function flightShadows(scene) {
  const geometry = new T.BufferGeometry()
  const position = new T.BufferAttribute(new Float32Array(capacity * points * 3), 3).setUsage(
    T.DynamicDrawUsage
  )
  const tex = new T.BufferAttribute(new Float32Array(capacity * points * 2), 2).setUsage(T.DynamicDrawUsage)
  const ink = new T.BufferAttribute(new Uint8Array(capacity * points * 4).fill(255), 4, true).setUsage(
    T.DynamicDrawUsage
  )
  geometry.setAttribute('position', position)
  geometry.setAttribute('uv', tex)
  geometry.setAttribute('color', ink)
  const indices = []
  for (let i = 0; i < capacity; i++)
    for (let r = 0; r < rows - 1; r++) {
      const k = i * points + 2 * r
      indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
    }
  geometry.setIndex(indices)
  const material = new T.MeshBasicMaterial({
    map: footprint(),
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    fog: false,
    toneMapped: false
  })
  material.forceSinglePass = true
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'Flight shadows'
  mesh.visible = mesh.frustumCulled = false
  mesh.renderOrder = -1.5
  scene.add(mesh)

  let used = 0
  function tick(c) {
    if (!c.air || !c.track || used >= capacity) return
    const track = trackFor(c.track)
    const height = Math.max(0, c.lift || 0)
    const width = (c.chassis === 'lift' || c.chassis === 'six' ? 2.28 : 2.07) + height * 0.31
    const length = 3.89 + height * 0.26
    const darkness = (c.chassis === 'hover' ? 0.59 : 0.79) / (1 + height * 0.6)
    const origin = track.sample(c.s, 0, c.route)
    const rate = Math.max(0.48, (origin.rate ?? 1) * (1 - origin.curvature * c.x))
    const yaw = c.yaw || 0
    const u = Math.cos(yaw),
      v = Math.sin(yaw)
    const radius = Math.hypot(u * width, v * length)
    const reach = Math.hypot(v * width, u * length)
    // Sample the road below the car, never its pitched suspension frame.
    // Clamp each ribbon to the deck and crop its UV at the same point.
    for (let i = 0; i < rows; i++) {
      const back = ((2 * i) / (rows - 1) - 1) * reach
      const s = c.s - back / rate
      const p = track.sample(s, 0, c.route)
      const a = Math.cos(p.heading),
        b = Math.sin(p.heading)
      for (let j = 0; j < 2; j++) {
        const side = 2 * j - 1
        const edge = c.route ? CUT_WIDTH : track.edge(s, side)
        const x = side * Math.min(edge - 0.03, c.x * side + radius)
        const k = used * points + 2 * i + j
        position.setXYZ(k, p.x + x * a, p.y + 0.046, p.z + x * b)
        tex.setXY(
          k,
          0.5 + (((x - c.x) * u + back * v) * 0.5) / width,
          0.5 + ((back * u - (x - c.x) * v) * 0.5) / length
        )
        ink.array[4 * k + 3] = Math.round(255 * darkness)
      }
    }
    used++
  }
  function render() {
    mesh.visible = used > 0
    if (!used) return
    geometry.setDrawRange(0, used * (rows - 1) * 6)
    position.needsUpdate = tex.needsUpdate = ink.needsUpdate = true
    used = 0
  }
  return {
    tick,
    render,
    reset() {
      mesh.visible = false
      used = 0
    }
  }
}
