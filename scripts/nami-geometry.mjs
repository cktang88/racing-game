// Run with node scripts/nami-geometry.mjs [time-in-seconds]. The static
// geometry checks include moving vehicles and cabins at the chosen pose.
// The chase sweep profiles the animated scene over a complete lap.
import * as T from 'three'
import { addNami } from '../client/nami.js'
import { chaseCamera } from '../client/chase-camera.js'
import { CUT_WIDTH, HALF_WIDTH, trackFor } from '../shared/track.js'
import { JUMP } from '../shared/surfaces.js'

const track = trackFor('nami')
const scene = new T.Group()
// The procedural sheets only need drawing commands here, no raster data.
const brush = new Proxy({}, { get: () => () => brush, set: () => true })
globalThis.document = { createElement: () => brush }
globalThis.Path2D = class {}
const animate = addNami(scene, track)
const start = Number(process.argv[2] ?? 7)
if (!Number.isFinite(start) || start < 0) throw new Error('Expected a non-negative time in seconds')
animate(start, 1 / 60)
scene.updateMatrixWorld()

function stations(step, visit) {
  for (let s = 0; s < track.length; s += step) {
    visit(s, 0)
    const branch = track.branch(s)
    if (branch) visit(s, branch.route)
  }
}

// Reuse the same opaque triangle index for the road and the chase boom.
// A box around each road section, eye and sightline selects candidate
// triangles. For the final test use the exact oriented section or
// camera shape in world coordinates.
const bins = new Map()
const cell = n => Math.floor(n / 8)
const cube = 0.28
const tri = new T.Triangle()
const bounds = new T.Box3()
const matrix = new T.Matrix4()
let triangles = 0
for (const mesh of scene.children) {
  if (!mesh.geometry || mesh.material.transparent) continue
  const g = mesh.geometry
  const p = g.attributes.position
  const ix = g.index.array
  const count = mesh.isInstancedMesh ? mesh.count : 1
  for (let k = 0; k < count; k++) {
    if (mesh.isInstancedMesh) {
      mesh.getMatrixAt(k, matrix)
      matrix.premultiply(mesh.matrixWorld)
    } else matrix.copy(mesh.matrixWorld)
    const vertices = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) {
      const v = tri.a.fromBufferAttribute(p, i).applyMatrix4(matrix)
      if (!Number.isFinite(v.x + v.y + v.z)) throw new Error('Non-finite vertex in ' + mesh.name)
      v.toArray(vertices, i * 3)
    }
    for (let j = 0; j < ix.length; j += 3) {
      triangles++
      tri.a.fromArray(vertices, ix[j] * 3)
      tri.b.fromArray(vertices, ix[j + 1] * 3)
      tri.c.fromArray(vertices, ix[j + 2] * 3)
      bounds.setFromPoints([tri.a, tri.b, tri.c])
      const { min, max } = bounds
      const entry = { name: mesh.name, ix, j, vertices, box: bounds.clone() }
      for (let x = cell(min.x); x <= cell(max.x); x++) {
        for (let z = cell(min.z); z <= cell(max.z); z++) {
          const key = x + 1024 * z
          if (!bins.has(key)) bins.set(key, [])
          bins.get(key).push(entry)
        }
      }
    }
  }
}

const testBox = new T.Box3()
const section = new T.Box3()
let violations = 0
function check(s, route, view, intersects) {
  const { min, max } = testBox
  if (!Number.isFinite(min.x + min.y + min.z + max.x + max.y + max.z))
    throw new Error('Invalid test volume at ' + s + ' m on route ' + route)
  for (let x = cell(min.x); x <= cell(max.x); x++) {
    for (let z = cell(min.z); z <= cell(max.z); z++) {
      const candidates = bins.get(x + 1024 * z)
      if (!candidates) continue
      for (const { name, ix, j, vertices, box } of candidates) {
        if (!box.intersectsBox(testBox)) continue
        tri.a.fromArray(vertices, ix[j] * 3)
        tri.b.fromArray(vertices, ix[j + 1] * 3)
        tri.c.fromArray(vertices, ix[j + 2] * 3)
        if (intersects()) {
          if (violations++ < 10) console.error('Blocked', view, 'at', s, 'm route', route, 'by', name)
          return
        }
      }
    }
  }
}

let roads = 0,
  cameras = 0
