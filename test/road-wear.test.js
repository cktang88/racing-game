import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { TRACKS, CUT_CENTER } from '../shared/track.js'
import { ribbons, roadSections } from '../client/ribbons.js'
import { wearAtlas, roadWear, shareSurfaceScan } from '../client/wear.js'
import { filterShadow } from '../client/tent-shadow.js'
import { surfaceNodes } from '../client/surface-nodes.js'
import { bakeDeckSteps } from '../client/deck-shade.js'
import { finishBuild } from '../client/build-steps.js'

for (const track of Object.values(TRACKS)) {
  test(track.name + ' keeps all branch tyre paths inside their atlas spans', async () => {
    const scene = new T.Group()
    const asphalt = new T.MeshStandardMaterial()
    const road = ribbons(scene, track)
    const atlas = wearAtlas(track)
    const sections = roadSections(track)
    for (const { start, end, route, edge } of sections)
      road.strip(asphalt, edge(-1), edge(1), 0, 0, start, end, 1, 1.2, route, true)
    road.flush()
    const g = scene.children[0].geometry
    const { wearUV, position, uv } = g.attributes
    assert.equal(wearUV.count, position.count)
    let vertex = 0
    for (const { start, end, route } of sections) {
      const strip = atlas.strips[route]
      const n = Math.ceil((end - start) / 1.2)
      for (let i = 0; i <= n; i++) {
        const s = start + ((end - start) * i) / n
        for (let u = 0; u < 7; u++, vertex++) {
          const lateral = wearUV.getX(vertex)
          const distance = wearUV.getY(vertex) * atlas.length - strip.origin
          assert.ok(lateral >= 0 && lateral <= 1)
          const cut = track.cuts[route - 1]
          const shifted = lateral + (cut ? (cut.side * CUT_CENTER) / 18 : 0)
          assert.ok(Math.abs(uv.getX(vertex) - shifted) < 1e-6)
          if (i === 0 || i === n) {
            // Both approaches must meet the same dashes, aggregate and seams.
            const phase = (s / track.length) * Math.round(track.length / 18)
            const repeats = Math.round(uv.getY(vertex) - phase)
            assert.equal(uv.getY(vertex), Math.fround(phase + repeats))
          }
          // Float32 UV rounding covers up to half an ULP over this atlas length.
          assert.ok(Math.abs(distance - s) <= atlas.length * 2 ** -25 + 1e-10)
          const p = track.sample(s, (lateral - 0.5) * 18, route)
          assert.ok(Math.hypot(position.getX(vertex) - p.x, position.getZ(vertex) - p.z) < 0.0001)
        }
      }
    }
    assert.equal(vertex, position.count)
    let previous = 0
    for (const strip of atlas.strips) {
      assert.ok(strip.origin + strip.start >= previous + 8)
      previous = strip.origin + strip.end
    }
    assert.ok(previous + 8 <= atlas.length)
    const file = await readFile(new URL('../public/road/' + track.id + '-wear.webp', import.meta.url))
    assert.equal(file.toString('ascii', 8, 12), 'WEBP')
    const extended = file.toString('ascii', 12, 16) === 'VP8X'
    // A colour profile changes the container, even for opaque RGB.
    if (extended) assert.equal(file[20] & 16, 0)
    else assert.equal(file.toString('ascii', 12, 16), 'VP8 ')
    assert.equal(extended ? 1 + file.readUIntLE(24, 3) : file.readUInt16LE(26), 320)
    assert.equal(extended ? 1 + file.readUIntLE(27, 3) : file.readUInt16LE(28), 8192)
    assert.ok(file.length < 550000)
  })
}

test('Road shade follows real deck heights and both banks, without a second draw or material', () => {
  const group = new T.Group()
  const mat = roadWear(new T.MeshLambertMaterial(), TRACKS.spire, { load: () => new T.Texture() })
  const original = mat.customProgramCacheKey()
  for (const offset of [0, 4]) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute([1, offset, 1, 2, offset, 2, 3, offset, 3], 3))
    g.setAttribute('wearUV', new T.Float32BufferAttribute([0, 0.5, 0.5, 0.75, 1, 1], 2))
    group.add(new T.Mesh(g, mat))
  }
  group.add(new T.Mesh())
  const ink = finishBuild(bakeDeckSteps(group, new T.Color(0x292329), 0.61, (x, y, z, v) => {
    assert.equal(x, z)
    return y > 4 ? 0 : v
  }))
  assert.equal(group.children.length, 3)
  const [low, high, unrelated] = group.children
  assert.deepEqual([...low.geometry.attributes.roadShade.array], [128, 191, 255])
  assert.deepEqual([...high.geometry.attributes.roadShade.array], [0, 0, 0])
  assert.equal(low.geometry.attributes.roadShade.normalized, true)
  assert.equal(unrelated.geometry.attributes.roadShade, undefined)
  assert.notEqual(mat.customProgramCacheKey(), original)
  filterShadow(mat)
  const shader = { ...T.ShaderLib.lambert, uniforms: {} }
  mat.onBeforeCompile(shader)
  assert.equal(shader.vertexShader.match(/attribute float roadShade/g).length, 1)
  assert.match(shader.fragmentShader, /texture2D\(wearMap/)
  assert.match(shader.fragmentShader, /mix\(outgoingLight, roadInk/)
  const key = mat.customProgramCacheKey()
  ink.w = 0.24
  assert.equal(shader.uniforms.roadInk.value.w, 0.24)
  assert.equal(mat.customProgramCacheKey(), key)
})

