"""Bake the Roman stone surfaces. Run from the repository root with numpy, scipy and Pillow.
All relief, pigments and pores are procedural. No network inputs or runtime canvas work.
"""
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from PIL import Image

out = Path('public/rome')
out.mkdir(exist_ok=True)
rng = np.random.default_rng(78861)
sin, cos, pi, exp = np.sin, np.cos, np.pi, np.exp


def sat(a):
    return np.clip(a, 0, 1)


def noise(w, h):
    a = rng.normal(0, 1, (h, w)).astype('f')
    return map_coordinates(a, (v * h, u * w), order=1, mode='grid-wrap')


def relief(distance, width):
    return np.sqrt(sat(1 - (distance / width) ** 2))


def stone():
    # Travertine bedding follows slow horizontal bands interrupted by pores.
    streak = noise(36, 8) + 0.62 * noise(129, 13) + 0.39 * noise(295, 16)
    scale = noise(7, 9) + 0.6 * noise(41, 37) + 0.62 * noise(99, 173)
    grit = noise(1024, 1024)
    band = sin(v * pi * 82 + noise(15, 19) * 1.21)
    pits = sat((noise(360, 690) + 0.61 * grit + 0.31 * scale - 1.41) * 3)
    pock = sat((noise(124, 248) + 0.41 * scale + 0.27 * grit - 1.77) * 2.8)
    crust = sat(0.29 * scale + 0.21 * streak + 0.11 * band + 0.12 * grit - 0.11)
    return scale, streak, grit, pits + pock, band, crust


def save(name, color, h, roughness, ao, metal, strength):
    # OpenGL tangent-space normal. Pixel y increases down the raster.
    surface = gaussian_filter(h, 0.66, mode='wrap')
    x = (np.roll(surface, 1, 1) - np.roll(surface, -1, 1)) * strength
    y = (np.roll(surface, -1, 0) - np.roll(surface, 1, 0)) * strength
    normal = np.stack((x, y, np.ones_like(x)), -1)
    normal = 0.5 + normal * (0.5 / np.linalg.norm(normal, axis=2))[:, :, None]
    occlusion = np.minimum(0, h - gaussian_filter(h, 5, mode='wrap'))
    ao = sat(ao + occlusion * 0.74)
    orm = np.stack((ao, sat(roughness), metal), -1)
    for suffix, data, quality in [('diff', color, 87), ('normal', normal, 91), ('orm', orm, 82)]:
        pixels = (sat(data) * 255 + 0.5).astype('uint8')
        Image.fromarray(pixels).save(out / f'{name}-{suffix}.webp', quality=quality, method=4)


def lapis():
    scale, streak, grit, pits, band, crust = stone()
    # Course heights vary, and seams carry softened joints, spalled edges
    # and lime bleaching. Horizontal run is about 4.5 metres per repeat.
    joints = np.array([0, .128, .246, .411, .545, .716, .846, 1])
    row = np.searchsorted(joints, v, side='right') - 1
    tile = (v - joints[row]) / (joints[row + 1] - joints[row])
    count = np.array([3, 4, 3, 3, 4, 3, 4])[row]
    along = u * count + np.array([0, .36, .49, .17, .84, .28, .7])[row]
    stone_tint = rng.normal(0, 1, (7, 4))[row, np.floor(along).astype(int) % count]
    joint = np.minimum(.32 * np.minimum(along % 1, 1 - along % 1), .14 * np.minimum(tile, 1 - tile))
    chip = sat(0.51 * noise(157, 133) + 0.28 * grit - 0.18)
    seam = sat(1.21 - (joint + 0.00091 * scale - chip * 0.003) * 188)
    edge = sat(1 - joint * 58) ** 2
    open_pores = pits * (0.59 + 0.54 * edge)
    dark = sat((streak + 0.87 * scale - 0.72) * 0.42 + edge * 0.43)
    shade = (.97 + .063 * stone_tint + .031 * scale + .019 * band + .017 * grit
             - .18 * open_pores - .24 * seam - .15 * dark - .083 * crust)
    color = shade[:, :, None] * [0.96, 0.89, 0.79] - crust[:, :, None] * [.021, .007, .043]
    h = .56 + .051 * scale + .026 * band - .31 * seam - .1 * edge - .155 * open_pores + .026 * grit
    save('lapis', color, h, .74 + .038 * scale + .12 * dark, 1 - .32 * seam - .19 * pits,
         np.zeros_like(u), 2.96)


def acanthus():
    # Four courses. Palmettes, running vine, key fret and vault coffers.
    # Each one occupies a quarter of the chart with a rolled coping above
    # and dentils below. Carved forms share aged leaf and limestone colors.
    scale, streak, grit, pits, band, crust = stone()
    row = np.floor(v * 4)
    x = (u * 4 + 0.5) % 1 - 0.5
    y = 0.5 - (v * 4 % 1)
    radius = np.hypot(x, y)
    theta = np.arctan2(y, x)
    petal = relief(radius, .263 + .089 * cos(theta * 10))
    crown = np.maximum.reduce([petal, relief(radius - .369, .019), relief(radius, .107) * 1.29])
    leaf = 0
    for k in range(-4, 5):
        a = k * .315
        dx, dy = x, y + .315
        length = .63 - abs(k) * .068
        t = (dx * sin(a) + dy * cos(a)) / length
        form = abs(dx * cos(a) - dy * sin(a)) / (.006 + .051 * sin(sat(t) * pi) ** .6)
        leaf = np.maximum(leaf, relief(form, 1) * sat(5 * t) * sat(6 * (1 - t)))
    leaf = np.maximum(leaf, relief(np.hypot(x, y + .29), .088))
    vine = .19 * sin(x * pi * 2)
    vine = np.maximum(relief(y - vine, .039), .82 * crown)
    key = 0
    path = [(-.5, .3), (.36, .3), (.36, -.124), (-.08, -.124), (-.08, .093), (.12, .093)]
    for flip in [1, -1]:
        for (a, b), (c, d) in zip(path, path[1:]):
            dx = np.maximum(0, abs(flip * x - .5 * (a + c)) - .5 * abs(c - a))
            dy = np.maximum(0, abs(flip * y - .5 * (b + d)) - .5 * abs(d - b))
            key = np.maximum(key, sat(1.8 - np.hypot(dx, dy) * 29))
    rim = np.maximum(abs(x), abs(y))
    vault = .67 * crown + .58 * relief(rim - .391, .033) + .36 * sat((rim - .424) * 32)
    carving = np.select([row == 0, row == 1, row == 2], [leaf, vine, key], default=vault)
    rail = np.maximum(relief(abs(y) - .44, .027), .6 * relief(abs(y) - .389, .014))
    bead = relief(np.hypot((x * 13 + .5) % 1 - .5, (y + .44) * 13), .394)
    h = np.maximum.reduce([carving, rail, bead * 1.13]) + scale * .013 - .063 * pits + .012 * grit
    gold = sat(h * 2.1) * sat(1.06 - .96 * crust - .23 * pits)
    metal = gold * np.where(row == 2, .64, .31)
    pigment = np.where(((row == 2) | (row == 0))[:, :, None], [.53, .19, .11], [.61, .43, .27])
    color = pigment + gold[:, :, None] * ([1, .83, .52] - pigment)
    color *= (.95 + .031 * scale + .013 * grit - .064 * streak - .07 * pits)[:, :, None]
    save('acanthus', color, h, .79 - .41 * metal, .83 + h * .14, metal, 2.4)


v, u = np.mgrid[:1024, :1024].astype('f') / 1024
lapis()
v, u = np.mgrid[:512, :512].astype('f') / 512
acanthus()
