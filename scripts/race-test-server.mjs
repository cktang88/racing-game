import { createServer } from 'vite'

// Only replace the GPU surface in these fast input and timing checks.
// Production scenes, textures and presentation are covered separately.
export const raceTestServer = probe =>
  createServer({
    configFile: false,
    logLevel: 'error',
    server: { host: '127.0.0.1', port: 0, hmr: false },
    plugins: [
      {
        name: 'race-test',
        enforce: 'pre',
        load(id) {
          if (id.endsWith('/client/graphics.js')) return 'export async function graphics(){return null}'
          if (id.endsWith('/client/world.js'))
            return `export function createWorld() {
        return { customize(){}, select(){}, rotate(){}, setup(){}, configure(){}, event(){}, shake(){},
          impact(){},fullView(){},inspect(){},zoom(){},rewind(){},stale(){return false}, drawComplete(){return true}, render(){return true} }
      }`
        },
        transform(src, id) {
          if (id.endsWith('/client/main.js')) return src + '\n' + probe
        }
      }
    ]
  })
