# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy==2.4.1"]
# ///
"""Bake the hero's five shapes into public/sculpture/hero-points.bin.

    uv run scripts/generate/generate-hero-sculpture.py

The shapes are the ones on github.com/cameronaaron (scripts/sculpture.py there).
They are baked, not generated in the browser, because the maths below is only
ever run once: a visitor needs 21KB of positions, not the code that found them.

Format: signed bytes, x y z per point, POINTS points per shape, shapes in the
order of SCULPTURE_SCENES in src/components/hero/hero-sculpture-engine.ts. A byte
of 127 is EXTENT. Points run from the top of each shape to the bottom, so one
shape pours into the next.
"""

import math
from pathlib import Path

import numpy as np

POINTS = 1400
EXTENT = 1.5
TARGET = Path(__file__).parents[2] / "public/sculpture/hero-points.bin"


def spread(points, count, rng):
    return points[rng.choice(len(points), count, replace=len(points) < count)]


def heart(count, rng):
    t = rng.uniform(0, 2 * math.pi, count * 6)
    x = 16 * np.sin(t) ** 3
    y = 13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t)
    bend = rng.uniform(-1, 1, len(t))
    bend = np.sign(bend) * np.round(np.abs(bend) * 6) / 6
    size = np.cos(bend * math.pi / 2 * .97) ** .75
    cloud = np.stack([x * size / 16, -(y * size + 2.5 * size) / 16, np.sin(bend * math.pi / 2) * .52], 1)
    pace = np.hypot(48 * np.sin(t) ** 2 * np.cos(t), -13 * np.sin(t) + 10 * np.sin(2 * t) + 6 * np.sin(3 * t) + 4 * np.sin(4 * t))
    weight = pace * size + .3
    return cloud[rng.choice(len(cloud), count, replace=False, p=weight / weight.sum())] * [1, 1.02, 1]


def helix(count, rng):
    strand = int(count * .34)
    t = np.linspace(-1, 1, strand)
    turn = t * math.pi * 2.1
    one = np.stack([.42 * np.cos(turn), t * 1.18, .42 * np.sin(turn)], 1)
    two = one * [-1, 1, -1]
    rungs = 17
    left = count - 2 * strand
    y = np.repeat(np.linspace(-1, 1, rungs), math.ceil(left / rungs))[:left]
    along = np.tile(np.linspace(-.92, .92, math.ceil(left / rungs)), rungs)[:left]
    bars = np.stack([.42 * np.cos(y * math.pi * 2.1) * along, y * 1.18, .42 * np.sin(y * math.pi * 2.1) * along], 1)
    cloud = np.concatenate([one, two, bars]) + rng.normal(0, .012, (count, 3))
    return cloud * [1, .85, 1]


def brain(count, rng):
    way = rng.normal(size=(400_000, 3))
    way /= np.linalg.norm(way, axis=1)[:, None]
    x, y, z = way.T
    fold = (np.sin(7 * x + 3.1 * np.sin(4 * y + 1)) + np.sin(8 * y + 2.7 * np.sin(5 * x + 2 * z))
            + np.sin(6 * z + 2.5 * np.sin(5 * y - 2)))
    keep = (np.abs(fold) < .16) & (y < .42) & (np.abs(z) > .07)
    top = way[keep] * [1.12, .84, .80]
    top[:, 1] -= .1 + .10 * top[:, 0] ** 2 * np.sign(-top[:, 1])
    small = way[(np.abs(np.sin(17 * y)) < .22)][:60_000] * [.36, .25, .44] + [.66, .46, 0]
    t = rng.uniform(0, 1, 8000)
    a = rng.uniform(0, 2 * math.pi, 8000)
    stem = np.stack([.34 + .12 * t + .1 * np.cos(a), .36 + .62 * t, .1 * np.sin(a)], 1)
    parts = [spread(top, int(count * .80), rng), spread(small, int(count * .13), rng)]
    return (np.concatenate([*parts, spread(stem, count - sum(map(len, parts)), rng)]) - [0, .08, 0]) * .92


