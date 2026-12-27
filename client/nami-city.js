import { at, frame } from './nami-batch.js'
import { signUV, tile } from './nami-graphics.js'

const shell=0x657290, iron=0x263752, copper=0xd09661, metal=0x8f9da8
const cyan=0x62f0fd, pink=0xff6088, warm=0xffce81

function glazing(b,rand,f,w,d,y,h,tint,sx,sy,light=1) {
  // Snap each facade to whole window bays. Two sides reflect more of the
  // open sky, while the base darkens behind the neighbouring rooftops.
  const u=Math.floor(rand()*16)/16,v=Math.floor(rand()*16)/16
  for(const side of [-1,1]){
    const front=[u,v,u+Math.max(2,Math.round(w/sx))/16,v+Math.round(h/sy)/16]
    const end=[u,v,u+Math.max(2,Math.round(d/sx))/16,v+Math.round(h/sy)/16]
    const p=(x,v,z)=>f(side*x,v,side*z)
    const x=w/2,z=d/2
    b.face([p(-x,y,z),p(x,y,z),p(x,y+h,z),p(-x,y+h,z)],tint,'city',front,.42,light)
    b.face([p(x,y,z),p(x,y,-z),p(x,y+h,-z),p(x,y+h,z)],tint,'city',end,.38,light*.64)
  }
}

function skyscraper(b,rand,x,z,w,d,h,heading,style){
  const { box, drum, cable, halo }=b
  const f=frame([x,1.85,z],heading)
  const tint=[0xb2d6fe,0xf5f3ff,0x86b8e4,0xcecee7,0x94d7f8][style%5]
  const edge=[cyan,pink,warm,0x5275ff][style%4]
  const sx=style%3===0?2.77:1.94
  let level=0
  const steps=style%4===0&&h>46?3:1
  for(let i=0;i<steps;i++){
    const height=steps===1?h:i===0?h*.69:h*.155
    glazing(b,rand,f,w,d,level,height,tint,sx,3.26,.93+rand()*.55)
    if(i===0)box(f(0,2.8,0),w+.1,5.9,d+.1,iron,heading)
    for(let y=11;y<height-2;y+=16) box(f(0,level+y,0),w+.32,1.21,d+.32,0x25314b,heading)
    if(style%3===0){
      for(const k of [-1,1]){
        box(f(k*w*.412,level+height*.5,0),1.15,height,d+1,iron,heading)
        box(f(k*w*.412,level+height*.5,d*.5+.56),.33,height,.11,edge,heading,'flat',1.08)
      }
    }
    level+=height
    box(f(0,level,.0),w+.24,1.6,d+.24,0x25364c,heading)
    if(style%2===0)box(f(0,level-.85,0),w+.38,.46,d+.38,edge,heading,'flat',1.26)
    w*=.78;d*=.74
  }
  box(f(0,h+2,0),w,4,d,shell,heading)
  if(style%3===2)drum(f(1,h+4,1),1.4,3.33,1.4,iron,8)
  if(style%3===1){
    const mast=9+rand()*12
    cable(f(0,h+4,0),f(0,h+mast,0),.44,0xb9bec9)
    box(f(0,h+mast,0),.58,.59,.58,0xff5146,heading,'pulse'+(style%4),2.2)
    halo(f(0,h+mast,0),4,4,0xff4e34,heading,1)
    for(const k of [-1,1])cable(f(k*w*.44,h+4,0),f(0,h+mast-2,0),.07,shell)
  }
}

