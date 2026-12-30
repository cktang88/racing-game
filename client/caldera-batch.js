import { finishBuild } from './build-steps.js'
import * as T from 'three'
import { fixedTile, indexCellSteps } from './road-culling.js'
import { basin } from './caldera-basin.js'
import { groundLightSteps } from './caldera-light.js'

// Use linear colour and hard faces on steelwork, continuous normal strips
// on the cliffs. One growable typed buffer per cell keeps the staging
// footprint independent of the number of authored features on the route.
const palette = new Map()
// Much of the scanned ground and cliff wall sits behind the pits, train
// and basalt towers. Draw those first to avoid shading through them.
const terrain = new Set(['rock', 'fault', 'vault', 'talus', 'earth'])
export class Batch {
  count = 0
  used = 0
  capacity = 0
  seams = []
  grow() {
    this.capacity = this.capacity ? this.capacity * 2 : 128
    const more = (old, stride, Type = Float32Array) => {
      const next = new Type(this.capacity * stride)
      if (old) next.set(old)
      return next
    }
    this.positions = more(this.positions, 3)
    this.colors = more(this.colors, 3)
    this.uvs = more(this.uvs, 2)
    this.indices = more(this.indices, 6, this.capacity <= 65535 ? Uint16Array : Uint32Array)
  }
  vertex(point, rgb, shade = 1, u = 0, v = 0) {
    if (this.count === this.capacity) this.grow()
    const i = this.count++,
      p = i * 3
    this.positions[p] = point[0]
    this.positions[p + 1] = point[1]
    this.positions[p + 2] = point[2]
    this.uvs[i * 2] = u
    this.uvs[i * 2 + 1] = v
    let c = palette.get(rgb)
    if (!c) {
      c = new T.Color(rgb)
      palette.set(rgb, c)
    }
    this.colors[p] = c.r * shade
    this.colors[p + 1] = c.g * shade
    this.colors[p + 2] = c.b * shade
    return i
  }
  repeat(index, u, v) {
    if (this.count === this.capacity) this.grow()
    const i = this.count++,
      p = index * 3
    this.positions.copyWithin(i * 3, p, p + 3)
    this.colors.copyWithin(i * 3, p, p + 3)
    this.uvs[i * 2] = u
    this.uvs[i * 2 + 1] = v
    this.seams.push(index, i)
    return i
  }
  triangle(a, b, c) {
    this.indices[this.used++] = a
    this.indices[this.used++] = b
    this.indices[this.used++] = c
  }
  quad(a, b, c, d) {
    this.triangle(a, b, c)
    this.triangle(a, c, d)
  }
  join(a, b) {
    for (let i = 1; i < a.length; i++) this.quad(a[i - 1], a[i], b[i], b[i - 1])
  }
  face(points, rgb, shade = 1, uv) {
    const first = this.count
    for (let i = 0; i < points.length; i++) {
      const p = points[i]
      const u = uv ? uv[i * 2] : p[0] / 8 + p[2] / 7
      const v = uv ? uv[i * 2 + 1] : p[1] / 6 + p[2] / 18
      const index = this.vertex(p, rgb, Array.isArray(shade) ? shade[i] : shade, u, v)
      if (i >= 2) this.triangle(first, index - 1, index)
    }
  }
  build(group, material, label, cast) {
    if (!this.used) return
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(this.positions.slice(0, this.count * 3), 3))
    g.setAttribute('uv', new T.BufferAttribute(this.uvs.slice(0, this.count * 2), 2))
    if (material.vertexColors)
      g.setAttribute('color', new T.BufferAttribute(this.colors.slice(0, this.count * 3), 3))
    if (material.aoMap?.channel === 1) {
      const uv = new Float32Array(this.count * 2)
      for (let i = 0, j = 0; i < this.count * 3; i += 3) {
        uv[j++] = (this.positions[i] - basin.x) / basin.size
        uv[j++] = (this.positions[i + 2] - basin.z) / basin.size
      }
      g.setAttribute('uv1', new T.BufferAttribute(uv, 2))
    }
    g.setIndex(new T.BufferAttribute(this.indices.slice(0, this.used), 1))
    if (!material.isMeshBasicMaterial) {
      g.computeVertexNormals()
      const normal = g.getAttribute('normal')
      const temp = new T.Vector3(),
        right = new T.Vector3()
      const heightUV = material.displacementMap ? g.getAttribute('uv').clone() : null
      if (heightUV) {
        material.displacementMap.channel = 1
        g.setAttribute('uv1', heightUV)
      }
      // The first vertex of a mesa crown can have three copies. Fold
      // normals back towards the source, then broadcast the same normal
      // and displacement UV to the whole chain. The cap keeps its own
      // horizontal colour and detail chart without opening a sky crack.
      for (let i = this.seams.length - 2; i >= 0; i -= 2) {
        const a = this.seams[i],
          b = this.seams[i + 1]
        temp.fromBufferAttribute(normal, a).add(right.fromBufferAttribute(normal, b))
        normal.setXYZ(a, temp.x, temp.y, temp.z)
      }
      for (let i = 0; i < this.seams.length; i += 2) {
        const a = this.seams[i],
          b = this.seams[i + 1]
        temp.fromBufferAttribute(normal, a).normalize()
        normal.setXYZ(a, temp.x, temp.y, temp.z)
        normal.copyAt(b, normal, a)
        if (heightUV) heightUV.copyAt(b, heightUV, a)
      }
    }
    g.computeBoundingSphere()
    g.computeBoundingBox()
    if (material.displacementMap) {
      g.boundingSphere.radius += material.displacementScale
      g.boundingBox.expandByScalar(material.displacementScale)
    }
    const mesh = new T.Mesh(g, material)
    mesh.name = 'Caldera · ' + label
    mesh.castShadow = cast
    mesh.receiveShadow = !material.isMeshBasicMaterial
    if (label === 'umbra') mesh.renderOrder = -2
    if (terrain.has(label) && !material.transparent) mesh.renderOrder = 4
    group.add(mesh)
    return mesh
  }
}

