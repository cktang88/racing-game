// One atlas, two depth layers. The sky is fixed in world space. The
// foreground runs around a cylinder centred on the bay with a real
// waterline at Y=0 and space below for the reflected skyline.
export const NAMI_LENS = {
  radius: 1560,
  centerZ: 155,
  headroom: 456,
  falloff: 188,
  zenith: 0.68,
  water: 288,
  buildings: 480,
  // Stop two starter texels below the sky. Bilinear filtering across
  // the transparent edge would draw a false horizon on high views.
  guard: 16,
  sky: 768
}

const { radius, centerZ, headroom, falloff, zenith, water, buildings, guard, sky } = NAMI_LENS

// Duplicate the ray intersection in nami-horizon-nodes for WebGPU. The
// stored RGB outside the cutout is undefined after compression.
export const bayShader = `
  uniform sampler2D pano;
  uniform sampler2D waves;
  uniform float time;
  varying vec3 dir;
  void main(){
    vec3 d=normalize(dir);
    float len=max(.0001,length(d.xz));
    vec2 ray=d.xz/len;
    vec2 p=cameraPosition.xz-vec2(0.,${centerZ}.);
    float crossRay=dot(p,vec2(ray.y,-ray.x));
    float distance=sqrt(max(0.,${radius * radius}.-crossRay*crossRay))-dot(ray,p);
    vec2 q=p+ray*distance;
    float h=cameraPosition.y+d.y*distance/len;
    float farAngle=atan(d.x,-d.z);
    float nearAngle=atan(q.x,-q.y);
    float above=asin(clamp(d.y,-1.,1.));
    vec2 uv=vec2(.25+farAngle*.159154943,
      (${water + buildings}.+clamp(above*${sky / zenith},.5,${sky - 0.5}))/${sky + water + buildings}.);
    vec3 back=textureLod(pano,uv,0.).rgb;
    back=mix(back,vec3(.002,.004,.017),smoothstep(.5,1.,above));
    float row=${water}.+max(0.,h)*${buildings / headroom};
    float sea=${water * falloff}./(${falloff}.-min(h,0.));
    vec2 shore=vec2(.25+nearAngle*.159154943,
      clamp(row+sea-${water}.,.5,${water + buildings - guard}.)/${sky + water + buildings}.);
    vec4 town=textureLod(pano,shore,0.);
    vec3 color=mix(back,town.rgb,town.a);
    float pixel=length(dFdy(d));
    if (h<0. && d.y<-.001) {
      // A sheltered roadstead. Reflected harbour swell crosses short
      // wind ripples. Project each frequency onto the actual water plane
      // and filter its footprint before looking up the skyline.
      float down=-d.y;
      float range=cameraPosition.y/down;
      vec2 hit=cameraPosition.xz+d.xz*range;
      float lod=log2(max(1.,128.*pixel*range*inversesqrt(max(.035,down))));
      vec2 wind=vec2(.8,.6), across=vec2(-.6,.8);
      vec2 local=vec2(dot(hit,wind),dot(hit,across));
      vec3 swell=textureLod(waves,(local-vec2(3.16,.18)*time)/64.,lod-6.).rgb;
      vec2 bar=hit+(swell.rg-.5)*1.13;
      vec3 chop=textureLod(waves,(bar-vec2(1.54,-.34)*time)/16.,lod-4.).rgb;
      vec2 wake=local+(chop.rg-.5)*.31;
      vec3 fine=textureLod(waves,(wake-vec2(.73,.12)*time)/4.,lod-2.).rgb;
      vec3 grain=textureLod(waves,(bar.yx+(fine.rg-.5)*.18-vec2(.43,-.06)*time)/2.,lod-1.).rgb;
      vec2 slope=.081*(swell.rg-.5)+.129*(fine.rg-.5);
      vec2 tilt=wind*slope.x+across*slope.y+.09*(chop.rg-.5)+.147*(grain.gr-.5);
      vec3 normal=normalize(vec3(tilt.x,1.,tilt.y));
      vec3 bounce=reflect(d,normal);
      // Follow the reflected ray from this wave to the cylindrical
      // skyline. The open patches above the roofs return the night sky.
      float horizontal=max(.0001,length(bounce.xz));
      vec2 facing=bounce.xz/horizontal;
      vec2 origin=hit-vec2(0.,${centerZ}.);
      float lateral=dot(origin,vec2(facing.y,-facing.x));
      float radiusHit=sqrt(max(0.,${radius * radius}.-lateral*lateral))-dot(facing,origin);
      vec2 bank=origin+facing*radiusHit;
      float wall=clamp(${water}.+bounce.y*radiusHit*${buildings / headroom}/horizontal,${water}.,${water + buildings - guard}.);
      vec4 windows=textureLod(pano,vec2(.25+atan(bank.x,-bank.y)*.159154943,wall/${sky + water + buildings}.),0.);
      float rim=pow(1.-clamp(-dot(d,normal),0.,1.),4.);
      float light=.06+.55*swell.b+.48*chop.b+.46*fine.b+.42*grain.b;
      float gleam=smoothstep(.004,.111,dot(tilt,ray)+.092*(fine.b-.5)+.051*(chop.r-.5));
      vec3 blue=vec3(.0022,.0075,.015)*light+vec3(.025,.050,.066)*gleam;
      vec3 mirror=mix(back,windows.rgb,windows.a);
      vec3 water=blue+mirror*(.055+.38*rim);
      color=mix(color,water,smoothstep(0.,65.,-h)*(1.-smoothstep(280.,810.,range)));
    }
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
  }`
