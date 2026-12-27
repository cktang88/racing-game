import * as T from 'three'
import { signSheet, type } from './nami-graphics.js'

function sheet(w,h,draw,repeat=false) {
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  let seed=77421
  draw(canvas.getContext('2d'),()=> (seed=seed*16807%2147483647)/2147483647)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  if(repeat)map.wrapS=map.wrapT=T.RepeatWrapping
  return map
}
function rect(c,color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
function gradient(c,x,y,w,h,colors,side=false){
  const g=c.createLinearGradient(x,y,x+(side?w:0),y+(side?0:h))
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  rect(c,g,x,y,w,h)
}
function grain(c,rand){
  rect(c,'#e6ebff',0,0,256,256)
  for(let i=0;i<8500;i++) rect(c,i%2?'#2013241a':'#fff8f541',rand()*256,rand()*256,1.6,rand()*4+.3)
  for(let i=0;i<65;i++) rect(c,'#29366011',rand()*256,rand()*256,.9,rand()*140)
  for(let i=0;i<4;i++) {
    rect(c,'#4e669129',i*64,0,1,256)
    rect(c,'#ffffff61',i*64+1,0,1,256)
  }
}

function city(c,rand) {
  const palette=[['#b5e9ff','#51758f'],['#fffadf','#b4a582'],['#ffd4a3','#b76939'],['#ffe899','#8e5139'],['#84b6ef','#31528c']]
  // 16 floors, 16 window bays. Corridors have mixed colour temperatures,
  // drawn curtains, reflected ceiling strips, furniture and balcony rails.
  for(let j=0;j<16;j++) {
    const tint=rand(), lit=rand()*.6+.22
    const pick=()=>palette[Math.floor(rand()*palette.length)]
    const warm=pick()
    for(let i=0;i<16;i++){
      const x=i*64,y=j*64
      const [a,b]=rand()>.46?warm:pick()
      gradient(c,x,y,64,64,['#0d1527','#536176','#232a42'])
      const open=rand()<lit
      const night=rand()>.42?'#12213d':'#162848'
      const color=open?a:night
      gradient(c,x+3,y+4,58,48,[open?b:'#0b1526', color,open?b:'#325178'])
      rect(c,open?'#fffff6':'#79ceff39',x+14,y+11,30,3)
      const curtain=rand()*.54*55
      rect(c,open?'#35273581':'#0d143281',x+4,y+5,curtain,46)
      for(let k=4;k<curtain;k+=4)rect(c,'#110c321f',x+k,y+5,2,44)
      if(rand()>.34){
        for(let k=0;k<3;k++)rect(c,'#070f20ad',x+6+rand()*31,y+35+rand()*10,rand()*19+6,14)
      }
      rect(c,'#ffffff24',x+5,y+6,1,40)
      rect(c,'#121a28',x+32,y+4,3,49)
      rect(c,'#202b40',x+3,y+52,59,6)
      if(tint>.44){
        rect(c,'#151d2cc0',x,y+38,64,4)
        for(let k=0;k<64;k+=8)rect(c,'#0f1b34cc',x+k,y+40,2,13)
      }
      rect(c,'#354966',x,y+58,64,2)
      rect(c,'#0b1426',x,y+60,64,4)
    }
  }
}
function shop(c,rand) {
  for(let i=0;i<4;i++){
    c.save(); c.translate(512*(i%2),Math.floor(i/2)*512)
    const warmth=i===0||i===3?'#ffba62':'#a1e6ff'
    gradient(c,0,0,512,512,['#061026','#6d798a','#303a50'])
    for(let n=0;n<850;n++)rect(c,'#09102934',rand()*510,rand()*511,2,4)
    for(let k=0;k<4;k++){
      const x=14+k*123
      gradient(c,x,37,109,450,['#7d5544',warmth,'#573f3b'])
      for(let j=0;j<5;j++){
        const y=204+j*55
        rect(c,'#382b31',x,y,109,7)
        for(let m=0;m<8;m++){
          const h=8+rand()*30
          const colors=['#ffd068','#cf473c','#3e6478','#29484d','#fff5dc']
          rect(c,colors[(rand()*5)|0],x+4+m*13,y-h,10,h)
        }
      }
      rect(c,'#18253b',x,92,109,10)
      rect(c,'#d2f5ff50',x,98,4,346)
      rect(c,'#121c36',x,464,109,24)
      if(i!==1){
        const red=i===2?'#184361':'#862738'
        rect(c,red,x-3,24,112,116)
        rect(c,'#eee6d4',x-3,128,112,3)
        type(c,['海鮮料理','','青空電気','波浜食堂'][i][k],x+52,81,71,'#ffefcc',108,true)
      }
      if(i===1||i===2)rect(c,'#fffcf3',x+7,50,90,13)
    }
    gradient(c,0,0,512,512,['#08092691','#27000000','#05142b5e'])
    c.restore()
  }
}
const boxes=[
  ['#ab341c','#fe8249','#571c21','NAMI','波浜海運'],
  ['#1a507c','#64baf0','#0c244b','KAIGAN','海岸物流'],
  ['#d5d3bd','#fffff4','#737a88','HAKUTŌ','白東運輸'],
  ['#146965','#67e9b7','#133446','TŌSA','東西港運']
]
function cargo(c,rand) {
  boxes.forEach(([paint,lip,shadow,name,label],i)=>{
    c.save();c.translate(0,i*256)
    const fg=i===2?'#132d58':'#fffada'
    rect(c,paint,0,0,2048,256)
    for(const [left,w] of [[0,1536],[1536,512]]){
      gradient(c,left,0,w,256,[shadow,paint,paint,shadow])
      rect(c,lip,left,3,w,6);rect(c,shadow,left,241,w,11)
      for(const x of [left,left+w-12]){
        rect(c,shadow,x,3,12,250)
        for(let y=16;y<250;y+=32)rect(c,lip,x+3,y,5,4)
      }
    }
    for(let k=0;k<52;k++){
      const x=14+k*29
      rect(c,lip,x,17,5,218);rect(c,shadow,x+5,15,10,219)
      rect(c,paint,x+8,17,7,213)
    }
    const id=465871+i*37
    rect(c,paint,87,42,736,166)
    type(c,name,462,126,176,fg,677)
    type(c,label,1028,126,76,fg,368)
    type(c,'NCHU '+id,1372,60,36,fg,229)
    type(c,'45 G1',1335,111,34,fg,149)
    for(let j=0;j<4;j++){
      const x=1565+j*117
      rect(c,shadow,x,21,12,217);rect(c,'#b0b7b5',x+2,20,8,217)
      for(let y=40;y<240;y+=64)rect(c,'#4b5962',x-8,y,26,11)
    }
    for(const x of [1791,1798])rect(c,shadow,x,16,4,223)
    type(c,'NCHU '+id,1699,59,29,fg,161)
    type(c,'MAX GROSS',1862,149,17,fg,111)
    type(c,'32 500 KG',1862,174,17,fg,108)
    for(const x of [1414,1730]){
      c.save();c.translate(x,167);c.rotate(.785);rect(c,'#ffc540',-21,-21,42,42);type(c,'!',0,0,30,shadow,22);c.restore()
    }
    for(let j=0;j<620;j++)rect(c,'#41192433',rand()*2043,rand()*243,rand()*6,rand()*15)
    gradient(c,0,0,2048,256,['#04122900','#18295c0b','#0311215f'])
    c.restore()
  })
}
function flare(c){
  const g=c.createRadialGradient(64,64,0,64,64,64)
  for(const [stop,color] of [[0,'#fff'],[.058,'#ffffffd2'],[.19,'#ffffff65'],[.49,'#ffffff1f'],[1,'#ffffff00']])g.addColorStop(stop,color)
  rect(c,g,0,0,128,128)
}
function reflection(c,rand) {
  for(let y=0;y<256;y+=2){
    const width=8+rand()*45
    const x=64+rand()*48-24
    gradient(c,x-width,y,2*width,2,['#ffffff00',rand()>.58?'#ffffff91':'#ffffff30','#ffffff00'],true)
  }
}
export function harborMaps(){
  return {grain:sheet(256,256,grain,true),cargo:sheet(2048,1024,cargo),city:sheet(1024,1024,city,true),signs:sheet(2048,2048,signSheet),shop:sheet(1024,1024,shop),flare:sheet(128,128,flare), reflection:sheet(128,256,reflection,true)}
}
