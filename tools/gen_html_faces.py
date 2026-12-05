"""Faces copied from the HTML watch face prototypes (originals kept in tools/html_faces).

A face is described once, in the prototype's own 360 x 360 coordinates, as rectangles,
polygons and text in the prototype's bitmap font. From that description this writes:
  * the watch face (watchfaces/<face>),
  * its preview image,
  * shared/src/main/assets/<face>/spec.json, which HtmlFacePainter draws in the apps.

Run:     python tools/gen_html_faces.py [face ...]   (also run by gen_watchfaces.py)
Compare: python tools/compare_html_faces.py         (original beside preview)
"""

import json
import math
import os
import re
import shutil
import sys

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

# Face files import this module by name, also when it runs as the script.
sys.modules.setdefault("gen_html_faces", sys.modules[__name__])

import gen_watchfaces as g
from gen_watchfaces import ROOT, SIZE, Font, argb, condition, indent, part_text, template, write_module
from gen_more_faces import ASSETS, Face, animated, app_frames, picture
from html_capture import NOW, SOURCES, capture
import html_vector
import html_wff
from html_vector import Vec, count as shape_count, segments, shapes_json, split_common, vec

GRID = 360             # the prototypes' design grid
K = SIZE / GRID        # prototype units -> watch face units
SS = 10                # preview supersampling, per prototype unit
FONT = "dos_vga"
ASCENT, EM = 13, 16    # font rows above the baseline, rows per em
ACCENTS = [("classic", "55FFFF")]  # the prototypes have one look each

# ---------------------------------------------------------------- the bitmap font


def glyphs():
    with open(os.path.join(SOURCES, "font.js"), encoding="utf-8") as f:
        pairs = re.findall(r"""^\s*("(?:\\.|[^"\\])*"|'[^']*'): "([0-9A-F]{32})",""", f.read(), re.M)
    out = {}
    for key, rows in pairs:
        char = json.loads(key) if key[0] == '"' else key[1:-1]
        out[char] = bytes.fromhex(rows)
    return out


def build_font(path):
    """font.js as a TrueType font: one square per lit pixel, so it stays exact at any size."""
    unit = 100
    table = glyphs()
    names = {char: f"u{ord(char):04X}" for char in table}
    order = [".notdef", *names.values()]
    outlines = {".notdef": TTGlyphPen(None).glyph()}
    for char, rows in table.items():
        pen = TTGlyphPen(None)
        for row, bits in enumerate(rows):
            col = 0
            while col < 8:
                if not bits & (0x80 >> col):
                    col += 1
                    continue
                start = col
                while col < 8 and bits & (0x80 >> col):
                    col += 1
                top, bottom = (ASCENT - row) * unit, (ASCENT - row - 1) * unit
                pen.moveTo((start * unit, bottom))
                pen.lineTo((start * unit, top))
                pen.lineTo((col * unit, top))
                pen.lineTo((col * unit, bottom))
                pen.closePath()
        outlines[names[char]] = pen.glyph()
    fb = FontBuilder(EM * unit, isTTF=True)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap({ord(c): n for c, n in names.items()})
    fb.setupGlyf(outlines)
    glyf = fb.font["glyf"]
    fb.setupHorizontalMetrics({n: (8 * unit, getattr(glyf[n], "xMin", 0)) for n in order})
    ascent, descent = ASCENT * unit, (EM - ASCENT) * unit
    fb.setupHorizontalHeader(ascent=ascent, descent=-descent)
    fb.setupNameTable({"familyName": "Watch Wise DOS", "styleName": "Regular"})
    fb.setupOS2(sTypoAscender=ascent, sTypoDescender=-descent, usWinAscent=ascent, usWinDescent=descent)
    fb.setupPost()
    os.makedirs(os.path.dirname(path), exist_ok=True)
    fb.save(path)


class DosFont:
    name = FONT


# ---------------------------------------------------------------- vector fonts

# key -> (resource name, source file, variable axes, (x scale, y scale))
# JetBrains Mono is squeezed to the width and capital height of the prototypes' Consolas.
VECTOR_FONTS = {
    "mono": ("html_mono", "jetbrainsmono_regular.ttf", None, (0.916, 0.874)),
    "monob": ("html_mono_bold", "jetbrainsmono_extrabold.ttf", None, (0.916, 0.874)),
    "sans300": ("html_sans_light", "roboto.ttf", {"wght": 300}, None),
    "sans400": ("html_sans", "roboto.ttf", {"wght": 400}, None),
    "sans500": ("html_sans_medium", "roboto.ttf", {"wght": 500}, None),
    "sans800": ("html_sans_extrabold", "roboto.ttf", {"wght": 800}, None),
    "sans600": ("html_sans_semibold", "roboto.ttf", {"wght": 600}, None),
    "sans700": ("html_sans_bold", "roboto.ttf", {"wght": 700}, None),
    "serifb": ("html_serif_bold", "notoserif_bold.ttf", None, None),
    "serifi": ("html_serif_italic", "notoserif_italic.ttf", None, None),
    "serifbi": ("html_serif_bold_italic", "notoserif_bolditalic.ttf", None, None),
}
EXTRA_CHARS = "…└•●♥↑→✓·"
FONT_ASSETS = os.path.join(ASSETS, "fonts")
BUILT = {}  # key -> Font-like object, filled by font()


class DosFont:
    name = FONT
    asc, desc, upm = ASCENT, EM - ASCENT, EM


BUILT["dos"] = DosFont()


def font(key):
    """Builds a vector font once, into the apps' assets; faces copy the file into res/font."""
    if key not in BUILT:
        name, src, axes, scale = VECTOR_FONTS[key]
        built = Font(src, FONT_ASSETS, name, axes, extra_chars=EXTRA_CHARS, ligatures=False)
        if scale:
            squeeze(built.path, *scale)
            tt = TTFont(built.path)
            built.hmtx, built.cmap = tt["hmtx"], tt.getBestCmap()
        BUILT[key] = built
    return BUILT[key]


def squeeze(path, sx, sy):
    """Scales every outline and advance; the font's line metrics stay."""
    tt = TTFont(path)
    source = tt.getGlyphSet()
    new = {}
    for name in tt.getGlyphOrder():
        recording = DecomposingRecordingPen(source)
        source[name].draw(recording)
        pen = TTGlyphPen(None)
        recording.replay(TransformPen(pen, (sx, 0, 0, sy, 0, 0)))
        new[name] = pen.glyph()
    glyf, hmtx = tt["glyf"], tt["hmtx"]
    for name, glyph in new.items():
        glyf[name] = glyph
        glyph.recalcBounds(glyf)
        hmtx[name] = (round(hmtx[name][0] * sx), getattr(glyph, "xMin", 0))
    for table in ("GSUB", "GPOS", "GDEF", "fpgm", "prep", "cvt ", "hdmx", "VDMX", "LTSH"):
        if table in tt:
            del tt[table]
    tt.save(path)


def mono_files():
    return font("mono").path, font("monob").path


