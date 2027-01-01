// Small selection pictures from the actual parts. Only the editor requests
// these files. The large inspection view is always live.
import { createServer } from 'node:http'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import sirv from 'sirv'
import { raceBuilds } from '../client/race-builds.js'
import { MODELS } from '../shared/models.js'
import { AERO, CHASSIS, DECAL, FINISH, LIVERY, WHEELS } from '../shared/styles.js'

const files = sirv('.', { dev: true }),
  assets = sirv('public', { dev: true })
const server = createServer((req, res) => {
  if (req.url === '/') {
    res.setHeader('Content-Type', 'text/html')
    return res.end(
      '<!doctype html><link rel=icon href="data:,"><script type=importmap>{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script><body style="background:#122134; margin:0; display:flex;flex-wrap:wrap"></body>'
    )
  }
  files(req, res, () => assets(req, res))
})
await new Promise(done => server.listen(0, '127.0.0.1', done))
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader']
  })
  const page = await browser.newPage({ viewport: { width: 1000, height: 875 } })
  const errors = []
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', e => errors.push(e.message))
  await page.goto('http://127.0.0.1:' + server.address().port)
  const kinds = {
    model: MODELS,
    build: Object.keys(raceBuilds),
    chassis: Object.keys(CHASSIS),
    aero: Object.keys(AERO),
    wheelStyle: Object.keys(WHEELS),
    turbine: Object.keys(WHEELS),
    finishStyle: Object.keys(FINISH),
    livery: Object.keys(LIVERY),
    decal: Object.keys(DECAL).filter(v => v !== 'auto' && v !== 'none')
  }
  const chosen = process.argv.slice(2)
  const ids = Object.entries(kinds)
    .map(([key, values]) => [
      key,
      values.filter(v => !chosen.length || chosen.includes(key) || chosen.includes(key + '-' + v))
    ])
    .filter(([, values]) => values.length)
  if (!ids.length) throw new Error('No matching category')
  const rows = await page.evaluate(async ids => {
    const T = await import('three')
    const { readProbe } = await import('/client/probe.js')
    const { raceBuilds } = await import('/client/race-builds.js')
    const { palettes } = await import('/client/livery-palettes.js')
    const { createCar } = await import('/client/car.js')
    const scene = new T.Scene()
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
    renderer.setSize(680, 340)
    renderer.toneMapping = T.NeutralToneMapping
    renderer.toneMappingExposure = 1.01
    scene.environment = await readProbe('garage')
    scene.environmentIntensity = 3.04
    const key = new T.DirectionalLight(0xfff8ec, 3.62)
    key.position.set(-3.2, 7, -3)
    const rim = new T.DirectionalLight(0xbedfff, 4)
    rim.position.set(5, 4, 2)
    scene.add(key, rim, new T.HemisphereLight(0xeaf8ff, 0xbfaeff, 1.23))
    const table = {
      build: [5.98, -8, 3.29, -5.81, 0, 0.68, 0],
      model: [5.91, -8, 2.64, -6.28, 0, 0.71, 0],
      chassis: [5.62, -8, 2.31, 3.75, 0, 0.94, 0],
      aero: [4.38, -6.5, 2.68, 5.9, 0, 1.28, 1.261],
      turbine: [1.77, -6.21, 5.9, 3.16, -1.15, 0.69, 1.41],
      wheelStyle: [1.94, -7.8, 0.337, 1.083, -1, 0.38, 1.42],
      // Keep the number and both axles visible along with the bonnet print.
      livery: [5.67, -8.7, 3.79, -4.71, 0, 0.682, 0],
      finishStyle: [2.1, -8.08, 2, -2.3, -0.78, 0.758, -1.44]
    }
    const out = {}
    for (const [field, options] of ids)
      for (const pick of options) {
        const d = {
          model: 'pack',
          chassis: 'street',
          aero: 'sport',
          studio: true,
          decal: field === 'livery' && pick !== 'stock' ? 'auto' : 'none',
          finishStyle: 'gloss',
          livery: 'stock',
          ...(field === 'build' && raceBuilds[pick]),
          ...(field === 'livery' && palettes[pick]),
          ...(field === 'turbine' ? { chassis: 'hover', wheelStyle: pick } : { [field]: pick })
        }
        const col =
          field === 'finishStyle'
            ? '#e94519'
            : field === 'livery' || field === 'build'
              ? d.color
              : field === 'model'
                ? {
                    pack: '#ff670c',
                    pursuit: '#dc1c29',
                    flow: '#139aba',
                    volt: '#a18ff3',
                    estate: '#418af7',
                    drag: '#ee481a',
                    touring: '#3869df',
                    prototype: '#e4edeb'
                  }[d.model]
                : '#bacee0'
        const car = createCar(col, true, d.model, d.chassis, d.aero, d.finishStyle, d.livery, d.decal, d)
        car.userData.update(0, 0, 0, false, false)
        car.userData.shadow.visible = false
        scene.add(car)
        const thumb = document.createElement('canvas')
        thumb.width = field === 'build' || field === 'livery' || field === 'model' ? 320 : 232
        thumb.height = thumb.width / 2
        const c = thumb.getContext('2d')
        c.imageSmoothingQuality = 'high'
        if (field === 'decal') {
          let ink
          car.traverse(o => {
            if (o.material?.name?.startsWith('Sticker')) ink = o.material.map.image
          })
          if (!ink) throw new Error('Sticker missing ' + pick)
          // Use the graphic's entire width. Several badges reach both door edges.
          c.drawImage(ink, 1, 11.5, 230, 92)
        } else {
          const [size, x, y, z, a, b, k] =
            field === 'chassis' && pick === 'hover' ? [5.84, -7.14, 4.57, 4.33, 0, 0.89, 0] : table[field]
          const camera = new T.OrthographicCamera(-size / 2, size / 2, size / 4, -size / 4, 0.1, 48)
          camera.position.set(x, y, z)
          camera.lookAt(a, b, k)
          renderer.render(scene, camera)
          c.drawImage(renderer.domElement, 0, 0, thumb.width, thumb.height)
        }
        const id = field + '-' + pick
        out[id] = thumb.toDataURL('image/webp', 0.937).split(',')[1]
        thumb.style.width = '198px'
        thumb.style.border = '1px solid #334658'
        document.body.append(thumb)
        car.removeFromParent()
        car.userData.dispose()
      }
    return out
  }, ids)
  if (errors.length) throw new Error(errors.join('\n').slice(0, 1600))
  await mkdir('public/parts', { recursive: true })
  await mkdir('artifacts', { recursive: true })
  for (const [id, value] of Object.entries(rows)) {
    if (value.length < 650) throw new Error('Empty selection image for ' + id)
    await writeFile('public/parts/' + id + '.webp', Buffer.from(value, 'base64'))
  }
  await page.screenshot({ path: 'artifacts/parts.png', fullPage: true })
  console.log('Generated', Object.keys(rows).length, 'selection images')
} finally {
  await browser?.close()
  server.close()
}
