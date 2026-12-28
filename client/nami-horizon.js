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
    vec2 ripple=sin(vec2(sea*.43,dot(q,vec2(.142,.064)))+time*.86);
    vec2 swell=sin(ripple.yx*3.4+q*.077+time*1.58)+ripple;
    vec2 drift=smoothstep(0.,96.,-h)*swell;
    vec2 shore=vec2(.25+nearAngle*.159154943+drift.x*.00029,
      clamp(row+sea-${water}.+drift.y*.42,.5,${water + buildings - guard}.)/${sky + water + buildings}.);
    vec4 town=textureLod(pano,shore,0.);
    gl_FragColor=vec4(mix(back,town.rgb,town.a),1.);
    #include <colorspace_fragment>
  }`
