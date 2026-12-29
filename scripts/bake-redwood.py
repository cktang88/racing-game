"""Bake the CC0 Metasequoia Bark scan into a matched 512 px WebP pair.
Usage: python scripts/bake-redwood.py /path/to/1k-jpg-directory
See public/spire/redwood-credits.txt. Requires Pillow and NumPy.
"""
from pathlib import Path
import sys
import numpy as np
from PIL import Image

source = Path(sys.argv[1])
out = Path('public/spire')


def read(name, mode):
    image = Image.open(source / f'metasequoia_bark_{name}_1k.jpg').convert(mode)
    return np.asarray(image.resize((512, 512), Image.Resampling.LANCZOS), dtype=float)


def save(name, pixels):
    Image.fromarray(np.clip(pixels, 0, 255).astype('uint8')).save(out / name, quality=75)


# Use scan occlusion to retain crevices even with the normal map off.
# Darken narrow channels relative to their own two flanking ridges. Wrap
# horizontally so the relief continues across the seam of the trunk.
color = read('diff', 'RGB')
ao = read('ao', 'L') / 220
height = read('disp', 'L')
slope = sum((np.roll(height, k, 1) - np.roll(height, -k, 1)) / k for k in (3, 7, 12))
ridge = height - sum(np.roll(height, k, 1) for k in (-24, -10, 10, 24)) / 4
shade = np.clip(1 + ridge * .026 + (height - 166) * .009, .24, 1.55)
color *= (shade * ao ** 1.33)[:, :, None]
color *= [1.03, 1.28, 1.48]
save('redwood.webp', color)

normal = read('nor_gl', 'RGB') / 127.5 - 1
normal[:, :, 0] += slope * .062
normal /= np.maximum(np.linalg.norm(normal, axis=2, keepdims=True), 1e-6)
save('redwood-n.webp', (normal + 1) * 127.5)
