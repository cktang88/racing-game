"""Build Bellfort's bay and dapple grey from the englandrpg horse tools.

python scripts/bake-coursers.py ../englandrpg
The generated file contains two levels of skin and a single 120 Hz canter.
The pony generator, coat model, anatomical joint weights and gait source
are from englandrpg (MIT, see public/vale/LICENSE-englandrpg.txt).
"""
from pathlib import Path
from math import acos, atan2, cos, pi, sin, sqrt, tau
import sys
import struct

import numpy as np
from scipy.interpolate import PchipInterpolator

sys.path.insert(0, str(Path(sys.argv[1]) / "tools/beasts"))
import coat
import mesh
import pony
import rig


SCALE = 1.58 / 1.313
SPEED = 9.1
FRAMES = 54
STRIDE = SPEED * FRAMES / (120 * SCALE)
ROOT = Path(__file__).resolve().parents[1]
k = rig.Skeleton()
# Work in the source's sagittal plane. Negative real is forward, imaginary
# is up. Complex multiplication rotates an entire chain around its pivot.
at = k.at[:, 1] + 1j * k.at[:, 2]
seat = k.points["seat"][1]
assert list(seat) == [0, -0.07, 1.313]


def curve(times, values):
    return PchipInterpolator(times, values)


# Adapted from src/beasts/gait.rs. A canter has a leading foreleg,
# an almost simultaneous diagonal pair, a hind strike and suspension.
lift = [
    curve([0, .08, .2, .33, .47, .60, .74, .89, 1], [0, .12, .6, 1, .78, .46, .34, .22, 0]),
    curve([0, .08, .2, .32, .46, .62, .78, .92, 1], [0, .14, .66, 1, .84, .52, .32, .14, 0]),
]
tip = [
    curve([0, .10, .23, .36, .50, .66, .80, .92, 1], [.45, .76, .98, 1, .74, .27, -.02, -.09, 0]),
    curve([0, .10, .22, .34, .50, .66, .80, .92, 1], [.47, .80, 1, .94, .58, .20, -.03, -.1, 0]),
]
knee = curve([0, .09, .23, .38, .52, .66, .79, .9, 1], [.08, .32, .82, 1, .90, .52, .14, 0, 0])
lands = [.47, .26, .23, 0]


def rotate(degrees):
    a = degrees * pi / 180
    return complex(cos(a), sin(a))


def unit(z):
    return z / abs(z)


