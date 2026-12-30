import { materialReference, texture } from 'three/tsl'

// One filtered texel supplies occlusion, roughness and optionally metalness.
export function surfaceNodes(material) {
  const scan = texture(material.aoMap).toVar()
  material.roughnessNode = scan.g.mul(materialReference('roughness', 'float'))
  material.aoNode = scan.r.sub(1).mul(materialReference('aoMapIntensity', 'float')).add(1)
  if (material.metalnessMap === material.aoMap)
    material.metalnessNode = scan.b.mul(materialReference('metalness', 'float'))
}
