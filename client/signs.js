import * as T from 'three'
import { sightlines } from './sightlines.js'
import { texture } from './textures.js'
import { gantry, sails, chevrons } from './festival.js'
import { nearbyInstances } from './instances.js'
import { dividerRoom, roadSections } from './ribbons.js'
const flat = map => new T.MeshBasicMaterial({ map, side: T.DoubleSide })
const colorMat = color => new T.MeshStandardMaterial({ color, roughness: 0.58, metalness: 0.2 })
export function signs(scene, track, strip) {
  const { sample } = track
  const night = track.id === 'nami'
  const { mark, reserve } = sightlines()
  scene.userData.reserveSigns = reserve
  const cull = [chevrons(scene, track, mark)]
  const signal = gantry(scene, track, mark),
    flags = sails(scene, track)
  scene.userData.signals = (ticks, camera, time) => {
    signal(ticks, camera)
    flags(time, camera)
    for (const update of cull) update(camera)
  }
  const batches = new Map()
  function prop(mat, s, x, h, w, y, d, yaw = 0, lean = 0, route = 0) {
    const p = sample(s, x, route),
      obj = new T.Object3D()
    obj.position.set(p.x, p.y + h, p.z)
    obj.rotation.set(0, -p.heading + yaw, lean, 'YXZ')
    obj.scale.set(w, y, d)
    obj.updateMatrix()
    if (!batches.has(mat)) batches.set(mat, [])
    batches.get(mat).push(obj.matrix)
    return obj.matrix
  }
  const legs = (mat, s, x, h, d, route) => prop(mat, s, x, h / 2, d, h, d, 0, 0, route)
  const navy = colorMat('#172334'),
    silver = colorMat('#dde4ea')
  const reflectors = new T.MeshBasicMaterial({ color: night ? '#ff3d7b' : '#ffbd47' })
  for (const { edge, divider, cut, start, end, route } of roadSections(track)) {
    for (const side of [-1, 1]) {
      const offset = edge(side, 0.36)
      for (let s = start; s < end; s += 4.7) {
        if (divider(side) && dividerRoom(cut, s) < 0.8) continue
        const x = typeof offset === 'number' ? offset : offset(s)
        legs(silver, s, x, 0.79, 0.17, route)
        prop(reflectors, s, x, 0.78, 0.14, 0.09, 0.16, 0, 0, route)
      }
    }
  }
  // The inset arrows mark a cut before the driver must commit. The grid
  // sign includes a legible destination and the actual distance saved.
  const invitation = new T.MeshBasicMaterial({ color: night ? '#ff62c5' : '#abff65', side: T.DoubleSide })
  const lens = new T.MeshBasicMaterial({ color: 0xffc53c })
  const cushion = flat(
    texture(256, 384, (c, w, h) => {
      c.fillStyle = '#26313b'
      c.fillRect(0, 0, w, h)
      for (let j = 0; j < 6; j++) {
        c.fillStyle = j % 2 ? '#ffe353' : '#ff762d'
        c.beginPath()
        c.moveTo(8, j * 64 + 73)
        c.lineTo(128, j * 64 - 18)
        c.lineTo(w - 8, j * 64 + 73)
        c.lineTo(w - 8, j * 64 + 105)
        c.lineTo(128, j * 64 + 14)
        c.lineTo(8, j * 64 + 105)
        c.fill()
      }
      c.fillStyle = '#effcfa'
      c.fillRect(0, 9, w, 12)
      c.fillRect(0, h - 20, w, 12)
    })
  )
  for (const cut of track.cuts) {
    const { side, start, end, name, length } = cut
    const sign = flat(
      texture(1024, 320, (c, w, h) => {
        c.fillStyle = '#172738'
        c.fillRect(0, 0, w, h)
        c.fillStyle = night ? '#ff79cf' : '#b0fa66'
        c.fillRect(0, 0, w, 92)
        c.fillStyle = '#122037'
        c.font = 'italic 900 67px Arial'
        c.fillText('SHORTCUT    −' + Math.round(end - start - length) + ' m', 32, 69, 934)
        c.fillStyle = '#f9faf8'
        c.font = 'italic 900 136px Arial'
        c.fillText(name.toUpperCase(), side > 0 ? 34 : 234, 250, 748)
        c.translate(side > 0 ? 890 : 135, 196)
        c.scale(side, 1)
        c.strokeStyle = night ? '#ff99d1' : '#b0fa66'
        c.lineWidth = 25
        c.beginPath()
        c.moveTo(-54, 62)
        c.lineTo(54, -46)
        c.lineTo(-55, -46)
        c.moveTo(54, -46)
        c.lineTo(54, 55)
        c.stroke()
      })
    )
    const at = start - 41
    // Keep the impact cushion in the neutral triangle. At the painted
    // fork itself its width would protrude into both driving lines.
    let split = start
    while (split < end && dividerRoom(cut, split) < 1.32) split++
    const median = side * (track.edge(split, side, cut) + dividerRoom(cut, split) * 0.5)
    prop(cushion, split, median, 0.5, 0.69, 1.02, 0.6)
    prop(navy, split, median, 1.065, 0.72, 0.09, 0.64)
    prop(lens, split, median, 1.18, 0.32, 0.15, 0.25)
    mark(prop(sign, at, 6.6 * side, 6.9, 7.1, 2.2, 0.14))
    prop(navy, at + 0.22, 6.6 * side, 6.9, 7.29, 2.4, 0.24)
    legs(navy, at + 0.18, 9.63 * side, 7.55, 0.32)
    for (let n = 0; n < 3; n++) {
      const s = start - 23 + n * 7,
        x = side * 5.74
      const z = t => x + (2 * t - 1) * side
      strip(
        invitation,
        t => z((t - s) / 3) - 0.29,
        t => z((t - s) / 3) + 0.29,
        0.047,
        0.047,
        s,
        s + 3
      )
      strip(
        invitation,
        side > 0 ? x + 1.03 : x - 1.28,
        side > 0 ? x + 1.28 : x - 1.03,
        0.049,
        0.049,
        s + 0.78,
        s + 3
      )
      strip(
        invitation,
        side > 0 ? x - 0.43 : x - 1.29,
        side > 0 ? x + 1.29 : x + 0.43,
        0.051,
        0.051,
        s + 2.54,
        s + 3
      )
    }
  }
  for (const [mat, matrices] of batches) {
    const mesh = new T.InstancedMesh(new T.BoxGeometry(), mat, matrices.length)
    cull.push(nearbyInstances(mesh, matrices, mat === reflectors ? 158 : 245))
    mesh.castShadow = mat === navy
    scene.add(mesh)
  }
}
