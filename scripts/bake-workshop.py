"""Bake the static workshop's incident light in linear colour.

Run node scripts/garage-geometry.mjs first. Requires numpy, scipy, Pillow
and embreex. One texel gets an ambient visibility estimate, a short colour
bounce, and soft light from the actual overhead panels and wall lamps.
"""
from pathlib import Path
import os
import numpy as np
from PIL import Image
from scipy import ndimage
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh

SIZE = 2048
SAMPLES = int(os.getenv("SAMPLES", 64))
data = np.fromfile("artifacts/garage-geometry.f32", np.float32).reshape(-1, 3, 12)
rgb = data[:, 0, 8:11]
emit = data[:, 0, 11]
scene = rtcore_scene.EmbreeScene()
model = TriangleMesh(scene, np.ascontiguousarray(data[:, :, :3]))
rng = np.random.default_rng(732444)


def surfaces():
    # Pixel centres on an island boundary are inset slightly before projection.
    # This keeps the two sides of a cabinet from occluding each other.
    uv = data[:, :, 6:8].astype(np.float64) * SIZE - 0.5
    uv = np.rint(uv * 4) / 4
    lo = np.maximum(np.ceil(uv.min(axis=1) - .13).astype(int), 0)
    hi = np.minimum(np.floor(uv.max(axis=1) + .13).astype(int), SIZE - 1)
    span = np.maximum(0, hi - lo + 1)
    triangles = np.arange(len(data))
    lengths = np.prod(span, axis=1)
    image = np.zeros((SIZE, SIZE, 6), np.float32)
    for group in np.array_split(triangles, 150):
        ids = np.repeat(group, lengths[group])
        start = np.cumsum(lengths[group]) - lengths[group]
        offsets = np.arange(ids.size) - np.repeat(start, lengths[group])
        x = lo[ids, 0] + offsets % span[ids, 0]
        y = lo[ids, 1] + offsets // span[ids, 0]
        x0, y0, x1, y1, x2, y2 = uv[ids].reshape(-1, 6).T
        det = (y1-y2)*(x0-x2) + (x2-x1)*(y0-y2)
        det[np.abs(det) < .0001] = np.nan
        u = ((y1-y2)*(x-x2) + (x2-x1)*(y-y2))/det
        v = ((y2-y0)*(x-x2) + (x0-x2)*(y-y2))/det
        w = 1-u-v
        good = (np.minimum(np.minimum(u, v), w) > -.002)
        weights = np.column_stack((u[good], v[good], w[good])).astype(np.float32)
        weights = .996*weights + .004/3
        image[y[good], x[good]] = (data[ids[good], :, :6]*weights[:, :, None]).sum(axis=1)
    z, x = np.nonzero((image[:, :, 3:]**2).sum(axis=2) > .01)
    return x, z, image[z, x]


def length(v):
    return np.sqrt(np.einsum("ij,ij->i", v, v)).clip(1e-6)


def sphere(n):
    a = rng.uniform(-1, 1, n).astype(np.float32)
    b = rng.uniform(0, 2*np.pi, n).astype(np.float32)
    r = np.sqrt(1-a*a)
    return np.column_stack((r*np.sin(b), a, r*np.cos(b)))


def lighting(geometry):
    n = geometry[:, 3:]
    n /= length(n)[:, None]
    p = geometry[:, :3] + n*.006
    ambient = np.zeros_like(p)
    # Cosine sampling by adding the surface normal to a uniform sphere point.
    for _ in range(SAMPLES):
        d = n+sphere(len(n))
        d /= length(d)[:, None]
        hit = scene.run(p, d, output=1)
        dist, surface = hit["tfar"], hit["primID"]
        available = (dist/(dist+.79))**1.69
        bounced = (rgb[surface]*(1-emit[surface, None]))*.16
        sky = np.asarray([.36, .42, .54], np.float32)
        light = np.where((surface == -1)[:, None], sky*1.29, sky+bounced)
        ambient += light*(.054+.946*available[:, None]) / SAMPLES

    def panel(center, axis1, axis2, colour, samples=4):
        mid = np.asarray(center, np.float32)
        # Reject the backs and distant objects before shadow ray creation.
        toward = mid-p
        d = length(toward)
        reachable = (d < 12.3) & ((toward*n).sum(axis=1) > -.42)
        if not reachable.any():
            return
        a, b = p[reachable], n[reachable]
        total = np.zeros(len(a), np.float32)
        for _ in range(samples):
            delta = (mid-a) + rng.uniform(-1, 1, (len(a), 2)).astype(np.float32) @ np.asarray([axis1, axis2], np.float32)
            dist = length(delta)
            delta /= dist[:, None]
            cosine = np.maximum(0, (delta*b).sum(axis=1))
            shadow = scene.run(a, delta, query="DISTANCE")
            total += (shadow > dist-.023)*cosine / (dist**2+1.3)
        ambient[reachable] += (total/samples)[:, None]*np.asarray(colour, np.float32)

    for side in [-1, 1]:
        for z in [-2.71, 2.71]:
            panel((side*2.055, 4.681, z), (.624, 0, 0), (0, 0, 2.455), [4.9, 5.3, 6.25])
            panel((side*4.445, 3.765, z), (.123, .122*side, 0), (0, 0, 2.438), [2.8, 3.4, 4.56])
        panel((5.6*side, 2.624, -8.388), (1.968, 0, 0), (0, 0, .088), [1.89, 2.96, 3.8], 7)
        panel((3.129*side, 2.76, -8.415), (0, 1.45, 0), (.04, 0, 0), [2.28, .335, .04])
        panel((3.129*side, 2.76, 8.415), (0, 1.45, 0), (.04, 0, 0), [.86, 1.55, 1.82])
    panel((-8.51, 3.744, 0), (0, .723, 0), (0, 0, 4.05), [4.83, 5.87, 7.515], 7)
    return np.clip(ambient, 0, 2.25)


x, y, g = surfaces()
print(len(x), "surface samples", flush=True)
output = np.zeros((SIZE, SIZE, 3), np.float32)
for first in range(0, len(g), 65536):
    ids = slice(first, first+65536)
    output[y[ids], x[ids]] = lighting(g[ids])
    if first % (65536*5) == 0:
        print(first, np.mean(output[y[ids], x[ids]], axis=0), flush=True)
# Dilation for anisotropic and mip filtering. Do not carry a bright
# reflective seam across the whole unused section of the atlas.
mask = np.ones((SIZE, SIZE), bool)
mask[y, x] = False
dist, nearest = ndimage.distance_transform_edt(mask, return_indices=True)
output = output[nearest[0], nearest[1]]
output[dist > 6] = .51
for i in range(3):
    output[:, :, i] = ndimage.gaussian_filter(output[:, :, i], .55)
result = Image.fromarray(np.round(output[::-1]*(255/2.25)).astype(np.uint8))
path = Path("public/garage/lighting.webp")
result.save(path, quality=92, method=5)
print("Wrote", path, path.stat().st_size, "bytes")
