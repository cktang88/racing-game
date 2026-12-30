import { inWorker } from './paint-source.js'
import * as T from 'three'
import { randomSource } from './lido-batch.js'
import { courseTextures } from './textures.js'
import { frontRows } from './rome-rail.js'

const { sin, cos } = Math

// A pair of short risers at the front, then a steeper rake under the
// canopy. Build the feet and the stone from the same measured surfaces.
export function terraces(software) {
  const levels = [
    { height: 4.2, depth: 1.42 },
    { height: 4.81, depth: 2.76 }
  ]
  const upper = software ? 6 : 9
  for (let i = 1; i <= upper; i++)
    levels.push({ height: 4.81 + (8.63 * i) / upper, depth: 2.76 + (14.24 * i) / upper })
  return levels
}

export function* circusBays() {
  for (const side of [-1, 1])
    for (let a = -56; a < 300; a += 12) {
      if (a >= 136 && a < 184) continue
      yield { side, start: a, origin: [side === 1 ? 46 : -18.8, 11.5, -a - 6] }
    }
}

function spectators(bay, levels, cover, { position, colour, tex }) {
  const { side, start, origin } = bay
  const random = randomSource(147371 + (start + 57) * 973 + side * 7421)
  const seat = [],
    faces = []
  const first = position.length / 3
  const [x, y, z] = origin
  let depth = 0,
    front = 0
  for (let row = 0; row < levels.length; row++) {
    const level = levels[row]
    const step = level.depth - depth
    // Leave irregular gaps for conversation and for the stair beyond
    // each block. A second close group assembles near each landing.
    const count = 14 + Math.floor(3 * random())
    const aisle = Math.floor(1 + random() * (count - 4))
    const offset = (random() - 0.5) * 0.29
    let last = -1
    for (let i = 0; i < count; i++) {
      const at = ((i - (count - 1) / 2) * 9.94) / (count - 1) + 0.204 * (random() - 0.5)
      if (random() < (i === aisle || i === aisle + 1 ? 0.4 : 0.08)) continue
      const px = x + side * (depth + step * (0.21 + 0.5 * random()))
      const py = y + level.height
      const pz = z + at + offset
      const stature = 0.91 + 0.18 * random()
      const width = 0.72 * (0.88 + 0.24 * random())
      const id = (last + 1 + Math.floor(random() * 31)) % 32
      last = id
      const reverse = random() < 0.5
      const tone = 0.84 + random() * 0.23
      const sun = 1 - cover(px, py + 1.54, pz)
      const light = tone * (side === 1 ? 1.12 + 1.18 * sun : 0.31 + 0.22 * sun)
      const u = (id % 4) / 4,
        v = Math.floor(id / 4) / 8
      const k = position.length / 3
      seat.push({
        x: px,
        z: pz,
        width,
        id,
        reverse,
        phase: 6.283 * random(),
        pace: (id % 8 === 0 || id % 8 === 5 ? 6.93 : 3.71) * (0.8 + random() * 0.4),
        frame: 0
      })
      for (let j = 0; j < 4; j++) {
        const right = j === 1 || j === 2
        position.push(px, py + stature * (j < 2 ? -0.076 : 2.324), pz + (right ? width : -width))
        const strength = light * (j < 2 ? 0.53 : 1.2)
        colour.push(
          strength * (side === 1 ? 1 : 0.82),
          strength * (1.06 - 0.11 * sun),
          strength * (1.38 - 0.48 * sun)
        )
        // Keep each hand inside its island, even under oblique sampling.
        tex.push(u + (right !== reverse ? 0.995 : 0.005) / 16, 1 - v - (j < 2 ? 0.995 : 0.005) / 8)
      }
      faces.push(k, k + 1, k + 2, k, k + 2, k + 3)
    }
    if (row === 1) front = faces.length
    depth = level.depth
  }
  const railBounds = new T.Box3(
    new T.Vector3(Math.min(x, x + side * 2.76) - 0.25, y + levels[0].height, z - 5.57),
    new T.Vector3(Math.max(x, x + side * 2.76) + 0.25, y + levels[1].height + 2.48, z + 5.57)
  )
  const bounds = new T.Box3(
    new T.Vector3(Math.min(x, x + side * depth) - 0.85, y + 4, z - 6.05),
    new T.Vector3(Math.max(x, x + side * depth) + 0.85, y + 16.1, z + 6.05)
  )
  const centre = bounds.getCenter(new T.Vector3())
  let dx, dz
  function draw(xyz, uv, eye, time, offset, reacting) {
    // Face the lens about Y. Each resident retains a fixed, independent
    // position on its step when the camera passes the end of a block.
    const ex = eye.x - centre.x,
      ez = eye.z - centre.z
    const r = Math.hypot(ex, ez) || 1
    const nx = ez / r,
      nz = -ex / r
    const turn = nx !== dx || nz !== dz
    dx = nx
    dz = nz
    let moved = false
    for (let i = 0; i < seat.length; i++) {
      const p = seat[i]
      const k = first + 4 * i
      if (turn) {
        const tx = p.width * nx,
          tz = p.width * nz
        for (let j = 0; j < 4; j++) {
          const right = j === 1 || j === 2
          xyz.setX(k + j, p.x + (right ? tx : -tx))
          xyz.setZ(k + j, p.z + (right ? tz : -tz))
        }
      }
      // Come to attention in little groups along the straight. Sample
      // the actual arm and head poses from the race clock without any
      // persistent state that could leak across laps, seeks or drivers.
      const d = offset - (p.z - z)
      const watch = reacting && d < 62 && d > -32
      const pose = watch ? Math.floor(2 + 1.99 * sin(p.pace * time + p.phase + 0.035 * d)) : 0
      if (p.frame === pose) continue
      p.frame = pose
      moved = true
      const u = (p.id % 4) / 4 + pose / 16
      for (let j = 0; j < 4; j++)
        uv.setX(k + j, u + ((j === 1 || j === 2) !== p.reverse ? 0.995 : 0.005) / 16)
    }
    if (turn) xyz.needsUpdate = true
    if (moved) uv.needsUpdate = true
  }
  const all = Uint16Array.from(faces)
  return {
    bay,
    railBounds,
    bounds,
    draw,
    station: start + 6,
    all,
    rear: all.subarray(front),
    indices: null,
    visible: false
  }
}

