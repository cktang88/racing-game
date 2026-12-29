import { courseKit } from './course-kit.js'
import { finishBuild } from './build-steps.js'
import { skyMap } from './sky-map.js'
import { bayShader } from './nami-horizon.js'
import * as T from 'three'
import { LIDO_SUN, SPIRE_SUN, CALDERA_SUN, LIDO_LENS, CALDERA_LENS, INLAND_STRIP } from './daylight.js'
import { courseTextures } from './textures.js'
import { ribbons } from './ribbons.js'
import { signSteps } from './signs.js'
import { buildDeckSteps, roadFeatureSteps } from './road-furniture.js'

function horizon(scene, track) {
  const sunset = track.id === 'spire'
  const id = sunset ? 'spire' : courseKit(track.id)
  const night = id === 'nami',
    desert = id === 'caldera'
  const coast = id === 'lido'
  const loader = courseTextures(scene)
  const time = { value: 0 }
  const pano = skyMap(scene, loader, id, sunset ? '/spire/sunset.webp' : coast ? '/lido/sky.webp' : '/' + id + '.webp')
  pano.colorSpace = T.SRGBColorSpace
  pano.wrapS = T.RepeatWrapping
  pano.minFilter = T.LinearFilter
  pano.generateMipmaps = false
  scene.horizon = pano
  const env = loader.load(coast ? '/lido/sky-env.webp' : '/light/' + id + '-sky.webp')
  env.colorSpace = T.SRGBColorSpace
  env.mapping = T.EquirectangularReflectionMapping
  scene.environment = env
  scene.environmentIntensity = night ? 1.14 : desert ? 1.26 : sunset ? 1.08 : track.id === 'lido' ? 1.2 : 1.04
  const sun = new T.Vector3().fromArray(sunset ? SPIRE_SUN : desert ? CALDERA_SUN : LIDO_SUN).normalize()
  const lens = desert ? CALDERA_LENS : LIDO_LENS
  // The coastal chart contains buildings up to v=0.32. Use only its
  // cloud layer above the inland ridge in both graphics backends.
  const vale = track.id === 'vale'
  const inland = vale || track.id === 'delta'
  const haze = inland ? new T.FogExp2(vale ? '#939ea9' : '#9aa9b2', vale ? 0.00247 : 0.00245) : null
  const ranges = inland ? loader.load(vale ? '/vale/ranges.webp' : '/rome/ranges.webp') : null
  if (ranges) {
    ranges.colorSpace = T.SRGBColorSpace
    ranges.wrapS = T.RepeatWrapping
    ranges.minFilter = T.LinearFilter
    ranges.generateMipmaps = false
  }
  const { width, height, horizon: base } = INLAND_STRIP
  const sky = new T.Mesh(
    new T.SphereGeometry(800, 48, 20),
    new T.ShaderMaterial({
      name: 'sky',
      uniforms: {
        pano: { value: pano },
        time,
        sunset: { value: sunset ? 1 : 0 },
        ranges: { value: ranges },
        strip: { value: new T.Vector2(width / (2 * Math.PI * height), base / height) },
        basin: { value: haze?.color },
        sea: { value: desert || inland ? 0 : 1 },
        offset: { value: sunset ? 0 : inland ? 0.335 : lens.offset },
        elevation: { value: sunset ? 2 / Math.PI : inland ? (1 - 0.335) * 2 / Math.PI : lens.elevation },
        azimuth: { value: lens.azimuth },
        rotation: { value: lens.rotation },
        sun: { value: sun },
        day: { value: night ? 0 : 1 }
      },
      side: T.BackSide,
      defines: inland ? { INLAND: 1 } : {},
      depthWrite: false,
      vertexShader: `
    varying vec3 dir;
    void main() {
      dir = position;
      gl_Position = projectionMatrix * vec4(mat3(viewMatrix)*position,1.);
      gl_Position.z = gl_Position.w;
    }`,
      fragmentShader: night
        ? bayShader
        : `
    uniform sampler2D pano;
    uniform float time,sunset,sea,offset,day,elevation,azimuth,rotation;
    #ifdef INLAND
      uniform sampler2D ranges;
      uniform vec2 strip;
      uniform vec3 basin;
    #endif
    uniform vec3 sun;
    varying vec3 dir;
    void main() {
      vec3 d=normalize(dir);
      float a=atan(d.x,-d.z);
      float h=asin(clamp(d.y,-1.,1.));
      vec2 uv=vec2(fract(a*azimuth+rotation),offset+h*elevation);
      float water=sea*smoothstep(.0,.16,-d.y);
      vec2 swell=sin(vec2(uv.y*570.,uv.x*110.)+time*.92);
      uv+=water*.00095*(swell+sin(swell.yx*8.+uv*490.+time*1.7));
      vec3 c=textureLod(pano,uv,0.).rgb*1.64;
      if(day>.5){
        // Push the distant shore through a warm marine layer.
        float glare=max(0.,dot(sun,d));
        float coast=1.-smoothstep(.02,.46,d.y);
        float air=mix(.055,.323,coast)*mix(.72,1.,sea);
        vec3 mist=mix(vec3(.33,.49,.62),vec3(.74,.54,.32),pow(glare,3.));
        // The exposed coast lies inside the panorama's existing marine layer.
        // Keep the dark ridge silhouette at grazing angles when facing away
        // from the sun, retaining the bright haze toward the light.
        if(sea>.5 && sunset<.5){
          float ridge=coast*(1.-glare*glare);
          air*=1.-.62*ridge;
          c*=1.-.24*ridge;
        }
        c=mix(c*vec3(.96,.91,.85),mist,air);
        vec3 warmth=vec3(1.,.69,.36);
        c+=warmth*(.115*pow(glare,6.)+.39*pow(glare,44.)+1.24*pow(glare,480.)+18.*pow(glare,12000.));
        if(sunset>.5){
          warmth=vec3(1.,.51,.18);
          c=textureLod(pano,uv,0.).rgb*1.23;
          c+=warmth*(.17*pow(glare,11.)+.62*pow(glare,128.)+1.3*pow(glare,1500.)+10.*smoothstep(.99977,.99988,glare));
        }
        #ifdef INLAND
          // One complete range, with alpha coverage at the crest. Clouds
          // stay continuous above every summit and saddle.
          vec4 ridge=textureLod(ranges,vec2(uv.x,h*strip.x+strip.y),0.);
          c=mix(mist*1.24,c,.42+.58*smoothstep(.04,.32,h));
          c=mix(c,ridge.rgb,ridge.a);
          c=mix(basin,c,smoothstep(-.053,.055,h));
        #endif
        if(sea>.5&&d.y<0.){
          // Intersect the water plane. Break the sun path into flecks with
          // two swell scales and preserve parallax as the car moves.
          vec2 p=cameraPosition.xz-cameraPosition.y*d.xz/min(${sunset ? '-.009' : '-.026'},d.y);
          ${sunset ? 'p+=sin(p.yx*vec2(.089,.071)+time*.27)*2.1;' : ''}
          vec2 swell=sin(p*vec2(.331,.606)+time*.85);
          vec2 normal=swell*.027+.044*sin(p.yx*1.44+swell*1.85+time*1.2)+.016*sin(p*5.4+time*2.2);
          if(sunset>.5) normal*=mix(.15,1.,smoothstep(.0,.27,-d.y));
          vec3 wave=normalize(vec3(normal.x,1.,normal.y));
          float spec=max(0.,dot(reflect(d,wave),sun));
          float rim=pow(1.-clamp(-dot(wave,d),0.,1.),5.);
          vec3 surface=mix(vec3(.009,.08,.117),c*vec3(.79,.86,.91),.21+.56*rim);
          if(sunset>.5){
            // Short waves scatter the reflected cloud bank. Keep the
            // bright sun path independent of the darker open water.
            vec2 reflection=vec2(uv.x+.014*normal.x,abs(uv.y-.23*normal.y));
            surface=mix(vec3(.012,.082,.143),textureLod(pano,reflection,0.).rgb,.068+.214*rim);
          }
          surface+=warmth*(.31*pow(spec,66.)+3.8*pow(spec,680.));
          c=mix(c,surface,sunset>.5?smoothstep(0.,.026,-d.y):smoothstep(.012,.105,-d.y));
        }
      }
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
    })
  )
  sky.frustumCulled = false
  sky.renderOrder = 5
  scene.add(sky)
  scene.fog = new T.FogExp2(
    night ? '#252f46' : desert ? '#a9b1ba' : '#849aac',
    night ? 0.00435 : desert ? 0.00252 : 0.00308
  )
  if (track.id === 'spire') scene.fog = new T.FogExp2('#858692', 0.00174)
  if (haze) scene.fog = haze
  return time
}

export function buildCourse(group, light, track) {
  return finishBuild(buildCourseSteps(group, light, track))
}

export function* buildCourseSteps(group, light, track) {
  const time = horizon(group, track)
  const { strip, flushSteps } = ribbons(group, track)
  const loader = courseTextures(group)
  yield
  const pavement = yield* buildDeckSteps(track, strip, light, loader)
  yield
  yield* signSteps(group, track)
  yield
  yield* roadFeatureSteps(track, strip, group, light, loader, pavement)
  yield
  yield* flushSteps()
  return time
}
