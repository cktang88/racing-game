import { BufferAttribute, Vector4 } from 'three'

// The static sun field is only alive during the course build. Keep one
// byte of coverage per road vertex, including the edges of every bank
// and raised fork. The ink strength can change with the shadow setting
// without rewriting any geometry or changing the shader.
export function* bakeDeckSteps(group, color, opacity, shade) {
  const ink = new Vector4(color.r, color.g, color.b, opacity)
  const patched = new Set()
  for (const { geometry, material } of group.children) {
    if (!geometry?.attributes.wearUV || !material?.wearMap) continue
    const { position: p, wearUV } = geometry.attributes
    const weights = new Uint8Array(p.count)
    for (let i = 0; i < p.count; i++) {
      if (i && i % 2048 === 0) yield
      const amount = shade(p.getX(i), p.getY(i) + 0.011, p.getZ(i), wearUV.getY(i))
      weights[i] = Math.round(255 * amount)
    }
    geometry.setAttribute('roadShade', new BufferAttribute(weights, 1, true))
    if (patched.has(material)) continue
    patched.add(material)
    tintDeck(material, ink)
  }
  return ink
}

// Tint after lighting, before fog, just as the translucent sheet would.
// Keep the road's original scan, tread, sun filter and light variant.
function tintDeck(material, ink) {
  const compile = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + '-shade'
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer)
    shader.uniforms.roadInk = { value: ink }
    shader.vertexShader = 'attribute float roadShade; varying float vRoadShade;\n' +
      shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvRoadShade = roadShade;')
    shader.fragmentShader = 'uniform vec4 roadInk; varying float vRoadShade;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', `
        outgoingLight = mix(outgoingLight, roadInk.rgb, vRoadShade * roadInk.a);
        #include <opaque_fragment>`)
  }
}
