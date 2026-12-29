"""Bake three spruce silhouettes and two redwood branches into a single RGBA atlas.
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
    for n in range(26):
        v = n / 26
        base = 72 + (898 - trunk) * v
        reach = span * v ** 0.72
        angle = rand(0, math.tau)
        count = rng.randint(5, 9)
        for theta in sorted((angle + math.tau * j / count for j in range(count)), key=sin):
            side, near = cos(theta), sin(theta)
            length = reach * rand(.39, 1.03)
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
                for _ in range(2):
                    tip = u + rand(-11, 11) * density + side * rand(2, 9)
                    end = q + rand(-8, 41) * density
                    light = env * rand(.45, .95) * (.57 + .70 * t)
                    for k in range(5):
                        frac = k / 5
                        shade = light * (.8 + rand(0, .53))
                        col = tuple(int(z * shade) for z in (99, 119, 68 + 10 * index))
                        draw.line((u + frac * (tip - u), q + frac * (end - q),
                                   tip + rand(-6, 6), end + rand(-7, 7)), col, rng.randint(1, 4))


def bough(index):
    # Two side elevations for redwood fans. The insertion point on the
    # bole is halfway up the left edge. Bending each twig back towards the
    # light gives a scalloped lower outline rather than a curtain of needles.
    ox, oy = 1536, index * 512
    patch = Image.new('RGBA', (512, 512))
    pen = ImageDraw.Draw(patch)
    def spine(t):
        return 6 + t * 446, 256 + (16 + index * 17) * sin(3.6 * t) + (39 - index * 84) * t + 7 * sin(10.4 * t)

    for j in range(50):
        t = j / 50
        pen.line([spine(t), spine(t + .02)], '#564030', 2 + int(22 * (1 - t) ** 2))
    sprays = []
    # Alternate projecting side shoots and fine leaning shoots. Leave
    # a few longer gaps so the woody structure reads against the sky.
    for j in range(17 + 6 * index):
        t = rand(.09, .965)
        if .43 < t < .57 and j % 3:
            continue
        x, y = spine(t)
        side = 1 if j % 2 else -1
        run = min(rand(11, 122), (461 - x) * .86)
        h = rand(37, 145) * side * (1 - .55 * t)
        lift = rand(6, 36)
        def twig(a):
            return x + run * a, y + h * a - lift * a ** 3
        for k in range(14):
            f = k / 14
            pen.line([twig(f), twig(f + 1 / 14)], '#4e3b2c', 1 + int(6 * (1 - f)))
            if f < .36 and t < .66:
                continue
            sprays.append((t + f * .27 + rand(-.25, .25), *twig(f), side, rand(.5, 1.45)))
    for light, x, y, side, size in sorted(sprays):
        for k in range(3):
            length = rand(6, 28) * size
            reach = rand(-.23, .95)
            drop = rand(-.61, 1.5) + side * .08
            glow = (.33 + light * .5) * rand(.65, 1.29) * (1.1 - drop * .15)
            for j in range(11):
                a = j / 10
                u = x + a * length * reach
                v = y + a * length * (drop - .46 * a)
                b = glow * rand(.65, 1.31) * (.66 + .55 * a)
                rgb = tuple(int(k * b) for k in (114, 144, 98 + index * 17))
                pen.line([(u, v), (u + rand(-6, 7), v + rand(-9, 9))], rgb, rng.randint(1, 4))
    atlas.paste(patch, (ox, oy))


for i, spec in enumerate([(89, 226, .43), (221, 230, .52), (148, 195, .59)]):
    spruce(i, *spec)
for i in range(2):
    bough(i)
Path('public/spire').mkdir(exist_ok=True)
atlas.save('public/spire/firs.webp', quality=83)
