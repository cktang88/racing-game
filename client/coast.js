import * as T from 'three'
import { LENGTH, sample } from '../shared/track.js'
import { RAMPS, MUD, PADS } from '../shared/sim.js'

export function texture(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 8
  return map
}

function paintRoad(c, w, h) {
  let seed = 173
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  c.fillStyle = '#4b5058'
  c.fillRect(0, 0, w, h)
  // Accumulated rubber on both wheel paths in each lane.
  for (const lane of [0.2, 0.5, 0.8])
    for (const wheel of [-1, 1]) {
      const x = w * (lane + 0.052 * wheel),
        r = w * 0.042
      const g = c.createLinearGradient(x - r, 0, x + r, 0)
      g.addColorStop(0, '#10142000')
      g.addColorStop(0.45, '#10142037')
      g.addColorStop(0.6, '#10142031')
      g.addColorStop(1, '#10142000')
      c.fillStyle = g
      c.fillRect(x - r, 0, r * 2, h)
    }
  for (let i = 0; i < 320; i++) {
    c.fillStyle = 'rgba(8,15,27,.07)'
    c.fillRect(rand() * w, rand() * h, rand() * 4, rand() * 500)
  }
  for (let i = 0; i < 9; i++) {
    const x = rand() * w,
      y = rand() * h
    for (let side = 0; side < 2; side++) {
      c.beginPath()
      c.moveTo(x + side * 100, y)
      c.quadraticCurveTo(x + side * 100 - 30, y - 150, x + side * 100 + 40, y - 360)
      c.lineWidth = 9
      c.strokeStyle = 'rgba(10,15,24,.12)'
      c.stroke()
    }
  }
  for (const side of [1, -1]) {
    c.fillStyle = 'rgba(246,247,237,.85)'
    c.fillRect(w * (0.5 + side * 0.45) - 6, 0, 12, h)
    for (let i = 0; i < 2; i++) c.fillRect(w * (0.5 + side * 0.15) - 4, (i * h) / 2, 8, h / 5)
    const grad = c.createLinearGradient(w / 2 + (side * w) / 2, 0, w / 2 + side * w * 0.39, 0)
    grad.addColorStop(0, '#091323be')
    grad.addColorStop(1, '#08122200')
    c.fillStyle = grad
    c.fillRect(w / 2, 0, (side * w) / 2, h)
  }
}

const flat = (map, options = {}) => new T.MeshBasicMaterial({ map, side: T.DoubleSide, ...options })
const colorMat = color => new T.MeshLambertMaterial({ color, side: T.DoubleSide })

