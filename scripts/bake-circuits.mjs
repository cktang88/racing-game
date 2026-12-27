// Photograph the three actual venues for the destination selector.
import { createServer } from 'node:http'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import sirv from 'sirv'
import assert from 'node:assert/strict'

const setups = {
  // [camera distance, lane, height, aim distance, lane, height, FOV, roll, cars]
  lido: [
    159,
    -7.4,
    2.5,
    193,
    -1.7,
    5.2,
    39,
    -0.062,
    [
      [172, -3, 0],
      [182, 3, 6],
      [193, 1, 3]
    ]
  ],
  caldera: [
    108,
    4,
    1.32,
    139,
    2.3,
    5.6,
    44,
    -0.054,
    [
      [117, 2, 7],
      [121, 6, 1],
      [139, -2, 6]
    ]
  ],
  nami: [
    787,
    -6,
    1.56,
    819,
    -1,
    5.1,
    44,
    -0.054,
    [
      [799, -3, 0],
      [807, 2, 5],
      [812, -5, 1]
    ]
  ]
}
const files = sirv('.', { dev: true }),
  assets = sirv('public', { dev: true })
const server = createServer((req, res) => {
  if (req.url === '/') {
    res.setHeader('Content-Type', 'text/html')
    return res.end(
      '<!doctype html><link rel=icon href="data:,"><script type=importmap>{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>'
    )
  }
  files(req, res, () => assets(req, res))
})
await new Promise(ready => server.listen(0, '127.0.0.1', ready))
const dest = process.env.DEST || 'public/circuits'
await mkdir(dest, { recursive: true })
const width = 864
const sample = 1.5
const height = Math.round(width * 0.744)
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
  })
  for (const [id, pose] of Object.entries(setups)) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(id)) continue
    const page = await browser.newPage()
    const errors = []
    page.on('console', m => {
      if (m.type() === 'error') errors.push(m.text())
    })
    page.on('pageerror', e => errors.push(e.message))
    await page.goto('http://127.0.0.1:' + server.address().port)
    await page.evaluate(
      async ([id, w, h, scale]) => {
        const T = await import('three')
        const { createStage } = await import('/client/stage.js')
        const { createFilm } = await import('/client/film.js')
        const { lens } = await import('/client/lens.js')
        const { filterShadow } = await import('/client/tent-shadow.js')
        const { roadLight } = await import('/client/road-light.js')
        const { trackFor } = await import('/shared/track.js')
        const { createRace } = await import('/shared/sim.js')
        const { createCar } = await import('/client/car.js')
        const track = trackFor(id)
        const renderer = new T.WebGLRenderer({ antialias: false })
        renderer.setSize(Math.ceil(w * scale), Math.ceil(h * scale), false)
        const scene = new T.Scene(),
          sky = new T.HemisphereLight(),
          sun = new T.DirectionalLight()
        scene.add(sky, sun, sun.target)
        renderer.shadowMap.type = T.PCFShadowMap
        renderer.shadowMap.enabled = true
        sun.castShadow = true
        sun.shadow.camera.layers.enable(1)
        sun.shadow.mapSize.set(2048, 2048)
        Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 4, far: 120 })
        sun.shadow.normalBias = 0.024
        sun.shadow.bias = -0.00012
        const stage = createStage(scene, sky, sun, false),
          probes = roadLight(() => {})
        const ready = new Promise((ok, fail) => {
          T.DefaultLoadingManager.onLoad = ok
          T.DefaultLoadingManager.onError = url => fail(new Error(url + ' failed'))
        })
        stage.select(track)
        const film = createFilm(renderer, false)
        const view = new T.PerspectiveCamera(45, w / h, 0.12, 720)
        const optics = lens()
        const drivers = createRace([], id).cars
        const cars = drivers.map(c => {
          const car = createCar(
            c.color,
            true,
            c.model,
            c.chassis,
            c.aero,
            c.finishStyle,
            c.livery,
            c.decal,
            c
          )
          car.traverse(o => {
            if (!o.isMesh || o.material.transparent) return
            o.castShadow = o.receiveShadow = true
            filterShadow(o.material)
          })
          scene.add(car)
          return car
        })
        const thumb = document.createElement('canvas')
        thumb.width = w
        thumb.height = h
        const ctx = thumb.getContext('2d')
        ctx.imageSmoothingQuality = 'high'
        await Promise.all([ready, probes.select(track)])
        const at = (s, lane, up) => {
          const p = track.sample(s, lane)
          return new T.Vector3(p.x, p.y + up, p.z)
        }
        window.photograph = ([s, x, y, d, t, b, fov, roll, grid]) => {
          view.fov = fov
          view.updateProjectionMatrix()
          view.position.copy(at(s, x, y))
          view.lookAt(at(d, t, b))
          view.rotateZ(roll)
          view.updateMatrixWorld()
          for (const car of cars) car.visible = false
          const field = grid.map(([s, x, i]) => {
            const p = track.sample(s, x)
            const c = drivers[i],
              car = cars[i]
            car.visible = true
            car.position.set(p.x, p.y + 0.03, p.z)
            car.rotation.set(p.pitch, -p.heading, 0, 'YXZ')
            car.userData.update(0.015, 51, 0, false, false)
            return { ...c, s, x, v: 51 }
          })
          const focus = at(grid[0][0], 0, 0.6)
          const race = { cars: field }
          stage.update(0.019, focus, view, race, field[0], 1, false, true)
          probes.update(cars, grid[0][0])
          optics.update(view, sun, null, track, null, false)
          film(scene, view, optics, 1)
          ctx.drawImage(renderer.domElement, 0, 0, w, h)
          return thumb.toDataURL('image/webp', 0.89).split(',')[1]
        }
      },
      [id, width, height, sample]
    )

    const pic = await page.evaluate(pose => window.photograph(pose), pose)
    assert.ok(pic.length > 5000, id + ' rendered blank')
    assert.deepEqual(errors, [])
    await writeFile(dest + '/' + id + '.webp', Buffer.from(pic, 'base64'))
    console.log(id, pic.length)
    await page.close()
  }
} finally {
  await browser?.close()
  server.close()
}
