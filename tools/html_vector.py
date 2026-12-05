"""The prototypes' drawings as shapes the watch can draw, instead of pictures.

tools/html_record.js records every canvas call Chrome makes for a prototype. This turns a
recording into shapes on the 450 px watch artboard, in the vocabulary of Watch Face Format's
PartDraw (rectangles, rounded rectangles, ellipses, arcs and lines, with solid or gradient
paint) plus text and the prototypes' own photos:

  rect   {x, y, w, h}            rrect {x, y, w, h, r}       oval {x, y, w, h}
  line   {x1, y1, x2, y2, t, cap, dash?}                      arc  {cx, cy, w, h, a0, sweep, t, cap}
  spans  {y0, dy, rows: [[row, x0, x1, x0, x1, ...], ...]}    (any other filled area, one line a row)
  text   {s, x, base, size, font, align, spacing}             img  {url, sx, sy, sw, sh, x, y, w, h}

Each shape has paint p: {"c": [r, g, b, a]} or a gradient {"lin": [x1, y1, x2, y2] | "rad": [cx, cy, r] |
"sweep": [cx, cy, angle], "stops": [[pos, [r, g, b, a]], ...]}, alpha 0..1.

Canvas features the watch has no shape for (curves, polygons, clips, composite modes) become
spans: the area is rasterised into rows one pixel tall and each run of a row is drawn as a
line. Shadows become a soft halo of two widened copies.

Pictures keep their vectors in img.info["vec"]; crop and paste carry them along, so the face
scripts that cut captures into pieces need no changes.
"""

import base64
import math
import re

from PIL import Image

ROW = 1.0          # span row height, watch pixels
EPS = 1e-6
OVER = ("source-over", "lighter")


# ---------------------------------------------------------------- matrices

def mul(a, b):
    """a after b (canvas matrices [a, b, c, d, e, f])."""
    return [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1],
            a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
            a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]]


IDENTITY = [1, 0, 0, 1, 0, 0]


def ap(m, x, y):
    return m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]


def scale_of(m):
    return math.sqrt(abs(m[0] * m[3] - m[1] * m[2])) or 1.0


def axis_aligned(m):
    return abs(m[1]) < 1e-6 and abs(m[2]) < 1e-6


def similarity(m):
    """No shear and the same scale both ways (rotation allowed)."""
    return abs(m[0] - m[3]) < 1e-4 and abs(m[1] + m[2]) < 1e-4 or abs(m[0] + m[3]) < 1e-4 and abs(m[1] - m[2]) < 1e-4


def tpts(m, pts):
    out = []
    for i in range(0, len(pts), 2):
        out += ap(m, pts[i], pts[i + 1])
    return out


# ---------------------------------------------------------------- colours and paints

def parse_colour(s):
    if s.startswith("#"):
        return [int(s[1:3], 16), int(s[3:5], 16), int(s[5:7], 16), 1.0]
    v = [float(x) for x in re.findall(r"[\d.]+", s)]
    return [int(v[0]), int(v[1]), int(v[2]), v[3] if len(v) > 3 else 1.0]


def paint_of(p, m, alpha):
    """A recorded style under matrix m (to watch pixels) as a shape paint."""
    if "c" in p:
        r, g, b, a = parse_colour(p["c"])
        return {"c": [r, g, b, a * alpha]}
    g = p["g"]
    stops = sorted(([float(pos), parse_colour(c)] for pos, c in g["stops"]), key=lambda s: s[0])
    for s in stops:
        s[1][3] *= alpha
    if not stops:
        return {"c": [0, 0, 0, 0]}
    if len(stops) == 1:
        return {"c": stops[0][1]}
    a = g["a"]
    if g["t"] == "linear":
        x1, y1 = ap(m, a[0], a[1])
        x2, y2 = ap(m, a[2], a[3])
        return {"lin": [x1, y1, x2, y2], "stops": stops}
    if g["t"] == "radial":
        x0, y0, r0, x1, y1, r1 = a
        cx, cy = ap(m, x1, y1)
        r = max(r1, EPS)
        mapped = [[min(1.0, max(0.0, (r0 + pos * (r1 - r0)) / r)), c] for pos, c in stops]
        if r0 > 0:  # inside the inner circle the first colour holds
            mapped.insert(0, [0.0, mapped[0][1]])
        return {"rad": [cx, cy, r * scale_of(m)], "stops": mapped}
    # conic: (start angle, x, y); canvas 0 is 3 o'clock
    cx, cy = ap(m, a[1], a[2])
    angle = math.degrees(a[0] + math.atan2(m[1], m[0]))
    return {"sweep": [cx, cy, angle], "stops": stops}


def visible(p):
    if "c" in p:
        return p["c"][3] > 0.004
    return any(c[3] > 0.004 for _, c in p["stops"])


