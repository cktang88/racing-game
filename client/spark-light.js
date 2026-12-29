import * as T from 'three'

// Preintegrate a tapered filament, scattered light and the incandescent
// bead at its leading edge. The shader only needs one filtered lookup.
// Store radiance, not opacity, so fractional-pixel streaks stay coloured.
function filament() {
  const w = 64,
    h = 128
  const data = new Uint8Array(w * h * 4)
  for (let j = 0; j < h; j++) {
    const t = (j + 0.5) / h
    const a = Math.min(1, (1 - t) * 8)
    const tail = t * t * (3 - 2 * t) * a * a
    const head = (t - 0.868) / 0.071
    for (let i = 0; i < w; i++) {
      const x = (2 * i + 1) / w - 1
      const spine = x / (0.054 + t * 0.105)
      const filament = Math.exp(-spine * spine) * tail
      const ember = Math.exp(-x * x * 30 - head * head)
      const glow = Math.exp(-x * x * 5.4) * tail
      const k = 4 * (j * w + i)
      data[k] = Math.round(255 * (0.56 * filament + 0.23 * glow + 0.21 * ember))
      data[k + 1] = Math.round(255 * ember)
      data[k + 3] = 255
    }
  }
  const map = new T.DataTexture(data, w, h)
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

export function sparkLight() {
  const material = new T.MeshBasicMaterial({
    name: 'Hot metal',
    map: filament(),
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: T.AdditiveBlending,
    toneMapped: false
  })
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '').replace(
      '#include <color_fragment>',
      `
        #include <color_fragment>
        vec2 light = texture2D(map, vMapUv).rg;
        float peak = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b);
        diffuseColor.rgb = diffuseColor.rgb * light.r + vec3(0.22 * peak * light.g);
      `
    )
  }
  return material
}
