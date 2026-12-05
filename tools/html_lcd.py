"""The LCD faces (green-lcd.js, casio.js, casio-world.js) and Excel (excel.js).

Their digits are drawn artwork, so each place a digit can stand gets one transparent picture
per character, shown by condition.
"""

import json
import math
import re
import os

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from PIL import Image

from gen_html_faces import (BUILT, FONT_ASSETS, GRID, K, VECTOR_FONTS, HtmlFace, Layout, capture, dim_time,
                            mono_files)
from html_auto import auto, changed
from html_capture import NOW, SOURCES
from html_vector import bbox, vec

DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]


def when(layout, tests, draw):
    """draw() under all of tests: [(name, low, high)]."""
    layout._when += tests
    draw()
    del layout._when[len(layout._when) - len(tests):]


class Sprites:
    """Transparent pictures drawn by a prototype's own functions, added to a layout in order."""

    def __init__(self, face, layout, script, prelude, expose=None, needs=(), replace=None):
        self.face, self.layout, self.script, self.prelude = face, layout, script, prelude
        self.scripts = [*needs, script]
        self.expose, self.replace = expose, replace
        self.queue = []

    def shots(self, jobs):
        return capture(self.scripts, [{"js": self.prelude + js, "now": {**NOW, **now}} for js, now in jobs],
                       mono_files(), self.expose, replace=self.replace)

    def add(self, name, js, tests=(), blink=None, now=None):
        self.queue.append((name, js, now or {}, list(tests), blink))

    def item(self, add):
        """Something that isn't a picture, kept in its place in the order."""
        self.queue.append((None, add, None, None, None))

    def flush(self):
        pictures = iter(self.shots([(js, now) for name, js, now, _, _ in self.queue if name]))
        for name, js, _, tests, blink in self.queue:
            if not name:
                js()
                continue
            self.layout._blink = blink
            when(self.layout, tests, lambda: place(self.face, self.layout, name, next(pictures)))
            self.layout._blink = None
        self.queue = []


