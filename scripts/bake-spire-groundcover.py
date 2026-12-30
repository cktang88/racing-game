"""Add redwood sorrel and damp grass to the spare column in the Spire fern atlas.

Use the two CC0 Fern 02 source files by Rob Tuytel and Rico Cilliers at
https://dl.polyhaven.org/file/ph-assets/Models/jpg/1k/fern_02/fern_02_diff_1k.jpg
https://dl.polyhaven.org/file/ph-assets/Models/png/1k/fern_02/fern_02_alpha_1k.png

Run python3 scripts/bake-spire-groundcover.py DIFFUSE.jpg ALPHA.png from the root.
Requires Pillow. Rebuild the caldera starter after changing the atlas.
"""
import math
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw

rng = random.Random(518423)
rand = rng.uniform
sin, cos = math.sin, math.cos


def dye(rgb, exposure):
    return tuple(min(255, round(c * exposure)) for c in rgb)


def carpet(tile):
    # Four profiles run up the right of the sheet. The final 2:1 cards
    # bend in three dimensions and share the real fronds' colour response.
    w, h = 928, 416
    im = Image.new('RGBA', (w, h))
    draw = ImageDraw.Draw(im)
    for patch in range(16):
        x = (patch + 1) * w / 17 + rand(-15, 15)
        size = (0.45 + 0.55 * sin(math.pi * x / w)) * rand(0.38, 1.1)
        base = rand(369, 406)
        for _ in range(rng.randint(11, 26)):
            dx = rand(-167, 167) * size
            rise = rand(87, 285 if tile == 2 else 166) * size
            tint = (128, 90, 49) if rng.random() < (0.67 if tile == 3 else 0.17) else (66, 96, 36)
            points = [(x + dx * t ** 1.5, base - rise * (2 * t - 1.1 * t * t)) for t in [j / 8 for j in range(9)]]
            for j in range(8):
                draw.line(points[j:j + 2], dye(tint, rand(.64, 1.19) * (.3 + j * .11)), 8 - j)
    # Trifoliate, folded, notched leaflets in overlapping generations.
    leaves = []
    for _ in range([91, 76, 22, 33][tile]):
        x = rand(35, w - 35)
        reach = sin(math.pi * x / w) ** 0.52
        y = rand(364, 342 - reach * [263, 309, 146, 190][tile])
        leaves.append((y, x, min(x * .76, (w - x) * .76, y * .78, rand(29, 69))))
    green = [(52, 109, 62), (76, 120, 46), (64, 103, 39), (116, 91, 43)][tile]
    for y, x, r in sorted(leaves):
        draw.line((x + rand(-42, 42), 401, x, y), (49, 65, 27), 4)
        theta = rand(0, math.tau)
        lean = rand(.23, .86)
        colour = dye(green, rand(.65, 1.24) * (1.24 - y * .0016))
        for k in range(3):
            a = theta + k * math.tau / 3

            def point(u, v):
                return x + r * (u * cos(a) - v * sin(a)), y + r * (lean * (u * sin(a) + v * cos(a)) - .17 * u)

            for sign in [-1, 1]:
                lip = [point(u, sign * v) for u, v in [(0, 0), (.56, .56), (.81, .53), (1, .31), (.98, .17), (.82, 0)]]
                draw.polygon(lip, dye(colour, rand(.76, 1.18)))
                draw.line(lip[1:5], dye(colour, 1.19), 2)
            draw.line([point(0, 0), point(.77, 0)], dye(colour, .68), 2)
    tile = im.resize((232, 104), Image.Resampling.LANCZOS).transpose(Image.Transpose.ROTATE_90)
    # Keep 16 coverage steps on the small sprays. Preserve the original
    # full-precision cutout profile on all five large fronds.
    tile.putalpha(tile.getchannel('A').point(lambda a: 17 * round(a / 17)))
    return tile


def bake(diffuse, alpha):
    atlas = Image.open(diffuse).convert('RGBA')
    opacity = Image.open(alpha)
    assert atlas.size == opacity.size == (1024, 1024)
    atlas.putalpha(opacity.point(lambda p: p / 257 + 0.5).convert('L'))
    # Last UV of fern 5 is x=874, with transparent space up to x=896.
    original = atlas.getchannel('A').crop((0, 0, 896, 1024))
    assert not atlas.getchannel('A').crop((896, 0, 1024, 1024)).getbbox()
    for tile in range(4):
        atlas.paste(carpet(tile), (896, tile * 256 + 12))
    output = Path('public/spire/fern.webp')
    atlas.save(output, quality=85, method=4)
    with Image.open(output) as encoded:
        assert encoded.getchannel('A').crop((0, 0, 896, 1024)).tobytes() == original.tobytes()


if __name__ == '__main__':
    bake(*sys.argv[1:])
