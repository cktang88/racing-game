import * as T from 'three'
import { sightlines } from './sightlines.js'
import { texture } from './textures.js'
import { medianProfile } from './median.js'
import { attenuators } from './attenuators.js'
import { gantry, sails, chevrons } from './festival.js'
import { nearbyInstances } from './instances.js'
import { dividerRoom, roadSections } from './ribbons.js'
const flat = map => new T.MeshBasicMaterial({ map, side: T.DoubleSide })
const colorMat = color => new T.MeshStandardMaterial({ color, roughness: 0.58, metalness: 0.2 })
export function signs(scene, track) {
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
        const median = divider(side)
        if (median && medianProfile(cut, s).rail < 0.96) continue
        const x = typeof offset === 'number' ? offset : offset(s)
        const width = median ? Math.min(0.17, dividerRoom(cut, s) * 0.25) : 0.17
        prop(silver, s, x, 0.395, width, 0.79, 0.17, 0, 0, route)
        prop(reflectors, s, x, 0.78, width * 0.82, 0.09, 0.16, 0, 0, route)
      }
    }
  }
  // The inset arrows mark a cut before the driver must commit. The grid
  // sign includes a legible destination and the actual distance saved.
  cull.push(attenuators(scene, track))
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
    mark(prop(sign, at, 6.6 * side, 6.9, 7.1, 2.2, 0.14))
    prop(navy, at + 0.22, 6.6 * side, 6.9, 7.29, 2.4, 0.24)
    legs(navy, at + 0.18, 9.63 * side, 7.55, 0.32)
  }
  for (const [mat, matrices] of batches) {
    const mesh = new T.InstancedMesh(new T.BoxGeometry(), mat, matrices.length)
    cull.push(nearbyInstances(mesh, matrices, mat === reflectors ? 158 : 245))
    mesh.castShadow = mat === navy
    scene.add(mesh)
  }
}
