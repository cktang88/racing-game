import { surfaceLoader } from './surface-loader.js'
import { asset } from './assets.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { charts, lightSurface } from './garage-uv.js'
import { texture } from './textures.js'

const tau = 2 * Math.PI

// Draw architecture in metres. Most assemblies are permanently fixed.
// Merge by finish so, for example, all drawer pulls share a submission.
export function fabrication(group, loaded) {
  const manager = new T.LoadingManager()
  manager.onLoad = loaded
  manager.setURLModifier(asset)
  const loader = surfaceLoader(manager)
  const plain = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.71, metalness: 0.19 })
  const alloy = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.68 })
  const luminous = new T.MeshBasicMaterial({ vertexColors: true })
  const batches = new Map()
  const atlas = charts()
  const light = loader.load('/garage/lighting.webp')
  light.anisotropy = 4
  const m4 = new T.Matrix4(),
    q = new T.Quaternion()
  const vec = new T.Vector3(),
    scale = new T.Vector3()
  const up = new T.Vector3(0, 1, 0)
  const euler = new T.Euler()
  const cube = new T.BoxGeometry()
  const drum = new T.CylinderGeometry(0.5, 0.5, 1, 16)
  const pane = new T.PlaneGeometry()
  function shape(geo, x, y, z, w, h, d, colour, finish = plain, rx = 0, ry = 0, rz = 0) {
    const g = geo.clone()
    if (!batches.has(finish)) batches.set(finish, [])
    const orient = rx?.isQuaternion ? rx : q.setFromEuler(euler.set(rx, ry, rz, 'YXZ'))
    m4.compose(vec.set(x, y, z), orient, scale.set(w, h, d))
    g.applyMatrix4(m4)
    if (finish.isMeshStandardMaterial) atlas.map(g, w, h, d, !!finish.map)
    if (finish.vertexColors) {
      const col = new T.Color(colour)
      const rgb = new Float32Array(g.attributes.position.count * 3)
      for (let i = 0; i < rgb.length; i += 3) col.toArray(rgb, i)
      g.setAttribute('color', new T.BufferAttribute(rgb, 3))
    }
    batches.get(finish).push(g)
  }
  const box = (...params) => shape(cube, ...params)
  const tube = (...params) => shape(drum, ...params)
  const sign = (mat, x, y, z, w, h, rx = 0, ry = 0) => shape(pane, x, y, z, w, h, 1, 0xffffff, mat, rx, ry)
  const end = new T.Vector3()
  function beam(a, b, r, col, finish = plain, section = r, circular = false) {
    const [x, y, z] = a
    const delta = end.fromArray(b).sub(vec.fromArray(a))
    const dist = delta.length()
    const axis = q.setFromUnitVectors(up, delta.normalize())
    shape(
      circular ? drum : cube,
      (x + b[0]) * 0.5,
      (y + b[1]) * 0.5,
      (z + b[2]) * 0.5,
      r,
      dist,
      section,
      col,
      finish,
      axis
    )
  }
  function arc(x, y, z, r, t, colour, finish = alloy, rx = 0, ry = 0, n = 32) {
    const g = new T.TorusGeometry(r, t, 8, n)
    shape(g, x, y, z, 1, 1, 1, colour, finish, rx, ry)
    g.dispose()
  }
  function scan(id, u, v, tint, rough, metal, normal) {
    const layer = file => {
      const t = loader.load('/garage/' + id + '-' + file + '.webp')
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.repeat.set(u, v)
      t.anisotropy = 4
      return t
    }
    const map = layer('Diffuse'),
      arm = layer('arm')
    map.colorSpace = T.SRGBColorSpace
    return new T.MeshStandardMaterial({
      name: 'Workshop ' + id,
      color: tint,
      map,
      normalMap: layer('nor_gl'),
      normalScale: new T.Vector2(normal, normal),
      aoMap: arm,
      roughnessMap: arm,
      roughness: rough,
      metalness: metal
    })
  }
  function label(w, h, draw, intensity = 1, alpha = false) {
    const map = texture(w, h, draw)
    map.wrapS = map.wrapT = T.ClampToEdgeWrapping
    const mat = new T.MeshBasicMaterial({ map, transparent: alpha, depthWrite: !alpha })
    mat.color.setScalar(intensity)
    return mat
  }
  function* flush() {
    group.userData.layout = atlas.pack()
    yield
    const coats = new Set()
    function lightCoat(material) {
      if (!material.isMeshStandardMaterial || coats.has(material)) return
      coats.add(material)
      lightSurface(material, light)
    }
    for (const mesh of group.children) if (mesh.material) lightCoat(mesh.material)
    for (const [material, parts] of batches) {
      lightCoat(material)
      const geometry = mergeGeometries(parts, false)
      const mesh = new T.Mesh(geometry, material)
      mesh.name = material.name || 'Workshop hardware'
      for (const g of parts) g.dispose()
      group.add(mesh)
      yield
    }
    batches.clear()
  }
  return { box, tube, beam, arc, sign, shape, scan, label, flush, loader, plain, luminous, alloy, atlas }
}

