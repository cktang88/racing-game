import * as T from 'three'
import { texture } from './textures.js'

const PI = Math.PI
const grey = 0x35414e,
  black = 0x131d29,
  orange = 0xed431e,
  silver = 0xa2b4c4

function surfacing(kit, target) {
  // Wall contact, shade under equipment and the platform rim use a second
  // UV set. The local concrete and surface normals keep their own scale.
  const shade = texture(768, 768, (c, w, h) => {
    const light = c.createRadialGradient(w / 2, h / 2, 23, w / 2, h / 2, 389)
    light.addColorStop(0, '#d3edff')
    light.addColorStop(0.38, '#dae1ec')
    light.addColorStop(0.69, '#a2b1c8')
    light.addColorStop(0.98, '#5d626b')
    c.fillStyle = light
    c.fillRect(0, 0, w, h)
    c.save()
    c.translate(w / 2, h / 2)
    c.scale(w / 20, h / 20)
    function shade(x, z, a, b) {
      c.save()
      c.translate(x, z)
      c.scale(a, b)
      const g = c.createRadialGradient(0, 0, 0.34, 0, 0, 1)
      g.addColorStop(0, '#060a12eb')
      g.addColorStop(0.46, '#070a108d')
      g.addColorStop(1, '#03050c00')
      c.fillStyle = g
      c.fillRect(-1, -1, 2, 2)
      c.restore()
    }
    for (const side of [-1, 1]) {
      shade(5.6 * side, -8.12, 4.13, 1.84)
      shade(8.1 * side, 0, 1.75, 11)
      shade(6.45 * side, side < 0 ? 5.83 : -4.97, 1.46, 1.082)
      shade(7.52 * side, 6.25 * side, 0.92, 1.09)
      for (let j = -1; j <= 1; j++) shade(side * 6, j * 6, 1, 1)
    }
    c.strokeStyle = '#323742'
    c.lineWidth = 0.128
    c.beginPath()
    c.arc(0, 0, 3.8, 0, 2 * PI)
    c.stroke()
    c.strokeStyle = '#fa5023'
    c.lineWidth = 0.095
    c.beginPath()
    c.arc(0, 0, 3.98, 0.17, PI - 0.17)
    c.stroke()
    c.beginPath()
    c.arc(0, 0, 3.98, PI + 0.17, 2 * PI - 0.17)
    c.stroke()
    c.strokeStyle = '#f5dfb9'
    c.lineWidth = 0.051
    for (let d = 0; d < 64; d++) {
      c.beginPath()
      c.moveTo(3.68, 0)
      c.lineTo(d % 4 === 0 ? 3.42 : 3.6, 0)
      c.stroke()
      c.rotate(PI / 32)
    }
    // Paint lies in the two spare channels of the same surface mask.
    c.fillStyle = '#f34826'
    for (const side of [-1, 1]) {
      c.save()
      c.translate(3.98 * side, 0)
      c.rotate(side * Math.PI * 0.5)
      for (let i = -2; i <= 2; i++) {
        c.save()
        c.translate(i * 0.179, 0)
        c.transform(1, 0, 0.37, 1, 0, 0)
        c.fillRect(-0.047, -0.095, 0.094, 0.19)
        c.restore()
      }
      c.restore()
    }
    c.restore()
  })
  shade.channel = 1
  const mat = kit.scan('floor', 6, 6, 0xb3c7dd, 0.74, 0.1, 0.73)
  mat.aoMap = shade
  mat.bayPaint = shade
  mat.aoMapIntensity = 0.93
  mat.color.multiplyScalar(1.51)
  const g = new T.PlaneGeometry(20, 20, 8, 8)
  g.setAttribute('uv1', g.attributes.uv.clone())
  kit.atlas.map(g, 24, 24, 0, true)
  const floor = new T.Mesh(g, mat)
  floor.rotation.x = -PI * 0.5
  floor.name = 'Polished concrete'
  floor.receiveShadow = true
  if (target) {
    mat.bayMirror = target.texture
    mat.customProgramCacheKey = () => 'polished-pad'
    mat.onBeforeCompile = shader => {
      shader.uniforms.bayMirror = { value: target.texture }
      shader.vertexShader =
        'varying vec4 padClip;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\npadClip=gl_Position;'
        )
      shader.fragmentShader =
        'varying vec4 padClip; uniform sampler2D bayMirror;\n' +
        shader.fragmentShader
          .replace(
            '#include <map_fragment>',
            `
         #include <map_fragment>
         vec3 paintMask=texture2D(aoMap,vAoMapUv).rgb;
         float signal=smoothstep(.08,.80, paintMask.r-paintMask.g);
         float indexPaint=smoothstep(.04,.27, paintMask.g-paintMask.b);
         vec3 stripe=mix(vec3(1.),vec3(2.9,2.54,1.88),indexPaint);
         diffuseColor.rgb*=mix(stripe,vec3(3.85,.30,.062),signal);`
          )
          .replace(
            '#include <emissivemap_fragment>',
            `
        #include <emissivemap_fragment>
        vec2 surface = (texture2D(normalMap,vNormalMapUv).rg-0.5);
        vec2 st=padClip.xy/padClip.w*vec2(0.5,-0.5)+0.5;
        vec3 reflection = textureLod(bayMirror,st+surface*vec2(.013,.034),1.31+1.68*roughnessFactor).rgb;
        float f = 1.-max(0.,dot(normalize(vViewPosition),normal));
        totalEmissiveRadiance+=min(vec3(4.),reflection)*(.066+.168*f*f*f);`
          )
    }
  }
  return floor
}

