"""The Particle Sphere face's animation: a pixel-exact port of the Three.js design.

The design draws 8700 dots with a WebGL shader. Watch Face Format has no shaders, so the same
maths runs here and the watch plays the result as animated pictures: a seamless idle loop and
one picture per tap effect (shockwave, supernova, vortex). Random numbers, particle order,
projection and blending all follow the design, at its size on a 450 x 450 screen.

Everything is deterministic: regenerating gives identical frames.
"""

import math

import numpy as np
from PIL import Image

SIZE = 450
STREAMS, PER_STREAM = 290, 30
LOOP = 1.5  # seconds for a particle to reach the next one's place
RADIUS = 161  # sphere radius on the design's 600 px screen
DISTANCE = 2.2  # camera distance in sphere radii
DOT = 1.6  # average dot diameter on the 600 px screen
FIT = SIZE / 600
FOCAL = RADIUS * FIT * math.sqrt(DISTANCE * DISTANCE - 1)
EFFECT = 2.4  # seconds
EFFECTS = ("shockwave", "supernova", "vortex")
FPS = 20
LOOP_FRAMES = round(LOOP * FPS)
EFFECT_FPS = 15
EFFECT_FRAMES = round(EFFECT * EFFECT_FPS) + 1  # the last frame is the sphere at rest again

# Particle spread: 60 latitude bands of 3 degrees each, from the south pole to the north pole.
LATITUDE_SPREAD = [
    48, 163, 236, 254, 266, 319, 279, 234, 194, 148,
    121, 122, 89, 67, 131, 167, 170, 170, 88, 147,
    100, 122, 152, 104, 55, 43, 39, 40, 41, 10,
    3, 6, 0, 35, 51, 23, 38, 52, 62, 42,
    79, 60, 148, 173, 123, 142, 184, 190, 164, 192,
    218, 253, 228, 237, 300, 297, 245, 230, 155, 43,
]


def seeded(seed):
    """The design's random generator (mulberry32)."""
    mask = 0xFFFFFFFF
    while True:
        seed = (seed + 0x6D2B79F5) & mask
        t = ((seed ^ (seed >> 15)) * (1 | seed)) & mask
        t = (((t + (((t ^ (t >> 7)) * (61 | t)) & mask)) & mask) ^ t) & mask
        yield ((t ^ (t >> 14)) & mask) / 4294967296


def particles():
    """(latitude, start angle, radius, wave phases[n, 4], size) of every particle."""
    gen = seeded(7)

    def random():
        return next(gen)

    def rand(low, high):
        return low + random() * (high - low)

    total = sum(LATITUDE_SPREAD)

    def latitude_at(u):
        target, band = u * total, 0
        while target > LATITUDE_SPREAD[band]:
            target -= LATITUDE_SPREAD[band]
            band += 1
        within = band + target / LATITUDE_SPREAD[band]
        return -math.pi / 2 + within * (math.pi / len(LATITUDE_SPREAD))

    latitudes = [latitude_at((s + random()) / STREAMS) for s in range(STREAMS)]
    for s in range(STREAMS - 1, 0, -1):
        k = int(random() * (s + 1))
        latitudes[s], latitudes[k] = latitudes[k], latitudes[s]

    rows = []
    for s in range(STREAMS):
        offset = random()
        radius = rand(0.985, 1.012)
        phases = [rand(0, math.pi * 2) for _ in range(4)]
        size = rand(0.75, 1.15) if random() < 0.9 else rand(1.15, 1.35)
        for j in range(PER_STREAM):
            angle = (j + offset) / PER_STREAM * math.pi * 2
            rows.append((latitudes[s], angle, radius, *phases, size))
    table = np.array(rows)
    return table[:, 0], table[:, 1], table[:, 2], table[:, 3:7], table[:, 7]


PARTICLES = particles()


