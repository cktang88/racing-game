// Fixed road-relative close-ups, identical on both sides of a scenery change.
// OUT=/tmp/comparison node scripts/course-detail.mjs spire vale delta
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { previewServer } from './render-server.mjs'

// [subject, camera station, lane, height, target station, lane, height, vertical FOV]
const views = {
  lido: [
    ['grove', 610, 3, 2, 637, 17, 4, 28]
  ],
  spire: [
    ['wood', 550, -4, 2.4, 582, -18, 7, 31],
    ['fir', 51, 5, 2.1, 96, 23, 6, 29],
    ['bridge', 1954, -3, 2.3, 2000, 0, 14, 38],
    ['pass', 2680, -3, 3, 2740, -14, 9, 34]
  ],
  vale: [
    ['fruit', 2579, 4, 2, 2607, 17, 2.4, 20],
    ['oak', 2540, -4, 2, 2590, -45, 5, 23],
    ['gate', 945, 0, 2.7, 995, 0, 10, 25],
    ['setts', 3596, -2, 1.38, 3599, -1.7, 0, 39],
    ['glass', 3596, 2, 3, 3607, 11, 5, 49],
    ['market', 3834, 3, 2.5, 3860, 14, 5, 26],
    ['orchard', 2540, 4, 2.2, 2570, 18, 4, 24],
    ['keep', 1000, 4, 2.6, 1040, 13, 15, 34]
  ],
  delta: [
    ['appia', 3400, -3, 2, 3445, -15, 6, 27],
    ['verge', 3400, 4, 2, 3430, 20, 5, 25],
    ['pines', 550, 4, 2.6, 594, 17, 7, 29],
    ['basalt', 540, -1.4, 1.38, 543, -1.5, 0, 39],
    ['spill', 6006, 1.2, 2.7, 6011, 0, 0, 48],
    ['arena', 1340, -4, 3, 1410, -76, 23, 36],
    ['augustus', 1714, 3, 2.5, 1763, 20, 9.5, 24],
    ['temple', 4088, -4, 3, 4100, 60, 16, 50],
    ['arch', 2695, -2, 3, 2750, 0, 16.8, 43]
  ]
}
const server = previewServer()
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const out = process.env.OUT || '/tmp/circuit-detail'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
})
try {
  for (const id of process.argv.slice(2)) {
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
    await page.goto('http://127.0.0.1:' + server.address().port)
    await page.evaluate(async ([id, light]) => {
      const T = await import('three')
      const { createStage } = await import('/client/stage.js')
      const { trackFor } = await import('/shared/track.js')
      const track = trackFor(id)
      const renderer = new T.WebGLRenderer({ antialias: false })
      renderer.setSize(800, 450)
      renderer.toneMapping = T.ACESFilmicToneMapping
      const scene = new T.Scene(), sky = new T.HemisphereLight(), sun = new T.DirectionalLight()
      scene.add(sky, sun, sun.target)
      renderer.shadowMap.enabled = !light
      renderer.shadowMap.type = T.PCFShadowMap
      sun.castShadow = !light
      sun.shadow.mapSize.set(1536, 1536)
      Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 2, far: 140 })
      sun.shadow.normalBias = 0.024
      sun.shadow.bias = -0.00012
      const stage = createStage(scene, sky, sun, light)
      const ready = new Promise((resolve, reject) => {
        T.DefaultLoadingManager.onLoad = resolve
        T.DefaultLoadingManager.onError = url => reject(new Error(url))
      })
      stage.select(track)
      await ready
      while (stage.pending) await new Promise(resolve => setTimeout(resolve, 20))
      const at = (s, lane, up) => {
        const p = track.sample(s, lane)
        return new T.Vector3(p.x, p.y + up, p.z)
      }
      window.capture = ([, s, lane, up, target, x, y, fov]) => {
        const camera = new T.PerspectiveCamera(fov, 16 / 9, 0.12, 720)
        const focus = at(target, x, y)
        camera.position.copy(at(s, lane, up))
        camera.lookAt(focus)
        camera.updateMatrixWorld()
        stage.update(1/60, focus, camera, null, null, 1, false, !light)
        renderer.render(scene, camera)
        const { calls, triangles } = renderer.info.render
        return [renderer.domElement.toDataURL('image/jpeg', 0.95).split(',')[1], calls, triangles]
      }
    }, [id, !!process.env.LIGHT])
    for (const pose of views[id]) {
      if (process.env.SUBJECT && !process.env.SUBJECT.split(',').includes(pose[0])) continue
      const [data, calls, triangles] = await page.evaluate(p => window.capture(p), pose)
      if (errors.length) throw new Error(errors.join('\n'))
      await writeFile(out + '/' + id + '-' + pose[0] + '.jpg', Buffer.from(data, 'base64'))
      console.log(id, pose[0], calls, triangles)
    }
    await page.close()
  }
} finally {
  await browser.close()
  server.close()
}
