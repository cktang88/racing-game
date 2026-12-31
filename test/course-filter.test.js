import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DoubleSide, MeshLambertMaterial, MeshPhysicalMaterial, MeshStandardMaterial, ShaderLib, Texture } from 'three'
import { roadWear, shareSurfaceScan } from '../client/wear.js'
import { filterShadow } from '../client/tent-shadow.js'
import { courseFilter } from '../client/course-filter.js'

const scan = (anisotropy, image = { width: 64, height: 64 }) =>
  Object.assign(new Texture(image), { anisotropy })

test('quality changes preserve the WebGPU placeholder until the scan has pixels', () => {
  const filter = courseFilter(false, false)
  const normalMap = scan(4, null)
  filter.add({ normalMap })
  for (const quality of ['speed', 'ultra', 'speed']) {
    filter.graphics(quality)
    assert.equal(normalMap.anisotropy, quality === 'speed' ? 1 : 4)
    assert.equal(normalMap.version, 0)
    assert.equal(normalMap.source.version, 0)
  }
  normalMap.image = { width: 512, height: 512 }
  normalMap.needsUpdate = true
  assert.equal(normalMap.anisotropy, 1)
  assert.equal(normalMap.version, 1)
  filter.graphics('ultra')
  assert.equal(normalMap.anisotropy, 4)
  assert.equal(normalMap.version, 2)
})

test('a small device keeps the colour, cutout and tyre scans sharp and restores packed channels once', () => {
  const map = scan(8),
    alphaMap = scan(4),
    wearMap = scan(4)
  const normalMap = scan(4),
    packed = scan(8)
  const material = { map, alphaMap, wearMap, normalMap, roughnessMap: packed, aoMap: packed }
  const filter = courseFilter(false, true)
  filter.add(material)
  filter.add({ normalMap, metalnessMap: packed, bumpMap: map, map })
  const widths = () => [map, alphaMap, wearMap, normalMap, packed].map(t => t.anisotropy)
  assert.deepEqual(widths(), [8, 4, 4, 1, 1])
  filter.graphics('speed')
  filter.graphics('auto')
  assert.equal(packed.version, 0)
  filter.graphics('ultra')
  assert.deepEqual(widths(), [8, 4, 4, 4, 8])
  assert.equal(packed.version, 1)
  filter.graphics('ultra')
  assert.equal(packed.version, 1)
  filter.graphics('auto')
  assert.deepEqual(widths(), [8, 4, 4, 1, 1])
  assert.equal(packed.version, 2)
  assert.ok([map, alphaMap, wearMap].every(t => t.version === 0))
  filter.clear()
  filter.graphics('ultra')
  assert.equal(packed.version, 2)
})

test('desktop and software devices retain their default filters when changing tracks', () => {
  for (const software of [true, false]) {
    const filter = courseFilter(software, false)
    for (const mode of ['auto', 'speed', 'ultra']) {
      filter.clear()
      filter.graphics(mode)
      const normalMap = scan(6),
        map = scan(8)
      filter.add({ map, normalMap })
      assert.equal(map.anisotropy, software ? 1 : 8)
      assert.equal(normalMap.anisotropy, software || mode === 'speed' ? 1 : 6)
    }
  }
})