def place(face, layout, name, img, fade=False):
    """Crops a full-face picture to what it covers and adds it."""
    box = img.getchannel("A").getbbox()
    if not box:
        return
    x0, y0 = box[0] // 5 * 5, box[1] // 5 * 5
    x1, y1 = -(-box[2] // 5) * 5, -(-box[3] // 5) * 5
    face.picture(name, img.crop((x0, y0, x1, y1)))
    area = (x0 / K, y0 / K, (x1 - x0) / K, (y1 - y0) / K)
    (layout.lit if fade else layout.image)(name, *area)


def hops(face, layout, name, sprites):
    """Sprites shown one second each, sprites: [(second, picture, blink)]. Each distinct
    picture is drawn once and moved to where it is that second, rather than written out
    sixty times over. Pictures alike but for where they lie must lie on whole pixels.

    The curves (rows of boxes) and the small parts drawn over them (eyes looking this way or
    that) are told apart separately, so a body is written once however its eyes turn."""
    groups = {}

    def canonical(s, values):
        """A shape as compared: its form, with its numbers put in values. Rows of boxes count
        as the runs of each row (the same rows can be joined into boxes differently by a hair)."""
        if s["k"] == "bars":
            rows = {}
            for x0, y0, x1, y1 in s["boxes"]:
                for r in range(round(y0), round(y1)):
                    rows.setdefault(r, []).append((x0, x1))
            form = []
            for r, runs in sorted(rows.items()):
                runs.sort()
                values += [x for run in runs for x in run]
                form.append((r, len(runs)))
            return ["bars", s["p"], form]
        form = {}
        for k, v in sorted(s.items()):
            if isinstance(v, float):
                values.append(v)
                form[k] = "#"
            else:
                form[k] = v
        return form

    buckets = {}

    def key(blink, size, shapes):
        """The key of a group holding shapes within 0.15 px of these, or a new one."""
        values = []
        form = (blink, size, json.dumps([canonical(s, values) for s in shapes], sort_keys=True, default=str))
        for other, k in buckets.setdefault(form, []):
            if all(abs(a - b) <= 0.15 for a, b in zip(values, other)):
                return k
        k = (form, len(buckets[form]))
        buckets[form].append((values, k))
        return k

    for second, img, blink in sprites:
        box = img.getchannel("A").getbbox()
        if not box:
            continue
        whole = vec(img)
        if whole is not None and whole.shapes:
            # cut where the shapes lie, not where their soft edges happen to show
            edges = [bbox(s) for s in whole.shapes]
            box = (max(0, math.floor(min(e[0] for e in edges) + 1e-6)), max(0, math.floor(min(e[1] for e in edges) + 1e-6)),
                   min(img.width, math.ceil(max(e[2] for e in edges) - 1e-6)),
                   min(img.height, math.ceil(max(e[3] for e in edges) - 1e-6)))
        x0, y0 = box[:2]
        cut = img.crop(box)
        v = vec(cut)
        if v is None:
            groups.setdefault((blink, cut.tobytes()), (0, cut, blink, []))[3].append((second, x0, y0))
            continue
        heavy = [s["k"] in ("bars", "spans") for s in v.shapes]
        split = heavy.index(False) if False in heavy else len(heavy)
        if any(heavy[split:]):
            split = len(heavy)  # curves over details: kept whole
        for layer, shapes in ((0, v.shapes[:split]), (1, v.shapes[split:])):
            if shapes:
                pic = face.blank(shapes, cut.width, cut.height, cut if layer == 0 or split == 0 else None)
                groups.setdefault(key(blink, cut.size, shapes), (layer, pic, blink, []))[3].append((second, x0, y0))
    blinks = layout._blink
    ordered = sorted(groups.values(), key=lambda g: g[0])  # bodies, then what is drawn over them
    for i, (_, pic, blink, spots) in enumerate(ordered):
        src = f"{name}{i}"
        face.picture(src, pic)
        layout._blink = blink
        _, x0, y0 = spots[0]
        layout.add(type="hop", src=src, x=x0 / K, y=y0 / K, w=pic.width / K, h=pic.height / K,
                   spots=[[s, x / K, y / K] for s, x, y in spots])
    layout._blink = blinks
    return len(groups)


def delta(base, other):
    """Only the pixels of `other` that differ from `base`."""
    mask = Image.fromarray((changed(base, other) * 255).astype("uint8"))
    out = Image.new("RGBA", other.size, (0, 0, 0, 0))
    out.paste(other, (0, 0), mask)
    return out


# ---------------------------------------------------------------- Green LCD

INK, GHOST_ALPHA = "1c2b10", 33


def pixel_font(key, name, ratio):
    """green-lcd.js's 5 x 7 letters as a font whose squares fill `ratio` of each cell."""
    with open(os.path.join(SOURCES, "green-lcd.js"), encoding="utf-8") as f:
        rows = re.findall(r'^\s*(?:"(.)"|([A-Z])): \[(.*?)\],', f.read(), re.M)
    table = {quoted or plain: re.findall(r'"([#.]*)"', body) for quoted, plain, body in rows}
    block_font(key, name, table, "#", side=ratio)


def block_font(key, name, table, mark, side=1.0, grow=0.0):
    """A font from rows of marks, seven rows above the baseline and a column between letters.
    side: how much of a cell each square fills; grow: cells added all round (for outlines)."""
    unit = 100
    names = {c: f"u{ord(c):04X}" for c in table}
    order = [".notdef", *names.values()]
    outlines, metrics = {".notdef": TTGlyphPen(None).glyph()}, {".notdef": (600, 0)}
    for char, lines in table.items():
        pen = TTGlyphPen(None)
        for r, line in enumerate(lines):
            for c, cell in enumerate(line):
                if cell != mark:
                    continue
                left, top = c * unit - round(grow * unit), (7 - r) * unit + round(grow * unit)
                size = round((side + 2 * grow) * unit)
                pen.moveTo((left, top - size))
                pen.lineTo((left, top))
                pen.lineTo((left + size, top))
                pen.lineTo((left + size, top - size))
                pen.closePath()
        outlines[names[char]] = pen.glyph()
    path = os.path.join(FONT_ASSETS, name + ".ttf")
    fb = FontBuilder(8 * unit, isTTF=True)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap({ord(c): n for c, n in names.items()})
    fb.setupGlyf(outlines)
    glyf = fb.font["glyf"]
    for char, lines in table.items():
        metrics[names[char]] = ((len(lines[0]) + 1) * unit, getattr(glyf[names[char]], "xMin", 0))
    fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=700, descent=-100)
    fb.setupNameTable({"familyName": name, "styleName": "Regular"})
    fb.setupOS2(sTypoAscender=700, sTypoDescender=-100, usWinAscent=800, usWinDescent=200)
    fb.setupPost()
    os.makedirs(FONT_ASSETS, exist_ok=True)
    fb.save(path)

    class Block:
        asc, desc, upm = 700, 100, 800

    Block.name, Block.path = name, path
    BUILT[key] = Block()
    VECTOR_FONTS[key] = (name, None, None, None)


