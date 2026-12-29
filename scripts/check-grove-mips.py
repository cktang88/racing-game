"""Check each branch cell in isolation with a box filter (NumPy and Pillow).

Run from the repo root. This measures coverage before angled viewing,
anisotropic filtering and the shader's grazing-angle rejection.
"""
import numpy as np
from PIL import Image

alpha = Image.open('public/lido/groves.webp').getchannel('A')
size = alpha.width // 4
assert alpha.size == (1536, 1536)
for i in range(5):
    x, y = (i % 4) * size, (i // 4) * size
    tile = alpha.crop((x, y, x + size, y + size))
    levels = [np.asarray(tile.resize((n, n), Image.Resampling.BOX))
              for n in (384, 192, 96, 48, 24, 12)]
    for cutoff in (0.36, 0.50):
        coverage = [np.mean(level >= cutoff * 255) for level in levels]
        print(i, cutoff, ' '.join(f'{c:.1%}' for c in coverage))
        if cutoff == 0.50:
            assert max(abs(c - coverage[0]) for c in coverage) < 0.04
