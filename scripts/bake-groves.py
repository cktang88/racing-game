"""Offline leaf geometry and sunlight bake for Turbolido's shared plant atlas.

From the repo root run python scripts/bake-groves.py (NumPy, Pillow, SciPy).
Use the last atlas before the bake as the source for the untouched palms,
flowers and scanned sprays. Avoid repeated lossy recompression.
"""
from io import BytesIO
from math import sin, cos
from random import Random
from subprocess import check_output
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

path = 'public/lido/groves.webp'
atlas = Image.open(BytesIO(check_output(['git', 'show', 'bc956c6:' + path]))).convert('RGBA')
size = atlas.width // 4
rng = Random(121412)
r = rng.uniform
N = 3 * size
palette = [(129, 144, 76), (161, 171, 91), (154, 161, 114), (108, 132, 76), (146, 162, 80)]


def grow(species):
    # Local XYZ, Y up. Project both branches and leaf tips into a light
    # volume so overlapping sprays cast shadows across different forks.
    geometry = []
    leaves = []
    slender = species == 3
    def twig(p, q, width):
        geometry.append(((p[2]+q[2])/2, p, q, width))
    def tuft(p, radius, angle):
        # Stagger each year's new growth along the ends of the twigs.
        for k in range(13):
            a = angle + r(-1.6, 1.6)
            l = radius * r(.32, 1.32)
            inc = r(-.7, .96)
            tip = p + l * np.array([sin(a)*cos(inc), cos(a)*cos(inc), sin(inc)])
            twig(p, tip, .002)
            for j in range(22):
                step = r(.22, 1.03)
                point = p + step*(tip-p) + np.array([r(-.02,.02),r(-.016,.016),r(-.018,.018)])
                leaves.append((*point, a + r(-1.3, 1.3), r(.004, .013) if slender else r(.005, .016), step))
    def fork(p, q, width, depth, direction):
        d = q - p
        middle = p + d*.49 + np.array([r(-.04,.04), r(-.034,.034), r(-.045,.045)])
        twig(p, middle, width)
        twig(middle, q, width*.71)
        if not depth:
            tuft(q, r(.043, .086), direction)
            return
        for sign in (-1,1,0):
            a = direction + .68*sign + r(-.28,.28)
            length = r(.085,.148) * (1 if depth==1 else 1.45)
            root = q if sign == 0 else middle + r(.12, .82)*(q-middle)
            end = root + length*np.array([sin(a),cos(a),r(-.98,.98)])
            fork(root, end, width*.57, depth-1, a)
    if slender:
        twig((0,0,0), (.012,.96,0), .043)
        for i in range(264):
            t = i/264
            a = i*2.4
            length = r(.11,.37) * (.12+.88*(1-t**2.2)) * min(1,.47+t*6)
            p = np.array([.025*sin(t*5),t,0])
            q = p + np.array([cos(a)*length, r(.058,.14), sin(a)*length])
            twig(p,q,.008)
            tuft(q, r(.042,.092), cos(a)*.83)
    else:
        twist = r(-.11,.11)
        for j in range(17 if species != 4 else 13):
            a = (j%9-4)*.28 + twist + r(-.28,.28)
            p = np.array([r(-.001,.001),.035,0])
            stretch = r(.74,1.1) if j<9 else r(.12,.6)
            q = np.array([sin(a)*r(.23,.43)*stretch,cos(a)*r(.28,.52)*stretch+.11,r(-.27,.27)])
            fork(p,q,.011,2,a*.77)
    x,y,z,angle,length,age = np.array(leaves).T
    left,right = min(x)-.036,max(x)+.036
    bottom,top = min(0,min(y))-.034, max(y)+.032
    def screen(p):
        return N*(p[0]-left)/(right-left), N*(top-p[1])/(top-bottom)
    # Keep a single attachment point so the cards can meet exactly
    # on the geometry fork, even for the asymmetric 4th broadleaf.
    if not slender:
        half = max(-left,right) + .028
        left,right = -half,half
        top = max(y)+.068
        bottom = (.035-.21*top)/.79
    # Optical depth along a slanting afternoon sun. A wider cone models
    # skylight occlusion, with a cool ambient floor in deep shade.
    along = .74*y - .52*x + .43*z
    u,v = .82*x+.58*y, .91*z-.43*(.82*y-.58*x)
    def bins(a):
        return ((a-min(a))*122/(max(a)-min(a))).astype(int)+2
    indices = (bins(u), bins(v), bins(along))
    volume = np.zeros((128,128,128),dtype=np.float32)
    np.add.at(volume,indices,1)
    depth = volume[:,:,::-1].cumsum(2)[:,:,::-1]
    direct = np.exp(-gaussian_filter(depth,(1.5,1.5,.65))[indices]*.48)
    ambient = np.exp(-gaussian_filter(depth,(8,8,4))[indices]*.26)
    gain = (.235+.36*ambient+.59*direct) * (.84 + age*.29)
    # Thin glints where the sun strikes a small group of leaves edge-on.
    gain *= np.random.default_rng(species).lognormal(0,.19,len(x))
    pixels = Image.new('RGBA',(N,N))
    draw = ImageDraw.Draw(pixels)
    events = [(z,k,None) for k,z in enumerate(z)]
    events.extend((d,-1,(p,q,w)) for d,p,q,w in geometry)
    for d,k,line in sorted(events,key=lambda e:e[0]):
        if line:
            p,q,w = line
            draw.line([screen(p),screen(q)],(78,67,48),max(1,round(w*N)))
            continue
        u,v = screen((x[k],y[k]))
        a = angle[k]
        radius = length[k]*N
        dx,dy = radius*sin(a),-radius*cos(a)
        thick = r(.14,.55)
        color = tuple(min(255,int(c*gain[k]+b)) for c,b in zip(palette[species],(3,6,15)))
        draw.polygon([(u-dx,v-dy),(u-dy*thick,v+dx*thick),(u+dx,v+dy),(u+dy*thick,v-dx*thick)],color)
    cell = pixels.resize((size,size),Image.Resampling.LANCZOS)
    atlas.paste(cell,((species%4)*size,(species//4)*size))


for tile in range(5):
    grow(tile)
encoded = BytesIO()
atlas.save(encoded, 'WEBP', quality=82, method=3)
with open(path, 'wb') as f:
    f.write(encoded.getvalue())
