import * as T from 'three'
import { courseTextures } from './textures.js'
import { nearbyInstances } from './instances.js'
import { dividerRoom } from './ribbons.js'
import { medianProfile } from './median.js'

// Roman cippi have a broad bed, a weathered shaft and a rounded head.
// Bellfort's short, square cart guards have a simple chamfer instead.
function marker(roman) {
  const profile = roman
    ? [
        [0.53, 0],
        [0.53, 0.42],
        [0.43, 0.46],
        [0.405, 0.89],
        [0.35, 0.965],
        [0.26, 1],
        [0, 1]
      ]
    : [
        [0.69, 0],
        [0.62, 0.91],
        [0.48, 1],
        [0, 1]
      ]
  const g = new T.LatheGeometry(
    profile.map(p => new T.Vector2(...p)),
    roman ? 8 : 4
  )
  if (!roman) g.rotateY(Math.PI / 4)
  const { position } = g.attributes
  const color = []
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i),
      x = position.getX(i),
      z = position.getZ(i)
    const chips = Math.sin(x * 23 + z * 12 + y * 27)
    const value = (0.24 + 0.68 * Math.min(1, y * 1.22)) * (0.9 + 0.1 * chips)
    color.push(value, value, value)
    position.setY(i, y - 0.026 * y * chips)
  }
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  return g
}

function upright() {
  const g = new T.CylinderGeometry(0.62, 0.72, 1, 4, 1, false, Math.PI / 4)
  g.translate(0, 0.5, 0)
  const { position } = g.attributes
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) > 0.9) position.setY(i, 1 - 0.085 * position.getX(i) + 0.029 * position.getZ(i))
  }
  g.computeVertexNormals()
  return g
}

// Broken talus has a buried toe, an uneven ridge and a broad, battered
// face. Displace by position so the faces on either side of a crack meet.
function outcrop() {
  const g = new T.DodecahedronGeometry(0.5)
  const { position, uv } = g.attributes
  const color = []
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i)
    const rough = Math.sin(x * 14 + y * 23 - z * 7)
    const h = 0.49 + y + 0.076 * rough - 0.14 * Math.abs(z)
    const radius = 1.05 + rough * 0.16 - 0.29 * h
    position.setXYZ(i, x * radius, h, z * radius)
    uv.setXY(i, 0.38 + z * 0.62 + x * 0.16, 0.3 + h * 0.42 - x * 0.21)
    const v = (0.26 + h * 0.91) * (0.91 + rough * 0.15)
    color.push(v, v, v)
  }
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  g.computeVertexNormals()
  return g
}

// Only the narrow planted verge is available at a fork. Follow the
// same median limits as the timber strips and keep both entrances clear.
export function vergePosts(scene, track, timber, cull) {
  const posts = new Map()
  const dummy = new T.Object3D()
  const ends = new Set()

  function place(section, profile) {
    const { start, end, route, divider, edge, cut } = section
    const { leg, pitch, colour, top, split, rock } = profile
    if (!pitch) return
    const steps = Math.ceil((end - start) / pitch)
    const key = rock ? 'Talus' : split ? 'Mortised posts' : 'Road stones'
    if (!posts.has(key)) posts.set(key, { matrices: [], tones: [] })
    const { matrices, tones } = posts.get(key)
    for (const side of [-1, 1]) {
      const offset = edge(side, rock ? 0.335 : 0.274)
      const median = divider(side)
      for (let i = 0; i < steps + (split ? 1 : 0); i++) {
        const t = split ? i / steps : (i + 0.51 + 0.23 * Math.sin(4.31 * i + side)) / steps
        const s = start + (end - start) * t
        // A fork can have a raised rail long before a full post fits.
        // Neck the timber with its beam. Leave loose stones off the tip.
        const width = median ? Math.min(leg, dividerRoom(cut, s) * 0.25) : leg
        if (median && (medianProfile(cut, s).rail < 0.97 || (!split && width < leg))) continue
        const p = track.sample(s, typeof offset === 'number' ? offset : offset(s), route)
        if (split && (i === 0 || i === steps)) {
          const at = Math.round(p.x * 10) + '/' + Math.round(p.z * 10)
          if (ends.has(at)) continue
          ends.add(at)
        }
        const phase = 2.181 * s + 5.1 * side
        if (rock) {
          const block = 0.82 + 0.19 * Math.sin(phase + 0.25)
          const size = leg * block
          dummy.position.set(p.x, p.y - 0.115, p.z)
          dummy.rotation.set(
            0.18 * Math.sin(phase),
            -p.heading + 0.22 * Math.cos(3.41 * s),
            0.17 * Math.sin(phase),
            'YXZ'
          )
          dummy.scale.set(size, (top + 0.15) * (1 + 0.31 * Math.sin(3.6 * s)), 1.84 * size)
          dummy.updateMatrix()
          matrices.push(dummy.matrix.clone())
          tones.push(new T.Color(colour).multiplyScalar(0.79 + 0.31 * Math.cos(phase + 2.19)))
          continue
        }
        const foot = median ? 0.014 : -0.095
        const height = top + (split ? 0.157 : 0.46) + (split ? 0.044 : 0.115) * Math.sin(phase)
        dummy.position.set(p.x, p.y + foot, p.z)
        const sway = width / leg
        dummy.rotation.set(
          0,
          -p.heading + 0.085 * sway * Math.cos(phase),
          0.036 * sway * Math.sin(phase * 2),
          'YXZ'
        )
        dummy.scale.set(width, height - foot, leg * (1 + 0.11 * Math.sin(phase)))
        dummy.updateMatrix()
        matrices.push(dummy.matrix.clone())
        tones.push(new T.Color(colour).multiplyScalar(0.89 + 0.2 * Math.cos(4.73 * s)))
      }
    }
  }

  function flush() {
    for (const [key, { matrices, tones }] of posts) {
      if (!matrices.length) continue
      const post = key === 'Mortised posts'
      const rock = key === 'Talus'
      const geo = rock ? outcrop() : post ? upright() : marker(track.id === 'delta')
      let mat = post && timber
      if (!mat) {
        let map = null
        if (rock) {
          const scan = track.id === 'spire' ? 'seam' : 'plate'
          map = courseTextures(scene).load('/caldera/' + scan + '.webp')
          map.colorSpace = T.SRGBColorSpace
          map.wrapS = map.wrapT = T.RepeatWrapping
          map.anisotropy = 4
        }
        mat = new T.MeshLambertMaterial({ map, vertexColors: !post, flatShading: true })
      }
      const mesh = new T.InstancedMesh(geo, mat, matrices.length)
      mesh.name = key
      mesh.castShadow = mesh.receiveShadow = true
      mesh.setColorAt(0, tones[0])
      cull.push(nearbyInstances(mesh, matrices, 212, tones))
      scene.add(mesh)
    }
  }
  return { place, flush }
}