def middle(key, size, y):
    """Baseline of text drawn with the canvas's textBaseline "middle" at y."""
    f = font(key)
    return y + size * (f.asc - f.desc) / (f.asc + f.desc) / 2


def measure(key, text_, size):
    return font(key).width(text_, size)


# ---------------------------------------------------------------- live values

_LEAP = "([YEAR] % 4 == 0 ? 1 : 0)"
_NEXT_LEAP = "(([YEAR] + 1) % 4 == 0 ? 1 : 0)"
# Days until 25 December: day 359 of the year, 360 in a leap year.
XMAS = (f"([DAY_OF_YEAR] <= 359 + {_LEAP} ? 359 + {_LEAP} - [DAY_OF_YEAR] "
        f": 365 + {_LEAP} - [DAY_OF_YEAR] + 359 + {_NEXT_LEAP})")

# name -> (watch face expression, preview text)
VALUES = {
    "MM": ("[MINUTE_Z]", "08"),
    "SS": ("[SECOND_Z]", "32"),
    "DAY": ("[DAY_OF_WEEK_S]", "Sat"),
    "d": ("[DAY]", "28"),
    "dd": ("[DAY_Z]", "28"),
    "mm": ("[MONTH_Z]", "11"),
    "MON": ("[MONTH_S]", "Nov"),
    "yy": ("[YEAR] % 100", "26"),
    "DAYF": ("[DAY_OF_WEEK_F]", "Saturday"),
    "temp": ("round([WEATHER.TEMPERATURE])", "20"),
    "ks": ("floor([STEP_COUNT] / 1000)", "12"),
    "left": ("clamp([STEP_GOAL] - [STEP_COUNT], 0, 1000000)", "2520"),
    "kr": ("[STEP_COUNT] % 1000", "480"),
    "steps": ("[STEP_COUNT]", "12480"),
    "score": ("[STEP_COUNT]", "12480"),
    "xmas": (XMAS, "27"),
    "goal": ("[STEP_GOAL]", "15000"),
    "hr": ("[HEART_RATE]", "72"),
    "battery": ("[BATTERY_PERCENT]", "78"),
    "pct": ("floor([STEP_PERCENT])", "83"),
    "pct100": ("floor(clamp([STEP_PERCENT], 0, 100))", "83"),
    "kcal": ("round([STEP_COUNT] * 0.04)", "499"),
    "km": ("floor(round([STEP_COUNT] * 0.0076) / 10)", "9"),
    "kmf": ("round([STEP_COUNT] * 0.0076) % 10", "5"),
}
# Values whose width changes: name -> (watch face source, most digits)
COUNTS = {"steps": ("[STEP_COUNT]", 6), "hr": ("[HEART_RATE]", 3), "battery": ("[BATTERY_PERCENT]", 3),
          "pct": ("floor([STEP_PERCENT])", 3)}
SAMPLE = {"steps": 12480, "hr": 72, "battery": 78, "pct": 83, "hour": 10, "weather": 1, "h12m": 608, "h1": 1, "h2": 0, "m1": 0, "m2": 8,
          "s1": 3, "s2": 2, "dow": 7, "h24": 1,
          "month": 11, "day": 28, "second": 32, "minute": 8, "shown": 10, "xmas": 27, "roll": 0}
SHOWN_HOUR = "([IS_24_HOUR_MODE] ? [HOUR_0_23] : [HOUR_1_12])"
# What `when` can test.
TESTS = {"steps": "[STEP_COUNT]", "hr": "[HEART_RATE]", "battery": "[BATTERY_PERCENT]",
         "pct": "floor([STEP_PERCENT])", "hour": "[HOUR_0_23]",
         "weather": "([WEATHER.IS_AVAILABLE] ? 1 : 0)",
         "h12m": "([HOUR_0_23] % 12) * 60 + [MINUTE]",
         "h1": f"floor({SHOWN_HOUR} / 10)", "h2": f"{SHOWN_HOUR} % 10",
         "m1": "floor([MINUTE] / 10)", "m2": "[MINUTE] % 10",
         "s1": "floor([SECOND] / 10)", "s2": "[SECOND] % 10", "dow": "[DAY_OF_WEEK]",
         "h24": "([IS_24_HOUR_MODE] ? 1 : 0)", "month": "[MONTH]", "day": "[DAY]", "second": "[SECOND]",
         "minute": "[MINUTE]", "shown": SHOWN_HOUR, "xmas": XMAS, "roll": "floor([MILLISECOND] / 125)"}
# Bars grow with these: name -> (watch face expression 0..100, sample)
LEVELS = {"battery": ("[BATTERY_PERCENT]", 78), "pct": ("clamp([STEP_PERCENT], 0, 100)", 83.2)}


def digit_range(name, digits):
    """The values of `name` that are `digits` long, as (low, high)."""
    most = COUNTS[name][1]
    low = 0 if digits == 1 else 10 ** (digits - 1)
    high = 10 ** 9 if digits == most else 10 ** digits - 1
    if name == "hr" and digits == 1:
        low = 1  # 0 means "no reading"
    return low, high


def expression(name):
    """The watch's expression for a `when` name; "steps@100" is the hundreds digit of steps."""
    if "@" in name:
        value, unit = name.split("@")
        return f"floor({TESTS[value]} / {unit}) % 10"
    return TESTS[name]


def sample(name):
    if "@" in name:
        value, unit = name.split("@")
        return SAMPLE[value] // int(unit) % 10
    return SAMPLE[name]


# Elements a face's XML may hold: the watch's face runtime keeps them all in memory and ran
# out on a face of about 100,000 (Pac-Man) on the Wear OS 7 emulator.
ELEMENT_BUDGET = 30000