export function* circusSeats(group, track, software, { cover }) {
  const map = courseTextures(group).load('/people/circus.webp')
  map.colorSpace = T.SRGBColorSpace
  const material = new T.MeshBasicMaterial({ map, vertexColors: true, alphaTest: 0.32, side: T.DoubleSide })
  const levels = terraces(software)
  const tiers = []
  const rail = frontRows(group, software, levels[0].height)
  const batch = { position: [], colour: [], tex: [] }
  for (const bay of circusBays()) {
    tiers.push(spectators(bay, levels, cover, batch))
    yield
  }
  // Compact the visible blocks into a single index buffer. Apart from
  // the rare change to the visible set, replaying the crowd only moves
  // the viewer-facing planes and the live seats' UVs.
  const g = new T.BufferGeometry()
  const xyz = new T.Float32BufferAttribute(batch.position, 3).setUsage(T.DynamicDrawUsage)
  const uv = new T.Float32BufferAttribute(batch.tex, 2).setUsage(T.DynamicDrawUsage)
  const index = new T.BufferAttribute(new Uint16Array((xyz.count / 4) * 6), 1).setUsage(T.DynamicDrawUsage)
  g.setAttribute('position', xyz)
  g.setAttribute('uv', uv)
  g.setAttribute('color', new T.Float32BufferAttribute(batch.colour, 3))
  g.setIndex(index)
  g.setDrawRange(0, 0)
  const mesh = new T.Mesh(g, material)
  mesh.name = 'Circus · terraces'
  mesh.frustumCulled = false
  mesh.visible = false
  group.add(mesh)
  const frustum = new T.Frustum(),
    matrix = new T.Matrix4()
  return (time, camera, scale, live, me) => {
    if (!camera?.isPerspectiveCamera) return
    // The main scenery pass has already refreshed matrixWorldInverse.
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(matrix, camera.coordinateSystem, camera.reversedDepth)
    const range = scale < 0.8 ? 171 : 249
    let changed = false
    const ready = (!inWorker && typeof Image === 'undefined') || !!map.image
    for (const tier of tiers) {
      const { bounds, draw, station } = tier
      const visible =
        ready && bounds.distanceToPoint(camera.position) < range && frustum.intersectsBox(bounds)
      tier.near = false
      tier.visible = visible
      if (visible) draw(xyz, uv, camera.position, time, me ? track.gap(station - me.s) : 0, live && !!me)
    }
    rail(tiers, time, camera, frustum, scale, track, live ? me : null)
    for (const tier of tiers) {
      const indices = tier.visible ? (tier.near ? tier.rear : tier.all) : null
      if (tier.indices !== indices) changed = true
      tier.indices = indices
    }
    if (!changed) return
    let end = 0
    for (const tier of tiers) {
      if (!tier.visible) continue
      index.array.set(tier.indices, end)
      end += tier.indices.length
    }
    mesh.visible = end > 0
    g.setDrawRange(0, end)
    if (end) index.needsUpdate = true
  }
}
