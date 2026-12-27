import * as THREE from 'three'
import { LENGTH, sample, TRACKS } from '../shared/track.js'

const TAU = 2 * Math.PI
const { sin, cos } = Math
const ring = (n, fn) => Array.from({ length: n }, (_, i) => fn((i * TAU) / n, i))

function texture(width, height, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d', { willReadFrequently: true }))
  const result = new THREE.CanvasTexture(canvas)
  result.colorSpace = THREE.SRGBColorSpace
  result.wrapS = result.wrapT = THREE.RepeatWrapping
  result.anisotropy = 4
  return result
}

function randomSource(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

// Four rows of stucco, stone lintels, shutters, recessed glass and flower boxes.
// Each wall takes its own offset into the sheet, snapped to a whole window bay.
function facade(c) {
  const rand = randomSource(923)
  function rect(color, x, y, w, h) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  rect('#fffcf4', 0, 0, 768, 768)
  for (let i = 0; i < 13000; i++) rect('#86594712', rand() * 768, rand() * 768, 2, 3)
  for (let j = 0; j < 16; j++) {
    c.save()
    c.translate((j % 4) * 192, Math.floor(j / 4) * 192)
    const green = rand() > 0.42
    const shade = green ? '#28564f' : '#415d73'
    const louvre = green ? '#598371' : '#82989b'
    rect('#c6ad91', 0, 0, 192, 3)
    rect('#fffdf0', 0, 3, 192, 4)
    rect('#68433833', 53, 39, 95, 127)
    rect('#fff9e8', 50, 32, 92, 126)
    rect('#907561', 55, 38, 82, 117)
    rect('#fefdf7', 60, 42, 72, 114)
    const glass = c.createLinearGradient(0, 44, 0, 146)
    glass.addColorStop(0, '#132839')
    glass.addColorStop(0.25, '#325361')
    glass.addColorStop(1, rand() > 0.42 ? '#182333' : '#8296a3')
    for (const dx of [63, 99]) {
      rect(glass, dx, 47, 30, 104)
      c.fillStyle = '#c6e6f31a'
      c.beginPath()
      c.moveTo(dx, 70)
      c.lineTo(dx + 30, 52)
      c.lineTo(dx + 30, 89)
      c.lineTo(dx, 107)
      c.fill()
      rect('#fff7dd', dx, 93, 30, 3)
    }
    const closed = rand() > 0.8
    for (const x of closed ? [58, 97] : [18, 139]) {
      rect('#4539274a', x + 4, 47, 38, 113)
      rect(shade, x, 41, 36, 113)
      for (let i = 45; i < 152; i += 6) rect(louvre, x + 4, i, 28, 2)
      rect(shade, x, 96, 36, 6)
      for (const y of [58, 138]) rect('#1b292e', x + 13, y, 11, 4)
    }
    if (j % 3 === 0) {
      rect('#634d4788', 58, 26, 98, 10)
      rect('#fffdee', 45, 23, 102, 8)
    }
    rect('#6842374d', 48, 157, 108, 13)
    rect('#fffbee', 44, 151, 104, 9)
    if (rand() > 0.62) {
      rect('#703d2e', 55, 144, 80, 12)
      rect('#984e35', 50, 140, 90, 6)
      for (let i = 0; i < 100; i++)
        rect(i < 80 ? '#48653d' : '#ef5c71', 51 + rand() * 87, 126 + rand() * 16, 5, 6)
    }
    c.restore()
  }
}

function palmLeaf(c, rand) {
  const gradient = c.createLinearGradient(0, 0, 0, 512)
  gradient.addColorStop(0, '#64784b')
  gradient.addColorStop(0.55, '#c9e788')
  gradient.addColorStop(1, '#d4ca62')
  c.fillStyle = gradient
  c.beginPath()
  c.moveTo(123, 0)
  c.lineTo(128, 512)
  c.lineTo(133, 0)
  c.fill()
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 44; i++) {
      const t = i / 44
      const y = 4 + t * 450,
        w = sign * (18 + (78 + rand() * 24) * sin(t * Math.PI) ** 0.68)
      const tip = Math.min(508, y + 44 + 36 * rand())
      c.fillStyle = gradient
      c.globalAlpha = 0.81 + 0.19 * rand()
      c.beginPath()
      c.moveTo(128, y)
      c.quadraticCurveTo(128 + 0.54 * w, y + 5, 128 + w, tip)
      c.quadraticCurveTo(128 + 0.61 * w, y + 19, 128, y + 17)
      c.fill()
      c.lineWidth = 1.2 + rand() * 2.4
      c.strokeStyle = sign === 1 ? '#35411466' : '#7a902596'
      c.stroke()
    }
  }
}

