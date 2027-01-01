import { palettes } from '../client/livery-palettes.js'
import { tandem } from '../client/car-chassis.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createCar } from '../client/car.js'
import { coachwork } from '../client/coachwork.js'
import { MODELS } from '../shared/models.js'
import { CHASSIS, LIVERY, WHEELS } from '../shared/styles.js'
import { ShaderLib } from 'three'
import { filterShadow } from '../client/tent-shadow.js'

// These checks exercise Three.js material ownership, mesh construction and
// UV projection. The browser tests exercise the real canvas and shaders.
function canvas(t, overrides = {}) {
  const context = new Proxy(overrides, { get: (o, key) => o[key] ?? (() => context) })
  const old = { document: globalThis.document, Path2D: globalThis.Path2D }
  globalThis.document = { createElement: () => ({ getContext: () => context }) }
  globalThis.Path2D = class {}
  t.after(() => {
    for (const [key, value] of Object.entries(old)) {
      if (value) globalThis[key] = value
      else delete globalThis[key]
    }
  })
}

function build(
  options = {},
  full = true,
  chassis = 'street',
  livery = 'stock',
  sticker = 'none',
  model = 'pack'
) {
  return createCar('#503830', full, model, chassis, 'sport', 'gloss', livery, sticker, options)
}
function meshes(car, predicate) {
  const all = []
  car.traverse(o => {
    if (o.isMesh && predicate(o)) all.push(o)
  })
  return all
}

test('each wheel kit preserves axles and tyre size, including the single rear wheel', t => {
  canvas(t)
  for (const chassis of Object.keys(CHASSIS)) {
    const stock = build({}, true, chassis)
    const positions = car =>
      car.userData.wheels.map(wheel => [...wheel.position.toArray(), ...wheel.scale.toArray()])
    const expected = positions(stock)
    for (const full of [true, false]) {
      const types = new Set()
      for (const wheelStyle of Object.keys(WHEELS)) {
        const model = build({ wheelStyle }, full, chassis)
        assert.deepEqual(positions(model), expected)
        const bandMeshes = meshes(model, o => o.geometry.userData.rimBands)
        const g = bandMeshes[0].geometry
        types.add(g)
        assert.ok(g.attributes.position.array.every(Number.isFinite))
        assert.ok(g.index.array.every(i => i < g.attributes.position.count))
        for (const [from, to, tone] of g.userData.rimBands) {
          assert.ok(from >= 0 && from < to && to <= g.attributes.color.array.length && tone > 0)
        }
        if (full && chassis !== 'hover') {
          assert.equal(model.userData.wheels[1].geometry, g)
          const p = g.attributes.position
          let maxR = 0
          for (let i = 0; i < p.count; i++) maxR = Math.max(maxR, Math.hypot(p.getY(i), p.getZ(i)))
          assert.ok(
            Math.abs(maxR - model.userData.wheels[0].position.y / model.userData.wheels[0].scale.y) < 1e-5
          )
        }
        model.userData.dispose()
      }
      assert.equal(types.size, Object.keys(WHEELS).length)
    }
    stock.userData.dispose()
  }
})

test('tint copies stay local and never change hardware, UVs or the shared template', t => {
  canvas(t)
  for (const [chassis, detailed] of [
    ['trike', true],
    ['hover', true],
    ['six', false]
  ]) {
    const template = build({ wheelStyle: 'lace' }, detailed, chassis)
    const bands = car => meshes(car, o => o.geometry.userData.rimBands).map(o => o.geometry)
    const baseline = bands(template)[0]
    const original = baseline.attributes.color.array.slice()
    const tuned = build({ wheelStyle: 'lace', rims: '#ff0044' }, detailed, chassis)
    const unique = new Set(bands(tuned))
    assert.equal(unique.size, chassis === 'trike' ? 2 : 1)
    const g = bands(tuned)[0]
    assert.notEqual(g, baseline)
    assert.deepEqual(g.attributes.position.array, baseline.attributes.position.array)
    assert.deepEqual(g.attributes.uv.array, baseline.attributes.uv.array)
    assert.deepEqual(g.index.array, baseline.index.array)
    assert.deepEqual(original, baseline.attributes.color.array)
    const ink = original.slice()
    const dyed = g.attributes.color.array
    for (const [a, b] of baseline.userData.rimBands) {
      ink.set(dyed.subarray(a, b), a)
      assert.ok(dyed[a] > dyed[a + 1])
    }
    assert.deepEqual(dyed, ink)
    let released = 0
    for (const geo of unique) geo.addEventListener('dispose', () => released++)
    tuned.userData.dispose()
    tuned.userData.dispose()
    assert.equal(released, unique.size)
    template.userData.dispose()
  }
})