const span = {
  basalt: 129,
  tube: 129,
  current: 177,
  incandescent: 145,
  earth: 174,
  rock: 154,
  fault: 154,
  vault: 154,
  brush: 92,
  talus: 93,
  skin: 114,
  umbra: 110
}
const range = {
  earth: 366,
  brush: 125,
  talus: 135,
  skin: 147,
  timber: 255,
  strand: 255,
  umbra: 148,
  brine: 337,
  incandescent: 349,
  bulbs: 185,
  print: 276,
  glow: 120
}

// The outer boxes group several landforms under one material. Inside
// them, reject complete spans of triangle indices. Moving meshes use
// their own batches and never enter this world-space visibility pass.
function* sectors(m, label) {
  const count = m.geometry.index.count
  if (count < 1240) return
  const stride = (label === 'earth' ? 32 : label === 'skin' ? 128 : 48) * 3
  const ends = []
  for (let i = stride; i < count; i += stride) ends.push(i)
  ends.push(count)
  const { displacementMap, displacementBias, displacementScale } = m.material
  const guard = displacementMap
    ? Math.max(Math.abs(displacementBias), Math.abs(displacementScale + displacementBias))
    : 0
  return yield* indexCellSteps(m, ends, guard + 0.06)
}

// Keep the horizon and tall landmarks. Cull fine ground cover, lamps
// and local contact decals by their nearest extent, never the centroid.
export function batches(group, materials) {
  const tiles = new Map()
  function batch(label, x = 0, z = 0, cast = false, limit = 0) {
    const width = span[label] || 229
    const key =
      label +
      '/' +
      Number(cast) +
      '/' +
      limit +
      '/' +
      Math.floor((x + 115) / width) +
      '/' +
      Math.floor((z + 53) / width)
    let tile = tiles.get(key)
    if (!tile) {
      tile = { label, cast, limit, mesh: new Batch() }
      tiles.set(key, tile)
    }
    return tile.mesh
  }
  function build(track) {
    return finishBuild(buildSteps(track))
  }

  function* buildSteps(track) {
    if (track) yield* groundLightSteps(tiles, batch, track, group, materials.umbra)
    const local = []
    for (const { label, cast, mesh, limit } of tiles.values()) {
      yield
      const m = mesh.build(group, materials[label], label, cast)
      if (!m || !track) continue
      fixedTile(m)
      if (label === 'rock' || label === 'fault' || label === 'vault') {
        m.userData.mesa = true
      }
      // Steelwork inside the mine and on the two crossings disappears
      // behind terrain. Keep the finer train, fixtures and lettering near
      // their supports. Tall skyline machines have no distance cutoff.
      const structure = cast && (label === 'hardware' || label === 'siding')
      m.userData.range = limit || (structure ? 266 : range[label] || 0)
      m.userData.fixedRange = !!limit || structure
      local.push({ m, compact: yield* sectors(m, label) })
    }
    tiles.clear()
    palette.clear()
    const frustum = new T.Frustum(),
      matrix = new T.Matrix4()
    return function cull(camera, scale = 1, sunMap = true) {
      if (!camera?.isPerspectiveCamera) {
        for (const { m, compact } of local) {
          compact?.(null)
          m.visible = true
          m.layers.set(0)
        }
        return
      }
      camera.updateMatrixWorld()
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      frustum.setFromProjectionMatrix(matrix, camera.coordinateSystem, camera.reversedDepth)
      const hidden = group.userData.deckOcclusion?.forView(camera)
      const factor = scale < 0.8 ? 0.72 : 1
      for (const { m, compact } of local) {
        const box = m.geometry.boundingBox
        const distance = m.userData.range
        const cast = sunMap && m.castShadow
        const d = distance || cast ? box.distanceToPoint(camera.position) : 0
        if (distance && d >= distance * (m.userData.fixedRange ? 1 : factor)) {
          m.visible = false
          continue
        }
        const seen = frustum.intersectsBox(box)
        m.visible = seen || (cast && d < 72)
        // Layer one is only visible to the sun. Restore the entire
        // caster when shadows return, even after a camera cut.
        m.layers.set(seen ? 0 : 1)
        if (!m.visible || !compact) continue
        if (!cast) m.visible = compact(frustum, null, hidden)
        else if (m.geometry.drawRange.count < m.geometry.index.count) compact(null)
      }
    }
  }
  return { batch, build, buildSteps }
}
