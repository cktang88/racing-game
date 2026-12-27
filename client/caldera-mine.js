import { randomSource } from './caldera-materials.js'

const ash=0x303238, steel=0x56656a, ochre=0xe99132, red=0xb4462b, iron=0x633b30, cream=0xf9e0ab
const {sin,cos,PI,hypot} = Math

// Rectangular sections for mine timbers, steel trusses and bridge bents.
// The same profile works in world space between two points on a curve.
function beam(mesh,a,b,width,depth,color) {
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
  const h=hypot(dx,dz), len=hypot(dx,dy,dz)
  const c=h?dx/h:1,s=h?dz/h:0
  const u=[s*width/2,0,-c*width/2]
  const v=[-c*dy*depth/(2*len),h*depth/(2*len),-s*dy*depth/(2*len)]
  function ends(p){
    const corner=(x,y)=>[p[0]+u[0]*x+v[0]*y,p[1]+u[1]*x+v[1]*y,p[2]+u[2]*x+v[2]*y]
    return [corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1)]
  }
  const start=ends(a),end=ends(b)
  for(let j=0;j<4;j++){
    const k=(j+1)%4
    mesh.face([start[j],end[j],end[k],start[k]],color,j===0?.57:j===2?1:.86)
  }
  mesh.face(start,color)
  mesh.face(end.reverse(),color)
}

function plate(mesh,place,slot,x,y,z,w,h) {
  const top=1-slot*.25-.002,bottom=top-.246
  mesh.face([place(x-w/2,y-h/2,z),place(x+w/2,y-h/2,z),place(x+w/2,y+h/2,z),place(x-w/2,y+h/2,z)],
    0xffffff,1,[.003,bottom,.997,bottom,.997,top,.003,top])
}

function foundation(here,ground,x,z=0){
  const [u,y,v]=here(x,0,z)
  return ground(u,v)-y-1.5
}

function trusses({track,frame,spans,batch,ground}){
  const courses=[...spans.map(([a,b])=>[a-23,b+23,0]),[1108,1179,2]]
  for(const [start,end,route] of courses){
    const width=route?2.55:7.5
    for(let s=start;s<end;s+=15){
      const p=track.sample(s,0,route), here=frame(p)
      const m=batch('hardware',p.x,p.z)
      const next=frame(track.sample(Math.min(s+15,end),0,route))
      const color=route?ochre:iron
      beam(m,here(-width,-1.6),here(width,-1.6),1.58,1.36,steel)
      for(const side of [-1,1]){
        const x=side*width
        const foot=Math.min(-11.5,foundation(here,ground,x*.78))
        beam(m,here(x*.78,foot),here(x*.78,-1.12),1.35,1.25,0xb98a67)
        beam(m,here(x*.78,-10),here(x,-2),.54,.7,color)
        beam(m,here(x,-1.03),next(x,-1.03),.54,.62,ash)
        beam(m,here(x,-3.5),next(x,-3.5),.4,.5,color)
        beam(m,here(x,-1.25),next(x,-3.45),.25,.3,color)
        beam(m,here(x,-3.45),next(x,-1.25),.25,.3,color)
      }
      beam(m,here(-width*.78,-11),here(width*.78,-11),.63,.7,iron)
      beam(m,here(-width*.78,-10.8),here(width*.78,-2),.51,.4,iron)
    }
  }
}