// Bake foliage into one cutout atlas. The three crown silhouettes use thousands
// of overlapping leaf clusters, with pale highlights on the tips.
function foliage(c) {
  const rand = randomSource(614)
  for (let cell = 0; cell < 4; cell++) {
    c.save()
    c.translate((cell % 2) * 512, Math.floor(cell / 2) * 512)
    c.beginPath()
    c.rect(2, 2, 508, 508)
    c.clip()
    if (cell === 3) {
      c.scale(2, 1)
      palmLeaf(c, rand)
    } else {
      const pine = cell === 1
      const clusters = []
      for (let k = 0; k < 160; k++) {
        const t = rand(),
          d = rand() * 2 - 1
        const w = pine ? (1 - (1 - t) ** 2.2) ** 0.68 * (1 - t ** 7) : sin(Math.PI * t) ** 0.55
        clusters.push({ x: 256 + 195 * w * d, y: 44 + t * 416, depth: rand() })
      }
      clusters.sort((a, b) => a.depth - b.depth)
      for (const { x, y, depth } of clusters) {
        const level = 0.96 - y / 850 + 0.22 * depth + 0.18 * rand() - x / 1700
        const size = pine ? 0.55 + y / 730 : 0.86 + rand() * 0.28
        c.fillStyle = 'rgb(' + [79 * level, 108 * level, 68 * level].join(',') + ')'
        c.beginPath()
        c.ellipse(x, y, 38 * size, 24 * size, 0, 0, TAU)
        c.fill()
        for (let i = 0; i < 45; i++) {
          const a = rand() * TAU,
            r = rand() ** 0.42 * size
          const light = level * (0.65 + rand() * 0.48 - 0.23 * sin(a))
          const rgb = cell === 2 && i > 27 ? [254, 68, 138] : pine ? [71, 115, 66] : [132, 161, 73]
          c.fillStyle = 'rgb(' + rgb.map(v => Math.round(v * light)).join(',') + ')'
          c.beginPath()
          c.ellipse(x + cos(a) * 47 * r, y + sin(a) * 38 * r, 3 + 4 * rand(), 2 + rand() * 3, a, 0, TAU)
          c.fill()
        }
      }
    }
    c.restore()
  }
}

// Tileable multiscale noise. Bake crevices and their lit edges into a small
// repeat texture instead of evaluating the erosion pattern per screen pixel.
function limestone(c) {
  const rand = randomSource(91),
    n = 512
  const heights = new Float32Array(n * n)
  for (let cells = 4; cells <= n; cells *= 2) {
    const grid = Float32Array.from({ length: cells * cells }, () => rand() - 0.5)
    const gain = (4 / cells) ** 0.58
    for (let y = 0; y < n; y++) {
      const gy = (y * cells) / n,
        a = Math.floor(gy),
        b = (a + 1) % cells
      const v = gy - a
      for (let x = 0; x < n; x++) {
        const gx = (x * cells) / n,
          i = Math.floor(gx),
          j = (i + 1) % cells,
          u = gx - i
        const low = grid[a * cells + i] * (1 - u) + grid[a * cells + j] * u
        const high = grid[b * cells + i] * (1 - u) + grid[b * cells + j] * u
        heights[y * n + x] += gain * (low * (1 - v) + high * v)
      }
    }
  }
  const pixels = c.createImageData(n, n)
  for (let i = 0; i < heights.length; i++) {
    const h = heights[i]
    const slope = heights[(i + 1) % heights.length] - heights[(i + n) % heights.length]
    const seam = Math.max(0, 1 - 14 * Math.abs(h + 0.18))
    const v = 202 + 83 * h + 520 * slope - 51 * seam + 36 * rand()
    pixels.data.set([v, v + 2, v + 6, 255], i * 4)
  }
  c.putImageData(pixels, 0, 0)
}

// A subtle mottled finish for painted surfaces.
function grain(c) {
  const rand = randomSource(529)
  c.fillStyle = 'white'
  c.fillRect(0, 0, 256, 256)
  for (const width of [20, 7, 2]) {
    for (let i = 0; i < 45000 / (width * width); i++) {
      const x = rand() * 256,
        y = rand() * 256
      c.fillStyle = 'rgba(31,33,54,0.047)'
      for (const dx of [0, -256])
        for (const dy of [0, -256]) {
          c.fillRect(x + dx, y + dy, width, width * 0.6)
        }
    }
  }
}

