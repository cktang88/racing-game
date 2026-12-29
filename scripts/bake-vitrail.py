"""Original leaded glass, heraldry and painted vault for Bellfort.
Run from repository root with Python 3, Pillow and NumPy.
"""
from math import cos, sin, pi, tau
from pathlib import Path
from random import Random
import numpy as np
from PIL import Image, ImageDraw

out = Path('public/vale')
rng = Random(1664)
lead, gilt, pearl = '#0b091b', '#ffc35c', '#fff0c7'
ruby, navy, blue = '#d11f35', '#102265', '#2b75df'
ice, teal, violet = '#70dcfc', '#43b598', '#8b438b'
inks = [ruby, navy, blue, ice, teal, violet, pearl, gilt]
S = 2
size = (1536, 1024)
img = Image.new('RGB', tuple(x*S for x in size), lead)
draw = ImageDraw.Draw(img)

def dot(x, y, r, col, width=2, edge=lead):
    draw.ellipse(((x-r)*S, (y-r)*S, (x+r)*S, (y+r)*S), col, edge, width*S)

def shape(points, col, width=2, edge=lead):
    draw.polygon([(x*S, y*S) for x,y in points], col, edge, width*S)

def box(x, y, w, h, col):
    shape([(x,y), (x+w,y), (x+w,y+h), (x,y+h)], col, 0)

def pos(x,y,a,r):
    return (x+r*cos(a), y+r*sin(a))

def star(x,y,r,n,colour):
    shape([pos(x,y,i*pi/n,r if i%2==0 else .43*r) for i in range(2*n)],colour,1)

def flower(x,y,r,n,base):
    dot(x,y,r,base)
    dot(x,y,r*.92,gilt)
    dot(x,y,r*.84,navy)
    for j in range(n):
        a = j*tau/n
        shape([(x,y),pos(x,y,a-pi/n,r*.47),pos(x,y,a,r*.82),
               pos(x,y,a+pi/n,r*.47)],rng.choice([ice,pearl,gilt,base]),1)
    dot(x,y,r*.29,ruby,1)
    dot(x,y,r*.15,pearl,1)

for tile,colour in enumerate([ruby,blue,violet,teal]):
    x=128+tile*256
    tone=[navy,'#77112b',navy,'#113b74'][tile]
    box(x-125,0,250,768,tone)
    for k in range(20):
        for j in range(-2,3):
            xx=x+39*j
            yy=k*39+13
            shape([(xx-19,yy),(xx,yy+19),(xx+19,yy),(xx,yy-19)],
                  rng.choice([tone,colour,blue,navy]),1)
            if (j+k)%2==0:star(xx,yy,12,4,gilt)
    for side in (-1,1):
        for dx,w,c in [(114,20,lead),(113,8,gilt),(97,4,pearl)]:
            box(x+side*dx-w/2,0,w,768,c)
        for k in range(37):
            dot(x+side*104,k*21+6,8,ice if k%2 else ruby)
    for k in range(4):
        y = 105+k*185
        # Quatrefoils surround wheel, sunburst, shield and fleur motifs.
        for a in (0,pi/2,pi,3*pi/2):
            xx,yy=pos(x,y,a,56)
            dot(xx,yy,37,lead)
            dot(xx,yy,32,colour)
            dot(xx,yy,26,pearl)
            dot(xx,yy,22,blue if k%2 else ruby)
            star(xx,yy,17,6,gilt)
        flower(x,y,64,6+(tile+k)%3*2,colour)
        if (tile+k)%3==0:
            shape([(x-30,y-25),(x+30,y-25),(x+26,y+16),(x,y+40),(x-26,y+16)],ruby,3,gilt)
            star(x,y,22,5,pearl)
        if (tile+k)%3==1:
            dot(x,y,31,navy)
            for j in range(3):
                a=-pi/2+(j-1)*.73
                shape([pos(x,y,a,29),pos(x,y,a+.37,16),(x,y+11),pos(x,y,a-.37,16)],gilt,1)
            box(x-14,y+7,28,5,gilt)
            shape([(x-7,y+13),(x+7,y+13),(x,y+24)],gilt,1)
        for yy in (y-57,y+57):box(x-117,yy,234,3,lead)
    for i in range(8):
        box(x-126,3+i*95,252,4,lead)
    box(x-1.4,0,2.8,768,lead)
    for x0 in (x-74,x+74):box(x0,0,3,768,lead)

