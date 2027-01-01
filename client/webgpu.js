import { leafLight, leafTint } from './leaf-edges.js'
import { GPUFeatureName } from 'three/src/renderers/webgpu/utils/WebGPUConstants.js'
import {
  AdditiveBlending,
  BackSide,
  BlendMode,
  MaterialBlending,
  DoubleSide,
  MeshBasicNodeMaterial,
  RenderPipeline,
  RenderTarget,
  Vector2,
  UnsignedByteType,
  WebGPURenderer
} from 'three/webgpu'
import {
  Fn,
  attribute,
  bumpMap,
  materialColor,
  float,
  cameraProjectionMatrix,
  cameraViewMatrix,
  materialMetalness,
  materialReference,
  materialRoughness,
  mix,
  modelViewMatrix,
  mrt,
  normalView,
  output,
  packNormalToRGB,
  pass,
  positionLocal,
  positionView,
  positionViewDirection,
  renderOutput,
  sample,
  screenSize,
  screenUV,
  uv,
  smoothstep,
  texture,
  uniform,
  unpackRGBToNormal,
  vec2,
  vec3,
  vec4
} from 'three/tsl'
import { ssgi } from 'three/addons/tsl/display/SSGINode.js'
import { ssr } from 'three/addons/tsl/display/SSRNode.js'
import { ao } from 'three/addons/tsl/display/GTAONode.js'
import { godrays } from 'three/addons/tsl/display/GodraysNode.js'
import { calderaNodes } from './caldera-nodes.js'
import { surfaceNodes } from './surface-nodes.js'
import { bayNodes } from './nami-horizon-nodes.js'
import { oceanNodes } from './ocean-nodes.js'
import { finishReflection } from './coat.js'
import { revealShaders } from './warm-grid.js'
import { sceneScale } from './frame-budget.js'
import { develop, exposure } from './film-nodes.js'
import { fxaa } from 'three/addons/tsl/display/FXAANode.js'
import { fsr1 } from 'three/addons/tsl/display/FSR1Node.js'

// Directional depth map, same sub-texel tent and outer four metre
// transition as tent-shadow.js. Three applies bias and frustum bounds.
const sunVisibility = Fn(({ depthTexture, shadowCoord, shadow }) => {
  const size = vec2(shadow.mapSize.x, shadow.mapSize.y)
  const q = shadowCoord.xy.mul(size).sub(0.5)
  const origin = q.floor().add(0.5)
  const t = q.fract()
  const a = vec2(3).sub(t.mul(2))
  const b = t.mul(2).add(1)
  const lo = origin.add(t.sub(1).div(a)).div(size)
  const hi = origin.add(1).add(t.div(b)).div(size)
  const tap = (coords, x, y) => texture(depthTexture, coords).compare(shadowCoord.z).mul(x).mul(y)
  const visibility = tap(lo, a.x, a.y)
    .add(tap(vec2(hi.x, lo.y), b.x, a.y))
    .add(tap(vec2(lo.x, hi.y), a.x, b.y))
    .add(tap(hi, b.x, b.y))
    .mul(0.0625)
  const edge = shadowCoord.xy.sub(0.5).abs()
  return mix(1, visibility, smoothstep(0, 0.083, float(0.5).sub(edge.x.max(edge.y))))
})

