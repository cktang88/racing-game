import { warmEffects } from './warm-grid.js'
import {
  BufferGeometry,
  BufferAttribute,
  DepthTexture,
  HalfFloatType,
  Matrix4,
  Mesh,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  UnsignedByteType,
  UnsignedIntType,
  Vector2,
  WebGLRenderTarget
} from 'three'

// An overloaded race can drop the shadow pass while the car is moving.
// Changing the light layout here would synchronously relink the road,
// car and scenery shaders. Keep their already-warm layout for this draw.
// Every vertex projects outside the shadow square so both PCF filters
// return full visibility before sampling the previous map.
const outside = new Matrix4().makeScale(0, 0, 0).setPosition(2, 2, 2)
function drawWithoutSunMap(renderer, scene, view, sun) {
  const map = renderer.shadowMap
  const { enabled, autoUpdate, needsUpdate } = map
  const casting = sun.castShadow
  const projection = sun.shadow.matrix
  try {
    sun.castShadow = map.enabled = true
    map.autoUpdate = map.needsUpdate = false
    sun.shadow.matrix = outside
    renderer.render(scene, view)
  } finally {
    sun.shadow.matrix = projection
    sun.castShadow = casting
    map.enabled = enabled
    map.autoUpdate = autoUpdate
    map.needsUpdate = needsUpdate
  }
}

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0., 1.);
  }`

const common = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D frame, zBuffer;
  uniform vec4 frustum;
  uniform vec3 light;
  uniform vec2 pixel, range;
  uniform float night, desert, focusLimit;
  float linearDepth(vec2 uv) {
    float z = texture2D(zBuffer,uv).r;
    return (range.x * range.y) / (range.y + z * (range.x - range.y));
  }
  vec3 positionAt(vec2 uv, float depth) {
    return vec3(uv * frustum.xy + frustum.zw, -1.) * depth;
  }
  float luma(vec3 c) { return dot(c, vec3(0.24, 0.65, 0.11)); }
  vec3 radiance(vec2 uv) { return texture2D(frame, uv).rgb; }
`

// A single half-resolution pass packs wide-area incident light, shafts,
// and visibility. Discontinuities beyond the sampling radius never cast
// occlusion. The nearer of either neighbour gives a stable surface normal
// at rail and rear-wing silhouettes.
const lighting =
  common +
  /* glsl */ `
  // A half-resolution pixel straddles four full-resolution texels. Always
  // reconstruct at the depth texel centre, including the off-axis taps.
  // Otherwise a steeply receding plane gives alternating occlusion bands.
  vec2 snapToDepth(vec2 uv){ return (floor(uv/pixel)+0.5)*pixel; }
  vec3 neighbour(vec2 center, vec2 d, float z) {
    float a=linearDepth(center+d), b=linearDepth(center-d);
    return abs(a-z)<abs(b-z)? positionAt(center+d,a)-positionAt(center,z)
                            : positionAt(center,z)-positionAt(center-d,b);
  }
  float obscurance() {
    vec2 center=snapToDepth(vUv);
    float z=linearDepth(center);
    if (z>85.) return 1.;
    vec3 p=positionAt(center,z);
    vec3 n=normalize(cross(neighbour(center,vec2(pixel.x,0.),z),neighbour(center,vec2(0.,pixel.y),z)));
    vec2 radius=min(vec2(.095), .89/(z*frustum.xy));
    vec2 direction=vec2(.574,.819);
    float occ=0.;
    for(int i=0;i<10;i++) {
      vec2 uv=snapToDepth(center+radius*direction*(.086+.091*float(i)));
      vec3 delta=positionAt(uv,linearDepth(uv))-p;
      float d2 = dot(delta,delta);
      float cosine=(dot(n,delta)-.022)*inversesqrt(d2+.0001);
      occ += max(cosine-.08,0.) * max(0.,1.-d2*.95);
      direction=mat2(-.737,.675,-.675,-.737)*direction;
    }
    return 1.-min(.61,occ*.235)*(1.-smoothstep(32.,85.,z));
  }
  void main(){
    vec3 glow=vec3(0.);
    vec2 ray=(light.xy-vUv)*.034;
    float scatter=0.;
    vec2 d=vec2(.98,.20);
    for(int i=0; i<10;i++){
      vec2 uv=vUv+pixel*d*(float(i)*2.14+1.);
      vec3 c=radiance(uv);
      glow+=min(c,vec3(5.))*smoothstep(mix(.73,.35,night),1.25,max(max(c.r,c.g),c.b));
      if(light.z>.29){
        vec2 sampleAt=vUv+ray*float(i);
        vec2 edge=abs(sampleAt-.5);
        if(max(edge.x,edge.y)<.5)
          scatter+=step(.99996,texture2D(zBuffer,sampleAt).r)*(1.-float(i)*.056);
      }
      d=mat2(-.737,.675,-.675,-.737)*d;
    }
    float dist=length((vUv-light.xy)*vec2(pixel.y/pixel.x,1.));
    glow=glow*.1 + (vec3(1.0,.67,.35)*light.z*scatter) * (.042/(.10+dist*dist));
    gl_FragColor=vec4(glow,obscurance());
  }`

