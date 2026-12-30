import { inWorker } from './paint-source.js'
import { marketHall, velarium } from './gallery-roofs.js'
import { crowdSteps } from './gallery-people.js'
import { readGallery } from './gallery-data.js'
import { asset } from './assets.js'
import { stands } from './gallery-sites.js'
import { finishBuild, advanceBuild } from './build-steps.js'
import { courseKit } from './course-kit.js'
import { filterShadow } from './tent-shadow.js'
import * as T from 'three'
import { raceColours } from './festival.js'
import { printSteps, uv, panel } from './trackside-print.js'

const { sin, cos, PI } = Math
const bands = panel(2)
const lumber = panel(6, 0.01, 0.202, 0.97, 0.079)
const upright = [...lumber.slice(2), ...lumber.slice(0, 2)]
const plain = uv(5)
const v = p => new T.Vector3(...p)
const white = 0xffffff
const charcoal = 0x182331
const aluminium = 0xc4d2d6
const colours = new Map()
const shade = c => {
  if (c.isColor) return c
  if (!colours.has(c)) colours.set(c, new T.Color(c))
  return colours.get(c)
}

// Local metres. The front rail is at z = 0. Positive z points at the racers.
// The moving parts live in a separate, single-batch section.
function section(timber = false) {
  const xyz = [],
    rgb = [],
    st = [],
    index = []
  let tint = 1
  function vertex(p, c, ao = 1, tex = plain) {
    const offset = xyz.length / 3
    const color = shade(c),
      k = ao * tint
    xyz.push(p[0], p[1], p[2])
    rgb.push(k * color.r, k * color.g, k * color.b)
    st.push(tex[0], tex[1])
    return offset
  }
  function face(points, c, ao = 1, tex = null) {
    const first = xyz.length / 3
    for (let i = 0; i < points.length; i++) {
      const n = vertex(
        points[i],
        c,
        Array.isArray(ao) ? ao[i] : ao,
        tex ? [tex[2 * i], tex[2 * i + 1]] : plain
      )
      if (i >= 2) index.push(first, n - 1, n)
    }
  }
  function strip(a, b) {
    for (let i = 1; i < a.length; i++) index.push(a[i - 1], a[i], b[i], a[i - 1], b[i], b[i - 1])
  }
  function block(x, y, z, w, h, d, c, ao = 0.65, chart) {
    const grain = chart ?? (timber ? (h > Math.max(w, d) ? upright : lumber) : bands)
    function level(k) {
      return [
        [x - w / 2, y + k, z - d / 2],
        [x + w / 2, y + k, z - d / 2],
        [x + w / 2, y + k, z + d / 2],
        [x - w / 2, y + k, z + d / 2]
      ]
    }
    const a = level(-h / 2),
      b = level(h / 2)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      face([a[j], a[i], b[i], b[j]], c, [ao, ao, 1, 1], grain)
    }
    face([b[3], b[2], b[1], b[0]], c, 1, grain)
    face(a, c, ao * 0.58, grain)
  }
  function tube(a, b, r, c, sides = 5) {
    const axis = v(b).sub(v(a)).normalize()
    const u = new T.Vector3(0, Math.abs(axis.y) > 0.9 ? 0 : 1, Math.abs(axis.y) > 0.9 ? 1 : 0)
      .cross(axis)
      .normalize()
    const w = new T.Vector3().crossVectors(axis, u)
    const rings = [a, b].map((p, j) => {
      const verts = []
      for (let i = 0; i < sides; i++) {
        const angle = (i * 2 * PI) / sides
        const q = v(p)
          .addScaledVector(u, r * cos(angle))
          .addScaledVector(w, r * sin(angle))
          .toArray()
        verts.push(vertex(q.concat(p.slice(3)), c, j ? 1 : 0.72))
      }
      verts.push(verts[0])
      return verts
    })
    strip(...rings)
  }
  function attach(root, name, mat) {
    const g = new T.BufferGeometry()
    const attr = a => new T.Float32BufferAttribute(a, 3)
    g.setAttribute('position', attr(xyz))
    g.setAttribute('color', attr(rgb))
    g.setAttribute('uv', new T.Float32BufferAttribute(st, 2))
    g.setIndex(index)
    if (!mat.isMeshBasicMaterial) g.computeVertexNormals()
    g.computeBoundingBox()
    g.computeBoundingSphere()
    const mesh = new T.Mesh(g, mat)
    mesh.name = name
    mesh.receiveShadow = !mat.isMeshBasicMaterial
    root.add(mesh)
    return mesh
  }
  return { face, block, tube, attach, tint: value => (tint = value) }
}

