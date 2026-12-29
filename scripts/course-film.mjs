import { createServer } from 'node:http'
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import sirv from 'sirv'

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
// Record short runs driven by real inputs, with a fixed simulation clock.
// node scripts/course-film.mjs vale 930 2220 2510 3810
import { mkdir } from 'node:fs/promises'
const [id = 'vale', ...args] = process.argv.slice(2)
const stations = args.map(Number)
if (!stations.length) stations.push(930, 2220, 2510, 3810)
const out = process.env.OUT || '/tmp/ride-' + id
await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
})
try {
  const page = await browser.newPage()
  page.on('pageerror', e => console.error(e.message))
  page.on('console', m => {
    if (m.type() === 'error') console.error(m.text().slice(0, 120))
  })
  await page.goto('http://127.0.0.1:' + server.address().port)
  await page.evaluate(async id => {
    const T = await import('three')
    const { createStage } = await import('/client/stage.js')
    const { createCar } = await import('/client/car.js')
    const { chaseCamera } = await import('/client/chase-camera.js')
    const { alignToRoad } = await import('/client/road-pose.js')
    const { makeProps } = await import('/client/obstacles.js')
    const { collectibleStand } = await import('/client/collectibles.js')
    const { driver } = await import('/scripts/drive-inputs.mjs')
    const { trackFor } = await import('/shared/track.js')
    const { createRace, stepRace, DT } = await import('/shared/sim.js')
    const track = trackFor(id)
    const race = createRace([{ id: 'me', model: 'pack', power: 'pack' }], id, 'tour', 0, false)
    const me = race.cars[0],
      input = driver('hunter', track, 9)
    const r = new T.WebGLRenderer({ antialias: true })
    r.setSize(640, 360)
    r.toneMapping = T.ACESFilmicToneMapping
    const scene = new T.Scene(),
      sun = new T.DirectionalLight(),
      sky = new T.HemisphereLight()
    scene.add(sun, sky, sun.target)
    const stage = createStage(scene, sky, sun, true)
    const ready = new Promise((ok, fail) => {
      T.DefaultLoadingManager.onLoad = ok
      T.DefaultLoadingManager.onError = u => fail(new Error(u))
    })
    stage.select(track)
    const model = createCar(
      me.color,
      true,
      me.model,
      me.chassis,
      me.aero,
      me.finishStyle,
      me.livery,
      me.decal,
      me
    )
    scene.add(model)
    const props = makeProps(scene, track, race.obstacles)
    const stands = collectibleStand()
    const bays = race.pickups.map(p => {
      const bay = stands.create(p, track.sample(p.s, p.x))
      scene.add(bay)
      return bay
    })
    await ready
    while (stage.pending) await new Promise(resolve => setTimeout(resolve, 20))
    const camera = new T.PerspectiveCamera(55, 16 / 9, 0.12, 720),
      focus = new T.Vector3(),
      rig = chaseCamera(camera, focus)
    let tick = 0
    window.shot = start => {
      for (let k = 0; k < 5 || me.s < start; k++) {
        if (++tick > 21600) throw Error('driver timeout')
        stepRace(race, { me: input(tick, me, race) })
        rig.aim(track, me, DT, race.time, tick, false, 'chase')
      }
      alignToRoad(model, me, track.sample(me.s, me.x, me.route), track, 5 * DT)
      model.userData.update(5 * DT, me.v, me.steer, me.boosting, false)
      props.update(5 * DT, race.obstacles, me, camera.position, race.time)
      for (const p of race.pickups) {
        const ds = track.gap(p.s - me.s),
          bay = bays[p.id]
        bay.visible = !p.cooldown && ds > -4 && ds < 115
        if (bay.visible) stands.update(bay, p, race.time, ds + 5, camera.fov)
      }
      stage.tick(race, 5 * DT)
      stage.update(5 * DT, focus, camera, race, me, 1, false, false)
      r.render(scene, camera)
      return [
        r.domElement.toDataURL('image/jpeg', 0.92).split(',')[1],
        Math.round(me.s),
        r.info.render.calls,
        r.info.render.triangles
      ]
    }
  }, id)
  let i = 0
  for (const start of stations)
    for (let j = 0; j < Number(process.env.FRAMES || 18); j++) {
      const [data, s, calls, tris] = await page.evaluate(s => window.shot(s), start)
      await writeFile(out + '/' + String(i++).padStart(3, '0') + '.jpg', Buffer.from(data, 'base64'))
      console.log(i, s, calls, tris)
    }
} finally {
  await browser.close()
  server.close()
}
