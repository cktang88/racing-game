import * as T from 'three'
import { leafEdges } from './leaf-edges.js'
import { courseTextures } from './textures.js'

export function seasideMaterials(group, software, { bark = 'bark', coast = true } = {}) {
  const loader = courseTextures(group)
  function map(file, colour = true, repeat = true) {
    const m = loader.load(file.startsWith('/') ? file : '/lido/' + file + '.webp')
    m.name = 'Costa Lido / ' + file
    if (colour) m.colorSpace = T.SRGBColorSpace
    if (repeat) m.wrapS = m.wrapT = T.RepeatWrapping
    m.anisotropy = 4
    return m
  }
  const shared = { vertexColors: true, side: T.DoubleSide }
  function rock(id) {
    const arm = map('arm' + id, false)
    const amount = id === '04' ? 1.55 : 1
    const stone = {
      ...shared,
      map: map('stone' + id),
      normalMap: map('relief' + id, false),
      normalScale: new T.Vector2(0.78, 0.78),
      aoMap: arm,
      aoMapIntensity: 0.86,
      displacementMap: map('depth' + id, false),
      displacementScale: amount,
      displacementBias: -amount * 0.57
    }
    return software
      ? new T.MeshLambertMaterial(stone)
      : new T.MeshStandardMaterial({ ...stone, roughnessMap: arm })
  }
  const sandstone = map('ashlar')
  const block = software ? null : map('ashlar-arm', false)
  // Rome uses the stonework and groves, with its own river and houses.
  // Leave the cliffs, foam and fishing village out of its loading queue.
  const crag = coast && rock('04'),
    fault = coast && rock('01')
  const islet = coast && fault.clone()
  const marineLight = 0x6b869a
  if (islet) {
    islet.fog = false
    islet.emissive.setHex(marineLight)
  }
  const foliage = map('groves', true, false)
  const canopy = map('canopy', false, false)
  const shadow = (opacity, color) =>
    new T.MeshBasicMaterial({
      ...shared,
      map: canopy,
      // Tree shadows overlap on the road, but most of each stamp is
      // clear. Test after tinting to preserve the soft penumbra.
      alphaTest: 1 / 16384,
      transparent: true,
      opacity,
      color,
      depthWrite: false,
      forceSinglePass: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    })
  return {
    crag,
    fault,
    islet,
    surf: coast && new T.MeshBasicMaterial({
      ...shared,
      map: map('surf'),
      transparent: true,
      opacity: 0.79,
      depthWrite: false,
      forceSinglePass: true
    }),
    ashlar: software
      ? new T.MeshLambertMaterial({ ...shared, map: sandstone })
      : new T.MeshStandardMaterial({
          ...shared,
          map: sandstone,
          normalMap: map('ashlar-normal', false),
          normalScale: new T.Vector2(0.71, 0.71),
          roughnessMap: block,
          roughness: 0.95,
          aoMap: block,
          aoMapIntensity: 0.71
        }),
    masonry: software
      ? new T.MeshLambertMaterial({ ...shared, map: map('wall') })
      : new T.MeshStandardMaterial({
          ...shared,
          map: map('wall'),
          normalMap: map('brick', false),
          normalScale: new T.Vector2(0.59, 0.59),
          roughness: 0.93
        }),
    grass: new T.MeshLambertMaterial({ ...shared, map: map('turf') }),
    pearl: software
      ? new T.MeshLambertMaterial({ ...shared })
      : new T.MeshStandardMaterial({ ...shared, roughness: 0.33, metalness: 0.16 }),
    glass: software
      ? new T.MeshLambertMaterial({ ...shared })
      : new T.MeshStandardMaterial({ ...shared, roughness: 0.19, metalness: 0.69 }),
    canvas: new T.MeshLambertMaterial({ ...shared, emissive: 0x43240b }),
    enamel: new T.MeshBasicMaterial({ ...shared }),
    trim: new T.MeshLambertMaterial({ ...shared }),
    bark: new T.MeshLambertMaterial({ ...shared, map: map(bark) }),
    roof: new T.MeshLambertMaterial({ ...shared, map: map('roof') }),
    walls: coast && new T.MeshLambertMaterial({ ...shared, map: map('villaggio', true, false), alphaTest: 0.39 }),
    leaf: leafEdges(new T.MeshBasicMaterial({ ...shared, map: foliage, alphaTest: 0.5 })),
    isletLeaf: coast && new T.MeshLambertMaterial({
      ...shared,
      map: foliage,
      alphaTest: 0.36,
      fog: false,
      emissive: marineLight
    }),
    shade: shadow(0.61, 0x0a1021),
    ground: shadow(0.87, 0x10111e)
  }
}
