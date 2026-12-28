"""Run node scripts/basin-geometry.mjs first. Requires the same dependencies
as bake-workshop.py. Trace the loaded road decks, displaced rock, cactus
arms and masked shrubs, then compress the visibility into one channel.
"""
import json
import os
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh

cfg = json.loads(Path("artifacts/basin.json").read_text())
start = cfg["basin"]
size = start["pixels"]
rng = np.random.default_rng(46191)
samples = int(os.getenv("SAMPLES", 20))
data = np.fromfile("artifacts/basin.f32", np.float32)
alpha = np.asarray(Image.open('public/caldera/scrub.webp'))[:, :, 3]
sun = np.asarray(cfg['sun'], np.float32)
sun /= np.linalg.norm(sun)


def load():
    opaque, earth, brush = [], [], []
    at = 0
    maps = {}
    for layer in cfg["layers"]:
        name = layer["name"]
        relief = layer.get("map")
        stride = 8 if relief else 5 if layer.get('alpha') else 3
        stop = at + layer['count']*stride
        part = data[at:stop].reshape(-1, stride)
        at = stop
        if stride == 5:
            brush.append(part)
            continue
        if relief:
            if relief not in maps:
                path = Path("public/caldera", relief + ".webp")
                maps[relief] = np.asarray(Image.open(path).convert("L"), np.float32)
            tile = maps[relief]
            xy = np.array([1-part[:, 7], part[:, 6]]) * np.array(tile.shape)[:, None] - .5
            h = ndimage.map_coordinates(tile, xy, order=1, mode="grid-wrap") / 255
            part[:, :3] += part[:, 3:6]*(h*layer['scale']+layer['bias'])[:, None]
        if name.endswith(("earth", "brine")):
            earth.append(part)
        opaque.append(part[:, :3])
    assert at == len(data)
    scene, floor = rtcore_scene.EmbreeScene(), rtcore_scene.EmbreeScene()
    cards = np.vstack(brush)
    objects = np.vstack([cards[:, :3], *opaque])
    # Keep the source meshes alive throughout the bake.
    a = TriangleMesh(scene, np.ascontiguousarray(objects).reshape(-1, 3, 3))
    b = TriangleMesh(floor, np.vstack(earth).reshape(-1, 3, 3))
    return scene, floor, cards[:, 3:].reshape(-1, 3, 2), a, b


scene, floor, charts, objects, soil = load()
cutout = int(np.ceil(next(x["alpha"] for x in cfg["layers"] if x.get("alpha")) * 255))


def visibility(origins, directions, threshold, direct=False):
    # Continue through the transparent parts of leaf cards. Broad dark
    # frames under shrubs would be visible when looking down from a bridge.
    result = np.ones(len(origins), np.float32)
    live = np.arange(len(origins))
    offset = np.zeros(len(origins), np.float32)
    for _ in range(12):
        hit = scene.run(origins, directions, output=1)
        ids = hit['primID']
        card = (ids >= 0) & (ids < len(charts))
        depth = hit['tfar']
        if direct:
            result[live] = ids == -1
        else:
            result[live] = (depth + offset) / (depth + offset + 1.85)
        if not np.any(card):
            break
        u, v = hit["u"][card], hit["v"][card]
        bary = np.column_stack([1-u-v, u, v])
        xy = np.einsum("ij,ijk->ik", bary, charts[ids[card]])
        ix = (xy[:, 0]*alpha.shape[1]).astype(int) % alpha.shape[1]
        iy = ((1-xy[:, 1])*alpha.shape[0]).astype(int) % alpha.shape[0]
        keep = np.flatnonzero(card)[alpha[iy, ix] < threshold]
        if not len(keep):
            break
        directions = directions[keep]
        travel = depth[keep] + .002
        origins = origins[keep] + directions*travel[:, None]
        offset = offset[keep]+travel
        live = live[keep]
    return result


def trace(n, direct):
    out = np.empty((n, n), np.float32)
    step = start["size"]/n
    for boundary in range(0, n, 128):
        z, x = np.mgrid[boundary:boundary+128, :n].astype(np.float32).reshape(2, -1)
        q = np.column_stack((start["x"]+(x+.5)*step, np.full_like(x, 140),
                             start["z"]+(z+.5)*step))
        hit = floor.run(q, np.broadcast_to(np.float32([0, -1, 0]), q.shape).copy(), output=1)
        q[:, 1] -= hit['tfar']-.036
        nrm = hit['Ng']
        nrm /= np.linalg.norm(nrm, axis=1)[:, None]
        nrm *= np.sign(nrm[:, 1:2])
        gain = np.zeros(len(q), np.float32)
        rays = max(1, samples//8) if direct else samples
        for i in range(rays):
            if direct:
                raysun = sun + rng.uniform(-.009, .009, 3).astype(np.float32)
                ray = np.broadcast_to(raysun, q.shape).copy()
            else:
                y = rng.uniform(-1, 1, len(q)).astype(np.float32)
                phi = rng.uniform(0, 2*np.pi, len(q)).astype(np.float32)
                r = np.sqrt(1-y*y)
                ray = nrm + np.column_stack((r*np.sin(phi), y, r*np.cos(phi)))
                ray /= np.linalg.norm(ray, axis=1)[:, None]
            gain += visibility(q, ray, cutout, direct) / rays
        out[boundary:boundary+128] = gain.reshape(128, n)
        print("sun" if direct else "sky", boundary+128, n, flush=True)
    return out


sky = ndimage.zoom(ndimage.gaussian_filter(trace(size//2, False), .62), 2, order=1)
sunlight = ndimage.gaussian_filter(trace(size, True), .58)
exposure = (.2 + .80*sky)*(.31 + .69*sunlight)
# Level the outer ring where the ground UV is clamped.
ramp = np.clip(np.minimum(np.arange(size), np.arange(size)[::-1])/18, 0, 1)
exposure = 1-(1-exposure)*np.minimum.outer(ramp, ramp)
path = Path('public/caldera/floor.webp')
Image.fromarray(np.rint(exposure*255).astype(np.uint8)).save(path, quality=88, method=5)
print(path, path.stat().st_size)
