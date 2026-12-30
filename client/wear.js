import { Material, ShaderChunk } from 'three'

// The first span follows the entire lap. Each branch has independent tyre
// tracks, in race-distance coordinates, with a guard band for mip filtering.
export function wearAtlas(track) {
  let offset = 0
  const strips = [{ route: 0, start: 0, end: track.length }, ...track.cuts].map(({ route, start, end }) => {
    const span = { route, start, end, origin: offset + 8 - start }
    offset += end - start + 16
    return span
  })
  return { strips, length: offset }
}

export function verge(id) {
  if (id === 'caldera') return [1.16, 0.44, -0.13]
  if (id === 'spire') return [0.61, 0.52, 0.4]
  if (id === 'delta') return [0.86, 0.73, 0.51]
  if (id === 'vale') return [0.69, 0.54, 0.31]
  if (id === 'nami') return [0.13, 0.22, 0.25]
  return [0.62, 0.42, 0.11]
}

// A porous bed under the film returns less diffuse light. In thin
// patches the substrate still breaks up the reflected highlight.
const rain = `
  // Break up the repeated 9 m water film with lap-scale tyre displacement.
  float cleared = smoothstep(0.63,1.,wear.r);
  texelRoughness.r *= 1. - 0.68 * cleared;
  texelRoughness.g += 0.12 * cleared;
  roughnessFactor += roughness * 0.12 * cleared;
  float pool = texelRoughness.r;
  diffuseColor.rgb *= 1. - waterLoss * pool;
  vec4 deckScan = texture2D(aoMap,vAoMapUv);
  float bed = deckScan.g;
  roughnessFactor *= mix(0.45 + 0.8 * bed,1.,pool);
`

// Sediment accumulates in the deep joints of the Appian stones. The AO
// scan gives their exact footprint, and the wear atlas varies the fill.
const joints = `
  float joint = 1. - smoothstep(.58, .95, texelRoughness.r);
  float dust = joint * (.24 + .56 * wear.g);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34, .286, .214), dust);
  roughnessFactor = mix(roughnessFactor, .93, dust);
`

// All channels of each scan have the same UV transform, so a packed
// map needs only one filtered lookup. Leave unrelated materials alone.
// If a future Three revision changes a chunk, the default sampling in
// that chunk remains valid.
function shareSamples(src, wet) {
  const extract = (name, key, channels) => {
    src = src.replace('#include <' + name + '>', ShaderChunk[name].replace(key, channels))
  }
  const bed = wet ? 'deckScan' : 'texelRoughness'
  extract('aomap_fragment', 'texture2D( aoMap, vAoMapUv )', bed)
  extract('metalnessmap_fragment', 'texture2D( metalnessMap, vMetalnessMapUv )', bed)
  if (wet) {
    extract(
      'lights_physical_fragment',
      /texture2D\( clearcoat(?:Roughness)?Map, vClearcoat(?:Roughness)?MapUv \)/g,
      'texelRoughness'
    )
  }
  return src
}

// Plain scenery uses the same packed scans as the road. Install this
// before the shadow filter, leaving custom surface shaders in charge of
// their own channels. Identical texture objects share UVs and transforms.
export function shareSurfaceScan(mat) {
  if (
    !mat.isMeshStandardMaterial || !mat.aoMap || mat.aoMap !== mat.roughnessMap ||
    (mat.metalnessMap && mat.metalnessMap !== mat.aoMap) ||
    mat.onBeforeCompile !== Material.prototype.onBeforeCompile
  ) return
  mat.packedSurface = true
  mat.customProgramCacheKey = () => 'packed-surface'
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shareSamples(shader.fragmentShader, false)
  }
}

// A single additional sample for colour, roughness and the bank of loose
// material against each kerb. See the corresponding nodes in webgpu.js.
export function roadWear(mat, track, loader, shared) {
  mat.wearMap = shared ?? loader.load('/road/' + track.id + '-wear.webp')
  mat.wearMap.anisotropy = 4
  mat.verge = verge(track.id)
  const wet = track.id === 'nami' && !!mat.roughnessMap && !!mat.aoMap
  if (wet) {
    const deck = mat.userData.deck
    mat.absorption = deck === 'steel' ? 0.06 : deck === 'brick' ? 0.38 : 0.27
  }
  const stone = mat.userData.deck === 'basalt' && mat.aoMap
  const packed = mat.aoMap && (wet || mat.roughnessMap === mat.aoMap)
  mat.customProgramCacheKey = () =>
    wet ? 'asphalt-wear-rain' : stone ? 'basalt-wear' : packed ? 'asphalt-wear-dry' : 'asphalt-wear'
  mat.onBeforeCompile = shader => {
    if (wet) shader.uniforms.waterLoss = { value: mat.absorption }
    shader.uniforms.wearMap = { value: mat.wearMap }
    shader.uniforms.verge = { value: mat.verge }
    shader.vertexShader =
      'attribute vec2 wearUV; varying vec2 vWearUV;\n' +
      shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvWearUV = wearUV;')
    shader.fragmentShader =
      (wet ? 'uniform float waterLoss;\n' : '') +
      'uniform sampler2D wearMap; uniform vec3 verge; varying vec2 vWearUV;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        #include <map_fragment>
        vec4 wear = texture2D(wearMap,vWearUV);
        vec3 tint = vec3(0.17 + 1.39 * wear.g) + max(0.,wear.b-wear.g) * verge;
        diffuseColor.rgb *= mix(vec3(1.),tint,wear.a);`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
        #include <roughnessmap_fragment>
        roughnessFactor *= mix(1.,0.61 + 0.54*wear.r,wear.a);
        ${wet ? rain : stone ? joints : ''}`
        )
    if (packed) shader.fragmentShader = shareSamples(shader.fragmentShader, wet)
  }
  return mat
}