// Match the GLSL sky and the independently projected waterfront in Nami.
function skyMaterial(source) {
  const sky = new MeshBasicNodeMaterial({ side: BackSide, depthWrite: false, fog: false })
  const direction = cameraViewMatrix.mul(vec4(positionLocal, 0))
  sky.vertexNode = cameraProjectionMatrix.mul(vec4(direction.xyz, 1)).xyww
  const clock = uniform(0).onFrameUpdate(() => source.uniforms.time.value)
  const d = positionLocal.normalize()
  if (!source.uniforms.day.value) {
    sky.waves = source.uniforms.waves.value
    sky.colorNode = bayNodes(source.uniforms.pano.value, d, clock, sky.waves)
    return sky
  }
  const angle = d.x.atan(d.z.negate())
  const h = d.y.clamp(-1, 1).asin()
  const uv = vec2(
    angle.mul(source.uniforms.azimuth.value).add(source.uniforms.rotation.value).fract(),
    h.mul(source.uniforms.elevation.value).add(source.uniforms.offset.value)
  )
  const panorama = texture(source.uniforms.pano.value, uv).level(0).rgb.mul(1.64)
  sky.colorNode = panorama
  if (source.uniforms.day.value) {
    const sun = uniform(source.uniforms.sun.value)
    const sunward = sun.dot(d).max(0)
    const coast = smoothstep(0.02, 0.46, d.y).oneMinus()
    // Match the coastal chart's existing marine haze in coast.js.
    const marine = source.uniforms.sea.value ? coast.mul(sunward.mul(sunward).oneMinus()) : float(0)
    const distance = mix(0.055, 0.323, coast).mul(source.uniforms.sea.value ? marine.mul(0.62).oneMinus() : 0.72)
    const mist = mix(vec3(0.33, 0.49, 0.62), vec3(0.74, 0.54, 0.32), sunward.pow(3))
    const sunset = source.uniforms.sunset?.value
    const warmth = sunset ? vec3(1, 0.51, 0.18) : vec3(1, 0.69, 0.36)
    const skyLight = sunward
      .pow(6)
      .mul(0.115)
      .add(sunward.pow(44).mul(0.39))
      .add(sunward.pow(480).mul(1.24))
      .add(sunward.pow(12000).mul(18))
    const solar = sunward.pow(11).mul(0.17).add(sunward.pow(128).mul(0.62))
      .add(sunward.pow(1500).mul(1.3)).add(smoothstep(0.99977, 0.99988, sunward).mul(10))
    const shore = panorama.mul(vec3(0.96, 0.91, 0.85)).mul(marine.mul(0.24).oneMinus())
    const aerial = sunset
      ? panorama.mul(0.75).add(warmth.mul(solar))
      : mix(shore, mist, distance).add(warmth.mul(skyLight))
    sky.colorNode = aerial
    if (source.uniforms.ranges?.value) {
      // Keep the texture reachable by the stage's disposal pass after
      // swapping the source shader for this node material.
      sky.ranges = source.uniforms.ranges.value
      const strip = source.uniforms.strip.value
      const ridge = texture(sky.ranges, vec2(uv.x, h.mul(strip.x).add(strip.y))).level(0)
      const haze = mix(mist.mul(1.24), aerial, smoothstep(0.04, 0.32, h).mul(0.58).add(0.42))
      const land = mix(haze, ridge.rgb, ridge.a)
      sky.colorNode = mix(uniform(source.uniforms.basin.value), land, smoothstep(-0.053, 0.055, h))
    }
    if (source.uniforms.waves?.value) {
      sky.waves = source.uniforms.waves.value
      sky.colorNode = oceanNodes(source.uniforms, aerial, d, clock, sun, warmth)
    }
  }
  return sky
}

function shieldMaterial() {
  const shield = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: AdditiveBlending
  })
  // Hexagonal cells span the same whole number of periods as the GLSL
  // glass. Fade near the poles so the seam and pinched UVs stay hidden.
  const edge = positionViewDirection.dot(normalView).abs().oneMinus().saturate()
  const cell = vec2(1, 1.7320508)
  const p = uv().mul(vec2(22, 8)).div(cell)
  const a = p.fract().sub(0.5).mul(cell)
  const b = p.add(0.5).fract().sub(0.5).mul(cell)
  const q = a.dot(a).lessThan(b.dot(b)).select(a, b).abs()
  const d = q.x.max(q.dot(vec2(0.5, 0.8660254)))
  const grid = smoothstep(0.451, 0.493, d).mul(smoothstep(0.08, 0.36, uv().y.min(uv().y.oneMinus())))
  shield.colorNode = mix(vec3(0.02, 0.48, 1), vec3(0.37, 1, 0.82), uv().y)
  shield.opacityNode = edge
    .pow(4.5)
    .mul(0.68)
    .add(0.004)
    .add(grid.mul(0.24).add(0.025).mul(edge))
    .add(grid.mul(0.021))
  return shield
}

