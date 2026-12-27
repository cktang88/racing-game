import * as T from 'three'
import { ribbons } from './ribbons.js'
import { signs } from './signs.js'
import { buildDeck, roadFeatures } from './road-furniture.js'

function horizon(scene, track) {
  const night = track.id === 'nami',
    desert = track.id === 'caldera'
  const pano = new T.TextureLoader().load('/' + (night ? 'nami' : desert ? 'caldera' : 'amalfi') + '.webp')
  pano.colorSpace = T.SRGBColorSpace
  pano.mapping = T.EquirectangularReflectionMapping
  scene.environment = pano
  scene.environmentIntensity = night ? 1.4 : desert ? 1 : 0.8
  const time = { value: 0 }
  const sky = new T.Mesh(
    new T.SphereGeometry(800, 48, 20),
    new T.ShaderMaterial({
      name: 'sky',
      uniforms: {
        pano: { value: pano },
        time,
        sea: { value: desert ? 0 : 1 },
        offset: { value: desert ? 0.49 : 0.469 }
      },
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `
    varying vec3 dir;
    void main() {
      dir = position;
      gl_Position = projectionMatrix * vec4(mat3(viewMatrix)*position,1.);
      gl_Position.z = gl_Position.w;
    }`,
      fragmentShader: `
    uniform sampler2D pano;
    uniform float time,sea,offset;
    varying vec3 dir;
    void main() {
      vec3 d=normalize(dir);
      float a=atan(d.x,-d.z);
      vec2 uv=vec2(fract(a*.31831+.945),offset+asin(clamp(d.y,-1.,1.))*.81);
      float water=sea*smoothstep(.0,.16,-d.y);
      vec2 swell=sin(vec2(uv.y*570.,uv.x*110.)+time*.92);
      uv+=water*.00095*(swell+sin(swell.yx*8.+uv*490.+time*1.7));
      // Crossfade the ends of the panorama, including its mip derivative.
      vec2 base=vec2(uv.x*.94,clamp(uv.y,0.,1.));
      vec3 c=mix(textureLod(pano,base+vec2(.94,0.),0.).rgb,
                 textureLod(pano,base,0.).rgb,smoothstep(0.,.06,base.x));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
    })
  )
  sky.frustumCulled = false
  sky.renderOrder = 5
  scene.add(sky)
  scene.fog = new T.FogExp2(
    night ? '#303d61' : desert ? '#f2b384' : '#d5edfc',
    night ? 0.00455 : desert ? 0.0031 : 0.00445
  )
  return time
}

export function buildCourse(group, light, track) {
  const time = horizon(group, track)
  const { strip, flush } = ribbons(group, track)
  buildDeck(track, strip, light)
  signs(group, track, strip)
  roadFeatures(track, strip)
  flush()
  return time
}
