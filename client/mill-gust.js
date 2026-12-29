import * as T from 'three'
import { randomSource } from './lido-batch.js'
import { uploadPrefix } from './wet-buffer.js'

const { cos, sin, min, max } = Math
const { smoothstep } = T.MathUtils

// A split stem, its curled hull and a thin awn. The folds catch sunlight
// at different angles as the head tumbles through the moving air.
function hull() {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute([
    -0.5, 0, 0, -0.28, 0.056, -0.02, -0.16, 0, 0.07, -0.27, -0.07, 0,
    0.17, 0.078, 0.025, 0.16, -0.049, 0.035, 0.41, 0, 0.14, 0.61, 0.046, 0.04
  ], 3))
  g.setAttribute('color', new T.Float32BufferAttribute([
    0.39, 0.23, 0.12, 0.95, 0.88, 0.65, 1.22, 1.18, 0.92, 0.61, 0.45, 0.32,
    1.23, 1.31, 1.04, 0.8, 0.75, 0.63, 1, 0.87, 0.62, 1, 0.95, 0.75
  ], 3))
  g.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 2, 3, 2, 5, 2, 4, 6, 2, 6, 5, 4, 7, 6])
  return g
}

// A very thin veil of fines. Use interpolated vertex opacity so neither
// a texture fetch nor an additive light is needed against the bright sky.
function haze() {
  const g = new T.PlaneGeometry(1, 1, 10, 8)
  const p = g.attributes.position, colours = []
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getY(i)
    const a = max(0, 1 - 4 * (u * u + v * v))
    p.setY(i, v + 0.08 * sin(6 * u + 0.55) + 0.04 * cos(14 * u - v))
    colours.push(1, 0.93, 0.86, (0.016 + 0.007 * sin(41 * u + 17 * v)) * a * a)
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colours, 4))
  return g
}

export function harvest(group, track, software) {
  function make(geometry, limit, soft) {
    const material = new T.MeshBasicMaterial({
      side: T.DoubleSide, vertexColors: true, transparent: soft, depthWrite: !soft, forceSinglePass: true
    })
    const mesh = new T.InstancedMesh(geometry, material, limit)
    mesh.name = soft ? 'Mill · field dust' : 'Mill · scattered straw'
    mesh.visible = mesh.frustumCulled = false
    mesh.setColorAt(0, new T.Color())
    mesh.instanceMatrix.setUsage(T.StreamDrawUsage)
    mesh.instanceColor.setUsage(T.StreamDrawUsage)
    group.add(mesh)
    const upload = uploadPrefix(mesh.instanceMatrix, mesh.instanceColor)
    return { mesh, upload, limit }
  }
  const grain = make(hull(), software ? 540 : 1090, false)
  const dust = make(haze(), software ? 16 : 39, true)
  const layers = [dust, grain]
  const rand = randomSource(7162)
  const palette = [0xb17a40, 0xda9e49, 0xf4d496, 0xbd8839, 0xffe7ab]
  const seeds = Array.from({ length: grain.limit }, (_, i) => {
    const gust = i % 3
    return {
      phase: (rand() - 0.5) * 1.86 + gust * 2.1,
      roll: 6.28 * rand(),
      radius: 0.81 + rand() * 2.39,
      lane: (gust - 1) * 10 + (rand() - 0.5) * 8,
      lag: gust * 0.19 + rand() * 0.22,
      speed: 15.3 + 4.9 * rand(),
      size: 0.07 + rand() ** 2 * 0.33,
      colour: palette[i % palette.length]
    }
  })
  const body = new T.Object3D(), tone = new T.Color()
  const sails = group.userData.millGust
  let p
  return (kind, station, side, age, camera, scale) => {
    grain.mesh.visible = dust.mesh.visible = false
    const active = kind === 'harvest' && age > 0 && age < 5
    if (sails) {
      const gust = active ? smoothstep(age, 0.64, 2.28) * (1 - smoothstep(age, 2.28, 4.94)) : 0
      sails(0.22 * gust)
    }
    if (!active || !camera) return
    p ??= track.sample(station)
    if (camera.position.distanceToSquared(p) > 245 * 245) return
    const c = cos(p.heading), s = sin(p.heading)
    for (const layer of layers) {
      const { mesh, limit, upload } = layer
      const soft = layer === dust
      const n = !software && scale < 0.8 ? Math.ceil(limit * 0.56) : limit
      mesh.count = 0
      for (let i = 0; i < n; i++) {
        const { phase, roll, radius, lane, lag, speed, size, colour } = seeds[i]
        const t = age - lag
        if (t <= 0 || t >= 3.58) continue
        // Three short rolls shed from successive stooks on the left.
        // The eddies spread downstream, then lose lift on the mill side.
        const lift = smoothstep(t, 0, 0.76)
        const turn = phase + t * 3.7 - 0.34 * t * t
        const spin = lift * radius
        const x = side * (16.8 - speed * t * (1 - 0.079 * t)) + spin * cos(turn)
        const z = lane + 2.1 * t + spin * sin(roll + t * 1.73)
        // Wind lifts over the retaining walls. Flatten the roll over
        // the carriageway so the driver can read the brake boards.
        const rise = smoothstep(x, -10, -2) * (1 - smoothstep(x, 13, 19))
        const y = 0.92 + lift * (3.2 + 0.59 * sin(roll)) + spin * (1 - 0.54 * rise) * sin(turn)
          + (1.83 + 0.94 * smoothstep(t, 1.42, 1.91)) * rise - 0.4 * t * t
        if (y <= 0.13) continue
        body.position.set(p.x + c * x + s * z, p.y + p.pitch * z + y, p.z + s * x - c * z)
        const d = body.position.distanceToSquared(camera.position)
        const fade = min(1, t * 5, y, smoothstep(d, 2.25, soft ? 64 : 15))
        if (fade <= 0) continue
        if (soft) {
          const width = (4.3 + lift * 5.4 + spin) * fade
          body.scale.set(width, width * 0.61, 1)
          body.quaternion.copy(camera.quaternion)
          body.rotateZ(-0.31 + 0.53 * cos(turn))
          tone.setHex(0xe2bf83)
        } else {
          const span = size * fade
          body.scale.set(span, span * (1.05 + 0.4 * sin(roll)), span)
          body.rotation.set(phase + t * 6.4, t * 5 + roll, 1.16 * sin(turn) + roll)
          tone.setHex(colour).multiplyScalar(0.83 + 0.8 * cos(roll + t * 7.1) ** 6)
        }
        body.updateMatrix()
        mesh.setMatrixAt(mesh.count, body.matrix)
        mesh.setColorAt(mesh.count++, tone)
      }
      mesh.visible = mesh.count > 0
      if (mesh.visible) upload(mesh.count)
    }
  }
}