test('an occupied map survives garage changes, then releases when it leaves the warm slot', t => {
  canvas(t)
  const left = build({ accent: '#fbff00' }, true, 'street', 'tide', 'koi')
  const right = build({ accent: '#22cddd' }, false, 'six', 'tide', 'koi')
  const vinyl = car => meshes(car, o => o.material.vinylInk)[0].material
  assert.equal(vinyl(left).map, vinyl(right).map)
  assert.notEqual(vinyl(left).vinylInk.getHex(), vinyl(right).vinylInk.getHex())
  const print = meshes(left, o => o.material.name.startsWith('Sticker'))[0].material.map
  const wrap = vinyl(left).map
  assert.equal(wrap.image.height, 512)
  let releases = 0
  for (const map of [wrap, print]) map.addEventListener('dispose', () => releases++)
  left.userData.dispose()
  left.userData.dispose()
  for (const livery of ['topo', 'shard', 'circuit', 'rally']) {
    const car = build({}, true, 'street', livery, 'tiger')
    car.userData.dispose()
  }
  assert.equal(releases, 0)
  right.userData.dispose()
  assert.equal(releases, 0)
  build({}, true, 'street', 'flame', 'ray').userData.dispose()
  assert.equal(releases, 2)
})

test('both door prints sit on the finished body, including opponent meshes and recessed doors', t => {
  canvas(t)
  for (const model of MODELS)
    for (const full of [true, false]) {
      const car = build({}, full, 'street', 'topo', 'koi', model)
      const {
        printCenter = -0.307,
        printWidth = 0.866,
        printHeight = 0.398,
        printDepth = 0.309
      } = coachwork[model]
      const doors = meshes(car, o => o.material.name.startsWith('Sticker'))
      assert.equal(doors.length, 1)
      const shell = meshes(car, o => o.geometry.userData.lofts?.some(l => l.door))[0].geometry
      const p = shell.attributes.position
      const points = new Set()
      for (let i = 0; i < p.count; i++)
        points.add([Math.round(p.getX(i) * 1e5), p.getY(i), p.getZ(i)].join(','))
      const { position, uv, normal } = doors[0].geometry.attributes
      assert.equal(uv.count, position.count)
      const indices = doors[0].geometry.index.array
      const sides = new Set()
      for (let i = 0; i < indices.length; i += 3) {
        const side = Math.sign(position.getX(indices[i]))
        assert.equal(Math.sign(position.getX(indices[i + 1])), side)
        assert.equal(Math.sign(position.getX(indices[i + 2])), side)
        sides.add(side)
      }
      assert.deepEqual(sides, new Set([-1, 1]))
      assert.ok(position.count > 12)
      for (let i = 0; i < position.count; i++) {
        const side = Math.sign(position.getX(i))
        assert.ok(normal.getX(i) * side > 0)
        const x = position.getX(i) - side * 0.002
        const y = position.getY(i),
          z = position.getZ(i)
        const k = Math.round(x * 1e5)
        assert.ok([k - 1, k, k + 1].some(v => points.has([v, y, z].join(','))))
        // The koi faces forward on both doors, so its U axis follows -Z on each.
        assert.ok(Math.abs(uv.getX(i) - (0.5 - (z - printCenter) / printWidth)) < 1e-5, model)
        assert.ok(Math.abs(uv.getY(i) - (0.5 + (y - printHeight) / printDepth)) < 1e-5, model)
      }
      car.userData.dispose()
    }
})

