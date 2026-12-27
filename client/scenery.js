import * as THREE from 'three'
import { LENGTH, sample } from '../shared/track.js'

const TAU = 2 * Math.PI
const { sin, cos } = Math
const ring = (n, fn) => Array.from({ length: n }, (_, i) => fn(i * TAU / n, i))

function texture(width, height, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d'))
  const result = new THREE.CanvasTexture(canvas)
  result.colorSpace = THREE.SRGBColorSpace
  result.wrapS = result.wrapT = THREE.RepeatWrapping
  result.anisotropy = 4
  return result
}

// One plaster bay, tiled in whole storeys. Deep inset windows and louvred shutters.
function facade(c) {
  function rect(color, x, y, w, h) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  rect('#fffdf9', 0, 0, 128, 128)
  rect('#d4c6ba', 0, 0, 128, 4)
  rect('#e3dacf', 22, 27, 92, 79)
  rect('#bba993', 38, 19, 53, 83)
  rect('#fffef8', 39, 21, 50, 79)
  for (const x of [40, 67]) {
    rect('#294253', x, 24, 21, 72)
    rect('#54767d', x, 31, 20, 41)
    rect('#9badaf', x, 31, 20, 4)
    rect('#fff9dd', x, 49, 21, 3)
  }
  for (const x of [17, 90]) {
    rect('#235058', x, 21, 21, 79)
    for (let j = 25; j < 94; j += 6) rect('#478279', x + 3, j, 15, 3)
  }
  rect('#b4aca9', 31, 98, 70, 10)
  rect('#fff9df', 29, 97, 70, 6)
}

function palmLeaf(c) {
  c.fillStyle = '#cfe189'
  c.beginPath()
  c.moveTo(123, 0)
  c.lineTo(128, 512)
  c.lineTo(133, 0)
  c.fill()
  // The negative spaces between the blades stay visible against bright skies.
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 36; i++) {
      const t = i / 36
      const y = 10 + t * 458, w = sign * (24 + 95 * sin(t * Math.PI) ** .65)
      const tip = Math.min(509, y + 58 + 20 * sin(i * 57))
      c.fillStyle = sign === 1 ? '#a7c668' : '#748d4e'
      c.beginPath()
      c.moveTo(128, y)
      c.quadraticCurveTo(128 + .58 * w, y + 8, 128 + w, tip)
      c.quadraticCurveTo(128 + .64 * w, y + 23, 128, y + 19)
      c.fill()
    }
  }
}

// A seamless layer of coarse and fine grain on the stone, bark and foliage.
function grain(c) {
  let seed = 529
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
  c.fillStyle = 'white'
  c.fillRect(0, 0, 256, 256)
  for (const width of [20, 7, 2]) {
    for (let i = 0; i < 45000/(width*width); i++) {
      const x = rand()*256, y = rand()*256
      c.fillStyle = 'rgba(31,33,54,0.047)'
      for (const dx of [0, -256]) for (const dy of [0, -256]) {
        c.fillRect(x + dx, y + dy, width, width * .6)
      }
    }
  }
}

