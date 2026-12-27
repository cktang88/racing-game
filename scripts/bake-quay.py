"""Run node scripts/quay-geometry.mjs first. Only the compressed concrete
atlas is used at runtime. Same dependencies as bake-workshop.py.
"""
import json
import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh

data = json.loads(Path("artifacts/quay.json").read_text())
q = data["quay"]
x0, z0 = q["x"] - q["w"]/2, q["z"] - q["d"]/2
w, h = 1536, 1312
scale = w / q["w"]
rng = np.random.default_rng(486742)
samples = int(os.getenv("SAMPLES", 40))
scene = rtcore_scene.EmbreeScene()
model = TriangleMesh(scene, np.fromfile("artifacts/quay.f32", np.float32).reshape(-1, 3, 3))


def irradiance():
    # Trace half resolution. Retain sharp paint and coarse indirect light.
    width, height = w//2, h//2
    z, x = np.mgrid[:height, :width]
    n = width*height
    p = np.column_stack((x0+(x.ravel()+.5)*q["w"]/width,
                         np.full(n, q["y"]+.015),
                         z0+(z.ravel()+.5)*q["d"]/height)).astype(np.float32)
    visibility = np.zeros(n, np.float32)
    for _ in range(samples):
        # Cosine-weighted upper hemisphere. A parked container casts a
        # darker shadow on the concrete than the deck nine metres above.
        angle = rng.uniform(0, 2*np.pi, n).astype(np.float32)
        a = rng.uniform(0, 1, n).astype(np.float32)
        r = np.sqrt(a)
        d = np.column_stack((r*np.cos(angle), np.sqrt(1-a), r*np.sin(angle)))
        dist = scene.run(p, d, query="DISTANCE")
        visibility += (dist / (dist+6.3))**1.86 / samples
    exposure = np.asarray([.17, .23, .41]) * (.17 + .83*visibility[:, None])

    def light(x, y, z, colour, power, radius, reach, area):
        nonlocal exposure
        aim = np.asarray([x, y, z], np.float32) - p
        d2 = (aim*aim).sum(axis=1)
        live = d2 < reach*reach
        if not np.any(live):
            return
        a, b = aim[live], p[live]
        mass = np.zeros(len(a), np.float32)
        for _ in range(area):
            delta = a + rng.uniform(-radius, radius, a.shape).astype(np.float32)
            dist = np.linalg.norm(delta, axis=1)
            delta /= dist[:, None]
            blocked = scene.run(b, delta, query="DISTANCE")
            mass += (blocked > dist-radius) * delta[:, 1] / (dist**2 + .36)
        smooth = (1 - d2[live]/reach**2)**2
        exposure[live] += (mass * power/area * smooth)[:, None] * colour

    for x, y, z, c, r, gain in data["lights"]:
        colour = (np.array([c>>16, c>>8 & 255, c & 255]) / 255)**1.68
        light(x, y-.14, z, colour, 3.5*r*gain*(24 if y > 17 else 1.5),
              min(1.02, .19*r), 55 if y > 17 else 24, 6)
    for x, z, angle, r in data["piers"]:
        dx, dz = np.cos(angle), np.sin(angle)
        for sign in (-1, 1):
            off = sign*r*1.22
            light(x-off*dz, q["y"]+1.22, z+off*dx, [1, .53, .18], 4.9, .29, 8, 6)
            off = sign*r*1.49
            light(x+off*dx, q["y"]+2.1, z+off*dz,
                  [.07, .68, 1] if r > 1.6 else [1, .1, .32], 13.2, .28, 10, 6)
    image = exposure.reshape(height, width, 3)
    return ndimage.zoom(ndimage.gaussian_filter(image, (.85, .85, 0)), (2, 2, 1), order=1)


def point(x, z):
    return (round((x-x0)*scale), round((z-z0)*h/q["d"]))


def line(x, z, u, v, fill, width):
    draw.line((point(x, z), point(u, v)), fill=fill, width=round(width*scale))


