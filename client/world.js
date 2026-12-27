import * as T from 'three'
import { sample, LENGTH } from '../shared/track.js'
import { ITEMS } from '../shared/sim.js'
import { createCar } from './car.js'
import { addScenery } from './scenery.js'
import { buildCoast, texture } from './coast.js'

const PI=Math.PI, {sin,cos}=Math
const here=(mesh,p,h=0)=>mesh.position.set(p.x,p.y+h,p.z)
const signedGap=d=>d-LENGTH*Math.round(d/LENGTH)

function icon(type){
  const color=ITEMS[type].color
  const map=texture(256,256,c=>{
    c.translate(128,128)
    c.fillStyle='#0c2035'
    c.strokeStyle=color
    c.lineWidth=11
    c.shadowColor=color
    c.shadowBlur=15
    c.beginPath()
    c.moveTo(0,-106); c.lineTo(106,0); c.lineTo(0,106); c.lineTo(-106,0); c.closePath()
    c.fill(); c.stroke()
    c.shadowBlur=0
    c.fillStyle='#fff'
    c.fill(new Path2D({
      bolt:'M-9 -57 L-38 9 H-6 L-17 56 L41 -14 H9 L26 -57Z',
      turbo:'M-42 22 L0 -7 L42 22 V49 L0 22 L-42 49Z M-42 -22 L0 -51 L42 -22 V5 L0 -22 L-42 5Z',
      mine:'M-19 -27 L-8 -54 L5 -28 L35 -38 L28 -10 L57 6 L27 15 L28 46 L0 30 L-24 50 L-27 18 L-56 12 L-33 -9 L-43 -37Z',
      shield:'M-38 -32 L0 -50 L38 -32 Q39 24 0 51 Q-39 24 -38 -32 M-25 -23 Q-23 13 0 34 V-35Z'
    }[type]))
  })
  return new T.SpriteMaterial({map,transparent:true,depthWrite:false})
}

function makeCar(c,detailed) {
  const {color,power,chassis,aero,finishStyle,livery}=c
  const model=createCar(color,detailed,power,chassis,aero,finishStyle,livery)
  model.traverse(o=>{ if(o.isMesh && !o.material.transparent) o.castShadow=true })
  return model
}