export function skyline(b,rand,clear){
  // The gaps between districts are water channels. Leave the approach to
  // the bridge and the sight line through the east port especially open.
  const { box,reflect,halo }=b
  function block(cx,cz,cols,rows,step,maxHeight,zone){
    b.zone(zone)
    const w=cols*step,d=rows*step
    box([cx,.46,cz],w,2.91,d,0x39445f)
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const x=cx+(i-(cols-1)*.5)*step
      const z=cz+(j-(rows-1)*.5)*step
      const wide=step*(.64+rand()*.24), deep=step*(.5+rand()*.42)
      const angle=(rand()-.5)*.18
      const h=15+maxHeight*(.18+rand()**2*.82)
      const style=(rand()*15)|0
      if(!clear([x,0,z],wide,deep,angle,14))continue
      skyscraper(b,rand,x,z,wide,deep,h,angle,style)
    }
    for(const sign of [-1,1]){
      for(let x=-w*.47,i=0;x<w*.47;x+=17,i++){
        const z=cz+sign*(d*.5+.23)
        const color=i%3===0?warm:cyan
        box([cx+x,2.33,z],4,.23,.37,color,0,'flat',2)
        halo([cx+x,2.35,z],8,5,color,0,1.25)
        reflect([cx+x,.06,z],7,15+rand()*15,color,sign===1?0:Math.PI,.96)
      }
    }
  }
  block(-149,-105,6,3,27,79,'Outer wharves')
  block(-334,66,3,7,28,93,'Outer wharves')
  block(-321,262,3,5,26,57,'Outer wharves')
  block(-97,322,9,2,29,67,'South bank')
  block(132,233,4,3,27,99,'South bank')
  block(94,81,4,3,26,65,'South bank')
  block(-115,159,3,2,26,60,'Canal')
  block(-8,-230,8,3,28,112,'Canal')
  block(180,-270,5,2,28,64,'Canal')
  block(324,-72,2,5,26,80,'Canal')
}

function rooftop(b,rand,f,heading,w,h) {
  const { box,cable,drum }=b
  box(f(0,h,0),w+.35,.42,10.36,shell,heading)
  box(f(-w*.18,h+1.16,-1),4.51,2.34,4.12,0x4a5674,heading)
  for(let k=0;k<3;k++)box(f(2,h+1.14+k*.37,-1.4),.22,.14,2.22,iron,heading)
  if(rand()<.6){
    box(f(w*.26,h+1.28,.6),1.86,2.47,1.78,iron,heading)
    drum(f(w*.26,h+2.49,.6),1.23,2.13,1.23,0x8e939d,10)
    for(const y of [2.54,4.61])drum(f(w*.26,h+y,.6),1.33,.16,1.33,shell,10)
  } else {
    cable(f(2,h,.3),f(2,h+5.9,.3),.124,metal)
    for(let i=0;i<4;i++)cable(f(.63,h+3.5+.62*i,.3),f(3.37,h+3.5+.62*i,.3),.11,metal)
  }
}

function apartment(b,rng,p,heading,w,floors,id,business){
  const { box,panel,halo,drum }=b
  const f=frame(p,heading)
  const h=4.6+3.13*floors
  const wall=[0xbac3d4,0x7d8bac,0x79869a,0xc0aa9a,0xaf9994][id%5]
  const color=[cyan,warm,pink,warm][id%4]
  // The walkway sits on a deep concrete quay, just below road height.
  box(f(0,-p[1]/2-.43,1.1),w+.08,p[1]+.86,12.45,0x465068,heading)
  box(f(0,-.31,1.33),w+.19,.59,12.81,0x8794a4,heading)
  box(f(0,2.24,0),w,4.55,10,wall,heading)
  glazing(b,rng,f,w,10,4.48,h-4.47,id%2?0xfff3db:0xbdd5ff,3.14,3.13,1.07)
  for(const k of [-1,1]){
    box(f(k*w*.465,h/2,0),.61,h,10.5,wall,heading)
    box(f(k*w*.501,h/2,3),.23,h,.95,iron,heading)
  }
  for(let j=0;j<floors;j++){
    const y=4.5+j*3.13
    box(f(0,y,5.42),w+.2,.29,1.46,wall,heading)
    box(f(0,y+1.09,6.05),w,.1,.13,metal,heading)
    box(f(0,y+.52,6.0),w,.73,.14,id%2?0x415470:0x304057,heading)
    for(let k=-1;k<=1;k++){
      const x=k*w*.31
      box(f(x,y+.65,6.04),.083,1.08,.14,wall,heading)
      if(j%2===0&&k===1){
        box(f(x,y+1.93,5.25),1.14,.77,.57,0xb2bebf,heading)
        box(f(x,y+1.93,5.55),.61,.55,.03,iron,heading)
      }
    }
  }
  rooftop(b,rng,f,heading,w,h)
  const shop=id%4
  const sides=w>13?2:1
  for(let q=0;q<sides;q++){
    const x=(q-(sides-1)*.5)*w*.88/sides
    const k=(shop+q)%4
    const uv=tile([k%2*512,Math.floor(k/2)*512,512,512],1024)
    panel(f(x,1.84,5.05),w*.83/sides,3.55,heading,'shop',uv,0xffffff,1.11)
  }
  box(f(0,3.65,5.91),w+.23,.33,2.1,id%3===0?copper:iron,heading)
  box(f(0,3.45,6.68),w*.96,.11,.1,color,heading,'flat',2)
  halo(f(0,3.43,6.92),w*1.5,5.2,color,heading,.61)
  if(!business)return
  const lit=id%2===0?'pulse'+(id%4):'flat'
  const wing=f(-w*.31,7.07,7.14)
  const faceH=heading+(business>0?-1:1)*Math.PI/2
  const billboard=frame(wing,faceH)
  box(wing,2.43,7.37,.64,iron,faceH)
  for(const y of [4.1,9.61])box(f(-w*.31,y,6.19),.37,.29,2.53,shell,heading)
  for(const side of [-1,1]){
    panel(billboard(0,0,.347*side),2.31,7.22,side===1?faceH:faceH+Math.PI,'signs',signUV('blade'+id%8),0xffffff,1.24)
    box(billboard(side*1.23,0,0),.091,7.33,.51,color,faceH,lit,1.4)
  }
  halo(billboard(0,0,.47),6,12,color,faceH,.27)
  const plaque=f(w*.11,5.28,6.34)
  box(plaque,5.75,2.1,.43,iron,heading)
  panel(f(w*.11,5.28,6.59),5.53,1.98,heading,'signs',signUV('shop'+shop),0xffffff,1.13)
  if(id%3===0)for(let j=0;j<6;j++){
    const x=(j-2.5)*1.12
    drum(f(x,2.42,6.74),.31,.62,.31,0xff8055,8,'flat',1.42)
    drum(f(x,3.04,6.74),.22,.31,.13,iron,6)
    halo(f(x,2.75,7.16),1.91,2.34,warm,heading,1.1)
  }
}

