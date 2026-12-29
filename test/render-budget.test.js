import test from 'node:test'
import assert from 'node:assert/strict'
import { createFilm } from '../client/film.js'

test('HDR multisampling follows the race and is restored for the showroom and maximum quality', () => {
  for (const software of [true, false]) {
    const samples = [],
      fast = []
    const film = createFilm(
      {
        extensions: { has: () => true },
        capabilities: { maxSamples: 4 },
        info: { reset() {} },
        getDrawingBufferSize: v => v.set(360, 180),
        setRenderTarget(target) {
          if (target?.depthTexture) samples.push(target.samples)
        },
        render(scene) {
          const shader = scene.children?.[0].material
          if (shader) fast.push(!!shader.defines.RACE_FAST)
        }
      },
      software
    )
    film({}, {}, {}, 0.69, null, true)
    film({}, {}, {}, 1, null, false)
    film({}, {}, {}, 1, null, true)
    assert.deepEqual(samples, [0, software ? 0 : 2, 0])
    assert.deepEqual(fast, software ? [true, false, true] : [true, false, false, false, false])
  }
})
