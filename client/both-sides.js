import { Mesh } from 'three'

// A party of people moves between both sides of the road by mirroring its
// mesh. Every flip makes WebGPU switch shader pipelines, and Three drops a
// pipeline once nothing uses it, so it would be built again each time.
// These two stand-ins are only drawn in the warm-up and keep both alive.
export function bothSides(people) {
  return [1, -1].map(side => {
    const mesh = new Mesh(people.geometry, people.material)
    mesh.scale.x = side
    mesh.castShadow = people.castShadow
    mesh.receiveShadow = people.receiveShadow
    return mesh
  })
}