// Timber decks stand on the desert soil. Cantilevered marine trusses tie
// the night galleries to the outside web of the bridge, below the railing.
function deck(frame, lights, base, night, desert, team, pierHeight, historic) {
  const { face, block, tube } = frame
  const [primary, contrast] = team
  const rail = historic ? 0x724529 : desert ? 0x534337 : night ? 0x8793ac : aluminium
  const floor = historic ? 0xba8861 : desert ? 0x874624 : night ? 0x38314a : 0x938170
  const riser = historic ? 0x78432e : desert ? 0x713821 : night ? 0x302f48 : 0x134766
  for (const y of [0, 1]) {
    block(0, base + 0.61 * y - 0.077, -0.69 - 1.42 * y, 12.08, 0.154, 1.42, floor)
    block(0, base + 0.61 * y - 0.315, -0.052 - 1.42 * y, 12.08, 0.472, 0.086, riser)
  }
  for (const x of [-5.31, -2.11, 2.11, 5.31]) {
    if (pierHeight) {
      // The bridge rises along the starting straight. Measure from this
      // deck so each pile reaches below the waterline at world y = 0.
      const shaft = pierHeight + 1.2
      block(x, -shaft * 0.5, -1.24, 0.59, shaft, 1.02, 0x788e9d)
      block(x, 0.12 - pierHeight, -1.24, 0.93, 1.08, 1.53, 0x455470)
      block(x, -0.36, -1.24, 0.86, 0.613, 2.93, rail)
      for (const sign of [-1, 1]) tube([x, -1.73, -1.24], [x, -0.48, -1.24 + 1.2 * sign], 0.136, rail, 4)
    } else if (night) {
      block(x, -0.76, 0.76, 0.214, 0.27, 7.44, rail)
      tube([x, -2.31, 2.23], [x, -0.843, -2.61], 0.11, rail, 4)
      tube([x, -2.31, 2.23], [x, -0.843, 2.23], 0.15, charcoal, 4)
      tube([x, -2.31, 2.23], [x, -0.843, 4.39], 0.103, charcoal, 4)
    }
    for (const j of [0, 1]) {
      const z = -0.11 - 2.56 * j
      // The footpath across Via's uphill gallery falls by 1.08 m.
      const foot = pierHeight ? -0.47 : night ? -0.88 : desert ? -1.81 : -1.12
      const top = base + 0.61 * j - 0.02
      block(x, (top + foot) * 0.5, z, 0.175, top - foot, 0.184, riser)
    }
    tube([x, base - 0.266, -1.4], [x, base + 0.394, -2.66], 0.087, rail, 4)
    tube([x, base - 0.21, -2.66], [x, base - 0.21, -0.13], 0.07, rail, 4)
  }

  // Hand rails and the two half-storey flights on the outward ends.
  for (const sign of [-1, 1]) {
    const x = sign * 5.97
    for (const d of [0, 1]) {
      const y = base + d * 0.61,
        z = d * -2.852
      tube([x, y - 0.13, z], [x, y + 1.075, z], 0.049, rail)
      for (const h of [0.49, 1.065]) tube([x, y + h, z], [x, base + h + 0.305, -1.426], 0.033, rail, 4)
    }
    block(x, base + 0.5, -1.426, 0.082, 1.8, 0.094, rail)
    for (let i = 1; i < 4; i++)
      block(sign * 5.56, base + i * 0.153 - 0.078, -0.762 - 0.19 * i, 0.8, 0.156, 0.193, floor)
  }
  for (const j of [0, 1]) {
    const y = base + j * 0.61,
      z = -2.832 * j
    for (const h of [0.37, 1.016]) tube([-6.02, y + h, z], [6.02, y + h, z], 0.038, rail)
    for (const x of [-4, -2, 0, 2, 4]) tube([x, y, z], [x, y + 1.045, z], 0.033, rail, 4)
  }

  // Three independently hemmed cloth banners stand forward of the
  // railing. Slight folds keep the prints legible from a grazing angle.
  for (const start of [-5.95, -1.965, 2.02]) {
    for (let i = 0; i < 8; i++) {
      const fold = (j, y) => [
        start + 0.491 * j,
        base + y - 0.022 * sin((PI * j) / 4) ** 2,
        0.093 + 0.042 * sin(j * 2.73 + y * 3)
      ]
      face(
        [fold(i, -0.04), fold(i + 1, -0.04), fold(i + 1, 0.939), fold(i, 0.939)],
        white,
        [0.79, 0.79, 1, 1],
        panel(start === -1.965 ? 0 : 1, i / 8, 0, 0.125, 1)
      )
    }
    for (const x of [start + 0.04, start + 3.872]) {
      tube([x, base + 0.907, 0.115], [x, base + 1.033, 0], 0.014, rail, 4)
    }
    if (night) lights.block(start + 1.961, base - 0.117, 0.064, 3.91, 0.067, 0.07, primary)
  }
  block(0, base - 0.145, -0.024, 12.08, 0.093, 0.116, night ? contrast : historic ? 0x865734 : primary)
  if (night) lights.block(0, base + 1.064, 0.006, 12, 0.028, 0.038, contrast)
}