export function typography(kit) {
  const { label } = kit
  const billboard = label(
    1536,
    256,
    (c, w, h) => {
      c.fillStyle = '#0b1622'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#313c44'
      for (let i = 0; i < h; i += 7) c.fillRect(0, i, w, 2)
      c.fillStyle = '#010913'
      for (let x = 2; x < w; x += 16)
        for (let y = 2; y < h; y += 14) {
          c.beginPath()
          c.arc(x + (y % 4) * 3, y, 3, 0, tau)
          c.fill()
        }
      for (const s of [1, -1]) {
        c.save()
        c.translate(s < 0 ? 47 : w - 215, 60)
        c.transform(1, 0, -0.26, 1, 42, 0)
        for (let i = 0; i < 5; i++) {
          c.fillStyle = i === 4 ? '#f54b27' : i === 3 ? '#08e7ff' : '#41525e'
          c.fillRect(i * 27, 0, 14, 125)
        }
        c.restore()
      }
      c.fillStyle = '#bcc5cb'
      c.font = '600 20px sans-serif'
      c.textAlign = 'center'
      c.fillText('M  O  T  O  R  S  P  O  R  T      /      C  O  S  T  A     L  I  D  O', w * 0.5, 228)
    },
    1.62
  )
  const logo = kit.loader.load('/garage/lettering.png', tex => {
    const canvas = billboard.map.image
    const c = canvas.getContext('2d')
    c.shadowColor = '#d74b2c'
    c.shadowBlur = 17
    c.drawImage(tex.image, 260, 27, 1016, 154)
    billboard.map.needsUpdate = true
    tex.dispose()
  })
  logo.name = 'Bay lettering'
  const plate = label(
    512,
    256,
    (c, w, h) => {
      c.fillStyle = '#e84516'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#19202a'
      c.fillRect(0, 0, 194, h)
      c.textAlign = 'center'
      c.font = '900 68px sans-serif'
      c.fillStyle = '#f2f1e6'
      c.fillText('PIT', 96, 127)
      c.font = 'bold 26px sans-serif'
      c.fillText('SERVICE', 96, 172)
      c.font = 'italic 900 228px sans-serif'
      c.fillText('03', 344, 211, 240)
    },
    0.97
  )
  const hatch = label(
    512,
    128,
    (c, w, h) => {
      c.fillStyle = '#ff9a17'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#252229'
      c.transform(1, 0, -0.62, 1, 0, 0)
      for (let i = -128; i < w + 128; i += 128) c.fillRect(i, 0, 64, h)
    },
    0.75
  )
  hatch.map.wrapS = T.RepeatWrapping
  hatch.map.repeat.x = 2
  const chart = label(
    640,
    384,
    (c, w, h) => {
      c.fillStyle = '#06141d'
      c.fillRect(0, 0, w, h)
      c.strokeStyle = '#284052'
      c.lineWidth = 1
      for (let i = 0; i < w; i += 20) {
        c.beginPath()
        c.moveTo(i, 54)
        c.lineTo(i, h)
        c.stroke()
      }
      for (let y = 54; y < h; y += 20) {
        c.beginPath()
        c.moveTo(0, y)
        c.lineTo(w, y)
        c.stroke()
      }
      c.fillStyle = '#ff4421'
      c.fillRect(0, 0, 84, 46)
      c.fillStyle = '#d3d6cd'
      c.font = 'bold 26px sans-serif'
      c.fillText('03      /      POWERTRAIN     +     RPM', 18, 32)
      for (let j = 0; j < 3; j++) {
        c.strokeStyle = ['#fdd13c', '#44efea', '#fd3423'][j]
        c.lineWidth = 5
        c.beginPath()
        for (let i = 0; i < 630; i += 2) {
          const t = i / 630,
            v = j === 0 ? Math.sin(t * 2.05) : j === 1 ? 0.4 + Math.sin(t * 3.45) * 0.4 : 1 - t * t
          c.lineTo(8 + i, 343 - 228 * v + Math.sin(i * 2 + j) * 3)
        }
        c.stroke()
      }
    },
    1.3
  )
  return { billboard, plate, hatch, chart }
}