test('Tread colour, roughness and sun filtering compile together on the fallback and standard materials', () => {
  for (const key of ['lambert', 'standard']) {
    const mat = roadWear(
      key === 'lambert' ? new T.MeshLambertMaterial() : new T.MeshStandardMaterial(),
      TRACKS.lido,
      { load: url => new T.Texture() }
    )
    filterShadow(mat)
    const shader = { ...T.ShaderLib[key], uniforms: {} }
    mat.onBeforeCompile(shader)
    assert.equal(shader.uniforms.wearMap.value, mat.wearMap)
    assert.match(shader.vertexShader, /vWearUV = wearUV/)
    assert.match(shader.fragmentShader, /diffuseColor.rgb \*= mix/)
    assert.equal(shader.fragmentShader.includes('roughnessFactor *= mix'), key === 'standard')
    assert.match(shader.fragmentShader, /#define getShadow roadVisibility/)
  }
})

test('the wet film keeps the absorption and substrate response through sun filtering', () => {
  let previous = 0
  for (const deck of ['steel', 'asphalt', 'brick']) {
    const mat = new T.MeshPhysicalMaterial({ roughnessMap: new T.Texture(), aoMap: new T.Texture() })
    mat.userData.deck = deck
    roadWear(mat, TRACKS.nami, { load: () => new T.Texture() })
    filterShadow(mat)
    const shader = { ...T.ShaderLib.physical, uniforms: {} }
    mat.onBeforeCompile(shader)
    assert.equal(shader.uniforms.waterLoss.value, mat.absorption)
    assert.ok(mat.absorption > previous && mat.absorption < 1)
    assert.match(shader.fragmentShader, /float pool = texelRoughness.r/)
    assert.match(shader.fragmentShader, /vec4 deckScan = texture2D\(aoMap,vAoMapUv\)/)
    assert.match(shader.fragmentShader, /#define getShadow roadVisibility/)
    previous = mat.absorption
  }
})

test('pavement reads each packed surface once in the WebGL fragment', () => {
  for (const track of [TRACKS.lido, TRACKS.nami]) {
    const packed = new T.Texture()
    const wet = track === TRACKS.nami
    const film = wet ? new T.Texture() : packed
    const mat = new T.MeshPhysicalMaterial({
      aoMap: packed,
      roughnessMap: film,
      metalnessMap: packed,
      clearcoat: wet ? 0.48 : 0,
      clearcoatMap: wet ? film : null,
      clearcoatRoughnessMap: wet ? film : null
    })
    roadWear(mat, track, { load: () => new T.Texture() })
    const shader = { ...T.ShaderLib.physical, uniforms: {} }
    mat.onBeforeCompile(shader)
    const src = shader.fragmentShader
    assert.match(src, /vec4 texelMetalness = (deckScan|texelRoughness);/)
    assert.doesNotMatch(src, /texture2D\(\s*(metalnessMap|clearcoatMap|clearcoatRoughnessMap),/)
    assert.equal(src.match(/texture2D\(\s*aoMap,/g)?.length ?? 0, wet ? 1 : 0)
    if (wet) {
      assert.match(src, /material.clearcoat \*= texelRoughness.x/)
      assert.match(src, /material.clearcoatRoughness \*= texelRoughness.y/)
    }
  }
})

test('plain scenery reuses one scan without replacing separate maps or custom shader hooks', () => {
  const packed = new T.Texture()
  for (const metalnessMap of [null, packed]) {
    const mat = new T.MeshStandardMaterial({ aoMap: packed, roughnessMap: packed, metalnessMap })
    const key = mat.customProgramCacheKey()
    shareSurfaceScan(mat)
    assert.notEqual(mat.customProgramCacheKey(), key)
    assert.ok(mat.packedSurface)
    surfaceNodes(mat)
    assert.ok(mat.aoNode?.isNode && mat.roughnessNode?.isNode)
    assert.equal(!!mat.metalnessNode?.isNode, !!metalnessMap)
    filterShadow(mat)
    const shader = { ...T.ShaderLib.standard }
    mat.onBeforeCompile(shader)
    assert.match(shader.fragmentShader, /texelRoughness\.r - 1\.0/)
    assert.match(shader.fragmentShader, /vec4 texelMetalness = texelRoughness;/)
    assert.doesNotMatch(shader.fragmentShader, /texture2D\(\s*(aoMap|metalnessMap),/)
    assert.match(shader.fragmentShader, /#define getShadow roadVisibility/)
  }
  for (const extra of [{ aoMap: packed.clone() }, { metalnessMap: packed.clone() }, { onBeforeCompile() {} }]) {
    const mat = new T.MeshStandardMaterial({ roughnessMap: packed, aoMap: packed, ...extra })
    const hook = mat.onBeforeCompile
    shareSurfaceScan(mat)
    assert.equal(mat.onBeforeCompile, hook)
    assert.ok(!mat.packedSurface)
  }
})

test('basalt sediment follows the packed crevices without another sampler or a shader cache collision', () => {
  const packed = new T.Texture()
  const material = deck => {
    const mat = new T.MeshPhysicalMaterial({ roughnessMap: packed, aoMap: packed })
    mat.userData.deck = deck
    return roadWear(mat, TRACKS.delta, { load: () => new T.Texture() })
  }
  const stone = material('basalt')
  const sand = material('arena')
  assert.notEqual(stone.customProgramCacheKey(), sand.customProgramCacheKey())
  const shader = { ...T.ShaderLib.physical, uniforms: {} }
  stone.onBeforeCompile(shader)
  assert.match(shader.fragmentShader, /float joint = .*texelRoughness\.r/)
  assert.doesNotMatch(shader.fragmentShader, /texture2D\(\s*aoMap,/)
})
