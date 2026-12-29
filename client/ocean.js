import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three'

// A periodic patch of intersecting wave trains. R and G store the two
// signed slopes, B the height and A the bubbles that break up the foam.
// Integer wave numbers give each moving patch a seamless wrap in both
// directions. Longer waves carry most of the height, small ones roughen
// the normal. The same 64 KiB field serves both coasts and both backends.
const size = 128
export const SPIRE_WIND = [0.96, 0.28]
const modes = [
  [3, -1, 0.28, 4], [4, 1, 0.32, 63], [5, 0, 0.43, 17], [6, -2, 0.38, 87],
  [7, 1, 0.41, 36], [8, -1, 0.31, 104], [9, 3, 0.28, 24], [11, -4, 0.17, 82],
  [13, 2, 0.16, 56], [14, -6, 0.13, 111], [17, 5, 0.09, 61], [20, -2, 0.08, 117],
  [23, 8, 0.052, 43], [26, -11, 0.044, 91], [31, 3, 0.039, 7], [35, -8, 0.027, 98]
]

// Broken bubbles are independent of the regular wave numbers. Sample
// the same random field at several scales to keep the holes continuous
// across the moving tile's edges, even at the closest camera height.
function bubbles() {
  let seed = 8539
  const grid = Float32Array.from({ length: size * size }, () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 0x100000000 - 0.5
  })
  return (x, y, span) => {
    const i = x >> span,
      j = y >> span
    const mask = (size >> span) - 1
    const u = x / (1 << span) - i,
      v = y / (1 << span) - j
    const next = (i + 1) & mask
    const a = j * size,
      b = ((j + 1) & mask) * size
    return (grid[a + i] * (1 - u) + grid[a + next] * u) * (1 - v) +
      (grid[b + i] * (1 - u) + grid[b + next] * u) * v
  }
}
function* surface() {
  const mask = size - 1
  const foam = bubbles()
  const cycle = Float32Array.from({ length: size }, (_, i) => Math.sin(i * 2 * Math.PI / size))
  const data = new Uint8ClampedArray(4 * size * size)
  let n = 0
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let h = 0,
        dx = 0,
        dy = 0
      for (let i = 0; i < modes.length; i++) {
        const m = modes[i]
        const k = (m[0] * x + m[1] * y + m[3]) & mask
        const slope = m[2] * cycle[(k + size / 4) & mask]
        h += m[2] * cycle[k]
        dx -= m[0] * slope
        dy -= m[1] * slope
      }
      data[n++] = 127.5 + 9 * dx
      data[n++] = 127.5 + 13 * dy
      data[n++] = 127.5 + 64 * h
      data[n++] = 127.5 + 99 * foam(x, y, 0) + 128 * foam(x, y, 1) + 148 * foam(x, y, 3)
    }
    if ((y & 7) === 7) yield
  }
  return new Uint8Array(data.buffer)
}

let field
export function* waveChart() {
  field ??= yield* surface()
  const map = new DataTexture(field, size, size)
  map.wrapS = map.wrapT = RepeatWrapping
  map.generateMipmaps = true
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.needsUpdate = true
  return map
}

// Sample just the largest moving octave at the rocks. Only two small
// mip levels of the fixed shoals are needed to project their position.
function half(data, n) {
  const out = new Uint8Array(n * n)
  for (let j = 0; j < n; j += 2) {
    let k = j * n * 4
    for (let i = 0; i < n; i += 2, k += 8) {
      for (let c = 0; c < 4; c++) {
        const a = k + c,
          b = a + n * 4
        out[j * n + i * 2 + c] = (data[a] + data[a + 4] + data[b] + data[b + 4] + 2) >> 2
      }
    }
  }
  return out
}

function sample(data, n, u, v, channel) {
  const x = u * n - 0.5,
    y = v * n - 0.5
  const i = Math.floor(x),
    j = Math.floor(y)
  const fx = x - i,
    fy = y - j,
    mask = n - 1
  const a = (i & mask) * 4 + channel,
    b = ((i + 1) & mask) * 4 + channel
  const row = (j & mask) * n * 4,
    next = ((j + 1) & mask) * n * 4
  const top = data[row + a] * (1 - fx) + data[row + b] * fx
  const bottom = data[next + a] * (1 - fx) + data[next + b] * fx
  return (top * (1 - fy) + bottom * fy) / 255
}

export function* swellProfile(wind) {
  field ??= yield* surface()
  const mid = half(field, size)
  yield
  const low = half(mid, size / 2)
  // Same curved bank, trilinear filtering and advection as the sea below.
  function phase(x, z) {
    const p = x * 0.6 + z * 0.8,
      q = z * 0.6 - x * 0.8
    const u = (p + Math.sin(q * 0.018) * 31) / 768,
      v = (q + Math.sin(p * 0.011) * 53) / 768
    const bank = c => sample(mid, 64, u, v, c) * 0.25 + sample(low, 32, u, v, c) * 0.75 - 0.5
    const shift = bank(3) * 4.5
    return [
      x * wind[0] + z * wind[1] + bank(0) * 16 + shift,
      z * wind[0] - x * wind[1] + bank(1) * 16 + shift
    ]
  }
  function height(u, v, time) {
    return sample(field, size, (u - 4.7 * time) / 96, (v - 0.19 * time) / 96, 2)
  }
  return { phase, height }
}

