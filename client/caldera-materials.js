import { paintCanvas } from './paint-source.js'
import { finishBuild } from './build-steps.js'
import * as T from 'three'
import { courseTextures } from './textures.js'
import { wireMaterial } from './overhead.js'
import { sandstone, basinShadow, hotCrust } from './caldera-sandstone.js'
import { basinMap } from './caldera-basin.js'
import { penumbra } from './caldera-light.js'

export function randomSource(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

function* canvasMap(width, height, paint) {
  const canvas = paintCanvas()
  canvas.width = width
  canvas.height = height
  const steps = paint(canvas.getContext('2d', { willReadFrequently: true }), randomSource(width + height))
  if (steps) yield* steps
  yield
  const t = new T.CanvasTexture(canvas)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}

// The narrow painted capitals at the Maggie mine in Calico and the simple
// lintel at Old Hundred leave the whole board to the name. Keep enough
// weight in the letters to survive the long approach to the fork.
function* markings(c, rand) {
  const chalk = '#ffedc3',
    straw = '#e5b573',
    iron = '#3d221a',
    oxide = '#782d20'
  const rect = (color, x, y, w, h) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function type(value, x, y, width, size, color = chalk) {
    c.textAlign = 'center'
    c.font = 'bold ' + size + 'px Georgia, "Liberation Serif", serif'
    c.lineWidth = size * 0.037
    c.lineJoin = 'round'
    if (color === chalk) {
      c.fillStyle = iron
      c.fillText(value, x + 4, y + 6, width)
    }
    c.fillStyle = c.strokeStyle = color
    c.strokeText(value, x, y, width)
    c.fillText(value, x, y, width)
  }

  const boards = [
    ['#754126', 'RED VEIN MINE'],
    ['#e9ce99', 'RED VEIN'],
    [oxide, 'CINDER', '08'],
    ['#b16432'],
    [oxide, 'CALDERA', '03', 'GEOTHERMAL'],
    ['#314e4b', 'CINDER', '09', 'STEAM RETURN'],
    [oxide, 'RIM', '12', 'VIADUCT'],
    ['#314e4b', 'QUENCH', '04', 'COOLING WORKS']
  ]
  for (const [row, [paint, title, number, subtitle]] of boards.entries()) {
    yield
    c.save()
    c.translate(0, row * 256)
    rect(paint, 0, 0, 1024, 256)
    if (row === 0) {
      type(title, 512, 202, 936, 218)
    } else if (row === 1) {
      type(title, 512, 154, 849, 175, iron)
      type('MINING CO.', 512, 219, 434, 66, oxide)
      for (const x of [132, 733]) rect(oxide, x, 193, 159, 6)
    } else if (row === 3) {
      // A worn block of pale paint marks each end of a lintel or post.
      for (const x of [0, 798]) rect(straw, x, 0, 226, 256)
      rect(chalk, 362, 0, 300, 256)
    } else {
      type(title, 373, subtitle ? 154 : 197, 628, subtitle ? 172 : 209)
      if (subtitle) type(subtitle, 373, 218, 545, 59, straw)
      rect(straw, 714, 42, 6, 172)
      type(number, 849, 195, 208, 198)
    }
    if (row !== 3) {
      c.strokeStyle = row === 1 ? oxide : straw
      c.lineWidth = 6
      c.strokeRect(19, 16, 986, 224)
    }
    // Uneven planks and the dark edge under each lap remain visible
    // through the lettering. Rain carries rust down from the fasteners.
    if (row < 2) {
      for (const y of [58, 121, 184]) {
        rect('#2f140c70', 0, y, 1024, 3)
        rect('#ffe1ae48', 0, y + 3, 1024, 2)
      }
    }
    for (const x of [36, 988])
      for (const y of [36, 220]) {
        rect('#74371566', x - 5, y, 9, y < 100 ? 53 : 33)
        rect(iron, x - 6, y - 6, 13, 13)
        rect('#bca17e', x - 4, y - 6, 9, 4)
      }
    c.restore()
  }
  // Distress the same sheet as the rolling stock. Long grain runs and
  // small paint losses use the original texture budget.
  for (let j = 0; j < 18600; j++) {
    if (j % 1024 === 0) yield
    const dark = rand() < 0.55
    const x = rand() * 1024,
      y = rand() * 2048
    const grain = j % 3 === 0
    rect(
      dark ? '#37190947' : '#ffe2ac3b',
      x,
      y,
      1 + rand() * (grain ? 85 : 8),
      0.5 + rand() * (grain ? 1.6 : 6)
    )
  }
  for (let j = 0; j < 180; j++) rect('#4b210c22', rand() * 1024, rand() * 2048, rand() * 25, rand() * 125)
}

// Four ribs per repeat. Separating the sun-bleached spines from their
// dark clusters keeps the profile readable as the map filters down.
function* spines(c, rand) {
  const { width: w, height: h } = c.canvas
  const r = w / 4
  for (let i = 0; i < 4; i++) {
    const shade = c.createLinearGradient(i * r, 0, (i + 1) * r, 0)
    for (const [u, color] of [
      [0, '#354c50'],
      [0.13, '#44695e'],
      [0.32, '#92b084'],
      [0.55, '#b0c692'],
      [0.74, '#769579'],
      [1, '#354c50']
    ])
      shade.addColorStop(u, color)
    c.fillStyle = shade
    c.fillRect(i * r, 0, r, h)
  }
  // Waxy skin, horizontal constrictions and small, dried scars.
  for (let i = 0; i < 5600; i++) {
    if (i % 1024 === 0) yield
    c.fillStyle = i % 3 ? '#19334229' : '#efefbe4a'
    c.fillRect(rand() * w, rand() * h, 0.5 + rand() * 2, 2 + rand() * 8)
  }
  for (let i = 0; i < 24; i++) {
    const x = rand() * w,
      y = rand() * h
    c.fillStyle = '#2d202475'
    c.beginPath()
    c.ellipse(x, y, rand() * 4 + 2, rand() * 13 + 1, rand() - 0.5, 0, 2 * Math.PI)
    c.fill()
  }
  const line = (x, y, u, v, color, width) => {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(u, v)
    c.stroke()
  }
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 24; j++) {
      const x = (i + 0.48 + 0.07 * rand()) * r,
        y = ((j + 0.37 + 0.25 * rand()) * h) / 24
      line(x - 17, y - 3, x + 15, y + 3, '#23232047', 1.4)
      c.beginPath()
      c.ellipse(x, y + 2, 5, 7, 0, 0, 2 * Math.PI)
      c.fillStyle = '#37201ebb'
      c.fill()
      for (let k = 0; k < 11; k++) {
        const a = k * 2.4,
          size = 4 + rand() * 10
        line(x, y, x + size * Math.cos(a), y + 1.5 * size * Math.sin(a), k % 3 ? '#e8d08ee5' : '#fff5c8', 1.4)
      }
      c.fillStyle = '#f9d9a1'
      c.fillRect(x - 2, y - 2, 4, 4)
    }
}