export function createWorld(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(50,1,.12,720)
  const sun=new T.DirectionalLight(0xfff7e8,2.18)
  scene.add(new T.HemisphereLight(0xeeffff,0xd0bfaa,1.65),sun,sun.target)
  sun.castShadow=true
  sun.shadow.mapSize.set(1024,1024)
  Object.assign(sun.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:4,far:120})
  sun.shadow.normalBias=.035
  sun.shadow.bias=-.00025
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.enabled=true
  const time=buildCoast(scene)
  addScenery(scene)
  const game=new T.Group()
  scene.add(game)

  let scale=1
  function resize(){
    const w=innerWidth,h=innerHeight
    camera.aspect=w/h
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.65,Math.sqrt(2450000/(w*h)))*scale)
    renderer.setSize(w,h,false)
  }
  resize()
  window.addEventListener('resize',resize)
  const focus=new T.Vector3()
  const shapes=Object.fromEntries(Object.keys(ITEMS).map(type=>[type,icon(type)]))
  const ring=new T.TorusGeometry(.95,.07,5,32)
  const rings=Object.fromEntries(Object.entries(ITEMS).map(([k,v])=>[k,new T.MeshBasicMaterial({color:v.color})]))
  const bubble=new T.SphereGeometry(1,24,16)
  const shield=new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:`varying float edge;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        edge=1.-abs(dot(normalize(-v.xyz),normalize(normalMatrix*normal)));
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`varying float edge;
      void main(){gl_FragColor=vec4(.08,.82,1.,.065+pow(edge,2.));}`
  })
  let showcase, orbit=0, cars=[], pickups=[], labels=[], nitro=0, jolt=0
  let count=0, budget=0
  function customize(driver) {
    if(showcase){ scene.remove(showcase); showcase.userData.dispose() }
    showcase=makeCar(driver,true)
    scene.add(showcase)
  }
  const props=[]
  const ball=new T.IcosahedronGeometry(.6,1)
  const shots=[new T.MeshBasicMaterial({color:'#ff321c'}),new T.MeshBasicMaterial({color:'#ae39ff'})]
  const tagLayer=document.getElementById('tags')
  function setup(race,id) {
    game.clear()
    tagLayer.replaceChildren()
    for(const car of cars) car.userData.dispose()
    labels=[]
    cars=race.cars.map(c=>{
      const model=makeCar(c,c.id===id)
      const field=new T.Mesh(bubble,shield)
      field.scale.set(1.6,1.45,2.8)
      field.position.y=.77
      model.add(field)
      model.userData.field=field
      const label=document.createElement('span')
      label.textContent=c.name
      label.style.setProperty('--paint',c.color)
      tagLayer.append(label)
      labels.push(label)
      game.add(model)
      return model
    })
    pickups=race.pickups.map(p=>{
      const container=new T.Group()
      here(container,sample(p.s,p.x))
      const sprite=new T.Sprite(shapes[p.type])
      sprite.scale.setScalar(3.1)
      const halo=new T.Mesh(ring,rings[p.type])
      halo.rotation.x=PI/2
      halo.position.y=.13
      container.add(sprite,halo)
      game.add(container)
      return container
    })
    props.length=0
    nitro=0
  }

  function garage(t,dt,editing) {
    const narrow=camera.aspect<.98
    game.visible=false
    showcase.visible=true
    const s=-56
    const p=sample(s,0)
    here(showcase,p,.03)
    const a=orbit+.83+.055*sin(t*.26)
    showcase.rotation.set(p.pitch,-p.heading,0,'YXZ')
    showcase.userData.update(dt,0,0,false,false)
    const dist=(editing?8.35:7.65)*Math.max(1,1.53/camera.aspect)
    const d=dist/(narrow?1.33:1)
    camera.position.set(p.x+sin(a)*d,p.y+(editing?2.35:1.85)+.09*sin(t*.5),p.z+cos(a)*d)
    camera.fov=38
    camera.lookAt(p.x,p.y+.73,p.z)
    camera.setViewOffset(innerWidth,innerHeight,narrow ? 0 : -.17*innerWidth,
      innerHeight*(narrow?(editing?.235:.03):-.06),innerWidth,innerHeight)
    focus.set(p.x,p.y,p.z)
  }

  function chase(c,dt,t) {
    nitro += ((c.boosting?1:0)-nitro)*(1-Math.exp(-dt*8))
    jolt=Math.max(jolt-dt,0)
    const h=c.lift||0
    const narrow=camera.aspect<1.15
    camera.clearViewOffset()
    camera.fov=(narrow?68:51)+c.v*.052+nitro*6
    const p=sample(c.s,c.x)
    const u=sample(c.s+8,c.x*.8)
    const back=(narrow?8.6:7.25)+nitro*.36
    const angle=p.heading+Math.max(-.09,Math.min(.09,p.curvature*3.7))
    const shake=jolt*.11
    camera.position.set(p.x-sin(angle)*back+c.steer*.14+shake*sin(t*87),
      p.y+3.01-back*p.pitch+.72*h+shake*cos(t*76),p.z+cos(angle)*back)
    const ahead=sample(c.s+15,c.x*.74)
    camera.lookAt(u.x,p.y+.36+(ahead.y-p.y)*.57+.5*h,u.z)
    camera.rotateZ(c.steer*(c.drifting?.032:.011))
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    focus.set(u.x,u.y,u.z)
  }

  const temp=new T.Vector3()
  function drive(race,me,t,dt){
    game.visible=true
    showcase.visible=false
    chase(me,dt,t)
    const occupied=[]
    for(let i=0;i<cars.length;i++){
      const c=race.cars[i], model=cars[i], label=labels[i]
      const gap=signedGap(c.s-me.s)
      const mine=me.id===c.id
      label.hidden=true
      model.visible=gap>-5.2 && gap<210
      if(!model.visible) continue
      const p=sample(c.s,c.x)
      here(model,p,.035+c.lift)
      const slip=c.steer*(c.drifting?.31:.106)*Math.min(c.v/18,1)
      model.rotation.set(p.pitch+c.tilt,-p.heading-slip,c.steer*.024,'YXZ')
      model.userData.update(dt,c.v,c.steer,c.boosting,c.braking)
      model.userData.field.visible=c.shield>0
      model.userData.shadow.visible=c.lift<.3
      if(!mine && gap>1 && gap<56) {
        temp.copy(model.position)
        temp.y+=2.05
        temp.project(camera)
        const x=(temp.x+1)*innerWidth*.5, y=(1-temp.y)*innerHeight*.5-22
        if(temp.z>1 || y<55 || occupied.some(o=>Math.abs(o.x-x)<83 && Math.abs(o.y-y)<27)) continue
        occupied.push({x,y})
        label.hidden=false
        label.style.transform='translate('+x+'px,'+y+'px) translateX(-50%)'
        label.style.opacity=Math.min(1,(56-gap)/14)
      }
    }
    for(const p of race.pickups) {
      const obj=pickups[p.id]
      const d=signedGap(p.s-me.s)
      obj.visible=d>0 && d<170 && !p.cooldown
      obj.children[0].scale.setScalar(Math.min(3.1,(d+7)*Math.tan(camera.fov*PI/360)*.27))
      obj.children[0].position.y=1.6+sin(t*3+p.id)*.16
    }
    for(let i=0; i<Math.max(props.length,race.projectiles.length); i++){
      const shot=race.projectiles[i]
      if(!props[i]){
        const mesh=new T.Mesh(ball,shots[0])
        const halo=new T.Mesh(ring,rings.mine)
        mesh.add(halo)
        props.push(mesh)
        game.add(mesh)
      }
      const mesh=props[i]
      mesh.visible=!!shot
      if(!shot)continue
      const p=sample(shot.s,shot.x), bolt=shot.type==='bolt'
      here(mesh,p,bolt?.93:.48)
      mesh.material=shots[bolt?0:1]
      mesh.scale.set(1,bolt?.85:.57,bolt?2.12:1)
      mesh.rotation.y=-p.heading
      mesh.children[0].material=rings[shot.type]
      mesh.children[0].rotation.x=bolt?t*5:PI*.5
    }
  }

  function render(dt,race,me,editing=false) {
    time.value+=dt
    if(race) drive(race,me,time.value,dt)
    else garage(time.value,dt,editing)
    sun.target.position.copy(focus)
    sun.position.set(focus.x-28,focus.y+48,focus.z+26)
    renderer.render(scene,camera)
    // Adapt the GPU workload on sustained slow frames, keeping the HUD native.
    budget+=Math.min(dt,.1)
    if(++count===50){
      const target=budget>1.45 ? -.125 : budget<.91 ? .0625 : 0
      const next=Math.max(.6,Math.min(1,scale+target))
      if(next!==scale) { scale=next; resize() }
      renderer.shadowMap.enabled=scale>.7
      count=budget=0
    }
  }
  return {customize,setup,render,rotate(delta){orbit=delta==null?0:orbit+delta},
    shake(){jolt=.48}, stats:renderer.info}
}
