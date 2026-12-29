"""Bake four original Picea abies silhouettes into a single RGBA atlas.
Run from repository root with Python and Pillow. Units in half pixels.
"""
import math
import random
from pathlib import Path
from PIL import Image, ImageDraw

rng = random.Random(974)
rand = rng.uniform
sin, cos = math.sin, math.cos
atlas = Image.new('RGBA', (2048, 1024))
draw = ImageDraw.Draw(atlas)


def spruce(index, trunk, span, bend):
    centre = 256 + index * 512
    draw.polygon([(centre - 11, 1019), (centre, 22), (centre + 11, 1019)], '#39291f')
    draw.polygon([(centre - 11, 1019), (centre - 4, 352), (centre - 5, 1019)], '#947855')
    for n in range(32):
        v = n / 32
        base = 72 + (898 - trunk) * v
        reach = span * v ** 0.72
        angle = rand(0, math.tau)
        count = rng.randint(6, 10)
        for theta in sorted((angle + math.tau * j / count for j in range(count)), key=sin):
            side, near = cos(theta), sin(theta)
            length = reach * rand(.57, .98)
            y = base + rand(-14, 14) + length * near * .17
            height = length * bend * rand(.5, 1.4)
            env = rand(.75, 1.08) * (1 - .23 * side) * (1 - v * .19)
            x, p = centre, base
            for j in range(31):
                t = j / 30
                u = centre + length * side * t
                q = y + height * t - 27 * t ** 5
                draw.line((x, p, u, q), '#302e1d', max(1, int(6 * (1 - t))))
                x, p = u, q
                density = (.4 + v) * (1 - t * .66)
                for _ in range(4):
                    tip = u + rand(-11, 11) * density + side * rand(2, 9)
                    end = q + rand(-9, 52) * density
                    light = env * rand(.45, .95) * (.57 + .70 * t)
                    for k in range(5):
                        frac = k / 5
                        shade = light * (.8 + rand(0, .53))
                        col = tuple(int(z * shade) for z in (90, 126, 70 + 9 * index))
                        draw.line((u + frac * (tip - u), q + frac * (end - q),
                                   tip + rand(-6, 6), end + rand(-7, 7)), col, rng.randint(2, 5))


for i, spec in enumerate([(101, 219, .44), (207, 221, .55), (112, 178, .65), (171, 234, .25)]):
    spruce(i, *spec)
Path('public/spire').mkdir(exist_ok=True)
atlas.resize((1024, 512), Image.Resampling.LANCZOS).save('public/spire/firs.webp', quality=88)
