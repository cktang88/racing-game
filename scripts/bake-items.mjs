// Item portraits come from the actual 3D pickups, with the same atlas,
// materials and geometry. Render at 2x for clean highlights on small HUDs.
import { createServer } from 'node:http'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import sirv from 'sirv'
import { ITEMS } from '../shared/items.js'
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
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 } })
  page.on('console', m => {
    if (m.type() === 'error') console.error(m.text())
  })
  await page.goto('http://127.0.0.1:' + server.address().port)
  await mkdir('public/items', { recursive: true })
  await mkdir('artifacts', { recursive: true })
  const images = await page.evaluate(async ids => {
    const T = await import('three')
    const { readProbe } = await import('/client/probe.js')
    const { createCollectibleLibrary, animatePickup } = await import('/client/collectible-models.js')
    const models = createCollectibleLibrary(),
      scene = new T.Scene(),
      camera = new T.PerspectiveCamera(24, 1, 0.3, 40)
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
    renderer.setSize(512, 512)
    scene.environment = await readProbe('lido')
    scene.environmentIntensity = 0.9 * 1.64
    const key = new T.DirectionalLight(0xfffff2, 2.8),
      rim = new T.DirectionalLight(0x88c7ff, 3.6)
    key.position.set(-4, 7, 5)
    rim.position.set(6, 3, -6)
    scene.add(key, rim, new T.HemisphereLight(0xeaf8ff, 0xbfaeff, 1.85))
    const out = {}
    for (const id of ids) {
      const model = models.create(id)
      animatePickup(model, id, 0.31)
      model.position.y = 0
      scene.add(model)
      const box = new T.Box3().setFromObject(model, true)
      const centre = box.getCenter(new T.Vector3())
      const size = box.getSize(new T.Vector3())
      model.position.copy(centre).negate()
      const distance = Math.max(size.x, size.y) * 2.677
      camera.position.set(0.03, distance * 0.14, distance)
      camera.lookAt(0, 0, 0)
      renderer.render(scene, camera)
      const thumb = document.createElement('canvas')
      thumb.width = thumb.height = 256
      const ctx = thumb.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(renderer.domElement, 0, 0, 256, 256)
      out[id] = thumb.toDataURL('image/webp', 0.945).split(',')[1]
      thumb.style.verticalAlign = 'top'
      document.body.append(thumb)
      scene.remove(model)
    }
    return out
  }, Object.keys(ITEMS))
  for (const [id, b64] of Object.entries(images))
    await writeFile('public/items/' + id + '.webp', Buffer.from(b64, 'base64'))
  await page.screenshot({ path: 'artifacts/item-sheet.png' })
} finally {
  await browser?.close()
  server.close()
}