class Layout:
    """Items in drawing order. Coordinates are the prototype's."""

    def __init__(self):
        self.items = []
        self._when = []     # [(value, low, high)]
        self._blink = None  # a BLINKS name: only in that part of each second
        self._turn = None   # a HANDS name: the item turns with it about the centre

    def add(self, **item):
        if self._when:
            item["when"] = list(self._when)
        if self._blink:
            item["blink"] = self._blink
        if self._turn:
            item["turn"] = self._turn
        self.items.append(item)

    def rect(self, x, y, w, h, color, grow=None):
        """grow: a LEVELS name; the width is that percentage of w."""
        extra = {"grow": grow} if grow else {}
        self.add(type="rect", x=x, y=y, w=w, h=h, color=color, **extra)

    def round(self, x, y, w, h, r, color, grow=None):
        extra = {"grow": grow} if grow else {}
        self.add(type="rect", x=x, y=y, w=w, h=h, r=r, color=color, **extra)

    def circle(self, cx, cy, r, color):
        self.add(type="circle", x=cx - r, y=cy - r, w=2 * r, h=2 * r, color=color)

    def image(self, src, x, y, w, h, grow=None):
        """grow: a LEVELS name; that percentage of the picture's width is shown."""
        extra = {"grow": grow} if grow else {}
        self.add(type="image", src=src, x=x, y=y, w=w, h=h, **extra)

    def hand(self, src, turns, alpha=255, box=(0, 0, GRID, GRID)):
        """A picture turned about its middle; turns: a HANDS name; box: where it lies."""
        extra = {} if alpha == 255 else {"alpha": alpha}
        x, y, w, h = box
        self.add(type="hand", src=src, turns=turns, x=x, y=y, w=w, h=h, **extra)

    def spin(self, src, cx, cy, side, k=0.0, o=0.0, swing=0.0, rate=0.0, glow=None, alpha=255):
        """A square picture about (cx, cy) turned by k times the gear train's angle, plus o,
        plus a balance wheel's swing of +-swing, plus rate degrees a second.
        glow: (radius, base strength) for a ring the pulse of light runs through."""
        extra = {} if alpha == 255 else {"alpha": alpha}
        if glow:
            extra["glow"] = list(glow)
        self.add(type="spin", src=src, x=cx - side / 2, y=cy - side / 2, w=side, h=side, k=k, o=o, swing=swing,
                 rate=rate, **extra)

    def lit(self, src, x, y, w, h, kind="light"):
        """A picture whose strength follows a FADES curve."""
        self.add(type="image", src=src, x=x, y=y, w=w, h=h, fade=kind)

    def fall(self, src, x, y, w, span, loops, sway, waves, phase):
        """A picture `span` tall that falls its own height `loops` times a minute, joined end to
        end, swaying sideways `waves` times a minute."""
        self.add(type="fall", src=src, x=x, y=y, w=w, h=span, loops=loops, sway=sway, waves=waves, phase=phase)

    def drift(self, src, x, y, w, h, start, speed, span):
        """A picture crossing from the left again and again: x = (start + speed * t) % span - w."""
        self.add(type="drift", src=src, x=x, y=y, w=w, h=h, start=start, speed=speed, span=span)

    def anim(self, src, x, y, w, h, count, ms):
        """count frames, ms each, looping."""
        self.add(type="anim", src=src, x=x, y=y, w=w, h=h, count=count, ms=ms)

    def slide(self, src, x, y, w, h, per_second):
        """A picture that travels per_second units a second, starting again each minute."""
        self.add(type="slide", src=src, x=x, y=y, w=w, h=h, dx=per_second)

    def write(self, key, value, x, y, size, color, align="start", upper=False, spacing=0):
        """Vector text with the canvas's "middle" baseline at y."""
        extra = {"upper": True} if upper else {}
        if spacing:
            extra["spacing"] = spacing / size  # ems
        self.add(type="text", font=key, size=size, x=x, base=middle(key, size, y), align=align, color=color,
                 text=value, **extra)

    def text(self, parts, x, y, zoom, color=None):
        """Bitmap text. parts: a string, or a list of (string or {value}, colour); y is the cell's top."""
        if isinstance(parts, str):
            parts = [(parts, color)]
        for part, colour in parts:
            self.add(type="text", font="dos", size=EM * zoom, x=x, base=y + ASCENT * zoom, align="start",
                     color=colour, text=part)
            x += self.width(part) * 8 * zoom

    def width(self, part):
        """Length in characters of a piece of text, under the current `when`."""
        total = 0
        for piece in re.split(r"(\{\w+\})", part):
            if piece.startswith("{"):
                name = piece[1:-1]
                if name in COUNTS:
                    total += len(self.digits(name))
                else:
                    total += 3 if name in ("DAY", "MON") else 2
            else:
                total += len(piece)
        return total

    def digits(self, name):
        """A stand-in as long as the value under the current `when`."""
        low = next(lo for v, lo, hi in reversed(self._when) if v == name)
        return "0" * len(str(max(low, 0)))

    def between(self, name, low, high, draw):
        self._when.append((name, low, high))
        draw()
        self._when.pop()

    def each_length(self, name, draw):
        """draw(digits) once per possible length of a changing value."""
        for digits in range(1, COUNTS[name][1] + 1):
            self.between(name, *digit_range(name, digits), lambda: draw(digits))

    def no_reading(self, draw):
        self.between("hr", 0, 0, draw)

    def blink(self, phase, draw):
        self._blink = phase
        draw()
        self._blink = None


# ---------------------------------------------------------------- watch face XML

# blink name -> (milliseconds per cycle, shown in the first half)
BLINKS = {"on": (1000, True), "off": (1000, False), "fast_on": (250, True), "fast_off": (250, False)}
# beat_on / beat_off: a heart at 75 a minute, big for the first fifth of each beat
BEAT = "[SECOND_MILLISECOND] % 0.8 &lt; 0.16"


def blink_alpha(name):
    if name.startswith("beat"):
        return f"{BEAT} ? {'255 : 0' if name == 'beat_on' else '0 : 255'}"
    period, first = BLINKS[name]
    return f"[MILLISECOND] % {period} &lt; {period // 2} ? {255 if first else 0} : {0 if first else 255}"


# Angles a picture can turn by: name -> (watch face expression in degrees, sample)
HANDS = {
    "hour": ("([HOUR_0_23] % 12 + [MINUTE] / 60) * 30", 304.0),
    "minute": ("([MINUTE] + [SECOND] / 60) * 6", 51.2),
    "second": ("[SECOND] * 6", 192.0),
    # A second hand that steps with a small overshoot.
    # Carries a picture taken once a second round to the next one.
    "step": ("[MILLISECOND] * 0.006", 0.0),
    "sweep": ("[SECOND_MILLISECOND] * 6", 192.0),
    # six small steps a second
    "beat6": ("floor([SECOND_MILLISECOND] * 6)", 192.0),
    "tick": ("([SECOND] - 1) * 6 + 6 * (1 + 1.9 * (clamp([MILLISECOND] / 170, 0, 1) - 1) "
             "* (clamp([MILLISECOND] / 170, 0, 1) - 1) * (clamp([MILLISECOND] / 170, 0, 1) - 1) "
             "+ 1.2 * (clamp([MILLISECOND] / 170, 0, 1) - 1) * (clamp([MILLISECOND] / 170, 0, 1) - 1))", 192.0),
}

DAY_SECONDS = "([HOUR_0_23] * 3600 + [MINUTE] * 60 + [SECOND_MILLISECOND])"
# 13 breaths a minute
BREATH = "(0.5 + 0.5 * sin([SECOND_MILLISECOND] * 1.361357)) * 255"
# The gear train: it steps 3 degrees twice a second, overshooting like an escapement.
_HOUR_SECONDS = "([MINUTE] * 60 + [SECOND_MILLISECOND])"
_SETTLE = f"(clamp(({_HOUR_SECONDS} * 2 - floor({_HOUR_SECONDS} * 2)) / 0.14, 0, 1) - 1)"
TRAIN = (f"((floor({_HOUR_SECONDS} * 2) + 1 + 2.4 * {_SETTLE} * {_SETTLE} * {_SETTLE} "
         f"+ 1.4 * {_SETTLE} * {_SETTLE}) * 3)")