// Keep the sky's single background draw. Project the ray to sea level in
// metres so camera translation, the tide line and passing boats agree.
// Each smaller octave travels more slowly, following deep-water dispersion.
export const oceanShader = `
  uniform sampler2D waves;
  uniform vec2 wind;
  vec3 ocean(vec3 d,vec3 sky,vec3 warmth,float pixel){
    float down=-d.y;
    float distanceToSea=cameraPosition.y/max(.002,down);
    vec2 p=cameraPosition.xz+d.xz*distanceToSea;
    vec2 across=vec2(-wind.y,wind.x);
    vec2 q=vec2(dot(p,wind),dot(p,across));
    // Estimate the footprint along both axes as the view grazes the sea.
    float lod=log2(max(1.,128.*pixel*distanceToSea*inversesqrt(max(.035,down))));
    // Shoals live in world space independently of the wind. Bend the
    // long crests around the shallows, then add short crossing chop.
    vec2 bed=vec2(dot(p,vec2(.6,.8)),dot(p,vec2(-.8,.6)));
    bed+=sin(bed.yx*vec2(.018,.011))*vec2(31.,53.);
    vec4 bank=textureLod(waves,bed/768.,max(1.75,lod-9.585));
    vec2 drift=q+(bank.rg-.5)*16.+(bank.a-.5)*4.5;
    vec4 swell=textureLod(waves,(drift-vec2(4.7,.19)*time)/96.,lod-6.585);
    vec2 sight=vec2(dot(d.xz,wind),dot(d.xz,across));
    vec2 lift=q+(swell.rg-.5)*1.04+(bank.rg-.5)*2.7-sight*(swell.b-.5)*(.62/max(.15,down));
    vec2 crossing=vec2(dot(lift,vec2(.8,.6)),dot(lift,vec2(-.6,.8)));
    vec4 chop=textureLod(waves,(crossing-vec2(2.73,-.17)*time)/32.,lod-5.);
    vec2 ripple=lift+(chop.rg-.5)*.47;
    vec4 ruffle=textureLod(waves,(ripple-vec2(1.36,-.14)*time)/8.,lod-3.);
    vec2 small=vec2(dot(ripple,vec2(.8,-.6)),dot(ripple,vec2(.6,.8)));
    vec4 grain=textureLod(waves,(small+(ruffle.rg-.5)*.11-vec2(.68,.04)*time)/2.,lod-1.);
    vec2 crossed=vec2(.8,.6)*(chop.r-.5)+vec2(-.6,.8)*(chop.g-.5);
    vec2 fine=vec2(.8,-.6)*(grain.r-.5)+vec2(.6,.8)*(grain.g-.5);
    vec2 slope=.31*(swell.rg-.5)+.37*crossed+.34*(ruffle.rg-.5)+.31*fine;
    vec2 tilt=wind*slope.x+across*slope.y;
    vec3 normal=normalize(vec3(tilt.x,1.,tilt.y));
    vec3 reflected=reflect(d,normal);
    vec2 mirror=vec2(atan(reflected.x,-reflected.z)*azimuth+rotation,
                     offset+asin(clamp(reflected.y,.015,1.))*elevation);
    vec3 cloud=textureLod(pano,mirror,0.).rgb;
    float rim=pow(1.-clamp(-dot(normal,d),0.,1.),5.);
    float shelf=smoothstep(.275,.765,.55*bank.b+.29*bank.a+.16*bank.g);
    vec3 deep=sunset>.5?vec3(.005,.035,.075):vec3(.005,.064,.125);
    vec3 shoal=sunset>.5?vec3(.01,.118,.142):vec3(.009,.246,.252);
    float height=.83*swell.b+.17*chop.b+.16*(ruffle.b-.5);
    float rib=smoothstep(.43,.66,height)*(1.-smoothstep(.67,.79,height));
    float shade=1.-.54*rib*smoothstep(.04,.31,.5-swell.r);
    float light=.16+.49*swell.b+.53*chop.b+.46*ruffle.b+.18*grain.b;
    vec3 water=mix(deep,shoal,shelf)*light*shade;
    vec3 surface=mix(water,cloud,.061+(.38+.19*smoothstep(.04,.36,down))*rim);
    float spec=max(0.,dot(reflected,sun));
    surface+=warmth*(.24*pow(spec,45.)+1.05*pow(spec,390.)+6.9*pow(spec,1750.));
    float flash=smoothstep(.71,.93,ruffle.r+.21*(grain.b-.5))*smoothstep(.48,.75,chop.b);
    surface+=flash*(vec3(.068,.09,.105)+warmth*.35*spec*spec*spec);
    // White water starts on the steep front. A weaker streak lingers
    // on the back as the pressure falls and the crest runs ahead.
    float cap=smoothstep(.754,.878,height+.16*(swell.r-.5));
    float trail=smoothstep(.64,.855,height-.25*(swell.r-.5));
    float lace=smoothstep(.39,.66,.37*chop.a+.42*ruffle.a+.21*grain.a);
    float foam=cap*(.06+.71*lace)+trail*(.013+.17*lace);
    surface=mix(surface,vec3(.76,.9,.99),foam);
    float haze=.6*smoothstep(96.,980.,distanceToSea);
    vec3 mist=sunset>.5?vec3(.25,.21,.26):vec3(.23,.335,.4);
    surface=mix(surface,mist,haze);
    return mix(sky,surface,sunset>.5?smoothstep(.002,.024,down):smoothstep(.012,.085,down));
  }
`