// Bake stationary geometry into spatial tiles so the renderer can cull a whole
// neighbourhood at a time. Each visible tile needs at most four draw calls,
// plus a single shared batch for contact shadows along the verge.
function batches(scene) {
  const base = { vertexColors: true, side: THREE.DoubleSide }
  const materials = {
    solid: new THREE.MeshLambertMaterial({ ...base, map: texture(256, 256, grain) }),
    walls: new THREE.MeshLambertMaterial({ ...base, map: texture(768, 768, facade) }),
    earth: new THREE.MeshLambertMaterial({ ...base, map: texture(512, 512, limestone) }),
    leaf: new THREE.MeshBasicMaterial({
      ...base,
      map: texture(1024, 1024, foliage),
      alphaTest: 0.4
    }),
    shade: new THREE.MeshBasicMaterial({
      ...base,
      transparent: true,
      depthWrite: false,
      map: texture(64, 64, c => {
        const grad = c.createRadialGradient(32, 32, 0, 32, 32, 32)
        grad.addColorStop(0, 'rgba(0,8,24,.65)')
        grad.addColorStop(1, 'rgba(0,8,24,0)')
        c.fillStyle = grad
        c.fillRect(0, 0, 64, 64)
      })
    })
  }
  // Deep blue haze keeps the hills between the bright road and the panorama.
  // The far cliffs use a second projection to break up vertical texture stretch.
  for (const material of Object.values(materials)) {
    material.onBeforeCompile = shader => {
      const fog = THREE.ShaderChunk.fog_fragment.replace(
        'fogColor, fogFactor',
        'fogColor * vec3(0.64,0.75,0.86), fogFactor * 0.7'
      )
      shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', fog)
    }
  }
  const landscapeFog = materials.earth.onBeforeCompile
  materials.earth.onBeforeCompile = shader => {
    landscapeFog(shader)
    shader.vertexShader =
      'varying vec2 strata;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      strata = vec2(position.x-position.z,position.y*1.6+position.x*.27)*.24;`
      )
    shader.fragmentShader =
      'varying vec2 strata;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
      diffuseColor.rgb *= 0.49 + texture2D(map,strata).r;`
      )
  }
  const tiles = new Map()
  const col = new THREE.Color()

  function face(rgb, points, finish = 'solid', uv, shade = 1) {
    const [x, , z] = points[0]
    const key = finish === 'shade' ? finish : finish + Math.floor(x / 96) + '/' + Math.floor(z / 96)
    if (!tiles.has(key)) {
      tiles.set(key, { finish, positions: [], colors: [], uvs: [], indices: [], shared: new Map() })
    }
    const { positions, colors, uvs, indices, shared } = tiles.get(key)
    col.set(rgb)
    let start, prev
    for (let i = 0; i < points.length; i++) {
      const p = points[i]
      // Reuse the vertices of adjoining rock strata and terrain cells. The
      // computed normals then describe a continuous surface across triangles.
      let index = finish === 'earth' ? shared.get(p) : undefined
      if (index === undefined) {
        index = positions.length / 3
        const light = i < 2 ? shade : 1
        positions.push(...p)
        colors.push(col.r * light, col.g * light, col.b * light)
        if (finish === 'earth') {
          shared.set(p, index)
          uvs.push(p[0] * 0.11 + p[1] * 0.065, p[2] * 0.11 + p[1] * 0.14)
        } else if (uv) uvs.push(uv[i * 2], uv[i * 2 + 1])
        else uvs.push(p[0] * 0.25 + p[1] * 0.19, p[2] * 0.25 + p[1] * 0.24)
      }
      if (i === 0) start = index
      if (i >= 2) indices.push(start, prev, index)
      prev = index
    }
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
  const rand = randomSource(7241)
  const choose = list => list[Math.floor(rand() * list.length)]
  const point = (s, d) => {
    const { x, y, z } = sample(s, d)
    return [x, y, z]
  }
  const stone = [0xa28d79, 0xb8a58b, 0x978670, 0x97897f, 0x827867]
  const grass = [0x6f904b, 0x97a55d, 0x6b8b3d, 0x768935]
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
  function rock([x, y, z], radius, height, color, sides = 9) {
    // Broken vertical strata extend well beneath the terrain. Thick roots
    // prevent exposed undersides on the steepest switchback.
    const yaw = TAU * rand(),
      lean = radius * (rand() - 0.5) * 0.48
    const wall = ring(sides, a => ({
      a: a + yaw,
      span: 0.62 + 0.54 * rand(),
      crest: 0.71 + 0.37 * rand()
    }))
    let previous
    for (const [t, width] of [
      [-1.08, 1.17],
      [0.13, 1],
      [0.67, 0.87],
      [1, 0.59]
    ]) {
      const section = wall.map(({ a, span, crest }) => {
        const r = width * radius * span * (0.89 + 0.18 * rand())
        return [x + cos(a) * r + lean * t, y + height * (t * crest + 0.065 * rand()), z + sin(a) * r]
      })
      if (previous) join(previous, section, color, 0.63, 'earth')
      previous = section
    }
    face(color, previous, 'earth')
  }

  function canopy([x, y, z], w, h, kind = 0, distant = false) {
    const yaw = rand() * TAU,
      u = (kind % 2) * 0.5,
      v = kind === 2 ? 0 : 0.5
    const count = distant ? 2 : 4
    for (let i = 0; i < count; i++) {
      const a = yaw + (i * Math.PI) / count,
        extent = w * (0.93 + 0.14 * rand())
      const dx = sin(a) * extent,
        dz = cos(a) * extent
      const top = y + h * (0.93 + 0.14 * rand()),
        bottom = y - 0.12 * h
      const lean = extent * (rand() - 0.5) * 0.32
      const light = choose([0xf3fce0, 0xb9dbaf, 0xe0f3cb, 0xfafbbf, 0xcde1b5])
      face(
        light,
        [
          [x - dx, bottom, z - dz],
          [x + dx, bottom, z + dz],
          [x + dx + lean, top, z + dz],
          [x - dx + lean, top, z - dz]
        ],
        'leaf',
        [u, v, u + 0.5, v, u + 0.5, v + 0.5, u, v + 0.5],
        0.56
      )
    }
  }

  function grove([x, y, z], w, h, distant = false) {
    canopy([x, y, z], w, h, 0, distant)
    if (distant) return
    for (let i = 0; i < 3; i++) {
      const a = (TAU * i) / 3
      canopy(
        [x + cos(a) * w * 0.53, y - 0.1, z + sin(a) * w * 0.53],
        w * 0.62,
        h * (0.54 + 0.33 * rand()),
        0,
        true
      )
    }
  }

  function palm([x, y, z], h) {
    const lean = rand() * TAU,
      sway = 0.13 * h,
      scale = h / 10
    const stem = (t, a, r) => [
      x + cos(lean) * t * t * sway + r * sin(a),
      y + h * t,
      z + sin(lean) * t * t * sway + r * cos(a)
    ]
    let prev = ring(9, a => stem(-0.12, a, 0.48 * scale))
    const bark = choose([0xbd8968, 0xb58e6e, 0xa88265, 0xb89574])
    for (let i = 1; i <= 8; i++) {
      const row = ring(9, a => stem(i / 8, a, (0.31 - 0.016 * i) * scale))
      join(prev, row, bark, 0.76, 'earth')
      prev = row
    }
    const [cx, cy, cz] = stem(1, 0, 0)
    cone([cx, cy - 0.4 * scale, cz], 0.57 * scale, 0.19 * scale, 0.32 * scale, 0x5b5638, 9)
    for (let i = 0; i < 21; i++) {
      const angle = i * 2.4 + lean,
        tier = i / 21
      const length = (3.5 + rand() * 1.6 - tier) * scale
      const arc = 7.15 - 6 * tier + rand() * 0.62
      const p = (t, w) => [
        cx + cos(angle) * length * t + sin(angle) * w,
        cy + scale * (4.3 * t - arc * t * t) + w * 0.39 * sin(angle * 4 + t * 2),
        cz + sin(angle) * length * t - cos(angle) * w
      ]
      const tint =
        tier < 0.18 ? 0xae864c : tier < 0.5 ? 0x8da867 : choose([0x9ce995, 0xc3f9a2, 0xbfdf72, 0xa2d682])
      for (let k = 0; k < 5; k++) {
        const u = k * 0.2,
          v = u + 0.2,
          width = 0.73 * scale
        face(
          tint,
          [p(u, -width), p(u, width), p(v, width), p(v, -width)],
          'leaf',
          [0.5, 0.5 - u * 0.5, 1, 0.5 - u * 0.5, 1, 0.5 - v * 0.5, 0.5, 0.5 - v * 0.5],
          0.85
        )
      }
    }
  }

  function cypress(p, h) {
    canopy(p, h * (0.105 + 0.045 * rand()), h, 1)
  }

  const road = Array.from({ length: Math.ceil(LENGTH / 5) }, (_, i) => sample(i * 5))
  function terrain(x, z) {
    let nearest,
      distance = Infinity
    for (const p of road) {
      const d2 = (x - p.x) ** 2 + (z - p.z) ** 2
      if (d2 < distance) {
        nearest = p
        distance = d2
      }
    }
    const side = (x - nearest.x) * cos(nearest.heading) + (z - nearest.z) * sin(nearest.heading)
    const d = Math.sqrt(distance) * Math.sign(side)
    const ridge =
      0.48 + 0.14 * sin(x * 0.042 + z * 0.034) + 0.16 * cos(z * 0.033) + 0.061 * cos(x * 0.14 + z * 0.12)
    const erosion =
      Math.min(1, Math.max(0, d - 42) / 28) * (sin(x * 0.36 + z * 0.13) * 2.2 + cos(z * 0.42) * 1.4)
    const y = nearest.y - 0.45 + Math.max(0, d - 13) * ridge * Math.min(1, d / 86) + erosion
    return { p: [x, y, z], d }
  }

  // The island follows the road closely at its edges. Switch to a coarser
  // height field inland so tight turns never fold the mountainous interior.
  let previous
  for (let z = -239; z < 239; z += 6) {
    const row = []
    for (let x = -12; x < 460; x += 6) {
      const b = terrain(x + 2.1 * rand(), z + 2.1 * rand()),
        n = row.length
      if (previous && n) {
        const a = row[n - 1],
          c = previous[n],
          d = previous[n - 1]
        if (Math.min(a.d, b.d, c.d, d.d) >= 12) {
          const rocky = b.d > 58 && b.p[1] > 38
          const color = choose(rocky ? stone : grass)
          face(color, [a.p, b.p, c.p], 'earth')
          face(color, [a.p, c.p, d.p], 'earth')
          const [bx, by, bz] = b.p
          if (rocky && rand() < 0.19) {
            rock([bx, by - 3, bz], 6 + rand() * 7, 5 + rand() * 10, choose(stone), 7)
          } else if (b.d > 45 && rand() < 0.67) {
            canopy([bx, by - 2.3, bz], 4 + rand() * 4, 5 + rand() * 7, 0, true)
          } else if (b.d > 22 && rand() < 0.26) {
            canopy([bx, by - 1.4, bz], 3 + rand() * 3, 4 + rand() * 4, 0, true)
          }
        }
      }
      row.push(b)
    }
    previous = row
  }

  const split = s => TRACKS.lido.cuts.some(cut => s >= cut.start - 12 && s <= cut.end + 12)
  const quay = s =>
    !split(s) &&
    ((s > 90 && s < 330) || (s > 490 && s < 730) || (s > 910 && s < 1130) || (s > 1280 && s < 1410))
  const sections = Math.ceil(LENGTH / 4)
  const bank = (s, side) => {
    if (side < 0 && TRACKS.lido.branch(s)) {
      const d = TRACKS.lido.edge(s, side)
      const edge = point(s, -d - 0.56),
        outer = point(s, -d - 1.1),
        foot = point(s, -d - 1.5)
      edge[1] -= 0.49
      outer[1] -= 2.7
      foot[1] = -1.2
      return [edge, outer, foot]
    }
    const edge = point(s, side * 10.35)
    edge[1] -= 0.31
    const outer = point(s, side * (side < 0 ? (quay(s) ? 16 : 11.5) : 16))
    outer[1] -= 0.48
    const foot = point(s, side * (side > 0 ? 26 : 19 + 3 * sin(s * 0.14)))
    foot[1] = side < 0 ? -1.9 : terrain(foot[0], foot[2]).p[1] - 0.57
    return [edge, outer, foot]
  }
  for (const side of [-1, 1]) {
    let [a, b, c] = bank(0, side)
    for (let i = 1; i <= sections; i++) {
      const s = (LENGTH * i) / sections
      const [d, e, f] = bank(s, side)
      face(side < 0 ? 0xd8c5aa : 0x98ad59, [a, b, e, d], side < 0 ? 'solid' : 'earth')
      face(side < 0 ? choose(stone) : choose(grass), [b, c, f, e], 'earth')
      if (side < 0 && quay(s)) {
        const [x, y, z] = point(s, -18.4 - 4 * rand())
        rock([x, -1, z], 3 + rand() * 3, 2 + rand() * y * 0.68, choose(stone), 7)
      }
      a = d
      b = e
      c = f
    }
  }

  // A street block can include flat roof terraces, low hipped roofs, corner
  // balconies, stone bands and awnings. The longest wall has the most bays.
  function villa([x, y, z], yaw, floors) {
    const color = choose([0xffdf9e, 0xffba8c, 0xee9173, 0xfffdeb, 0xffd6a9, 0xeeaf64, 0xeac9b1, 0xf7ebe0])
    const roof = choose([0xad5232, 0xd27346, 0xb8492f, 0x99462d])
    const w = 3.2 + 2.2 * rand(),
      l = 3.4 + 2.6 * rand(),
      h = 3.2 * floors
    const pt = (a, b, dy) => [x + a * cos(yaw) - b * sin(yaw), y + dy, z + a * sin(yaw) + b * cos(yaw)]
    const rect = (a, b, dy) => [pt(-a, -b, dy), pt(a, -b, dy), pt(a, b, dy), pt(-a, b, dy)]
    const top = rect(w, l, h),
      bottom = rect(w, l, 0)
    join(rect(w, l, -9), bottom, 0xbca587, 0.43, 'earth')
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4,
        bays = Math.round((i % 2 ? l : w) * 0.73)
      const u = Math.floor(rand() * 4) / 4,
        v = Math.floor(rand() * 4) / 4
      face(
        color,
        [bottom[i], bottom[j], top[j], top[i]],
        'walls',
        [u, v, u + bays / 4, v, u + bays / 4, v + floors / 4, u, v + floors / 4],
        0.62
      )
    }
    join(rect(w + 0.18, l + 0.18, h - 0.3), rect(w + 0.18, l + 0.18, h), cream)
    if (rand() > 0.24) {
      const eaves = rect(w + 0.43, l + 0.43, h)
      join(eaves, rect(0.04, l * 0.48, h + 0.8 + rand() * 1.7), roof, 0.79)
      join(rect(w + 0.43, l + 0.43, h - 0.14), eaves, 0x824332)
      if (rand() < 0.67) {
        cone([x + 1.1, y + h, z - 0.7], 2.4, 0.54, 0.54, cream, 4)
        cone([x + 1.1, y + h + 2.4, z - 0.7], 0.29, 0.64, 0.64, roof, 4)
      }
    } else {
      face(0xdcc6a5, top)
      join(top, rect(w, l, h + 0.65), cream, 0.72)
      if (rand() > 0.5) cone([x, y + h, z], 1.75, 2.1, 2.1, color, 4)
    }
    if (floors >= 3 && rand() > 0.34) {
      const level = h - 3.14
      const balcony = rect(w + 0.87, l - 0.26, level)
      join(rect(w + 0.87, l - 0.26, level - 0.26), balcony, cream)
      face(cream, balcony)
      const railing = choose([0x294441, 0x505a5b, 0xa38067])
      join(rect(w + 0.86, l - 0.27, level + 0.74), rect(w + 0.86, l - 0.27, level + 0.83), railing)
      for (const sign of [-1, 1]) {
        const a = sign * (w + 0.84)
        for (let b = -l + 0.26; b < l - 0.2; b += 1.06) {
          face(railing, [
            pt(a, b, level),
            pt(a, b + 0.09, level),
            pt(a, b + 0.09, level + 0.77),
            pt(a, b, level + 0.77)
          ])
        }
        if (rand() > 0.5) canopy(pt(a, 0, level), 1.07, 0.79, 2, true)
      }
    }
    if (rand() < 0.4) {
      const awning = choose([0xb4322c, 0x297d76, 0x26638d])
      for (let j = 0; j < 8; j++) {
        const b = -l * 0.68 + j * l * 0.17
        face(j % 2 ? cream : awning, [
          pt(-w, b, 3),
          pt(-w, b + l * 0.17, 3),
          pt(-w - 1.7, b + l * 0.17, 2.43),
          pt(-w - 1.7, b, 2.43)
        ])
      }
    }
  }

  function campanile([x, y, z], yaw) {
    const pt = (a, b, h) => [x + a * cos(yaw) - b * sin(yaw), y + h, z + b * cos(yaw) + a * sin(yaw)]
    const square = (w, h) => [pt(-w, -w, h), pt(w, -w, h), pt(w, w, h), pt(-w, w, h)]
    const body = 0xe7bf91,
      copper = 0x397e76
    join(square(3.55, -9), square(3.55, 19), body, 0.53)
    for (const h of [8, 16, 18.6, 24.7]) {
      join(square(3.9, h), square(3.9, h + 0.5), cream)
      face(cream, square(3.9, h + 0.5))
    }
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2
      const front = (u, h) => pt(u * cos(a) - 3.6 * sin(a), 3.6 * cos(a) + u * sin(a), h)
      for (const sign of [-1, 1]) {
        cone(front(3.25 * sign, 18.8), 6.1, 0.49, 0.48, cream, 8)
        for (let j = 0; j < 8; j++) {
          const arc = (t, r) => front(sign * 1.54 + r * cos(t), 22.4 + r * sin(t))
          const t = (j * Math.PI) / 8,
            n = t + Math.PI / 8
          face(cream, [arc(t, 1.2), arc(n, 1.2), arc(n, 1.72), arc(t, 1.72)])
          face(body, [
            arc(t, 1.72),
            arc(n, 1.72),
            front(1.54 * sign + 1.72 * cos(n), 24.8),
            front(1.54 * sign + 1.72 * cos(t), 24.8)
          ])
        }
      }
      cone(front(0, 19), 3.45, 0.32, 0.32, cream, 8)
      const dial = (u, v, depth = 0.08) => {
        const [cx, cy, cz] = front(u, v + 13)
        return [cx - depth * sin(yaw + a), cy, cz + depth * cos(yaw + a)]
      }
      const ink = 0x25373b
      face(
        ink,
        ring(24, t => dial(2.27 * cos(t), 2.27 * sin(t), 0))
      )
      face(
        cream,
        ring(24, t => dial(1.96 * cos(t), 1.96 * sin(t), 0.04))
      )
      for (let j = 0; j < 12; j++) {
        const t = (TAU * j) / 12
        const tick = (r, a) => dial(r * cos(a), r * sin(a))
        face(ink, [tick(1.52, t - 0.04), tick(1.86, t - 0.04), tick(1.86, t + 0.04), tick(1.52, t + 0.04)])
      }
      face(ink, [dial(-0.12, -0.12), dial(-1.04, 0.7), dial(-0.95, 0.88), dial(0.1, 0.12)])
      face(ink, [dial(0.12, -0.12), dial(1.27, 0.69), dial(1.14, 0.83), dial(-0.1, 0.12)])
    }
    cone([x, y + 24.85, z], 1.2, 3.88, 3.34, copper, 24)
    let row = ring(24, t => [x + 3.31 * cos(t), y + 26, z + 3.31 * sin(t)])
    for (let j = 1; j <= 8; j++) {
      const t = (j * Math.PI) / 16
      const next = ring(24, a => [
        x + 3.31 * cos(a) * cos(t),
        y + 26 + 5.1 * sin(t),
        z + 3.31 * sin(a) * cos(t)
      ])
      join(row, next, copper, 0.91)
      row = next
    }
    cone([x, y + 30.6, z], 2.6, 0.22, 0.07, 0xd6963b, 8)
  }

  function treeShadow(s, side) {
    const edge = (along, width) => {
      const p = point(s + along, side * width)
      p[1] -= 0.22 + 0.03 * (width - 10)
      return p
    }
    face(
      0xffffff,
      [edge(-4, 10.5), edge(4, 10.5), edge(4, 16), edge(-4, 16)],
      'shade',
      [0, 0, 1, 0, 1, 1, 0, 1]
    )
  }

  const village = s =>
    (s > 68 && s < 230) ||
    (s > 475 && s < 615) ||
    (s > 710 && s < 900) ||
    (s > 1110 && s < 1270) ||
    (s > 1370 && s < 1540)
  const plots = []
  for (const s of [172, 772, 1152]) {
    const { x, z, heading } = sample(s, 32)
    const ground = terrain(x, z)
    if (ground.d < 19) continue
    plots.push({ x, z })
    campanile(ground.p, heading)
  }
  for (let s = 0; s < LENGTH; s += 12 + rand() * 5) {
    // Preserve deliberate gaps through the waterfront blocks to the hills.
    if (s % 83 < 17) continue
    for (const d of [23, 38, 54]) {
      if (rand() > (village(s) ? 0.75 : 0.042)) continue
      const { x, z, heading } = sample(s + rand() * 4, d + rand() * 3)
      const ground = terrain(x, z)
      if (ground.d < 21 || plots.some(p => Math.hypot(p.x - x, p.z - z) < 12)) continue
      plots.push({ x, z })
      villa(ground.p, heading + (rand() - 0.5) * 0.65, 2 + Math.floor(rand() * 3))
    }
  }
  for (let s = 0; s < LENGTH; s += 6 + rand() * 4) {
    const [x, y, z] = point(s, 13.6 + rand() * 1.7)
    treeShadow(s, 1)
    if (village(s) && rand() > 0.27) cypress([x, y - 1, z], 6 + rand() * 7)
    else if (rand() > 0.43) palm([x, y - 0.7, z], 8 + rand() * 4)
    else grove([x, y - 0.94, z], 2.7 + rand() * 0.5, 3 + rand() * 4)
    if (rand() > 0.18) {
      grove([x, y - 0.7, z], 1.98, 1.45 + rand())
      if (rand() < 0.38) canopy([x, y + 0.1, z], 2, 1.24, 2)
    }
    if (rand() > 0.32) {
      const [bx, by, bz] = point(s + rand() * 4, 18 + rand() * 3)
      if (rand() < 0.18) cypress([bx, by - 1, bz], 7 + rand() * 9)
      else grove([bx, by - 0.87, bz], 3 + rand() * 1.8, 3 + rand() * 3)
    }
  }
  for (let s = 90; s < 1450; s += 17 + rand() * 10) {
    if (quay(s)) {
      const [x, y, z] = point(s, -13.5)
      treeShadow(s, -1)
      palm([x, y - 0.55, z], 8 + rand() * 5)
    }
  }
  for (const s of [-80, -56, -17, 17, 47, 70]) {
    const [x, y, z] = point(s, -11.1)
    palm([x, y - 0.6, z], s === -56 ? 5.8 : s === -80 ? 9.2 : 11.3)
  }

  // Harbour beacon on a rocky islet across the bay.
  function lighthouse(x, z) {
    rock([x, -2, z], 23, 11, 0xb9a388, 11)
    for (let i = 0; i < 18; i++) {
      const a = (TAU * i) / 18
      rock([x + sin(a) * 18, -2, z + cos(a) * 18], 5 + rand() * 5, 6 + rand() * 6, choose(stone))
      if (i % 2) grove([x + sin(a) * 11, 3, z + cos(a) * 11], 5, 6, true)
    }
    const red = 0xe3452f,
      navy = 0x283844
    cone([x, 7, z], 3.5, 5.5, 5, cream, 16)
    for (let i = 0; i < 5; i++) {
      cone([x, 10 + i * 4, z], 4, 4 - 0.33 * i, 4 - 0.33 * (i + 1), i % 2 ? red : cream, 16)
    }
    cone([x, 29.7, z], 1.4, 2.4, 3.5, navy, 16)
    cone([x, 31, z], 3, 2, 2, 0xffe080, 16)
    for (let i = 0; i < 12; i++) {
      const a = (TAU * i) / 12
      cone([x + sin(a) * 2, 31, z + cos(a) * 2], 3, 0.13, 0.13, navy, 5)
    }
    cone([x, 34, z], 2, 3, 0.25, red, 16)
    cone([x, 35, z], 2.7, 0.12, 0.09, navy, 5)
  }
  lighthouse(-87, 149)

  function yacht(x, z, yaw, size) {
    const p = (u, y, v = 0) => [
      x + size * (u * cos(yaw) - v * sin(yaw)),
      size * y,
      z + size * (u * sin(yaw) + v * cos(yaw))
    ]
    const hull = (y, k) =>
      [
        [-6, -1.5],
        [-3, -2],
        [2, -1.8],
        [7, 0],
        [2, 1.8],
        [-3, 2],
        [-6, 1.5]
      ].map(([u, v]) => p(u * k, y, v * k))
    const trim = choose([0x176199, 0xe8543a, 0xff9f21, 0x1e989f])
    join(hull(-0.4, 0.87), hull(1, 1), 0xf2f4ea)
    join(hull(1, 1), hull(1.25, 1.04), trim)
    face(cream, hull(1.25, 1.04))
    cone([x, 0.9, z], 16 * size, 0.11 * size, 0.08 * size, cream, 5)
    for (const side of [-1, 1]) {
      const high = side === 1 ? 13.5 : 16
      const sail = (t, u) =>
        p(side * (0.2 + (1 - t) * u * 5.8), 2 + t * (high - 2), sin(u * Math.PI) * (1 - t) * 1.35)
      const rows = [0, 0.16, 0.23, 0.63, 0.85, 1]
      for (let i = 1; i < rows.length; i++) {
        const a = rows[i - 1],
          b = rows[i]
        for (let j = 0; j < 3; j++)
          face(i === 2 || (side < 0 && i === 5) ? trim : cream, [
            sail(a, j / 3),
            sail(a, (j + 1) / 3),
            sail(b, (j + 1) / 3),
            sail(b, j / 3)
          ])
      }
    }
  }
  yacht(-54, 88, 0.72, 1.44)
  yacht(-96, 82, 0.25, 1.26)
  yacht(-41, -43, -0.35, 1.38)
  yacht(-56, -151, 0.5, 1.32)
  for (let s = 200; s < 1390; s += 53 + rand() * 54) {
    const [x, , z] = point(s, -42 - rand() * 46)
    yacht(x, z, TAU * rand(), 0.8 + rand() * 0.85)
  }
  for (const [x, z, r] of [
    [184, -274, 45],
    [513, -88, 30],
    [235, 256, 55]
  ]) {
    for (let i = 0; i < 9; i++) {
      const o = rand() - 0.5
      const centre = [x + o * r * 1.6, -5, z + rand() * 18]
      rock(centre, r * 0.64, r * (0.97 - Math.abs(o) * 1.35), choose(stone), 14)
    }
  }
  for (const cut of TRACKS.lido.cuts) {
    for (let s = cut.start + 11; s < cut.end - 6; s += 14) {
      const { x, y, z } = TRACKS.lido.sample(s, 0, cut.route)
      cone([x, -1, z], y - 0.5, 1.38, 0.96, 0x827f7c, 12)
      cone([x, y - 2.35, z], 1.2, 0.98, 2.3, 0xaba8a0, 12)
    }
  }
  build()
}