// Sweep the six-wheel bodywork at the three heights from wheelMotion.
// Use the full tyre envelope at a lip, including the inside shoulder.
test('paired fenders clear the rear tyres at rest, on kerbs and in droop', () => {
  const front = 0.702,
    rear = 1.41
  for (const detailed of [false, true]) {
    const shell = {
      patch(kind, rows) {
        for (let a = 1; a < rows.length; a++) {
          for (let b = 1; b < rows[a].length; b++) {
            const p = rows[a - 1][b - 1],
              q = rows[a][b]
            for (const [x, y, z] of [
              q,
              p,
              rows[a - 1][b],
              rows[a][b - 1],
              p.map((v, k) => (v + q[k]) * 0.5)
            ]) {
              if (x < 0.976 || x > 1.23) continue
              for (const height of [0.343, 0.375, 0.295]) {
                const gap = Math.hypot(y - height, Math.min(Math.abs(z - front), Math.abs(z - rear))) - 0.343
                assert.ok(gap > 0.001, kind + ' at ' + z + ' intersects a rear tyre')
              }
            }
          }
        }
      }
    }
    tandem(shell, (...p) => p, detailed)
  }
})

test('the mirrored roof glass stays smooth after shaping the three-wheel tail', t => {
  canvas(t)
  for (const model of ['pack', 'flow', 'pursuit'])
    for (const full of [true, false]) {
      const car = build({}, full, 'trike', 'stock', 'none', model)
      const [, canopy, glass, hatch] = car.userData.polished
      const panel = model === 'pack' ? hatch : model === 'flow' ? canopy : glass
      const { position, normal } = meshes(car, part => part.material === panel)[0].geometry.attributes
      let seam = 0
      for (let i = 0; i < position.count; i++) {
        if (position.getZ(i) < 0.53 || position.getY(i) < 0.83 || Math.abs(position.getX(i)) > 1e-5) continue
        if (Math.abs(normal.getY(i)) <= 0.68) continue
        // The body halves meet here. A tilted normal on either side
        // splits the reflection of a sign into two different directions.
        assert.equal(normal.getX(i), 0, model + ' has an off-axis reflection')
        seam++
      }
      assert.ok(seam > 4, model + ' has no rear glass samples')
      car.userData.dispose()
    }
})

test('pigment sits under a smoother clear film and wheel relief uses the sidewall atlas', t => {
  canvas(t)
  const car = build()
  const paint = car.userData.polished[0]
  assert.ok(paint.clearcoatRoughness < paint.roughness)
  assert.ok(paint.clearcoatNormalScale.x < paint.normalScale.x)
  assert.equal(paint.normalMap, paint.clearcoatNormalMap)
  const { data } = paint.normalMap.image
  for (let i = 0; i < data.length; i += 4) {
    const length = Math.hypot(data[i] - 128, data[i + 1] - 128, data[i + 2] - 128)
    assert.ok(data[i + 2] > 128 && Math.abs(length - 127) < 2)
  }
  const wheel = car.userData.wheels[0].material
  assert.equal(wheel.bumpMap, wheel.map)
  assert.equal(wheel.bumpMap.channel, 1)
  car.userData.dispose()
})