function* ribs(kit) {
  const { box, beam, tube, alloy, luminous, plain } = kit
  for (let j = -2; j <= 2; j++) {
    yield
    const z = j * 4.14
    for (const side of [-1, 1]) {
      box(side * 9, 3.52, z, 0.323, 7.04, 0.338, grey, alloy)
      box(side * 8.817, 3.52, z, 0.046, 7.04, 0.557, silver, alloy)
      box(side * 8.807, 0.737, z, 0.119, 1.474, 0.638, orange)
      for (const y of [0.23, 0.38, 1.15, 1.26, 2.3]) box(side * 8.73, y, z, 0.066, 0.055, 0.668, black)
      beam([side * 8.979, 4.204, z], [side * 6.36, 6.792, z], 0.208, grey, alloy)
    }
    for (const d of [-1, 1]) {
      const y = 6.445 + d * 0.395
      box(0, y, z, 18.052, 0.131, 0.222, grey, alloy)
      box(0, y - 0.067, z, 17.955, 0.042, 0.403, silver, alloy)
    }
    for (let k = 0; k <= 15; k++) {
      const a = -9 + 1.125 * k
      beam([a, k % 2 ? 6.054 : 6.83, z], [a + 1.125, k % 2 ? 6.83 : 6.054, z], 0.108, grey, alloy)
    }
  }
  for (const s of [-1, 1]) {
    yield
    // Brushed steel duct, fire main, parallel feeds and saddle brackets.
    for (const [x, y, d, col] of [
      [6, 5.3, 0.61, silver],
      [7.43, 4.73, 0.124, orange],
      [7.74, 4.73, 0.082, grey],
      [2.05, 5.737, 0.099, black]
    ]) {
      tube(s * x, y, 0, d, 19.188, d, col, alloy, PI * 0.5)
      for (let z = -8; z <= 8; z += 2.667) {
        tube(s * x, y, z, d + 0.058, 0.081, d + 0.058, grey, alloy, PI * 0.5)
        box(s * x, y + (6.092 - y) * 0.5, z, 0.043, 6.092 - y, 0.047, silver, alloy)
      }
    }
    for (const x of [2.11, 4.61]) {
      const angle = x > 4 ? 0.77 : 0.28,
        y = x > 4 ? 3.95 : 4.878
      for (const z of [-2.71, 2.71]) {
        const w = x > 4 ? 0.583 : 1.41
        for (const dz of [-1, 1])
          tube(s * x, (y + 6.053) / 2, z + dz * 2, 0.039, 6.053 - y, 0.039, black, plain)
        box(s * x, y, z, w + 0.185, 0.25, 5.284, black, alloy, 0, 0, -s * angle)
        for (const side of [-1, 1]) {
          const dx = w * 0.25 * side
          box(
            s * x + dx * Math.cos(angle) - s * 0.133 * Math.sin(angle),
            y - 0.133 * Math.cos(angle) - s * dx * Math.sin(angle),
            z,
            w * 0.458,
            0.036,
            5.074,
            new T.Color().setRGB(2.93, 3.35, 4.1),
            luminous,
            0,
            0,
            -s * angle
          )
        }
      }
    }
  }
}

