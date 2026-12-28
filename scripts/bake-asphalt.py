"""Build the asphalt maps from the Poly Haven JPEGs listed in docs/pavement.md.
Usage: python3 scripts/bake-asphalt.py path/to/scans [output/road]
"""
from pathlib import Path
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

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


def normalized(field, wet):
    z = (field - field.mean()) / max(1e-5, field.std())
    return z if wet else np.clip(z, -4, 4)


def pit_lane(image, part, side):
    """Vary the grain across a 4.5 m square, using the same coordinates for all three maps."""
    pixels = np.array(image, dtype=np.float32)
    if pixels.shape != (1024, 1024, 3):
        raise ValueError("Expected the 1K pit lane source")
    if part == "diff":
        # Suppress a dark stitch and hook that would repeat over all lanes.
        # Lay down the visible repairs later using circuit coordinates.
        y, x = (np.mgrid[:1024, :1024].astype(np.float32) + 0.5) * 192 / 1024 - 0.5
        hook = ((x - 71) / 24)**2 + ((y - 85 + 0.37 * (x - 71)) / 9)**2
        stitch = ((x - 26) / 6.8)**2
        w = np.clip(1.37 - np.minimum(hook, stitch), 0, 1)
        shifted = np.roll(pixels, (352, 235), axis=(0, 1))
        pixels += (shifted - pixels) * w[..., None]

    # Cross the scan twice. The offset and its derivatives wrap exactly
    # at both edges. Sample twice per axis before filtering to the mip base.
    n = 2 * side
    y, x = (np.mgrid[:n, :n].astype(np.float32) + 0.5) / n
    tau = 2 * np.pi
    u = 2*x + 0.061*np.sin(tau*(y+0.25)) + 0.043*np.sin(tau*(x+y)) + 0.021*np.sin(tau*(2*y-x))
    v = 2*y + 0.052*np.sin(tau*(x+0.45)) + 0.049*np.sin(tau*(y-x+0.15)) + 0.016*np.sin(tau*(x+2*y))
    coords = np.array([v, u], np.float32) * 1024 - 0.5
    tile = np.stack([
        map_coordinates(channel, coords, order=1, mode="grid-wrap")
        for channel in np.moveaxis(pixels, 2, 0)
    ], axis=2)

    if part == "nor_gl":
        # Transform the slopes by the transposed Jacobian of the new UVs.
        # Divide out the two windings. OpenGL +Y points up the image.
        uy, ux = (component * side for component in np.gradient(u))
        vy, vx = (component * side for component in np.gradient(v))
        if (ux * vy - uy * vx).min() <= 0:
            raise ValueError("Fold in the asphalt projection")
        sx, sy = tile[:, :, 0] - 127.5, tile[:, :, 1] - 127.5
        tile[:, :, 0] = sx * ux - sy * vx + 127.5
        tile[:, :, 1] = sy * vy - sx * uy + 127.5

    rgb = Image.fromarray(np.uint8(np.clip(np.rint(tile), 0, 255)))
    return rgb.resize((side, side), Image.Resampling.LANCZOS)


def stone(wet):
    key = "clean_asphalt" if wet else "asphalt_pit_lane"
    prefix = "" if wet else "aggregate-"

    def read(part, side):
        path = source / (key + "_" + part + "_1k.jpg")
        with Image.open(path) as image:
            layer = image.convert("RGB")
        if wet:
            tile = layer.resize((side, side), Image.Resampling.LANCZOS)
        else:
            tile = pit_lane(layer, part, side)
        return np.array(tile, dtype=np.float32)

    # One colour sample per texel in the 1536² sRGB canvas. The paint,
    # base colour and wheel paths are composited in the runtime texture.
    colour = read("diff", 192 if wet else 384)
    grey = colour.mean(2)
    chip = normalized(grey - low(grey, 1.28), wet)
    body = normalized(low(grey, 1.28) - low(grey, 8), wet)
    mixed = (99 if wet else 109) + (22 if wet else 32) * chip + (10 if wet else 15) * body
    tint = [-1, 0, 2] if wet else [3.5, 0, -4]
    save("diff" if wet else "aggregate", mixed[:, :, None] + tint + (colour - grey[:, :, None]) * 0.32, 94)

    # Linear data. Pores that trap light are less polished. Keep the
    # original mean response and broaden the range for the chase camera.
    packed = read("arm", 512)
    ao = packed[:, :, 0]
    cavities = normalized(ao - low(ao, 3.1 if wet else 2.4), wet)
    rough = packed[:, :, 1]
    finish = normalized(rough - low(rough, 16 if wet else 11), wet)
    if wet:
        packed[:, :, 0] = ao + 8 * cavities
        packed[:, :, 1] = rough.mean() + 10 * finish - 8 * cavities
    else:
        packed[:, :, 0] = 230 + 5 * normalized(ao, wet) + 9 * cavities
        packed[:, :, 1] = 212 + 13 * finish - 9 * cavities
    packed[:, :, 2] = 0
    save(prefix + "arm", packed, 92 if wet else 87)

    # Restore full length normals and retain the same pits in the sun path.
    slopes = (read("nor_gl", 512) - 127.5) / 127.5
    relief = low(cavities, 0.64 if wet else 0.59)
    if not wet:
        # The broad slope belongs to the road mesh. Retain some uneven
        # paving but suppress a repeated lean across the scanned patch.
        for v in np.moveaxis(slopes[:, :, :2], 2, 0):
            v -= 0.63 * low(v, 5.8)
    scale = 1.48 if wet else 0.079 / slopes[:, :, :2].std()
    for i in [0, 1]:
        v = slopes[:, :, i]
        axis = 1 - i
        grad = np.roll(relief, 1, axis) - np.roll(relief, -1, axis)
        slopes[:, :, i] = (v - v.mean()) * scale + grad * (0.05 if wet else 0.022) * (1 - 2 * i)
    slopes /= np.maximum(1e-3, np.linalg.norm(slopes, axis=2, keepdims=True))
    save(prefix + "nor_gl", 127.5 * (1 + slopes), 94 if wet else 91)


for weather in [False, True]:
    stone(weather)
