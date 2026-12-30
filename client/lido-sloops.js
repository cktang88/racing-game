import * as T from 'three'
import { sailingSteps } from './lido-sailing.js'
import { uploadPrefix } from './wet-buffer.js'

const { sin, abs, min, PI } = Math
const white = 0xfff9e9,
  ink = 0x162739,
  teak = 0xc49068

// Stern to stem, half beam and sheer. Close the transom and share the
// lower ring with the water pass. Local +X points forward, +Z starboard.
const hull = [
  [-9, 1.76, 0.16],
  [-8, 2.29, 0.055],
  [-6, 2.53, 0.01],
  [-3, 2.64, 0],
  [0, 2.52, 0.05],
  [3, 2.23, 0.16],
  [6, 1.5, 0.36],
  [8, 0.78, 0.51],
  [10, 0, 0.76]
]
const rim = [...hull, ...hull.slice(0, -1).reverse().map(([x, z, h]) => [x, -z, h]), hull[0]]
const paint = [0xc94e25, 0x14738d, 0x294665, 0xda962e]

function sloop(b, boat, accent) {
  function board(y, width, shade, colour) {
    return rim.map(([x, z, h]) => [x, y + h * y * 0.58, z * width, 0, 0, shade, colour])
  }
  boat.waterline = rim.length
  const planks = [
    board(0, 0.83, 0.42, 0x6791a2),
    board(1.03, 0.995, 0.92, white),
    board(1.09, 1, 1, ink),
    board(1.21, 1.01, 0.91, ink),
    board(1.27, 1.01, 0.87, white),
    board(1.49, 1, 1, white)
  ]
  b.sheet(planks, white)
  boat.cloth = rim.length * planks.length
  boat.moving = boat.cloth

  // A straight forestay carries the jib. Narrow rows on either side
  // of the stitching keep the battens sharp under the moving sunlight.
  const mainFoot = [0.38, 3.42, 0]
  const head = [-0.62, 22.6, 0]
  const bow = [9.56, 2.13, 0]
  for (const jib of [false, true]) {
    const rows = []
    const panels = jib ? 5 : 7
    for (let k = 0; k <= panels; k++) {
      const marks = !jib && k === 2 ? [0.54, 0.5, 0.08, 0] : k && k < panels ? [0.05, 0] : [0]
      for (const seam of marks) {
        const t = (k - seam) / panels
        const foot = 1 - t
        const y = jib ? 2.13 + 16.79 * t : 3.42 + 18.52 * t
        const x = jib ? 9.56 - (10.18 * (y - 2.13)) / 20.47 : 0.27 - 0.97 * t
        const tone = seam === 0.5 || seam === 0.08 || (!jib && k === panels) ? accent : white
        const row = []
        const panelsAcross = jib ? 3 : 4
        for (let j = 0; j <= panelsAcross; j++) {
          const u = j / panelsAcross
          const camber = sin(u ** 0.8 * PI)
          const dx = u * ((jib ? 8.66 : 7.78) * foot + 0.19)
          const dy = u * foot * (jib ? 1.53 : 0.27 + 1.93 * t)
          const z = foot * ((jib ? 1.43 : 1.12) * camber + u * (jib ? 1.23 : 2.66))
          const shade = (seam === 0.05 ? 0.82 : 1) * (0.79 + 0.21 * camber)
          row.push([x - dx, y + dy, z, u, t, shade, k === 0 ? 0xbfc8cd : tone])
        }
        rows.push(row)
      }
    }
    b.sheet(rows, white)
    boat.moving += rows.length * rows[0].length
  }
  b.beam(mainFoot, [-7.68, 3.69, 2.66], 0.112, 0.077, ink, 4)
  boat.moving += 10 // two closed rings of four sides on the boom

  const deck = side => hull.map(([x, z, h]) => [x, 1.49 + 0.8642 * h, side * z, x, 0])
  b.sheet([deck(1), deck(-1)], teak)
  // Low, tapered coachroof. The windshield slopes into the foredeck.
  function cabin(y, size, tint) {
    const top = [[-4.74, 1.49], [1.5, 1.68], [4.23, 1.13], [4.41, 0]]
    const edge = [...top, ...top.slice(0, -1).reverse().map(([x, z]) => [x, -z]), top[0]]
    return edge.map(([x, z]) => [x * size, y, z * size, 0, 0, 1, tint])
  }
  const roof = cabin(2.54, 0.78, white)
  b.sheet([cabin(1.46, 1, white), cabin(1.93, 0.91, white), cabin(2, 0.9, ink),
    cabin(2.31, 0.84, ink), cabin(2.37, 0.84, white), roof], white)
  b.face(roof.slice(0, -1), white)
  for (const side of [-1, 1]) {
    b.beam([-1.43, 1.53, side * 2.37], [-0.34, 17.07, 0], 0.032, 0.022, ink, 3)
    b.beam([-7.5, 1.55, side * 1.5], [-7.5, 2.23, side * 1.5], 0.085, 0.075, ink, 4)
    b.box([-6.3, 1.65, side * 1.64], 2.81, 0.37, 0.51, white)
  }
  b.beam([0.48, 2.5, 0], head, 0.15, 0.075, white, 6)
  b.beam(bow, head, 0.044, 0.028, ink, 3)
  b.beam([-8.94, 1.64, 0], head, 0.041, 0.029, ink, 3)
  b.face([head, [-2.22, 22.13, 0.15], [-0.62, 21.97, 0]], accent)
}

