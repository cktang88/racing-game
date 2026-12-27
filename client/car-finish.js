import * as THREE from 'three'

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
  for (let i = 0; i < values.length; i += 4) {
    const sparkle = noise()
    const a = noise(),
      b = noise()
    values[i] = 255
    values[i + 1] = 206 - 60 * sparkle + 12 * a
    values[i + 2] = 189 + 84 * sparkle
    values[i + 3] = 255
    normals[i] = 128 + 52 * a
    normals[i + 1] = 128 + 52 * b
    normals[i + 2] = 255 - 10 * (a * a + b * b)
    normals[i + 3] = 255
  }
  flakes = tex(values, 'Metallic pigment')
  orangePeel = tex(normals, 'Clear paint microstructure')
}

export function paintDetail(m, finish) {
  finishMaps()
  m.metalnessMap = flakes
  m.roughnessMap = flakes
  m.normalMap = orangePeel
  m.normalScale.set(0.089, 0.089)
  if (m.clearcoat) {
    m.clearcoatNormalMap = orangePeel
    m.clearcoatNormalScale.set(0.027, 0.027)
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
     if(skyStrength < 1.) outgoingLight *= mix(vec3(.631),vec3(1.052),dye);
     if(skyStrength > 1. && diffuseColor.a>.42) {
       diffuseColor.a=mix(diffuseColor.a,.995,fresnel);
       outgoingLight += (.011+.182*fresnel)*vec3(.48,.76,1.)*smoothstep(.008,.842,ray.y);
     }
     vec3 glint = vec3(.52,.61,.72)*(rim*.75 + horizon*.61) * (.29 + .89*light);
     glint += vec3(.061,.116,.186) * sky * clouds;
     outgoingLight += skyStrength * (.29+1.39*fresnel) * daylight * glint;
     #include <opaque_fragment>`
      )
  }
  return material
}
