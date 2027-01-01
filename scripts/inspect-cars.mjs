// Repeatable, unretouched garage close-ups. Run before and after changing
// coachwork, with a plain finish and a wrap. Import the real game meshes.
import { createServer } from 'node:http'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import sirv from 'sirv'
import { raceBuilds } from '../client/race-builds.js'
import { palettes } from '../client/livery-palettes.js'
import { MODELS } from '../shared/models.js'

const files = sirv('.', { dev: true })
const assets = sirv('public', { dev: true })
const server = createServer((req, res) => {
  if (req.url !== '/') return files(req, res, () => assets(req, res))
  res.setHeader('Content-Type', 'text/html')
  res.end(`<!doctype html><link rel=icon href="data:,"><script type=importmap>{"imports":{
    "three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"
  }}</script>`)
})
const catalogue = process.env.PAINTS
const picks =
  process.argv.length > 2
    ? process.argv.slice(2)
    : catalogue
      ? Object.keys(palettes)
      : ['drag', 'touring', 'prototype']
const angles = {
  // horizontal extent, eye position, target
  front: [5.6, -7.6, 2.52, -8.2, 0, 0.68, 0],
  rear: [5.66, -7, 3.64, 7.6, 0, 0.68, 0],
  chase: [5.43, -0.56, 3.96, 7.04, 0, 0.55, 0],
  reverse: [5.37, 9, 1.17, 0, 0, 0.7, 0],
  flank: [5.37, -9, 1.17, 0, 0, 0.7, 0],
  nose: [2.7, -0.6, 1.51, -8.9, 0, 0.59, -1.99],
  tail: [2.68, -0.44, 1.51, 8.9, 0, 0.68, 1.98],
  lamp: [1.56, -3.6, 1.54, -6.5, -0.66, 0.49, -2.07],
  arch: [1.81, -6.1, 2.01, -2.33, -0.87, 0.544, -1.41],
  hood: [2.65, -0.24, 6.75, -5.4, 0, 0.62, -1.5],
  roof: [2.57, -3.64, 3.43, -3.65, -0.13, 0.91, 0.02],
  deck: [2.74, -3.76, 3.48, 4.65, -0.15, 0.935, 1.4],
  door: [2.48, -5.93, 1.035, -1.686, -0.87, 0.598, 0.028],
  archback: [1.85, -5.7, 1.86, 2.62, -0.925, 0.542, 1.445],
  underside: [5.72, -8.8, -0.527, -4.38, 0, 0.435, 0]
}
const views = process.env.VIEWS ? process.env.VIEWS.split(',') : Object.keys(angles)
const width = Number(process.env.PIXELS || 1440)
const root = process.env.SHOTS || 'artifacts/coachwork'
const compact = process.env.COMPACT === '1'
await new Promise(done => server.listen(0, '127.0.0.1', done))
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
  })
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto('http://127.0.0.1:' + server.address().port)
  await page.evaluate(
    async ({ width, compact }) => {
      const T = await import('three')
      const { createCar } = await import('/client/car.js')
      const { readProbe } = await import('/client/probe.js')
      const scene = new T.Scene()
      const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
      renderer.setSize(width, Math.round(width * 0.5625))
      renderer.toneMapping = T.NeutralToneMapping
      renderer.toneMappingExposure = 1.01
      scene.environment = await readProbe('garage')
      scene.environmentIntensity = 3.04
      scene.background = new T.Color(0x293747)
      const key = new T.DirectionalLight(0xfff8ec, 3.62)
      key.position.set(-3.2, 7, -3)
      const rim = new T.DirectionalLight(0xbedfff, 4)
      rim.position.set(5, 4, 2)
      scene.add(key, rim, new T.HemisphereLight(0xeaf8ff, 0xbfaeff, 1.23))
      let car
      window.mount = d => {
        car?.removeFromParent()
        car?.userData.dispose()
        car = createCar(d.color, !compact, d.model, d.chassis, d.aero, d.finishStyle, d.livery, d.decal, {
          ...d,
          name: 'VESPA',
          studio: !compact
        })
        car.userData.update(0, 0, 0, false, false)
        car.userData.shadow.visible = false
        scene.add(car)
      }
      window.shot = ([size, x, y, z, a, b, k]) => {
        const h = (size * 9) / 32
        const camera = new T.OrthographicCamera(-size / 2, size / 2, h, -h, 0.1, 48)
        camera.position.set(x, y, z)
        camera.lookAt(a, b, k)
        renderer.render(scene, camera)
        return renderer.domElement.toDataURL('image/webp', 0.963).split(',')[1]
      }
    },
    { width, compact }
  )
  for (const name of picks) {
    const preset = catalogue
      ? { model: catalogue, livery: name, ...palettes[name] }
      : Object.hasOwn(raceBuilds, name)
        ? raceBuilds[name]
        : null
    if (catalogue && (!MODELS.includes(catalogue) || !Object.hasOwn(palettes, name)))
      throw Error('Unknown model or wrap')
    if (!preset && !MODELS.includes(name)) throw Error('Unknown car or preset ' + name)
    const d = { model: name, color: '#eb391e', chassis: 'street', aero: 'sport', ...preset }
    if (process.env.COLOUR) d.color = process.env.COLOUR
    if (process.env.WRAP) d.livery = process.env.WRAP
    if (process.env.CHASSIS) d.chassis = process.env.CHASSIS
    if (process.env.AERO) d.aero = process.env.AERO
    await page.evaluate(d => window.mount(d), d)
    await mkdir(root + '/' + name, { recursive: true })
    for (const view of views) {
      const img = await page.evaluate(eye => window.shot(eye), angles[view])
      await writeFile(root + '/' + name + '/' + view + '.webp', Buffer.from(img, 'base64'))
      if (errors.length) throw Error(errors.join('\n').slice(0, 1200))
    }
    console.log(name, views.length, 'views')
  }
} finally {
  await browser?.close()
  server.close()
}