def lcd_text(layout, key, value, x, y, px, align="start"):
    """text() of green-lcd.js: x is the left, middle or right of the letters, y their top."""
    x += {"start": 0, "center": px / 2, "end": px}[align]  # the font keeps the gap after the last letter
    for dx, extra in ((px * 0.28, {"alpha": GHOST_ALPHA}), (0, {})):
        layout.add(type="text", font=key, size=8 * px, x=x + dx, base=y + 7 * px + dx, align=align, color=INK,
                   text=value, **extra)


def green_lcd():
    pixel_font("pix83", "html_lcd_small", 0.834)
    pixel_font("pix90", "html_lcd_large", 0.9)
    face, s = HtmlFace("greenlcd"), Layout()
    expose = {"green-lcd.js": ('return { id: "green-lcd",', ["setCtx: (c) => { ctx = c; }", "screen", "signal",
                                                            "battery", "text", "centered", "solid", "pixels",
                                                            "C", "HEART"])}
    p = Sprites(face, s, "green-lcd.js", "const F = GreenLcdFace; F.setCtx(ctx); ", expose)
    still = ("F.screen(); F.signal(120, 22); for (let x = 62; x < 298; x += 6) F.solid(x, 163, 3, 2);"
             "F.text('STEPS', 70, 182, 3); F.text('HEART', 70, 210, 3); F.text('BATT', 70, 238, 3);"
             "for (let i = 0; i < 16; i++) F.solid(70 + i * 10, 270, 8, 12, F.C.ghost);"
             "F.centered('MENU', 315, 2.5);")
    p.add("art", still)
    for filled in range(5):
        low, high = (0, 0) if not filled else (25 * filled - 24, 25 * filled)
        p.add(f"battery{filled}", f"F.battery(205, 22, {high});", [("battery", low, high)])
    p.add("heart_big", "F.pixels(F.HEART, 38, 213, 3);", blink="on")
    p.add("heart_small", "F.pixels(F.HEART, 38, 214.5, 2.5);", blink="off")
    for i in range(16):
        p.add(f"block{i}", f"F.solid({70 + i * 10}, 270, 8, 12);", [("pct", -int(-(i + 0.5) * 6.25 // 1), 10 ** 9)])
    p.flush()
    lcd_text(s, "pix83", "{DAY} {dd} {MON}", 180, 48, 3, "center")
    for item in s.items[-2:]:
        item["upper"] = True
    lcd_text(s, "pix90", "{H}", 58, 84, 9)
    lcd_text(s, "pix90", "{MM}", 202, 84, 9)
    s.blink("on", lambda: lcd_text(s, "pix90", ":", 175, 84, 9))
    lcd_text(s, "pix83", "{steps}", 290, 182, 3, "end")
    s.between("hr", 1, 999, lambda: lcd_text(s, "pix83", "{hr} BPM", 290, 210, 3, "end"))
    s.no_reading(lambda: lcd_text(s, "pix83", "-- BPM", 290, 210, 3, "end"))
    lcd_text(s, "pix83", "{battery}%", 290, 238, 3, "end")
    lcd_text(s, "pix83", "{pct100}%", 290, 266, 3, "end")
    a = Layout()
    for value, x in (("{H}", 58), ("{MM}", 202), (":", 175)):
        a.add(type="text", font="pix90", size=72, x=x, base=180 + 31, align="start", color="b0c66f", text=value)
    face.emit("Green LCD", s, a)


# ---------------------------------------------------------------- Casio Digital

def casio():
    face, s = HtmlFace("casio"), Layout()
    expose = {"casio.js": ('return { id: "casio",', ["setCtx: (c) => { ctx = c; }", "body", "bezel", "glass",
                                                    "recess", "sheen", "digit", "tinyLabel", "batteryBars"])}
    p = Sprites(face, s, "casio.js", "const F = CasioFace; F.setCtx(ctx); ", expose)
    labels = ("F.tinyLabel('ALM', 58, 81, false, 9); F.tinyLabel('SIG', 84, 81, false, 9);"
              "F.tinyLabel('STEPS', 56, 250, true, 9); F.tinyLabel('BPM', 250, 250, true, 9);")
    spill = ("ctx.save(); ctx.globalCompositeOperation = 'lighter';"
             "const g = ctx.createRadialGradient(180, 163, 40, 180, 163, 190);"
             "g.addColorStop(0, 'rgba(140, 255, 150, 0.16)'); g.addColorStop(1, 'rgba(140, 255, 150, 0)');"
             "ctx.fillStyle = g; ctx.fillRect(0, 0, 360, 360); ctx.restore();")
    plain, lit = p.shots([("F.body(); F.bezel(); F.glass(0);" + labels, {}),
                          ("F.body(); F.bezel();" + spill + "F.glass(1);" + labels, {})])
    face.picture("art", plain)
    s.image("art", 0, 0, GRID, GRID)
    face.picture("lit", lit)
    s.lit("lit", 0, 0, GRID, GRID)

    p.add("h24_on", "F.tinyLabel('24H', 110, 81, true, 9);", [("h24", 1, 1)])
    p.add("h24_off", "F.tinyLabel('24H', 110, 81, false, 9);", [("h24", 0, 0)])
    for n in range(1, 5):
        low, high = (0, 25) if n == 1 else (25 * n - 24, 25 * n)
        p.add(f"battery{n}", f"F.batteryBars(154, 74, {high});", [("battery", low, high)])
    for d, day in enumerate(DAY_NAMES, 1):
        p.add(f"week{d}", f"""['SU','MO','TU','WE','TH','FR','SA'].forEach((name, i) => {{
          const cx = 74 + i * 35.5; F.tinyLabel(name, cx, 102, i === {d - 1}, 11, 'center');
          if (i === {d - 1}) {{ ctx.fillStyle = '#1a2611'; ctx.fillRect(cx - 10, 110, 20, 2); }} }});""",
              [("dow", d, d)])

    def seven(name, char, x, y, w, h, t, tests):
        p.add(name, f"F.digit('{char}', {x}, {y}, {w}, {h}, {t}, '#1a2611');", tests)

    # Month-day, right aligned at 302.
    for dl, days in ((1, (1, 9)), (2, (10, 31))):
        for ml, months in ((1, (1, 9)), (2, (10, 12))):
            size = [("day", *days), ("month", *months)]
            chars = [*[("month", 10 ** (ml - 1 - i)) for i in range(ml)], None,
                     *[("day", 10 ** (dl - 1 - i)) for i in range(dl)]]
            for slot, what in enumerate(chars):
                x = 293 - (len(chars) - 1 - slot) * 12
                if what is None:
                    seven(f"dash{dl}{ml}", "-", x, 73, 9, 17, 2.4, size)
                    continue
                value, unit = what
                for v in range(10):
                    if value == "month" and unit == 10 and v != 1 or value == "day" and unit == 10 and not 1 <= v <= 3:
                        continue
                    seven(f"date{dl}{ml}_{slot}_{v}", v, x, 73, 9, 17, 2.4, [*size, (f"{value}@{unit}", v, v)])
    # Hours and minutes, colon, seconds.
    for field, x, y, w, h, t, count in (("h1", 54, 120, 38, 84, 9, 3), ("h2", 99, 120, 38, 84, 9, 10),
                                        ("m1", 163.25, 120, 38, 84, 9, 6), ("m2", 208.25, 120, 38, 84, 9, 10),
                                        ("s1", 258.25, 170, 18, 34, 4.6, 6), ("s2", 281.25, 170, 18, 34, 4.6, 10)):
        for v in range(count):
            seven(f"{field}_{v}", v, x, y, w, h, t, [(field, v, v)])
    p.add("colon", "for (const cy of [145.2, 178.8]) { ctx.fillStyle = 'rgba(26,38,17,0.17)';"
                   "ctx.fillRect(145.3, cy - 4.725 + 1.7, 9.45, 9.45); ctx.fillStyle = '#1a2611';"
                   "ctx.fillRect(144, cy - 4.725, 9.45, 9.45); }", blink="on")
    # Steps: left aligned, one set of places for each length.
    for length in range(1, 7):
        size = [("steps", 0 if length == 1 else 10 ** (length - 1), 10 ** length - 1)]
        for place_ in range(length):
            unit = 10 ** (length - 1 - place_)
            for v in range(10):
                if place_ == 0 and v == 0 and length > 1:
                    continue
                seven(f"steps{place_}_{v}", v, 56 + place_ * 19, 214, 14, 26, 3.8,
                      [*size, (f"steps@{unit}", v, v)])
    # Heart rate: three places, blank where unused, dashes with no reading.
    seven("hr_blank0", " ", 250, 214, 14, 26, 3.8, [("hr", 0, 99)])
    seven("hr_blank1", " ", 269, 214, 14, 26, 3.8, [("hr", 1, 9)])
    seven("hr_dash1", "-", 269, 214, 14, 26, 3.8, [("hr", 0, 0)])
    seven("hr_dash2", "-", 288, 214, 14, 26, 3.8, [("hr", 0, 0)])
    for place_, unit, low in ((0, 100, 100), (1, 10, 10), (2, 1, 1)):
        for v in range(10):
            seven(f"hr{place_}_{v}", v, 250 + place_ * 19, 214, 14, 26, 3.8,
                  [("hr", low, 999), (f"hr@{unit}", v, v)])
    p.add("glass", "F.recess(); F.sheen();")
    p.flush()
    face.emit("Casio Digital", s, dim_time("sans300", 90))


# ---------------------------------------------------------------- Casio World Time

def casio_world():
    face, s = HtmlFace("casioworld"), Layout()
    names = ["setCtx: (c) => { ctx = c; }", "bezel", "printing", "dial", "indicatorWindow", "mapWindow",
             "dateWindow", "timeWindow", "digit", "letter", "hand", "print"]
    expose = {"casio-world.js": ('return { id: "casio-world",', names)}
    replace = {"casio-world.js": [
        ("let light = 0;", "let light = 0; window.LIGHT = (v) => { light = v; };"),
        ("function digit(char, x, y, w, h, t, skew) {", "function digit(char, x, y, w, h, t, skew) { if (window.BARE) return;"),
        ("function letter(char, x, y, w, h, t, skew) {", "function letter(char, x, y, w, h, t, skew) { if (window.BARE) return;"),
        ("function hand(angle, from, to, innerWidth, outerWidth) {",
         "function hand(angle, from, to, innerWidth, outerWidth) { if (window.BARE) return;"),
    ]}
    place_photo = "ctx.translate(180, 180); ctx.scale(0.54, 0.54); ctx.translate(-350, -327);"
    p = Sprites(face, s, "casio-world.js", "const F = CasioWorldFace; F.setCtx(ctx); ", expose,
                needs=["world-map.js"], replace=replace)

    def whole(light, colon):
        js = ("window.BARE = true; ctx.fillStyle = '#181a22'; ctx.fillRect(0, 0, 360, 360);" + place_photo +
              f"LIGHT({light}); const n = {{ ...NOW, colon: {colon} }};"
              "F.bezel(); F.printing(); F.dial(n); F.indicatorWindow(); F.mapWindow(n); F.dateWindow(n);"
              "F.timeWindow({ ...n, colon: false });")
        if light:
            js += ("ctx.save(); ctx.globalCompositeOperation = 'lighter';"
                   "const g = ctx.createRadialGradient(350, 330, 80, 350, 330, 380);"
                   "g.addColorStop(0, 'rgba(120, 255, 150, 0.1)'); g.addColorStop(1, 'rgba(120, 255, 150, 0)');"
                   "ctx.fillStyle = g; ctx.fillRect(-60, -60, 900, 900); ctx.restore();")
        return js, {}

    plain, lit, zones = p.shots([whole(0, "false"), whole(1, "false"), whole(0, "true")])
    face.picture("art", plain)
    s.image("art", 0, 0, GRID, GRID)
    face.picture("lit", lit)
    s.lit("lit", 0, 0, GRID, GRID)
    s.blink("on", lambda: place(face, s, "zones", delta(plain, zones)))

    # The dial's hands turn about its own middle, at (142, 158) on the watch.
    about = "ctx.translate(113.6, 126.4); ctx.scale(0.54, 0.54); ctx.translate(-227, -227);"
    hands = p.shots([(about + f"F.hand(0, {args});", {}) for args in ("36, 72, 4.2, 0.9", "34, 89, 3.6, 0.8",
                                                                      "76, 94, 1.8, 1.8")])
    for name, turns, img in zip(("hand_hour", "hand_minute", "hand_second"), ("hour", "minute", "tick"), hands):
        face.picture(name, img.crop((72, 88, 212, 228)))
        s.hand(name, turns, box=(72 / K, 88 / K, 140 / K, 140 / K))

    for d, day in enumerate(DAY_NAMES, 1):
        p.add(f"day{d}", place_photo + f"[...'{day.upper()}'].forEach((c, i) => {{"
              "F.digit(' ', 368 + i * 32, 352, 24, 40, 4.4, 0.14); F.letter(c, 368 + i * 32, 352, 24, 40, 4.2, 0.14); });",
              [("dow", d, d)])

    def seven(name, char, x, y, w, h, t, skew, tests):
        p.add(name, place_photo + f"F.digit('{char}', {x}, {y}, {w}, {h}, {t}, {skew});", tests)

    for ml, months in ((1, (1, 9)), (2, (10, 12))):
        for dl, days in ((1, (1, 9)), (2, (10, 31))):
            size = [("month", *months), ("day", *days)]
            chars = [*[("month", 10 ** (ml - 1 - i)) for i in range(ml)], None,
                     *[("day", 10 ** (dl - 1 - i)) for i in range(dl)]]
            n = len(chars)
            width = min(19, (92 - (n - 1) * 6) / n)
            for slot, what in enumerate(chars):
                x = 486 + slot * (width + 6)
                if what is None:
                    seven(f"dash{ml}{dl}", "-", x, 352, width, 40, 4.6, 0.16, size)
                    continue
                value, unit = what
                for v in range(10):
                    if value == "month" and unit == 10 and v != 1 or value == "day" and unit == 10 and not 1 <= v <= 3:
                        continue
                    seven(f"date{ml}{dl}_{slot}_{v}", v, x, 352, width, 40, 4.6, 0.16,
                          [*size, (f"{value}@{unit}", v, v)])
    p.add("pm", place_photo + "F.print('PM', 160, 441, 27, '#15181a', { weight: 800, fit: 50, "
                              "family: '\"Segoe UI\", Arial, sans-serif' });", [("h24", 0, 0), ("hour", 12, 23)])
    for field, x, y, w, h, t, skew, count in (("h1", 162, 412, 52, 111, 18, 0.17, 3),
                                              ("h2", 228, 412, 52, 111, 18, 0.17, 10),
                                              ("m1", 328, 412, 52, 111, 18, 0.17, 6),
                                              ("m2", 394, 412, 52, 111, 18, 0.17, 10),
                                              ("s1", 478, 445, 36, 79, 12, 0.22, 6),
                                              ("s2", 522, 445, 36, 79, 12, 0.22, 10)):
        for v in range(count):
            char = " " if field == "h1" and v == 0 else v  # no leading zero on the hour
            seven(f"{field}_{v}", char, x, y, w, h, t, skew, [(field, v, v)])
    p.add("colon", place_photo + "ctx.fillStyle = 'rgba(21,24,26,0.16)'; ctx.fillRect(309.5, 445.5, 11, 11);"
          "ctx.fillRect(303.5, 489.5, 11, 11); ctx.fillStyle = '#15181a'; ctx.fillRect(308, 444, 11, 11);"
          "ctx.fillRect(302, 488, 11, 11);", blink="on")
    p.flush()
    face.emit("Casio World Time", s, dim_time("sans300", 90))


# ---------------------------------------------------------------- Excel

def excel():
    expose = {"excel.js": ('return { id: "excel",', ["setCtx: (c) => { ctx = c; }", "write"])}

    def chart(face, s):
        s.rect(149, 248, 84, 18, "63be7b", grow="pct")  # the data bar behind the goal
        # Today's column. The watch keeps no earlier days, so the others stay empty.
        for k in range(1, 21):
            low, high = 5 * k, 10 ** 9 if k == 20 else 5 * k + 4
            s.between("pct", low, high, lambda: s.rect(315.36, 254 - 3 * k, 8.14, 3 * k, "217346"))
        p = Sprites(face, s, "excel.js", "const F = ExcelFace; F.setCtx(ctx); ctx.textBaseline = 'middle'; ", expose)
        for d in range(1, 8):
            p.add(f"initials{d}", f"""[...Array(7).keys()].forEach((i) => {{
              const initial = 'SMTWTFS'[({d - 1} - (6 - i) + 14) % 7], today = i === 6;
              F.write(initial, 242 + 5 + i * 78 / 7 + 1.5 + (78 / 7 - 3) / 2, 262, 10, today ? '#217346' : '#6b6b6b',
                      {{ align: 'center', weight: today ? 700 : 400 }}); }});""", [("dow", d, d)])
        p.flush()

    auto("excel", "Excel", "excel.js", "ExcelFace", [
        ("[SMTWF]", None),
        (r"Sat 28 Nov", "{DAY} {dd} {MON}"),
        (r"10:08", "{H}:{MM}"),
        ("12480", "{steps}"), ("72 bpm", "{hr} bpm"), ("78%", "{battery}%"), ("83%", "{pct100}%"),
    ], now={"weekSteps": [0] * 6}, fixed={"weekSteps": [0] * 6}, before=chart,
        bars=[("pct", {}, {"steps": 0})], expose=expose,
        # The substitute for Calibri runs larger, so it is set a size down.
        replace={"excel.js": [("${size}px ${FONT}", "${size * 0.9}px ${FONT}")]})


FACES = {"greenlcd": green_lcd, "casio": casio, "casioworld": casio_world, "excel": excel}
ORIGINALS = {
    "greenlcd": ("green-lcd", "GreenLcdFace", []),
    "casio": ("casio", "CasioFace", []),
    "casioworld": ("casio-world", "CasioWorldFace", ["world-map.js"]),
    "excel": ("excel", "ExcelFace", []),
}
