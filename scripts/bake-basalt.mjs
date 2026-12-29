// Polygonal basoli. Generate the three aligned 4.5 metre maps offline,
// including a bevel and pits that catch the sky at grazing angles.
import { execFileSync } from 'node:child_process'
const n = 768, size = n * n, count = 8
let seed = 78351
const rand = () => (seed = Math.imul(16807, seed) >>> 0) / 4294967296
const stones = Array.from({ length: count * count }, () => [rand(),rand(),rand(),rand()])
const mod = (x, n) => (x % n + n) % n
const clamp = x => Math.min(1, Math.max(0, x))
const index = (x,y) => mod(x,n) + n * mod(y,n)
const noise = Float32Array.from({ length: size }, () => rand() - 0.5)
function grain(x, y, w) {
  const i = Math.floor(x / w), j = Math.floor(y / w)
  const a = x / w - i, b = y / w - j
  const at = (i,j) => noise[mod(i,n/w) + n * mod(j,n/w)]
  return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b) + (at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b
}
const color = Buffer.alloc(3*size), orm = Buffer.alloc(3*size), normal = Buffer.alloc(3*size)
const height = new Float32Array(size)
for (let y=0; y<n; y++) for(let x=0; x<n; x++) {
  const k = index(x,y)
  const fleck = noise[k] * 0.38 + grain(x,y,3)*0.68 + grain(x,y,8)*0.53 + grain(x,y,16)*0.31
  const u = (x + 12*grain(x,y,32) + 3.5*fleck) * count/n
  const v = (y + 9*grain(y,x,32) + 3.5*grain(y,x,6)) * count/n
  let d=10, next=10, stone
  for(let i=Math.floor(u)-2;i<=Math.floor(u)+2;i++) for(let j=Math.floor(v)-2;j<=Math.floor(v)+2;j++) {
    const p = stones[mod(i,count)+count*mod(j,count)]
    const r = (u-i-p[0]*0.82)**2+(v-j-p[1]*0.82)**2
    if (r<d) { next=d; d=r; stone=p }
    else if (r<next) next=r
  }
  const edge = Math.sqrt(next)-Math.sqrt(d)
  const bevel = clamp((edge - 0.018 + fleck * 0.025) / 0.15) ** 0.55
  const patch = grain(x,y,48)
  const pit = Math.max(0, -fleck-0.24)
  const face = 91 + 40*stone[2] + patch*24 + 30*fleck - pit*46
  const base = (0.39 + 0.61*bevel) * face
  color[3*k] = base + 10*stone[3]
  color[3*k+1] = base + 3
  color[3*k+2] = base + 8 - 12*stone[3]
  orm[3*k] = 115 + 140 * bevel
  orm[3*k+1] = 239 - 80*bevel + 23*fleck + 15*patch
  height[k] = bevel * (2.9 + stone[2] - d*0.7) + fleck*0.44 + patch*0.61 - pit*1.3
}
for (let y=0; y<n; y++) for(let x=0; x<n; x++) {
  const k = index(x,y)
  const a = height[index(x-1,y)]-height[index(x+1,y)]
  const b = height[index(x,y+1)]-height[index(x,y-1)]
  const f = 127 / Math.hypot(a,b,2)
  normal.set([128+a*f,128+b*f,128+2*f],k*3)
}
for (const [part,input,quality] of [['diff',color,83],['normal',normal,73],['orm',orm,74]]) {
  execFileSync('convert',['-size',n+'x'+n,'-depth','8','rgb:-','-quality',String(quality),'public/road/sections/basalt-'+part+'.webp'],{input})
}
