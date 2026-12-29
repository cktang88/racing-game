import * as T from 'three'
import { at, frame } from './lido-batch.js'
import { bellStrokes } from './course-cues.js'

// Three trunnions on the oak belfry in front of the west portal.
// Offset, axle height and lip radius in metres, in order of first stroke.
const sizes = [[0, 15.28, 2.17], [-5.32, 14.74, 1.54], [5.32, 14.74, 1.37]]
const depth = 2.53
const oak = 0x875033, iron = 0x342d32, brass = 0xf3b059

export function bellFrame(b, track, station) {
  const yaw = track.sample(station).heading
  const local = frame(at(track, station), yaw)
  const p = (x, y, z = 0) => local(x, y, depth + z)
  b.box(p(0, 16.44), 23.4, 0.72, 1.19, oak, yaw)
  b.box(p(0, 16.89), 23.5, 0.2, 1.44, 0xb77c4b, yaw)
  for (const side of [-1, 1]) {
    b.beam(p(side * 11.2, 11.51), p(side * 7.21, 16.36), 0.44, 0.36, oak, 4)
    b.box(p(side * 11.14, 11.41), 1.52, 0.42, 1.45, 0xecd4a7, yaw, 'ashlar')
    b.beam(p(side * 3.36, 16.5), p(side * 3.36, 18.34, -1.74), 0.34, 0.34, oak, 6)
  }
  for (const [x, y, r] of sizes) {
    const end = r + 0.34
    b.beam(p(x - end, y), p(x + end, y), 0.22, 0.22, iron, 10)
    b.box(p(x, y), r * 1.93, 0.62, 0.67, oak, yaw)
    for (const side of [-1, 1]) {
      const dx = x + side * end
      b.box(p(dx, (y + 16.58) / 2), 0.35, 17.22 - y, 0.64, iron, yaw)
      b.box(p(dx, 16.49), 0.39, 0.93, 1.24, iron, yaw)
      b.box(p(x + side * r * 0.7, y), 0.17, 0.67, 0.73, brass, yaw, 'gilding')
      for (const h of [y, 16.49]) b.beam(p(dx, h), p(dx, h, 0.72), 0.14, 0.1, brass, 8, 'gilding')
    }
  }
}

// A cut through the casting in lip-radius units. A thick sound bow,
// raised mouldings and a dark hollow keep the mouth legible as it rolls.
const bronze = 0xca8b4d, worn = 0xffd279, verdigris = 0x607462
const casting = [
  [0.89, -2.08, bronze], [1, -2.04, worn], [0.994, -1.99, worn],
  [0.92, -1.94, bronze], [0.85, -1.86, bronze], [0.854, -1.825, worn],
  [0.819, -1.8, worn], [0.794, -1.79, verdigris], [0.71, -1.62, bronze],
  [0.628, -1.37, bronze], [0.561, -0.89, verdigris], [0.567, -0.85, worn],
  [0.586, -0.84, worn], [0.58, -0.799, bronze], [0.566, -0.79, verdigris],
  [0.553, -0.62, bronze], [0.57, -0.61, worn], [0.556, -0.56, worn],
  [0.5, -0.47, bronze], [0.23, -0.38, bronze], [0.193, -0.36, worn],
  [0.169, -0.09, bronze], [0, 0, bronze],
  [0, -0.54, 0x302828], [0.408, -0.6, 0x302326], [0.523, -1.41, 0x422c25],
  [0.69, -1.875, 0x583928], [0.89, -2.08, bronze]
]
const striker = [
  [0, -2.39], [0.058, -2.39], [0.045, -2.21], [0.128, -2.16],
  [0.151, -2.07], [0.13, -1.976], [0.045, -1.92], [0.052, -0.44], [0, -0.44]
]
function turned(profile, segments) {
  const geometry = new T.LatheGeometry(profile.map(([x, y]) => new T.Vector2(x, y)), segments)
  const colour = new T.Color()
  const tint = []
  for (let i = 0; i <= segments; i++) {
    const u = i * Math.PI * 2 / segments
    for (const [, y, c] of profile) {
      const value = 0.93 + 0.14 * Math.sin(7 * u + y) + 0.07 * Math.cos(13 * u - y * 2)
      colour.setHex(c ?? 0xae7742).multiplyScalar(value)
      tint.push(colour.r, colour.g, colour.b)
    }
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
  return geometry
}

export function abbeyBells(group, track, software, station) {
  const p = track.sample(station)
  const metal = new T.MeshStandardMaterial({
    metalness: 0.51, roughness: 0.36, vertexColors: true, envMapIntensity: 1.1
  })
  function make(name, profile, segments) {
    const mesh = new T.InstancedMesh(turned(profile, segments), metal, sizes.length)
    mesh.name = 'Bellfort · ' + name
    mesh.position.copy(p)
    mesh.rotation.y = -p.heading
    mesh.visible = mesh.frustumCulled = false
    mesh.castShadow = !software
    mesh.receiveShadow = !software
    group.add(mesh)
    return mesh
  }
  const bells = make('cast bells', casting, software ? 16 : 36)
  const ironwork = make('clappers', striker, software ? 6 : 10)
  const body = new T.Matrix4(), offset = new T.Matrix4()
  let previous
  return (kind, site, side, age, camera) => {
    bells.visible = ironwork.visible = !camera || camera.position.distanceToSquared(p) < 245 * 245
    if (!bells.visible) return
    const t = kind === 'bells' && age > 0 && age < 5 ? age : 0
    if (t === previous) return
    previous = t
    for (const [i, [x, y, r]] of sizes.entries()) {
      const start = bellStrokes[i], half = bellStrokes[i + 3] - start
      const phase = (t - start) * Math.PI / half
      const pull = T.MathUtils.smoothstep(t, start - half * 0.53, start)
      const drive = pull * (1 - T.MathUtils.smoothstep(t, bellStrokes[i + 3], 5)) * (i === 1 ? -1 : 1)
      body.makeScale(r, r, r).multiply(offset.makeRotationX(-0.92 * drive * Math.cos(phase + 0.21)))
      body.setPosition(x, y, depth)
      bells.setMatrixAt(i, body)
      // The clapper swings from the inside of the crown. It trails
      // the casting, reaching the sound bow when the impact is heard.
      offset.makeRotationX(-0.405 * drive * Math.cos(phase))
      offset.elements[13] = 0.54 * (offset.elements[5] - 1)
      offset.elements[14] = 0.54 * offset.elements[6]
      ironwork.setMatrixAt(i, body.multiply(offset))
    }
    bells.instanceMatrix.needsUpdate = ironwork.instanceMatrix.needsUpdate = true
  }
}
