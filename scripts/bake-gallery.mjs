// node scripts/bake-gallery.mjs ../meridian-2050/public/people
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
import * as T from 'three'
import { MeshoptSimplifier as simplify } from 'three/addons/libs/meshopt_simplifier.module.js'
import { cast, rocketbox } from './rocketbox.mjs'
import { headMesh } from '../client/faces.js'
import { galleryVersion, motions, readGallery, handUV, torsoBones } from '../client/gallery-data.js'

const source = process.argv[2]
if (!source) throw Error('Supply the meridian-2050 public/people directory')
const destination = 'public/people'
const { Vector3, Matrix4, Quaternion } = T
const axisY = new Vector3(0, 1, 0)
await simplify.ready
await mkdir(destination, { recursive: true })

const actors = []
const bones = []
for (const model of cast) {
  const { scene, images } = await rocketbox(source, model + '.high')
  let body
  scene.traverse(mesh => {
    if (mesh.material?.name.endsWith('_body')) body = mesh
  })
  const { skinIndex, skinWeight } = body.geometry.attributes
  for (let i = 0; i < skinIndex.count; i++) {
    for (let j = 0; j < 4; j++) {
      if (!skinWeight.getComponent(i, j)) continue
      const b = body.skeleton.bones[skinIndex.getComponent(i, j)]
      if (!bones.includes(b.name)) bones.push(b.name)
    }
  }
  actors.push({
    scene,
    body,
    albedo: images[body.material.name + '_color'],
    normal: images[body.material.name + '_normal']
  })
}

assert.deepEqual(
  bones.slice(0, torsoBones.length),
  torsoBones.map(name => 'Bip01_' + name)
)
const out = [galleryVersion, bones.length]
function pack(...values) {
  for (const v of values) {
    const n = Math.round(v)
    assert.ok(n >= -32768 && n <= 32767, 'Quantisation overflow ' + v)
    out.push(n)
  }
}
function transform(m) {
  const e = m.elements
  for (let i = 0; i < 3; i++) pack(e[i] * 8192, e[i + 4] * 8192, e[i + 8] * 8192, e[i + 12] * 8192)
}

// Supported hand contact, free arm and applause poses use the actual
// clavicle-to-finger chains. Solve the hinge in the selected elbow plane.
function placeJoint(bone, q) {
  const orientation = bone.getWorldQuaternion(new Quaternion())
  const inverse = bone.parent.getWorldQuaternion(new Quaternion()).invert()
  bone.quaternion.copy(inverse.multiply(q).multiply(orientation))
  bone.updateWorldMatrix(false, true)
}
function position(bone) {
  return bone.getWorldPosition(new Vector3())
}
function arm(joint, sign, wrist, bend, forward, thumb) {
  const b = name => joint((sign === 1 ? 'L_' : 'R_') + name)
  const shoulder = b('UpperArm'),
    elbow = b('Forearm'),
    hand = b('Hand')
  const a = position(shoulder)
  const upper = a.distanceTo(position(elbow))
  const lower = position(hand).distanceTo(position(elbow))
  const axis = wrist.clone().sub(a)
  const d = Math.min(upper + lower - 0.001, axis.length())
  axis.normalize()
  const x = (upper * upper - lower * lower + d * d) / (2 * d)
  const y = Math.sqrt(upper * upper - x * x)
  const pivot = a.clone().addScaledVector(axis, x).addScaledVector(bend.projectOnPlane(axis).normalize(), y)
  function aim(bone, child, target) {
    const origin = position(bone)
    const from = position(child).sub(origin).normalize()
    const to = target.clone().sub(origin).normalize()
    placeJoint(bone, new Quaternion().setFromUnitVectors(from, to))
  }
  aim(shoulder, elbow, pivot)
  aim(elbow, hand, wrist)
  // Middle knuckle sets reach. The index to little finger span fixes roll.
  function frame(x, z) {
    z.normalize()
    x.projectOnPlane(z).normalize()
    return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, z.clone().cross(x), z))
  }
  const start = frame(
    position(b('Finger1')).sub(position(b('Finger4'))),
    position(b('Finger2')).sub(position(hand))
  )
  placeJoint(hand, frame(thumb, forward).multiply(start.invert()))
}

