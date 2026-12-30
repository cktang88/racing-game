import { finishBuild } from './build-steps.js'
import { normalSteps } from './geometry-steps.js'
import { courseKit } from './course-kit.js'
import * as T from 'three'
import { LOOSE } from '../shared/surfaces.js'
import { nearbyInstances } from './instances.js'
import { scanPath, surfaceAt, depositKind } from './districts.js'
import { driftMask } from './stone-joins.js'

// A layer of loose gravel surrounds a deeper 5 x 18 m strip. Shallow raised
// banks follow the local road and still read as the same hazard on a crest.
const half = 3.19,
  span = 11.6,
  across = 24,
  along = 46
const clamp = v => Math.min(1, Math.max(0, v))
const margin = (x, z) => Math.min(LOOSE.half - Math.abs(x), 0.6 * (LOOSE.span - Math.abs(z)))

export function footprint(random) {
  return finishBuild(footprintSteps(random))
}

export function* footprintSteps(random) {
  return rutMaps(yield* paintRuts(random))
}

const w = 256,
  h = 768
let stencil
function* paintRuts(random) {
  const data = new Uint8Array(w * h * 4),
    dust = new Uint8Array(w * h * 4)
  const power = new Float64Array(w)
  for (let i = 0; i < w; i++) {
    const x = ((i / (w - 1)) * 2 - 1) * half
    power[i] = (x / (LOOSE.half - 0.02)) ** 4
  }
  // Combine a windward ridge, meandering erosion and scattered loose pieces.
  // Use the same alpha at every texture resolution on both rendering paths.
  for (let j = 0; j < h; j++) {
    if (j % 12 === 0) yield
    const z = ((j / (h - 1)) * 2 - 1) * span
    const bank = 0.075 * Math.sin(1.84 * z) + 0.076 * Math.cos(3.8 * z) + 0.043 * Math.sin(12 * z)
    const end = (z / (LOOSE.span - 0.05)) ** 4
    const shoulder = clamp((Math.abs(z) - 5) * 0.27)
    const fade = clamp((span - Math.abs(z)) * 0.88)
    const rut = 0.29 * Math.sin(0.45 * z)
    for (let i = 0; i < w; i++) {
      const x = ((i / (w - 1)) * 2 - 1) * half
      const r = 2.4 * (1 - Math.sqrt(Math.sqrt(power[i] + end)))
      const irregular =
        bank * Math.cos(x * 2.1 + z * 0.42) +
        Math.sin(x * 3.7 - z * 0.38) * 0.12 +
        Math.cos(x * 8.3 + z * 2.2) * 0.043
      const speckle = random()
      const ragged = r + 0.078 + irregular * (1 + shoulder * 0.69) + 0.11 * Math.sin(x * 6 + z * 0.66)
      const fades = clamp((half - Math.abs(x)) * 3) * fade
      const a = clamp(0.47 + 2.37 * ragged + (speckle - 0.5) * 1.21) * fades
      const track = Math.abs(Math.abs(x + rut) - 0.96)
      const throwOff = clamp(1.34 - track * 6) * shoulder * (Math.sin(137 * x + 5 * z) * 0.24 + 0.68)
      const wet = clamp(0.76 + ragged * 1.37 + random() * 0.53)
      const spread = clamp((wet + throwOff) * (speckle + 0.29)) * fades
      const k = 4 * (w * j + i)
      // WebGL samples green. The WebGPU opacity node can narrow a
      // vector sample to red. Keep the visible edge identical on both.
      dust[k] = dust[k + 1] = dust[k + 2] = dust[k + 3] = spread * 216
      data[k] = data[k + 1] = data[k + 2] = data[k + 3] = 255 * a
    }
  }
  return { data, dust }
}