// The mine follows the tighter, lower line. Separate rows are used for the
// excavation and the daylight face so the roof and portals close the shell.
function adit({track,frame,batch}){
  const start=308,end=392
  const cut=track.cuts[0]
  const pos=s=>frame(cut.point(s,0))
  const m=batch('hardware',85,-280,true),rock=batch('rock',85,-280,true)
  const lamps=batch('bulbs'),sign=batch('print'),glow=batch('glow')
  const haloUV=[0,0,1,0,1,1,0,1]
  const rand=randomSource(216)
  const opening=[[-5.85,-5],[-5.85,1.3],[-6.1,4.65],[-5.98,8],[-5.8,10.9],[-4,12.1],[-1.5,12.8],[2,12.8],[4.4,12.2],[5.8,11],[6.1,8],[6.25,5],[5.99,2],[5.8,-5]]
  let inside,outside
  for(let s=start;s<=end;s+=2) {
    const t=(s-start)/(end-start),height=sin(t*PI)
    const hf=pos(s)
    const roof=16+7*height+2*sin(t*PI*4)+1.3*rand()
    const lo=-7.28-4.48*height
    const shell=[[lo,-8],[lo,3],[lo-.33,6],[lo,9],[lo+.33,15],[lo+.91,roof+1],[lo+3,roof+1.3],[1,roof+2],[8,roof+2.3],[14,roof+3],[22,roof+2],[27,roof-3],[31,roof-7],[35,-8]]
    const bore=[],skin=[]
    for(let i=0;i<opening.length;i++){
      const [x,y]=opening[i]
      const [x1,y1]=shell[i]
      const daylight=Math.max(0,1-Math.min(s-start,end-s)/16)
      const lamp=Math.max(0,cos((s-start)*PI/4))
      const power=lamp*(y>4&&y<6?.87:y<10?.12:.32)
      const light=.105+.44*daylight+.059*rand()+power
      const insideTint=power>.15?0xff9960:daylight>.1?0xb37c67:0x726674
      bore.push(rock.vertex(hf(x+(rand()-.5)*.44,y+rand()*.37),insideTint,light,s/10,i*.26))
      const tint=i===3?0xfbaf71:i<3?0xcb7645:0xe69759
      skin.push(rock.vertex(hf(x1+rand()*.65,y1),tint,.76+rand()*.23,s/13,i*.34))
    }
    if(s===start||s===end){
      // Fan a front wall from the arch to the exposed rim, preserving the
      // stone's horizontal bedding on the broad face of the portal.
      const rim=[],jamb=[]
      for(let i=0;i<opening.length;i++){
        for(const [a,b] of [[bore,jamb],[skin,rim]]){
          const j=a[i]*3
          const p=rock.positions.slice(j,j+3)
          b.push(rock.vertex(p,0xe7945b,b===rim?.94:.64,p[2]/14,p[1]/10))
        }
      }
      rock.join(rim,jamb)
    }
    if(inside){
      rock.join(inside,bore)
      rock.join(skin,outside)
    }
    inside=bore
    outside=skin
  }
  for(let s=start;s<=end;s+=4){
    const here=pos(s),next=pos(s+4)
    const portal = s===start||s===end
    for(const side of [-1,1]){
      const sideBeam=(x,y,u,v,width,color)=>beam(m,here(side*x,y),here(side*u,v),width,width,color)
      if(portal||s%8===4){
        sideBeam(5.08,-2,5.08,10.8,portal?.68:.42,portal?ochre:0x392d30)
        sideBeam(5,8.8,3.5,10.8,.35,portal?ash:0x44353b)
        sideBeam(5.08,-1.2,5.08,1.53,.71,ash)
        sideBeam(5.08,1.56,5.08,1.76,.72,ochre)
        beam(m,here(side*4.98,4.78,-.34),here(side*4.98,4.78,.41),.79,.62,ash)
        beam(m,here(side*4.82,5.12,-.47),here(side*4.82,5.12,.5),.97,.12,0x7b563b)
        beam(lamps,here(side*4.53,4.81,-.35),here(side*4.53,4.81,.35),.14,.35,0xffefd2)
        for(const z of [-.23,0,.23])beam(m,here(side*4.43,4.58,z),here(side*4.43,5.06,z),.038,.046,ash)
        // One angled quad per lamp adds a soft pool of light without an
        // array of real-time shadow casters down the inside of the tunnel.
        const corner=(a,b)=>here(side*(4.36+a*.9),4.8+1.47*b,-.43-a*1.1)
        glow.face([corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1)],0xffaf4e,1.47,haloUV)
      }
      if(s<end){
        for(const [y,r,color] of [[2.06,.15,0xad6025],[2.38,.14,ash],[8.7,.12,ash],[9,.19,steel]]){
          beam(m,here(side*4.7,y),next(side*4.7,y),r,r,color)
        }
        beam(m,here(side*4.54,1.11),next(side*4.54,1.11),.17,.27,ash)
        beam(lamps,here(side*4.43,1.12),next(side*4.43,1.12),.07,.084,0xffa628)
        sideBeam(4.62,1.82,4.62,2.61,.12,ash)
        if(!portal)beam(lamps,here(side*4.59,2.41,-.54),here(side*4.59,2.41,.54),.055,.06,0x75e5d7)
        for(const y of [1.95,2.51])sideBeam(4.67,y,5.91,y,.14,0x42353a)
        beam(m,here(side*3.15,11.1),next(side*3.15,11.1),.25,.3,ash)
      }
    }
    if(portal||s%8===4){
      beam(m,here(-5.52,10.97),here(5.52,10.97),.85,.59,portal?ochre:ash)
      beam(lamps,here(-2.25,10.58),here(2.25,10.58),.24,.13,0xffe2b2)
      glow.face([here(-3.4,10.22,-.49),here(3.4,10.22,-.49),here(3.4,11.07,-.49),here(-3.4,11.07,-.49)],0xffb479,1.35,haloUV)
    }
    if(portal){
      const front=s===start?-1:1
      beam(m,here(-6.5,12.2,front*.68),here(6.5,12.2,front*.68),.54,3.06,ash)
      plate(sign,here,0,0,12.21,front,12.54,2.92)
      for(const side of [-1,1]){
        plate(sign,here,3,side*5.1,3.55,front*.37,.62,2.2)
        beam(m,here(side*4.8,13.9),here(side*4.8,13.9,front*1.51),.17,.17,steel)
        beam(lamps,here(side*4.8-.53,13.9,front*1.56),here(side*4.8+.53,13.9,front*1.56),.35,.31,0xffeaad)
      }
    }
  }
}

