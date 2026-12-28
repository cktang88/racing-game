"""Prepare game maps from the Poly Haven source JPEGs listed in docs/pavement.md.
Usage: python3 scripts/bake-asphalt.py path/to/scans [output/road]
"""
from pathlib import Path
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

source = Path(sys.argv[1])
output = Path(sys.argv[2] if len(sys.argv) > 2 else "public/road")
output.mkdir(parents=True, exist_ok=True)


def save(key, pixels, quality):
    target = output / (key + ".webp")
    encoded = Image.fromarray(np.clip(pixels.round(), 0, 255).astype(np.uint8))
    encoded.save(target, quality=quality, method=6)
    print(key, target.stat().st_size, flush=True)


def low(field, sigma):
    return gaussian_filter(field, sigma, mode="wrap")


def normalized(field):
    return (field - field.mean()) / max(1e-5, field.std())


def stone(wet):
    # Keep normal, cavity and colour registered. Canvas overlay uses sRGB,
    # but the data textures are linear. A tile spans 2.25 metres.
    key = "clean_asphalt" if wet else "asphalt_pit_lane"
    prefix = "" if wet else "aggregate-"

    def read(part, side):
        f = source / (key + "_" + part + "_1k.jpg")
        tile = Image.open(f).convert("RGB").resize((side, side), Image.Resampling.LANCZOS)
        return np.asarray(tile, np.float32)

    colour = read("diff", 192)
    grey = colour.mean(2)
    # Keep the finest exposed stones through the car's moving shutter.
    # Large colour changes are supplied by the track-length maps.
    chip = normalized(grey - low(grey, 1.28))
    body = normalized(low(grey, 1.28) - low(grey, 8))
    mixed = (99 if wet else 109) + (22 if wet else 32) * chip + (10 if wet else 15) * body
    if not wet:
        # The pit lane contains a hooked seal and a narrow dark stitch.
        # Keep their local grains but leave long repairs to the wear atlas.
        y, x = np.mgrid[:192, :192]
        hook = ((x - 71) / 24)**2 + ((y - 85 + 0.37 * (x - 71)) / 9)**2
        stitch = ((x - 26) / 6.8)**2
        weight = np.clip(1.37 - np.minimum(hook, stitch), 0, 1)
        shifted = np.roll(mixed, (66, 44), axis=(0, 1))
        target = 109 + (shifted - 109) * 0.83 + chip * 5
        mixed += (target - mixed) * weight
    tint = [-1, 0, 2] if wet else [3.5, 0, -4]
    save("diff" if wet else "aggregate", mixed[:, :, None] + tint + (colour - grey[:, :, None]) * 0.32, 94)

    packed = read("arm", 512)
    # Pores that trap light are also less polished. Keep the original mean
    # response and broaden the narrow recorded range for a game camera.
    ao = packed[:, :, 0]
    cavities = normalized(ao - low(ao, 3.1))
    rough = packed[:, :, 1]
    finish = normalized(rough - low(rough, 16.0))
    packed[:, :, 0] = ao + 8.0 * cavities
    packed[:, :, 1] = rough.mean() + (10 if wet else 12) * finish - 8.0 * cavities
    packed[:, :, 2] = 0
    save(prefix + "arm", packed, 92)

    # Reconstruct full length normals after filtering and retain pits in
    # specular light. Image y and OpenGL tangent y point in opposite directions.
    slopes = (read("nor_gl", 512) - 127.5) / 127.5
    relief = low(cavities, 0.64)
    for i in [0, 1]:
        v = slopes[:, :, i]
        axis = 1 - i
        grad = np.roll(relief, 1, axis) - np.roll(relief, -1, axis)
        slopes[:, :, i] = (v - v.mean()) * (1.48 if wet else 1.14) + grad * (0.05 if wet else 0.021) * (1 - 2 * i)
    slopes /= np.maximum(1e-3, np.linalg.norm(slopes, axis=2, keepdims=True))
    save(prefix + "nor_gl", 127.5 * (1 + slopes), 94)


for weather in [False, True]:
    stone(weather)