test('car shaders share sampler reads without losing coat strength, tyre relief or shadows', t => {
  canvas(t)
  function fragment(material) {
    filterShadow(material)
    const shader = { ...ShaderLib.physical, uniforms: {} }
    material.onBeforeCompile(shader)
    assert.match(shader.fragmentShader, /#define getShadow roadVisibility/)
    assert.match(shader.fragmentShader, /vec4 texelMetalness = texelRoughness;/)
    return shader.fragmentShader
  }
  for (const full of [true, false]) {
    const car = createCar('#503830', full, 'pack', 'street', 'wing', 'pearl')
    const { runningGear, wheels, polished } = car.userData
    const wheel = fragment((runningGear ?? wheels[0]).material)
    assert.match(wheel, /dHdxy_fwd\(sampledDiffuseColor.r\)/)
    assert.match(wheel, /Hll = bumpScale \* center;/)
    assert.equal(wheel.match(/texture2D\( map, vMapUv \+ dST/g)?.length, 2)
    const trim = meshes(car, o => o.material.roughnessMap?.name === 'Automotive hardware' && !o.material.map)
    assert.ok(trim.length)
    fragment(trim[0].material)
    if (full) {
      const paint = fragment(polished[0])
      assert.match(paint, /texelRoughness.g \+ iridescenceThicknessMinimum/)
      assert.equal(paint.match(/texture2D\( normalMap,/g)?.length, 1)
      assert.match(paint, /mapN.xy \*= normalScale/)
      assert.match(paint, /clearcoatMapN.xy \*= clearcoatNormalScale/)
      assert.match(paint, /normalize\( tbn \* clearcoatMapN \)/)
    }
    car.userData.dispose()
  }
})

test('only gloss bodywork and the curved canopy pick up roadside glints on either renderer', t => {
  canvas(t)
  for (const full of [true, false]) {
    for (const finish of ['gloss', 'matte', 'chrome', 'pearl']) {
      const car = createCar('#e4c000', full, 'flow', 'street', 'sport', finish)
      const [body, canopy, glass, hatch] = car.userData.polished
      assert.equal(!!body.skyStrength, finish === 'gloss')
      assert.ok(canopy.skyStrength > 1)
      assert.equal(glass.skyStrength, undefined)
      assert.equal(hatch.skyStrength, undefined)
      for (const material of [body, canopy]) {
        if (!material.skyStrength) continue
        const shader = { fragmentShader: '#include <opaque_fragment>', uniforms: {} }
        material.onBeforeCompile(shader)
        assert.equal(shader.uniforms.skyStrength.value, material.skyStrength)
      }
      car.userData.dispose()
    }
  }
})

test('wrapped opponents draw their shell once and preserve paint, accent, print and shadow inputs', t => {
  canvas(t)
  for (const [i, livery] of Object.keys(LIVERY).entries()) {
    const car = build({ accent: i % 2 ? '#ff4212' : 'factory' }, false, 'six', livery, 'seven')
    const base = car.userData.polished[0]
    const wraps = meshes(car, o => o.material.panelPrint)
    const shells = meshes(car, o => o.geometry.userData.lofts?.some(l => l.door))
    assert.equal(shells.length, 1)
    if (livery === 'stock') assert.equal(wraps.length, 0)
    else {
      assert.ok(wraps.includes(shells[0]))
      assert.equal(wraps.length, 2)
      assert.equal(wraps[0].material, wraps[1].material)
      const m = wraps[0].material
      assert.ok(car.userData.polished.includes(m))
      assert.ok(m.map)
      assert.equal(m.polygonOffset, false)
      assert.ok(m.vinylAxis.length() > 0)
      assert.equal(m.vinylInk.getHex(), i % 2 ? 0xff4212 : parseInt(palettes[livery].accent.slice(1), 16))
      assert.equal(base.map, null)
      car.userData.setColor('#0102fa')
      assert.equal(m.color.getHex(), base.color.getHex())
      filterShadow(m)
      const shader = { ...ShaderLib.standard, uniforms: {} }
      m.onBeforeCompile(shader)
      assert.equal(shader.uniforms.vinylInk.value, m.vinylInk)
      assert.match(shader.fragmentShader, /vec4 sheet = texture2D/)
      assert.match(shader.fragmentShader, /metalnessFactor = mix/)
      assert.match(shader.fragmentShader, /roughnessFactor = mix/)
      assert.match(shader.fragmentShader, /#define getShadow roadVisibility/)
      assert.match(shader.fragmentShader, /uniform float skyStrength/)
      let disposed = 0
      m.addEventListener('dispose', () => disposed++)
      car.userData.dispose()
      car.userData.dispose()
      assert.equal(disposed, 1)
    }
    car.userData.dispose()
  }
})

test('tiny wheels retain every spoke band, tread atlas and a subpixel rolling silhouette', t => {
  canvas(t)
  const factory = { pack: 14, pursuit: 10, flow: 14, estate: 20, volt: 16 }
  const custom = { mono: 5, sabre: 7, lace: 24, aero: 18 }
  for (const design of [...Object.keys(factory), ...Object.keys(custom)]) {
    const model = factory[design] ? design : 'pack'
    const wheelStyle = factory[design] ? 'factory' : design
    const car = build({ wheelStyle, rims: '#fd0033' }, false, 'lift', 'stock', 'none', model)
    const { runningGear: batch, wheels } = car.userData
    const far = batch.geometry
    batch.project(12)
    const small = batch.geometry
    assert.ok(small.index.count <= far.index.count * 0.23)
    const { position, color, uv1 } = small.attributes
    const bands = small.userData.rimBands
    assert.equal(bands.length, factory[design] ?? custom[design])
    for (const [a] of bands) assert.ok(color.array[a] > color.array[a + 1])
    assert.ok(uv1.array.some(v => v < 0.02 * 65535))
    assert.ok(uv1.array.some(v => v > 0.98 * 65535))
    // Compare projected edges throughout a turn on the largest tyres.
    for (let i = 0; i < 120; i++) {
      const a = (Math.PI * i) / 60
      const y = Math.cos(a), z = Math.sin(a)
      const reach = p => {
        let r = 0
        for (let j = 0; j < p.count; j++) r = Math.max(r, y * p.getY(j) + z * p.getZ(j))
        return r * wheels[0].scale.y
      }
      assert.ok(18 * Math.abs(reach(position) - reach(far.attributes.position)) < 0.26)
    }
    car.userData.dispose()
  }
})

test('a rival rolls and steers at all levels of detail, with one wheel submission and stationary calipers', t => {
  canvas(t)
  for (const [chassis, n] of [
    ['street', 4],
    ['six', 6],
    ['trike', 3],
    ['lift', 4]
  ]) {
    for (const wheelStyle of Object.keys(WHEELS)) {
      const rival = build({ wheelStyle, rims: '#df6630' }, false, chassis)
      const { runningGear: batch, wheels, dispose } = rival.userData
      const [uprights] = meshes(rival, o => o.mounts)
      assert.equal(wheels.length, n)
      assert.equal(batch.count, chassis === 'trike' ? 4 : n)
      assert.ok(batch.isInstancedMesh)
      const far = batch.geometry
      assert.ok(far.index.count / 3 < 650)
      batch.project(78)
      const near = batch.geometry
      assert.notEqual(far, near)
      assert.ok(near.index.count > far.index.count && near.index.count / 3 < 1800)
      assert.equal(near.attributes.uv1.count, near.attributes.position.count)
      assert.equal(far.attributes.uv1.count, far.attributes.position.count)
      assert.ok(near.userData.rimBands.length)
      batch.project(70)
      assert.equal(batch.geometry, near)
      rival.updateMatrixWorld()
      const atRest = batch.instanceMatrix.array.slice()
      rival.updateMatrixWorld()
      const initial = batch.instanceMatrix.version
      wheels[0].rotation.x = 1.41
      rival.updateMatrixWorld()
      assert.equal(batch.instanceMatrix.version, initial + 1)
      assert.notDeepEqual(batch.instanceMatrix.array, atRest)
      assert.equal(uprights.geometry, uprights.source)
      const first = wheels[0]
      first.rotation.y = 0.125
      first.position.y += 0.043
      rival.updateMatrixWorld()
      assert.notEqual(uprights.geometry, uprights.source)
      const a = uprights.geometry.attributes.position
      assert.equal(a.updateRanges[0].start, uprights.mounts[0].start)
      assert.equal(a.updateRanges[0].count, 18 * 3 * batch.count)
      assert.ok(a.updateRanges[0].count <= a.array.length)
      const start = uprights.mounts[0].start / 3
      assert.ok(Math.abs(a.getY(start) - uprights.source.attributes.position.getY(start) - 0.043) < 0.000001)
      const current = batch.instanceMatrix.array.slice()
      batch.project(63)
      assert.equal(batch.geometry, far)
      const material = batch.material
      batch.project(14)
      assert.equal(batch.geometry, far)
      batch.project(13)
      const small = batch.geometry
      assert.notEqual(small, far)
      batch.project(18)
      assert.equal(batch.geometry, small)
      assert.equal(batch.material, material)
      rival.updateMatrixWorld()
      assert.deepEqual(batch.instanceMatrix.array, current)
      batch.project(19)
      assert.equal(batch.geometry, far)
      batch.project(8)
      assert.equal(batch.geometry, small)
      batch.project(85)
      assert.equal(batch.geometry, near)
      if (chassis === 'trike') {
        assert.equal(current[2 * 16 + 12], -current[3 * 16 + 12])
        assert.equal(current[2 * 16 + 13], current[3 * 16 + 13])
        assert.equal(current[2 * 16 + 14], current[3 * 16 + 14])
      }
      const releases = []
      for (const mesh of [batch, near, far, small, uprights.geometry])
        mesh.addEventListener('dispose', () => releases.push(mesh))
      dispose()
      dispose()
      assert.equal(releases.length, 5)
      assert.equal(new Set(releases).size, 5)
    }
  }
})

test('plates fit the full driver name and survive renames and traffic detail changes', t => {
  const prints = []
  canvas(t, {
    measureText: () => ({ actualBoundingBoxAscent: 97, actualBoundingBoxDescent: 13 }),
    fillText: (...args) => prints.push(args)
  })
  const name = 'Éclair_42.XYZ9'
  const local = build({ name })
  const rival = build({ name }, false)
  const other = build({ name: '晨星' })
  const plate = car => car.getObjectByName('Driver plate')
  const first = plate(local).material
  assert.equal(plate(rival).material, first)
  assert.notEqual(plate(other).material, first)
  assert.equal(first.map, first.emissiveMap)
  assert.deepEqual(
    prints.filter(([text]) => text === name),
    [
      [name, 0, 46, 508],
      [name, 0, 42, 508]
    ]
  )
  assert.equal(prints.filter(([text]) => text === '晨星').length, 2)

  let released = 0
  for (const resource of [first, first.map]) resource.addEventListener('dispose', () => released++)
  const shell = local.userData.cabin
  local.userData.setDriverName('晨星')
  assert.equal(plate(local).material, plate(other).material)
  assert.equal(plate(rival).material, first)
  assert.equal(local.userData.cabin, shell)
  local.userData.setDriverName('Éclair')
  other.userData.dispose()
  assert.equal(released, 0)
  rival.userData.dispose()
  rival.userData.dispose()
  local.userData.dispose()
  assert.equal(released, 2)
})

test('front brakes share one upload while suspension travel preserves the steering normals', t => {
  canvas(t)
  for (const detailed of [true, false])
    for (const chassis of ['street', 'trike', 'six', 'lift']) {
      const car = build({}, detailed, chassis)
      const [brakes] = meshes(car, o => o.mounts)
      const { mounts, wheels } = brakes
      const front = mounts.filter(m => m.z < 0)
      assert.equal(front.length, 2)
      assert.equal(front[0].end, front[1].start)
      for (const wheel of wheels) if (wheel.position.z < 0) wheel.rotation.y = wheel.position.x * 0.19
      car.updateMatrixWorld()
      const { position, normal } = brakes.geometry.attributes
      const rows = { start: front[0].start, count: front[1].end - front[0].start }
      assert.deepEqual(position.updateRanges, [rows])
      assert.deepEqual(normal.updateRanges, [rows])
      const initial = normal.array.slice()
      const version = normal.version
      normal.clearUpdateRanges()
      position.clearUpdateRanges()
      for (const wheel of wheels) wheel.position.y -= 0.048
      car.updateMatrixWorld()
      const full = { start: rows.start, count: mounts.at(-1).end - rows.start }
      assert.deepEqual(position.updateRanges, [full])
      assert.equal(normal.version, version)
      assert.deepEqual(normal.array, initial)
      for (const { start, end } of mounts)
        for (let j = start + 1; j < end; j += 3)
          assert.equal(position.array[j], Math.fround(brakes.source.attributes.position.array[j] - 0.048))
      // Steering again before the next upload must retain every pending Y.
      wheels[0].rotation.y = 0
      car.updateMatrixWorld()
      assert.deepEqual(position.updateRanges, [full])
      assert.deepEqual(normal.updateRanges, [rows])
      assert.equal(normal.version, version + 1)
      car.userData.dispose()
    }
})