async function bakeRig(female) {
  const { scene } = actors[female ? 5 : 0]
  const { animations } = await rocketbox(source, 'rocketbox-anims-' + (female ? 'female' : 'male'))
  const joint = name => scene.getObjectByName('Bip01_' + name)
  const original = bones.map(b => scene.getObjectByName(b).matrixWorld.clone().invert())
  const head = joint('Head')
  const headRest = head.getWorldQuaternion(new Quaternion()).invert()
  const mixer = new T.AnimationMixer(scene)
  const sample = (name, t) => {
    mixer.stopAllAction()
    mixer.clipAction(animations.find(a => a.name === name)).play()
    mixer.setTime(t)
    scene.updateMatrixWorld(true)
  }
  // Curl fingers around a grip using a closed hand from the clip library.
  sample('knock_door', female ? 1.42 : 3.55)
  const grip = bones
    .filter(b => b.includes('R_Finger'))
    .map(name => [name, scene.getObjectByName(name).quaternion.clone()])
  const samples = {
    watch: ['idle_breathe', 0.35, 1.82],
    wave: female ? ['wave', 1.56, 1.96] : ['wave', 0.93, 1.29],
    talk: female ? ['talk', 11.58, 12.14] : ['talk', 2.05, 2.55],
    listen: female ? ['listen', 8.8, 9.64] : ['listen', 3.61, 4.09],
    lean: ['idle_breathe', 0.6, 1.53],
    clap: ['idle_breathe', 0.8, 0.99],
    phone: female ? ['phone_text', 8.95, 9.42] : ['phone_text', 4.31, 4.72],
    flag: female ? ['wave', 1.61, 1.85] : ['wave', 1.12, 1.55],
    shade: ['idle_breathe', 1.15, 1.96]
  }
  for (const motion of motions)
    for (const k of [0, 1]) {
      const [clip, a, b] = samples[motion]
      sample(clip, k ? b : a)
      const v = (x, y, z) => new Vector3(x, y, z)
      const prop = new Matrix4()
      if (motion === 'lean') {
        placeJoint(joint('Spine'), new Quaternion().setFromAxisAngle(v(1, 0, 0), 0.31 + k * 0.06))
        for (const s of [-1, 1])
          arm(
            joint,
            s,
            v(s * 0.13, 1.082, 0.411),
            v(s * 0.42, -1, -0.68),
            v(-s * 0.34, -0.79, 0.69),
            v(-s, -0.13, -0.3)
          )
      } else if (motion === 'clap') {
        for (const s of [-1, 1])
          arm(
            joint,
            s,
            v(s * (k ? 0.131 : 0.032), female ? 1.283 : 1.334, 0.348),
            v(s * 0.55, -1, -0.59),
            v(-s * 0.036, 0.9, 0.51),
            v(0, 0.52, -0.92)
          )
      } else if (motion === 'shade') {
        arm(
          joint,
          -1,
          v(-0.117, female ? 1.665 : 1.743, 0.223),
          v(-0.56, -0.31, 1),
          v(0.94, 0.04, 0.16),
          v(0.14, 0.24, -0.94)
        )
      } else if (motion === 'flag') {
        for (const [name, q] of grip) scene.getObjectByName(name).quaternion.copy(q)
        scene.updateMatrixWorld(true)
        arm(
          joint,
          -1,
          v(-0.284 + k * 0.067, female ? 1.624 : 1.73, 0.31 + k * 0.04),
          v(-0.5, -0.91, -0.4),
          v(0.61, 0.47, 0.73),
          v(-0.48, 0.76, -0.2)
        )
        const p = position(joint('R_Finger2')).lerp(position(joint('R_Finger22')), 0.46)
        prop.makeRotationZ(-0.12 + k * 0.17).setPosition(p)
      } else if (motion === 'phone') {
        const y = female ? 1.4 : 1.472
        arm(joint, -1, v(-0.11, y, 0.35), v(-0.39, -0.9, -0.57), v(0.83, 0.56, 0.18), v(-0.33, 0.74, -0.42))
        prop.makeRotationX(-0.14).setPosition(position(joint('R_Finger2')).add(v(0.008, 0.033, 0.013)))
      }
      scene.updateMatrixWorld(true)
      const angle = head.getWorldQuaternion(new Quaternion()).multiply(headRest)
      const look = v(0, 0, 1).applyQuaternion(angle)
      const yaw = Math.atan2(look.x, look.z)
      // Local gaze will be biased toward the approaching car at runtime.
      angle.premultiply(new Quaternion().setFromAxisAngle(axisY, -yaw * 0.9))
      if (motion === 'phone' || motion === 'wave' || motion === 'flag') {
        const pitch = Math.asin(look.y)
        angle.premultiply(
          new Quaternion().setFromAxisAngle(v(1, 0, 0), pitch + (motion === 'phone' ? 0.157 : 0.079))
        )
      }
      // A hood belongs to the body material but follows the same joint
      // as the face. Apply the eye adjustment to both before skinning.
      const target = angle.clone().multiply(headRest.clone().invert())
      placeJoint(head, target.multiply(head.getWorldQuaternion(new Quaternion()).invert()))
      transform(new Matrix4().makeRotationFromQuaternion(angle).setPosition(position(head)))
      transform(prop)
      bones.forEach((bone, i) =>
        transform(scene.getObjectByName(bone).matrixWorld.clone().multiply(original[i]))
      )
    }
  mixer.stopAllAction()
  scene.updateMatrixWorld(true)
}