function roof(frame, lights, base, night, desert, team) {
  const { face, tube } = frame
  const [primary, contrast] = team
  const spine = desert ? 0x4c3625 : night ? 0x696d90 : aluminium
  const canvas = desert ? 0xd59d5a : night ? 0x46456e : 0xfff1d2
  const back = -2.896
  const count = night ? 4 : desert ? 2 : 3
  const length = 12.46 / count
  function edge(s, d) {
    const t = s * PI * count
    const dip = sin(t) ** 2
    const slope = desert ? 0.37 * sin(s * PI) : 0
    const y = night
      ? 3.864 + 0.31 * (d - 0.5) + 0.238 * (1 - dip)
      : desert
        ? 3.814 + 0.43 * d - 0.23 * dip + slope
        : 3.96 + 0.58 * d - 0.54 * dip
    return [12.46 * s - 6.23, base + y, back + d * (3.138 - 0.147 * dip)]
  }
  const post = s => {
    const m = edge(s, 0)
    return [m[0] * 0.95, base + 0.543, -2.75]
  }
  const atHeight = (s, h) => {
    const a = post(s),
      b = edge(s, 0)
    return a.map((value, i) => value + ((b[i] - value) * (base + h - a[1])) / (b[1] - a[1]))
  }
  for (let i = 0; i <= count; i++) {
    const s = i / count
    const m = edge(s, 0),
      n = edge(s, 1)
    const leg = post(s)
    tube(leg, m, 0.079, spine)
    tube(m, n, 0.079, spine)
    tube(atHeight(s, 2.42), edge(s, 0.73), 0.045, spine)
    if (!night) {
      const tip = [m[0], m[1] + 0.45, back]
      tube(m, tip, 0.04, aluminium)
      tube(tip, n, 0.014, spine, 4)
    } else {
      lights.tube(
        [leg[0], leg[1] + 0.17, leg[2] + 0.076],
        [m[0], m[1] - 0.13, back + 0.06],
        0.034,
        contrast,
        4
      )
    }
  }
  for (let i = 0; i < count; i++) {
    const start = i * length - 6.23
    const n = night ? 4 : desert ? 9 : 10
    for (let j = 0; j < n; j++) {
      const s = (i + j / n) / count,
        t = (i + (j + 1) / n) / count
      const a = edge(s, 0),
        b = edge(t, 0),
        c = edge(t, 1),
        d = edge(s, 1)
      const trim = (p, h) => [p[0], p[1] - h, p[2]]
      const stripe = desert ? j === 4 : night ? j === 0 || j === n - 1 : j < 2 || j >= n - 2
      face([a, b, c, d], stripe ? (night ? charcoal : contrast) : canvas, [0.61, 0.61, 1, 1], bands)
      const valance = night ? 0.238 : desert ? 0.12 : 0.19
      face([trim(d, valance), trim(c, valance), c, d], stripe ? primary : canvas, [0.63, 0.63, 1, 1], bands)
      if (night)
        lights.face(
          [trim(d, 0.18), trim(c, 0.18), trim(c, 0.111), trim(d, 0.111)].map(([x, y, z]) => [
            x,
            y,
            z + 0.015
          ]),
          i % 2 ? primary : contrast
        )
      else if (j % 2 === 1) {
        const pennant = [
          (c[0] + d[0]) / 2,
          (c[1] + d[1]) / 2 - valance - (desert ? 0.315 : 0.19),
          (c[2] + d[2]) / 2 + 0.074
        ]
        face([trim(d, valance), trim(c, valance), pennant], desert ? contrast : primary, 0.92)
      }
    }
    tube(atHeight(i / count, 1.853), atHeight((i + 1) / count, 1.853), 0.039, spine, 4)
    if (night)
      lights.block(
        (start + length * 0.5) * 0.99,
        base + 3.258,
        back + 0.031,
        length * 0.99,
        0.068,
        0.033,
        primary
      )
  }
}

