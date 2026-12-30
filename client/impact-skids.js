import * as T from 'three'
import { axles } from './car-curves.js'
import { raised } from './lift-layout.js'
import { uploadPrefix } from './wet-buffer.js'

// Most wheels extend inwards from the outer sidewall. Raised wheels pivot at their centres.
// These are the rear contact patch centres and effective tread widths.
const pair = { x: [-0.907, 0.907], z: 1.41, width: 0.265 }
const layouts = {
  trike: { x: [0], z: 2.05, width: 0.37 },
  lift: {
    x: [-raised.rear.centre, raised.rear.centre],
    z: axles[1],
    width: raised.rear.width * 0.86
  },
  six: { x: [-1.103, 1.103], z: 1.41, width: 0.217 }
}
export const rearRubber = chassis => layouts[chassis] || pair

function rubber() {
  const pixels = new Uint8Array(32 * 4)
  for (let i = 0; i < 32; i++) {
    const edge = Math.min(i, 31 - i)
    const groove = edge === 6 || edge === 12
    pixels.set([255, 255, 255, groove ? 74 : Math.min(255, edge * 88)], i * 4)
  }
  const texture = new T.DataTexture(pixels, 32, 1)
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

// One indexed draw for all wheels. Reuse the exact previous edge of a strip
// as the start of the next segment, so a turn doesn't leave gaps or overlaps.
export function skidMarks(scene) {
  const capacity = 256
  const geometry = new T.BufferGeometry()
  const position = new T.BufferAttribute(new Float32Array(capacity * 12), 3).setUsage(T.DynamicDrawUsage)
  const color = new T.BufferAttribute(new Uint8Array(capacity * 16), 4, true).setUsage(T.DynamicDrawUsage)
  const upload = uploadPrefix(position, color)
  const uv = new T.BufferAttribute(new Float32Array(capacity * 8), 2)
  const index = []
  for (let i = 0; i < capacity; i++) {
    const j = i * 4
    index.push(j, j + 1, j + 2, j, j + 2, j + 3)
    uv.array.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8)
  }
  geometry.setIndex(index)
  geometry.setAttribute('uv', uv)
  geometry.setAttribute('position', position)
  geometry.setAttribute('color', color)
  const material = new T.MeshBasicMaterial({
    map: rubber(),
    transparent: true,
    vertexColors: true,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    depthWrite: false
  })
  material.forceSinglePass = true
  const mesh = new T.Mesh(geometry, material)
  mesh.visible = mesh.frustumCulled = false
  mesh.name = 'Tyre marks'
  mesh.renderOrder = -1
  scene.add(mesh)
  const history = new Map()
  // Keep the ring independent of the compact GPU stream. A camera cut
  // can reveal older rubber even when no new skid is being laid down.
  const strips = new T.BufferAttribute(new Float32Array(capacity * 12), 3)
  const bounds = Array.from({ length: capacity }, () => new T.Sphere())
  const life = new Float32Array(capacity)
  const opacity = new Float32Array(capacity)
  let used = 0,
    next = 0,
    frame = 0
  const edge = new T.Vector3(),
    centre = new T.Vector3()
  function vertex(index, p, d, sign) {
    strips.setXYZ(index, p.x + sign * d.x, p.y + sign * d.y, p.z + sign * d.z)
  }
  function tick(c, model, beds) {
    if (
      c.air ||
      c.lift > 0 ||
      (c.muddy && !beds) ||
      c.chassis === 'hover' ||
      c.v < 9 ||
      !(c.crash || c.drifting || c.braking)
    )
      return
    const tyres = rearRubber(c.chassis)
    if (!history.has(c.id)) {
      history.set(
        c.id,
        [0, 1].map(() => ({ last: -2, point: new T.Vector3(), edge: new T.Vector3() }))
      )
    }
    const wheels = history.get(c.id)
    const heading = model.userData.roadHeading ?? -model.rotation.y - c.yaw
    const slope = Math.tan(model.userData.roadPitch ?? model.rotation.x - c.tilt)
    const dx = Math.sin(heading) * slope,
      dz = -Math.cos(heading) * slope
    const base = model.position
    edge.set(tyres.width / 2, 0, 0).applyQuaternion(model.quaternion)
    edge.y = dx * edge.x + dz * edge.z
    for (let i = 0; i < tyres.x.length; i++) {
      if (beds && beds[i] !== null) continue
      const wheel = wheels[i]
      centre.set(tyres.x[i], 0, tyres.z).applyQuaternion(model.quaternion)
      centre.y = dx * centre.x + dz * centre.z + 0.019 - (model.userData.clearance ?? 0.035)
      centre.add(base)
      const length = wheel.point.distanceTo(centre)
      const adjacent = wheel.last === frame - 1
      wheel.last = frame
      if (adjacent && length < 0.48) continue
      if (adjacent && length < 5) {
        const j = next * 4
        vertex(j, wheel.point, wheel.edge, -1)
        vertex(j + 1, wheel.point, wheel.edge, 1)
        vertex(j + 2, centre, edge, 1)
        vertex(j + 3, centre, edge, -1)
        bounds[next].center.lerpVectors(wheel.point, centre, 0.5)
        bounds[next].radius = length * 0.5 + Math.max(wheel.edge.length(), edge.length())
        life[next] = 1.25
        opacity[next] = c.crash ? 0.48 : c.drifting ? 0.36 : 0.24
        next = (next + 1) % capacity
        used = Math.min(capacity, used + 1)
      }
      wheel.point.copy(centre)
      wheel.edge.copy(edge)
    }
  }
  function render(dt, outside) {
    frame++
    if (!used) return
    let n = 0,
      live = false
    for (let i = 0; i < used; i++) {
      if (life[i] <= 0) continue
      life[i] = Math.max(0, life[i] - dt)
      const alpha = Math.round(255 * opacity[i] * Math.min(1, life[i] / 0.46))
      if (!alpha) continue
      live = true
      if (outside?.(bounds[i].center, bounds[i].radius)) continue
      for (let j = 0; j < 12; j++) position.array[n * 12 + j] = strips.array[i * 12 + j]
      for (let j = 0; j < 4; j++) color.array[n * 16 + j * 4 + 3] = alpha
      n++
    }
    if (!live) used = next = 0
    mesh.visible = n > 0
    geometry.setDrawRange(0, n * 6)
    if (n) upload(n * 4)
  }
  function reset() {
    history.clear()
    used = next = frame = 0
    mesh.visible = false
    geometry.setDrawRange(0, 0)
  }
  return { tick, render, reset }
}
