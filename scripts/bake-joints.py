"""Extract a small linear mask of cracks and tyre arcs for bake-wear.mjs.
Usage: python3 scripts/bake-joints.py /path/to/aerial_asphalt_01_diff_4k.jpg
The 30 m survey by Rob Tuytel is listed in docs/pavement.md.
"""
from pathlib import Path
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, minimum_filter

surface = np.asarray(Image.open(sys.argv[1]).convert('L'), dtype=np.float32)
assert surface.shape == (4096, 4096)


def blur(x, sigma):
    return gaussian_filter(x, sigma, mode='wrap')


# Separate a narrow crack from the bed around it. Reject individual dark
# stones by measuring persistence over a few centimetres. Widen only the
# darkest joints, representing the bead of hot sealant along their edges.
small = blur(surface, 1.9)
wide = blur(surface, 7.2)
value = wide - small
joint = minimum_filter(np.clip((value - 4) / 19, 0, 1), 2, mode='wrap')
seal = -minimum_filter(-joint, 8, mode='wrap')
arcs = np.clip((blur(wide, 23) - wide - 1.9) / 10, 0, 1)
density = 0.85 * joint + 0.44 * seal + 0.84 * arcs
# The survey has longitudinal seams across its lower quarter. Rotate the
# texture so that its Y axis runs along the road.
field = density.reshape(512, 8, 512, 8).mean(axis=(1, 3)).T
mask = Image.fromarray(np.uint8(np.clip((field - 0.07) * 320, 0, 255)))
directory = Path(__file__).resolve().parent / 'source'
directory.mkdir(exist_ok=True)
mask.save(directory / 'joints.webp', quality=84, method=6)