# Paired lancet border in the lower strip.
box(0,768,1024,256,'#312033')
for i in range(8):
    x=64+i*128
    flower(x,890,61,8,ruby if i%2 else blue)
    for y in (787,993):
        box(x-62,y,124,8,gilt)
        for j in range(6):dot(x-50+j*20,y+12,5,pearl,1)

# Rose. A double fan of petals sits around a narrow central roundel.
for i in range(12):
    a=i*tau/12
    p=lambda ang,r:pos(1280,256,a+ang,r)
    shape([p(0,39),p(-.25,109),p(-.22,169),p(0,227),p(.22,169),p(.25,109)],navy,3,'#bf8553')
    for sign in (-1,1):
        flower(*p(sign*.125,206),29,6,teal if i%2 else ruby)
        flower(*p(sign*.11,143),18,5,blue)
    flower(*p(0,96),24,6,ruby)
    flower(*p(0,168),25,8,rng.choice(inks))
    star(*p(0,235),13,6,pearl)
flower(1280,256,49,10,ruby)
for i in range(64): dot(*pos(1280,256,tau*i/64,247),6,ice if i%2 else gilt,1)

# Painted midnight vault, aged gold foliage and boss.
box(1024,512,512,512,'#2a3859')
for j in range(8):
    for i in range(8):
        x=1056+i*64
        y=544+j*64
        star(x,y,11,6,'#e2b468')
        dot(x,y,3,pearl,1)
for d in (6,18):
    for side in (-1,1):
        box(1280+side*(256-d),512,3,512,'#e7b457')
        box(1024,768+side*(256-d),512,3,'#e7b457')
flower(1280,768,81,10,'#a34434')

def fired(im, name, scale, quality):
    w,h=im.size
    rgb=np.asarray(im).astype(np.float32)
    rng=np.random.default_rng(1957)
    variation=rng.normal(size=(h,w))
    for span in [6,20,57]:
        field=Image.fromarray(rng.normal(size=(h//span,w//span)).astype(np.float32))
        variation+=np.asarray(field.resize((w,h),Image.Resampling.BICUBIC))
    rgb*=np.clip(1+scale*variation,.38,1.46)[:,:,None]
    Image.fromarray(rgb.clip(0,255).astype(np.uint8)).save(out/name, quality=quality, method=6)

fired(img.resize((960,640),Image.Resampling.LANCZOS),'vitrail.webp',.067,78)
# Repeating diamond glazing for domestic windows.
S=1
img=Image.new('RGB',(256,256),lead)
draw=ImageDraw.Draw(img)
for j in range(9):
    for i in range(9):
        x,y=32*i,32*j
        if (i+j)%2:continue
        c=rng.choice(['#c1bcc0','#8f9188','#b9bbb5','#d4d3ca','#a8aab2','#e4e7df'])
        shape([(x-32,y),(x,y-32),(x+32,y),(x,y+32)],c,2,'#423d3e')
        draw.line([(x-28,y),(x,y-28),(x+28,y)],'#edf2e6',2)
fired(img,'quarries.webp',.036,82)

# A defocused lancet projects onto the paved floor. Black is no contribution
# under additive blending. Fade the four edges to avoid hard rectangular cuts.
from PIL import ImageFilter
pane = Image.open(out/'vitrail.webp').crop((0,0,640,480))
pane = pane.filter(ImageFilter.GaussianBlur(5))
y,x=np.mgrid[0:480,0:640]
mask=np.clip(np.minimum(x,639-x)/42,0,1)*np.clip(np.minimum(y,479-y)/69,0,1)
pixels=np.asarray(pane).astype(np.float32)
pixels=np.clip((pixels-18)*1.71,0,255)*mask[:,:,None]
Image.fromarray(pixels.astype(np.uint8)).resize((320,240), Image.Resampling.LANCZOS).save(out/'caustic.webp',quality=75)