def solid(p):
    """The paint's colour, for things that can't take a gradient (text)."""
    if "c" in p:
        return p["c"]
    stops = p["stops"]
    return stops[len(stops) // 2][1]


# ---------------------------------------------------------------- coverage: rows of [x0, x1) runs

def row_range(y0, y1):
    return range(max(0, math.ceil(y0 / ROW - 0.5)), math.floor(y1 / ROW - 0.5) + 1)


def cov_polys(subs, rule="nonzero"):
    """subs: [flat point lists] (each closed). -> {row: [x0, x1, ...]}"""
    hits = {}
    for pts in subs:
        n = len(pts) // 2
        if n < 3:
            continue
        for i in range(n):
            x0, y0 = pts[2 * i], pts[2 * i + 1]
            x1, y1 = pts[2 * ((i + 1) % n)], pts[2 * ((i + 1) % n) + 1]
            if abs(y1 - y0) < EPS:
                continue
            d = 1 if y1 > y0 else -1
            lo, hi = (y0, y1) if y0 < y1 else (y1, y0)
            for row in row_range(lo, hi - EPS):
                y = (row + 0.5) * ROW
                if y < lo or y >= hi:
                    continue
                x = x0 + (y - y0) * (x1 - x0) / (y1 - y0)
                hits.setdefault(row, []).append((x, d))
    out = {}
    for row, xs in hits.items():
        xs.sort()
        runs, wind, start = [], 0, None
        for x, d in xs:
            before = wind
            wind = wind + d if rule == "nonzero" else (wind + 1) % 2
            inside_before = before != 0
            inside_after = wind != 0
            if not inside_before and inside_after:
                start = x
            elif inside_before and not inside_after:
                if x - start > 1e-3:
                    runs += [start, x]
        if runs:
            out[row] = merge(runs)
    return out


def merge(runs):
    pairs = sorted(zip(runs[::2], runs[1::2]))
    out = []
    for a, b in pairs:
        if out and a <= out[-1] + 1e-3:
            out[-1] = max(out[-1], b)
        else:
            out += [a, b]
    return out


def union(a, b):
    if not a:
        return dict(b)
    out = dict(a)
    for row, runs in b.items():
        out[row] = merge(out[row] + runs) if row in out else runs
    return out


def intersect_runs(a, b):
    out, i, j = [], 0, 0
    while i < len(a) and j < len(b):
        lo, hi = max(a[i], b[j]), min(a[i + 1], b[j + 1])
        if hi - lo > 1e-3:
            out += [lo, hi]
        if a[i + 1] < b[j + 1]:
            i += 2
        else:
            j += 2
    return out


def intersect(a, b):
    out = {}
    for row, runs in a.items():
        if row in b:
            r = intersect_runs(runs, b[row])
            if r:
                out[row] = r
    return out


def subtract_runs(a, b):
    out = []
    for i in range(0, len(a), 2):
        segs = [(a[i], a[i + 1])]
        for j in range(0, len(b), 2):
            nxt = []
            for lo, hi in segs:
                if b[j + 1] <= lo or b[j] >= hi:
                    nxt.append((lo, hi))
                    continue
                if b[j] - lo > 1e-3:
                    nxt.append((lo, b[j]))
                if hi - b[j + 1] > 1e-3:
                    nxt.append((b[j + 1], hi))
            segs = nxt
        for lo, hi in segs:
            out += [lo, hi]
    return out


def subtract(a, b):
    out = {}
    for row, runs in a.items():
        r = subtract_runs(runs, b[row]) if row in b else runs
        if r:
            out[row] = r
    return out


def dilate(cov, r):
    if r <= 0.3:
        return cov
    n = int(r / ROW)
    out = {}
    for row, runs in cov.items():
        for dj in range(-n, n + 1):
            ext = math.sqrt(max(0.0, r * r - (dj * ROW) ** 2))
            grown = []
            for i in range(0, len(runs), 2):
                grown += [runs[i] - ext, runs[i + 1] + ext]
            target = row + dj
            if target < 0:
                continue
            out[target] = merge(out.get(target, []) + grown)
    return out


def shift(cov, dx, dy):
    rows = round(dy / ROW)
    return {row + rows: [x + dx for x in runs] for row, runs in cov.items() if row + rows >= 0}


def area(cov):
    return sum(runs[i + 1] - runs[i] for runs in cov.values() for i in range(0, len(runs), 2)) * ROW


def cov_bbox(cov):
    if not cov:
        return None
    xs = [x for runs in cov.values() for x in runs]
    return min(xs), min(cov) * ROW, max(xs), (max(cov) + 1) * ROW


def covers(cov, box):
    """Whether the area covers the whole box (x0, y0, x1, y1)."""
    x0, y0, x1, y1 = box
    for row in row_range(y0, y1):
        runs = cov.get(row)
        if not runs:
            return False
        if not any(runs[i] <= x0 + 0.05 and runs[i + 1] >= x1 - 0.05 for i in range(0, len(runs), 2)):
            return False
    return True


def rect_cov(x0, y0, x1, y1):
    return cov_polys([[x0, y0, x1, y0, x1, y1, x0, y1]])


def disc(cx, cy, r, n=None):
    n = n or max(8, min(64, int(r * 2)))
    return [v for k in range(n) for v in (cx + r * math.cos(2 * math.pi * k / n), cy + r * math.sin(2 * math.pi * k / n))]


def cov_stroke(subs, width, cap="butt", join="miter"):
    """subs: [(points, closed)] -> area of the stroke."""
    hw = width / 2
    pieces = []
    for pts, closed in subs:
        n = len(pts) // 2
        if n < 2:
            continue
        seg = list(range(n if closed else n - 1))
        for i in seg:
            x0, y0 = pts[2 * i], pts[2 * i + 1]
            x1, y1 = pts[2 * ((i + 1) % n)], pts[2 * ((i + 1) % n) + 1]
            length = math.hypot(x1 - x0, y1 - y0)
            if length < EPS:
                continue
            ux, uy = (x1 - x0) / length, (y1 - y0) / length
            nx, ny = -uy * hw, ux * hw
            ex = ey = 0.0
            if cap == "square" and not closed and (i == 0 or i == seg[-1]):
                ex, ey = ux * hw, uy * hw
            sx0, sy0 = (x0 - ex, y0 - ey) if i == 0 and not closed else (x0, y0)
            sx1, sy1 = (x1 + ex, y1 + ey) if i == seg[-1] and not closed else (x1, y1)
            pieces.append([sx0 + nx, sy0 + ny, sx1 + nx, sy1 + ny, sx1 - nx, sy1 - ny, sx0 - nx, sy0 - ny])
        if width > 1.5:
            joints = range(n) if closed else range(1, n - 1)
            if join != "bevel":
                pieces += [disc(pts[2 * k], pts[2 * k + 1], hw) for k in joints]
        if cap == "round" and not closed:
            pieces += [disc(pts[0], pts[1], hw), disc(pts[-2], pts[-1], hw)]
    out = {}
    for p in pieces:
        out = union(out, cov_polys([p]))
    return out


# ---------------------------------------------------------------- the round screen

SCREEN = 450
_OUTSIDE = None


def outside():
    """Everything off the round screen, as an area: drawing there changes nothing."""
    global _OUTSIDE
    if _OUTSIDE is None:
        r = SCREEN / 2
        area = {}
        for row in range(-64, int(SCREEN / ROW) + 64):
            y = (row + 0.5) * ROW - r
            half = math.sqrt(r * r - y * y) if abs(y) < r else 0.0
            area[row] = [-1e5, r - half, r + half, 1e5] if half > 0 else [-1e5, 1e5]
        _OUTSIDE = area
    return _OUTSIDE


# ---------------------------------------------------------------- shapes

def bbox(s):
    k = s["k"]
    if k in ("rect", "rrect", "oval", "img"):
        return s["x"], s["y"], s["x"] + s["w"], s["y"] + s["h"]
    if k == "line":
        h = s["t"] / 2
        return min(s["x1"], s["x2"]) - h, min(s["y1"], s["y2"]) - h, max(s["x1"], s["x2"]) + h, max(s["y1"], s["y2"]) + h
    if k == "arc":
        h = s["t"] / 2
        return s["cx"] - s["w"] / 2 - h, s["cy"] - s["h"] / 2 - h, s["cx"] + s["w"] / 2 + h, s["cy"] + s["h"] / 2 + h
    if k == "spans":
        rows = s["rows"]
        xs = [x for r in rows for x in r[1:]]
        return min(xs), rows[0][0] * ROW, max(xs), (rows[-1][0] + 1) * ROW
    if k == "bars":
        bx = s["boxes"]
        return min(b[0] for b in bx), min(b[1] for b in bx), max(b[2] for b in bx), max(b[3] for b in bx)
    if k == "text":
        return s["x"] - s["size"] * len(s["s"]), s["base"] - s["size"], s["x"] + s["size"] * len(s["s"]), s["base"] + s["size"] * 0.3
    return 0, 0, 0, 0


def arc_points(s, n=None):
    a0, sw = math.radians(s["a0"] - 90), math.radians(s["sweep"])
    n = n or max(6, int(abs(sw) * max(s["w"], s["h"]) / 4))
    return [v for k in range(n + 1) for v in (s["cx"] + s["w"] / 2 * math.cos(a0 + sw * k / n),
                                               s["cy"] + s["h"] / 2 * math.sin(a0 + sw * k / n))]


def rrect_points(x, y, w, h, r):
    out = []
    for cx, cy, a0 in ((x + w - r, y + r, -90), (x + w - r, y + h - r, 0), (x + r, y + h - r, 90), (x + r, y + r, 180)):
        for k in range(7):
            t = math.radians(a0 + 15 * k)
            out += [cx + r * math.cos(t), cy + r * math.sin(t)]
    return out


def shape_cov(s):
    k = s["k"]
    if k in ("rect", "img"):
        return rect_cov(s["x"], s["y"], s["x"] + s["w"], s["y"] + s["h"])
    if k == "rrect":
        return cov_polys([rrect_points(s["x"], s["y"], s["w"], s["h"], s["r"])])
    if k == "oval":
        n = max(12, min(96, int(max(s["w"], s["h"]))))
        return cov_polys([[v for j in range(n) for v in (s["x"] + s["w"] / 2 * (1 + math.cos(2 * math.pi * j / n)),
                                                          s["y"] + s["h"] / 2 * (1 + math.sin(2 * math.pi * j / n)))]])
    if k == "line":
        return cov_stroke([([s["x1"], s["y1"], s["x2"], s["y2"]], False)], s["t"], s["cap"].lower())
    if k == "arc":
        return cov_stroke([(arc_points(s), False)], s["t"], s["cap"].lower())
    if k == "spans":
        return {r[0]: list(r[1:]) for r in s["rows"]}
    if k == "bars":
        out = {}
        for x0, y0, x1, y1 in s["boxes"]:
            out = union(out, rect_cov(x0, y0, x1, y1))
        return out
    return {}


def spans(cov, p):
    rows = [[row, *[round(x, 2) for x in cov[row]]] for row in sorted(cov) if cov[row]]
    return {"k": "spans", "rows": rows, "p": p} if rows else None


def clip_shape(s, cov, box=None):
    """s limited to the area cov (or the box x0, y0, x1, y1) -> [shapes]."""
    b = bbox(s)
    if s["k"] == "text":
        return [s] if box is None or (b[0] < box[2] and b[2] > box[0] and b[1] < box[3] and b[3] > box[1]) else []
    if box is not None:
        if b[2] <= box[0] or b[0] >= box[2] or b[3] <= box[1] or b[1] >= box[3]:
            return []
        if b[0] >= box[0] - 0.01 and b[1] >= box[1] - 0.01 and b[2] <= box[2] + 0.01 and b[3] <= box[3] + 0.01:
            return [s]
        if s["k"] == "bars":
            kept = [[max(x0, box[0]), max(y0, box[1]), min(x1, box[2]), min(y1, box[3])]
                    for x0, y0, x1, y1 in s["boxes"]
                    if x1 > box[0] and x0 < box[2] and y1 > box[1] and y0 < box[3]]
            return [dict(s, boxes=kept)] if kept else []
        if s["k"] == "rect":
            x0, y0 = max(b[0], box[0]), max(b[1], box[1])
            x1, y1 = min(b[2], box[2]), min(b[3], box[3])
            return [dict(s, x=x0, y=y0, w=x1 - x0, h=y1 - y0)]
        cov = rect_cov(*box)
    elif covers(cov, b):
        return [s]
    if s["k"] == "img":
        return [s]
    if s["k"] in ("line", "arc"):
        return clip_stroke(s, cov)
    out = spans(intersect(shape_cov(s), cov), s["p"])
    return [out] if out else []


def inside(cov, x, y):
    runs = cov.get(math.floor(y / ROW))
    return bool(runs) and any(runs[i] <= x < runs[i + 1] for i in range(0, len(runs), 2))


def clip_stroke(s, cov):
    """A line or arc cut to the parts whose middle lies in cov (the stroke's width is not cut)."""
    if s["k"] == "line":
        length = math.hypot(s["x2"] - s["x1"], s["y2"] - s["y1"])
        at = lambda t: (s["x1"] + (s["x2"] - s["x1"]) * t, s["y1"] + (s["y2"] - s["y1"]) * t)
    else:
        length = math.radians(s["sweep"]) * max(s["w"], s["h"]) / 2
        a0, sw = math.radians(s["a0"] - 90), math.radians(s["sweep"])
        at = lambda t: (s["cx"] + s["w"] / 2 * math.cos(a0 + sw * t), s["cy"] + s["h"] / 2 * math.sin(a0 + sw * t))
    n = max(2, int(length / 0.5))
    pieces, start = [], None
    for k in range(n + 1):
        t = k / n
        if inside(cov, *at(t)):
            if start is None:
                start = t
        elif start is not None:
            pieces.append((start, t))
            start = None
    if start is not None:
        pieces.append((start, 1.0))
    if pieces == [(0.0, 1.0)]:
        return [s]
    out = []
    for t0, t1 in pieces:
        if t1 - t0 < 1e-9:
            continue
        if s["k"] == "line":
            (x1, y1), (x2, y2) = at(t0), at(t1)
            out.append(dict(s, x1=x1, y1=y1, x2=x2, y2=y2))
        else:
            out.append(dict(s, a0=(s["a0"] + s["sweep"] * t0) % 360, sweep=s["sweep"] * (t1 - t0)))
    return out


def moved(s, dx, dy):
    s = dict(s)
    k = s["k"]
    if k in ("rect", "rrect", "oval", "img"):
        s["x"] += dx
        s["y"] += dy
    elif k == "line":
        s.update(x1=s["x1"] + dx, x2=s["x2"] + dx, y1=s["y1"] + dy, y2=s["y2"] + dy)
    elif k == "arc":
        s.update(cx=s["cx"] + dx, cy=s["cy"] + dy)
    elif k == "text":
        s.update(x=s["x"] + dx, base=s["base"] + dy)
    elif k == "bars":
        s["boxes"] = [[b[0] + dx, b[1] + dy, b[2] + dx, b[3] + dy] for b in s["boxes"]]
    elif k == "spans":
        rows = round(dy / ROW)
        s["rows"] = [[r[0] + rows, *[x + dx for x in r[1:]]] for r in s["rows"] if r[0] + rows >= 0]
    p = s.get("p")
    if p and "c" not in p:
        p = dict(p)
        for key in ("lin", "rad", "sweep"):
            if key in p:
                v = list(p[key])
                v[0] += dx
                v[1] += dy
                if key == "lin":
                    v[2] += dx
                    v[3] += dy
                p[key] = v
        s["p"] = p
    return s


# ---------------------------------------------------------------- recording -> shapes

def font_key(css):
    size = float(re.search(r"([\d.]+)px", css)[1])
    head = css[:css.index("px")]
    weight = re.search(r"\b([1-9]00)\b", head)
    weight = int(weight[1]) if weight else 700 if "bold" in head else 400
    if re.search(r"monospace|Consolas|Menlo|SF Mono|Courier|JetBrains|IBM Plex Mono|DejaVu Sans Mono", css):
        return ("monob" if weight >= 600 else "mono"), size
    if re.search(r"serif|Georgia|Times|Cambria", css) and not re.search(r"sans-serif", css):
        italic = "italic" in head
        return ("serifbi" if italic and weight >= 600 else "serifi" if italic else "serifb"), size
    key = next(k for limit, k in ((350, "sans300"), (450, "sans400"), (550, "sans500"), (650, "sans600"),
                                  (750, "sans700"), (1000, "sans800")) if weight <= limit)
    return key, size


class Converter:
    def __init__(self, snaps):
        self.snaps = snaps
        self.clip_cache = {}

    def clip_of(self, clips, index, a, key):
        """Area of clip node `index` (and its parents) under matrix a."""
        if index < 0:
            return None
        ck = (key, index)
        if ck not in self.clip_cache:
            node = clips[index]
            subs = [tpts(a, s["pts"]) for s in node["subs"]]
            cov = cov_polys(subs, node["rule"])
            parent = self.clip_of(clips, node["parent"], a, key)
            self.clip_cache[ck] = intersect(cov, parent) if parent is not None else cov
        return self.clip_cache[ck]

    def run(self, ops, clips, a=IDENTITY, outer=None, alpha=1.0, key="main"):
        out = []
        for op in ops:
            t = op["t"]
            if t == "pixels":
                out += self.pixels(op, a)
                continue
            m = mul(a, op["m"])
            oa = op.get("a", 1.0) * alpha
            clip = self.clip_of(clips, op.get("clip", -1), a, key)
            if outer is not None:
                clip = outer if clip is None else intersect(clip, outer)
            if clip is not None:  # a clip changes nothing off the screen
                clip = union(clip, outside())
            comp = op.get("comp", "source-over")
            if t == "clear":
                area = cov_polys([tpts(a, s["pts"]) for s in op["subs"]])
                if clip is not None:
                    area = intersect(area, clip)
                out = self.erase(out, area)
                continue
            if t == "image":
                out += self.image(op, m, oa, clip, key)
                continue
            if t == "text":
                out += self.text(op, m, oa)
                continue
            p = paint_of(op["p"], m, oa)
            if not visible(p):
                continue
            if comp == "source-atop":
                drawn = {}
                for s in out:
                    drawn = union(drawn, shape_cov(s))
                clip = drawn if clip is None else intersect(clip, drawn)
            subs = [(tpts(a, s["pts"]), s["closed"]) for s in op["subs"]]
            shapes = self.fill(op, m, p, subs) if t == "fill" else self.stroke(op, m, p, subs)
            if not shapes:
                continue
            if clip is not None:
                shapes = [c for s in shapes for c in clip_shape(s, clip)]
            if comp == "destination-out":
                area = {}
                for s in shapes:
                    area = union(area, shape_cov(s))
                out = self.erase(out, area)
                continue
            if comp in ("destination-in", "copy", "xor"):
                continue  # not used by the faces' visible art
            sh = op.get("sh")
            if sh and sh.get("b", 0) > 0.5:
                out += self.halo(shapes, sh, oa, scale_of(a))
            out += shapes
        return out

    def erase(self, shapes, area):
        if not area or not shapes:
            return shapes
        out = []
        for s in shapes:
            if s["k"] in ("text", "img"):
                out.append(s)
                continue
            b = bbox(s)
            hit = any(runs[i] < b[2] and runs[i + 1] > b[0]
                      for row in row_range(b[1], b[3]) for runs in [area.get(row)] if runs
                      for i in range(0, len(runs), 2))
            if not hit:
                out.append(s)
                continue
            own = shape_cov(s)
            if not intersect(own, area):
                out.append(s)
                continue
            left = spans(subtract(own, area), s["p"])
            if left:
                out.append(left)
        return out

    def halo(self, shapes, sh, alpha, k):
        c = parse_colour(sh["c"])
        c[3] *= alpha
        prims = self.halo_shapes(shapes, sh, c, k)
        if prims is not None:
            return prims
        cov = {}
        for s in shapes:
            if s["k"] != "text":
                cov = union(cov, shape_cov(s))
        if not cov:
            return []
        cov = shift(cov, sh.get("x", 0) * k, sh.get("y", 0) * k)
        blur = sh["b"] * k
        out = []
        for grow, strength in ((blur * 0.5, 0.3),):
            wide = dilate(cov, grow)
            # A blurred shadow spreads the shape's light: thin strokes give a faint glow.
            spread = area(cov) / max(area(wide), 1e-6)
            s = spans(wide, {"c": [c[0], c[1], c[2], c[3] * strength * min(1.0, 1.6 * spread)]})
            if s:
                out.append(s)
        return out

    @staticmethod
    def halo_shapes(shapes, sh, c, k):
        """A glow around lines, arcs and simple fills as the same shapes, wider and fainter
        (None when there are other shapes): far fewer pieces than an area of rows."""
        grow = sh["b"] * k * 0.5
        dx, dy = sh.get("x", 0) * k, sh.get("y", 0) * k
        out = []
        for s in shapes:
            if s["k"] in ("line", "arc"):
                t = s["t"] + 2 * grow
                strength = 0.3 * min(1.0, 1.6 * s["t"] / t)
                g = moved(dict(s, t=t, cap="ROUND" if s["k"] == "line" else s["cap"]), dx, dy)
            elif s["k"] in ("oval", "rect", "rrect"):
                w, h = s["w"] + 2 * grow, s["h"] + 2 * grow
                strength = 0.3 * min(1.0, 1.6 * s["w"] * s["h"] / (w * h))
                r = min(w, h) / 2 if s["k"] == "oval" else s.get("r", 0) + grow
                g = {"k": "oval" if s["k"] == "oval" else "rrect", "x": s["x"] - grow + dx, "y": s["y"] - grow + dy,
                     "w": w, "h": h, "r": r}
            else:
                return None
            g = dict(g, p={"c": [c[0], c[1], c[2], c[3] * strength]})
            g.pop("dash", None)
            out.append(g)
        return out

    def fill(self, op, m, p, subs):
        prim = self.primitive_fill(op, m, p)
        if prim:
            return [prim]
        if len(subs) == 1 and len(subs[0][0]) == 8:
            q = subs[0][0]
            xs, ys = q[0::2], q[1::2]
            if len({round(x, 3) for x in xs}) == 2 and len({round(y, 3) for y in ys}) == 2:
                return [{"k": "rect", "x": min(xs), "y": min(ys), "w": max(xs) - min(xs), "h": max(ys) - min(ys), "p": p}]
        cov = cov_polys([s for s, _ in subs], op.get("rule", "nonzero"))
        s = spans(cov, p)
        return [s] if s else []

    def primitive_fill(self, op, m, p):
        cmds = [c for c in op.get("cmds") or [] if c["c"] != "moveTo"]
        if len(cmds) != 1:
            return None
        c, a = cmds[0]["c"], cmds[0]["a"]
        cm = mul(m, mul(_inv(op["m"]), cmds[0]["m"])) if cmds[0]["m"] else m
        if c == "rect":
            x, y, w, h = a
            corners = [ap(cm, x, y), ap(cm, x + w, y), ap(cm, x + w, y + h), ap(cm, x, y + h)]
            if axis_aligned(cm):
                xs, ys = [q[0] for q in corners], [q[1] for q in corners]
                return {"k": "rect", "x": min(xs), "y": min(ys), "w": max(xs) - min(xs), "h": max(ys) - min(ys), "p": p}
            if similarity(cm):
                (x0, y0), (x1, y1), (x2, y2), (x3, y3) = corners
                return {"k": "line", "x1": (x0 + x3) / 2, "y1": (y0 + y3) / 2, "x2": (x1 + x2) / 2,
                        "y2": (y1 + y2) / 2, "t": math.hypot(x3 - x0, y3 - y0), "cap": "BUTT", "p": p}
            return None
        if c == "roundRect" and axis_aligned(cm):
            r = a[4] if len(a) > 4 else 0
            if isinstance(r, list):
                if len(set(map(str, r))) != 1:
                    return None
                r = r[0]
            if isinstance(r, dict):
                return None
            x0, y0 = ap(cm, a[0], a[1])
            x1, y1 = ap(cm, a[0] + a[2], a[1] + a[3])
            w, h = abs(x1 - x0), abs(y1 - y0)
            return {"k": "rrect", "x": min(x0, x1), "y": min(y0, y1), "w": w, "h": h,
                    "r": min(abs(r) * abs(cm[0]), w / 2, h / 2), "p": p}
        if c in ("arc", "ellipse"):
            full = abs(_sweep(*_angles(c, a))) >= 2 * math.pi - 1e-6
            if not full:
                return None
            rx, ry = (a[2], a[2]) if c == "arc" else (a[2], a[3])
            rot = 0 if c == "arc" else a[4]
            if abs(math.sin(2 * rot)) > 1e-6:
                return None
            if abs(math.sin(rot)) > 0.5:
                rx, ry = ry, rx
            if rx != ry and not axis_aligned(cm) or rx == ry and not similarity(cm):
                return None
            cx, cy = ap(cm, a[0], a[1])
            sx = math.hypot(cm[0], cm[1]) * rx
            sy = math.hypot(cm[2], cm[3]) * ry
            return {"k": "oval", "x": cx - sx, "y": cy - sy, "w": 2 * sx, "h": 2 * sy, "p": p}
        return None

    def stroke(self, op, m, p, subs):
        k = scale_of(m)
        width = max(op["w"] * k, 0.25)
        cap = {"butt": "BUTT", "round": "ROUND", "square": "SQUARE"}[op.get("cap", "butt")]
        dash = [d * k for d in op["dash"]] if op.get("dash") else None
        cmds = [c for c in op.get("cmds") or [] if c["c"] != "moveTo"]
        if len(cmds) == 1 and cmds[0]["c"] in ("arc", "ellipse"):
            c, a = cmds[0]["c"], cmds[0]["a"]
            cm = mul(m, mul(_inv(op["m"]), cmds[0]["m"]))
            rx, ry = (a[2], a[2]) if c == "arc" else (a[2], a[3])
            rot = 0 if c == "arc" else a[4]
            if abs(math.sin(rot)) < 1e-6 and (rx == ry and similarity(cm) or axis_aligned(cm)):
                a0, a1, ccw = _angles(c, a)
                sw = _sweep(a0, a1, bool(ccw))
                cx, cy = ap(cm, a[0], a[1])
                turn = math.degrees(math.atan2(cm[1], cm[0]))
                flip = cm[0] * cm[3] - cm[1] * cm[2] < 0
                start = math.degrees(a0) + turn + 90
                sweep = math.degrees(sw) * (-1 if flip else 1)
                if flip:
                    start = 180 - start
                if sweep < 0:
                    start, sweep = start + sweep, -sweep
                s = {"k": "arc", "cx": cx, "cy": cy, "w": 2 * math.hypot(cm[0], cm[1]) * rx,
                     "h": 2 * math.hypot(cm[2], cm[3]) * ry, "a0": start % 360, "sweep": min(sweep, 360), "t": width,
                     "cap": cap, "p": p}
                if dash:
                    s["dash"] = dash
                return [s]
        lines = []
        joint_cap = cap if op.get("join") != "round" else "ROUND"
        for pts, closed in subs:
            n = len(pts) // 2
            segs = n if closed else n - 1
            if segs == 4 and closed and cap == "BUTT" and op.get("join", "miter") == "miter":
                joint_cap = "SQUARE"  # rectangle outlines: square ends fill the corners
            for i in range(segs):
                x0, y0 = pts[2 * i], pts[2 * i + 1]
                x1, y1 = pts[2 * ((i + 1) % n)], pts[2 * ((i + 1) % n) + 1]
                if math.hypot(x1 - x0, y1 - y0) < 0.05 and segs > 1:
                    continue
                inner = segs > 1 and width > 1.5
                s = {"k": "line", "x1": x0, "y1": y0, "x2": x1, "y2": y1, "t": width,
                     "cap": (joint_cap if joint_cap != "BUTT" else "ROUND") if inner else cap, "p": p}
                if dash:
                    s["dash"] = dash
                lines.append(s)
        if len(lines) > 1 and not opaque(p) or len(lines) > 40:
            # See-through pieces darken where they meet, and curves come in many pieces: an area
            # is used instead when it takes no more shapes than about twice the lines.
            cov = cov_stroke(subs, width, op.get("cap", "butt"), op.get("join", "miter"))
            s = spans(cov, p)
            if s and len(bars(s["rows"])) <= (1.5 if not opaque(p) else 1.0) * len(lines):
                return [s]
        return lines

    def text(self, op, m, alpha):
        if not op["s"].strip():
            return []
        key, size = font_key(op["font"])
        c = solid(paint_of(op["p"], m, alpha))
        if c[3] < 0.004:
            return []
        align = {"left": "start", "start": "start", "center": "center", "right": "end", "end": "end"}.get(op["align"], "start")
        x, base = ap(m, op["x"], op["base"])
        k = scale_of(m)
        out = {"k": "text", "s": op["s"], "x": x, "base": base, "size": size * k, "font": key, "align": align,
               "p": {"c": c}}
        if op.get("spacing"):
            out["spacing"] = op["spacing"] / size
        if abs(m[1]) > 1e-3 or abs(m[2]) > 1e-3:
            out["angle"] = math.degrees(math.atan2(m[1], m[0]))
        return [out]

    def image(self, op, m, alpha, clip, key):
        sx, sy, sw, sh = op["s"]
        dx, dy, dw, dh = op["d"]
        if not sw or not sh:
            return []
        place = mul(m, [dw / sw, 0, 0, dh / sh, dx - sx * dw / sw, dy - sy * dh / sh])
        corners = [ap(m, dx, dy), ap(m, dx + dw, dy), ap(m, dx + dw, dy + dh), ap(m, dx, dy + dh)]
        if "snap" in op:
            snap = self.snaps[op["snap"]]
            whole = sx <= 0 and sy <= 0 and sx + sw >= snap["w"] and sy + sh >= snap["h"]
            if not whole:  # only part of the canvas is shown
                area = cov_polys([[v for q in corners for v in q]])
                clip = area if clip is None else intersect(clip, area)
            inner = Converter(self.snaps)
            return inner.run(snap["ops"], snap["clips"], place, clip, alpha, key=(key, op["snap"], tuple(place)))
        if "url" in op:
            xs, ys = [q[0] for q in corners], [q[1] for q in corners]
            return [{"k": "img", "url": op["url"], "sx": sx, "sy": sy, "sw": sw, "sh": sh, "x": min(xs), "y": min(ys),
                     "w": max(xs) - min(xs), "h": max(ys) - min(ys), "a": alpha,
                     "angle": math.degrees(math.atan2(m[1], m[0]))}]
        return []

    def pixels(self, op, a):
        raw = base64.b64decode(op["b64"])
        w, h = op["w"], op["h"]
        out = []
        runs = {}
        for y in range(h):
            x = 0
            while x < w:
                i = 4 * (y * w + x)
                px = raw[i:i + 4]
                if px[3] == 0:
                    x += 1
                    continue
                start = x
                while x < w and raw[4 * (y * w + x):4 * (y * w + x) + 4] == px:
                    x += 1
                runs.setdefault((start, x, bytes(px)), []).append(y)
        for (x0, x1, px), ys in runs.items():
            ys.sort()
            top = prev = ys[0]
            for y in ys[1:] + [None]:
                if y is not None and y == prev + 1:
                    prev = y
                    continue
                p0 = ap(a, op["x"] + x0, op["y"] + top)
                p1 = ap(a, op["x"] + x1, op["y"] + prev + 1)
                out.append({"k": "rect", "x": min(p0[0], p1[0]), "y": min(p0[1], p1[1]), "w": abs(p1[0] - p0[0]),
                            "h": abs(p1[1] - p0[1]), "p": {"c": [px[0], px[1], px[2], px[3] / 255]}})
                if y is not None:
                    top = prev = y
        return out


def _inv(m):
    det = m[0] * m[3] - m[1] * m[2]
    if abs(det) < 1e-12:
        return IDENTITY
    a, b, c, d = m[3] / det, -m[1] / det, -m[2] / det, m[0] / det
    return [a, b, c, d, -(a * m[4] + c * m[5]), -(b * m[4] + d * m[5])]


def _angles(c, a):
    """(start, end, counter-clockwise) of an arc or ellipse command; the direction is optional."""
    rest = list(a[3:6] if c == "arc" else a[5:8])
    return rest[0], rest[1], bool(rest[2]) if len(rest) > 2 else False


def _sweep(a0, a1, ccw):
    t = 2 * math.pi
    if not ccw:
        if a1 - a0 >= t:
            return t
        d = (a1 - a0) % t
        return d
    if a0 - a1 >= t:
        return -t
    d = (a1 - a0) % t
    return d - t if d > 0 else d


# ---------------------------------------------------------------- fewer shapes

def opaque(p):
    if "c" in p:
        return p["c"][3] >= 0.995
    return all(c[3] >= 0.995 for _, c in p["stops"])


FAINT = 0.05


def max_alpha(p):
    return p["c"][3] if "c" in p else max(c[3] for _, c in p["stops"])


def same_paint(a, b):
    return a == b


def bars(rows, tol=0.35):
    """Span rows -> boxes [x0, y0, x1, y1]: runs that stay put from row to row become one box."""
    open_, out = [], []
    prev_row = None
    for r in rows:
        row, runs = r[0], r[1:]
        pairs = list(zip(runs[::2], runs[1::2]))
        nxt = []
        used = set()
        for box in open_:
            match = None
            if prev_row is not None and row == prev_row + 1:
                for i, (a, b) in enumerate(pairs):
                    if i not in used and abs(a - box[0]) <= tol and abs(b - box[2]) <= tol:
                        match = i
                        break
            if match is None:
                out.append(box)
            else:
                used.add(match)
                a, b = pairs[match]
                box[3] = (row + 1) * ROW
                box[4] += 1
                # keep the run's average edges
                box[0] += (a - box[0]) / box[4]
                box[2] += (b - box[2]) / box[4]
                nxt.append(box)
        for i, (a, b) in enumerate(pairs):
            if i not in used:
                nxt.append([a, row * ROW, b, (row + 1) * ROW, 1])
        open_ = nxt
        prev_row = row
    out += open_
    return [[round(b[0], 2), round(b[1], 2), round(b[2], 2), round(b[3], 2)] for b in out]


def merge_rects(shapes):
    """Runs of same-paint rectangles drawn one after another, joined where they line up."""
    out, i = [], 0
    while i < len(shapes):
        s = shapes[i]
        if s["k"] != "rect":
            out.append(s)
            i += 1
            continue
        j = i
        while j < len(shapes) and shapes[j]["k"] == "rect" and same_paint(shapes[j]["p"], s["p"]):
            j += 1
        group = [dict(r) for r in shapes[i:j]]
        if len(group) > 1 and "c" in s["p"]:
            # side by side, then stacked
            for a_key, b_key, pos, size in (("y", "h", "x", "w"), ("x", "w", "y", "h")):
                group.sort(key=lambda r: (round(r[a_key], 2), round(r[b_key], 2), r[pos]))
                joined = []
                for r in group:
                    last = joined[-1] if joined else None
                    if (last and abs(last[a_key] - r[a_key]) < 0.01 and abs(last[b_key] - r[b_key]) < 0.01
                            and abs(last[pos] + last[size] - r[pos]) < 0.01):
                        last[size] = r[pos] + r[size] - last[pos]
                    else:
                        joined.append(r)
                group = joined
        out += group
        i = j
    return out


def optimise(shapes):
    """Drops what later opaque shapes hide, and joins pieces, without changing the look."""
    # Paint too faint to see on a watch (a texture at a few percent) is left out.
    shapes = [s for s in shapes if "p" not in s or max_alpha(s["p"]) > FAINT or s["k"] == "img"]
    shapes = merge_rects(shapes)
    hidden, kept = dict(outside()), []
    for s in reversed(shapes):
        k = s["k"]
        if k in ("text", "img"):
            kept.append(s)
            continue
        b = bbox(s)
        if hidden and covers(hidden, b):
            continue
        own = None
        if k == "spans" and hidden:
            own = subtract(shape_cov(s), hidden)
            if not own:
                continue
            s = spans(own, s["p"])
        kept.append(s)
        if opaque(s["p"]):
            hidden = union(hidden, own if own is not None else shape_cov(s))
    kept.reverse()
    out = []
    for s in kept:
        if s["k"] == "spans":
            out.append({"k": "bars", "boxes": bars(s["rows"]), "p": s["p"]})
        else:
            out.append(s)
    return out


# ---------------------------------------------------------------- vectors riding on pictures

class Vec:
    """Shapes for a picture of size w x h (watch pixels, origin at the picture's corner)."""

    def __init__(self, shapes, w, h):
        self.shapes, self.w, self.h = shapes, w, h

    def crop(self, box):
        x0, y0, x1, y1 = box
        out = []
        for s in self.shapes:
            for c in clip_shape(s, None, box):
                out.append(moved(c, -x0, -y0))
        return Vec(out, x1 - x0, y1 - y0)

    def placed(self, dx, dy, w, h):
        return Vec([moved(s, dx, dy) for s in self.shapes], w, h)


class LazyVec(Vec):
    """Converted the first time its shapes are needed."""

    def __init__(self, recording, snaps, w, h):
        self._rec, self._snaps = recording, snaps
        self._shapes = None
        self.w, self.h = w, h

    @property
    def shapes(self):
        if self._shapes is None:
            self._shapes = optimise(Converter(self._snaps).run(self._rec["ops"], self._rec["clips"]))
        return self._shapes


def vec(img):
    return img.info.get("vec") if img is not None else None


_crop, _paste, _copy = Image.Image.crop, Image.Image.paste, Image.Image.copy


def _vcrop(self, box=None):
    out = _crop(self, box)
    v = self.info.get("vec")
    if v is not None:
        out.info = dict(out.info)
        out.info["vec"] = v.crop(tuple(int(b) for b in box)) if box else v
    return out


def _vpaste(self, im, box=None, mask=None):
    _paste(self, im, box, mask)
    v = im.info.get("vec") if isinstance(im, Image.Image) else None
    if v is None:
        return
    dx, dy = (box[0], box[1]) if box else (0, 0)
    shapes = [moved(s, dx, dy) for s in v.shapes]
    if mask is not None:
        m = mask if mask.mode == "L" else mask.getchannel("A")
        keep = []
        for s in shapes:
            b = bbox(s)
            area = (max(0, int(b[0])), max(0, int(b[1])), min(m.width, math.ceil(b[2])), min(m.height, math.ceil(b[3])))
            if area[2] > area[0] and area[3] > area[1] and m.crop(area).getbbox():
                keep.append(s)
        shapes = keep
    old = self.info.get("vec")
    self.info = dict(self.info)
    self.info["vec"] = Vec((old.shapes if old is not None else []) + shapes, self.width, self.height)


def _vcopy(self):
    out = _copy(self)
    out.info = dict(self.info)
    return out


Image.Image.crop = _vcrop
Image.Image.paste = _vpaste
Image.Image.copy = _vcopy


def attach(img, recording, snaps):
    img.info["vec"] = LazyVec(recording, snaps, img.width, img.height)
    return img


# ---------------------------------------------------------------- writing shapes out

def _f(v):
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


def hex_argb(c):
    r, g, b, a = c
    return "#%02X%02X%02X%02X" % (max(0, min(255, round(a * 255))), r, g, b)


def sweep_stops(angle, stops):
    """Canvas conic stops starting at `angle` degrees -> stops starting at 3 o'clock."""
    turn = (angle / 360) % 1
    moved = sorted(((pos + turn) % 1, c) for pos, c in stops)
    first, last = moved[0], moved[-1]
    gap = first[0] + 1 - last[0]
    t = (1 - last[0]) / gap if gap > 1e-9 else 0
    edge = [round(last[1][i] + (first[1][i] - last[1][i]) * t) if i < 3 else last[1][3] + (first[1][3] - last[1][3]) * t
            for i in range(4)]
    return [(0.0, edge)] + moved + [(1.0, edge)]


def gradient_xml(p, k, dx, dy):
    """A paint's gradient element, coordinates scaled by k and moved by (dx, dy)."""
    if "c" in p:
        return ""
    stops = p["stops"]
    colors = " ".join(hex_argb(c) for _, c in stops)
    positions = " ".join(_f(min(1.0, max(0.0, pos))) for pos, _ in stops)
    if "lin" in p:
        x1, y1, x2, y2 = p["lin"]
        return (f'<LinearGradient startX="{_f(x1 * k + dx)}" startY="{_f(y1 * k + dy)}" endX="{_f(x2 * k + dx)}" '
                f'endY="{_f(y2 * k + dy)}" colors="{colors}" positions="{positions}"/>')
    if "rad" in p:
        cx, cy, r = p["rad"]
        return (f'<RadialGradient centerX="{_f(cx * k + dx)}" centerY="{_f(cy * k + dy)}" radius="{_f(max(r * k, 0.01))}" '
                f'colors="{colors}" positions="{positions}"/>')
    cx, cy, angle = p["sweep"]
    start = (angle + 90) % 360  # canvas measures from 3 o'clock, the watch from 12
    return (f'<SweepGradient centerX="{_f(cx * k + dx)}" centerY="{_f(cy * k + dy)}" startAngle="{_f(start)}" '
            f'endAngle="{_f(start + 360)}" colors="{colors}" positions="{positions}"/>')


def fill_xml(p, k, dx=0.0, dy=0.0):
    g = gradient_xml(p, k, dx, dy)
    colour = hex_argb(p["c"]) if "c" in p else "#FFFFFFFF"
    return f'<Fill color="{colour}">{g}</Fill>' if g else f'<Fill color="{colour}"/>'


def stroke_xml(s, k):
    p = s["p"]
    g = gradient_xml(p, k, 0, 0)
    colour = hex_argb(p["c"]) if "c" in p else "#FFFFFFFF"
    dash = ""
    if s.get("dash"):
        d = s["dash"] if len(s["dash"]) % 2 == 0 else s["dash"] * 2
        dash = f' dashIntervals="{" ".join(_f(v * k) for v in d)}"'
    head = f'<Stroke color="{colour}" thickness="{_f(s["t"] * k)}" cap="{s["cap"]}"{dash}'
    return f"{head}>{g}</Stroke>" if g else f"{head}/>"


def draw_xml(s, k):
    """One shape inside a PartDraw (its coordinates scaled by k)."""
    s = as_bars(s)
    kind = s["k"]
    if kind in ("rect", "rrect", "oval"):
        where = f'x="{_f(s["x"] * k)}" y="{_f(s["y"] * k)}" width="{_f(s["w"] * k)}" height="{_f(s["h"] * k)}"'
        if kind == "rect":
            return f"<Rectangle {where}>{fill_xml(s['p'], k)}</Rectangle>"
        if kind == "oval":
            return f"<Ellipse {where}>{fill_xml(s['p'], k)}</Ellipse>"
        r = _f(s["r"] * k)
        return f'<RoundRectangle {where} cornerRadiusX="{r}" cornerRadiusY="{r}">{fill_xml(s["p"], k)}</RoundRectangle>'
    if kind == "line":
        return (f'<Line startX="{_f(s["x1"] * k)}" startY="{_f(s["y1"] * k)}" endX="{_f(s["x2"] * k)}" '
                f'endY="{_f(s["y2"] * k)}">{stroke_xml(s, k)}</Line>')
    if kind == "arc":
        return (f'<Arc centerX="{_f(s["cx"] * k)}" centerY="{_f(s["cy"] * k)}" width="{_f(s["w"] * k)}" '
                f'height="{_f(s["h"] * k)}" startAngle="{_f(s["a0"])}" endAngle="{_f(s["a0"] + s["sweep"])}" '
                f'direction="CLOCKWISE">{stroke_xml(s, k)}</Arc>')
    if kind == "bars":
        fill = fill_xml(s["p"], k)
        boxes = coarse_boxes(s["boxes"], COARSE * (2 if max_alpha(s["p"]) < 0.4 else 1))
        return "\n".join(f'<Rectangle x="{_f(x0 * k)}" y="{_f(y0 * k)}" width="{_f((x1 - x0) * k)}" '
                         f'height="{_f((y1 - y0) * k)}">{fill}</Rectangle>' for x0, y0, x1, y1 in boxes)
    raise ValueError(kind)


# ---------------------------------------------------------------- the watch's budget
#
# The watch's face runtime keeps every element of a face in memory and runs out on faces of
# around a hundred thousand. Faces over budget draw their curves in coarser rows on the watch
# (faint glows coarser still); the phone app draws them in full.

COARSE = 1
STRIDE = 1        # animations show every STRIDE-th frame, each STRIDE times as long
WATCH_FAINT = 0.0  # paint at most this strong is left off the watch


def coarse_boxes(boxes, f):
    """Boxes redrawn in bands f rows tall, each band the runs across its middle."""
    if f <= 1 or not boxes:
        return boxes
    h = f * ROW
    base = min(b[1] for b in boxes)
    bands = {}
    for x0, y0, x1, y1 in boxes:
        for n in range(int((y0 - base) // h), int(math.ceil((y1 - base) / h - 1e-9))):
            top, bottom = max(y0, base + n * h), min(y1, base + (n + 1) * h)
            if bottom - top > 1e-6:
                bands.setdefault(n, []).append((x0, top, x1, bottom))
    out = []
    for n, pieces in sorted(bands.items()):
        mid = base + (n + 0.5) * h
        y = min(((t + b) / 2 for _, t, _, b in pieces), key=lambda c: abs(c - mid))
        runs = sorted((x0, x1) for x0, t, x1, b in pieces if t <= y < b)
        top, bottom = min(p[1] for p in pieces), max(p[3] for p in pieces)
        joined = []
        for a, b in runs:
            if joined and a <= joined[-1][1] + 1e-3:
                joined[-1][1] = max(joined[-1][1], b)
            else:
                joined.append([a, b])
        out += [[a, top, b, bottom] for a, b in joined]
    # stacked boxes whose edges stay put become one
    out.sort(key=lambda b: (b[1], b[0]))
    open_, done = [], []
    for b in out:
        for o in open_:
            if abs(o[3] - b[1]) < 1e-6 and abs(o[0] - b[0]) <= 0.25 * f and abs(o[2] - b[2]) <= 0.25 * f:
                o[3] = b[3]
                break
        else:
            open_.append(list(b))
        if len(open_) > 64:
            done += open_[:-64]
            open_ = open_[-64:]
    return done + open_


def simplify_lines(shapes, tol=0.3):
    """Chains of short lines (flattened curves) cut to the fewest within tol px. (Fewer
    joints also means fewer of the overlaps that show where translucent pieces meet.)"""
    out, i = [], 0
    while i < len(shapes):
        s = shapes[i]
        if s["k"] != "line" or s.get("dash"):
            out.append(s)
            i += 1
            continue
        pts = [(s["x1"], s["y1"]), (s["x2"], s["y2"])]
        j = i + 1
        while (j < len(shapes) and shapes[j]["k"] == "line" and shapes[j]["p"] == s["p"]
               and shapes[j]["t"] == s["t"] and shapes[j]["cap"] == s["cap"] and not shapes[j].get("dash")
               and abs(shapes[j]["x1"] - pts[-1][0]) < 1e-3 and abs(shapes[j]["y1"] - pts[-1][1]) < 1e-3):
            pts.append((shapes[j]["x2"], shapes[j]["y2"]))
            j += 1
        out += [dict(s, x1=a[0], y1=a[1], x2=b[0], y2=b[1]) for a, b in zip(*(lambda q: (q, q[1:]))(_dp(pts, tol)))]
        i = j
    return out


def _dp(pts, tol):
    """Douglas-Peucker: the fewest of pts that keep the line within tol."""
    if len(pts) < 3:
        return pts
    (ax, ay), (bx, by) = pts[0], pts[-1]
    dx, dy = bx - ax, by - ay
    n = math.hypot(dx, dy)
    best, at = -1.0, 0
    for i in range(1, len(pts) - 1):
        px, py = pts[i]
        d = abs(dy * (px - ax) - dx * (py - ay)) / n if n > 1e-9 else math.hypot(px - ax, py - ay)
        if d > best:
            best, at = d, i
    if best <= tol:
        return [pts[0], pts[-1]]
    return _dp(pts[:at + 1], tol)[:-1] + _dp(pts[at:], tol)


def as_bars(s):
    return {"k": "bars", "boxes": bars(s["rows"]), "p": s["p"]} if s["k"] == "spans" else s


def count(shapes):
    return sum(len(s["boxes"]) if s["k"] == "bars" else 1 for s in map(as_bars, shapes))


# Compact form for the apps (shared/.../HtmlFacePainter.kt draws it).

def _paint_json(p):
    if "c" in p:
        return hex_argb(p["c"])[1:]
    out = {"stops": [[round(pos, 4), hex_argb(c)[1:]] for pos, c in p["stops"]]}
    for key in ("lin", "rad", "sweep"):
        if key in p:
            out[key] = [round(v, 2) for v in p[key]]
    return out


def shapes_json(shapes):
    out = []
    for s in map(as_bars, shapes):
        d = {k: (round(v, 2) if isinstance(v, float) else v) for k, v in s.items() if k not in ("p", "rows")}
        if "p" in s:
            d["p"] = _paint_json(s["p"])
        out.append(d)
    return out


# ---------------------------------------------------------------- shared parts of alternatives

def _key(s):
    return repr(sorted((k, round(v, 2) if isinstance(v, float) else v) for k, v in s.items()))


def split_common(vecs):
    """Pictures of which exactly one shows at a time (the values of a digit, the frames of a
    loop) -> (shapes they all start with, [each one's own shapes], shapes they all end with).
    Drawing the shared runs once, under and over the alternatives, looks the same."""
    keys = [[_key(s) for s in v.shapes] for v in vecs]
    shortest = min(len(k) for k in keys)
    pre = 0
    while pre < shortest and all(k[pre] == keys[0][pre] for k in keys):
        pre += 1
    suf = 0
    while suf < shortest - pre and all(k[len(k) - 1 - suf] == keys[0][len(keys[0]) - 1 - suf] for k in keys):
        suf += 1
    first = vecs[0].shapes
    middles = [v.shapes[pre:len(v.shapes) - suf] for v in vecs]
    return first[:pre], middles, first[len(first) - suf:]


def _alpha_of(p):
    return p["c"][3] if "c" in p else max(c[3] for _, c in p["stops"])


def _scaled(p, f):
    if "c" in p:
        r, g, b, a = p["c"]
        return {"c": [r, g, b, min(1.0, a * f)]}
    return dict(p, stops=[[pos, [c[0], c[1], c[2], min(1.0, c[3] * f)]] for pos, c in p["stops"]])


def _hue(p, top):
    """A paint with its alpha set aside (relative alphas of gradient stops kept, rounded)."""
    if "c" in p:
        return tuple(p["c"][:3])
    return tuple((round(pos, 3), tuple(c[:3]), round(c[3] / max(top, 1e-6), 2)) for pos, c in p["stops"]) + (
        repr([round(v, 2) for key in ("lin", "rad", "sweep") if key in p for v in p[key]]),)


def _hue_close(p, a, q, b, tol=0.04):
    """Whether two paints are the same once each one's alpha is set aside."""
    if ("c" in p) != ("c" in q):
        return False
    if "c" in p:
        return p["c"][:3] == q["c"][:3]
    if len(p["stops"]) != len(q["stops"]) or any(p.get(k) != q.get(k) for k in ("lin", "rad", "sweep")):
        return False
    return all(abs(sp[0] - sq[0]) < 1e-3 and sp[1][:3] == sq[1][:3]
               and abs(sp[1][3] / max(a, 1e-6) - sq[1][3] / max(b, 1e-6)) <= tol
               for sp, sq in zip(p["stops"], q["stops"]))


def segments(vecs, tol=0.04):
    """Frames of a loop as runs, in drawing order:
      ("fixed", shapes)            the same in every frame,
      ("fade", shapes, factors)    the same shapes, each frame only more or less see-through,
      ("frames", [shapes, ...])    anything else.
    None when the frames don't line up shape for shape."""
    n = len(vecs[0].shapes)
    if any(len(v.shapes) != n for v in vecs):
        return None
    kinds = []
    for i in range(n):
        shapes = [v.shapes[i] for v in vecs]
        keys = [_key(s) for s in shapes]
        if all(k == keys[0] for k in keys):
            kinds.append(("fixed", None))
            continue
        geo = [_key({k: v for k, v in s.items() if k != "p"}) for s in shapes]
        colours = [s.get("p") for s in shapes]
        if all(g_ == geo[0] for g_ in geo) and all(c is not None for c in colours):
            base = [_alpha_of(c) for c in colours]
            top = max(base)
            if top > 0:
                ratios = [a / top for a in base]
                # the colour itself must match once the alpha is set aside
                same = all(_hue_close(c, a, colours[0], base[0]) for c, a in zip(colours, base))
                if same:
                    kinds.append(("fade", ratios))
                    continue
        kinds.append(("frames", None))
    out = []
    for i, (kind, ratios) in enumerate(kinds):
        if kind == "fade" and out and out[-1][0] == "fade" and all(
                abs(a - b) <= tol for a, b in zip(out[-1][2], ratios)):
            out[-1][1].append(i)
            continue
        if kind != "fade" and out and out[-1][0] == kind:
            out[-1][1].append(i)
            continue
        out.append([kind, [i], ratios])
    result = []
    for kind, idx, ratios in out:
        if kind == "fixed":
            result.append(("fixed", [vecs[0].shapes[i] for i in idx]))
        elif kind == "fade":
            top = max(range(len(vecs)), key=lambda k: ratios[k])
            result.append(("fade", [vecs[top].shapes[i] for i in idx], ratios))
        else:
            result.append(("frames", [[v.shapes[i] for i in idx] for v in vecs]))
    return result
