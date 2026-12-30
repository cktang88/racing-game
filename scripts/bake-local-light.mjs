// Capture the actual scene in every direction along the racing line. Keep
// moving cars, rain drops and the chase camera out of the body reflections.
import { createServer } from 'node:http'
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import sirv from 'sirv'
import assert from 'node:assert/strict'

const files = sirv('.', { dev: true }),
  assets = sirv('public', { dev: true })
const html =
  '<!doctype html><link rel=icon href="data:,"><script type=importmap>{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>'
const server = createServer((req, res) => {
  if (req.url === '/') {
    res.setHeader('Content-Type', 'text/html')
    res.end(html)
  } else files(req, res, () => assets(req, res))
})
await new Promise(r => server.listen(0, '127.0.0.1', r))
const width = 64
// Match the compact atlases shipped with the three longer circuits.
// Bellfort has five extra samples at the abbey doors and windows.
const captures = { spire: 24, delta: 24, vale: 29 }
const targets = process.argv.slice(2)
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
  })
  for (const id of targets.length ? targets : ['lido', 'nami', 'caldera', 'spire', 'delta', 'vale']) {
    assert.ok(['lido', 'nami', 'caldera', 'spire', 'delta', 'vale'].includes(id))
    const count = Number(process.env.CAPTURES || captures[id] || 56)
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text())
      if (msg.type() !== 'warning') console.log(msg.text().slice(0, 400))
    })
    await page.goto('http://127.0.0.1:' + server.address().port)
    const uri = await page.evaluate(
      async ([id, width, count]) => {
        const T = await import('three')
        const { createStage } = await import('/client/stage.js')
        const { trackFor } = await import('/shared/track.js')
        const { probeStations } = await import('/client/probe-stations.js')
        const track = trackFor(id)
        const stations = probeStations(id, track.length, count)
        const renderer = new T.WebGLRenderer({ antialias: false })
        const gl = renderer.getContext()
        const sky = new T.HemisphereLight(),
          key = new T.DirectionalLight()
        const scene = new T.Scene()
        scene.add(sky, key, key.target)
        const stage = createStage(scene, sky, key, false)
        const ready = new Promise((resolve, reject) => {
          T.DefaultLoadingManager.onLoad = resolve
          T.DefaultLoadingManager.onError = asset => reject(new Error(asset))
        })
        stage.select(track)
        await ready
        const pmrem = new T.PMREMGenerator(renderer)
        // The Three runtime upsamples tiny sources to 256 to preserve fine
        // details. Use the same GGX integration at the size of our mobile map
        // and retain the complete 64, 32, 16, 8 roughness chain.
        pmrem._setSize = size => {
          pmrem._cubeSize = size
        }
        const canvas = document.createElement('canvas')
        canvas.width = width * 6
        canvas.height = 2 * width * count
        const ctx = canvas.getContext('2d')
        const position = new T.Vector3(),
          view = new T.PerspectiveCamera(85, 1, 0.1, 410)
        const render = renderer.render.bind(renderer)
        const lightScale = id === 'nami' ? 2.4 : 2
        const encode = x => {
          x = Math.max(0, Math.min(1, x / lightScale))
          return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055))
        }
        let car
        // Refresh the scenery culling for every face. Cube camera children
        // have local position zero, so give the culler their full world pose.
        renderer.render = (root, camera) => {
          if (root === scene) {
            camera.updateWorldMatrix(true, false)
            view.position.copy(position)
            camera.getWorldQuaternion(view.quaternion)
            view.projectionMatrix.copy(camera.projectionMatrix)
            view.updateMatrixWorld()
            stage.update(0, position, view, { cars: [], gridTicks: 240 }, car, 1, true)
          }
          return render(root, camera)
        }
        for (let i = 0; i < count; i++) {
          const s = stations ? stations[i] : (track.length * i) / count,
            p = track.sample(s)
          car = { s, x: 0, v: 0, route: 0 }
          position.set(p.x, p.y + 1.13, p.z)
          const cube = pmrem.fromScene(scene, 0, 0.1, 410, { position, size: width })
          if (cube.width !== width || cube.texture.mipmaps.length !== 4)
            throw new Error('Unexpected GGX layout')
          let top = i * width * 2
          for (const [lod, { width: size }] of cube.texture.mipmaps.entries()) {
            const pixels = ctx.createImageData(size, size)
            const src = new Float32Array(size * size * 4)
            for (let face = 0; face < 6; face++) {
              renderer.setRenderTarget(cube, face, lod)
              gl.readPixels(0, 0, size, size, gl.RGBA, gl.FLOAT, src)
              if (gl.getError() !== gl.NO_ERROR || src.every(x => !x)) throw new Error('Empty lighting face')
              for (let y = 0; y < size; y++)
                for (let x = 0; x < size; x++) {
                  const start = (x + y * size) * 4,
                    from = (size - 1 - x + y * size) * 4
                  for (let c = 0; c < 3; c++) pixels.data[start + c] = encode(src[from + c])
                  pixels.data[start + 3] = 255
                }
              ctx.putImageData(pixels, (face < 2 ? 1 - face : face) * size, top)
            }
            top += size
          }
          renderer.setRenderTarget(null)
          cube.dispose()
          if (i % 4 === 0) console.log(id, i + 1, count, Math.round(performance.now()))
        }
        pmrem.dispose()
        renderer.dispose()
        return canvas.toDataURL('image/webp', 0.935).split(',')[1]
      },
      [id, width, count]
    )
    assert.deepEqual(errors, [])
    const bytes = Buffer.from(uri, 'base64')
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
    console.log(id, bytes.length, 'bytes')
    await writeFile((process.env.OUT || 'public/light') + '/' + id + '-street.webp', bytes)
    await page.close()
  }
} finally {
  await browser?.close()
  server.close()
}
