// A trailing arm carries the unsprung rear hardware. The hub and guard
// move with the tyre. The two upper shock mounts ride on the sprung body.
import { Group, Mesh, InstancedMesh, Vector3, Quaternion, Matrix4, Sphere } from 'three'
import { carbon, steel, silver, deep, range, tau } from './car-curves.js'
import { damper } from './car-chassis.js'

const pivot = new Vector3(0, 0.493, 1.177)
const hub = new Vector3(0, 0.399, 2.05)
const lower = new Vector3(0.291, 0.41, 1.804)
const upper = new Vector3(0.291, 0.898, 1.447)
const length = lower.distanceTo(upper)
const restAngle = Math.atan2(pivot.y - hub.y, hub.z - pivot.z)
const up = new Vector3(0, 1, 0)

// The boxed crossmember ties the two upper shock eyes to the sill.
export function crossmember(m, detailed) {
  for (const s of [-1, 1]) {
    const p = (x, y, z) => [s * x, y, z]
    const rails = [0, 0.216, 0.343, 0.459, 0.55].map(x => {
      const u = Math.max(0, x - 0.32)
      const at = (y, z) => p(x, y - u * 0.28, z - 0.47 * u)
      return [
        at(0.913, 1.315),
        at(0.868, 1.365),
        at(0.865, 1.414),
        at(0.936, 1.47),
        at(1.04, 1.464),
        at(1.055, 1.312),
        at(0.913, 1.315)
      ]
    })
    m.patch('trim', rails, deep)
    m.solid(
      'trim',
      [
        p(0.177, 0.488, 1.041),
        p(0.177, 0.494, 1.159),
        p(0.185, 0.785, 1.369),
        p(0.217, 0.919, 1.454),
        p(0.225, 0.953, 1.283)
      ],
      [s * 0.071, 0, 0],
      carbon
    )
    if (!detailed) continue
    // The swingarm pivot sits inboard of the rail, allowing the cap
    // and socket on its outside to remain visible through the stroke.
    m.patch(
      'trim',
      range(14, 0, tau).map(q =>
        [
          [0.177, 0],
          [0.177, 0.044],
          [0.191, 0.052],
          [0.243, 0.052],
          [0.261, 0.039]
        ].map(([x, r]) => p(x, pivot.y + r * Math.sin(q), pivot.z + r * Math.cos(q)))
      ),
      steel
    )
    for (const x of [0.232, 0.332]) {
      m.solid(
        'trim',
        [
          p(x, 0.916, 1.316),
          p(x, 0.844, 1.417),
          p(x, 0.858, 1.474),
          p(x, 0.908, 1.505),
          p(x, 0.982, 1.45),
          p(x, 0.986, 1.33)
        ],
        [s * 0.018, 0, 0],
        steel
      )
    }
    const pin = (n, color, rows) =>
      m.patch(
        'trim',
        range(n, 0, tau).map(a =>
          rows.map(([x, r]) => p(x, upper.y + Math.sin(a) * r, upper.z + Math.cos(a) * r))
        ),
        color
      )
    pin(16, deep, [
      [0.228, 0],
      [0.228, 0.028],
      [0.357, 0.028],
      [0.36, 0.022],
      [0.36, 0]
    ])
    pin(6, silver, [
      [0.356, 0.019],
      [0.368, 0.019],
      [0.37, 0.016],
      [0.37, 0]
    ])
  }
}

// The two sides share the same shock geometry at each detail tier.
export function shock(m, detailed) {
  if (detailed) damper(m, (x, y, z) => [x, y, z], 0, 0, 0, length, 0, 0.05, true)
  else {
    const sleeve = (a, b, r, c) =>
      m.patch(
        'trim',
        range(6, 0, tau).map(q => [a, b].map(t => [r * Math.sin(q), t * length, r * Math.cos(q)])),
        c
      )
    sleeve(0, 0.24, 0.033, steel)
    sleeve(0.24, 0.72, 0.045, 0xd51b09)
    sleeve(0.72, 1, 0.024, silver)
  }
}

export function linkage(car, cabin, parts, material, wheels) {
  const arm = new Group()
  arm.name = 'Swingarm'
  const frame = new Mesh(parts.brace, material)
  frame.name = 'Rear crossmember'
  cabin.add(frame)
  const shocks = new InstancedMesh(parts.shocks, material, 2)
  shocks.name = 'Rear dampers'
  shocks.boundingSphere = new Sphere(new Vector3(0, 0.699, 1.61), 0.94)
  car.add(arm, shocks)
  const start = new Vector3(),
    end = new Vector3(),
    rotation = new Quaternion()
  const scale = new Vector3(1, 1, 1),
    matrix = new Matrix4()
  const axle = wheels.at(-1)
  let lastRoll, lastPitch, lastTravel, lastHeave
  function update() {
    const y = axle.position.y
    if (
      y === lastTravel &&
      cabin.rotation.x === lastPitch &&
      cabin.rotation.z === lastRoll &&
      cabin.position.y === lastHeave
    )
      return
    lastPitch = cabin.rotation.x
    lastRoll = cabin.rotation.z
    lastHeave = cabin.position.y
    lastTravel = y
    const bearing = end.copy(pivot).applyQuaternion(cabin.quaternion).add(cabin.position)
    arm.rotation.x = Math.atan2(bearing.y - y, hub.z - bearing.z) - restAngle
    arm.position.copy(hub).applyQuaternion(arm.quaternion).negate()
    arm.position.y += y
    arm.position.z += hub.z
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1
      start
        .set(s * lower.x, lower.y, lower.z)
        .applyQuaternion(arm.quaternion)
        .add(arm.position)
      end
        .set(s * upper.x, upper.y, upper.z)
        .applyQuaternion(cabin.quaternion)
        .add(cabin.position)
      const line = end.sub(start)
      scale.y = line.length() / length
      rotation.setFromUnitVectors(up, line.normalize())
      shocks.setMatrixAt(i, matrix.compose(start, rotation, scale))
    }
    shocks.instanceMatrix.needsUpdate = true
  }
  update()
  return { arm, update, dispose: () => shocks.dispose() }
}
