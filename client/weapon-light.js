import * as T from 'three'

const { PI, sin, cos, exp } = Math
const TAU = 2 * PI
const HALO = 0,
  FLARE = 1,
  RAY = 2,
  RIM = 3,
  tileSize = 96
const black = new T.Color(0x100e21)
const identity = new T.Matrix4()

// Analytic point bloom, horizontal lens flare, tapered strand and arc light.
// Transparent margins prevent the brightest texels bleeding into other tiles.
function paintLights() {
  const n = tileSize,
    w = n * 2
  const rgba = new Uint8Array(w * w * 4)
  for (let y = 0; y < n; y++) {
    const v = (2 * (y + 0.5)) / n - 1
    for (let x = 0; x < n; x++) {
      const u = (2 * (x + 0.5)) / n - 1
      const d2 = u * u + v * v
      const halo = Math.max(0, 1 - d2) ** 3
      const flare = exp(-24 * d2) + exp(-6 * d2) * 0.39 + exp(-6 * u * u - 880 * v * v) * 0.63
      const ray = exp(-(u * u) * (11 + 19 * (1 + v))) * Math.max(0, 1 - Math.abs(v) ** 8) * (1 - v) * 0.5
      const rim = exp(-245 * u * u) + 0.43 * exp(-6 * u * u)
      const at = (y * w + x) * 4
      for (let i = 0; i < 4; i++) {
        const p = at + (i % 2) * n * 4 + (i >> 1) * n * w * 4
        rgba[p] = rgba[p + 1] = rgba[p + 2] = 255
        rgba[p + 3] = Math.min(
          255,
          Math.round(255 * (i === HALO ? halo : i === FLARE ? flare : i === RAY ? ray : rim))
        )
      }
    }
  }
  return rgba
}
let lightPixels
function lightMap() {
  lightPixels ??= paintLights()
  const map = new T.DataTexture(lightPixels, tileSize * 2, tileSize * 2)
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.generateMipmaps = map.needsUpdate = true
  return map
}

function stream(count, size, Type = Float32Array) {
  const a = new T.BufferAttribute(new Type(count * size), size, Type === Uint8Array)
  a.setUsage(T.DynamicDrawUsage)
  const range = { start: 0, count: 0 }
  a.submit = vertices => {
    range.count = vertices * size
    a.clearUpdateRanges()
    a.updateRanges.push(range)
    a.needsUpdate = true
  }
  return a
}

function sheet(group, map, capacity, additive) {
  const position = stream(capacity * 4, 3)
  const color = stream(capacity * 4, 4, Uint8Array)
  const uv = stream(capacity * 4, 2)
  const geometry = new T.BufferGeometry()
  const index = new Uint16Array(capacity * 6)
  for (let i = 0; i < capacity; i++) {
    const k = i * 4
    index.set([k, k + 1, k + 2, k, k + 2, k + 3], i * 6)
  }
  geometry.setIndex(new T.BufferAttribute(index, 1))
  geometry.setAttribute('position', position)
  geometry.setAttribute('color', color)
  geometry.setAttribute('uv', uv)
  const material = new T.MeshBasicMaterial({
    map,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    fog: false,
    side: T.DoubleSide,
    toneMapped: false,
    blending: additive ? T.AdditiveBlending : T.NormalBlending
  })
  material.forceSinglePass = true
  const mesh = new T.Mesh(geometry, material)
  mesh.visible = mesh.frustumCulled = false
  mesh.renderOrder = additive ? 3 : -2
  mesh.name = additive ? 'Item light trails' : 'Item contact shadows'
  group.add(mesh)
  let e,
    count = 0
  function begin() {
    count = 0
  }
  function orient(matrix) {
    e = matrix.elements
  }
  function vertex(x, y, z) {
    if (count >= position.count) return
    position.setXYZ(
      count++,
      e[0] * x + e[4] * y + e[8] * z + e[12],
      e[1] * x + e[5] * y + e[9] * z + e[13],
      e[2] * x + e[6] * y + e[10] * z + e[14]
    )
  }
  function paint(tile, c, alpha, end = alpha) {
    if (count >= position.count) return
    const u = 0.01 + (tile % 2) * 0.5,
      v = 0.01 + (tile >> 1) * 0.5
    uv.setXY(count, u, v)
    uv.setXY(count + 1, u + 0.48, v)
    uv.setXY(count + 2, u + 0.48, v + 0.48)
    uv.setXY(count + 3, u, v + 0.48)
    const bytes = color.array,
      r = Math.round(c.r * 255),
      g = Math.round(c.g * 255),
      b = Math.round(c.b * 255)
    const a0 = Math.round(alpha * 255),
      a1 = Math.round(end * 255)
    for (let i = 0; i < 4; i++) {
      const k = (count + i) * 4
      bytes[k] = r
      bytes[k + 1] = g
      bytes[k + 2] = b
      bytes[k + 3] = i < 2 ? a0 : a1
    }
  }
  function end() {
    mesh.visible = count > 0
    if (!count) return
    geometry.setDrawRange(0, (count / 4) * 6)
    position.submit(count)
    uv.submit(count)
    color.submit(count)
  }
  function dispose() {
    mesh.removeFromParent()
    geometry.dispose()
    material.dispose()
  }
  return { begin, orient, vertex, paint, end, dispose }
}