# A pulse of light running outwards through the mandala's rings, every 7.5 seconds
PULSE_FROM, PULSE_SPAN, PULSE_SECONDS, PULSE_WIDTH = 0.0, 340.0, 7.5, 44.0


def spin_angle(item):
    """(expression, preview degrees) for a spin item."""
    parts, sample_ = [], item["o"]
    if item["k"]:
        parts.append(f'{item["k"]:.6f} * {TRAIN}')
        sample_ += item["k"] * (1024 + 1) * 3
    if item["swing"]:
        parts.append(f'{item["swing"]:.3f} * sin([MILLISECOND] * 0.0062831853)')
    if item["rate"]:
        parts.append(f'{item["rate"]:.5f} * {DAY_SECONDS}')
        sample_ += item["rate"] * (10 * 3600 + 8 * 60 + 32)
    parts.append(f'{item["o"]:.4f}')
    return " + ".join(parts), sample_ % 360


def glow_alpha(radius, base):
    at = f"({PULSE_FROM} + ([SECOND_MILLISECOND] / {PULSE_SECONDS} - floor([SECOND_MILLISECOND] / {PULSE_SECONDS})) * {PULSE_SPAN})"
    return f"clamp({base:.4f} + 0.3 * clamp(1 - abs({radius:.2f} - {at}) / {PULSE_WIDTH}, 0, 1), 0, 1) * 255"


LIGHT = ("clamp(([SECOND_MILLISECOND] % 15 - 10) * 4, 0, 1) "
         "* clamp((12.6 - [SECOND_MILLISECOND] % 15) / 0.6, 0, 1) * 255")


FADES = {"light": LIGHT, "breath": BREATH}


def is_static(item):
    return (item["type"] not in ("anim", "hand", "slide", "fall", "drift", "spin", "flick", "hop") and not item.get("when") and not item.get("blink")
            and not item.get("turn") and not item.get("grow")
            and not item.get("fade") and "{" not in item.get("text", ""))


def shape_xml(item):
    x, y, w, h = (item[k] * K for k in ("x", "y", "w", "h"))
    px, py = math.floor(x), math.floor(y)
    box_w, box_h = math.ceil(x + w) - px + 1, math.ceil(y + h) - py + 1
    where = f'x="{g.fmt(x - px)}" y="{g.fmt(y - py)}" width="{g.fmt(w)}" height="{g.fmt(h)}"'
    fill = f'<Fill color="{argb(item["color"], item.get("alpha", 255))}"/>'
    if item["type"] == "circle":
        shape = f"<Ellipse {where}>{fill}</Ellipse>"
    elif item.get("r"):
        r = g.fmt(item["r"] * K)
        shape = f'<RoundRectangle {where} cornerRadiusX="{r}" cornerRadiusY="{r}">{fill}</RoundRectangle>'
    else:
        shape = f"<Rectangle {where}>{fill}</Rectangle>"

    def part(left, top):
        return f'<PartDraw x="{left}" y="{top}" width="{box_w}" height="{box_h}">\n  {shape}\n</PartDraw>'

    grow = item.get("grow")
    if not grow:
        return part(px, py)
    # A bar: the shape is clipped by a group that widens with the level.
    expr = f"{g.fmt(x - px)} + {g.fmt(w)} * {LEVELS[grow][0]} / 100"
    return (f'<Group name="bar_{next(g._time_ids)}" x="{px}" y="{py}" width="{box_w}" height="{box_h}">\n'
            f'  <Transform target="width" value="{expr}"/>\n{indent(part(0, 0), 2)}\n</Group>')


CURRENT = None  # the HtmlFace being written; its pictures' shapes


def art(src, x, y, w, h, angle=None, alpha=255, extra=""):
    """A picture: drawn as shapes when it has them, else (the prototypes' own photos) a PartImage."""
    v = CURRENT.vectors.get(src) if CURRENT else None
    if v is None:
        return picture(src, x, y, w, h, angle=angle, alpha=alpha, extra=extra)
    return html_wff.vector_group(CURRENT, v, x, y, w, h, angle, alpha, extra)


