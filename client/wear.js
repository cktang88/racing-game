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

// A single additional sample for colour, roughness and the bank of loose
// material against each kerb. See the corresponding nodes in webgpu.js.
export function roadWear(mat, track, loader, shared) {
  mat.wearMap = shared ?? loader.load('/road/' + track.id + '-wear.webp')
  mat.wearMap.anisotropy = 4
  mat.verge = verge(track.id)
  mat.customProgramCacheKey = () => 'asphalt-wear'
  mat.onBeforeCompile = shader => {
    shader.uniforms.wearMap = { value: mat.wearMap }
    shader.uniforms.verge = { value: mat.verge }
    shader.vertexShader =
      'attribute vec2 wearUV; varying vec2 vWearUV;\n' +
      shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvWearUV = wearUV;')
    shader.fragmentShader =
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
        roughnessFactor *= mix(1.,0.61 + 0.54*wear.r,wear.a);`
        )
  }
  return mat
}