function addSea(scene) {
  const pano = new T.TextureLoader().load('/amalfi.webp')
  pano.colorSpace = T.SRGBColorSpace
  pano.mapping = T.EquirectangularReflectionMapping
  scene.environment = pano
  scene.environmentIntensity = 0.8
  const time = { value: 0 }
  const sky = new T.Mesh(
    new T.SphereGeometry(800, 48, 20),
    new T.ShaderMaterial({
      name: 'sky',
      uniforms: { pano: { value: pano }, time },
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `
    varying vec3 dir;
    void main() {
      dir = position;
      gl_Position = projectionMatrix * vec4(mat3(viewMatrix)*position,1.);
      gl_Position.z = gl_Position.w;
    }`,
      fragmentShader: `
    uniform sampler2D pano;
    uniform float time;
    varying vec3 dir;
    void main() {
      vec3 d=normalize(dir);
      float a=atan(d.x,-d.z);
      vec2 uv=vec2(fract(a*.31831+.945),.469+asin(clamp(d.y,-1.,1.))*.81);
      float water=smoothstep(.0,.16,-d.y);
      vec2 swell=sin(vec2(uv.y*570.,uv.x*110.)+time*.92);
      uv+=water*.00095*(swell+sin(swell.yx*8.+uv*490.+time*1.7));
      // Crossfade the ends of the panorama, including its mip derivative.
      vec2 base=vec2(uv.x*.94,clamp(uv.y,0.,1.));
      vec3 c=mix(textureLod(pano,base+vec2(.94,0.),0.).rgb,
                 textureLod(pano,base,0.).rgb,smoothstep(0.,.06,base.x));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
    })
  )
  sky.frustumCulled = false
  sky.renderOrder = 5
  scene.add(sky)
  scene.fog = new T.FogExp2('#d5edfc', 0.00445)
  return time
}

// Follow the same distance samples as the simulation, with independent
// heights at each edge to allow for kerbs, ramps and vertical walls.
function strip(scene, material, x1, x2, h1 = 0, h2 = h1, start = 0, end = LENGTH, repeats = 1, step = 1.8) {
  const pos = [],
    uv = [],
    index = []
  const n = Math.ceil((end - start) / step)
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      s = start + (end - start) * t
    for (const [x, h, u] of [
      [x1, h1, 0],
      [x2, h2, 1]
    ]) {
      const p = sample(s, x)
      pos.push(p.x, p.y + (typeof h === 'function' ? h(t) : h), p.z)
      uv.push(u, t * repeats)
    }
    const k = i * 2
    if (i < n) index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  const mesh = new T.Mesh(g, material)
  mesh.receiveShadow = true
  scene.add(mesh)
}

function chevrons(c, w, h, base = '#27edff') {
  c.fillStyle = '#072335'
  c.fillRect(0, 0, w, h)
  c.fillStyle = base
  c.fillRect(0, 0, 15, h)
  c.fillRect(w - 15, 0, 15, h)
  for (let i = 0; i < 3; i++) {
    const y = (i * h) / 3
    c.fillStyle = i === 0 ? 'white' : base
    c.beginPath()
    c.moveTo(35, y + h * 0.13)
    for (const p of [
      [w / 2, y + 12],
      [w - 35, y + h * 0.13],
      [w - 35, y + h * 0.29],
      [w / 2, y + h * 0.18],
      [35, y + h * 0.29]
    ])
      c.lineTo(...p)
    c.fill()
  }
}

function specials(scene) {
  const boost = flat(texture(256, 512, chevrons))
  for (const { s, x } of PADS) strip(scene, boost, x - 1.6, x + 1.6, 0.035, 0.035, s - 4, s + 4)
  const ramp = flat(texture(256, 512, (c, w, h) => chevrons(c, w, h, '#ffc227')))
  const steel = colorMat('#354956')
  const climb = t => t * 1.7 + 0.035
  for (const { s, x } of RAMPS) {
    strip(scene, ramp, x - 2.1, x + 2.1, climb, climb, s - 12, s)
    for (const d of [-2.1, 2.1]) strip(scene, steel, x + d, x + d, 0, climb, s - 12, s)
  }
  const mud = flat(
    texture(256, 512, (c, w, h) => {
      for (let i = 0; i < 3800; i++) {
        const x = Math.random() * w,
          y = Math.random() * h
        c.fillStyle = ['#77452e', '#93512e', '#693924', '#593722', '#87432a'][i % 5]
        c.beginPath()
        c.ellipse(x, y, 3 + Math.random() * 13, 5 + Math.random() * 14, 0, 0, 7)
        c.fill()
      }
      for (let i = 0; i < 1000; i++) {
        c.fillStyle = 'rgba(233,180,115,.3)'
        c.fillRect(Math.random() * w, Math.random() * h, 9 * Math.random(), 1.5)
      }
      c.fillStyle = '#351e1b88'
      for (const x of [63, 165]) c.fillRect(x, 0, 13, h)
      c.globalCompositeOperation = 'destination-out'
      for (let i = 0; i < 600; i++) {
        c.beginPath()
        c.arc(
          i % 2 ? Math.random() * w : i % 4 ? 0 : w,
          i % 2 ? (i % 3 ? h : 0) : Math.random() * h,
          Math.random() * 15,
          0,
          7
        )
        c.fill()
      }
    }),
    { alphaTest: 0.45 }
  )
  for (const { s, x } of MUD) strip(scene, mud, x - 2.5, x + 2.5, 0.035, 0.035, s - 9, s + 9)
}

function signs(scene) {
  const batches = new Map()
  function prop(mat, s, x, h, w, y, d, yaw = 0, lean = 0) {
    const p = sample(s, x),
      obj = new T.Object3D()
    obj.position.set(p.x, p.y + h, p.z)
    obj.rotation.set(0, -p.heading + yaw, lean, 'YXZ')
    obj.scale.set(w, y, d)
    obj.updateMatrix()
    if (!batches.has(mat)) batches.set(mat, [])
    batches.get(mat).push(obj.matrix)
  }
  const navy = colorMat('#172334'),
    red = colorMat('#fa383c'),
    silver = colorMat('#dde4ea')
  const pennants = ['#ff4a34', '#142030'].map(col =>
    flat(
      texture(128, 512, (c, w, h) => {
        c.fillStyle = col
        c.fillRect(0, 0, w, h)
        c.translate(0, h)
        c.rotate(-Math.PI / 2)
        c.fillStyle = 'white'
        c.font = 'italic 900 76px Arial'
        c.fillText('TURBOLIDO', 25, 90, 440)
      })
    )
  )
  for (const s of [10, 22, 34, 356, 368, 380, 740, 752, 764, 1120, 1132, 1144, 1582]) {
    for (const sign of [1, -1]) {
      prop(navy, s, 10 * sign, 3, 0.08, 6, 0.08, 0, -sign * 0.16)
      prop(pennants[s % 3 === 1 ? 1 : 0], s, sign * 10.66, 4.6, 1.1, 4.2, 0.05, -sign * 0.6, -sign * 0.16)
    }
  }
  for (const sign of [1, -1]) {
    const arrow = flat(
      texture(128, 128, (c, w, h) => {
        c.fillStyle = '#182032'
        c.fillRect(0, 0, w, h)
        c.lineWidth = 4
        c.strokeStyle = '#b8c6d5'
        c.strokeRect(2, 2, 124, 124)
        c.strokeStyle = '#ffed42'
        c.lineWidth = 32
        if (sign < 0) {
          c.translate(w, 0)
          c.scale(-1, 1)
        }
        c.beginPath()
        c.moveTo(36, 11)
        c.lineTo(92, 64)
        c.lineTo(36, 117)
        c.stroke()
      })
    )
    for (let s = 24; s < LENGTH - 50; s += 6) {
      if ((sample(s - 8).curvature + sample(s).curvature + sample(s + 8).curvature) * sign < 0.036) continue
      prop(arrow, s, -sign * 10.6, 2, 2.35, 2.1, 0.15, sign * 0.78)
      prop(navy, s, -sign * 10.6, 0.32, 0.18, 1.25, 0.18)
    }
    for (let s = 0; s < LENGTH; s += 5) prop(silver, s, sign * 9.83, 0.38, 0.19, 0.8, 0.24)
    prop(navy, 0, 10 * sign, 3.6, 0.95, 7.2, 1.35)
    prop(red, 0, 9.5 * sign, 3.2, 0.13, 6.5, 1.46)
  }
  const start = flat(
    texture(2048, 256, (c, w, h) => {
      c.fillStyle = '#10202f'
      c.fillRect(0, 0, w, h)
      c.fillStyle = 'white'
      c.font = 'italic 900 188px Arial'
      c.textAlign = 'center'
      c.fillText('TURBOLIDO', w / 2, 190, 1330)
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 4; j++)
          if ((i + j) % 2 === 0) {
            c.fillRect(64 * i, 64 * j, 64, 64)
            c.fillRect(w - 64 * (i + 1), 64 * j, 64, 64)
          }
    })
  )
  prop(start, 0, 0, 6.65, 21, 2.45, 1.6)
  prop(red, 0, 0, 5.4, 21, 0.12, 1.61)
  for (const [mat, matrices] of batches) {
    const mesh = new T.InstancedMesh(new T.BoxGeometry(), mat, matrices.length)
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m))
    mesh.castShadow = true
    scene.add(mesh)
  }
}

function pavement(light) {
  const loader = new T.TextureLoader()
  const map = texture(1536, 1536, paintRoad)
  const size = map.image.width / 2
  loader.load('/road/diff.jpg', source => {
    // Coat the lane markings and wheel paths with a tiled scan in UV space.
    const ctx = map.image.getContext('2d')
    ctx.save()
    ctx.globalCompositeOperation = 'overlay'
    ctx.globalAlpha = 0.43
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) ctx.drawImage(source.image, size * i, size * j, size, size)
    ctx.restore()
    map.needsUpdate = true
    source.dispose()
  })
  if (light) return new T.MeshLambertMaterial({ map })
  function roadMap(file) {
    const t = loader.load('/road/' + file + '.jpg')
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.repeat.set(2, 2)
    t.anisotropy = 4
    return t
  }
  const arm = roadMap('arm')
  return new T.MeshStandardMaterial({
    map,
    roughnessMap: arm,
    roughness: 0.88,
    aoMap: arm,
    normalMap: roadMap('nor_gl'),
    normalScale: new T.Vector2(0.58, 0.58)
  })
}

export function buildCoast(scene, light = false) {
  const time = addSea(scene)
  const asphalt = pavement(light)
  strip(scene, asphalt, -9, 9, 0, 0, 0, LENGTH, 89)
  const check = flat(
    texture(256, 128, (c, w, h) => {
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 2; j++) {
          c.fillStyle = (i + j) % 2 === 0 ? '#fff' : '#181e24'
          c.fillRect(i * 64, j * 64, 64, 64)
        }
    })
  )
  check.map.repeat.x = 8
  strip(scene, check, -9, 9, 0.022, 0.022, -0.6, 0.6)
  const kerb = flat(
    texture(64, 128, c => {
      c.fillStyle = '#ef3530'
      c.fillRect(0, 0, 64, 64)
      c.fillStyle = '#f3f2ef'
      c.fillRect(0, 64, 64, 64)
    })
  )
  const barrier = flat(
    texture(64, 512, c => {
      c.fillStyle = '#edf3f5'
      c.fillRect(0, 0, 64, 512)
      c.fillStyle = '#e83c31'
      c.fillRect(0, 0, 64, 256)
      c.fillStyle = '#151d2980'
      c.fillRect(0, 0, 16, 512)
      c.fillRect(0, 0, 64, 4)
    })
  )
  const metal = colorMat('#9caab6'),
    stone = colorMat('#ac9880')
  for (const d of [-1, 1]) {
    strip(scene, kerb, 8.4 * d, 9 * d, 0.018, 0.065, 0, LENGTH, 400)
    strip(scene, stone, 9 * d, 10.4 * d, 0.01)
    strip(scene, stone, 10.4 * d, 10.4 * d, 0.01, -27)
    strip(scene, barrier, 9.4 * d, 9.48 * d, 0, 0.54, 0, LENGTH, 170)
    strip(scene, metal, 9.48 * d, 9.95 * d, 0.54)
    strip(scene, metal, 9.72 * d, 9.72 * d, 0.6, 0.8)
    strip(scene, metal, 9.72 * d, 9.95 * d, 0.8)
  }
  signs(scene)
  specials(scene)
  return time
}
