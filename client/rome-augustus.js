import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { asset } from './assets.js'
import { texture, courseTextures } from './textures.js'

// High relief after Giacomo Brogi's photograph of the Prima Porta. The
// indexed mesh includes a return face and closed rims around the arms.
function marble(bytes) {
  const [count, faces] = new Uint32Array(bytes, 0, 2)
  const samples = new Int16Array(bytes, 8, count * 4)
  const pos = new Float32Array(count * 3)
  const colour = new Uint8Array(count * 3)
  for (let i = 0; i < count; i++) {
    const offset = 4 * i
    for (let j = 0; j < 3; j++) pos[i * 3 + j] = samples[offset + j] * (13.5 / 610)
    const shade = samples[offset + 3]
    colour[i * 3] = shade
    colour[i * 3 + 1] = shade * 0.926
    colour[i * 3 + 2] = shade * 0.78
  }
  const mesh = new T.BufferGeometry()
  mesh.setAttribute('position', new T.BufferAttribute(pos, 3))
  mesh.setAttribute('color', new T.BufferAttribute(colour, 3, true))
  mesh.setIndex(new T.BufferAttribute(new Uint16Array(bytes, 8 + count * 8, faces * 3), 1))
  mesh.computeVertexNormals()
  return mesh
}

export function addAugustus(group, track, software) {
  const p = track.sample(1763, 20),
    approach = track.sample(1704)
  const monument = new T.Group()
  monument.name = 'Augustus · Prima Porta'
  monument.position.set(p.x, p.y, p.z)
  monument.rotation.y = Math.atan2(approach.x - p.x, approach.z - p.z)
  group.add(monument)
  const pieces = []
  function course(width, depth, bottom, height, tone) {
    const geometry = new T.BoxGeometry(width, height, depth)
    const uv = geometry.attributes.uv
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (uv.getX(i) * width) / 5, (uv.getY(i) * height) / 4)
    }
    geometry.translate(0, bottom + height * 0.5, 0)
    const colour = new T.Color(tone)
    const tint = new Float32Array(geometry.attributes.position.count * 3)
    for (let i = 0; i < tint.length; i += 3) colour.toArray(tint, i)
    geometry.setAttribute('color', new T.BufferAttribute(tint, 3))
    pieces.push(geometry)
  }
  const lip = 0xffe1b7,
    stone = 0xd2a677
  course(10, 8, -10, 10, 0x99705a)
  course(9.6, 7.6, 0, 0.46, stone)
  course(9.1, 7.1, 0.46, 0.42, lip)
  course(8.5, 6.5, 0.88, 0.33, stone)
  course(8.1, 6.1, 1.21, 0.24, lip)
  course(7.6, 5.6, 1.45, 2.74, stone)
  course(8, 6, 4.19, 0.31, 0x805337)
  course(8.3, 6.3, 4.5, 0.18, stone)
  course(8.8, 6.8, 4.68, 0.36, lip)
  course(7, 5.2, 5.04, 0.24, stone)
  const ashlar = courseTextures(group).load('/lido/ashlar.webp')
  ashlar.wrapS = ashlar.wrapT = T.RepeatWrapping
  ashlar.colorSpace = T.SRGBColorSpace
  const pedestal = new T.Mesh(
    mergeGeometries(pieces),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.83, map: ashlar })
  )
  pedestal.castShadow = pedestal.receiveShadow = true
  monument.add(pedestal)
  const plaque = texture(512, 192, c => {
    c.fillStyle = '#563428'
    c.fillRect(0, 0, 512, 192)
    c.strokeStyle = '#e5b158'
    c.lineWidth = 5
    c.strokeRect(8, 8, 496, 176)
    c.lineWidth = 2
    c.strokeRect(16, 16, 480, 160)
    c.textAlign = 'center'
    c.fillStyle = '#ffda84'
    c.font = 'bold 39px serif'
    c.fillText('S · P · Q · R', 256, 66)
    c.font = 'bold 68px serif'
    c.fillText('AVGVSTVS', 256, 145)
  })
  const inscription = new T.Mesh(
    new T.PlaneGeometry(6.3, 2.36),
    new T.MeshStandardMaterial({ map: plaque, roughness: 0.6 })
  )
  inscription.position.set(0, 2.82, 2.82)
  monument.add(inscription)
  const figure = new T.Mesh(
    new T.BufferGeometry(),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: T.DoubleSide })
  )
  figure.position.y = 4.84
  figure.castShadow = !software
  figure.visible = false
  monument.add(figure)
  let active = true
  figure.material.addEventListener('dispose', () => {
    active = false
  })
  // Register with Three's manager so inspections and bakes wait for this mesh.
  new T.FileLoader().setResponseType('arraybuffer').load(asset('/rome/augustus.bin'), bytes => {
    if (!active) return
    figure.geometry = marble(bytes)
    figure.visible = true
    group.userData.sceneryRevision = (group.userData.sceneryRevision || 0) + 1
  })
}