function* pavilion(parent, track, station, side, index, materials) {
  const night = track.id === 'nami',
    desert = courseKit(track.id) === 'caldera'
  const pier = night && station > 0
  const base = pier ? 1.214 : night ? 0.862 : desert ? 1.18 : 0.683
  const gallery = new T.Group()
  gallery.name = 'Race gallery ' + station
  const p = track.sample(station, side * (pier ? 13.92 : 11.72))
  gallery.position.set(p.x, p.y, p.z)
  gallery.rotation.y = -p.heading - (side * PI) / 2
  parent.add(gallery)
  const historic = track.id === 'vale' || track.id === 'delta'
  const frame = section(historic || desert),
    lights = section()
  const { red, cool } = raceColours(track.id)
  const team = track.id === 'delta' ? [0x8e2520, 0xe4ba68] : index ? [cool, red] : [red, cool]
  lights.tint(2.15)
  deck(frame, lights, base, night, desert, team, pier ? p.y : 0, historic)
  yield
  if (track.id === 'delta') velarium(frame, base)
  else if (track.id === 'vale' || track.id === 'spire') marketHall(frame, base, track.id === 'spire')
  else roof(frame, lights, base, night, desert, team)
  yield
  const house = frame.attach(gallery, 'Race deck', materials[0])
  house.castShadow = !night
  if (night) lights.attach(gallery, 'Neon canopy', materials[2])
  gallery.updateMatrixWorld(true)
  const box = new T.Box3().setFromObject(gallery).expandByScalar(0.33)
  return { gallery, box, house, station, side, base, team }
}