def part_xml(item):
    if item["type"] == "spin":
        x, y, w, h = (item[k] * K for k in ("x", "y", "w", "h"))
        glow = item.get("glow")
        extra = f'\n  <Transform target="alpha" value="{g.escape(glow_alpha(*glow))}"/>' if glow else ""
        return art(item["src"], x, y, w, h, angle=spin_angle(item)[0], alpha=item.get("alpha", 255), extra=extra)
    if item["type"] == "fall":
        x, y, w, h = (item[k] * K for k in ("x", "y", "w", "h"))
        across = f'{g.fmt(x)} + {g.fmt(item["sway"] * K)} * sin([SECOND_MILLISECOND] * {item["waves"] * math.pi / 30:.6f} + {item["phase"]:.4f})'
        down = f'([SECOND_MILLISECOND] * {item["loops"] * h / 60:.5f}) % {g.fmt(h)}'
        return "\n".join(
            art(item["src"], x, y + above, w, h,
                    extra=f'\n  <Transform target="x" value="{across}"/>'
                          f'\n  <Transform target="y" value="{y + above:.2f} + {down}"/>')
            for above in (0, -h))
    if item["type"] == "drift":
        x, y, w, h, start, speed, span = (item[k] * K for k in ("x", "y", "w", "h", "start", "speed", "span"))
        across = f'({start:.2f} + {speed:.4f} * {DAY_SECONDS}) % {span:.2f} - {w:.2f}'
        return art(item["src"], x, y, w, h, extra=f'\n  <Transform target="x" value="{across}"/>')
    if item["type"] == "slide":
        x, y, w, h = (item[k] * K for k in ("x", "y", "w", "h"))
        move = f'{g.ifmt(x)} + [SECOND_MILLISECOND] * {g.fmt(item["dx"] * K)}'
        return art(item["src"], x, y, w, h, extra=f'\n  <Transform target="x" value="{move}"/>')
    if item["type"] == "hand":
        x, y, w, h = (item[k] * K for k in ("x", "y", "w", "h"))
        return art(item["src"], x, y, w, h, angle=HANDS[item["turns"]][0], alpha=item.get("alpha", 255))
    if item["type"] == "image":
        x, y, w, h = (item[k] * K for k in ("x", "y", "w", "h"))
        grow = item.get("grow")
        if item.get("fade"):
            return art(item["src"], x, y, w, h, alpha=0,
                           extra=f'\n  <Transform target="alpha" value="{g.escape(FADES[item["fade"]])}"/>')
        if not grow:
            return art(item["src"], x, y, w, h, alpha=item.get("alpha", 255))
        return (f'<Group name="bar_{next(g._time_ids)}" x="{g.ifmt(x)}" y="{g.ifmt(y)}" width="{g.ifmt(w)}" '
                f'height="{g.ifmt(h)}">\n  <Transform target="width" value="{g.fmt(w)} * {LEVELS[grow][0]} / 100"/>\n'
                f'{indent(art(item["src"], 0, 0, w, h), 2)}\n</Group>')
    if item["type"] == "hop":
        # one picture, moved each second to where it is then (and off the face when it isn't)
        x, y, w, h = (item[k] * K for k in ("x", "y", "w", "h"))
        across, down = "-1000", "0"
        for second, sx, sy in reversed(item["spots"]):
            across = f"([SECOND] == {second} ? {g.fmt(sx * K)} : {across})"
            down = f"([SECOND] == {second} ? {g.fmt(sy * K)} : {down})"
        return art(item["src"], x, y, w, h, extra=f'\n  <Transform target="x" value="{g.escape(across)}"/>'
                                                  f'\n  <Transform target="y" value="{g.escape(down)}"/>')
    if item["type"] == "flick":
        x, y, w, h = (item[k] * K for k in ("x", "y", "w", "h"))
        n = len(item["factors"])
        index = f"(floor([SECOND_MILLISECOND] * {1000 / item['ms']:.4f}) % {n})"
        expr = str(round(255 * item["factors"][-1]))
        for i in range(n - 2, -1, -1):
            expr = f"({index} == {i} ? {round(255 * item['factors'][i])} : {expr})"
        return art(item["src"], x, y, w, h, extra=f'\n  <Transform target="alpha" value="{expr}"/>')
    if item["type"] == "anim" and CURRENT and item["src"] in CURRENT.frames:
        return html_wff.vector_animation(CURRENT, CURRENT.frames[item["src"]], *(item[k] * K for k in ("x", "y", "w", "h")),
                                         item["ms"])
    if item["type"] == "anim":
        x, y, w, h = (g.ifmt(item[k] * K) for k in ("x", "y", "w", "h"))
        return f"""<PartAnimatedImage x="{x}" y="{y}" width="{w}" height="{h}">
  <AnimationController play="ON_VISIBLE" repeat="TRUE" beforePlaying="FIRST_FRAME" afterPlaying="FIRST_FRAME"/>
  <AnimatedImage resource="{item["src"]}" format="WEBP"/>
</PartAnimatedImage>"""
    if item["type"] in ("rect", "circle"):
        return shape_xml(item)
    face = font(item["font"])
    size = item["size"] * K
    pieces = re.split(r"(\{\w+\})", item["text"])
    names = [p[1:-1] for p in pieces if p.startswith("{")]
    x, align = item["x"] * K, item["align"]
    left, wide = x, SIZE * 1.5
    if align == "center":
        half = min(x, SIZE - x)
        left, wide = x - half, 2 * half
    elif align == "end":
        left, wide = 0, x
    top = item["base"] * K - face.asc / face.upm * size
    line_h = (face.asc + face.desc) / face.upm * size

    def line(hour):
        fmt, exprs = "", []
        for p in pieces:
            if p.startswith("{"):
                exprs.append(hour if p == "{H}" else VALUES[p[1:-1]][0])
                fmt += {"{kr}": "%03d", "{score}": "%05d"}.get(p, "%s")
            else:
                fmt += p.replace("%", "%%")
        body = template(fmt, *exprs) if exprs else g.escape(item["text"])
        if item.get("upper"):
            body = f"<Upper>{body}</Upper>"
        return part_text(left, top, wide, line_h + 2, face, size, argb(item["color"], item.get("alpha", 255)), body,
                         align=align.upper(), letter_spacing=item.get("spacing"))

    if "H" in names:
        return condition(f"h24_{next(g._time_ids)}", "[IS_24_HOUR_MODE]", line("[HOUR_0_23_Z]"),
                         line("[HOUR_1_12_Z]"))
    return line(None)


def wrapped(items, key, wrap):
    """Consecutive items with the same key(item) are put in one wrapper, when it has one."""
    out, i = [], 0
    while i < len(items):
        value = key(items[i])
        j = i
        while j < len(items) and key(items[j]) == value:
            j += 1
        out += wrap(value, items[i:j])
        i = j
    return out


def whole_group(name, target, value, body):
    return (f'<Group name="{name}_{next(g._time_ids)}" x="0" y="0" width="{SIZE}" height="{SIZE}" pivotX="0.5" '
            f'pivotY="0.5">\n  <Transform target="{target}" value="{value}"/>\n{indent(body, 2)}\n</Group>')


def scene_xml(items):
    """Items under the same condition share it; inside, so do blinking and turning ones."""
    def moving(value, run):
        blink, turn = value
        body = "\n".join(part_xml(item) for item in run)
        if turn:
            body = whole_group("turn", "angle", g.escape(HANDS[turn][0]), body)
        if blink:
            body = whole_group("blink", "alpha", blink_alpha(blink), body)
        return [body]

    def guarded(when, run):
        parts = wrapped(run, lambda i: (i.get("blink"), i.get("turn")), moving)
        if not when:
            return parts
        tests = " && ".join(f"{expression(v)} >= {lo} && {expression(v)} <= {hi}" for v, lo, hi in when)
        return [condition(f"len_{next(g._time_ids)}", tests, "\n".join(parts))]

    return wrapped(items, lambda i: i.get("when"), guarded)


# ---------------------------------------------------------------- preview image

