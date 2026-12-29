"""Bake a two-sided sculpted relief from Giacomo Brogi's public-domain plate 4123.
Run python3 scripts/bake-augustus.py /path/to/Brogi.jpg. See public/rome/augustus.txt.
Offline dependencies: NumPy, SciPy and Pillow. No runtime model decoder.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import binary_closing, binary_fill_holes, distance_transform_edt, gaussian_filter, label
from scipy.spatial import Delaunay


def bake(file):
    luma = np.asarray(Image.open(file).convert('L'), dtype=float) / 255
    if luma.shape != (730, 570):
        raise ValueError("Expected the 570 by 730 full plate")
    y, x = np.indices(luma.shape)
    # Trace the marble, excluding the photographic mount and pedestal.
    mask = (luma > .106) & (y < 649) & (y < 625 + 19 * np.exp(-((x-254)/19)**2)) & (x < 420)
    labels, _ = label(binary_closing(mask, iterations=2))
    mask = labels == labels[186, 289]
    holes, _ = label(binary_fill_holes(mask) & ~mask)
    mask |= np.bincount(holes.ravel())[holes] < 230
    dist = gaussian_filter(distance_transform_edt(mask), 1.45)
    def oval(u, v, rx, ry):
        return np.exp(-((x-u)/rx)**2 - ((y-v)/ry)**2)

    # Estimate a softened profile from each chord, then set the high points
    # by hand. The cloak, breastplate and raised arm extend past the feet.
    bulge = np.sqrt(1 - np.maximum(0, 1-dist/51)**2)
    centre = 8 + 32*oval(108, 95, 70, 79) + 15*oval(282, 202, 114, 97)
    centre += 26*oval(364, 229, 36, 102) + 12*oval(229, 566, 32, 74)
    centre -= 19*oval(320, 536, 50, 92)
    relief = 38*bulge + 16*oval(272, 352, 106, 121) + 11*oval(264, 185, 79, 41)
    relief += 15*oval(266, 88, 22, 29) + 9*oval(268, 97, 7, 11)
    relief += 19*oval(250, 489, 22, 44) + 16*oval(319, 482, 22, 35)
    relief += 9*oval(167, 151, 41, 27) + 16*oval(362, 330, 18, 90)
    # Cuirass relief, fabric pleats and hair are high-frequency features.
    broad = gaussian_filter(luma, 6)
    detail = gaussian_filter(luma, 1.1) - broad
    front = centre + relief + 12*detail + 8*(broad-.5)
    back = centre - relief*.84
    edge = distance_transform_edt(mask) < 1.5
    front[edge] = centre[edge] + 1
    back[edge] = centre[edge] - 1
    # Preserve the silhouette, concentrating vertices on face and drapery.
    face = (x > 235) & (x < 316) & (y < 134)
    rich = (y < 429) & (np.abs(detail) > .042)
    keep = mask & ((edge & ((x+y)%3 == 0)) | ((dist < 5) & (x%5 == 0) & (y%5 == 0)) |
                    (face & (x%2 == 0) & (y%2 == 0)) |
                    (rich & (x%4 == 0) & (y%4 == 0)) | ((x%8 == 0) & (y%8 == 0)))
    xy = np.stack([x[keep], -y[keep]], axis=1)
    triangles = Delaunay(xy).simplices
    valid = np.ones(len(triangles), dtype=bool)
    for weights in [(1,1,1), (0,1,1), (1,0,1), (1,1,0)]:
        sample = np.average(xy[triangles], axis=1, weights=weights).round().astype(int)
        valid &= mask[-sample[:,1], sample[:,0]]
    triangles = triangles[valid]
    n = len(xy)
    # Join the outer and inner contours to give the relief solid edges.
    edges = np.concatenate([triangles[:, [i, (i+1)%3]] for i in range(3)])
    _, first, counts = np.unique(np.sort(edges, axis=1), axis=0, return_index=True, return_counts=True)
    a,b = edges[first[counts == 1]].T
    indices = np.concatenate([triangles, triangles[:,::-1]+n,
                              np.stack([a,a+n,b],axis=1),np.stack([b,a+n,b+n],axis=1)])
    assert n*2 < 65536
    shade = np.clip(.15 + .70*luma + .34*detail, .14, .96)
    z = np.concatenate([front[keep], back[keep]])
    tint = np.concatenate([shade[keep], .51 + .09*detail[keep]])
    points = np.column_stack([np.tile(xy[:,0]-270,2),np.tile(xy[:,1]+639,2), z, tint*255])
    # Relax the sides of the silhouette, keeping facial features intact.
    ends = np.concatenate([indices[:, [i, (i+1)%3]] for i in range(3)])
    left, right = ends.T
    weights = np.bincount(left, minlength=2*n).clip(1)
    amount = np.tile(np.where(face[keep], .14, np.where(dist[keep] < 6, .53, .27)), 2)

    for _ in range(4):
        for axis in range(3):
            avg = np.bincount(left, weights=points[right,axis], minlength=2*n)/weights
            points[:,axis] += amount*(avg-points[:,axis])
    payload = np.asarray([2*n, len(indices)], dtype='<u4').tobytes()
    payload += np.rint(points).astype('<i2').tobytes()
    payload += indices.astype('<u2').tobytes()
    Path('public/rome/augustus.bin').write_bytes(payload)
    print('vertices', n*2, 'triangles', len(indices), 'bytes', len(payload))


if __name__ == '__main__':
    bake(sys.argv[1])