export function* shell(group, kit, art, target) {
  const { box, beam, tube, arc, sign, alloy, luminous, scan, loader } = kit
  const floor = surfacing(kit, target)
  group.add(floor)
  const wall = scan('wall', 5, 1.83, 0x8092ab, 0.9, 0.05, 0.7)
  const clad = scan('cladding', 6, 2.39, 0x748198, 0.83, 0.48, 1.22)
  const shutter = scan('cladding', 1.56, 2.54, 0x899db0, 0.72, 0.59, 1.64)
  sign(clad, 0, 7.206, 0, 19.21, 19.206, PI * 0.5)
  for (const s of [-1, 1]) {
    yield
    const z = 9.091 * s
    sign(wall, 0, 2.759, z, 18.821, 5.62, 0, s === -1 ? 0 : PI)
    sign(clad, 0, 5.978, z, 18.821, 2.5, 0, s === -1 ? 0 : PI)
    box(0, 4.805, z - s * 0.05, 18.822, 0.169, 0.242, silver, alloy)
    box(0, 0.24, z - s * 0.1, 18.86, 0.48, 0.34, black)
    for (const d of [-1, 1]) {
      const x = d * 6.06
      box(x, 5.526, z - s * 0.174, 4.984, 1.217, 0.12, black)
      for (let i = -4; i <= 4; i++)
        for (let j = 0; j < 2; j++) {
          const shade = 0.35 + Math.sin(i * 5 + s * d) * 0.065
          box(
            x + i * 0.538,
            5.247 + j * 0.579,
            z - s * 0.226,
            0.501,
            0.52,
            0.038,
            new T.Color(shade * 0.82, shade, shade * 1.34),
            luminous
          )
        }
      box(d * 3.129, 2.32, z - s * 0.347, 0.3, 4.64, 0.385, black, alloy)
      box(d * 3.129, 2.76, z - s * 0.581, 0.09, 3.003, 0.048, s === -1 ? 0xff5927 : 0xb9ffff, luminous)
    }
  }
  for (const z of [-8.727, 8.727]) {
    yield
    const s = Math.sign(z),
      xz = z - s * 0.21,
      ry = s === 1 ? PI : 0
    const panel = new T.Mesh(new T.PlaneGeometry(4.565, 6.006), shutter)
    kit.atlas.map(panel.geometry, 4.565, 6.006, 0, true)
    panel.position.set(0, 2.282, z)
    panel.rotation.set(0, ry, PI * 0.5, 'YXZ')
    group.add(panel)
    for (let j = 0; j < 7; j++) box(0, j * 0.64 + 0.21, z - 0.022 * s, 6.01, 0.03, 0.027, grey, alloy)
    box(0, 4.62, z, 6.57, 0.361, 0.409, grey, alloy)
    tube(0, 4.486, z - s * 0.17, 0.231, 6.272, 0.231, black, alloy, 0, 0, PI * 0.5)
    sign(art.hatch, 0, 0.185, xz, 5.93, 0.157, 0, ry)
  }
  box(0, 3.038, -8.386, 5.66, 1.163, 0.339, black, alloy)
  sign(art.billboard, 0, 3.038, -8.203, 5.601, 0.925)
  for (const s of [-1, 1]) {
    yield
    box(0, 3.038 + s * 0.554, -8.148, 5.494, 0.027, 0.07, 0x747d86, alloy)
    box(0, 3.038 + s * 0.514, -8.151, 5.494, 0.028, 0.061, 0xfb4627, luminous)
  }
  // A loading apron and a sliding door facing the coast.
  const image = loader.load('/amalfi.webp')
  image.colorSpace = T.SRGBColorSpace
  const horizon = new T.Mesh(
    new T.SphereGeometry(86, 48, 24),
    new T.MeshBasicMaterial({ side: T.BackSide, map: image, fog: false })
  )
  horizon.rotation.y = 2.03
  group.add(horizon)
  for (const side of [-1, 1]) {
    yield
    const ry = -side * PI * 0.5,
      x = side * 9.315
    if (side > 0) sign(clad, x, 3.6, 0, 18.225, 7.216, 0, ry)
    else {
      // Service wall and glazed openings high enough to clear the bench
      // equipment. A cubicle carries the hose coupling and two feed lines.
      box(x, 5.913, 0, 0.297, 2.64, 18.4, grey)
      for (const d of [-1, 1]) {
        box(x, 2.32, d * 6.975, 0.29, 4.64, 4.64, grey, alloy)
        box(-8.889, 1.42, d * 2.07, 0.22, 2.84, 4.14, 0x273849)
        box(-8.764, 2.82, d * 2.07, 0.172, 0.1, 4.14, silver, alloy)
        for (let j = 0; j < 5; j++) {
          const z = d * (j + 0.5) * 0.828
          box(-8.853, 3.718, z, 0.11, 1.738, 0.07, black, alloy)
        }
        box(-8.815, 3.71, d * 2.07, 0.12, 0.04, 4.14, black, alloy)
        box(-8.721, 2.709, d * 2.07, 0.043, 0.055, 4.14, 0xfef7d0, luminous)
      }
      sign(wall, -8.768, 1.359, 0, 8.294, 2.71, 0, PI * 0.5)
      box(-8.6, 1.37, -2.72, 0.424, 2.74, 3.043, grey, alloy)
      box(-8.2, 0.363, -2.72, 0.537, 0.718, 3.048, black)
      for (const d of [-1, 1]) {
        box(-8.275, 1.707, -2.716 + d * 1.469, 0.13, 2.103, 0.116, orange)
        for (let i = 0; i < 4; i++)
          box(-8.179, 0.896 + i * 0.496, -2.716 + d * 1.469, 0.034, 0.11, 0.137, silver, alloy)
      }
      box(-8.298, 1.889, -2.05, 0.634, 0.637, 0.637, grey, alloy)
      box(-8.307, 1.672, -3.754, 0.42, 2.129, 1.467, black)
      box(-13.235, -0.16, 0, 8.179, 0.313, 8.84, 0x899097)
      for (const z of [-3.8, -1.9, 0, 1.9, 3.8]) {
        tube(-15.01, 0.53, z, 0.079, 1.069, 0.079, grey, alloy)
        if (z !== 0) {
          box(-9.55, 0.105, z, 0.39, 0.214, 0.392, black)
          tube(-9.55, 0.491, z, 0.166, 0.975, 0.166, orange)
          tube(-9.55, 0.83, z, 0.179, 0.16, 0.179, 0xfdf1d2)
        }
      }
      for (const y of [0.33, 0.638, 1.078])
        beam([-15.01, y, -4.678], [-15.01, y, 4.678], 0.063, silver, alloy, 0.063, true)
      for (const d of [-1, 1]) box(-9.135, 2.216, d * 3.955, 0.134, 4.49, 0.118, 0xddeeff, luminous)
    }
    box(x - side * 0.11, 4.759, 0, 0.221, 0.232, 18.312, black)
    box(x - side * 0.258, 4.543, 0, 0.083, 0.053, 18.192, side === 1 ? 0xff4622 : 0xc6ffff, luminous)
  }
  arc(0, 0.002, 0, 3.825, 0.031, grey, alloy, PI * 0.5, 0, 192)
  arc(0, 0.001, 0, 3.762, 0.013, silver, alloy, PI * 0.5, 0, 192)
  for (let j = 0; j < 40; j++)
    tube(
      3.733 * Math.sin(j * PI * 0.05),
      0.005,
      3.733 * Math.cos(j * PI * 0.05),
      0.045,
      0.008,
      0.045,
      0x8999a6,
      alloy
    )
  yield* ribs(kit)
  return floor
}