test('Lambert roads interpolate the last probe mip without moving direct light or shadows', () => {
  for (const software of [false, true]) {
    const filter = courseFilter(software, false, true)
    const mat = roadWear(new MeshLambertMaterial({ map: scan(4), side: DoubleSide }), { id: 'vale' }, null, scan(4))
    filter.add(mat)
    filterShadow(mat)
    const compile = (envMapPMREM = true) => {
      const shader = { ...ShaderLib.lambert, uniforms: {}, envMapPMREM, envMapMaxLod: 5 }
      mat.onBeforeCompile(shader)
      return shader
    }
    const initial = mat.version
    filter.graphics('auto')
    assert.equal(compile().vertexShader.includes('vProbeFront'), software)
    filter.graphics('speed')
    assert.equal(mat.version, initial + Number(!software))
    const { vertexShader, fragmentShader } = compile()
    assert.match(vertexShader, /textureLod\(envMap, -nProbe, 5\.0\)/)
    assert.match(fragmentShader, /gl_FrontFacing \? vProbeFront : vProbeBack/)
    assert.match(fragmentShader, /#include <lights_fragment_begin>/)
    assert.match(fragmentShader, /#define getShadow roadVisibility/)
    assert.match(fragmentShader, /texture2D\(wearMap,vWearUV\)/)
    assert.match(compile(false).fragmentShader, /#include <lights_fragment_maps>/)
    filter.graphics('ultra')
    assert.doesNotMatch(compile().vertexShader, /vProbeFront/)
    assert.match(compile().fragmentShader, /#include <lights_fragment_maps>/)
  }
})

test('Performance lights dry WebGL scans with the existing wear, packed channels and sun shadow', () => {
  const filter = courseFilter(false, false, true)
  const packed = scan(4)
  const scans = { map: scan(4), normalMap: scan(4), aoMap: packed, roughnessMap: packed }
  const road = roadWear(new MeshPhysicalMaterial(scans), { id: 'caldera' }, null, scan(4))
  const cliff = new MeshStandardMaterial(scans)
  shareSurfaceScan(cliff)
  const compile = mat => {
    const shader = { ...ShaderLib[mat.isMeshPhysicalMaterial ? 'physical' : 'standard'], uniforms: {} }
    mat.onBeforeCompile(shader)
    return shader.fragmentShader
  }
  filter.add(road)
  filterShadow(road)
  const original = compile(road)
  const version = road.version
  filter.graphics('speed')
  filter.add(cliff)
  filterShadow(cliff)
  filter.graphics('speed')
  assert.equal(road.version, version + 1)
  assert.equal(road.customProgramCacheKey(), 'asphalt-wear-dry/tent')
  assert.match(compile(road), /texture2D\(wearMap,vWearUV\)/)
  for (const mat of [road, cliff]) {
    const src = compile(mat)
    assert.equal(mat.defines.FAST_DRY_LIGHT, 1)
    assert.match(src, /#define RE_Direct drySurfaceSun/)
    assert.match(src, /getIBLIrradiance\(geometryNormal\)/)
    assert.match(src, /#define getShadow roadVisibility/)
    assert.doesNotMatch(src, /<lights_fragment_maps>|texture2D\(\s*aoMap,/)
  }
  filter.graphics('auto')
  assert.equal(compile(road), original)
  assert.equal(road.defines.FAST_DRY_LIGHT, undefined)
  filter.graphics('ultra')
  assert.equal(road.version, version + 2)
  filter.clear()
  filter.graphics('speed')
  assert.equal(road.version, version + 2)
})

test('a small device starts Adaptive with the cheaper dry lighting and never relinks it mid-race', () => {
  const filter = courseFilter(false, true, true)
  const road = roadWear(new MeshPhysicalMaterial({ map: scan(4), normalMap: scan(4) }), { id: 'caldera' }, null, scan(4))
  filter.add(road)
  const { version } = road
  assert.equal(road.defines.FAST_DRY_LIGHT, 1)
  for (const quality of ['auto', 'speed', 'auto']) filter.graphics(quality)
  assert.equal(road.version, version)
  filter.graphics('ultra')
  assert.equal(road.defines.FAST_DRY_LIGHT, undefined)
})

test('WebGPU, software PBR, wet surfaces, metals, cutouts and glowing lava keep their own lighting', () => {
  const options = { map: scan(4), normalMap: scan(4) }
  const wet = new MeshPhysicalMaterial({ ...options, clearcoat: 0.4 })
  wet.wearMap = scan(4)
  for (const [software, webgl, mat] of [
    [false, false, new MeshStandardMaterial(options)],
    [true, false, new MeshLambertMaterial({ map: scan(4) })],
    [true, true, new MeshLambertMaterial(options)],
    [true, true, new MeshLambertMaterial({ map: scan(4), alphaTest: 0.5 })],
    [true, true, new MeshStandardMaterial(options)],
    [false, true, wet],
    [false, true, new MeshStandardMaterial({ ...options, metalness: 0.75 })],
    [false, true, new MeshStandardMaterial({ ...options, alphaTest: 0.5 })],
    [false, true, new MeshStandardMaterial({ ...options, emissiveMap: scan(1) })]
  ]) {
    const before = mat.onBeforeCompile
    const version = mat.version
    const filter = courseFilter(software, true, webgl)
    filter.graphics('speed')
    filter.add(mat)
    filter.graphics('ultra')
    assert.equal(mat.onBeforeCompile, before)
    assert.equal(mat.version, version)
  }
})