// All light sources share one additive draw. Set a local frame for each
// emitter, or use world space to draw a ribbon between moving objects.
export function lightField(group) {
  const map = lightMap()
  const shade = sheet(group, map, 64, false)
  const light = sheet(group, map, 4096, true)
  const point = light.vertex
  function orient(matrix = identity) {
    light.orient(matrix)
    shade.orient(matrix)
  }
  function begin() {
    shade.begin()
    light.begin()
    orient()
  }
  function end() {
    shade.end()
    light.end()
  }
  function dispose() {
    shade.dispose()
    light.dispose()
    map.dispose()
  }
  function floor(c, alpha, rx, rz, z = 0) {
    const surface = c ? light : shade
    const y = c ? 0.044 : 0.032
    surface.paint(HALO, c || black, alpha)
    surface.vertex(-rx, y, z - rz)
    surface.vertex(rx, y, z - rz)
    surface.vertex(rx, y, z + rz)
    surface.vertex(-rx, y, z + rz)
  }
  function glow(c, a, x, y, z, w, h = w, sharp = false) {
    light.paint(sharp ? FLARE : HALO, c, a)
    point(x - w, y - h, z)
    point(x + w, y - h, z)
    point(x + w, y + h, z)
    point(x - w, y + h, z)
  }
  // The narrow bright centre stays a fixed fraction of the animated rim.
  function arc(c, alpha, r, y, width, start = 0, sweep = TAU, rise = 0, x = 0, z = 0) {
    const n = Math.max(5, Math.ceil(9 * sweep))
    let a = cos(start),
      b = sin(start)
    const da = cos(sweep / n),
      db = sin(sweep / n)
    const inner = r - width,
      outer = r + width
    for (let i = 0; i < n; i++) {
      const u = a * da - b * db,
        v = b * da + a * db
      light.paint(RIM, c, alpha)
      point(x + inner * a, y, z + inner * b)
      point(x + outer * a, y + rise, z + outer * b)
      point(x + outer * u, y + rise, z + outer * v)
      point(x + inner * u, y, z + inner * v)
      a = u
      b = v
    }
  }
  function ray(c, alpha, x, y, z, tx, ty, tz, width) {
    const angle = Math.atan2(ty - y, tx - x) + PI / 2
    const u = width * cos(angle),
      v = width * sin(angle)
    light.paint(RAY, c, alpha)
    point(x - u, y - v, z)
    point(x + u, y + v, z)
    point(tx + u, ty + v, tz)
    point(tx - u, ty - v, tz)
  }
  function segment(c, alpha, end, x, y, z, dx, dy, dz, tx, ty, tz, ux, uy, uz) {
    light.paint(RIM, c, alpha, end)
    point(x - dx, y - dy, z - dz)
    point(x + dx, y + dy, z + dz)
    point(tx + ux, ty + uy, tz + uz)
    point(tx - ux, ty - uy, tz - uz)
  }
  return { begin, orient, floor, glow, arc, ray, segment, end, dispose }
}