// The exhaust mesh encodes five quads in position.z. Its car controller
// continues updating these uniforms, including the fade on ramp landings.
function spillMaterial(source) {
  const mat = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    forceSinglePass: true
  })
  const u = source.uniforms
  const outlet = uniform(u.outlet.value)
  const strength = uniform(1).onFrameUpdate(() => u.strength.value)
  const roll = uniform(0).onFrameUpdate(() => u.roll.value)
  const road = uniform(1).onFrameUpdate(() => u.road.value)
  const axis = positionLocal.z
  const local = positionLocal.xy
  const floor = axis.equal(0)
  const halo = axis.abs().equal(1)
  const x = local.x.mul(1.33)
  const patch = vec3(
    x,
    roll.mul(x).negate().add(0.027),
    outlet.z.add(0.32).add(local.y.mul(strength.mul(0.63).add(0.9)))
  )
  const nozzle = vec3(axis.sign().mul(outlet.x), outlet.y, outlet.z)
  const jet = vec3(local.x.mul(0.301), 0, local.y.mul(0.72).add(0.29).mul(strength))
  const point = floor.select(patch, nozzle.add(halo.select(vec3(0, 0, 0.12), jet)))
  const eye = modelViewMatrix.mul(vec4(point, 1))
  const offset = halo.select(local.mul(vec2(0.47, 0.269)).mul(strength), vec2(0))
  mat.vertexNode = cameraProjectionMatrix.mul(eye.add(vec4(offset, 0, 0)))
  const d = vec2(floor.select(x.abs().sub(outlet.x).mul(1.55), local.x), local.y)
  const core = d.dot(d).oneMinus().max(0).pow(2)
  mat.colorNode = mix(vec3(0.051, 0.16, 0.93), vec3(0.082, 0.644, 1.22), core)
  mat.opacityNode = floor.select(road.mul(0.21), halo.select(0.485, 0.375)).mul(strength).mul(core)
  return mat
}

// One extra RGBA8 attachment supplies view normals and a reflection mask.
// Leave signs, particles and matte surfaces out of the ray march.
const surfaceData = Fn(builder => {
  // Transparent billboards must leave the underlying material untouched.
  // A zero-alpha fragment still writes the *entire* normals attachment
  // unless that attachment opts into blending too.
  if (builder.material.transparent) return vec4(0)
  if (!builder.geometry.hasAttribute('normal')) return vec4(0.5, 0.5, 1, 0)
  const normal = packNormalToRGB(normalView)
  if (builder.material.roughness === undefined) return vec4(normal, 0)
  // Test the base material as well as the sampled grain. A rough tarmac
  // scan contains smooth specks, which otherwise reflect an entire tail
  // lamp onto isolated pebbles. Pass these as uniforms since Three shares
  // shader variants between materials with different roughness values.
  const base = builder.material.panelPrint
    ? builder.material.roughnessNode
    : materialReference('roughness', 'float')
  const grain = builder.material.panelPrint ? base : materialRoughness
  const metal = builder.material.panelPrint ? builder.material.metalnessNode : materialMetalness
  const polish = smoothstep(0.55, 0.62, base)
    .oneMinus()
    .mul(smoothstep(0.19, 0.44, grain).oneMinus())
  const reflectivity = grain.oneMinus().mul(metal.mul(0.59).add(0.36)).mul(polish)
  return vec4(normal, reflectivity)
})()

// The speed tier retains the same display transform and highlights without
// allocating normals, ray marching, shadow maps or a second scene render.
function forward(renderer, scene, camera, optical) {
  const pipeline = new RenderPipeline(renderer)
  const world = pass(scene, camera, { samples: 0 })
  const color = world.getTextureNode('output')
  const depth = world.getTextureNode('depth')
  const image = develop(exposure(color, depth, optical, true), color, optical)
  pipeline.outputColorTransform = false
  pipeline.outputNode = fxaa(renderOutput(vec4(image, 1)))
  return { render: () => pipeline.render(), compile: () => world.compileAsync(renderer) }
}

