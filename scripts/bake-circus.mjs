// Run node scripts/bake-circus.mjs after baking the Meridian gallery.
// The upper tiers use the actual rig and garment meshes seen at the rail.
// Photograph single people on alpha, with space between neighbouring poses.
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { previewServer } from './render-server.mjs'

const server = previewServer()
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
  })
  const page = await browser.newPage()
  await page.goto('http://127.0.0.1:' + server.address().port)
  const sheet = await page.evaluate(async () => {
    const T = await import('three')
    const { poseBody, readGallery, stride, handUV } = await import('/client/gallery-data.js')
    const { mantle, lined } = await import('/client/gallery-drapery.js')
    const { headMesh, faceUV, skinTones } = await import('/client/faces.js')
    const { prints } = await import('/client/trackside-print.js')
    const actors = readGallery(await (await fetch('/people/gallery.bin')).arrayBuffer())
    const scene = new T.Scene()
    const loaded = new Promise((ok, fail) => {
      T.DefaultLoadingManager.onError = fail
      T.DefaultLoadingManager.onLoad = ok
    })
    const map = prints(scene, { id: 'delta', name: 'Via Imperia' })
    await loaded
    const material = new T.MeshLambertMaterial({
      map,
      vertexColors: true,
      alphaTest: 0.24,
      side: T.DoubleSide
    })
    // Paint the broad planes of cloth and skin. Sunlight and terrace
    // occlusion are still evaluated by the race scene on both banks.
    const sun = new T.DirectionalLight(0xfff0d4, 2.36)
    sun.position.set(0.66, 1.6, 0.85)
    scene.add(new T.HemisphereLight(0xe8f2ff, 0xbd9981, 2.42), sun)
    const white = new T.Color(0xffffff),
      legs = new T.Color(0x825d44)
    const wool = [0xf8e7c7, 0xddc18e, 0x9e3226, 0xf5e9d9, 0x70506a, 0xc79563, 0xba6b48, 0x8a6c49]
    const turns = [-0.31, 0.06, 0.66, 1.05, 0.46, -0.41, 0.81, 0.25]
    function apply(m, i, x, y, z) {
      return [0, 4, 8].map(n => x * m[n + i] + y * m[n + i + 1] + z * m[n + i + 2] + m[n + i + 3])
    }
    function place(id, phase) {
      const slot = [0, 3, 6, 1, 2, 7, 3, 5][(id + Math.floor(id / 8) * 3) % 8]
      const pose = ['wave', 'listen', 'clap', 'watch', 'shade', 'wave', 'talk', 'clap'][id % 8]
      const actor = actors[slot],
        rig = actor.rig[pose]
      const { a, b, floor, indices } = poseBody(actor, pose, true, true)
      const coat = new T.Color(wool[(id * 5 + Math.floor(id / 8)) % 8])
      const calf = new T.Color(skinTones[slot]).multiplyScalar(1.18)
      const position = [],
        colour = [],
        uv = [],
        faces = []
      const mesh = {
        get count() {
          return position.length / 3
        },
        near: faces,
        surface(indices, start, mirror, out) {
          if (!out) return
          for (const index of indices) faces.push(start + index)
        }
      }
      function point(ax, ay, az, bx, by, bz, tone, gain, tex) {
        const y = ay + phase * (by - ay) - floor
        position.push(ax + phase * (bx - ax), y, az + phase * (bz - az))
        const shade = gain * Math.min(1, 0.32 + 0.49 * y)
        colour.push(tone.r * shade, tone.g * shade, tone.b * shade)
        uv.push(...tex)
      }
      for (let i = 0; i < a.length / 3; i++) {
        const j = stride * i
        const u = actor.vertices[j + 3] / 16384,
          v = actor.vertices[j + 4] / 16384
        const part = actor.vertices[j + 5]
        const tone =
          part === 0 && handUV(slot >= 5, u, v)
            ? white
            : part === 1
              ? a[i * 3 + 1] > 0.16
                ? calf
                : legs
              : coat
        point(...a.subarray(i * 3, i * 3 + 3), ...b.subarray(i * 3, i * 3 + 3), tone, 1, [
          ((slot % 4) + u) / 4,
          0.5 - ((slot >> 2) + v) / 4
        ])
      }
      mesh.surface(lined(actor, indices), 0, false, faces)
      mantle(mesh, rig, apply, point, false, { slot, pose, x: id * 0.696 }, coat, true, true)
      const head = headMesh(slot),
        start = mesh.count
      const rotation = new T.Euler(
        0.12,
        0.35 * Math.sin(id * 0.85) - 0.17 - 0.4 * phase,
        0.037 * Math.cos(id)
      )
      for (let i = 0; i < head.positions.length / 3; i++) {
        const p = new T.Vector3().fromArray(head.positions, 3 * i).applyEuler(rotation)
        const [u, v] = faceUV(slot, head.uv[i * 2], head.uv[i * 2 + 1])
        point(...apply(rig[0], 0, ...p), ...apply(rig[1], 0, ...p), white, p.y < -0.034 ? 0.65 : 1, [
          (u * 2) / 3,
          0.5 + v / 3
        ])
      }
      mesh.surface(slot === 1 ? head.indices.subarray(0, head.skin) : head.indices, start, false, faces)
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
      g.setAttribute('color', new T.Float32BufferAttribute(colour, 3))
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      g.setIndex(faces)
      g.computeVertexNormals()
      g.rotateY(turns[(id + Math.floor(id / 8) * 5) % 8])
      return new T.Mesh(g, material)
    }
    const w = 96,
      h = 160,
      columns = 16,
      rows = 8
    const camera = new T.OrthographicCamera(0, columns * 1.44, rows * 2.4 - 0.076, -0.076, 1, 12)
    camera.position.z = 6
    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
    renderer.setSize(columns * w, rows * h)
    for (let id = 0; id < 32; id++) {
      for (let pose = 0; pose < 4; pose++) {
        const person = place(id, pose / 3)
        const x = 4 * (id % 4) + pose,
          y = Math.floor(id / 4)
        person.position.set((x + 0.5) * 1.44, (rows - y - 1) * 2.4, 0)
        scene.add(person)
      }
    }
    renderer.render(scene, camera)
    return renderer.domElement.toDataURL('image/webp', 0.91).split(',')[1]
  })
  await writeFile('public/people/circus.webp', Buffer.from(sheet, 'base64'))
} finally {
  await browser?.close()
  server.close()
}