function streetWire(b,a,e){
  for(const j of [0,1]){
    let last=a
    for(let i=1;i<=5;i++){
      const t=i/5
      const p=[a[0]+t*(e[0]-a[0]),a[1]+t*(e[1]-a[1])-(3+j*2.4)*t*(1-t),a[2]+t*(e[2]-a[2])]
      b.cable(last,p,.047,iron)
      last=p
    }
  }
}

export function billboard(b,p,heading,w,design) {
  const { box,panel,halo,beam }=b
  const f=frame(p,heading), h=design==='koi'?w*.6:w
  const light=design==='koi'?cyan:pink
  for(const side of [-1,1]){
    box(f(side*w*.34,-p[1]*.5,-.82),.72,p[1]+1.3,1.22,iron,heading)
    beam(f(side*w*.34,-h*.5-3.2,-.8),f(0,-h*.5,-.8),.46,shell)
  }
  box(p,w+.62,h+.62,1.07,iron,heading)
  panel(f(0,0,.556),w,h,heading,'signs',signUV(design),0xffffff,1.34)
  box(f(0,h*.5+.19,0),w+.51,.14,1.12,light,heading,'flat',1.3)
  for(let i=0;i<16;i++){
    const x=(i-7.5)*w/16
    box(f(x,-h*.5-.19,.06),w/16-.08,.16,1.04,light,heading,'pulse'+(i%4),2)
  }
  halo(f(0,.28,.68),w*1.32,h*1.64,light,heading,.29)
}

export function residential(b,track,rand,clear) {
  let id=0
  const add=(start,end,side,shop,route=0)=>{
    let lastWire,lastS=-30
    for(let s=start;s<=end;){
      const w=10+rand()*5
      const p=track.sample(s,0,route)
      const angle=p.heading+side*Math.PI*.5
      const step=route?15.7:19.52
      const center=at(track,s,step*side,-.65,route)
      if(!clear(center,w,16.8,angle,0)){
        s+=4.3
        continue
      }
      apartment(b,rand,center,angle,w,2+Math.floor(rand()*5),id++,shop?side:0)
      const wire=frame(center,angle)(w*.4,10.2,5.25)
      if(lastWire&&s-lastS<24)streetWire(b,lastWire,wire)
      lastWire=wire
      lastS=s
      const path=Math.max(.81,1-p.curvature*step*side)
      s+=(w+1.66)/path
    }
  }
  b.zone('Fish market')
  add(557,656,-1,true)
  add(564,654,1,false)
  add(661,692,-1,true)
  b.zone('Moon Lane')
  add(780,1082,-1,true)
  add(842,1063,1,true)
  b.zone('Pier town')
  add(1082,1186,1,false)
  add(1219,1304,1,true)
  add(1320,1387,-1,false)
  add(1453,1493,-1,true)
}