// Bake stationary geometry into spatial tiles so the renderer can cull a whole
// neighbourhood at a time. Each visible tile needs at most three draw calls,
// plus a single shared batch for contact shadows along the verge.
function batches(scene) {
  const base = { vertexColors: true, side: THREE.DoubleSide }
  const materials = {
    solid: new THREE.MeshLambertMaterial({ ...base, map: texture(256, 256, grain) }),
    walls: new THREE.MeshLambertMaterial({ ...base, map: texture(128, 128, facade) }),
    leaf: new THREE.MeshLambertMaterial({ ...base, map: texture(256, 512, palmLeaf), alphaTest: .45 }),
    shade: new THREE.MeshBasicMaterial({
      ...base, transparent: true, depthWrite: false,
      map: texture(64, 64, c => {
        const grad = c.createRadialGradient(32,32,0,32,32,32)
        grad.addColorStop(0, 'rgba(0,8,24,.65)')
        grad.addColorStop(1, 'rgba(0,8,24,0)')
        c.fillStyle = grad
        c.fillRect(0,0,64,64)
      })
    })
  }
  const tiles = new Map()
  const col = new THREE.Color()

  function face(rgb, points, finish = 'solid', uv, shade = 1) {
    const [x, , z] = points[0]
    const key = finish === 'shade' ? finish : finish + Math.floor(x / 96) + '/' + Math.floor(z / 96)
    if (!tiles.has(key)) tiles.set(key, { finish, positions: [], colors: [], uvs: [], indices: [] })
    const { positions, colors, uvs, indices } = tiles.get(key)
    const start = positions.length / 3
    col.set(rgb)
    for (let i = 0; i < points.length; i++) {
      const p = points[i]
      const light = i < 2 ? shade : 1
      positions.push(...p)
      colors.push(col.r * light, col.g * light, col.b * light)
      if (!uv) uvs.push(p[0]*.25 + p[1]*.19, p[2]*.25 + p[1]*.24)
    }
    if (uv) uvs.push(...uv)
    for (let i = 2; i < points.length; i++) indices.push(start, start + i - 1, start + i)
  }

  function build() {
    for (const { finish, positions, colors, uvs, indices } of tiles.values()) {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
      g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
      g.setIndex(indices)
      g.computeVertexNormals()
      const mesh = new THREE.Mesh(g, materials[finish])
      mesh.castShadow = mesh.receiveShadow = finish !== 'shade'
      scene.add(mesh)
    }
  }
  return { face, build }
}