def rocket(count, rng):
    def ring(size, y, radius):
        a = rng.uniform(0, 2 * math.pi, size)
        return np.stack([radius * np.cos(a), np.broadcast_to(y, size), radius * np.sin(a)], 1)

    body, nose, fins, bands = int(count * .30), int(count * .19), int(count * .16), int(count * .15)
    hull = ring(body, rng.uniform(-.55, .62, body), .25)
    t = rng.uniform(0, 1, nose) ** .8
    tip = ring(nose, -.55 - .62 * (1 - t), .25 * np.sqrt(np.clip(1 - (1 - t) ** 1.9, 0, 1)))
    belts = ring(bands, rng.choice([-.55, -.12, .3, .62], bands), .25)
    u, v = rng.uniform(0, 1, fins), rng.uniform(0, 1, fins)
    side = rng.integers(0, 4, fins) * math.pi / 2
    reach = .25 + .27 * u
    low = .30 + .34 * u + v * (.44 - .20 * u)
    fin = np.stack([reach * np.cos(side), low, reach * np.sin(side)], 1)
    fire = count - body - nose - fins - bands
    f = rng.uniform(0, 1, fire) ** 1.3
    flame = ring(fire, .68 + .62 * f, 1) * [1, 1, 1]
    flame[:, [0, 2]] *= (.2 * (1 - f) ** .7 * rng.uniform(.2, 1, fire))[:, None]
    cloud = np.concatenate([hull, tip, belts, fin, flame])
    return (cloud - [0, .1, 0]) * 1.04


def lock(count, rng):
    box, hoop = int(count * .62), int(count * .27)
    p = rng.uniform(-1, 1, (box, 3))
    edge = rng.integers(0, 3, box)
    side = np.where(rng.uniform(size=box) < .5, -1.0, 1.0)
    p[np.arange(box), edge] = side
    crisp = rng.uniform(size=box) < .45
    second = (edge + 1 + rng.integers(0, 2, box)) % 3
    p[crisp, second[crisp]] = np.sign(p[crisp, second[crisp]])
    case = p * [.66, .50, .27] + [0, .42, 0]
    a = rng.uniform(0, 2 * math.pi, hoop)
    s = rng.uniform(0, 1, hoop)
    arc = np.clip((s - .2) / .6, 0, 1) * math.pi
    drop = np.where(s < .2, .2 - s, np.where(s > .8, s - .8, 0)) * 1.4
    cx, cy = -.42 * np.cos(arc), -.38 - .42 * np.sin(arc) + drop
    out = .085 * np.cos(a)
    bow = np.stack([cx - out * np.cos(arc), cy - out * np.sin(arc), .085 * np.sin(a)], 1)
    rest = count - box - hoop
    r, a = np.sqrt(rng.uniform(0, 1, rest)) * .13, rng.uniform(0, 2 * math.pi, rest)
    hole = np.stack([r * np.cos(a), .34 + r * np.sin(a), np.full(rest, .29)], 1)
    slot = rng.uniform(size=rest) < .45
    hole[slot] = np.stack([rng.uniform(-.045, .045, slot.sum()), rng.uniform(.4, .68, slot.sum()), np.full(slot.sum(), .29)], 1)
    return np.concatenate([case, bow, hole])


SHAPES = [heart, helix, brain, rocket, lock]


def bake():
    baked = b""
    for seed, make in enumerate(SHAPES, 40):
        rng = np.random.default_rng(seed)
        cloud = make(POINTS, rng)
        cloud = cloud[np.argsort(cloud[:, 1] + rng.normal(0, .22, POINTS))]
        baked += np.round(cloud / EXTENT * 127).astype(np.int8).tobytes()
    return baked


if __name__ == "__main__":
    TARGET.parent.mkdir(exist_ok=True)
    TARGET.write_bytes(bake())
    print(f"{TARGET.name}: {TARGET.stat().st_size} bytes")