def paint_deck():
    # Inset corners, expansion joints and lifting lanes in world units.
    yellow = (245, 179, 59)
    white = (223, 227, 215)
    for x in np.arange(56.8, 243, 6.24):
        for z in np.arange(-219, -59, 6.24):
            tint = int(rng.integers(-8, 9))
            draw.rectangle([point(x, z), point(x+6.17, z+6.18)],
                           fill=(123+tint, 128+tint, 135+tint), outline=(78, 81, 90), width=1)
    for x in (61, 222, 241):
        line(x, -217, x, -61, yellow, .38)
    for z in (-216, -197, -62.5):
        line(58, z, 242, z, yellow, .38)
    for row, z in enumerate([-183.6, -180.3, -142.8, -110.1, -83.8, -71]):
        for col in range(12):
            x = 65 + 12.48*col
            for s in (-1, 1):
                for d in (-1, 1):
                    u, v = x+6+s*5.72, z+d*1.45
                    line(u, v, u-s*1.54, v, white, .22)
                    line(u, v, u, v-d*1.03, white, .22)
            if col%3 == 0:
                draw.text(point(x+2, z+2), f'{chr(65+row)}-{col+1:02}', font=font, fill=white)
    for z, start, stop in [(-162.5, 76, 212), (-104.4, 83, 198), (-126, 79, 208)]:
        for off in (-4.8, 4.8):
            line(start, z+off, stop, z+off, yellow, .36)
        for x in np.arange(start, stop, 5.2):
            line(x, z, x+2.4, z, white, .24)
        for x in np.arange(start+3, stop-8, 17.4):
            for side in [-1, 1]:
                y = z+side*2.45
                d = -side
                line(x, y, x+4.5*d, y, white, .38)
                draw.polygon([point(x+3.84*d, y-.95), point(x+5.73*d, y),
                              point(x+3.84*d, y+.95)], fill=white)
    for x in [75, 207]:
        for z in np.arange(-179, -93, 1.38):
            line(x, z, x+3.51, z, white, .61)
    for x, z, u, v in data["railLines"]:
        side = x == u
        line(x, z, u, v, (42, 47, 51), 1.48)
        for k in [-1, 1]:
            dx, dz = (k*1.03, 0) if side else (0, k*1.03)
            line(x+dx, z+dz, u+dx, v+dz, yellow, .32)
    for x, z, angle, r in data["piers"]:
        d, f = np.array([np.cos(angle), np.sin(angle)]), np.array([-np.sin(angle), np.cos(angle)])
        for sign in [-1, 1]:
            base = np.array([x, z])+sign*f*(r*1.1+.5)
            line(*(base-d*r*1.55), *(base+d*r*1.55), (34, 43, 49), .94)
            for i in np.arange(-1.37*r, 1.39*r, .77):
                p = base+d*i
                line(*(p-d*.23-f*.39), *(p+d*.23+f*.39), yellow, .35)


def noise(size):
    source = rng.normal(0, 1, size=(h//size, w//size)).astype(np.float32)
    return ndimage.zoom(source, (h/source.shape[0], w/source.shape[1]), order=1)


image = Image.new('RGB', (w, h), (64, 69, 83))
draw = ImageDraw.Draw(image)
font = ImageFont.truetype(os.getenv('QUAY_FONT', 'DejaVuSansCondensed-Bold.ttf'), 19)
paint_deck()
paint = np.asarray(image, dtype=np.float32)
# Reuse Poly Haven's CC0 Hangar Concrete Floor from the pit. The rain-slick
# normals, roughness and reflected skyline are evaluated at runtime.
grain = np.asarray(Image.open('public/garage/floor-Diffuse.webp').convert('L').resize((149, 149)), dtype=np.float32)
grain = np.tile(grain/grain.mean(), (h//149+1, w//149+1))[:h, :w]
mask = np.maximum(0, .06+.085*noise(7)+.085*noise(2))
paint += np.clip(mask[:, :, None], 0, .73) * ([114, 120, 131] - paint)
grit = np.clip(grain**1.2 * (1+noise(19)*.11+noise(2)*.116+noise(1)*.078), .21, 1.68)
paint *= grit[:, :, None]
print('Paint and joints', w, h, 'samples', samples, flush=True)
exposure = np.sqrt(.13 + irradiance()*1.94)
frame = np.clip(paint*exposure, 0, 255).astype(np.uint8)
path = Path('public/light/east-quay.webp')
# The nearest view from the lower route through the rail is ~20 m distant.
# Prefilter the high-frequency aggregate before compressing its light map.
Image.fromarray(frame).resize((1024, 874), Image.Resampling.LANCZOS).save(path, quality=84, method=5)
print('Wrote', path, path.stat().st_size, 'bytes', frame.mean(axis=(0, 1)))