function trim(boat, visible) {
  let position, original, upload, lastTrim
  return function pose(mesh, time, camera, live) {
    if (!position) {
      boat.mesh = mesh
      mesh.scale.setScalar(boat.scale)
      position = mesh.geometry.attributes.position.setUsage(T.DynamicDrawUsage)
      original = position.array.slice(0, boat.moving * 3)
      upload = uploadPrefix(position)
    }
    boat.pose(live ? time : 0)
    mesh.position.set(boat.x, boat.heave, boat.z)
    if (!visible(mesh, camera)) return false
    mesh.rotation.set(boat.heel, -boat.heading, boat.pitch, 'YZX')
    mesh.scale.z = boat.crosswind < 0 ? -boat.scale : boat.scale
    mesh.updateMatrix()
    // The ocean is projected at y=0 with no depth buffer of its own.
    // Intersect the flared sides with that plane after pitch and roll
    // to keep both the weather rail and the lee rail in contact.
    const e = mesh.matrix.elements
    for (let i = 0; i < rim.length; i++) {
      const x = original[3 * i]
      const z = original[3 * i + 2]
      const y = -(e[13] + e[1] * x + e[9] * z) / (e[5] + 0.17 * e[9] * z)
      position.setXYZ(i, x, y, z * (1 + 0.17 * y))
    }
    const sheet = min(1, abs(boat.crosswind) * 2.4)
    if (sheet !== lastTrim) {
      for (let i = boat.cloth; i < boat.moving; i++) position.setZ(i, original[3 * i + 2] * sheet)
      lastTrim = sheet
      upload(boat.moving)
    } else upload(rim.length)
  }
}

export function* sloopSteps(b, wind) {
  const boats = yield* sailingSteps(wind)
  const frustum = new T.Frustum()
  const view = new T.Matrix4()
  const sphere = new T.Sphere()
  // All poses share the same camera. Include trailing foam in the test
  // before spending any uploads on the hull or the moving cloth.
  function visible(mesh, camera) {
    if (!camera) return true
    if (camera.isPerspectiveCamera && mesh === boats[0].mesh) {
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      frustum.setFromProjectionMatrix(view, camera.coordinateSystem, camera.reversedDepth)
    }
    if (mesh.position.distanceToSquared(camera.position) > 300 ** 2) return false
    return !camera.isPerspectiveCamera || frustum.intersectsSphere(sphere.set(mesh.position, 40 * mesh.scale.x))
  }
  for (const [i, boat] of boats.entries()) {
    yield
    const build = body => sloop(body, boat, paint[i % paint.length])
    b.rig('Sloop ' + i, 'trim', build, trim(boat, visible), 300)
  }
  return boats
}