export function addMineworks(context){
  adit(context)
  trusses(context)
  headframe(context)
  telegraph(context)
  return railway(context)
}

// Gilahina-style battered bents, with a separate deep girder for the
// roadway span. A continuous ore train disappears inside both abutments.
function railway({track,frame,batch,mesa,train,cars,ground}){
  const station=953, p=track.sample(station)
  const here=frame(p),m=batch('hardware',p.x,p.z,true)
  const sign=batch('print'),lights=batch('bulbs')
  const deck=18
  const girder=(a,b,w,h,c)=>beam(m,here(...a),here(...b),w,h,c)
  for(const side of [-1,1]){
    const [x,y,z]=here(side*77,0)
    mesa(x,z,35,43,y+44,p.heading)
    for(let k=0;k<4;k++){
      const x=side*(16+14*k)
      for(const face of [-1,1]){
        const u=face*2.05
        const foot=Math.min(-12,foundation(here,ground,x,face*4.4))
        girder([x-1.1,foot,face*4.4],[x-.27,deck-1.85,u],.65,.73,iron)
        girder([x+1.1,foot,face*4.4],[x+.27,deck-1.85,u],.65,.73,iron)
        for(let j=0;j<4;j++){
          const h=15-6*j, v=face*(2.1+j*.43)
          girder([x-1.4,h,v],[x+1.4,h,v],.28,.37,steel)
          girder([x,h,v],[x,h-6,-v-face*.43],.28,.31,iron)
          if(k<3){
            girder([x,h,v],[x+14*side,h,v],.42,.43,iron)
            girder([x,h,v],[x+14*side,h-6,v+face*.43],.33,.3,steel)
            girder([x,h-6,v+face*.43],[x+14*side,h,v],.33,.3,steel)
          }
        }
        girder([x,deck-5,u],[x+side*4.6,deck-1.9,u],.45,.54,iron)
      }
    }
    for(const y of [deck-.18,deck-2.4])girder([-75,y,side*2],[75,y,side*2],.53,.57,ash)
    girder([-75,deck-1.25,side*2],[75,deck-1.25,side*2],.23,2,red)
    girder([-75,deck-1.21,side*2.136],[75,deck-1.21,side*2.136],.05,.11,ochre)
    for(let x=-68;x<=69;x+=2)girder([x,deck-2.4,side*2.16],[x,deck-.17,side*2.16],.14,.17,iron)
    girder([-66,deck+.65,side*2.36],[66,deck+.65,side*2.36],.1,.12,steel)
    for(let x=-65;x<=66;x+=3.2)girder([x,deck-.1,side*2.36],[x,deck+.67,side*2.36],.12,.12,ash)
    for(let x=-14;x<14;x+=4){
      girder([x,deck-2.4,side*2],[x+2,deck-5,side*2],.31,.33,steel)
      girder([x+2,deck-5,side*2],[x+4,deck-2.4,side*2],.31,.33,steel)
    }
    girder([-16,deck-5,side*2],[16,deck-5,side*2],.34,.48,ash)
    girder([-65,deck+.33,side*.85],[65,deck+.33,side*.85],.25,.26,ash)
    plate(sign,here,3,side*10,deck-1.23,-2.28,6,1.63)
    beam(lights,here(side*13.5,deck-2.4,-2.4),here(side*13.5,deck-2.4,-1.85),.55,.36,0xff4a19)
  }
  girder([-74,deck,0],[74,deck,0],4.2,.4,iron)
  for(let x=-61;x<=61;x+=1.55)girder([x,deck-.04,-2.42],[x,deck-.04,2.42],.46,.52,iron)
  plate(sign,here,2,0,deck-1.17,-2.32,10,2.39)
  // Paired hoppers repeat under the rock. The model moves as one group,
  // with no per-frame mesh creation or changes to individual cars.
  const chassis=cars('hardware'),letters=cars('print')
  const spacing=10.2
  for(let k=-7;k<=7;k++){
    const x=k*spacing,y=deck+.99
    const color=k%2===0?0x90321d:0xd58023
    const bar=(a,b,w,h,c)=>beam(chassis,here(...a),here(...b),w,h,c)
    bar([x-5.1,y,0],[x+5.1,y,0],2.68,.52,ash)
    bar([x-4.73,y+1.88,0],[x+4.73,y+1.88,0],3.34,2.79,color)
    bar([x-4.83,y+3.28,0],[x+4.83,y+3.28,0],3.53,.18,iron)
    bar([x-4.43,y+3.42,0],[x+4.43,y+3.42,0],2.98,.21,ash)
    for(const side of [-1,1]){
      for(const off of [-4.4,-3.09,3.09,4.4]){
        bar([x+off,y+.4,side*1.69],[x+off,y+3.2,side*1.69],.16,.14,iron)
      }
      for (const off of [-3.2,3.2])bar([x+off-1.12,y-.33,side*1.17],[x+off+1.12,y-.33,side*1.17],.4,.68,ash)
    }
    plate(letters,here,k%2===0?1:2,x,y+2,-1.69,5.75,1.43)
  }
  return t=>{
    const travel=spacing-(t*10.3)%(spacing*2)
    train.position.set(cos(p.heading)*travel,0,sin(p.heading)*travel)
  }
}