// Draw either tier into a smaller display-encoded picture, then rebuild its
// edges at the canvas size. Every pass and helper texture asks the renderer
// for the drawing buffer size, so report the small one while they run.
function enlarger(renderer) {
  const small = new RenderTarget(1, 1, { depthBuffer: false })
  const pipeline = new RenderPipeline(renderer)
  pipeline.outputColorTransform = false
  pipeline.outputNode = fsr1(texture(small.texture), 0.6)
  const canvasSize = renderer.getDrawingBufferSize
  const full = new Vector2()
  return (fraction, draw) => {
    canvasSize.call(renderer, full)
    const width = Math.round(full.x * fraction),
      height = Math.round(full.y * fraction)
    small.setSize(width, height)
    renderer.getDrawingBufferSize = target => target.set(width, height)
    renderer.setRenderTarget(small)
    try {
      draw()
    } finally {
      renderer.getDrawingBufferSize = canvasSize
      renderer.setRenderTarget(null)
    }
    pipeline.render()
  }
}

function lighting(renderer, scene, camera, sun, optical) {
  const pipeline = new RenderPipeline(renderer)
  const world = pass(scene, camera, { samples: 0 })
  world.setMRT(mrt({ output, surface: surfaceData }).setBlendMode('surface', new BlendMode(MaterialBlending)))
  world.getTexture('surface').type = UnsignedByteType
  const color = world.getTextureNode('output')
  const depth = world.getTextureNode('depth')
  const surface = world.getTextureNode('surface')
  const normals = sample(uv => unpackRGBToNormal(surface.sample(uv).rgb))

  // One stochastic horizon search computes both AO and diffuse bounce.
  // Fixed sample directions avoid temporal shimmer during cuts and boosts.
  const bounce = renderer.hasFeature('rg11b10ufloat-renderable')
  const indirect = bounce ? ssgi(color, depth, normals, camera) : ao(depth, normals, camera)
  indirect.useTemporalFiltering = false
  indirect.radius.value = bounce ? 3.5 : 1.2
  indirect.thickness.value = 0.5
  if (bounce) {
    indirect.giIntensity.value = 3
    indirect.useScreenSpaceSampling.value = false
  }
  // A short depth-aware filter cleans up stochastic noise on flat panels
  // without dragging black contact shadow across a bright chrome tip.
  const occ = bounce ? indirect.getAONode() : indirect.getTextureNode()
  const bounceLight = bounce && indirect.getGINode()
  const filter = Fn(() => {
    const read = p => vec4(bounce ? bounceLight.sample(p).rgb : vec3(0), occ.sample(p).r)
    const center = uv()
    const unit = depth.r.oneMinus().mul(0.068).max(0.00004)
    const sum = read(center).mul(2).toVar()
    const mass = float(2).toVar()
    for (const [x, y] of [
      [-1.72, 0.79],
      [1.72, -0.79],
      [0.79, 1.72],
      [-0.79, -1.72]
    ]) {
      const tap = center.add(vec2(x, y).div(screenSize))
      const delta = depth.sample(tap).r.sub(depth.r).div(unit)
      const weight = delta.mul(delta).add(1).reciprocal()
      mass.addAssign(weight)
      sum.addAssign(read(tap).mul(weight))
    }
    return sum.div(mass)
  })()
  const visibility = filter.a
  const shaded = exposure(color, depth, optical).mul(mix(0.48, 1, visibility))
  const diffuse = bounce
    ? filter.rgb.mul(color.rgb).mul(visibility.oneMinus().mul(4).clamp()).mul(0.42)
    : vec3(0)

  const mirror = ssr(color, depth, normals, {
    camera,
    metalnessNode: surface.a
  })
  mirror.maxDistance.value = 13
  mirror.thickness.value = 0.24
  mirror.maxLuminance.value = 2.5
  const hit = mirror.getTextureNode()
  const base = shaded.add(diffuse)
  // SSR supplies radiance premultiplied by coverage. Retain the material's
  // environment specular wherever the reflected ray misses the screen.
  const reflected = base.add(hit.rgb.sub(base.mul(hit.a)).mul(surface.a).mul(0.46))
  const rays = godrays(depth, camera, sun)
  rays.density.value = 0.26
  rays.maxDensity.value = 0.08
  rays.distanceAttenuation.value = 0.85
  const lightTint = uniform(sun.color)
  const rayStrength = uniform(1).onFrameUpdate(() => sun.userData.shafts ?? 1)
  const sunlight = lightTint.mul(rayStrength).mul(rays.getTextureNode().r)
  // FXAA works on display-encoded colour, after the linear lighting blend.
  pipeline.outputColorTransform = false
  pipeline.outputNode = fxaa(renderOutput(vec4(develop(reflected.add(sunlight), color, optical), 1)))

  return {
    compile: () => world.compileAsync(renderer),
    render(ultra) {
      const { width, height } = renderer.domElement
      world.setResolutionScale(
        sceneScale(width, height, renderer.backend.device.limits.maxTextureDimension2D, ultra)
      )
      pipeline.render()
    },
    adapt(scale) {
      const high = scale >= 0.9
      indirect.resolutionScale = high ? 0.5 : 0.35
      if (bounce) {
        indirect.sliceCount.value = high ? 2 : 1
        indirect.stepCount.value = high ? 6 : 4
      } else indirect.samples.value = high ? 12 : 8
      mirror.resolutionScale = high ? 0.5 : 0.35
      mirror.quality.value = high ? 0.4 : 0.23
      rays.resolutionScale = high ? 0.35 : 0.25
      rays.raymarchSteps.value = high ? 24 : 12
    }
  }
}

