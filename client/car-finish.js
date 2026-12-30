import * as THREE from 'three'

// These finishes deliberately bind one texture to several Three channels.
// WebGL sees distinct sampler uniforms and can't infer that their UVs and
// texels are identical. Share the unscaled values, keeping both layers'
// normal strengths and the wheel's two offset relief samples.
export function shareFinish(m) {
  if (!m.roughnessMap || m.roughnessMap !== m.metalnessMap) return m
  const compile = m.onBeforeCompile
  const key = m.customProgramCacheKey() + '/finish'
  m.customProgramCacheKey = () => key
  m.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer)
    const chunk = (name, source) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <' + name + '>', source)
    }
    const parts = THREE.ShaderChunk
    const metal = 'texture2D( metalnessMap, vMetalnessMapUv )'
    chunk('metalnessmap_fragment', parts.metalnessmap_fragment.replace(metal, 'texelRoughness'))
    if (m.iridescenceThicknessMap === m.roughnessMap) {
      const pearl = 'texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv )'
      chunk('lights_physical_fragment', parts.lights_physical_fragment.replace(pearl, 'texelRoughness'))
    }
    if (m.normalMap && m.normalMap === m.clearcoatNormalMap) {
      const sample = 'texture2D( normalMap, vNormalMapUv )'
      const base = parts.normal_fragment_maps.replaceAll(sample, 'paintDetail')
      const coat = parts.clearcoat_normal_fragment_maps
        .replace('texture2D( clearcoatNormalMap, vClearcoatNormalMapUv )', 'paintDetail')
        .replace('tbn2', 'tbn')
      chunk('normal_fragment_maps', 'vec4 paintDetail = ' + sample + ';\n' + base)
      chunk('clearcoat_normal_fragment_maps', coat)
    }
    if (m.bumpMap && m.bumpMap === m.map) {
      // Pass the wheel atlas centre to Three's forward difference helper.
      // Leave both chunks alone if a future Three changes its signature.
      const call = 'dHdxy_fwd()'
      if (!parts.bumpmap_pars_fragment.includes(call) || !parts.normal_fragment_maps.includes(call)) return
      const relief = parts.bumpmap_pars_fragment
        .replace(call, 'dHdxy_fwd(float center)')
        .replace('texture2D( bumpMap, vBumpMapUv ).x', 'center')
        .replaceAll('texture2D( bumpMap,', 'texture2D( map,')
        .replaceAll('vBumpMapUv', 'vMapUv')
      chunk('bumpmap_pars_fragment', relief)
      chunk('normal_fragment_maps', parts.normal_fragment_maps.replace(call, 'dHdxy_fwd(sampledDiffuseColor.r)'))
    }
  }
  return m
}

let flakes, orangePeel
// One small tile shared by every close-up car. The basecoat normals scatter
// more light than the ripples on the clear layer. Filtering both
// textures into mipmaps keeps the highlights stable at chase distance.
function finishMaps() {
  if (flakes) return
  const size = 128
  const values = new Uint8Array(size * size * 4)
  const normals = new Uint8Array(values.length)
  let seed = 41721
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296 - 0.5
  }
  const tex = (data, name) => {
    const map = new THREE.DataTexture(data, size, size)
    map.name = name
    map.generateMipmaps = true
    map.minFilter = THREE.LinearMipmapLinearFilter
    map.magFilter = THREE.LinearFilter
    map.wrapS = map.wrapT = THREE.RepeatWrapping
    map.repeat.set(22, 17)
    map.anisotropy = 2
    map.needsUpdate = true
    return map
  }
  // Finite differences of a periodic height field give the clear film
  // connected ripples. Random independent normals sparkle like frost.
  const h = Float32Array.from({ length: size * size }, noise)
  const mask = size - 1
  const at = (x, y) => h[(x & mask) + (y & mask) * size]
  const relief = (x, y) =>
    at(x, y) + 0.52 * (at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1))
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = 4 * (y * size + x)
      const sparkle = noise()
      const a = (relief(x + 1, y) - relief(x - 1, y)) * 0.31
      const b = (relief(x, y + 1) - relief(x, y - 1)) * 0.31
      const length = 127 / Math.hypot(1, a, b)
      values[i] = values[i + 3] = normals[i + 3] = 255
      values[i + 1] = 209 - 50 * sparkle
      values[i + 2] = 201 + 98 * sparkle
      normals[i] = 128 - length * a
      normals[i + 1] = 128 - length * b
      normals[i + 2] = 128 + length
    }
  }
  flakes = tex(values, 'Metallic pigment')
  orangePeel = tex(normals, 'Clear paint microstructure')
}

export function paintDetail(m, finish) {
  finishMaps()
  m.metalnessMap = flakes
  m.roughnessMap = flakes
  m.normalMap = orangePeel
  m.normalScale.set(0.071, 0.071)
  if (m.clearcoat) {
    m.clearcoatNormalMap = orangePeel
    m.clearcoatNormalScale.set(0.023, 0.023)
  }
  if (finish === 'pearl') m.iridescenceThicknessMap = flakes
  return m
}

// Supplement the circuit probe with low roadside highlights. WebGPU
// uses the same material strength in coat.js. On both renderers,
// the projected cells are fixed in world space. The material therefore
// glints over distance even on a straight road with constant camera angles.
export function reflectSky(material, strength) {
  material.skyStrength = strength
  material.onBeforeCompile = shader => {
    shader.uniforms.skyStrength = { value: strength }
    shader.fragmentShader =
      'uniform float skyStrength;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `vec3 sight = normalize(vViewPosition);
     vec3 ray = transformDirectionByInverseViewMatrix(reflect(-sight, normal), viewMatrix);
     float edge = 1.0 - clamp(dot(normal, sight), 0.0, 1.0);
     float fresnel = edge * edge * edge;
     float height = ray.y + 0.04 * ray.x * ray.z;
     vec3 origin = cameraPosition - transformDirectionByInverseViewMatrix(sight,viewMatrix)*length(vViewPosition);
     vec2 point = origin.xz + ray.xz * 8.4;
     float rail = dot(point, vec2(.074,.047));
     float panel = abs(fract(rail+.28)-.5);
     float light = 1.-smoothstep(.21,.342,panel);
     float daylight = clamp(length(reflectedLight.indirectSpecular)*4.0,.34,1.);
     // Integrate narrow reflected strips over a pixel on steep fenders.
     float w = min(.174,.51*fwidth(height));
     float horizon = smoothstep(-.017-w,.036+w,height)*(1.-smoothstep(.074-w,.229+w,height));
     float rim = (1.-smoothstep(.007,.028+w,abs(height-.073))) * .034/(.034+w);
     float sky = smoothstep(.13,.42,height)*(1.-smoothstep(.53,.942,height));
     float clouds = .48+.52*smoothstep(-.6,.74,ray.x-ray.z);
     vec3 dye = diffuseColor.rgb/max(.1,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)));
     if(skyStrength < 1.) outgoingLight *= mix(vec3(.79),vec3(.93),dye);
     if(skyStrength > 1. && diffuseColor.a>.42) {
       diffuseColor.a=mix(diffuseColor.a,.995,fresnel);
       outgoingLight += (.002+.046*fresnel)*vec3(.48,.76,1.)*smoothstep(.008,.842,ray.y);
     }
     vec3 glint = vec3(.52,.61,.72)*(rim*.75 + horizon*.61) * (.29 + .89*light);
     glint += vec3(.061,.116,.186) * sky * clouds;
     outgoingLight += skyStrength * (.055+.41*fresnel) * daylight * glint;
     #include <opaque_fragment>`
      )
  }
  return material
}