def smoothstep(low, high, x):
    t = np.clip((x - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def spin(p, a):
    """Turns points about the vertical axis."""
    c, s = np.cos(a), np.sin(a)
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    return np.stack([c * x + s * z, y, c * z - s * x], axis=1)


def vertices(time, effect=None, progress=0.0, hit=(0.0, 0.0, 1.0)):
    """The vertex shader: screen x, y, dot diameter and grey level of every particle.

    time: seconds into the loop. effect: one of EFFECTS, at `progress` 0..1; `hit` is the
    clicked point on the sphere (the shockwave starts there).
    """
    latitude, angle, ring_radius, wave, size = PARTICLES
    slot = math.pi * 2 / PER_STREAM
    angle = angle + (time / LOOP) % 1 * slot
    latitude = latitude + (0.022 * np.sin(3 * angle + wave[:, 0])
                           + 0.015 * np.sin(7 * angle + wave[:, 1])
                           + 0.010 * np.sin(13 * angle + wave[:, 2])
                           + 0.008 * np.sin(43 * angle + wave[:, 3]))
    size = size * (1 + 0.3 * np.sin(17 * angle + wave[:, 1] * 3))
    angle = angle + (0.050 * np.sin(11 * angle + wave[:, 2] * 2)
                     + 0.015 * np.sin(37 * angle + wave[:, 0] * 3))
    radius = ring_radius + (0.008 * np.sin(5 * angle + wave[:, 3])
                            + 0.005 * np.sin(11 * angle + 2 * wave[:, 0]))
    p = np.stack([radius * np.cos(latitude) * np.sin(angle),
                  radius * np.sin(latitude),
                  radius * np.cos(latitude) * np.cos(angle)], axis=1)

    glow = np.zeros(len(size))
    if effect is not None and 0 <= progress < 1:
        t = progress
        home = p.copy()
        direction = home / np.linalg.norm(home, axis=1)[:, None]
        env = math.sin(math.pi * math.sqrt(t)) ** 2
        fade = 1 - float(smoothstep(0.7, 1.0, t))
        if effect == "shockwave":
            d = np.arccos(np.clip(direction @ np.array(hit), -1, 1))
            a = np.exp(-((d - t * 5) * 4) ** 2)
            b = np.exp(-((d - t * 5 + 1.1) * 5) ** 2)
            front = (a + 0.6 * b) * fade * float(smoothstep(0.0, 0.06, t))
            p = p + direction * (front * 0.42)[:, None]
            glow += front
        elif effect == "supernova":
            hx, hy, hz = home[:, 0], home[:, 1], home[:, 2]
            n = (0.5 + 0.5 * np.sin(19 * hx + 7 * hy) * np.sin(23 * hy - 11 * hz)
                 + 0.25 * np.sin(31 * hz + 13 * hx))
            p = p + direction * (env * (0.12 + 0.55 * n * n))[:, None]
            p = spin(p, env * (1.8 * hy + 1.2 * n))
            glow += env * n
        else:  # vortex
            hy = home[:, 1]
            p = spin(p, env * hy * 7)
            pulse = np.sin(9 * hy - 22 * t)
            p[:, 0] *= 1 + env * 0.5 * pulse
            p[:, 2] *= 1 + env * 0.5 * pulse
            p[:, 1] *= 1 - env * 0.35
            glow += env * np.maximum(pulse, 0)
    glow = np.minimum(glow, 1)

    depth = DISTANCE - p[:, 2]  # distance in front of the camera
    front = depth > 0.1  # the camera's near plane
    x = SIZE / 2 + FOCAL * p[:, 0] / depth
    y = SIZE / 2 - FOCAL * p[:, 1] / depth
    diameter = size * DOT * FIT * (1 + 0.7 * glow) * (DISTANCE / np.maximum(depth, 0.35)) ** 0.75
    shade = 0.34 + 0.66 * smoothstep(-0.75, 0.45, p[:, 2])
    shade = shade + (1 - shade) * glow
    return x[front], y[front], diameter[front], shade[front]


def render(time, effect=None, progress=0.0, hit=(0.0, 0.0, 1.0)):
    """One 450 x 450 greyscale frame: round dots with a one pixel soft edge, in particle order."""
    x, y, diameter, shade = vertices(time, effect, progress, hit)
    # Every dot's pixels at once: a K x K block around each centre.
    reach = int(math.ceil(diameter.max() / 2 + 1))
    offsets = np.arange(-reach, reach + 1)
    ox, oy = np.meshgrid(offsets, offsets)
    px = np.floor(x).astype(np.int64)[:, None] + ox.ravel()[None, :]
    py = np.floor(y).astype(np.int64)[:, None] + oy.ravel()[None, :]
    dist = np.hypot(px + 0.5 - x[:, None], py + 0.5 - y[:, None])
    coverage = np.clip(diameter[:, None] * 0.5 - dist + 0.5, 0, 1)
    keep = (coverage > 0) & (px >= 0) & (px < SIZE) & (py >= 0) & (py < SIZE)
    where = (py * SIZE + px)[keep]  # row by row, so in particle order
    alpha = coverage[keep]
    value = np.broadcast_to(shade[:, None], keep.shape)[keep] * 255

    # Alpha blending in drawing order: group the writes by pixel, then apply the first write of
    # every pixel, then the second, and so on.
    order = np.argsort(where, kind="stable")
    where, alpha, value = where[order], alpha[order], value[order]
    first = np.r_[True, where[1:] != where[:-1]]
    rank = np.arange(len(where)) - np.maximum.accumulate(np.where(first, np.arange(len(where)), 0))
    out = np.zeros(SIZE * SIZE)
    for layer in range(int(rank.max()) + 1):
        at = rank == layer
        target = where[at]
        out[target] += (value[at] - out[target]) * alpha[at]
    return Image.fromarray(np.rint(out).astype(np.uint8).reshape(SIZE, SIZE), "L")


def hit_point(sx, sy):
    """The point of the sphere under screen position (sx, sy), or the nearest one if it missed."""
    origin = np.array([0.0, 0.0, DISTANCE])
    direction = np.array([(sx - SIZE / 2) / FOCAL, -(sy - SIZE / 2) / FOCAL, -1.0])
    direction /= np.linalg.norm(direction)
    point = origin - direction * origin.dot(direction)
    miss = point.dot(point)
    if miss < 1:
        point = point - direction * math.sqrt(1 - miss)
    return tuple(point / np.linalg.norm(point))


def loop_frames():
    return [render(k / FPS) for k in range(LOOP_FRAMES)]


def effect_frames(effect, tap):
    """The effect as played after a tap at screen position `tap`, over the moving sphere."""
    hit = hit_point(*tap)
    return [render(k / EFFECT_FPS, effect, k / (EFFECT_FRAMES - 1), hit) for k in range(EFFECT_FRAMES)]


def bounds(frames):
    """Box that holds every lit pixel of every frame, made symmetric about the centre."""
    lit = np.zeros((SIZE, SIZE), bool)
    for f in frames:
        lit |= np.asarray(f) > 6
    ys, xs = np.nonzero(lit)
    half_w = max(SIZE // 2 - xs.min(), xs.max() + 1 - SIZE // 2)
    half_h = max(SIZE // 2 - ys.min(), ys.max() + 1 - SIZE // 2)
    c = SIZE // 2
    return int(c - half_w), int(c - half_h), int(c + half_w), int(c + half_h)
