import { Color, Vector3 } from 'three'
import { palettes } from './livery-palettes.js'
import { patterns } from './car-patterns.js'

// Every accent variation shares the unmodified RGBA map. There is no
// palette cache indexed by hex string, and no CPU canvas read-back.
export function recolour(material, livery, hex) {
  // The bright red separation is only a mask. Even with Factory selected,
  // use the ink in the catalogue photo (including the matching tyre arcs).
  const factory = hex === 'factory'
  if (factory && material.vinylInk) return material
  const m = factory ? material : material.clone()
  m.vinylInk = new Color(factory ? palettes[livery].accent : hex)
  m.vinylAxis = new Vector3(...patterns[livery].ink)
  m.vinylBias = 0
  m.customProgramCacheKey = () => 'selective-vinyl'
  m.onBeforeCompile = shader => {
    shader.uniforms.vinylInk = { value: m.vinylInk }
    shader.uniforms.vinylAxis = { value: m.vinylAxis }
    shader.uniforms.vinylBias = { value: m.vinylBias }
    shader.fragmentShader =
      'uniform vec3 vinylInk, vinylAxis; uniform float vinylBias;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      #include <map_fragment>
      float coverage = smoothstep(.06,.92, dot(diffuseColor.rgb,vinylAxis)+vinylBias);
      diffuseColor.rgb = mix(diffuseColor.rgb, vinylInk, coverage);`
      )
  }
  return m
}

// Offset graphics need both sides. Symmetrical sheets use one half and
// mirror after filtering, so a change of ink never needs another map.
export function mirroredPrint(id) {
  return !patterns[id].full
}

export function printLivery(c, id, reserved = false, open = false) {
  const { full, draw } = patterns[id]
  c.translate(640, full ? 512 : 0)
  draw(c, reserved, open)
}

// Render a rival's ink, clear gaps and basecoat in one pass. Keep the
// tint in linear light before multiplying by the shell's ambient shadow.
// Blending at the cutout edge keeps distant lettering from flickering
// between two mip levels. WebGPU uses the same mix in webgpu.js.
export function printedPanel(paint, vinyl) {
  paint.map = vinyl.map
  paint.vinylInk = vinyl.vinylInk ?? new Color()
  paint.vinylAxis = vinyl.vinylAxis ?? new Vector3()
  paint.vinylBias = vinyl.vinylBias ?? 0
  paint.panelPrint = true
  const compile = paint.onBeforeCompile
  const key = paint.customProgramCacheKey() + '/printed-panel'
  paint.customProgramCacheKey = () => key
  paint.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer)
    shader.uniforms.vinylInk = { value: this.vinylInk }
    shader.uniforms.vinylAxis = { value: this.vinylAxis }
    shader.uniforms.vinylBias = { value: this.vinylBias }
    shader.fragmentShader =
      'uniform vec3 vinylInk, vinylAxis; uniform float vinylBias;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `vec4 sheet = texture2D(map, vMapUv);
        float ink = smoothstep(.06, .92, dot(sheet.rgb, vinylAxis) + vinylBias);
        float cover = smoothstep(.22, .63, sheet.a);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(sheet.rgb, vinylInk, ink), cover);`
        )
        .replace(
          '#include <metalnessmap_fragment>',
          `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, .24, cover);
        roughnessFactor = mix(roughnessFactor, .32, cover);`
        )
  }
  return paint
}