const composite =
  common +
  /* glsl */ `
  uniform sampler2D illumination;
  uniform float shutter;
  uniform vec4 scatter;
  uniform vec2 vanishing;
  uniform mat4 carFromView;
  uniform mat4 rivalFromView[7];
  uniform vec4 devices[3];
  uniform vec4 hubs[4], spin[4];

  vec3 antialias(vec3 center);
  // The foreground lock is tested in vehicle metres using the scene's real
  // depth. Asphalt beside the doors retains its motion, including in a drift.
  vec3 expose(vec3 original, float depth) {
    if(shutter<.01||depth>96.) return antialias(original);
    vec3 position=positionAt(vUv,depth);
    vec3 p=(carFromView*vec4(position,1.)).xyz;
    // Feather the lock above the contact patch. A hard bounding box clips
    // road grain and mud into a rectangle under the rear axle.
    float body = (1.-smoothstep(1.40,1.66,abs(p.x))) * (1.-smoothstep(2.67,2.99,abs(p.z)))
               * smoothstep(-.012,.086,p.y) * (1.-smoothstep(2.38,2.60,p.y));
    if(body>.999) return antialias(original);
    float speed=shutter*(1.-body);
    for(int i=0;i<7;i++){
      // The camera pans with the pack. Restrict the stronger roadside
      // exposure to pixels outside each rival, even during opposite lock.
      vec4 q=rivalFromView[i]*vec4(position,1.);
      float rim=max(abs(q.x)/1.31,max(abs(q.y-1.24)/1.16,abs(q.z)/2.62));
      float follow=1.-smoothstep(.99,1.073,rim);
      speed=mix(speed,min(speed,min(.0078*depth,.24*q.w*shutter)),follow);
    }
    for(int i=0;i<3;i++){
      vec3 d=devices[i].xyz-position;
      float r=devices[i].w;
      speed*=mix(.14,1.,smoothstep(.54*r*r,1.22*r*r+.0001,dot(d,d)));
    }
    // Shorten the exposure on the racing line while keeping the rushing
    // scenery at the periphery. A small unblurred fraction holds aggregate.
    float lane=smoothstep(.075,.5,abs(vUv.x-.5));
    float road=(1.-smoothstep(.09,.42,abs(p.y)))*(1.-smoothstep(12.,22.,depth));
    float cap=mix(mix(.023,.078,lane),mix(.009,.018,lane),road);
    vec2 delta=(vUv-vanishing)*min(cap,speed/max(3.5,depth));
    #ifndef LIGHTWEIGHT
    // A spoke rotates in the plane normal to its axle. Project its
    // instantaneous tangent through the same lens as the vehicle. Only
    // affect the face of the rim, keeping arches and livery in focus.
    if(depth<25.5){
      for(int i=0;i<4;i++){
        vec3 d=position-hubs[i].xyz;
        float r=hubs[i].w;
        if(dot(d,d)<r*r*.82){
          float off=dot(d,spin[i].xyz);
          float radial=dot(d,d)-off*off;
          float k=(1.-smoothstep(.49*r*r,.72*r*r+.00001,radial))*
                  (1.-smoothstep(.052,.112,abs(off)));
          vec3 turn=cross(spin[i].xyz,d)*spin[i].w;
          delta+=k*(turn.xy+position.xy*turn.z/depth)/(depth*frustum.xy);
        }
      }
    }
    #endif
    vec2 travel=delta/pixel;
    float distance2=dot(travel,travel);
    if(distance2<1.) return antialias(original);
    #ifdef LIGHTWEIGHT
      return (antialias(original)+radiance(vUv+delta*.37)+radiance(vUv-delta*.37))/3.;
    #else
      // Reuse the four diagonal edge reads as four more shutter samples
      // on fast ground. A regular line of 13 taps keeps tiny stones from
      // repeating as a row of bright dots.
      vec3 sum;
      if(distance2>144.) {
        sum=original;
        for(int i=1;i<=6;i++){
          vec2 tap=delta*(.080*float(i));
          sum+=radiance(vUv+tap)+radiance(vUv-tap);
        }
        sum/=13.;
      } else {
        original=antialias(original);
        sum=original;
        for(int i=1;i<=3;i++){
          vec2 tap=delta*(.149*float(i));
          sum+=radiance(vUv+tap)+radiance(vUv-tap);
        }
        sum/=7.;
      }
      return mix(original,sum,mix(.75+.25*lane,.68+.125*lane,road));
    #endif
  }
  vec3 antialias(vec3 center) {
    // Prefer a short edge-aligned reconstruction on the exposed surface.
    vec2 p=pixel*.62;
    vec3 nw=radiance(vUv+vec2(-p.x,p.y)), ne=radiance(vUv+p);
    vec3 sw=radiance(vUv-p), se=radiance(vUv+vec2(p.x,-p.y));
    vec4 b=sqrt(max(vec4(luma(nw),luma(ne),luma(sw),luma(se)),vec4(0.)));
    float lo=min(min(b.x,b.y),min(b.z,b.w)), hi=max(max(b.x,b.y),max(b.z,b.w));
    if(hi-lo<max(.059,hi*.16))return center;
    vec2 across=vec2(b.y+b.w-b.x-b.z,b.x+b.y-b.z-b.w);
    vec2 along=vec2(-across.y,across.x);
    along*=pixel/(.07+max(abs(along.x),abs(along.y)));
    return center*.46+.27*(radiance(vUv-along*.77)+radiance(vUv+along*.77));
  }
  // Keep the paint and the floor under the tyres tack sharp. Beyond the
  // far side of the vehicle, open the circle of confusion with distance.
  vec3 background(vec3 base,float depth) {
    if(focusLimit <= 0. || depth <= focusLimit) return base;
    float weight = smoothstep(0.,.36,1.-focusLimit/depth);
    vec2 spread = pixel * weight * clamp(.004/pixel.y,1.85,5.25);
    vec3 sum=base;
    float mass=1.;
    for(int i=0;i<12;i++) {
      float a=float(i)*2.4;
      vec2 p=vUv+vec2(cos(a),sin(a))*sqrt((float(i)+.5)/12.)*spread;
      float w=smoothstep(focusLimit-.14,focusLimit+.31,linearDepth(p));
      sum+=w*radiance(p);
      mass+=w;
    }
    return mix(base,sum/mass*vec3(.76,.79,.84),weight);
  }
  // Additional forward scatter on the geometry alone. The panorama already
  // contains its own solar disc and aureole. Fade into that at the far plane.
  vec3 atmosphere(vec3 c,float depth){
    if(scatter.w==0. || depth<18. || depth>=range.y*.96) return c;
    float mu=max(0.,dot(normalize(positionAt(vUv,1.)),scatter.xyz));
    float phase=mu*mu;
    phase*=phase;
    float path=smoothstep(18.,245.,depth)*(1.-smoothstep(.65,.96,depth/range.y));
    vec3 air=mix(vec3(.14,.235,.38),vec3(.93,.68,.41),phase);
    return mix(c,air,scatter.w*path*(.44+.56*phase));
  }
  // Match film-nodes.js. Use the daylight profile only outdoors.
  float daylight() { return (1.-night) * step(focusLimit,0.); }
  vec3 develop(vec3 c) {
    vec2 radius=vUv-.5;
    float v=dot(radius,radius), sunlit=daylight();
    c*=1.-.84*v*v-.22*v;
    vec3 balance=mix(vec3(1.015,1.01,1.037),vec3(.966,1.,1.09),desert);
    // White balance the sky fill and hold some headroom for sunlit stone.
    vec3 x=max(c,vec3(0.))*balance*(1.07+night*.04-.17*sunlit);
    vec3 film=x*(2.51*x+.055)/(x*(2.43*x+.63)+.16);
    // A small crosstalk in the highlights lets clearcoat and lamps
    // approach white gradually without clipping individual channels.
    float y=luma(film);
    float colourWeight=1.047-night*.145-sunlit*(.135+.1*smoothstep(.49,.97,y));
    vec3 colour=mix(vec3(y),film,colourWeight);
    vec3 toe=mix(vec3(.003,.005,.012),vec3(.0016,.0023,.0034),sunlit+night);
    return max(colour+toe*(1.-smoothstep(.015,.14,y)),vec3(0.));
  }
  void main() {
    float depth=linearDepth(vUv);
    vec3 original=radiance(vUv);
    #ifdef RACE_FAST
      // Combine edge filtering and shutter integration in two bilinear
      // taps. The centred car and distant pack get a subpixel footprint.
      // Further out on the shoulders it follows the vanishing point.
      vec2 away=vUv-vanishing;
      float spread=smoothstep(.14,.47,abs(away.x));
      float nearField=1.-smoothstep(6.,24.,depth);
      vec2 offset=pixel*vec2(.36,.34)+away*spread*nearField*shutter*.023;
      vec3 base=.42*original+.29*(radiance(vUv+offset)+radiance(vUv-offset));
    #else
      vec3 base=background(expose(original,depth),depth);
    #endif
    #ifndef LIGHTWEIGHT
      vec4 vis=texture2D(illumination,vUv);
      vec2 p=pixel*3.;
      vec4 spread=texture2D(illumination,vUv+p)+texture2D(illumination,vUv-p)
                 +texture2D(illumination,vUv+vec2(p.x,-p.y))+texture2D(illumination,vUv+vec2(-p.x,p.y));
      vec3 glare=(spread.rgb*.18+vis.rgb*.28);
      float occlusion=mix(vis.a,spread.a*.25,.35);
      base=base*mix(occlusion,1.,smoothstep(.56,1.1,luma(base)))+glare*(.132+night*.07-.067*daylight());
    #endif
    gl_FragColor=vec4(develop(atmosphere(base,depth)),1.);
    // Both the display and the optional still buffer expect sRGB values.
    gl_FragColor=sRGBTransferOETF(gl_FragColor);
  }`

