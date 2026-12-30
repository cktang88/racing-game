import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { calderaMaterials } from '../client/caldera-materials.js'
import { calderaNodes } from '../client/caldera-nodes.js'
import { filterShadow } from '../client/tent-shadow.js'
import { Batch } from '../client/caldera-batch.js'
import { waterTank } from '../client/caldera-mine.js'
import { groundLightSteps, penumbra } from '../client/caldera-light.js'
import { finishBuild } from '../client/build-steps.js'
import { wearAtlas } from '../client/wear.js'
import { TRACKS } from '../shared/track.js'

test('Baked volcanic shade keeps the extra tunnel tint off the main road', () => {
  const group = new T.Group()
  group.bakeDeckShade = true
  const track = TRACKS.caldera
  const atlas = wearAtlas(track)
  const station = (s, route) => (s + atlas.strips[route].origin) / atlas.length
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(9), 3))
  g.setAttribute('wearUV', new T.Float32BufferAttribute([
    0.5, station(350, 0), 0.5, station(350, 1), 0.5, station(410, 1)
  ], 2))
  const material = new T.MeshLambertMaterial()
  material.wearMap = new T.Texture()
  group.add(new T.Mesh(g, material))
  // All three samples are under the same rock in light space.
  const mesh = new Batch()
  mesh.face([[-70, 10, -70], [70, 10, -70], [0, 10, 70]], 0xffffff)
  const tiles = [{ mesh, label: 'rock' }]
  finishBuild(groundLightSteps(tiles, () => assert.fail('duplicate shadow sheet'), track, group, penumbra()))
  const [road, tunnel, exit] = g.attributes.roadShade.array
  assert.equal(road, 255)
  assert.equal(exit, road)
  assert.ok(tunnel > 74 && tunnel < 82)
})

test('Caldera shares one linear strata sample across displaced cliffs and preserves both lighting paths', async t => {
  const previous = globalThis.document
  t.after(() => {
    if (previous) globalThis.document = previous
    else delete globalThis.document
  })
  const context = new Proxy({}, { get: () => () => context })
  globalThis.document = { createElement: () => ({ getContext: () => context }) }
  const sources = new Map()
  t.mock.method(T.TextureLoader.prototype, 'load', (url, onLoad) => {
    const map = new T.Texture()
    sources.set(map, url)
    onLoad?.(map)
    return map
  })

  for (const software of [true, false]) {
    const { rock, fault, vault, earth, brine, basalt, tube, incandescent, current } = calderaMaterials(
      new T.Group(),
      software
    )
    const { beds } = rock
    assert.equal(rock.side, T.FrontSide)
    assert.equal(fault.side, T.FrontSide)
    assert.equal(vault.side, T.DoubleSide)
    assert.equal(vault.map, rock.map)
    assert.equal(vault.displacementMap, rock.displacementMap)
    assert.equal(vault.beds, beds)
    assert.equal(beds, fault.beds)
    assert.equal(beds, basalt.beds)
    assert.equal(basalt.side, T.FrontSide)
    assert.equal(tube.side, T.DoubleSide)
    assert.equal(tube.map, basalt.map)
    assert.equal(tube.beds, beds)
    assert.equal(beds.colorSpace, T.NoColorSpace)
    assert.equal(beds.wrapS, T.RepeatWrapping)
    assert.equal(beds.wrapT, T.RepeatWrapping)
    assert.equal(beds.generateMipmaps, true)
    const data = await readFile(new URL('../public' + sources.get(beds), import.meta.url))
    assert.equal(data.toString('ascii', 8, 12), 'WEBP')

    assert.equal(earth.aoMap.channel, 1)
    assert.equal(earth.aoMap.format, T.RedFormat)
    assert.equal(brine.aoMap, earth.aoMap)
    assert.equal(brine.normalMap, software ? rock.normalMap : earth.normalMap)
    assert.ok(brine.ior > 1.33 && brine.ior < 1.4)
    const library = software ? T.ShaderLib.lambert : T.ShaderLib.standard
    for (const m of [rock, fault, vault, earth, brine, basalt, tube, incandescent, current]) {
      const shader = { ...(m === brine ? T.ShaderLib.physical : library), uniforms: {} }
      filterShadow(m)
      m.onBeforeCompile(shader)
      assert.match(shader.fragmentShader, /roadVisibility/)
      calderaNodes(m)
      assert.ok(m.colorNode.isNode)
      if (m === incandescent || m === current) {
        assert.equal(m.magma.flowing, m === current)
        assert.equal(m.map, basalt.map)
        assert.equal(m.normalMap, basalt.normalMap)
        assert.equal(m.emissiveMap.colorSpace, T.SRGBColorSpace)
        assert.equal(m.emissiveMap.wrapS, T.RepeatWrapping)
        assert.equal(m.emissiveMap.wrapT, T.RepeatWrapping)
        assert.equal(m.emissiveMap.generateMipmaps, true)
        const data = await readFile(new URL('../public' + sources.get(m.emissiveMap), import.meta.url))
        assert.equal(data.toString('ascii', 8, 12), 'WEBP')
        assert.match(shader.fragmentShader, /vec2 offset = vEmissiveMapUv - vMapUv/)
        assert.match(shader.fragmentShader, /totalEmissiveRadiance \*= heat \* intensity/)
        assert.ok(m.emissiveNode.isNode)
        continue
      }
      if (m === earth || m === brine) {
        assert.match(shader.fragmentShader, /texture2D\(aoMap,vAoMapUv\)/)
        assert.match(shader.fragmentShader, /ambientOcclusion = \( contact - 1.0 \)/)
        assert.ok(m.aoNode.isNode)
        assert.equal(m.fog, true)
        continue
      }
      assert.equal(m.fog, false)
      assert.ok(m.outputNode.isNode)
      assert.equal(shader.uniforms.beds.value, beds)
      assert.ok(Math.abs(shader.uniforms.cliffSun.value.length() - 1) < 1e-6)
      const { vertexShader, fragmentShader } = shader
      if (software) {
        assert.match(fragmentShader, /#include <aomap_fragment>/)
        assert.doesNotMatch(fragmentShader, /texelRoughness/)
      } else {
        assert.equal(m.roughnessMap, m.aoMap)
        assert.match(fragmentShader, /ambientOcclusion = \( texelRoughness.r - 1.0 \)/)
        assert.ok(m.roughnessNode.isNode)
        assert.ok(m.aoNode.isNode)
      }
      assert.match(vertexShader, /<displacementmap_vertex>[\s\S]*ledge =/)
      assert.match(fragmentShader, /texture2D\(beds,[\s\S]*outgoingLight = mix[\s\S]*<opaque_fragment>/)
    }
  }
})

test('The water tank wraps one continuous Red Vein sign within its own atlas row', () => {
  const lettering = new Batch()
  waterTank({
    track: { sample: () => ({ x: 0, y: 0, z: 0, heading: 0 }) },
    batch: kind => (kind === 'print' ? lettering : new Batch()),
    frame: () => (x, y, z) => [x, y, z],
    ground: () => 0
  })
  const uv = lettering.uvs
  let previous = uv[0]
  assert.ok(previous < 0.01)
  for (let k = 0; k < lettering.count * 2; k += 8) {
    assert.equal(uv[k], previous)
    assert.ok(uv[k + 2] > previous)
    previous = uv[k + 2]
    for (let i = 1; i < 8; i += 2) assert.ok(uv[k + i] > 0.75 && uv[k + i] < 0.875)
    assert.ok(uv[k + 5] - uv[k + 1] > 0.12)
  }
  assert.ok(previous > 0.99)
})
