// Four coil-overs and paired links connect the subframe to the outboard
// uprights. Their upper pivots see pitch, heave and roll. The lower ends
// steer and move with the hubs but remain independent of wheel spin.
import { Group, InstancedMesh, Matrix4, Quaternion, Sphere, Vector3 } from 'three'
import { carbon, deep, silver, steel, range, tau } from './car-curves.js'
import { damper } from './car-chassis.js'
import { raised } from './lift-layout.js'

const upward = new Vector3(0, 1, 0)
const span = 0.4
const red = 0xd31a0e
const bronze = 0x896760

function tube(m, n, tint, profile) {
  m.patch(
    'trim',
    range(n, 0, tau).map(q => profile.map(([h, r]) => [r * Math.sin(q), h * span, r * Math.cos(q)])),
    tint
  )
}

export function strutKit(Panels, full) {
  const coil = new Panels()
  if (full) {
    damper(coil, (x, y, z) => [x, y, z], 0, 0, 0, span, 0, 0.042)
    // Sleeve over the ram, two tapered seats and an anodised collar.
    tube(coil, 8, deep, [
      [0, 0.026],
      [0.068, 0.032],
      [0.22, 0.032],
      [0.233, 0.019]
    ])
    tube(coil, 8, bronze, [
      [0.122, 0.049],
      [0.14, 0.049],
      [0.151, 0.034]
    ])
    tube(coil, 8, steel, [
      [0.872, 0.046],
      [0.943, 0.037],
      [1, 0.028]
    ])
  } else {
    tube(coil, 5, deep, [
      [0, 0.028],
      [0.22, 0.048]
    ])
    tube(coil, 5, red, [
      [0.22, 0.048],
      [0.792, 0.043]
    ])
    tube(coil, 5, silver, [
      [0.792, 0.031],
      [1, 0.031]
    ])
  }
  const shock = coil.geometry().get('trim')
  if (!full) return { shock }
  const link = new Panels()
  tube(link, 6, carbon, [
    [0, 0.035],
    [0.149, 0.032],
    [0.212, 0.019],
    [0.843, 0.019],
    [0.973, 0.03],
    [1, 0.03]
  ])
  tube(link, 6, steel, [
    [0.147, 0.033],
    [0.185, 0.034],
    [0.203, 0.022]
  ])
  return { shock, link: link.geometry().get('trim') }
}

// Hard points also place the pressed brackets on the underside.
const tower = { x: 0.809, y: 0.924, z: 0.096 }
const eye = { x: 0.51, y: 0.339, z: 0.191 }
export function bracket(m, p, z, full) {
  const side = Math.sign(z)
  // The raised top of the tower returns into the wheel well lining.
  const at = (x, y, d) => p(x, y, z + side * d)
  m.patch(
    'trim',
    [0.026, 0.149].map(d => [
      at(0.619, 0.43, d),
      at(0.655, 0.773, d),
      at(0.781, 0.841, d),
      at(0.812, 0.939, d),
      at(0.677, 0.981, d),
      at(0.547, 0.495, d)
    ]),
    deep
  )
  if (full)
    for (const s of [-1, 1]) {
      const d = s * eye.z
      m.patch(
        'trim',
        [d - 0.042, d + 0.042].map(k => [
          at(0.422, 0.432, k),
          at(0.422, 0.295, k),
          at(0.533, 0.293, k),
          at(0.56, 0.355, k),
          at(0.518, 0.474, k)
        ]),
        deep
      )
    }
  if (full) {
    m.patch(
      'trim',
      range(8, 0, tau).map(q => [
        at(0.419, 0.413 + 0.058 * Math.sin(q), 0.062 * Math.cos(q)),
        at(0.565, 0.413 + 0.053 * Math.sin(q), 0.058 * Math.cos(q)),
        at(0.665, 0.412 + 0.044 * Math.sin(q), 0.049 * Math.cos(q))
      ]),
      carbon
    )
  }
  if (!full) {
    // From a distance the brace and drive shaft share a silhouette.
    m.patch(
      'trim',
      [0.43, 0.953].map(x => [
        at(x, 0.396, 0.036),
        at(x, 0.382, -0.026),
        at(x, 0.336, -0.021),
        at(x, 0.35, 0.043)
      ]),
      steel
    )
  }
}

export function suspensionLinks(car, cabin, parts, material, wheels) {
  const frame = new Group()
  frame.name = 'Rally pack'
  frame.position.y = -raised.rise
  cabin.add(frame)
  function instances(source, count, name) {
    const mesh = new InstancedMesh(source, material, count)
    mesh.name = name
    mesh.boundingSphere = new Sphere(new Vector3(0, 0.551, 0), 2.14)
    car.add(mesh)
    return mesh
  }
  const shocks = instances(parts.shock, 4, 'Coil-overs')
  const links = parts.link ? instances(parts.link, 12, 'Wishbones and shafts') : null
  const start = new Vector3(),
    end = new Vector3(),
    scale = new Vector3(1, 1, 1)
  const matrix = new Matrix4(),
    rotation = new Quaternion()
  const turn = [],
    travel = []
  let pitch, roll, heave
  function stamp(mesh, i, x, y, z) {
    end
      .set(x, y - raised.rise, z)
      .applyQuaternion(cabin.quaternion)
      .add(cabin.position)
    const axis = end.sub(start)
    scale.y = axis.length() / span
    rotation.setFromUnitVectors(upward, axis.normalize())
    mesh.setMatrixAt(i, matrix.compose(start, rotation, scale))
  }
  function update() {
    const moved = cabin.rotation.x !== pitch || cabin.rotation.z !== roll || cabin.position.y !== heave
    pitch = cabin.rotation.x
    roll = cabin.rotation.z
    heave = cabin.position.y
    let dirty = false
    for (let i = 0; i < wheels.length; i++) {
      const { position, rotation } = wheels[i]
      if (!moved && travel[i] === position.y && turn[i] === rotation.y) continue
      travel[i] = position.y
      turn[i] = rotation.y
      dirty = true
      const { x, y, z } = position
      const side = Math.sign(x)
      const width = (z < 0 ? raised.front : raised.rear).width
      const c = side * Math.cos(rotation.y),
        s = side * Math.sin(rotation.y)
      const inner = width * 0.5
      start.set(x - (inner + 0.054) * c, y - 0.046, z + (inner + 0.054) * s)
      stamp(shocks, i, side * tower.x, tower.y, z + Math.sign(z) * tower.z)
      if (!links) continue
      start.set(x - (inner - 0.018) * c, y - 0.049, z + (inner - 0.018) * s)
      stamp(links, 3 * i, side * eye.x, eye.y, z - eye.z)
      stamp(links, 3 * i + 1, side * eye.x, eye.y, z + eye.z)
      start.set(x - (inner - 0.018) * c, y + 0.012, z + (inner - 0.018) * s)
      stamp(links, 3 * i + 2, side * 0.432, 0.423, z)
    }
    if (dirty) {
      shocks.instanceMatrix.needsUpdate = true
      if (links) links.instanceMatrix.needsUpdate = true
    }
  }
  update()
  return {
    frame,
    update,
    dispose() {
      shocks.dispose()
      links?.dispose()
    }
  }
}
