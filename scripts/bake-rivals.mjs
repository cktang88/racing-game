// Bake transparent driver portraits from the exact factory builds in the game.
// Re-run after a paint, chassis, aero or vehicle model change.
import { createServer } from 'node:http'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import sirv from 'sirv'
import { RIVALS } from '../shared/rivals.js'
const files = sirv('.', { dev: true }),
  pub = sirv('public', { dev: true })
const server = createServer((req, res) => {
  if (req.url === '/') {
    res.setHeader('Content-Type', 'text/html')
    return res.end(
      '<!doctype html><link rel=icon href="data:,"><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script><body style="margin:0;background:#0b1325;color:white"></body>'
    )
  }
  files(req, res, () => pub(req, res))
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader']
  })
  const page = await browser.newPage({ viewport: { width: 720, height: 616 } })
  page.on('console', m => {
    if (m.type() === 'error') console.error(m.text())
  })
  await page.goto('http://127.0.0.1:' + server.address().port)
  await mkdir('public/rivals', { recursive: true })
  await mkdir('artifacts', { recursive: true })
  const images = await page.evaluate(async ids => {
    const T = await import('three')
    const { readProbe } = await import('/client/probe.js')
    const { createCar } = await import('/client/car.js')
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(19, 2, 0.3, 45)
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
    renderer.setSize(880, 440)
    const snapshot = document.createElement('canvas')
    snapshot.width = 880
    snapshot.height = 440
    const source = snapshot.getContext('2d', { willReadFrequently: true })
    scene.environment = await readProbe('lido')
    scene.environmentIntensity = 0.9 * 1.64
    const key = new T.DirectionalLight(0xfffff2, 2.8),
      rim = new T.DirectionalLight(0x88c7ff, 3.6)
    key.position.set(-4, 7, 5)
    rim.position.set(6, 3, -6)
    scene.add(key, rim, new T.HemisphereLight(0xeaf8ff, 0xbfaeff, 1.85))
    await document.fonts.ready
    const out = {}
    for (const [id, d] of ids.entries()) {
      const model = createCar(d.color, true, d.model, d.chassis, d.aero, d.finishStyle, d.livery, d.decal)
      model.userData.update(0.016, 0, 0.22, false, false)
      scene.add(model)
      camera.position.set(9.24, 3.43, -5.54)
      camera.lookAt(0, 0.75, 0)
      renderer.render(scene, camera)
      const thumb = document.createElement('canvas')
      thumb.width = 360
      thumb.height = 154
      const ctx = thumb.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      // Trim by opaque silhouette. Wing, lifted and hover models have quite
      // different bounds. Ground glow should never set the view scale.
      source.clearRect(0, 0, 880, 440)
      source.drawImage(renderer.domElement, 0, 0)
      const pixels = source.getImageData(0, 0, 880, 440).data
      let left = 880,
        top = 440,
        right = 0,
        bottom = 0
      for (let y = 0; y < 440; y++)
        for (let x = 0; x < 880; x++) {
          if (pixels[(880 * y + x) * 4 + 3] < 180) continue
          left = Math.min(left, x)
          right = Math.max(right, x)
          top = Math.min(top, y)
          bottom = Math.max(bottom, y)
        }
      if (left < 1 || top < 1 || right > 878 || bottom > 438 || left >= right)
        throw new Error('Portrait clipped for ' + d.name)
      const scale = Math.min(342 / (right - left), 144 / (bottom - top))
      ctx.translate(180 - ((right + left) * scale) / 2, 77 - ((bottom + top) * scale) / 2)
      ctx.scale(scale, scale)
      ctx.drawImage(snapshot, 0, 0)
      out[id] = thumb.toDataURL('image/webp', 0.945).split(',')[1]
      thumb.style.verticalAlign = 'top'
      document.body.append(thumb)
      scene.remove(model)
      model.userData.dispose()
    }
    return out
  }, RIVALS)
  // The first slot belongs to the human in every solo race.
  for (const [id, b64] of Object.entries(images))
    if (id !== '0') await writeFile('public/rivals/' + id + '.webp', Buffer.from(b64, 'base64'))
  await page.screenshot({ path: 'artifacts/rival-sheet.png' })
} finally {
  await browser?.close()
  server.close()
}
