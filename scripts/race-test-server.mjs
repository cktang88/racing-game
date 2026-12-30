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
          if (id.endsWith('/client/open-renderer.js'))
            return `export async function openRenderer() {
        return { customize(car){ this.select(car.track) }, select(track){ this.track = track },
          setup(race){ this.select(race.track) }, rotate(){}, configure(){}, event(){}, shake(){},
          impact(){},fullView(){},inspect(){},zoom(){},rewind(){},stale:false, loadingStatus(){return ['Starting', 4]},
          drawComplete(){return true}, render(){return true} }
      }`
        },
        transform(src, id) {
          if (id.endsWith('/client/main.js')) return src + '\n' + probe
        }
      }
    ]
  })