// Edge-adaptive upsampling from AMD FidelityFX Super Resolution 1 (EASU).
// Copyright (c) 2021 Advanced Micro Devices, Inc. MIT licence, see
// public/third-party.txt. Twelve taps find the local edge and stretch a
// clamped Lanczos kernel along it. Even areas keep one bilinear tap.
export const upscale = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D frame;
  uniform vec2 extent;
  float luma(vec3 c) { return dot(c,vec3(.5,1.,.5)); }
  void edge(inout vec2 dir,inout float len,float w,float a,float b,float c,float d,float e) {
    vec2 across=vec2(d-b,e-a);
    vec2 peak=max(abs(vec2(d-c,e-c)),abs(vec2(c-b,c-a)));
    vec2 s=clamp(abs(across)/max(peak,vec2(1./65536.)),0.,1.);
    dir+=across*w;
    len+=dot(s,s)*w;
  }
  void tap(inout vec4 sum,vec2 offset,vec2 dir,vec2 size,float lobe,float limit,vec3 c) {
    vec2 v=vec2(dot(offset,dir),dot(offset,vec2(-dir.y,dir.x)))*size;
    float d=min(dot(v,v),limit);
    float b=.4*d-1., a=lobe*d-1.;
    float w=(1.5625*b*b-.5625)*a*a;
    sum+=vec4(c*w,w);
  }
  vec3 at(ivec2 p) { return texelFetch(frame,clamp(p,ivec2(0),ivec2(extent)-1),0).rgb; }
  void main() {
    vec2 pp=vUv*extent-.5, base=floor(pp), q=pp-base;
    ivec2 p=ivec2(base);
    vec3 f=at(p), g=at(p+ivec2(1,0)), j=at(p+ivec2(0,1)), k=at(p+ivec2(1,1));
    vec3 lo=min(min(f,g),min(j,k)), hi=max(max(f,g),max(j,k));
    float fl=luma(f), gl=luma(g), jl=luma(j), kl=luma(k);
    vec3 smoothed=mix(mix(f,g,q.x),mix(j,k,q.x),q.y);
    if(luma(hi-lo)<.03) { gl_FragColor=vec4(smoothed,1.); return; }
    vec3 b=at(p+ivec2(0,-1)), c=at(p+ivec2(1,-1)), e=at(p+ivec2(-1,0)), h=at(p+ivec2(2,0));
    vec3 i=at(p+ivec2(-1,1)), l=at(p+ivec2(2,1)), n=at(p+ivec2(0,2)), o=at(p+ivec2(1,2));
    vec2 dir=vec2(0.);
    float len=0.;
    edge(dir,len,(1.-q.x)*(1.-q.y),luma(b),luma(e),fl,gl,jl);
    edge(dir,len,q.x*(1.-q.y),luma(c),fl,gl,luma(h),kl);
    edge(dir,len,(1.-q.x)*q.y,fl,luma(i),jl,kl,luma(n));
    edge(dir,len,q.x*q.y,gl,jl,kl,luma(l),luma(o));
    float power=dot(dir,dir);
    dir=power<1./32768. ? vec2(1.,0.) : dir*inversesqrt(power);
    len*=.5;
    len*=len;
    float stretch=1./max(abs(dir.x),abs(dir.y));
    vec2 size=vec2(1.+(stretch-1.)*len,1.-.5*len);
    float lobe=.5-.29*len, limit=1./lobe;
    vec4 sum=vec4(0.);
    tap(sum,vec2(0.,-1.)-q,dir,size,lobe,limit,b);
    tap(sum,vec2(1.,-1.)-q,dir,size,lobe,limit,c);
    tap(sum,vec2(-1.,0.)-q,dir,size,lobe,limit,e);
    tap(sum,-q,dir,size,lobe,limit,f);
    tap(sum,vec2(1.,0.)-q,dir,size,lobe,limit,g);
    tap(sum,vec2(2.,0.)-q,dir,size,lobe,limit,h);
    tap(sum,vec2(-1.,1.)-q,dir,size,lobe,limit,i);
    tap(sum,vec2(0.,1.)-q,dir,size,lobe,limit,j);
    tap(sum,vec2(1.,1.)-q,dir,size,lobe,limit,k);
    tap(sum,vec2(2.,1.)-q,dir,size,lobe,limit,l);
    tap(sum,vec2(0.,2.)-q,dir,size,lobe,limit,n);
    tap(sum,vec2(1.,2.)-q,dir,size,lobe,limit,o);
    gl_FragColor=vec4(clamp(sum.rgb/sum.w,lo,hi),1.);
  }`

// No MSAA on the window framebuffer. It only receives a single full-screen
// triangle. Shared depth and HDR colour stay on the GPU throughout the pass.
export function createFilm(renderer, software) {
  const hdr =
    renderer.extensions.has('EXT_color_buffer_float') ||
    renderer.extensions.has('EXT_color_buffer_half_float')
  const type = hdr ? HalfFloatType : UnsignedByteType
  const target = new WebGLRenderTarget(1, 1, {
    type,
    samples: software ? 0 : Math.min(2, renderer.capabilities.maxSamples),
    depthTexture: new DepthTexture(1, 1, UnsignedIntType)
  })
  const light = software ? null : new WebGLRenderTarget(1, 1, { type, depthBuffer: false })
  const info = renderer.info
  info.autoReset = false
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const mesh = new BufferGeometry()
  mesh.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
  const uniforms = {
    frame: { value: target.texture },
    zBuffer: { value: target.depthTexture },
    illumination: { value: null },
    frustum: { value: null },
    light: { value: null },
    range: { value: null },
    pixel: { value: new Vector2() },
    rivalFromView: { value: null },
    devices: { value: null },
    hubs: { value: null },
    spin: { value: null },
    carFromView: { value: null },
    vanishing: { value: null },
    shutter: { value: 0 },
    scatter: { value: null },
    focusLimit: { value: 0 },
    night: { value: 0 },
    desert: { value: 0 }
  }
  const makePass = (fragmentShader, defines = {}) => {
    const material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      depthTest: false,
      depthWrite: false,
      defines
    })
    const scene = new Scene()
    const triangle = new Mesh(mesh, material)
    triangle.frustumCulled = false
    scene.add(triangle)
    return scene
  }
  const high = light ? makePass(composite) : null,
    low = makePass(composite, { LIGHTWEIGHT: 1 }),
    fast = makePass(composite, { LIGHTWEIGHT: 1, RACE_FAST: 1 }),
    incident = light ? makePass(lighting) : null
  // The developed picture is already display-encoded. The grid can
  // compile the upscaler with a 1 × 1 target before it needs full storage.
  let small, enlarge
  function upscaler() {
    if (enlarge) return
    small = new WebGLRenderTarget(1, 1, { depthBuffer: false })
    enlarge = makePass(upscale)
    enlarge.children[0].material.uniforms = {
      frame: { value: small.texture },
      extent: { value: new Vector2() }
    }
  }
  const size = new Vector2()
  let fallbackReady = false
  // Three selects programs synchronously before waiting for the driver.
  // Use the grid's HDR target and shadows, even if a preview is still up.
  render.compile = async (scene, view, sun, shadows, options = {}) => {
    const { parallel = true, worker, adaptive, mattePanel, report } = options
    const previous = renderer.getRenderTarget()
    const enabled = renderer.shadowMap.enabled
    const casting = sun.castShadow
    const spares = new Set()
    try {
      report?.('Compiling shaders')
      // An Adaptive grid can start at native resolution, then switch
      // to the upscaler. WebGL keys the composite by output colour space,
      // so drawing to the small target needs its own program.
      if (!software && adaptive) {
        upscaler()
        renderer.setRenderTarget(null)
        renderer.compile(enlarge, camera)
        if (!fallbackReady) renderer.compile(fast, camera)
        renderer.setRenderTarget(small)
        renderer.compile(fast, camera)
        if (shadows) renderer.compile(high, camera)
      }
      renderer.setRenderTarget(target)
      sun.castShadow = renderer.shadowMap.enabled = shadows
      // compile traverses hidden children, but not detached close rivals
      // and wreckage. Attach each unique spare only for program selection.
      scene.traverse?.(object => {
        const list = object.userData.spares
        if (list) for (const spare of list) if (spare && !spare.parent) spares.add(spare)
      })
      for (const spare of spares) scene.add(spare)
      if (mattePanel) renderer.compile(mattePanel, view, scene)
      // Workers poll all programs in warmShaders between loading slices.
      if (parallel && !worker) return renderer.compileAsync(scene, view)
      renderer.compile(scene, view)
    } finally {
      for (const spare of spares) scene.remove(spare)
      sun.castShadow = casting
      renderer.shadowMap.enabled = enabled
      renderer.setRenderTarget(previous)
    }
  }
  render.prepareEffects = (scene, view, linked, report) => warmEffects(renderer, target, scene, view, linked, report)
  return render
  function render(scene, view, lens, scale, output = null, racing = false, warmSun = null, fraction = 1) {
    info.reset()
    renderer.getDrawingBufferSize(size)
    const shrink = fraction < 1 && !output
    if (shrink) size.multiplyScalar(fraction).round()
    // Multisampled floating-point colour and depth both need a resolve
    // before the shutter can sample them. Auto already filters diagonal
    // edges in the composite. Keep the extra samples for Ultra and stills.
    const samples = software || racing ? 0 : Math.min(2, renderer.capabilities.maxSamples)
    if (target.samples !== samples) {
      target.dispose()
      target.samples = samples
    }
    const wide = light && scale > 0.69
    target.setSize(Math.max(1, size.x), Math.max(1, size.y))
    if (wide) light.setSize(Math.max(1, Math.ceil(size.x / 2)), Math.max(1, Math.ceil(size.y / 2)))
    renderer.setRenderTarget(target)
    // The projected car shadows and fast composite first appear on a
    // downgrade. Prepare each program once with its actual render target.
    const prepare = !fallbackReady && warmSun && renderer.shadowMap.enabled
    if (prepare) {
      const outline = scene.getObjectByName('Road sun silhouettes')
      if (outline) renderer.compile(outline, view, scene)
    }
    if (warmSun && !renderer.shadowMap.enabled && warmSun.shadow.map)
      drawWithoutSunMap(renderer, scene, view, warmSun)
    else renderer.render(scene, view)
    uniforms.pixel.value.set(1 / target.width, 1 / target.height)
    uniforms.frustum.value = lens.projection
    for (const key of [
      'rivalFromView',
      'devices',
      'hubs',
      'spin',
      'range',
      'light',
      'focusLimit',
      'night',
      'desert',
      'carFromView',
      'shutter',
      'scatter',
      'vanishing'
    ])
      uniforms[key].value = lens[key]
    if (wide) {
      uniforms.illumination.value = null
      renderer.setRenderTarget(light)
      renderer.render(incident, camera)
      uniforms.illumination.value = light.texture
    }
    if (shrink) {
      upscaler()
      small.setSize(target.width, target.height)
    }
    renderer.setRenderTarget(shrink ? small : output)
    if (prepare) {
      renderer.compile(fast, camera)
      fallbackReady = true
    }
    renderer.render(wide ? high : racing ? fast : low, camera)
    if (shrink) {
      enlarge.children[0].material.uniforms.extent.value.set(small.width, small.height)
      renderer.setRenderTarget(null)
      renderer.render(enlarge, camera)
    }
  }
}