function rutMaps({ data, dust }) {
  function alpha(bytes) {
    const coverage = new T.DataTexture(bytes, w, h)
    coverage.channel = 1
    coverage.minFilter = T.LinearMipmapLinearFilter
    coverage.magFilter = T.LinearFilter
    coverage.generateMipmaps = true
    coverage.anisotropy = 4
    coverage.needsUpdate = true
    return coverage
  }
  return { coverage: alpha(data), scatter: alpha(dust) }
}

// Normal, occlusion and roughness samples are from the same real material
// as the albedo. Repeat those tiles independently of the larger silhouette.
function looseMaterial(sand, light, mask, loader, loam) {
  const kind = sand ? 'sand' : 'mud'
  function load(type) {
    const channel = { diffuse: 'diff', nor_gl: 'normal', arm: 'orm' }
    const map = loader.load(
      loam ? scanPath('forest', channel[type]) : '/road/' + kind + '-' + type + (sand ? '.webp' : '.jpg')
    )
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.repeat.set((half * 2) / 3, (span * 2) / 3)
    map.anisotropy = 6
    return map
  }
  const map = load('diffuse')
  map.colorSpace = T.SRGBColorSpace
  const settings = {
    name: loam ? 'Forest ruts' : sand ? 'Loose gravel' : 'Wet ruts',
    map,
    color: loam
      ? new T.Color(1.57, 1.26, 0.95)
      : new T.Color(sand ? 0xffe3ca : 0xffe7dc).multiplyScalar(sand ? 1.24 : 1.12),
    alphaMap: mask,
    alphaTest: 0.43,
    vertexColors: true
  }
  if (light) return new T.MeshLambertMaterial(settings)
  const packed = load('arm')
  return new T.MeshStandardMaterial({
    ...settings,
    normalMap: load('nor_gl'),
    normalScale: new T.Vector2(1.5, 1.5),
    aoMap: packed,
    aoMapIntensity: 0.86,
    roughnessMap: packed,
    roughness: sand ? 0.97 : loam ? 0.88 : 0.53,
    metalness: 0
  })
}

// Cancel the warm sand albedo in linear space. The same vertex colours
// tint the thin scatter pass and the ridges, without a second material.
const drifts = {
  ash: { r: 0.23, g: 0.45, b: 0.98, chip: 0x6f645b },
  scree: { r: 0.93, g: 1.95, b: 4.66, chip: 0xbfb5a5 }
}

export function rutMesh(track, random, patches = track.dirt) {
  return finishBuild(rutSteps(track, random, patches))
}