export function addScenery(scene) {
  const { face, build } = batches(scene)
  let seed = 7241
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const choose = list => list[Math.floor(rand() * list.length)]
  const point = (s, d) => {
    const { x, y, z } = sample(s, d)
    return [x, y, z]
  }
  const stone = [0xc2ac91, 0xd8c8ad, 0xd0bda2, 0xa49689, 0xb19e89]
  const shrub = [0x5f832e, 0x3e712f, 0x739640, 0x91a83a, 0x365d2c]
  const grass = [0x8caa51, 0xa9b85b, 0x879d4a, 0x95aa47]
  const cream = 0xfff6e9
  function join(a, b, color, shade = 1, finish, uv) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length
      face(color, [a[i], a[j], b[j], b[i]], finish, uv, shade)
    }
  }
  function cone([x, y, z], h, r, top, color, n = 10) {
    const section = (r, y) => ring(n, a => [x + r * sin(a), y, z + r * cos(a)])
    const cap = section(top, y + h)
    join(section(r, y), cap, color)
    face(color, cap)
  }
  function mound([x, y, z], r, h, color, n = 7) {
    const scale = ring(n, () => .76 + rand() * .36)
    const part = (height, span) => ring(n, (a, i) => [
      x + cos(a) * r * span * scale[i], y + h * (height + .13 * rand()), z + sin(a) * r * span * scale[i]
    ])
    const mid = part(.49, .89), top = part(.86, .51)
    join(part(-.28, 1.04), mid, color, .28)
    join(mid, top, color, .75)
    face(color, top)
  }

  function palm([x, y, z], h) {
    const lean = rand() * TAU, sway = .12 * h, scale = h / 10
    const stem = (t, a, r) => [
      x + cos(lean) * t * t * sway + r * sin(a),
      y + h * t,
      z + sin(lean) * t * t * sway + r * cos(a)
    ]
    let prev = ring(7, a => stem(-.12, a, .46 * scale))
    for (let i = 1; i <= 9; i++) {
      const row = ring(7, a => stem(i / 9, a, (.32 - .014 * i) * scale))
      join(prev, row, choose([0xa57b58, 0xa27854, 0x8d6748, 0x896147]), .58)
      prev = row
    }
    const [cx, cy, cz] = stem(1, 0, 0)
    mound([cx, cy - .5, cz], .69 * scale, .82, 0x4b5221, 6)
    for (let i = 0; i < 15; i++) {
      const angle = i * 2.4 + lean, tier = i / 15
      const length = (3.8 + rand() * 1.4 - tier) * scale
      const p = (t, w) => [
        cx + cos(angle) * length * t + sin(angle) * w,
        cy + scale * (3.9 * t - (6.4 - 4.9 * tier) * t * t),
        cz + sin(angle) * length * t - cos(angle) * w
      ]
      const tint = tier < .35 ? 0x82aa67 : tier < .7 ? 0xb9e77c : 0xeeffca
      for (let k = 0; k < 4; k++) {
        const u = k / 4, v = u + .25, width = .85 * scale
        face(tint, [p(u,-width), p(u,width), p(v,width), p(v,-width)], 'leaf',
          [0,1-u, 1,1-u, 1,1-v, 0,1-v])
      }
    }
  }

  function cypress([x,y,z], h) {
    const w = h * .14, color = choose([0x224e34, 0x386537, 0x244c2c, 0x456d35])
    let last
    for (const [t, r] of [[-.12,.55], [.2,1], [.67,.77], [1,.08]]) {
      const row = ring(6, a => [x + sin(a)*w*r, y + h*t + .3*rand(), z + cos(a)*w*r])
      if (last) join(last, row, color, .58)
      last = row
    }
  }

  const road = Array.from({ length: Math.ceil(LENGTH / 5) }, (_, i) => sample(i * 5))
  function terrain(x, z) {
    let nearest, distance = Infinity
    for (const p of road) {
      const d2 = (x - p.x) ** 2 + (z - p.z) ** 2
      if (d2 < distance) {
        nearest = p
        distance = d2
      }
    }
    const side = (x-nearest.x) * cos(nearest.heading) + (z-nearest.z) * sin(nearest.heading)
    const d = Math.sqrt(distance) * Math.sign(side)
    const ridge = .53 + .16*sin(x*.047+z*.038) + .19*cos(z*.037) + .07*cos(x*.14+z*.105)
    const y = nearest.y - .42 + Math.max(0, d-14) * ridge * Math.min(1, d/76)
    return { p: [x, y, z], d }
  }

  // The island follows the road closely at its edges. Switch to a coarser
  // height field inland so tight turns never fold the mountainous interior.
  let previous
  for (let z = -239; z < 239; z += 8) {
    const row = []
    for (let x = -12; x < 460; x += 8) {
      const b = terrain(x + 4*rand(), z + 4*rand()), n = row.length
      if (previous && n) {
        const a = row[n-1], c = previous[n], d = previous[n-1]
        if (Math.min(a.d,b.d,c.d,d.d) >= 12) {
          const color = b.d > 61 && b.p[1] > 40 ? choose(stone) : choose(grass)
          face(color, [a.p,b.p,c.p])
          face(color, [a.p,c.p,d.p])
          if (b.d > 57 && rand() < .42) mound(b.p, 6 + rand()*5, 5 + rand()*6, choose(stone))
          else if (b.d > 47 && rand() < .38) mound(b.p, 6 + rand()*3, 4 + rand()*4, choose(shrub), 5)
        }
      }
      row.push(b)
    }
    previous = row
  }

  const quay = s => (s > 90 && s < 330) || (s > 490 && s < 730) ||
    (s > 910 && s < 1130) || (s > 1280 && s < 1410)
  const sections = Math.ceil(LENGTH / 4)
  const bank = (s, side) => {
    const edge = point(s, side * 10.35)
    edge[1] -= .31
    const outer = point(s, side * (side < 0 ? (quay(s) ? 16 : 11.5) : 16))
    outer[1] -= .48
    const foot = point(s, side * (side > 0 ? 26 : 19 + 3*sin(s*.14)))
    foot[1] = side < 0 ? -1.9 : terrain(foot[0],foot[2]).p[1] - .57
    return [edge, outer, foot]
  }
  for (const side of [-1, 1]) {
    let [a,b,c] = bank(0, side)
    for (let i=1; i<=sections; i++) {
      const s = LENGTH * i / sections
      const [d,e,f] = bank(s, side)
      face(side < 0 ? 0xd8c5aa : 0x98ad59, [a,b,e,d])
      face(side < 0 ? choose(stone) : choose(grass), [b,c,f,e])
      if (side < 0 && quay(s)) {
        const rock = point(s, -16 - 5*rand())
        mound([rock[0],0,rock[2]], 3 + rand()*3, 2 + rand() * rock[1] * .65, choose(stone))
      }
      a=d; b=e; c=f
    }
  }

  function villa([x,y,z], yaw, floors) {
    const color = choose([0xfde7bc, 0xffd6ac, 0xffaa8b, 0xfffbe7, 0xfee6c6, 0xf5b36c, 0xffdec2])
    const roof = choose([0xc26545, 0xdd7246, 0xd45734, 0xab583b])
    const w = 3.6 + 1.8 * rand(), l = 4.2 + 1.8 * rand(), h = 3.2 * floors
    const rect = (a, b, dy) => [[-a,-b], [a,-b], [a,b], [-a,b]].map(([dx,dz]) =>
      [x + dx*cos(yaw) - dz*sin(yaw), y + dy, z + dx*sin(yaw) + dz*cos(yaw)])
    const top = rect(w,l,h)
    join(rect(w,l,-6), rect(w,l,0), color)
    join(rect(w,l,0), top, color, .72, 'walls', [0,0, 3,0, 3,floors, 0,floors])
    join(rect(w+.22,l+.22,h-.35), rect(w+.22,l+.22,h), cream)
    join(rect(w+.52,l+.52,h), rect(.02,l*.5,h+1.65), roof)
    if (rand() > .45) cone([x+1.1,y+h,z-.7], 2.6,.52,.52,cream,4)
    if (floors >= 3) {
      const balcony = rect(w+.95,l-.2,h-3.45)
      join(balcony, rect(w+.95,l-.2,h-3.09), cream)
      face(0xb9a794, balcony)
      face(0xffedd8, rect(w+.95,l-.2,h-3.09))
    }
  }

  function treeShadow(s, side) {
    const edge = (along, width) => {
      const p = point(s + along, side * width)
      p[1] -= .22 + .03 * (width - 10)
      return p
    }
    face(0xffffff,[edge(-4,10.5), edge(4,10.5), edge(4,16), edge(-4,16)],
      'shade', [0,0, 1,0, 1,1, 0,1])
  }

  const village = s => (s > 68 && s < 230) || (s > 475 && s < 615) ||
    (s > 710 && s < 900) || (s > 1110 && s < 1270) || (s > 1370 && s < 1540)
  const plots = []
  for (let s=0; s<LENGTH; s+=14) {
    for (const d of [23,38,54]) {
      if (!village(s) && rand() > .07) continue
      const {x,z,heading} = sample(s+rand()*3, d)
      const ground = terrain(x,z)
      if (ground.d < 21 || plots.some(p => Math.hypot(p.x-x,p.z-z) < 12)) continue
      plots.push({x,z})
      villa(ground.p,heading + rand()*.32,2 + Math.floor(rand()*3))
    }
  }
  for (let s=0; s<LENGTH; s+=6 + rand()*4) {
    const [x,y,z] = point(s,13.6 + rand()*1.7)
    treeShadow(s,1)
    if (village(s) && rand() > .27) cypress([x,y-1,z], 6 + rand()*7)
    else if (rand() > .43) palm([x,y-.7,z], 8 + rand()*4)
    else mound([x,y-1.2,z], 2.8 + rand(), 3 + rand()*4, choose(shrub))
    if (rand() > .3) {
      const pos = [x,y-.7,z]
      mound(pos, 1.7, 1.3 + rand(), choose(shrub), 6)
      if (rand() < .4) mound([x,y+.42,z], 1.28, .93, choose([0xde4779,0xcf439a,0xf974ae]), 6)
    }
  }
  for (let s=90; s<1450; s+=17+rand()*10) {
    if (quay(s)) {
      const [x,y,z] = point(s,-13.5)
      treeShadow(s,-1)
      palm([x,y-.55,z], 8 + rand()*5)
    }
  }
  for (const s of [-80,-56,-17,17,47,70]) {
    const [x,y,z] = point(s,-11.1)
    palm([x,y-.6,z], s === -56 ? 5.8 : s === -80 ? 9.2 : 11.3)
  }

  // Harbour beacon on a rocky islet across the bay.
  function lighthouse(x,z) {
    mound([x,-2,z], 23, 11, 0xb9a388, 11)
    for (let i=0; i<18; i++) {
      const a = TAU*i/18
      mound([x + sin(a)*18,-2,z + cos(a)*18], 5 + rand()*5, 6 + rand()*6, choose(stone))
      if (i%2) mound([x+sin(a)*11,5,z+cos(a)*11], 4, 4, choose(shrub))
    }
    const red = 0xe3452f, navy = 0x283844
    cone([x,7,z], 3.5,5.5,5,cream,16)
    for (let i=0; i<5; i++) {
      cone([x,10+i*4,z],4,4-.33*i,4-.33*(i+1),i%2 ? red : cream,16)
    }
    cone([x,29.7,z],1.4,2.4,3.5,navy,16)
    cone([x,31,z],3,2,2,0xffe080,16)
    for (let i=0; i<12; i++) {
      const a = TAU*i/12
      cone([x+sin(a)*2,31,z+cos(a)*2],3,.13,.13,navy,5)
    }
    cone([x,34,z],2,3,.25,red,16)
    cone([x,35,z],2.7,.12,.09,navy,5)
  }
  lighthouse(-87,149)

  function yacht(x,z,yaw,size) {
    const p = (u,y,v=0) => [x+size*(u*cos(yaw)-v*sin(yaw)), size*y, z+size*(u*sin(yaw)+v*cos(yaw))]
    const hull = (y, k) => [[-6,-1.5],[-3,-2],[2,-1.8],[7,0],[2,1.8],[-3,2],[-6,1.5]]
      .map(([u,v])=>p(u*k,y,v*k))
    const trim = choose([0x176199,0xe8543a,0xff9f21,0x1e989f])
    join(hull(-.4,.87),hull(1,1),0xf2f4ea)
    join(hull(1,1),hull(1.25,1.04),trim)
    face(cream,hull(1.25,1.04))
    cone([x,.9,z],16*size,.11*size,.08*size,cream,5)
    for (const side of [-1,1]) {
      const high = side===1 ? 13.5 : 16
      const sail = (t,u) => p(side*(.2+(1-t)*u*5.8),2+t*(high-2),sin(u*Math.PI)*(1-t)*1.35)
      const rows = [0,.16,.23,.63,.85,1]
      for (let i=1; i<rows.length; i++) {
        const a = rows[i-1], b = rows[i]
        for (let j=0; j<3; j++) face(i===2 || (side < 0 && i===5) ? trim : cream,
          [sail(a,j/3),sail(a,(j+1)/3),sail(b,(j+1)/3),sail(b,j/3)])
      }
    }
  }
  yacht(-54,88,.72,1.44)
  yacht(-96,82,.25,1.26)
  yacht(-41,-43,-.35,1.38)
  yacht(-56,-151,.5,1.32)
  for (let s=200; s<1390; s+=53+rand()*54) {
    const [x,,z] = point(s,-42-rand()*46)
    yacht(x,z,TAU*rand(),.8+rand()*.85)
  }
  for (const [x,z,r] of [[184,-274,45],[513,-88,30],[235,256,55],[-168,-114,38]]) {
    for (let i=0; i<9; i++) {
      const o = rand()-.5
      mound([x+o*r*1.6,-4,z+rand()*18], r*.62, r*(1.42-Math.abs(o)*2), choose(stone), 7)
    }
  }
  build()
}