stations(0.5, (s, route) => {
  const { x, y, z, heading, pitch, curvature, rate = 1 } = track.sample(s, 0, route)
  const c = Math.cos(heading),
    l = Math.sin(heading),
    slope = Math.tan(pitch)
  const w = route ? CUT_WIDTH : HALF_WIDTH
  // On branches and outside bends the outer edge covers more ground
  // than the centreline. Extend the box to cover the gap.
  const d = 0.28 * Math.max(1, rate * (1 + Math.abs(curvature) * w))
  const dx = w * Math.abs(c) + d,
    dz = w * Math.abs(l) + d,
    dy = d * Math.abs(slope)
  testBox.min.set(x - dx, y + 0.02 - dy, z - dz)
  testBox.max.set(x + dx, y + 10 + dy, z + dz)
  section.min.set(-w, 0.02, -d)
  section.max.set(w, 10, d)
  function local(p) {
    const u = p.x - x,
      v = p.z - z
    p.z = v * c - u * l
    p.x = u * c + v * l
    p.y += p.z * slope - y
  }
  check(s, route, 'road', () => {
    local(tri.a)
    local(tri.b)
    local(tri.c)
    return section.intersectsTriangle(tri)
  })
  roads++
})
if (!triangles) throw new Error('No opaque scenery')
console.log(triangles, 'opaque triangles at', start, 's,', roads, 'road sections')

const size = new T.Vector3().setScalar(2 * cube)
const driver = new T.Vector3()
const ray = new T.Ray()
const hit = new T.Vector3()
function insideEye() {
  return testBox.intersectsTriangle(tri)
}
function crossesSightline() {
  return (
    ray.intersectTriangle(tri.a, tri.b, tri.c, false, hit) &&
    hit.distanceToSquared(ray.origin) <= driver.distanceToSquared(ray.origin)
  )
}
const camera = new T.PerspectiveCamera(53, 16 / 9, 0.12, 720)
const chase = chaseCamera(camera, new T.Vector3())
for (const [aspect, view, chassis, aero, jump, boosting] of [
  [16 / 9, 'chase', 'four', 'sport', false, false],
  [16 / 9, 'chase', 'four', 'sport', true, true],
  [16 / 9, 'wide', 'lift', 'wing', false, false],
  [9 / 19.5, 'chase', 'four', 'sport', false, true],
  [16 / 9, 'wide', 'lift', 'wing', true, true],
  [9 / 19.5, 'wide', 'lift', 'wing', true, true],
  [9 / 19.5, 'close', 'trike', 'sport', false, true],
  [16 / 9, 'chase', 'hover', 'fin', true, false]
]) {
  camera.aspect = aspect
  chase.reset()
  stations(0.5, (s, route) => {
    const edge = (route ? CUT_WIDTH : HALF_WIDTH) - 1.05
    // At the upper test height hold the car aloft even between ramps,
    // then use the steeper launch arc around each lip.
    let lift = jump ? 3.25 : 0
    if (jump && !route)
      for (const ramp of track.ramps) {
        const t = track.gap(s - ramp.s) / 72
        if (t > 0 && t < 1.3) lift = Math.max(lift, JUMP.height + 10.5 * t - 11 * t * t)
      }
    for (const x of [-edge, 0, edge]) {
      const steer = Math.sign(x)
      chase.aim(
        track,
        { s, x, route, v: 72, yaw: steer * 0.41, steer, lift, boosting, chassis, aero },
        1 / 60,
        8,
        333,
        false,
        view
      )
      const p = camera.position
      testBox.setFromCenterAndSize(p, size)
      check(s, route, view, insideEye)
      // Match the driver's position used by chase.obscures(). Exclude
      // the road itself, railings and race props, which are separate.
      const car = track.sample(s, x, route)
      driver.set(car.x, car.y + lift + 0.865, car.z)
      ray.origin.copy(p)
      ray.lookAt(driver)
      testBox.makeEmpty().expandByPoint(p).expandByPoint(driver)
      check(s, route, 'sightline', crossesSightline)
      cameras++
    }
  })
}
console.log(cameras, 'camera positions and sightlines,', violations, 'total obstructions')
if (violations) process.exitCode = 1

const frustum = new T.Frustum()
const submitted = [],
  calls = []
camera.aspect = 16 / 9
chase.reset()
stations(2, (s, route) => {
  chase.aim(track, { s, x: 0, v: 62, route, yaw: 0, steer: 0, lift: 0 }, 1 / 60, 8, 333, false, 'chase')
  animate(s / 62, 1 / 60, camera)
  scene.updateMatrixWorld()
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  let n = 0,
    batches = 0
  for (const mesh of scene.children) {
    if (!mesh.geometry || !mesh.visible || (mesh.frustumCulled && !frustum.intersectsObject(mesh))) continue
    const g = mesh.geometry
    const count = Math.min(g.drawRange.count, g.index.count)
    if (!count || (mesh.isInstancedMesh && !mesh.count)) continue
    n += (count / 3) * (mesh.isInstancedMesh ? mesh.count : 1)
    batches++
  }
  submitted.push(n)
  calls.push(batches)
})
function report(label, values) {
  values.sort((a, b) => a - b)
  const at = q => values[Math.floor(values.length * q)]
  console.log(label, 'median', at(0.5), 'p95', at(0.95), 'max', values.at(-1))
}
console.log(submitted.length, 'chase views, scenery only')
report('Triangles', submitted)
report('Calls', calls)
