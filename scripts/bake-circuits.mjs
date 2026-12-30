// Photograph the game for the circuit and power selectors.
// Run with --powers and optional circuit or power names to retake a plate.
// Use --grid to photograph the startup screen at 1280 × 720.
import { plates } from './power-plates.mjs'
import { POWERS } from '../shared/powers.js'
import { createServer } from 'node:http'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import sirv from 'sirv'
import assert from 'node:assert/strict'

const setups = {
  vale: [
    987,
    -4.5,
    2.2,
    1040,
    1,
    12,
    54,
    -0.034,
    [
      [999, -2, 0],
      [1007, 4, 3],
      [1020, 0, 6]
    ]
  ],
  spire: [
    2015,
    -5,
    2.65,
    2068,
    1.2,
    9.5,
    50,
    -0.015,
    [
      [2027, -2.3, 2],
      [2036, 3, 1],
      [2048, -1, 4]
    ]
  ],
  delta: [
    61,
    -5.7,
    2.35,
    103,
    0.4,
    10.6,
    52,
    0.02,
    [
      [74, -2.4, 0],
      [83, 4.5, 6],
      [98, 0, 5]
    ]
  ],
  // [camera distance, lane, height, aim distance, lane, height, FOV, roll, cars]
  lido: [
    1243,
    -5,
    2.4,
    1285,
    1,
    9,
    50,
    -0.014,
    [
      [1255, -1.9, 0],
      [1263, 4.2, 3],
      [1275, -3.7, 1]
    ]
  ],
  caldera: [
    2531,
    -3,
    2.6,
    2576,
    0,
    8.6,
    51,
    -0.014,
    [
      [2543, -1, 1],
      [2551, 3, 2],
      [2560, -5, 0]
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
// The boat and lead driver stay inside the central portrait crop.
const opening = {
  lido: {
    'starting-grid': [
      1248, -2, 2.35, 1285, -12, -0.4, 54, 0,
      [
        [1256.4, -2, 0],
        [1259, -5.7, 7],
        [1259.6, 3.2, 2],
        [1264, 0, 1],
        [1270, 1.86, 4]
      ]
    ]
  }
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
const powers = process.argv.includes('--powers')
const splash = process.argv.includes('--grid')
const filter = process.argv.slice(2).filter(arg => arg !== '--powers' && arg !== '--grid')
const dest = process.env.DEST || (splash ? 'public' : powers ? 'public/powers' : 'public/circuits')
assert.deepEqual(
  Object.values(plates)
    .flatMap(group => Object.keys(group))
    .sort(),
  Object.keys(POWERS).sort()
)
await mkdir(dest, { recursive: true })
const width = splash ? 1280 : powers ? 800 : 864
const sample = 1.5
const height = splash ? 720 : Math.round(width * (powers ? 0.625 : 0.744))
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
  })
  for (const [id, pose] of Object.entries(setups)) {
    const cameras = splash ? opening[id] : powers ? plates[id] : { [id]: pose }
    const shots = Object.entries(cameras ?? {}).filter(
      ([name]) => !filter.length || filter.includes(id) || filter.includes(name)
    )
    if (!shots.length) continue
    const page = await browser.newPage()
    const errors = []
    page.on('console', m => {
      if (m.type() === 'error') errors.push(m.text())
    })
    page.on('pageerror', e => errors.push(e.message))
    await page.goto('http://127.0.0.1:' + server.address().port)
    await page.evaluate(
      async ([id, w, h, scale, powers, splash]) => {
        const T = await import('three')
        const { createStage } = await import('/client/stage.js')
        const { createFilm } = await import('/client/film.js')
        const { lens } = await import('/client/lens.js')
        const { filterShadow } = await import('/client/tent-shadow.js')
        const { roadLight } = await import('/client/road-light.js')
        const { trackFor } = await import('/shared/track.js')
        const { createRace } = await import('/shared/sim.js')
        const { createCar } = await import('/client/car.js')
        const { weaponEffects } = await import('/client/weapon-effects.js')
        const { shieldFactory } = await import('/client/shield.js')
        const { TUNE } = await import('/shared/tuning.js')
        const { collectibleStand } = await import('/client/collectibles.js')
        const { alignToRoad } = await import('/client/road-pose.js')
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
        const { cars: drivers, pickups } = createRace([], id)
        const effects = powers ? weaponEffects(scene, track) : null
        const addShield = shieldFactory()
        const stands = powers ? collectibleStand() : null
        const bays = powers
          ? pickups.map(p => {
              const bay = stands.create(p, track.sample(p.s, p.x))
              scene.add(bay)
              return bay
            })
          : []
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
          addShield(car)
          scene.add(car)
          return car
        })
        const thumb = document.createElement('canvas')
        thumb.width = w
        thumb.height = h
        const ctx = thumb.getContext('2d')
        ctx.imageSmoothingQuality = 'high'
        await Promise.all([ready, probes.select(track)])
        while (stage.pending) await new Promise(resolve => setTimeout(resolve, 12))
        const at = (s, lane, up) => {
          const p = track.sample(s, lane)
          return new T.Vector3(p.x, p.y + up, p.z)
        }
        window.photograph = ([s, x, y, d, t, b, fov, roll, grid], name) => {
          view.fov = fov
          view.updateProjectionMatrix()
          view.position.copy(at(s, x, y))
          view.lookAt(at(d, t, b))
          view.rotateZ(roll)
          view.updateMatrixWorld()
          for (const car of cars) car.visible = false
          const models = grid.map(row => cars[row[2]])
          const field = grid.map(([s, x, i, state], n) => {
            const p = track.sample(s, x)
            const car = cars[i]
            car.visible = true
            const hero = powers && n === 0
            const turbo = hero && TUNE[name]?.burst ? 1.2 : 0
            const c = {
              ...drivers[i],
              s,
              x,
              v: 57,
              active: hero,
              boosting: !!turbo,
              turbo,
              power: hero ? name : drivers[i].power,
              powerTimer: hero ? 0.79 : 0,
              ...state
            }
            alignToRoad(car, c, p, track)
            car.userData.update(0.015, c.v, c.steer, c.boosting, false)
            car.userData.field.visible = !!c.shield
            for (const wheel of car.userData.wheels || []) {
              wheel.userData.radius = wheel.position.y
              wheel.userData.omega = c.v / wheel.userData.radius
            }
            return c
          })
          const focus = at(grid[0][0], 0, 0.6)
          const me = field[0]
          const race = { cars: field, pickups, projectiles: [] }
          const time = 1.62
          for (const bay of bays) bay.visible = false
          if (powers)
            for (const p of pickups) {
              const ds = track.gap(p.s - me.s)
              if (ds < 0 || ds > 92) continue
              const bay = bays[p.id]
              bay.visible = true
              stands.update(bay, p, time, ds + 5, view.fov)
            }
          if (name === 'sting') effects.event({ type: 'hit', item: 'bolt', attacker: me.id }, field[1])
          if (name === 'mimic') {
            const other = field[1]
            race.projectiles.push({
              type: 'bolt',
              id: 9,
              life: 2.4,
              s: other.s + 2.94,
              x: other.x,
              v: 96,
              route: 0
            })
          }
          // Let any previous strike fade, then expose just this play.
          if (effects) {
            effects.update(0.11, time, race, me, false, models)
            effects.update(1, time, race, me, false, models)
          }
          stage.tick(null, 0.019)
          stage.update(0.019, focus, view, race, field[0], 1, false, true)
          probes.update(cars, grid[0][0])
          optics.focusDevices(bays, view)
          optics.update(view, sun, powers ? models[0] : null, track, me, false, models, race)
          if (powers) optics.shutter *= s > d ? 0.17 : 0.67
          film(scene, view, optics, 1)
          ctx.drawImage(renderer.domElement, 0, 0, w, h)
          return thumb.toDataURL('image/webp', splash ? 0.83 : 0.89).split(',')[1]
        }
      },
      [id, width, height, sample, powers, splash]
    )

    for (const [name, frame] of shots) {
      const pic = await page.evaluate(([frame, name]) => window.photograph(frame, name), [frame, name])
      assert.ok(pic.length > 5000, name + ' rendered blank')
      assert.deepEqual(errors, [])
      await writeFile(dest + '/' + name + '.webp', Buffer.from(pic, 'base64'))
      console.log(name, pic.length)
    }
    await page.close()
  }
} finally {
  await browser?.close()
  server.close()
}