def pose(phase):
    spin = np.ones(len(k.names), dtype=complex)
    move = np.zeros(len(k.names), dtype=complex)

    def point(i, p):
        return spin[i] * p + move[i]

    def set_joint(i, rotation, position):
        spin[i] = rotation
        move[i] = position - rotation * at[i]

    def bend(i, angle=0):
        parent = k.by[i]
        set_joint(i, spin[parent] * rotate(angle), point(parent, at[i]))

    # Keep the saddle close to the centre of the barrel as the withers
    # rise and the hindquarters extend. The mane and tail trail the spine.
    wave = lambda peak: cos(tau * (phase - peak))
    rise, rock = .036 * wave(.92), .032 * wave(0)
    pitch = atan2(-2 * rock, .925)
    set_joint(0, complex(cos(pitch), sin(pitch)), at[0] + 1j * (rise + .23 * rock - .031))
    neck = -4 + 6 * wave(.62)
    for i in range(1, len(k.names)):
        bend(i, {1: -5 * wave(.97), 2: .6 * neck, 3: .4 * neck, 5: 3 - 3 * wave(.62),
                 9: 4 * wave(.87), 10: 3 * wave(.06)}.get(i, 0))
    for i, share in enumerate([1, .52, -.15, -.18, -.16, -.14]):
        bend(17 + i, share * 32 + (6 if i == 0 else 3) * wave(.3 + .1 * i))

    # Each planted toe travels back by exactly the distance covered by
    # the body. The unloaded hoof rolls over that toe before it swings.
    for hoof, strike in enumerate(lands):
        hind = int(hoof >= 2)
        left = hoof & 1
        name = ("hind" if hind else "fore") + "-toe-" + ("left" if left else "right")
        coffin, p = k.points[name]
        toe = complex(p[1], p[2])
        ankle = coffin - 1
        start = k["hip-left" if left else "hip-right"] if hind else k["shoulder-left" if left else "shoulder-right"]
        hold = .275 if hind else .245
        f = (phase - strike) % 1
        u = max(0, (f - hold) / (1 - hold))
        reach = STRIDE * (f - .5 * hold - u * u * (3 - 2 * u)) + (-.05 if hind else .01)
        high = (.154 if hind else .208) * float(lift[hind](u))
        if u == 0:
            leave = max(0, 1 - (hold - f) / .122, (reach - .17) / .29)
            leave = min(1, leave)
            angle = (98 if hind else 112) * float(tip[hind](0)) * leave**2
            flex = 84 * .08 * leave**3
            give = 19 * sin(pi * f / hold)
        else:
            angle = (98 if hind else 112) * float(tip[hind](u))
            flex = 84 * float(knee(u))
            give = 15 * sin(pi * u**.8)**2
        sole = rotate(angle)
        pastern = sole * rotate(-give)
        foot = toe + reach + 1j * high + sole * (at[coffin] - toe)
        target = foot + pastern * (at[ankle] - at[coffin])
        if not hind:
            bend(start - 1, 20 * reach)
        pelvis = point(k.by[start], at[start])
        # Closed-form leg solve. The stifle and hock flex in opposition.
        # At the front the measured knee flexion shortens the lower link.
        a, b, c = np.diff(at[start : ankle + 1])
        upper = a + c if hind else a
        lower = b if hind else b + rotate(flex) * c
        distance = abs(target - pelvis)
        dot = (distance**2 - abs(upper)**2 - abs(lower)**2) / (2 * abs(upper) * abs(lower))
        fold = acos(np.clip(dot, -1., 1.))
        relative = unit(upper / lower) * complex(cos(fold), (1 if hind else -1) * sin(fold))
        top = unit((target - pelvis) / (upper + relative * lower))
        mid = top * relative
        bottom = top if hind else mid * rotate(flex)
        # The scapula slides a little against the ribcage at full reach.
        socket = target - top * a - mid * b - bottom * c
        assert abs(socket - pelvis) < .13, (phase, name, abs(socket - pelvis))
        set_joint(start, top, socket)
        set_joint(start + 1, mid, socket + top * a)
        set_joint(start + 2, bottom, target - bottom * c)
        set_joint(ankle, pastern, target)
        set_joint(coffin, sole, foot)
        assert abs(point(coffin, toe) - (toe + reach + 1j * high)) < 1e-5
    # Rebase the run down Three's -Z axis with the saddle above the origin.
    translation = (move + (spin - 1) * seat[1]) * SCALE
    return np.stack([spin.real, spin.imag, translation.imag, translation.real], 1)


def skin(out, surface, budget):
    p, t = mesh.reduce(*surface, budget)
    n = mesh.normals(p, t)
    w, _ = rig.weigh(p, t, k)
    hold = rig.three(w)
    place = coat.Place(p, n)
    occlusion = np.clip(1 - .78 * rig.hollows(p, n, t), .39, 1.08)
    # An interleaved 20-byte vertex carries both coats. The third skin
    # weight is implicit, so quantisation never pulls a seam apart.
    vertices = np.zeros(len(p), dtype=[("p", "<i2", 3), ("n", "i1", 3), ("bay","u1",3),
                                      ("grey","u1",3), ("index", "u1", 3), ("weight","u1",2)])
    def axes(p):
        return p[:, [0, 2, 1]] * [-1, 1, 1]
    vertices["p"] = np.rint(axes(p - [0, seat[1], 0]) * SCALE * 10000)
    vertices["n"] = np.rint(axes(n) * 127)
    for name in ("bay", "grey"):
        c = coat.coat(place, name)[0] * occlusion[:,None]
        vertices[name] = np.rint(coat.picture(c) * 255)
    vertices["index"] = hold["joint"][:,:3]
    vertices["weight"] = np.rint(hold["weight"] / 257)
    assert np.max(vertices["weight"].sum(1)) <= 255
    out.write(struct.pack("<HH", len(p), len(t)))
    out.write(vertices.tobytes())
    out.write(t.astype("<u2").tobytes())


if __name__ == "__main__":
    samples = np.stack([pose(i / FRAMES) for i in range(FRAMES)])
    assert np.max(abs(samples)) < 3.999 and np.allclose(samples[0], pose(1))
    surface = mesh.surface(pony.body(.006, .0027))
    with (ROOT / "public/vale/coursers.bin").open("wb") as out:
        out.write(struct.pack("<4sHH", b"BV01", len(k.names), FRAMES))
        out.write(np.rint(samples * 8192).astype("<i2").tobytes())
        for count in (14800, 5200):
            skin(out, surface, count)
