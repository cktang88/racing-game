import { courseKit } from './course-kit.js'
import { ShaderChunk } from 'three'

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
  if (id === 'caldera') return [1.16, 0.44, -0.18]
  if (id === 'nami') return [0.13, 0.22, 0.25]
  return [0.62, 0.42, 0.11]
}

// A porous bed under the film returns less diffuse light. In thin
// patches the substrate still breaks up the reflected highlight.
const rain = `
  float pool = texelRoughness.r;
  diffuseColor.rgb *= 1. - waterLoss * pool;
  vec4 deckScan = texture2D(aoMap,vAoMapUv);
  float bed = deckScan.g;
  roughnessFactor *= mix(0.45 + 0.8 * bed,1.,pool);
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

// A single additional sample for colour, roughness and the bank of loose
// material against each kerb. See the corresponding nodes in webgpu.js.
export function roadWear(mat, track, loader, shared) {
  mat.wearMap = shared ?? loader.load('/road/' + courseKit(track.id) + '-wear.webp')
  mat.wearMap.anisotropy = 4
  mat.verge = verge(courseKit(track.id))
  const wet = track.id === 'nami' && !!mat.roughnessMap && !!mat.aoMap
  if (wet) {
    const deck = mat.userData.deck
    mat.absorption = deck === 'steel' ? 0.06 : deck === 'brick' ? 0.38 : 0.27
  }
  const packed = mat.aoMap && (wet || mat.roughnessMap === mat.aoMap)
  mat.customProgramCacheKey = () => (wet ? 'asphalt-wear-rain' : packed ? 'asphalt-wear-dry' : 'asphalt-wear')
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
        ${wet ? rain : ''}`
        )
    if (packed) shader.fragmentShader = shareSamples(shader.fragmentShader, wet)
  }
  return mat
}