// Collapse once in bind space. Reuse that surface in the rear row and
// again for the distant silhouette, retaining all original joint weights.
function bakeBody({ body }, slot) {
  const g = body.geometry
  const { position: p, uv, skinWeight, skinIndex } = g.attributes
  const xyz = new Float32Array(p.count * 3)
  const attributes = new Float32Array(p.count * 6)
  const point = new Vector3(),
    parts = []
  const joints = body.skeleton.bones.map(b => bones.indexOf(b.name))
  for (let i = 0; i < p.count; i++) {
    body
      .getVertexPosition(i, point)
      .applyMatrix4(body.matrixWorld)
      .toArray(xyz, i * 3)
    const bone = body.skeleton.bones[skinIndex.getX(i)].name
    const skin = /Hand|Finger|Head|Neck/.test(bone)
    const part = skin ? 0 : point.y < 0.88 && Math.abs(point.x) < 0.31 ? 1 : 2
    parts.push(part)
    // A sleeve is almost straight in bind pose. Preserve the weights
    // across each hinge so a clap can't flatten it into a long triangle.
    attributes.set([uv.getX(i), uv.getY(i), skin ? 1 : 0], i * 6)
    for (let j = 0; j < 4; j++) {
      const name = body.skeleton.bones[skinIndex.getComponent(i, j)].name
      const k = /UpperArm/.test(name) ? 3 : /Forearm/.test(name) ? 4 : /Hand|Finger/.test(name) ? 5 : 0
      if (k) attributes[i * 6 + k] += skinWeight.getComponent(i, j)
    }
  }
  function level(src, n) {
    return simplify.simplifyWithAttributes(
      src,
      xyz,
      3,
      attributes,
      6,
      [0.13, 0.13, 0.029, 0.12, 0.18, 0.11],
      null,
      n * 3,
      1,
      [...(n < 1180 ? ['Permissive'] : []), 'Sparse']
    )[0]
  }
  const near = level(g.index.array, 1180)
  const middle = level(near, 520)
  const low = level(middle, 154)
  const index = new Map([...new Set([...low, ...middle, ...near])].map((v, i) => [v, i]))
  const head = headMesh(slot, true)
  const distant = simplify.simplifyWithAttributes(
    head.indices,
    head.positions,
    3,
    head.uv,
    2,
    [0.16, 0.16],
    null,
    84 * 3,
    1,
    ['Permissive']
  )[0]
  pack(index.size, near.length, middle.length, low.length, distant.length)
  for (const i of index.keys()) {
    pack(
      ...xyz.subarray(i * 3, i * 3 + 3).map(v => v * 10000),
      uv.getX(i) * 16384,
      uv.getY(i) * 16384,
      parts[i]
    )
    for (let j = 0; j < 4; j++) {
      const w = Math.round(skinWeight.getComponent(i, j) * 255)
      const b = joints[skinIndex.getComponent(i, j)]
      pack(w ? b * 256 + w : 0)
    }
  }
  for (const set of [near, middle, low]) for (const vertex of set) out.push(index.get(vertex))
  for (const vertex of distant) out.push(vertex)
  console.log(body.material.name, index.size, [near, middle, low].map(a => a.length / 3).join(' / '))
}

// Reuse the actual sleeve and tunic creases from the Meridian garments.
// The hands occupy their own mirrored UV islands in all eight models.
// Keep those from the albedo. Writing one intact UV chart per person
// also keeps wrist triangles from sampling unrelated atlas regions.
function linen({ albedo, normal }, female) {
  const size = 384
  const rgb = input =>
    execFileSync('magick', ['webp:-', '-resize', size + 'x' + size + '!', '-depth', '8', 'rgb:-'], { input })
  const pixels = rgb(albedo)
  const fold = rgb(normal)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      if (handUV(female, (x + 0.5) / size, (y + 0.5) / size)) continue
      const j = 3 * (x + y * size)
      const yarn = 5 * (x % 2) - 7 * (y % 2) + 4 * Math.sin(x * 2.41 + y * 0.85)
      const shade = 219 + (fold[j] - 128) * 0.7 + (fold[j + 1] - 128) * 0.89 + yarn
      const n = Math.max(50, Math.min(255, shade))
      pixels[j] = n
      pixels[j + 1] = n - 3
      pixels[j + 2] = n - 8
    }
  return Buffer.concat([Buffer.from('P6\n384 384\n255\n'), pixels])
}

await bakeRig(false)
await bakeRig(true)
actors.forEach(bakeBody)
const bytes = new Int16Array(out)
readGallery(bytes.buffer)
await writeFile(join(destination, 'gallery.bin'), bytes)
const tmp = await mkdtemp(join(tmpdir(), 'gallery-'))
try {
  for (const period of [false, true]) {
    const tiles = []
    for (let i = 0; i < actors.length; i++) {
      const path = join(tmp, i + (period ? '.ppm' : '.webp'))
      await writeFile(path, period ? linen(actors[i], i >= 5) : actors[i].albedo)
      tiles.push(path)
    }
    execFileSync('magick', [
      'montage',
      ...tiles,
      '-tile',
      '4x2',
      '-geometry',
      '384x384!+0+0',
      '-strip',
      '-quality',
      period ? '69' : '90',
      join(destination, period ? 'linen.webp' : 'gallery.webp')
    ])
  }
} finally {
  await rm(tmp, { force: true, recursive: true })
}