// The same eight avatars dress every circuit. Keep only immutable samples
// between races; a gallery owns and releases all its render resources.
let actors
function fillAfterLoad(group, material, fill) {
  let live = true
  material.addEventListener('dispose', () => {
    live = false
  })
  const url = asset('/people/gallery.bin')
  new T.FileLoader().setResponseType('arraybuffer').load(url, bytes => {
    actors ??= readGallery(bytes)
    if (!live) return
    const build = fill(actors)
    const mark = url + '#stand'
    T.DefaultLoadingManager.itemStart(mark)
    function step() {
      if (live && !advanceBuild(build)) {
        requestAnimationFrame(step)
        return
      }
      if (live) group.userData.sceneryRevision = (group.userData.sceneryRevision || 0) + 1
      T.DefaultLoadingManager.itemEnd(mark)
    }
    step()
  })
}

export function addFans(group, track, cast) {
  return finishBuild(addFanSteps(group, track, cast))
}

export function* addFanSteps(group, track, cast = actors) {
  const map = yield* printSteps(group, track)
  const spec = { map, vertexColors: true, side: T.DoubleSide }
  const materials = [
    new T.MeshStandardMaterial({ ...spec, roughness: 0.67, metalness: 0.18 }),
    // At sunset on the pass, subpixel specular glints sparkle across the
    // matte fabric. Keep the wet reflection only on Nami's rainy terraces.
    track.id === 'nami'
      ? new T.MeshStandardMaterial({ ...spec, roughness: 0.85, alphaTest: 0.24 })
      : new T.MeshLambertMaterial({ ...spec, alphaTest: 0.24 }),
    track.id === 'nami' && new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  ]
  // A late body download can miss the stage's first material traversal.
  filterShadow(materials[1])
  const galleries = []
  for (const [i, [s, side]] of stands[track.id].entries()) {
    yield
    galleries.push(yield* pavilion(group, track, s, side, i, materials))
  }
  function* populate(actors) {
    for (const stand of galleries) yield* crowdSteps(stand, track.id, materials[1], actors)
    if (group.userData.fillBystanders) yield* group.userData.fillBystanders(actors, materials[1], galleries)
  }
  if (cast) yield* populate(cast)
  else if (inWorker || typeof window !== 'undefined') fillAfterLoad(group, materials[0], populate)
  const eye = new T.Vector3()
  const frustum = new T.Frustum(),
    matrix = new T.Matrix4()
  return function animate(time, camera, scale, calm, sunMap = false) {
    if (!camera?.isPerspectiveCamera) return
    camera.updateMatrixWorld()
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(matrix, camera.coordinateSystem, camera.reversedDepth)
    const factor = scale < 0.8 ? 0.76 : 1
    for (const { gallery, box, fans, house, side } of galleries) {
      const d = box.distanceToPoint(camera.position)
      const seen = d < 163 * factor && frustum.intersectsBox(box)
      // Layer one keeps nearby off-screen canopies in the moving sun map.
      gallery.visible = seen || (sunMap && house.castShadow && d < 52)
      if (!gallery.visible) continue
      house.layers.set(seen ? 0 : 1)
      if (!fans) continue
      fans.visible = seen && !map.userData.wardrobePending && d < 117 * factor
      if (!fans.visible) continue
      const g = fans.geometry
      const small = scale < 0.8
      const tier = d < (small ? 10 : 23) ? 0 : d < (small ? 23 : 46) ? 1 : 2
      g.setDrawRange(...g.userData.ranges[tier])
      const pose = fans.morphTargetInfluences
      const t = calm ? 0 : time
      pose[0] = sin(2.83 * t)
      pose[1] = cos(2.83 * t)
      pose[2] = sin(8.9 * t + 0.17)
      pose[3] = cos(8.9 * t + 0.17)
      gallery.worldToLocal(eye.copy(camera.position))
      const turn = calm
        ? 0
        : Math.min(0.65, Math.max(-0.65, Math.atan2(eye.x, Math.max(7, eye.z)) - 0.48 * side))
      pose[4] = sin(turn)
      pose[5] = cos(turn) - 1
    }
  }
}
