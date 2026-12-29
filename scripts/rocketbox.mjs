// Offline inputs shared by the head and gallery bakes. The source GLBs live
// in meridian-2050/public/people. Production loads only the baked assets.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

export const cast = [
  'Male_Adult_04',
  'Male_Adult_07',
  'Male_Adult_12',
  'Male_Adult_14',
  'Male_Adult_18',
  'Female_Adult_07',
  'Female_Adult_09',
  'Female_Adult_14'
]

export async function rocketbox(directory, file) {
  const bytes = await readFile(join(directory, file + '.glb'))
  const end = 20 + bytes.readUInt32LE(12)
  const json = JSON.parse(bytes.subarray(20, end))
  const binary = bytes.subarray(end + 8)
  const images = {}
  for (const image of json.images ?? []) {
    const { byteOffset = 0, byteLength } = json.bufferViews[image.bufferView]
    images[image.name] = binary.subarray(byteOffset, byteOffset + byteLength)
  }
  // Keep each material's original name so the bakes can select the skin,
  // opacity and cloth sections. The raw WebPs are used separately. Removing
  // texture bindings also lets GLTFLoader run without a DOM or image decoder.
  if (json.materials) {
    json.materials = json.materials.map(({ name }) => ({ name }))
    delete json.images
    delete json.textures
    for (const key of ['extensionsUsed', 'extensionsRequired'])
      json[key] = json[key].filter(ext => ext !== 'EXT_texture_webp')
    const header = Buffer.from(JSON.stringify(json))
    if (header.length > end - 20) throw new Error('Rocketbox metadata overflow in ' + file)
    header.copy(bytes, 20)
    bytes.fill(' ', 20 + header.length, end)
  }
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene, animations } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    ''
  )
  scene.updateMatrixWorld(true)
  return { scene, animations, images }
}