def paint(items, pictures, under=None):
    """Items drawn at the prototype's sample reading (Sat 28 Nov, 10:08:32, colon on), over
    `under`. pictures: resource name -> image (animations: the first frame)."""
    table = glyphs()
    out = under.copy() if under else Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    layer = None

    def flush():
        nonlocal layer
        if layer:  # premultiplied while shrinking, so edges don't pick up black
            out.alpha_composite(layer.convert("RGBa").resize((SIZE, SIZE), Image.BOX).convert("RGBA"))
            layer = None

    def pen():
        nonlocal layer
        if not layer:
            layer = Image.new("RGBA", (SS * GRID, SS * GRID), (0, 0, 0, 0))
        return ImageDraw.Draw(layer)

    def box(x, y, w, h):
        return [round(x * SS), round(y * SS), round((x + w) * SS) - 1, round((y + h) * SS) - 1]

    for item in items:
        if item.get("fade") or item.get("blink") in ("off", "fast_off", "beat_on") or any(not lo <= sample(v) <= hi for v, lo, hi in item.get("when", [])):
            continue
        kind = item["type"]
        if kind == "hand":
            flush()
            img = pictures[item["src"]].rotate(-HANDS[item["turns"]][1], Image.BICUBIC)
            if item.get("alpha", 255) != 255:
                img.putalpha(img.getchannel("A").point(lambda a: a * item["alpha"] // 255))
            out.alpha_composite(img, (round(item["x"] * K), round(item["y"] * K)))
        elif kind == "slide":
            flush()
            out.alpha_composite(pictures[item["src"]], (round((item["x"] + 32 * item["dx"]) * K), round(item["y"] * K)))
        elif kind == "spin":
            flush()
            img = pictures[item["src"]].rotate(-spin_angle(item)[1], Image.BICUBIC)
            strength = item["glow"][1] if item.get("glow") else item.get("alpha", 255) / 255
            if strength < 1:
                img.putalpha(img.getchannel("A").point(lambda a: int(a * strength)))
            whole = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
            whole.paste(img, (round(item["x"] * K), round(item["y"] * K)))
            out.alpha_composite(whole)
        elif kind == "fall":
            flush()
            t, img = 32.0, pictures[item["src"]]
            x = item["x"] + item["sway"] * math.sin(t * item["waves"] * math.pi / 30 + item["phase"])
            down = (t * item["loops"] * item["h"] / 60) % item["h"]
            for above in (0, -item["h"]):
                whole = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
                whole.paste(img, (round(x * K), round((item["y"] + above + down) * K)))
                out.alpha_composite(whole)
        elif kind == "drift":
            flush()
            t = 10 * 3600 + 8 * 60 + 32
            x = (item["start"] + item["speed"] * t) % item["span"] - item["w"]
            whole = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
            whole.paste(pictures[item["src"]], (round(x * K), round(item["y"] * K)))
            out.alpha_composite(whole)
        elif kind == "hop":
            flush()
            for second, sx, sy in item["spots"]:
                if second == SAMPLE["second"]:
                    out.alpha_composite(pictures[item["src"]], (round(sx * K), round(sy * K)))
        elif kind in ("image", "anim", "flick"):
            flush()
            img = pictures[item["src"]]
            if item.get("grow"):
                img = img.crop((0, 0, max(1, round(img.width * LEVELS[item["grow"]][1] / 100)), img.height))
            out.alpha_composite(img, (round(item["x"] * K), round(item["y"] * K)))
        elif kind in ("rect", "circle"):
            w = item["w"] * (LEVELS[item["grow"]][1] / 100 if item.get("grow") else 1)
            area = box(item["x"], item["y"], w, item["h"])
            if area[2] < area[0]:
                continue
            ink = "#%s%02x" % (item["color"], item.get("alpha", 255))
            if item.get("alpha", 255) != 255:
                flush()
            if kind == "circle":
                pen().ellipse(area, fill=ink)
            elif item.get("r"):
                pen().rounded_rectangle(area, min(item["r"] * SS, (area[2] - area[0]) / 2), fill=ink)
            else:
                pen().rectangle(area, fill=ink)
            if item.get("alpha", 255) != 255:
                flush()
        else:
            s = re.sub(r"\{(\w+)\}", lambda m: "10" if m[1] == "H" else VALUES[m[1]][1], item["text"])
            if item.get("upper"):
                s = s.upper()
            if item["font"] == "dos":
                z = item["size"] / EM
                start = item["x"] - len(s) * 8 * z * {"start": 0, "center": 0.5, "end": 1}[item["align"]]
                for i, char in enumerate(s):
                    for row, bits in enumerate(table[char]):
                        for col in range(8):
                            if bits & (0x80 >> col):
                                pen().rectangle(box(start + (i * 8 + col) * z,
                                                    item["base"] - ASCENT * z + row * z, z, z),
                                                fill="#" + item["color"])
            else:
                f = ImageFont.truetype(font(item["font"]).path, round(item["size"] * SS))
                anchor = {"start": "ls", "center": "ms", "end": "rs"}[item["align"]]
                if item.get("alpha", 255) != 255:
                    flush()
                ink = "#%s%02x" % (item["color"], item.get("alpha", 255))
                if item.get("spacing"):
                    gap = item["spacing"] * item["size"] * SS
                    total = f.getlength(s) + gap * (len(s) - 1)
                    x = item["x"] * SS - total * {"start": 0, "center": 0.5, "end": 1}[item["align"]]
                    for char in s:
                        pen().text((x, item["base"] * SS), char, font=f, anchor="ls", fill=ink)
                        x += f.getlength(char) + gap
                else:
                    pen().text((item["x"] * SS, item["base"] * SS), s, font=f, anchor=anchor, fill=ink)
                if item.get("alpha", 255) != 255:
                    flush()
    flush()
    return out


# ---------------------------------------------------------------- writing a face

class HtmlFace:
    """A face module and the pictures captured for it.

    Captured pictures carry the shapes Chrome drew for them (tools/html_vector.py): the watch
    face and the apps draw those shapes. Only the prototypes' own photos stay pictures."""

    def __init__(self, face):
        self.name = face
        self.f = Face(face, ACCENTS)
        self.pictures = {}  # name -> captured image (previews)
        self.vectors = {}   # name -> Vec
        self.frames = {}    # animation name -> [Vec]
        self.photos = {}    # (source, crop, size) -> resource name
        # Nothing from an earlier run is kept.
        for d in (self.f.drawables, self.f.assets):
            if os.path.isdir(d):
                for file in os.listdir(d):
                    if file.endswith((".png", ".webp", ".json")):
                        os.remove(os.path.join(d, file))

    def picture(self, name, img):
        """A captured picture, used by image items."""
        self.pictures[name] = img
        v = vec(img)
        if v is not None:
            self.vectors[name] = v
        else:  # one of the prototype's own photos
            self.f.save(img, name)

    def photo(self, s):
        """A photo the prototype draws, cut and sized as drawn; returns its resource name."""
        key = (s["url"], s["sx"], s["sy"], s["sw"], s["sh"], max(1, round(s["w"])), max(1, round(s["h"])))
        if key not in self.photos:
            name = f"photo{len(self.photos)}"
            path = os.path.normpath(os.path.join(SOURCES, s["url"].lstrip("/")))
            img = Image.open(path).convert("RGBA")
            img = img.crop((round(s["sx"]), round(s["sy"]), round(s["sx"] + s["sw"]), round(s["sy"] + s["sh"])))
            self.f.save(img.resize(key[5:], Image.LANCZOS), name)
            self.photos[key] = name
        return self.photos[key]

    @staticmethod
    def blank(shapes, w, h, pixels=None):
        """A picture of shapes; its pixels (for the previews) are `pixels` or nothing."""
        img = pixels.copy() if pixels is not None else Image.new("RGBA", (w, h), (0, 0, 0, 0))
        img.info["vec"] = Vec(shapes, w, h)
        return img

    def text_xml(self, s, k):
        """Text drawn inside a picture, as a PartText."""
        return part_xml(html_wff.text_item(s, k, K))

    def animation(self, layout, name, frames, ms):
        """Crops full-face frames to what they ever cover and adds the item. Frames with shapes
        are drawn by the clock one at a time; others become an animated picture."""
        boxes = [b for b in (im.getchannel("A").getbbox() for im in frames) if b]
        x0 = min(b[0] for b in boxes) // 5 * 5  # multiples of 5 px are whole prototype quarters
        y0 = min(b[1] for b in boxes) // 5 * 5
        x1 = min(SIZE, -(-max(b[2] for b in boxes) // 5) * 5)
        y1 = min(SIZE, -(-max(b[3] for b in boxes) // 5) * 5)
        cut = [im.crop((x0, y0, x1, y1)) for im in frames]
        if all(vec(c) is not None for c in cut):
            w, h = x1 - x0, y1 - y0
            area = (x0 / K, y0 / K, w / K, h / K)
            segs = segments([vec(c) for c in cut])
            if segs is not None and len(segs) <= 40:
                # Runs that stay put are drawn once; runs that only flicker are drawn once and
                # faded by the clock; only the rest is drawn frame by frame.
                for i, seg in enumerate(segs):
                    part = f"{name}_{i}"
                    pixels = cut[0] if i == 0 else None  # the previews show the first frame
                    if seg[0] == "fixed":
                        self.picture(part, self.blank(seg[1], w, h, pixels))
                        layout.image(part, *area)
                    elif seg[0] == "fade":
                        self.picture(part, self.blank(seg[1], w, h, pixels))
                        layout.add(type="flick", src=part, x=area[0], y=area[1], w=area[2], h=area[3], ms=ms,
                                   factors=[round(f, 3) for f in seg[2]])
                    else:
                        self.frames[part] = [Vec(m, w, h) for m in seg[1]]
                        self.pictures[part] = pixels or self.blank([], w, h)
                        layout.anim(part, *area, len(cut), ms)
                return
            # What every frame draws alike is drawn once, under and over the changing part.
            under, middles, over = split_common([vec(c) for c in cut])
            area = (x0 / K, y0 / K, w / K, h / K)
            if under:
                self.picture(name + "_under", self.blank(under, w, h))
                layout.image(name + "_under", *area)
            self.frames[name] = [Vec(m, w, h) for m in middles]
            self.pictures[name] = cut[0]
            layout.anim(name, *area, len(cut), ms)
            if over:
                self.picture(name + "_over", self.blank(over, w, h))
                layout.image(name + "_over", *area)
            return
        else:
            animated(self.f, name, cut, 1000 / ms, x0, y0)
            app_frames(self.f, name, cut)
        self.pictures[name] = cut[0]
        layout.anim(name, x0 / K, y0 / K, (x1 - x0) / K, (y1 - y0) / K, len(cut), ms)

    def emit(self, title, full, ambient):
        global CURRENT
        CURRENT = self
        f = self.f
        keys = {i["font"] for i in [*full.items, *ambient.items] if i["type"] == "text"}
        for v in [*self.vectors.values(), *(fr for frames in self.frames.values() for fr in frames)]:
            keys |= {s["font"] for s in v.shapes if s["k"] == "text"}
        for key in sorted(keys):
            if key == "dos":
                build_font(os.path.join(f.fonts, FONT + ".ttf"))
                build_font(os.path.join(FONT_ASSETS, FONT + ".ttf"))
            else:
                shutil.copyfile(font(key).path, os.path.join(f.fonts, VECTOR_FONTS[key][0] + ".ttf"))
        # Over the watch's budget, curves are drawn in coarser rows there (tools/html_vector.py).
        # Then animations at fewer frames, and paint too faint to matter on the watch left off.
        # Cheapest to the eye first; the last step is kept even if still over.
        for coarse, stride, faint in ((1, 1, 0), (2, 1, 0), (2, 2, 0), (3, 2, 0), (3, 2, 0.12), (4, 2, 0.12),
                                      (4, 3, 0.2), (6, 3, 0.2)):
            html_vector.COARSE, html_vector.STRIDE, html_vector.WATCH_FAINT = coarse, stride, faint
            scene = [g.group("full", scene_xml(full.items), ambient_alpha=0),
                     g.group("ambient", scene_xml(ambient.items), alpha=0, ambient_alpha=200)]
            elements = sum(len(re.findall(r"<[A-Z]", part)) for part in scene)
            if elements <= ELEMENT_BUDGET:
                break
        html_vector.COARSE, html_vector.STRIDE, html_vector.WATCH_FAINT = 1, 1, 0.0
        level = f"rows x{coarse}" + (f", frames /{stride}" if stride > 1 else "") + (f", faint <{faint}" if faint else "")

        def spec(items):
            return [dict(i, font=VECTOR_FONTS[i["font"]][0] if i["font"] != "dos" else FONT)
                    if i["type"] == "text" else i for i in items]

        def shapes(v):
            out = []
            for s in shapes_json(v.shapes):
                if s["k"] == "img":
                    s["res"] = self.photo(s)
                elif s["k"] == "text":
                    s["font"] = VECTOR_FONTS[s["font"]][0]
                out.append(s)
            return {"w": v.w, "h": v.h, "s": out}

        os.makedirs(f.assets, exist_ok=True)
        with open(os.path.join(f.assets, "spec.json"), "w", encoding="utf-8", newline="\n") as out:
            json.dump({"full": spec(full.items), "ambient": spec(ambient.items),
                       "vectors": {n: shapes(v) for n, v in self.vectors.items()},
                       "frames": {n: [shapes(v) for v in fr] for n, fr in self.frames.items()}},
                      out, ensure_ascii=False, separators=(",", ":"))
        total = sum(shape_count(v.shapes) for v in self.vectors.values())
        print(f"[gen] {self.name}: {elements} elements ({level}), {total} shapes in pictures, {len(self.frames)} animations, "
              f"{len(self.photos) + sum(1 for n in self.pictures if n not in self.vectors and n not in self.frames)} photos")
        f.save_previews(lambda _: paint(full.items, self.pictures))
        write_module(self.name, title, ACCENTS, scene, f.res, f.base, user_config=False, editable=False)
        CURRENT = None


def emit(face, title, full, ambient):
    HtmlFace(face).emit(title, full, ambient)


def dim_clock(x, y, zoom):
    """Always-on: just the time, in white on black."""
    a = Layout()
    a.text("{H}:{MM}", x, y, zoom, "ffffff")
    return a


def dim_time(key, size, y=180):
    a = Layout()
    a.write(key, "{H}:{MM}", GRID / 2, y, size, "ffffff", align="center")
    return a


# ---------------------------------------------------------------- shared pieces

def ring(layout, radius, y_min, y_max, thickness, color):
    """Pixel-stepped ring on the 1-unit grid, limited to rows y_min..y_max (runs per row)."""
    centre = GRID / 2
    for y in range(y_min, y_max):
        run = None
        for x in range(GRID + 1):
            d = math.hypot(x + 0.5 - centre, y + 0.5 - centre)
            lit = x < GRID and radius - thickness < d <= radius
            if lit and run is None:
                run = x
            elif not lit and run is not None:
                layout.rect(run, y, x - run, 1, color)
                run = None


def js_round(v):
    return math.floor(v + 0.5)


def centred(layout, s, y, zoom, color):
    layout.text(s, js_round((GRID - len(s) * 8 * zoom) / 2), y, zoom, color)


# ---------------------------------------------------------------- Turbo C (turbo-c.js, round shape)

def turbo_c():
    black, white, blue, gray = "000000", "ffffff", "0a14c4", "cacaca"
    yellow, cyan, red, bright_red, orange = "ffff55", "55ffff", "e00000", "ff5555", "e89a20"
    s = Layout()
    s.rect(0, 0, GRID, GRID, blue)

    # Editor frame: a double border following the round edge, with the file name on top.
    for inset, radius in ((0, 176), (5, 171)):
        upper, lower = 62 + inset, 298 - inset - 2
        for y in (upper, lower):
            half = math.floor(math.sqrt(radius ** 2 - (y + 1 - GRID / 2) ** 2))
            s.rect(GRID / 2 - half, y, half * 2, 2, white)
        ring(s, radius, upper, lower, 2, white)
    title = "NONAME00.CPP"
    gap = len(title) * 16 + 12
    s.rect((GRID - gap) / 2, 54, gap, 22, blue)
    centred(s, title, 51, 2, white)

    # Date and sensors, written as code.
    s.add(type="text", font="dos", size=32, x=68, base=80 + 26, align="start", color=gray, text="// {DAY} {dd} {MON}",
          upper=True)

    def reading(label, value, y, extra):
        def line(digits):
            parts = [(label, yellow), ("= ", white), ("{%s}" % value, cyan), (";", yellow)]
            s.text(parts, 68, y, 2)
            extra(68 + (len(label) + 2 + digits + 1) * 16)
        s.each_length(value, line)

    reading("steps ", "steps", 224, lambda end: s.blink("on", lambda: s.rect(end + 2, 228, 12, 20, orange)))

    def heart(end):
        s.blink("on", lambda: s.text("♥", end + 8, 256, 2, bright_red))
        s.blink("off", lambda: s.text("♥", end + 8, 256, 2, red))

    reading("heart ", "hr", 256, heart)

    def no_heart():
        s.text([("heart ", yellow), ("= ", white), ("--", cyan), (";", yellow)], 68, 256, 2)
        heart(68 + 11 * 16)

    s.no_reading(no_heart)

    # The time, inside the Compiling dialog.
    x, y, w, h = 60, 112, GRID - 120, 98
    s.rect(x + 8, y + 8, w, h, black)
    s.rect(x, y, w, h, gray)
    for inset in (5, 10):
        top, height = y + inset + 3, h - inset * 2 - 3
        s.rect(x + inset, top, w - inset * 2, 2, white)
        s.rect(x + inset, top + height - 2, w - inset * 2, 2, white)
        s.rect(x + inset, top, 2, height, white)
        s.rect(x + w - inset - 2, top, 2, height, white)
    caption = " Compiling "
    s.rect((GRID - len(caption) * 16) / 2, y, len(caption) * 16, 22, gray)
    centred(s, caption, y - 2, 2, black)
    clock_x = (GRID - 5 * 40) / 2
    s.text("{H}", clock_x, y + 21, 5, black)
    s.blink("on", lambda: s.text(":", clock_x + 80, y + 21, 5, black))
    s.text("{MM}", clock_x + 120, y + 21, 5, black)

    # Menu and status bars; the round face holds fewer entries.
    def bar(entries, y, height, text_y):
        s.rect(0, y, GRID, height, gray)
        width = sum(len(k + r) * 16 for k, r in entries)
        x = (GRID - width - 16 * (len(entries) - 1)) / 2
        for key, rest in entries:
            s.text([(key, red), (rest, black)], x, text_y, 2)
            x += len(key + rest) * 16 + 16

    bar([("F", "ile"), ("E", "dit")], 0, 48, 18)
    bar([("F1", " Help")], 306, 54, 308)
    emit("turboc", "Turbo C", s, dim_clock(clock_x, y + 21, 5))


# ---------------------------------------------------------------- BIOS Setup (bios.js, round shape)

def bios():
    blue, navy, gray, black = "0b1fb0", "000070", "cacaca", "000000"
    light, value_colour, select, red = "dcdcdc", "ffff55", "00b4b4", "e00000"
    zoom, char = 1.5, 12
    s = Layout()
    s.rect(0, 0, GRID, GRID, blue)
    s.rect(0, 0, GRID, 38, gray)
    centred(s, "BIOS SETUP", 8, zoom, black)

    names = ["Main", "Boot", "Exit"]
    total = sum(len(n) * char + 12 for n in names) + 14 * (len(names) - 1)
    s.rect(0, 40, GRID, 26, navy)
    x = (GRID - total) / 2
    for i, name in enumerate(names):
        width = len(name) * char + 12
        if i == 0:
            s.rect(x, 40, width, 26, gray)
        s.text(name, x + 6, 43, zoom, black if i == 0 else light)
        x += width + 14

    left, right = 44, 316
    s.rect(left - 8, 72, right - left + 16, 76, select)
    s.text("Time", left, 74, zoom, black)
    clock_x = js_round((GRID - 10 * char * 2) / 2)  # [HH:MM:SS]
    s.text("[{H}", clock_x, 92, zoom * 2, black)
    s.blink("on", lambda: s.text(":", clock_x + 3 * 24, 92, zoom * 2, black))
    s.text("{MM}", clock_x + 4 * 24, 92, zoom * 2, black)
    s.blink("on", lambda: s.text(":", clock_x + 6 * 24, 92, zoom * 2, black))
    s.text("{SS}]", clock_x + 7 * 24, 92, zoom * 2, black)

    s.text("Date", left, 160, zoom, light)
    date = "[{DAY} {dd}/{mm}/{yy}]"
    s.text(date, right - s.width(date) * char, 160, zoom, value_colour)

    def row(label, y, name, before, after):
        s.text(label, left, y, zoom, light)

        def line(digits):
            s.text("%s{%s}%s" % (before, name, after),
                   right - (len(before) + digits + len(after)) * char, y, zoom, value_colour)
        s.each_length(name, line)

    row("Step Count", 192, "steps", "[", "]")
    row("Heart Rate", 224, "hr", "[", " BPM]")
    s.no_reading(lambda: s.text("[-- BPM]", right - 8 * char, 224, zoom, value_colour))
    row("Battery", 256, "battery", "[", "%]")

    s.rect(0, 306, GRID, 54, gray)
    key, rest = "F10", " Save&Exit"
    x = js_round((GRID - len(key + rest) * char) / 2)
    s.text(key, x, 311, zoom, red)
    s.text(rest, x + len(key) * char, 311, zoom, black)
    emit("bios", "BIOS Setup", s, dim_clock((GRID - 5 * 24) / 2, 156, zoom * 2))


import html_claude  # noqa: E402  (uses the helpers above)
import html_pages  # noqa: E402
import html_analog  # noqa: E402
import html_motion  # noqa: E402
import html_pixel  # noqa: E402
import html_lcd  # noqa: E402
import html_arcade  # noqa: E402
import html_scenes  # noqa: E402
import html_movements  # noqa: E402
import html_cozy  # noqa: E402

FACES = {"turboc": turbo_c, "bios": bios, **html_claude.FACES, **html_pages.FACES, **html_analog.FACES, **html_motion.FACES, **html_pixel.FACES, **html_lcd.FACES, **html_arcade.FACES, **html_scenes.FACES, **html_movements.FACES, **html_cozy.FACES}

if __name__ == "__main__":
    for name in sys.argv[1:] or FACES:
        FACES[name]()