// Write the known grid straight into the final buffers. A long course
// has 25 patches, so let the caller service input after each one.
function* rutSteps(track, random, patches) {
  const n = patches.length * (across + 1) * (along + 1)
  const coord = new T.BufferAttribute(new Float32Array(3 * n), 3)
  const uv = new T.BufferAttribute(new Float32Array(2 * n), 2)
  const erosion = new T.BufferAttribute(new Uint16Array(2 * n), 2, true)
  const colour = new T.BufferAttribute(new Float32Array(3 * n), 3)
  const Index = n > 65535 ? Uint32Array : Uint16Array
  const index = new Index(patches.length * along * across * 6)
  let vertex = 0,
    at = 0
  // Warp the two ends and each bank independently. This mapping fixes
  // the centreline and boundary, and stays monotone for |amount| < 0.5.
  // Only the mask moves. Keep the scanned stones and normals at scale.
  const wash = (t, amount) => 0.5 + 0.5 * t * (1 + (1 - t * t) * amount)
  const near = new Float32Array(across + 1),
    far = new Float32Array(across + 1)
  for (const patch of patches) {
    const { s, x } = patch
    const drift = drifts[depositKind(track, patch)]
    const phase = random() * Math.PI * 2
    const flip = s % 2 === 0
    // Enlarge the sand grains into angular cinders. Keep the independent
    // erosion mask at its original scale, including both tyre channels.
    const ash = drift === drifts.ash
    const grainScale = (flip ? -1 : 1) * (ash ? 0.28 : 1)
    const dry = 0.12 * Math.cos(phase)
    for (let i = 0; i <= across; i++) {
      const d = ((2 * i) / across - 1) * half
      near[i] = 0.21 * Math.sin(phase + d) + 0.075 * Math.cos(3 * phase - 2.7 * d)
      far[i] = 0.19 * Math.cos(2 * phase + d) + 0.1 * Math.sin(5 * phase + 2.4 * d)
      if (drift) {
        // Wind shears the two ends across the exposed deck.
        const sweep = (0.15 * d * Math.sign(x)) / half
        near[i] += sweep
        far[i] -= sweep
      }
    }
    for (let j = 0; j <= along; j++) {
      const v = j / along,
        z = (v * 2 - 1) * span
      const p = track.sample(s + z, x)
      const dx = Math.cos(p.heading),
        dz = Math.sin(p.heading)
      const wave = 0.16 * Math.sin(z * 0.45 + phase)
      const left = 0.19 * Math.sin(3 * phase + 0.63 * z) + 0.1 * Math.cos(2 * z - phase)
      const right = 0.18 * Math.cos(phase - 0.46 * z) + 0.12 * Math.sin(1.3 * z + 2 * phase)
      const damp = 0.2 * Math.sin(phase + 0.76 * z)
      for (let i = 0; i <= across; i++) {
        const u = i / across,
          d = (u * 2 - 1) * half,
          edge = margin(d, z)
        const groove = Math.abs(Math.abs(d + wave) - 0.925)
        const rut = 1 - clamp(groove / 0.26)
        const border = clamp((edge + 0.27) * 2.8)
        const y =
          0.025 +
          border * (0.02 + random() * 0.028 - 0.02 * rut + 0.034 * clamp(1 - Math.abs(groove - 0.47) * 5))
        const tire = Math.max(0, 1 - groove * 1.55)
        const grain = random()
        // Pale, broken crusts interrupt the darker basalt fines. The
        // wheels crush these clumps down into smoother, darker furrows.
        const grit = ash ? 0.53 + 1.17 * grain * grain * (1 - 0.52 * rut) : 0.82 + 0.18 * grain
        const shade = grit * (0.78 + 0.22 * border) * (1 - 0.34 * rut - 0.2 * tire)
        const a = vertex++,
          b = a + across + 1
        coord.setXYZ(a, p.x + dx * d, p.y + y, p.z + dz * d)
        uv.setXY(a, 0.5 + grainScale * (u - 0.5), 0.5 + grainScale * (v - 0.5))
        const maskU = wash(2 * u - 1, d < 0 ? left : right)
        const maskV = wash(2 * v - 1, z < 0 ? near[i] : far[i])
        erosion.setXY(a, flip ? 1 - maskU : maskU, flip ? 1 - maskV : maskV)
        // One wheel can cross a saturated pocket while the other rides
        // a paler, crumbling bank. Fade the thin wash towards the paving.
        const crust = clamp(1 - 0.82 * edge)
        const tone = shade * (1 + dry + damp * (d < 0 ? tire : -tire))
        if (drift) {
          const light = tone * (1 + 0.47 * crust + 0.14 * Math.sin(2.1 * d + 0.78 * z + phase + left))
          colour.setXYZ(a, light * drift.r, light * drift.g, light * drift.b)
        } else colour.setXYZ(a, tone * (1 + 0.11 * crust), tone * (1 + 0.41 * crust), tone * (1 + 0.72 * crust))
        if (j < along && i < across) {
          index[at++] = a
          index[at++] = a + 1
          index[at++] = b
          index[at++] = b
          index[at++] = a + 1
          index[at++] = b + 1
        }
      }
    }
    yield
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', coord)
  geometry.setAttribute('uv', uv)
  geometry.setAttribute('uv1', erosion)
  geometry.setAttribute('color', colour)
  geometry.setIndex(new T.BufferAttribute(index, 1))
  yield* normalSteps(geometry)
  return geometry
}

export function looseSurface(owner, track, light, loader, verge) {
  return finishBuild(looseSurfaceSteps(owner, track, light, loader, verge))
}

// Beyond 100 m the 26 cm cross sections and gravel ridges project to
// about a pixel on a 400 px race buffer. Sample alternate rows and columns
// there, preserving all four edges, winding and the original UV chart.
const rutDetail = {
  distance: 100,
  reduce(indices) {
    const reduced = new indices.constructor(indices.length / 4)
    let k = 0
    for (let y = 0; y < along; y += 2)
      for (let x = 0; x < across; x += 2) {
        const a = indices[(y * across + x) * 6]
        const b = a + 2 * (across + 1)
        reduced[k++] = a
        reduced[k++] = a + 2
        reduced[k++] = b
        reduced[k++] = b
        reduced[k++] = a + 2
        reduced[k++] = b + 2
      }
    return reduced
  }
}

function* rutBeds(owner, track, random, patches, material, scatter, tint) {
  const ground = yield* rutSteps(track, random, patches)
  const mesh = new T.Mesh(ground, material)
  mesh.receiveShadow = true
  // The thin lip shares the ruts' culling and footprint. Draw it just
  // below the opaque grains to keep the centre from darkening twice.
  const lip = new T.Mesh(
    ground,
    new T.MeshLambertMaterial({
      map: material.map,
      vertexColors: true,
      color: tint,
      alphaMap: scatter,
      transparent: true,
      depthWrite: false
    })
  )
  lip.position.y = -0.008
  lip.receiveShadow = true
  owner.add(mesh, lip)
  const ends = patches.map((_, i) => (i + 1) * across * along * 6)
  if (owner.userData.registerRoadSteps)
    yield* owner.userData.registerRoadSteps(mesh, ends, 0.08, lip, rutDetail)
  else owner.userData.registerRoad?.(mesh, ends, 0.08, lip, rutDetail)
}

const chips = { gravel: 0x948576, hardpan: 0xb5784c, saltpan: 0xdcc3a4, cinder: 0x7c4630, arena: 0x955f40, beach: 0xd4af79 }

export function* looseSurfaceSteps(owner, track, light, loader, verge, fans = []) {
  let seed = 194755
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  const sand = courseKit(track.id) === 'caldera'
  // The two stencils are independent of the circuit. Retain only the
  // pixels and the exact seed from which the pebble sequence continues.
  // Fresh textures still belong to each stage and can be disposed.
  if (!stencil) {
    const pixels = yield* paintRuts(random)
    stencil = { ...pixels, seed }
  } else seed = stencil.seed
  const { coverage, scatter } = rutMaps(stencil)
  yield
  const forest = s => track.id === 'spire' && surfaceAt(track, s) === 'gravel'
  const ordinary = track.dirt.filter(p => !forest(p.s))
  const main = looseMaterial(sand, light, coverage, loader)
  const vale = track.id === 'vale'
  if (vale) main.color.setRGB(0.807, 0.948, 1.24)
  const tint = vale ? new T.Color(0.72, 1.03, 1.4) : sand ? 0xffdcb1 : 0xdab18a
  yield* rutBeds(owner, track, random, ordinary, main, scatter, tint)
  if (ordinary.length < track.dirt.length) {
    yield
    const soil = looseMaterial(false, light, coverage, loader, true)
    yield* rutBeds(
      owner,
      track,
      random,
      track.dirt.filter(p => forest(p.s)),
      soil,
      scatter,
      0xcfb891
    )
  }
  yield
  // Separate UVs for the eroded lip. The grip width comes from the
  // ribbon, while the adjoining road shows through the final grains.
  const shoulder = main.clone()
  shoulder.name = 'Loose shoulder'
  shoulder.alphaMap = driftMask(true)
  shoulder.transparent = true
  shoulder.depthWrite = false
  shoulder.alphaTest = 0.01
  shoulder.userData.painted = true
  shoulder.userData.looseBank = true
  shoulder.userData.scanWidth = half * 2
  // The bank drains sooner than the recessed wheel ruts. Keep the wet
  // reflection in the troughs and let the bank show its actual soil tint.
  if (!light && !sand) shoulder.roughness = 0.91
  if (track.id === 'spire') shoulder.color.set(0xb8aea3)
  if (vale) shoulder.color.setRGB(0.78, 1.04, 1.34)
  if (track.id === 'delta') shoulder.color.set(0xe8d4be)
  yield
  verge(shoulder, half * 2, span * 2)
  yield
  const pebbles = [],
    tints = [],
    stone = new T.Object3D()
  function place(p, height, r, tint) {
    stone.position.set(p.x, p.y + height, p.z)
    stone.scale.set(r * 0.9, 0.43 * r, r * (0.64 + random() * 0.46))
    stone.rotation.set(random() * 0.4, random() * Math.PI, random() * 0.46)
    stone.updateMatrix()
    pebbles.push(stone.matrix.clone())
    tints.push(new T.Color(tint).multiplyScalar(0.33 + random() * 0.8))
  }
  for (const patch of track.dirt) {
    const { s, x } = patch
    const drift = drifts[depositKind(track, patch)]
    const tint = drift?.chip ?? (forest(s) ? 0x897466 : sand ? 0xdd9155 : 0x92542f)
    // Accumulate the larger pieces along the shoulders of the ruts.
    for (let i = 0; i < 49; i++) {
      const t = (random() * 2 - 1) * 8.67
      const side = random() < 0.5 ? 1 : -1
      const dx = side * (1.45 + 1.41 * random())
      const p = track.sample(s + t, x + dx)
      const r = 0.032 + 0.117 * random() ** 2
      // The smallest pieces beyond the lip need to touch the deck too.
      const bed = margin(dx, t) > 0 ? 0.025 : 0
      place(p, Math.min(0.036, bed + 0.29 * r), r, tint)
    }
    yield
  }
  // A few angular pieces settle in the finer part of each deposit. Use
  // the same mask coordinates as the ribbon and the existing culled draw.
  for (const { start, run, material, flip, mask } of fans) {
    const { width, height, data } = mask
    for (let i = 0; i < (light ? 4 : 8); i++) {
      const centre = (i % 2 ? 1 : -1) * (1.68 + random() * 5.89)
      const row = 0.18 + 0.38 * random()
      for (let n = 0; n < 6; n++) {
        const d = row + 0.17 * (random() - 0.5)
        const s = start + run * d
        const left = -track.edge(s, -1),
          right = track.edge(s, 1)
        const x = centre + (random() - 0.5) * (n < 3 ? 0.56 : 2.42)
        if (x < left + 0.38 || x > right - 0.38) continue
        const u = (x - left) / (right - left)
        const a = data[(Math.floor(d * height) * width + Math.floor((flip ? 1 - u : u) * width)) * 4 + 1]
        if (a < 20 || a > 228) continue
        // Straddle the road datum even on the smallest pieces. The 12 mm
        // overlay can tint the bottom edge without burying the whole chip.
        const r = 0.031 + 0.049 * random() ** 2
        place(track.sample(s, x), 0.005, r, chips[material])
      }
    }
    yield
  }
  const pieces = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, light ? 0 : 1),
    new T.MeshLambertMaterial(),
    pebbles.length
  )
  pieces.name = 'Scattered gravel'
  pieces.receiveShadow = true
  // Let the grid compile the tinted shader even when the nearest chips
  // are around the bend. Culling still writes every visible colour.
  if (tints.length) pieces.setColorAt(0, tints[0])
  owner.add(pieces)
  return nearbyInstances(pieces, pebbles, 61, tints)
}