function lampHalo(c) {
  const bloom = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [r, a] of [
    [0, 0.9],
    [0.08, 0.63],
    [0.26, 0.24],
    [0.58, 0.075],
    [1, 0]
  ]) {
    bloom.addColorStop(r, 'rgba(255,255,255,' + a + ')')
  }
  c.fillStyle = bloom
  c.fillRect(0, 0, 128, 128)
}

// The colours of the sedimentary beds and machinery are authored as
// vertex tints. The scans supply granular colour changes, relief and wear.
export function calderaMaterials(group, software) {
  return finishBuild(calderaMaterialSteps(group, software))
}
export function* calderaMaterialSteps(group, software) {
  const loader = courseTextures(group)
  const base = { vertexColors: true, side: T.DoubleSide }
  function texture(name, srgb = false, repeat = true) {
    const t = loader.load('/caldera/' + name + '.webp')
    t.name = 'Caldera / ' + name
    if (srgb) t.colorSpace = T.SRGBColorSpace
    if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping
    t.anisotropy = 4
    return t
  }
  function surface(name, depth, roughness = 1, metalness = 0, height = 0) {
    // A software rasterizer spends most of its frame on the many
    // overlapping layers of sandstone. Retain relief, self-occlusion
    // and direct light, without a specular environment lookup per layer.
    const arm = software && name === 'wash' ? null : texture(name + '-arm')
    const options = {
      ...base,
      map: texture(name, true),
      aoMap: arm,
      aoMapIntensity: 0.84
    }
    if (!software || name === 'ochre' || name === 'seam' || name === 'basalt') {
      options.normalMap = texture(name + '-n')
      options.normalScale = new T.Vector2(depth, depth)
    }
    const material = software
      ? new T.MeshLambertMaterial(options)
      : new T.MeshStandardMaterial({ ...options, roughness, metalness, roughnessMap: arm })
    if (software) material.color.setScalar(1.13)
    if (height) {
      material.displacementMap = texture(name + '-h')
      material.displacementScale = height
      material.displacementBias = -height * 0.52
    }
    return material
  }
  const rock = surface('ochre', 0.62, 1, 0, 1.04)
  const fault = surface('seam', 0.53, 1, 0, 1.22)
  // Each mesa has an outward-wound cap and sides with its foot buried.
  // Skip the interior layers of those overlapping shells. The arches
  // and mine still need both faces, sharing the same scans and relief.
  const vault = rock.clone()
  rock.side = fault.side = T.FrontSide
  const talus = surface('plate', 0.75, 0.98, 0, 0.17)
  const basalt = surface('basalt', 0.92, 0.84)
  const earth = surface('wash', 0.83)
  // One shared PBR crust. Each temperature field moves independently,
  // including in the Lambert path. Only its small UV transform changes.
  function hotRock(name, power) {
    const options = {
      ...base,
      map: basalt.map,
      normalMap: basalt.normalMap,
      normalScale: new T.Vector2(0.74, 0.63),
      emissiveMap: texture(name, true),
      emissive: new T.Color(1, 0.56, 0.32),
      emissiveIntensity: power
    }
    return software
      ? new T.MeshLambertMaterial(options)
      : new T.MeshStandardMaterial({ ...options, roughnessMap: basalt.roughnessMap, roughness: 0.69 })
  }
  const incandescent = hotRock('fissures', 1.58)
  const current = hotRock('current', 1.84)
  hotCrust(incandescent, false)
  hotCrust(current, true)
  const beds = texture('strata')
  beds.flipY = false
  beds.anisotropy = 2
  sandstone(rock, beds)
  sandstone(fault, beds)
  sandstone(vault, beds)
  // The ungraded basalt sample is dark graphite, about 1.4% linear.
  // Correct its warm bias and expose the fine joints in the shadow.
  basalt.color.setRGB(6.65, 8.34, 12.4)
  // The columns and cones are solid. Firebreak's thin, broken roof and
  // skylights are visible both from inside the tube and from the road.
  const tube = basalt.clone()
  basalt.side = T.FrontSide
  sandstone(basalt, beds)
  sandstone(tube, beds)
  yield
  earth.aoMap = basinMap(loader)
  yield
  basinShadow(earth)
  // The mineral dye remains visible through shallow wind ripples.
  // Suppress glancing glare from the bright desert environment. The
  // baked visibility map carries the same bridge shadows as the banks.
  const brine = new T.MeshPhysicalMaterial({
    ...base,
    ior: 1.37,
    specularIntensity: 0.23,
    roughness: 0.18,
    normalMap: earth.normalMap ?? rock.normalMap,
    normalScale: new T.Vector2(0.19, 0.12),
    aoMap: earth.aoMap,
    aoMapIntensity: 0.61
  })
  basinShadow(brine)
  const hardware = surface('oxide', 0.43, 0.79, 0.36)
  const siding = surface('siding', 0.65, 0.79, 0.34)
  const timber = surface('timber', 0.53)
  const brush = new T.MeshBasicMaterial({ ...base, map: texture('scrub', true, false), alphaTest: 0.19 })
  const dust = new T.MeshBasicMaterial({
    vertexColors: true,
    map: texture('dust', true, false),
    transparent: true,
    depthWrite: false
  })
  group.userData.calderaSpatter = texture('spatter', true, false)
  const ribs = yield* canvasMap(256, 512, spines)
  ribs.wrapS = ribs.wrapT = T.RepeatWrapping
  const skin = new T.MeshLambertMaterial({ ...base, map: ribs })
  const print = new T.MeshBasicMaterial({ ...base, map: yield* canvasMap(1024, 2048, markings) })
  const bulbs = new T.MeshBasicMaterial({ ...base, toneMapped: false })
  const glow = new T.MeshBasicMaterial({
    ...base,
    map: yield* canvasMap(128, 128, lampHalo),
    toneMapped: false,
    fog: false,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    forceSinglePass: true
  })
  return {
    rock,
    fault,
    vault,
    basalt,
    tube,
    incandescent,
    current,
    talus,
    earth,
    brine,
    hardware,
    siding,
    timber,
    strand: wireMaterial(),
    brush,
    skin,
    dust,
    print,
    bulbs,
    glow,
    umbra: penumbra()
  }
}
