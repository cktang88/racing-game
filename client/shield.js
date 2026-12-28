import * as T from 'three'

export function shieldFactory(bubble = new T.SphereGeometry(1, 24, 16)) {
  const shield = new T.ShaderMaterial({
    name: 'shield',
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 skin;
      varying vec3 eye, surface;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        eye = -v.xyz;
        surface = normalMatrix*normal;
        skin = uv;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `varying vec2 skin;
      varying vec3 eye, surface;
      void main(){
        float edge=1.-abs(dot(normalize(eye),normalize(surface)));
        vec2 cell=vec2(1.,1.7320508);
        vec2 p=skin*vec2(22.,8.)/cell;
        vec2 a=(fract(p)-.5)*cell;
        vec2 b=(fract(p+.5)-.5)*cell;
        vec2 q=abs(dot(a,a)<dot(b,b)?a:b);
        float d=max(q.x,dot(q,vec2(.5,.8660254)));
        float grid=smoothstep(.451,.493,d)*smoothstep(.08,.36,min(skin.y,1.-skin.y));
        float rim=pow(edge,4.5);
        vec3 glass=mix(vec3(.02,.48,1.),vec3(.37,1.,.82),skin.y);
        float strength=.004+.68*rim+(.025+.24*grid)*edge+.021*grid;
        gl_FragColor=vec4(glass,strength);
      }`
  })
  return function addShield(model) {
    const field = new T.Mesh(bubble, shield)
    field.scale.set(1.6, 1.45, 2.8)
    field.position.y = 0.77
    model.add(field)
    model.userData.field = field
  }
}