// The hoist sheave and its cables read at the first fork. The low mill and
// its striped stack mark the main road after the tunnel has split away.
function headframe({track,frame,batch,ground}){
  const station=track.sample(330,-35)
  const f=frame(station,-.35)
  const m=batch('hardware',station.x,station.z)
  const letters=batch('print')
  const lamps=batch('bulbs')
  const bar=(a,b,w,h,c)=>beam(m,f(...a),f(...b),w,h,c)
  for(const sign of [-1,1]){
    for (const side of [-1,1]){
      bar([side*7,Math.min(-14,foundation(f,ground,side*7,sign*6)),sign*6],[side*3,28,sign*3.7],.71,.68,red)
      bar([side*3,27,sign*3.7],[side*3,33,sign*3.7],.53,.5,steel)
      for(let k=0;k<5;k++){
        const y=2+k*5.1,r=5.48-k*.49,z=4.94-k*.29
        bar([side*r,y,sign*z],[-side*(r-.49),y+5.1,sign*(z-.29)],.32,.29,iron)
        bar([side*r,y,sign*z],[side*(r-.49),y+5.1,-sign*(z-.29)],.25,.27,steel)
      }
    }
    for(let k=0;k<6;k++){
      const y=2+k*5.1,r=5.48-k*.49,z=4.94-k*.29
      bar([-r,y,sign*z],[r,y,sign*z],.47,.44,ochre)
      bar([r*sign,y,-z],[r*sign,y,z],.48,.4,red)
    }
  }
    for(const z of [-4.68,2.31]){
      const x=0,y=31
      const wheel=(a,r)=>[x+cos(a)*r,y+sin(a)*r,z]
      for(let k=0;k<20;k++){
        const a=k*PI/10
        bar(wheel(a,3.23),wheel(a+PI/10,3.23),.61,.39,ochre)
        if(k%2===0)bar(wheel(a,.3),wheel(a,3.17),.26,.22,red)
      }
      bar([0,31,z-.6],[0,31,z+.6],1.12,1.2,ash)
      bar([3.23,31,z],[3.23,8,z],.13,.13,ash)
      bar([-1.5,33.84,z],[-29,5,z+8],.12,.12,ash)
    }
  // The cables lead to a separate winch room and a shaft cage below
  // the sheaves. Both buildings extend below the sloping dune surface.
  bar([-37,-5,8],[-24,-5,8],14,23,red)
  bar([-37.5,6.6,8],[-23.5,6.6,8],15,.55,steel)
  for(let x=-36;x<-24;x+=2.6)bar([x,4.4,.92],[x+1.7,4.4,.92],.25,2.5,ash)
  bar([-5.5,7.37,0],[5.5,7.37,0],10.3,1.65,ash)
  bar([-5,-6,0],[5,-6,0],9,25.6,red)
  bar([-5.7,27.5,0],[5.7,27.5,0],11,.68,ash)
  bar([-6.15,22,0],[6.15,22,0],10,6.3,red)
  for(let x=-5.6;x<6;x+=1.38){
    bar([x,23.9,-5.06],[x+1.05,23.9,-5.06],.11,.72,ash)
    bar([x,24.34,-5.06],[x+1.05,24.34,-5.06],.12,.05,cream)
  }
  plate(letters,f,1,0,21,-5.16,11.1,2.81)
  bar([4.75,27,0],[4.75,35.3,0],.16,.16,steel)
  beam(lamps,f(4.75,35.2,0),f(4.75,35.95,0),.5,.5,0xff4021)
  const b=frame(track.sample(390,-37),-.55)
  const building=(x,y,z,w,d)=>{
    const point=(i,j,k)=>b(x+i,j,z+k)
    const bar=(a,v,width,h,c)=>beam(m,point(...a),point(...v),width,h,c)
    bar([-w,0,0],[w,0,0],2*d,2*y,0xaf4633)
    for(const side of [-1,1]){
      bar([0,y+2.6,0],[side*(w+.69),y-.15,0],d*2+1.1,.43,steel)
      bar([side*w,y,-d],[side*w,y,d],.42,.65,iron)
      m.face([point(-w,y,d*side),point(w,y,d*side),point(0,y+2.53,d*side)],0x8c3724)
    }
    for(let i=-w+1.2;i<=w-1;i+=2.65){
      bar([i,y-2,-d-.1],[i+1.64,y-2,-d-.1],.2,1.8,cream)
      bar([i+.12,y-2,-d-.21],[i+1.52,y-2,-d-.21],.1,1.57,ash)
      bar([i,y-2,-d-.28],[i+1.64,y-2,-d-.28],.08,.08,steel)
    }
    for(let i=-w;i<w;i+=.75)bar([i,-1,-d],[i,y-3,-d],.11,.13,iron)
  }
  building(2,19,6,11,6)
  building(-11,12,1,7,8)
  building(10,9,-5,6,6)
  for(let x=18;x<=22;x+=4){
    const h=x===18?38:30
    beam(m,b(x,Math.min(-1,foundation(b,ground,x,4)),4),b(x,0,4),2.36,2.36,steel)
    for(let i=0;i<8;i++)beam(m,b(x,h*i/8,4),b(x,h*(i+1)/8,4),1.8,1.8,i<5?iron:i%2?cream:red)
  }
  plate(letters,b,1,2,12,-.45,17,4.25)
  beam(m,f(3.5,22,1),b(-9,9,5),2.85,2.12,iron)
  beam(m,f(3.5,23.35,1),b(-9,10.35,5),3.37,.55,steel)
}

function telegraph({track,batch,frame,ground}){
  for(const [a,b,side] of [[165,516,-1],[753,908,-1],[1305,1450,1],[1545,1740,-1]]){
    let previous
    for(let s=a;s<=b;s+=25){
      const p=track.sample(s,15.6*side), f=frame(p)
      const m=batch('hardware',p.x,p.z)
      beam(m,f(0,Math.min(-1,foundation(f,ground,0))),f(0,10.3),.39,.38,iron)
      beam(m,f(-2.64,9.8),f(2.64,9.8),.24,.28,ash)
      for(const x of [-2.32,-1.18,2.32]){
        beam(m,f(x,9.9),f(x,10.62),.17,.17,steel)
        beam(m,f(x,10.23),f(x,10.5),.36,.36,0x7dc2bd)
        if(!previous)continue
        const start=previous(x,10.57),end=f(x,10.57)
        let last=start
        for(let i=1;i<=4;i++){
          const t=i/4
          const q=start.map((u,j)=>u+(end[j]-u)*t-(j===1?6*t*(1-t):0))
          beam(m,last,q,.049,.05,ash)
          last=q
        }
      }
      previous=f
    }
  }
}
