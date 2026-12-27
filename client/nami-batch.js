import * as T from 'three'
import { harborMaps } from './nami-paint.js'

export const tau = Math.PI * 2
const { sin, cos } = Math

export function seeded(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

// Every frame's +z faces the viewer. Yaw follows track.sample().heading.
export function frame([x, y, z], heading = 0) {
  const c = cos(heading), s = sin(heading)
  return (u, v, w) => [x + u * c - w * s, y + v, z + u * s + w * c]
}

export function at(track, s, offset = 0, height = 0, route = 0) {
  const p = track.sample(s, offset, route)
  return [p.x, p.y + height, p.z]
}

// Test the actual road and both detours, including their local tangents.
// A point-sampled rectangle dilated by the half-width also protects corners.
export function clearance(track) {
  const line = []
  for (let s = 0; s < track.length; s++) {
    const main = track.sample(s)
    line.push([main.x,main.z,10.1])
    const cut = track.branch(s)
    if(cut) {
      const point = track.sample(s, 0, cut.route)
      line.push([point.x,point.z,4.25])
    }
  }
  return ([x, , z], w, d, heading = 0, margin = 0) => {
    const c = cos(heading), s = sin(heading)
    for (const [u,v,r] of line) {
      const dx = u-x, dz = v-z
      if (Math.abs(dx) > w + d + r + margin || Math.abs(dz) > w + d + r + margin) continue
      const a = Math.max(0,Math.abs(dx*c+dz*s) - w * .5)
      const b = Math.max(0,Math.abs(dz*c-dx*s) - d * .5)
      if (a*a+b*b < (r+margin)**2) return false
    }
    return true
  }
}

const white = 0xffffff
const full = [0,0,1,1]

// Render welded districts, splitting only where a whole area is likely to
// disappear behind the camera. No per-lamp lights, materials or draw calls.
export function shipyard(group) {
  const sheets = harborMaps()
  const base = { vertexColors:true, side:T.DoubleSide }
  const lit = (map, options) => new T.MeshBasicMaterial({ ...base, map, ...options })
  const wash = (map) => lit(map, {
    transparent:true, depthWrite:false, blending:T.AdditiveBlending, forceSinglePass:true
  })
  const materials = {
    steel:new T.MeshStandardMaterial({...base,map:sheets.grain,metalness:.34,roughness:.51}),
    cargo:new T.MeshStandardMaterial({...base,map:sheets.cargo,emissiveMap:sheets.cargo,emissive:0xffffff,emissiveIntensity:.36,metalness:.26,roughness:.59}),
    flat:lit(null), city:lit(sheets.city), signs:lit(sheets.signs), shop:lit(sheets.shop),
    flare:wash(sheets.flare), reflection:wash(sheets.reflection)
  }
  const waves = []
  for(let i=0;i<4;i++) {
    const m = lit(null)
    materials['pulse'+i] = m
    waves.push(m)
  }
  const paint = new T.Color()
  const buckets=new Map()
  let district='Bay'
  function zone(name){district=name}
  function face(points, rgb, finish='steel', uv=full, shade=1, intensity=1) {
    const key= (finish==='steel'||finish==='flat'||finish==='city'? district+' ':'')+finish
    let data=buckets.get(key)
    if(!data){
      data={ pos:[], color:[], tex:[], index:[], finish }
      buckets.set(key,data)
    }
    const {pos,color,tex,index}=data
    const i=pos.length/3
    paint.set(rgb).multiplyScalar(intensity)
    for(let j=0;j<points.length;j++){
      const k=(j===0||j===1)?shade:1
      const p=points[j]
      pos.push(p[0],p[1],p[2])
      color.push(paint.r*k,paint.g*k,paint.b*k)
      tex.push(uv[j===0||j===3?0:2], uv[j<2?1:3])
      if(j>=2)index.push(i,i+j-1,i+j)
    }
  }
  // The ring is clockwise from above in x/z space. Faces have separate
  // normals and slightly darker bottom edges to suggest contact shadows.
  function join(a,b,color,finish,shade=1,cap=false,light=1){
    const n=a.length
    for(let i=0;i<n;i++){
      const j=(i+1)%n
      face([a[j],a[i],b[i],b[j]],color,finish,full,shade,light)
    }
    if(cap){
      face(a,color,finish,full,1,light*.53)
      face(b.slice().reverse(),color,finish,full,1,light)
    }
  }
  function box(p,w,h,d,color,heading=0,finish='steel',light=1){
    const f=frame(p,heading), x=w/2,z=d/2
    const ring=y=>[f(-x,y,-z),f(x,y,-z),f(x,y,z),f(-x,y,z)]
    join(ring(-h/2),ring(h/2),color,finish,finish==='steel'?.72:1,true,light)
  }
  function drum(p,r,h,top,color,sides=12,finish='steel',light=1){
    const ring=(y,r)=>Array.from({length:sides},(_,i)=>[p[0]+cos(i*tau/sides)*r,p[1]+y,p[2]+sin(i*tau/sides)*r])
    join(ring(0,r),ring(h,top),color,finish,finish==='steel'?.61:1,true,light)
  }
  function beam(a,b,w,color,finish='steel',d=w,light=1,cap=true) {
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
    const len=Math.hypot(x,y,z)
    if(len<.0001)return
    const h=Math.hypot(x,z)
    const u=h?z/h:1,v=h?-x/h:0
    const cross=p=>{
      const pt=(l,r)=>[p[0]+l*u+r*v*y/len,p[1]+r*h/len,p[2]+l*v-r*u*y/len]
      return [pt(-w/2,-d/2),pt(w/2,-d/2),pt(w/2,d/2),pt(-w/2,d/2)]
    }
    join(cross(a),cross(b),color,finish,1,cap,light)
  }
  // Thin wire without end caps. A triangular section retains its silhouette
  // from all sides without wasting geometry on subpixel curves.
  function cable(a,b,w,color,finish='steel',light=1) {
    const x=b[0]-a[0], y=b[1]-a[1], z=b[2]-a[2]
    const len=Math.hypot(x,y,z), h=Math.hypot(x,z)
    if(len<.0001)return
    const u=h?z/h:1, v=h?-x/h:0
    const cross=p=>{
      const pt=(l,r)=>[p[0]+l*u+r*v*y/len,p[1]+r*h/len,p[2]+l*v-r*u*y/len]
      return [pt(-w*.57,-w*.33),pt(w*.57,-w*.33),pt(0,w*.66)]
    }
    join(cross(a),cross(b),color,finish,1,false,light)
  }
  function panel(p,w,h,heading,finish,uv=full,color=white,light=1,shade=1) {
    const f=frame(p,heading)
    face([f(-w/2,-h/2,0),f(w/2,-h/2,0),f(w/2,h/2,0),f(-w/2,h/2,0)],color,finish,uv,shade,light)
  }
  function halo(p,w,h,rgb,heading=0,light=1) {
    panel(p,w,h,heading,'flare',full,rgb,light)
  }
  function reflect(p,w,h,rgb,heading=0,light=1) {
    const f=frame(p,heading)
    face([f(-w/2,0,0),f(w/2,0,0),f(w/2,0,h),f(-w/2,0,h)],rgb,'reflection',full,1,light)
  }
  function finish(){
    for (const [name,b] of buckets) {
      const geometry=new T.BufferGeometry()
      geometry.setAttribute('position',new T.Float32BufferAttribute(b.pos,3))
      geometry.setAttribute('color',new T.Float32BufferAttribute(b.color,3))
      geometry.setAttribute('uv',new T.Float32BufferAttribute(b.tex,2))
      geometry.setIndex(b.index)
      geometry.computeVertexNormals()
      geometry.computeBoundingSphere()
      const mesh=new T.Mesh(geometry,materials[b.finish])
      mesh.name='Nami · '+name
      group.add(mesh)
    }
    buckets.clear()
    return function update(elapsedSeconds){
      for(let i=0;i<waves.length;i++){
        const s = .5+.5*Math.cos(elapsedSeconds*3.4-i*tau/4)
        waves[i].color.setScalar(.27+1.36*s*s)
      }
      sheets.reflection.offset.y=(elapsedSeconds*.11)%1
    }
  }
  return {zone,box,drum,join,beam,cable,face,panel,halo,reflect,finish}
}