// Use the adapter that passed the capability check. Match Three's feature
// selection while avoiding a second unbounded request inside renderer.init().
export function requestDevice(adapter) {
  const requiredFeatures = Object.values(GPUFeatureName).filter(name => adapter.features.has(name))
  return adapter.requestDevice({ requiredFeatures })
}

export async function createGPU(canvas, device) {
  const renderer = new WebGPURenderer({ canvas, alpha: false, device })
  await renderer.init()
  if (!renderer.backend.isWebGPUBackend) {
    renderer.dispose()
    throw new Error('Native WebGPU unavailable')
  }
  const shield = shieldMaterial()
  let effects,
    fast,
    sun,
    quality = 1

  // Node graphs are material state. Revisit changes, and keep per-object
  // shader replacements (sky, shields and outlets) outside this cache.
  const prepared = new WeakMap()
  function prepare(object) {
    if (object.isDirectionalLight && object.castShadow) {
      sun = object
      sun.shadow.filterNode = sunVisibility
    }
    const mat = object.material
    if (!mat || Array.isArray(mat)) return
    if (!mat.isShaderMaterial) {
      if (prepared.get(mat) === mat.version) return
      prepared.set(mat, mat.version)
    }
    // BumpMapNode defaults differential samples to UV0, the trim lookup.
    // Keep wheel relief on the rotor and sidewall atlas instead.
    if (mat?.bumpMap?.channel === 1 && !mat.normalNode)
      mat.normalNode = bumpMap(texture(mat.bumpMap, uv(1)).r, mat.bumpScale)
    if ((mat?.beds || mat?.basinShadow || mat?.magma) && !mat.colorNode) calderaNodes(mat)
    if (mat.packedSurface && !mat.roughnessNode) surfaceNodes(mat)
    if (mat?.leafEdges && !mat.opacityNode) {
      const face = positionView.dFdx().cross(positionView.dFdy()).normalize()
      mat.opacityNode = smoothstep(0.13, 0.51, face.dot(positionViewDirection).abs())
      if (mat.grove) {
        const sunRay = cameraViewMatrix.mul(vec4(...leafLight, 0)).xyz
        const glow = smoothstep(0.52, 1, positionViewDirection.negate().dot(sunRay))
        const tips = smoothstep(0.32, 0.86, uv().y.mul(4).fract())
        const thin = uv().x.min(uv().y).greaterThanEqual(0.75).select(0.22, 1)
        const scatter = vec3(...leafTint).mul(glow).mul(tips).mul(thin)
        mat.colorNode = materialColor.mul(vec4(scatter.add(1), 1))
      }
    }
    if (mat.name === 'Hot metal' && !mat.outputNode) {
      // Match spark-light.js. Bypass the normal RGB texture tint since
      // the two channels encode the filament and the bead separately.
      mat.colorNode = vec4(1)
      const light = texture(mat.map)
      const peak = output.r.max(output.g).max(output.b)
      mat.outputNode = vec4(output.rgb.mul(light.r).add(peak.mul(0.22).mul(light.g)), 1)
    }
    if (mat?.name === 'Telegraph wire' && !mat.opacityNode) {
      // The integrated tent matches the WebGL fragment in overhead.js.
      const rise = uv().x
      const density = vec2(rise.dFdx(), rise.dFdy()).length().max(1e-5).reciprocal()
      const integrated = edge => {
        const t = rise.add(edge).mul(density).clamp(-1, 1)
        return t.mul(t.abs().mul(-0.5).add(1)).add(0.5)
      }
      mat.opacityNode = integrated(0.025).sub(integrated(-0.025))
    }
    if (mat?.skyStrength && !mat.outputNode) mat.outputNode = finishReflection(mat.skyStrength > 1)
    if (mat?.bayLighting && !mat.colorNode) {
      const light = texture(mat.bayLighting, attribute('uv2', 'vec2'))
      let tint = mix(vec3(1), light.rgb.mul(2.25), light.a)
      if (mat.bayPaint) {
        const paint = texture(mat.bayPaint, uv(1))
        const signal = smoothstep(0.08, 0.8, paint.r.sub(paint.g))
        const marks = smoothstep(0.04, 0.27, paint.g.sub(paint.b))
        const stripe = mix(vec3(1), vec3(2.9, 2.54, 1.88), marks)
        tint = tint.mul(mix(stripe, vec3(3.85, 0.3, 0.062), signal))
      }
      mat.colorNode = materialColor.mul(vec4(tint, 1))
    }
    if (mat?.bayMirror && !mat.emissiveNode) {
      const n = texture(mat.normalMap, uv().mul(6)).rg.sub(0.5)
      const st = vec2(screenUV.x, screenUV.y.oneMinus()).add(n.mul(vec2(0.013, 0.034)))
      const reflection = texture(mat.bayMirror, st).level(materialRoughness.mul(1.68).add(1.31))
      const f = positionViewDirection.dot(normalView).max(0).oneMinus()
      mat.emissiveNode = reflection.rgb.min(4).mul(f.pow(3).mul(0.168).add(0.066))
    }
    if (mat?.vinylInk && !mat.colorNode) {
      const axis = materialReference('vinylAxis', 'vec3')
      const bias = materialReference('vinylBias', 'float')
      const ink = materialReference('vinylInk', 'color')
      const sheet = mat.panelPrint ? texture(mat.map) : materialColor
      const coverage = smoothstep(0.06, 0.92, sheet.rgb.dot(axis).add(bias))
      const printed = mix(sheet.rgb, ink, coverage)
      if (mat.panelPrint) {
        const cover = smoothstep(0.22, 0.63, sheet.a)
        mat.colorNode = vec4(mix(materialReference('color', 'color'), printed, cover), 1)
        mat.roughnessNode = mix(materialRoughness, 0.32, cover)
        mat.metalnessNode = mix(materialMetalness, 0.24, cover)
      } else mat.colorNode = vec4(printed, sheet.a)
    }
    if (mat?.wearMap && !mat.colorNode) {
      const wear = texture(mat.wearMap, attribute('wearUV', 'vec2'))
      const dust = wear.b
        .sub(wear.g)
        .max(0)
        .mul(vec3(...mat.verge))
      const tint = dust.add(wear.g.mul(1.39).add(0.17))
      let albedo = materialColor.mul(vec4(mix(vec3(1), tint, wear.a), 1))
      if (mat.roughnessMap && mat.aoMap) {
        const bed = texture(mat.aoMap).toVar()
        const film = mat.absorption ? texture(mat.roughnessMap).toVar() : bed
        let rough = film.g
          .mul(materialReference('roughness', 'float'))
          .mul(mix(1, wear.r.mul(0.54).add(0.61), wear.a))
        if (mat.absorption) {
          const cleared = smoothstep(0.63, 1, wear.r)
          const coverage = film.r.mul(cleared.mul(0.68).oneMinus())
          const width = film.g.add(cleared.mul(0.12))
          albedo = vec4(albedo.rgb.mul(coverage.mul(mat.absorption).oneMinus()), albedo.a)
          rough = rough
            .add(cleared.mul(0.12).mul(materialReference('roughness', 'float')))
            .mul(mix(bed.g.mul(0.8).add(0.45), 1, coverage))
          mat.clearcoatNode = coverage.mul(materialReference('clearcoat', 'float'))
          mat.clearcoatRoughnessNode = width.mul(materialReference('clearcoatRoughness', 'float'))
        } else if (mat.userData.deck === 'basalt') {
          const fill = smoothstep(0.58, 0.95, bed.r).oneMinus().mul(wear.g.mul(0.56).add(0.24))
          albedo = vec4(mix(albedo.rgb, vec3(0.34, 0.286, 0.214), fill), albedo.a)
          rough = mix(rough, 0.93, fill)
        }
        mat.aoNode = bed.r.sub(1).mul(materialReference('aoMapIntensity', 'float')).add(1)
        if (mat.metalnessMap === mat.aoMap)
          mat.metalnessNode = bed.b.mul(materialReference('metalness', 'float'))
        mat.roughnessNode = rough
      }
      mat.colorNode = albedo
    }
    if (!mat?.isShaderMaterial) return
    if (mat.name === 'sky') object.material = skyMaterial(mat)
    if (mat.name === 'shield') object.material = shield
    if (mat.uniforms.outlet) object.material = spillMaterial(mat)
  }

  let enlarge
  function paint(fraction, draw) {
    if (fraction === 1) return draw()
    enlarge ??= enlarger(renderer)
    enlarge(fraction, draw)
  }

  function render(scene, camera, _dt, optical, ultra = false, fraction = 1) {
    // The starting grid and shield meshes are replaced between races.
    scene.traverse(prepare)
    if (!renderer.shadowMap.enabled || quality <= 0.7) {
      fast ??= forward(renderer, scene, camera, optical)
      paint(fraction, () => fast.render())
      return
    }
    // A direct first frame allocates the light's shadow map for GodraysNode.
    if (!sun?.shadow.map) {
      renderer.render(scene, camera)
      return false
    }
    if (!effects) {
      effects = lighting(renderer, scene, camera, sun, optical)
      effects.adapt(quality)
    }
    paint(fraction, () => effects.render(ultra))
  }

  function adapt(scale) {
    quality = scale
    effects?.adapt(scale)
  }
  // Prepare the grid's shaders before GO, then the cheaper tier and the
  // upscaler that Adaptive can switch to in the middle of a bend.
  async function compile(scene, camera, optical, lower, wanted) {
    scene.traverse(prepare)
    const shadows = renderer.shadowMap.enabled
    const rich = shadows && quality > 0.7
    if (!rich) fast ??= forward(renderer, scene, camera, optical)
    else if (!effects && sun?.shadow.map) {
      effects = lighting(renderer, scene, camera, sun, optical)
      effects.adapt(quality)
    }
    const tier = rich ? effects : fast
    if (tier) {
      // Three collects its work before the first wait.
      const undo = revealShaders(scene)
      let ready
      try {
        scene.traverse(prepare)
        ready = tier.compile()
      } finally {
        undo()
      }
      await ready
    }
    if (rich && effects && wanted()) {
      // Only a real draw builds the shadow pass, and it sends the geometry
      // too. A plain second draw replaces the effects on the canvas.
      const undo = revealShaders(scene)
      try {
        // Adaptive shrinks the picture before it gives up these effects.
        paint(0.9375, () => effects.render(false))
      } finally {
        undo()
        effects.render(false)
      }
    }
    if (rich && lower && wanted()) {
      // Shadows are part of every lit shader, so switch them for the whole
      // draw. The second draw replaces the revealed effects on the canvas.
      fast ??= forward(renderer, scene, camera, optical)
      renderer.shadowMap.enabled = false
      const undo = revealShaders(scene)
      try {
        paint(2 / 3, () => fast.render())
      } finally {
        undo()
        paint(2 / 3, () => fast.render())
        renderer.shadowMap.enabled = shadows
      }
    }
    await renderer.backend.device.queue.onSubmittedWorkDone()
  }
  return { renderer, render, adapt, prepare, compile }
}
