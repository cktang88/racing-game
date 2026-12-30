import test from 'node:test'
import assert from 'node:assert/strict'
import { DirectionalLight, Scene, Mesh, Vector3, WebGLRenderTarget } from 'three'
import { WebGLLights } from 'three/src/renderers/webgl/WebGLLights.js'
import { createFilm } from '../client/film.js'

test('a temporary shadow drop keeps the warm lighting program without drawing or reading stale shadows', () => {
  const lights = WebGLLights()
  const sun = new DirectionalLight()
  sun.shadow.map = new WebGLRenderTarget(4, 4)
  const original = sun.shadow.matrix
  const scene = new Scene()
  const outline = new Mesh()
  outline.name = 'Road sun silhouettes'
  outline.visible = false
  scene.add(sun, outline)
  const shadowMap = { enabled: true, autoUpdate: true, needsUpdate: false }
  const draws = [], prepared = []
  let fail = false, target
  const film = createFilm({
    extensions: { has: () => true },
    capabilities: { maxSamples: 4 },
    info: { reset() {} },
    getDrawingBufferSize: v => v.set(360, 180),
    setRenderTarget(output) {
      target = output
    },
    compile(subject, camera, lighting) {
      if (subject === outline) {
        assert.equal(lighting, scene)
        assert.ok(target.depthTexture)
      } else {
        assert.ok(subject.children[0].material.defines.RACE_FAST)
        assert.equal(target, null)
      }
      prepared.push(subject)
    },
    shadowMap,
    render(subject) {
      if (subject !== scene) return
      lights.setup([sun])
      draws.push({
        version: lights.state.version,
        matrix: lights.state.directionalShadowMatrix[0],
        enabled: shadowMap.enabled,
        update: shadowMap.autoUpdate || shadowMap.needsUpdate
      })
      if (fail) throw new Error('context lost')
    }
  }, false)
  sun.castShadow = true
  film(scene, {}, {}, 1, null, true, sun)
  assert.equal(prepared[0], outline)
  assert.equal(prepared.length, 2)
  sun.castShadow = shadowMap.enabled = false
  shadowMap.needsUpdate = true
  const drop = () => film(scene, {}, {}, 0.69, null, true, sun)
  drop()
  const [full, low] = draws
  assert.equal(low.version, full.version)
  assert.equal(low.enabled, true)
  assert.equal(low.update, false)
  for (const p of [new Vector3(), new Vector3(-600, 25, 1800), new Vector3(20, 12, -44)]) {
    // Both shadow filters exit before sampling outside [0, 1].
    p.applyMatrix4(low.matrix)
    assert.ok(p.x > 1 && p.y > 1 && p.z > 1)
  }
  fail = true
  assert.throws(drop, /context lost/)
  fail = false
  assert.deepEqual(shadowMap, { enabled: false, autoUpdate: true, needsUpdate: true })
  assert.equal(sun.castShadow, false)
  assert.equal(sun.shadow.matrix, original)
  sun.castShadow = shadowMap.enabled = true
  film(scene, {}, {}, 1, null, true, sun)
  assert.deepEqual(draws.at(-1), full)
  assert.equal(prepared.length, 2)
  sun.castShadow = shadowMap.enabled = false
  film(scene, {}, {}, 0.69, null, true)
  assert.equal(draws.at(-1).matrix, undefined)
  assert.equal(draws.at(-1).enabled, false)
})
