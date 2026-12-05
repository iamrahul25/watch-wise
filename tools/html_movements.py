"""The skeleton watches and the mandala (mechanical.js, tourbillon.js, cylinder.js, mandala.js).

Their still layers are the prototypes' own canvases; gears, balance wheels, discs, rings and
hands are separate pictures the watch turns.
"""

import math
import re

from PIL import Image

from gen_html_faces import GRID, K, SIZE, HtmlFace, Layout, capture, measure, mono_files
from html_capture import NOW
from html_lcd import Sprites, place

TAU = 2 * math.pi
CENTRE = SIZE // 2  # where turning parts are drawn to be cut out


class Movement:
    """A face module whose pictures come from one script's own functions."""

    def __init__(self, module, script, js_name, anchor, names, replace=(), scaled=True):
        self.face, self.s = HtmlFace(module), Layout()
        expose = {script: (anchor, ["setCtx: (c) => { ctx = c; }", *(["setScale: (v) => { s = v; }"] if scaled else []),
                                    *names])}
        # Turning parts keep their shadows centred; a hand's shadow can be drawn alone.
        shadows = [("c.shadowOffsetX = dx * s;", "c.shadowOffsetX = (window.CAST ? window.CAST : window.NOOFF ? 0 : dx) * s;"),
                   ("c.shadowOffsetY = dy * s;", "c.shadowOffsetY = (window.CAST || window.NOOFF ? 0 : dy) * s;")]
        self.scripts, self.expose = [script], expose
        self.replace = {script: [*(shadows if scaled else []), *replace]}
        self.prelude = f"const F = {js_name}; F.setCtx(ctx); " + ("F.setScale(1.25); " if scaled else "")
        self.p = Sprites(self.face, self.s, script, self.prelude, expose, replace=self.replace)

    def shots(self, jobs):
        out = []
        for i in range(0, len(jobs), 60):
            out += capture(self.scripts, [{"js": self.prelude + js, "now": {**NOW, **now}} for js, now in jobs[i:i + 60]],
                           mono_files(), self.expose, replace=self.replace)
        return out

    def layer(self, name, js, now=None):
        """A still layer, where it comes in the order."""
        self.p.add(name, js, now=now)

    def cut(self, name, js, half=None):
        """A part drawn about the middle of the canvas, as a square picture; returns its side."""
        img = self.shots([(js, {})])[0]
        if half is None:
            box = img.getchannel("A").getbbox()
            half = max(CENTRE - box[0], box[2] - CENTRE, CENTRE - box[1], box[3] - CENTRE) + 1
        half = min(CENTRE, int(half))
        self.face.picture(name, img.crop((CENTRE - half, CENTRE - half, CENTRE + half, CENTRE + half)))
        return 2 * half / K

    def turning(self, name, js, x, y, half=None, **motion):
        """js draws the part with its pivot at (180, 180); it turns about (x, y)."""
        self.p.flush()
        side = self.cut(name, js, half)
        self.s.spin(name, round(x * K) / K, round(y * K) / K, side, **motion)

    def hand(self, name, js, turns, cast):
        """js draws a hand at 12 o'clock; cast: where its shadow falls (dx, dy)."""
        self.p.flush()
        shadow, solid = self.shots([("window.CAST = 1000; ctx.translate(-1000, 0);" + js, {}),
                                    ("window.NOOFF = true; ctx.shadowColor = 'transparent';"
                                     "const hide = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'shadowColor');"
                                     "Object.defineProperty(ctx, 'shadowColor', { set() {}, get() { return 'transparent'; } });" + js, {})])
        self.face.picture(name + "_shadow", shadow)
        self.s.hand(name + "_shadow", turns, box=(cast[0], cast[1], GRID, GRID))
        self.face.picture(name, solid)
        self.s.hand(name, turns)

    def finish(self, title, ambient):
        self.p.flush()
        self.face.emit(title, self.s, ambient)


def gear_motion(defs):
    """Each gear's turn as (times the train's angle, plus degrees), through the meshing."""
    out = []
    by = {}
    for g in defs:
        if g.get("parent"):
            k, o = by[g["parent"]]
            motion = (k * g["ratio"], math.degrees(math.radians(o) * g["ratio"] + g["offset"]) % 360)
        else:
            motion = (g["drive"], 0.0)
        by[g["id"]] = motion
        out.append({**g, "k": motion[0], "o": motion[1]})
    return out


def read_gears(m):
    """The gear list as the script resolves it."""
    import io
    import json
    img, calls = capture(m.scripts, [{"js": m.prelude + "ctx.fillText(JSON.stringify(F.GEARS.map((g) => ({ id: g.id,"
                                            " x: g.x, y: g.y, drive: g.drive || 0, ratio: g.ratio || 0, offset: g.offset || 0,"
                                            " back: !!g.back, parent: g.parent ? g.parent.id : null }))), 0, 0);", "now": NOW}],
                         mono_files(), m.expose, replace=m.replace, calls=True)[0]
    return gear_motion(json.loads(calls[0]["s"]))


def add_gear(m, index, g, back_alpha=255):
    m.turning(f"gear_{g['id']}", f"window.NOOFF = true; const g = F.GEARS[{index}], sprite = F.gearSprite(g);"
              "const lit = F.lightGear(sprite, 0, g.metal); F.shadow(ctx, 5, 0, 0, 'rgba(0,0,0,0.75)');"
              "ctx.drawImage(lit, 180 - sprite.half, 180 - sprite.half, sprite.half * 2, sprite.half * 2);",
              g["x"], g["y"], k=g["k"], o=g["o"], alpha=back_alpha)


def digit_times(m, key, size, x, y, colour_js, tests="shown", glow=""):
    """The time as pictures of each digit in each place; x: the middle of 'hh:mm'."""
    digit, colon = measure(key, "0", size), measure(key, ":", size)
    left = x - (4 * digit + colon) / 2
    for field, at, count in (("h1", left, 3), ("h2", left + digit, 10), ("m1", left + 2 * digit + colon, 6),
                             ("m2", left + 3 * digit + colon, 10)):
        for v in range(count):
            m.p.add(f"{field}_{v}", f"{glow}{colour_js(v, at, y)}", [(field, v, v)])
    return left + 2 * digit


def time_ambient(key, size, colour, y=180):
    a = Layout()
    a.write(key, "{H}:{MM}", GRID / 2, y, size, colour, align="center")
    return a


# ---------------------------------------------------------------- Mechanical

def mechanical():
    m = Movement("mechanical", "mechanical.js", "MechanicalFace", 'return { id: "mechanical",',
                 ["layers", "GEARS", "gearSprite", "lightGear", "shadow", "drawBalance", "hand", "secondsHand", "shoe",
                  "heart", "battery", "label", "SUBDIALS", "DATE", "BALANCE"],
                 replace=[('ctx.strokeStyle = "#7fa6e8";', "ctx.strokeStyle = window.PART === 'wheel' ? 'transparent' : \"#7fa6e8\";"),
                          ("inAperture(ctx);\n    ctx.clip();\n    ctx.translate(x, y);", "ctx.translate(x, y);"),
                          ("    ctx.rotate(angle);\n    shadow(ctx, 5, 2.5, 3.5",
                           "    if (window.PART === 'spring') { ctx.restore(); return; }\n    ctx.rotate(angle);\n    shadow(ctx, 5, 2.5, 3.5")])
    s = m.s
    gears = read_gears(m)
    m.layer("art", "ctx.drawImage(F.layers().base, 0, 0, 360, 360);")
    for i, g in enumerate(gears):
        add_gear(m, i, g, 178 if g["id"].startswith("s") else 255)
    m.layer("bridges", "ctx.drawImage(F.layers().bridges, 0, 0, 360, 360);")
    # The balance swings once a second: its hairspring as a loop, the wheel turned.
    m.p.flush()
    springs = m.shots([("window.PART = 'spring'; F.drawBalance(3.3 * Math.sin(NOW.time / 1000 * 6.2832));", {"time": t})
                       for t in range(0, 1000, 100)])
    m.face.animation(s, "spring", springs, 100)
    balance = (274, 152)
    m.turning("balance", f"window.PART = 'wheel'; window.NOOFF = true; ctx.translate({180 - balance[0]}, {180 - balance[1]});"
              "F.drawBalance(0);", *balance, swing=math.degrees(3.3))
    m.layer("cock", "const set = F.layers(); ctx.drawImage(set.cock, 0, 0, 360, 360); ctx.drawImage(set.plate, 0, 0, 360, 360);")
    m.layer("marks", "F.shoe(104, 212); F.heart(256, 212);")
    for low in range(0, 101, 2):
        level = min(100, low + (1 if low < 100 else 0))
        m.p.add(f"battery{low}", f"F.battery(F.SUBDIALS.battery, {level});", [("battery", low, low + 1)])
    m.p.flush()
    s.write("sans600", "{DAY}", 165, 92.5, 15, "f4f4f4", align="center", upper=True)
    s.write("sans600", "{dd}", 204, 92.5, 15, "f4f4f4", align="center")
    s.between("steps", 0, 999, lambda: s.write("sans600", "{steps}", 104, 234, 15, "f2f2f2", align="center"))
    s.between("steps", 1000, 10 ** 9, lambda: s.write("sans600", "{ks},{kr}", 104, 234, 15, "f2f2f2", align="center"))
    s.between("hr", 1, 999, lambda: s.write("sans600", "{hr}", 256, 234, 15, "f2f2f2", align="center"))
    s.no_reading(lambda: s.write("sans600", "--", 256, 234, 15, "f2f2f2", align="center"))
    s.write("sans600", "{battery}%", 180, 295, 14, "f2f2f2", align="center")
    m.hand("hour", "F.hand(0, 98, 16, 8.5, 26);", "hour", (3, 5))
    m.hand("minute", "F.hand(0, 150, 18, 7, 28);", "minute", (3, 5))
    m.layer("hub", "const hub = ctx.createRadialGradient(178, 178, 0, 180, 180, 8); hub.addColorStop(0, '#ffffff');"
                   "hub.addColorStop(1, '#6d7179'); ctx.fillStyle = hub; ctx.beginPath(); ctx.arc(180, 180, 7.5, 0, 6.2832);"
                   "ctx.fill();")
    m.hand("second", "F.secondsHand(0);", "sweep", (2, 3.5))
    a = Layout()
    for name, turns in (("hour", "hour"), ("minute", "minute")):
        a.hand(name, turns)
    m.finish("Mechanical", a)


# ---------------------------------------------------------------- Tourbillon

def tourbillon():
    m = Movement("tourbillon", "tourbillon.js", "TourbillonFace", 'return { id: "tourbillon",',
                 ["layers", "GEARS", "gearSprite", "lightGear", "shadow", "cabochon", "balanceWheel", "cage",
                  "dateWindow", "lanceHand", "secondsHand", "SKELETON_R", "TOURB", "DATE", "SANS"],
                 replace=[('ctx.strokeStyle = "rgba(120, 165, 235, 0.85)";',
                           "ctx.strokeStyle = window.PART === 'wheel' ? 'transparent' : \"rgba(120, 165, 235, 0.85)\";"),
                          ("    // Blue hairspring, breathing with the balance.", "    if (window.PART === 'wheel') return;"),
                          ("    ctx.fillText(now.day.toUpperCase(), x - 22, y + 1);",
                           "    if (!window.BLANK) ctx.fillText(now.day.toUpperCase(), x - 22, y + 1);"),
                          ("    ctx.fillText(String(Number(now.dd)), box.x + box.w / 2, y + 1);",
                           "    if (!window.BLANK) ctx.fillText(String(Number(now.dd)), box.x + box.w / 2, y + 1);")])
    s = m.s
    gears = read_gears(m)
    m.layer("art", "const set = F.layers(); ctx.drawImage(set.dial, 0, 0, 360, 360); ctx.drawImage(set.base, 0, 0, 360, 360);")
    for i, g in enumerate(gears):
        if g["back"]:
            add_gear(m, i, g, 191)
    m.layer("bridges", "ctx.drawImage(F.layers().bridges, 0, 0, 360, 360);")
    for i, g in enumerate(gears):
        if not g["back"]:
            add_gear(m, i, g)
    # The dial again outside the skeleton opening, so no gear shows over it.
    m.layer("surround", "ctx.drawImage(F.layers().dial, 0, 0, 360, 360); ctx.globalCompositeOperation = 'destination-out';"
                        "ctx.beginPath(); ctx.arc(180, 180, F.SKELETON_R, 0, 6.2832); ctx.fill();")
    m.layer("jewel", "F.cabochon(); const set = F.layers(); ctx.drawImage(set.ring, 0, 0, 360, 360);"
                     "ctx.drawImage(set.recess, 0, 0, 360, 360);")
    x, y = 180, 272
    m.turning("balance", f"window.PART = 'wheel'; window.NOOFF = true; ctx.translate(0, {180 - y}); F.balanceWheel(0);",
              x, y, k=1.0, swing=math.degrees(2.6))
    m.p.flush()
    springs = m.shots([("ctx.globalAlpha = 1; const a = 2.6 * Math.sin(NOW.time / 1000 * 6.2832);"
                        f"ctx.translate({x}, {y}); ctx.strokeStyle = 'rgba(120,165,235,0.85)'; ctx.lineWidth = 0.5;"
                        "ctx.beginPath(); for (let i = 0; i <= 260; i++) { const k = i / 260;"
                        " const t = k * 7 * 6.2832 + a * (1 - k) * 0.8, r = 17 + k * 14;"
                        " i ? ctx.lineTo(Math.cos(t) * r, Math.sin(t) * r) : ctx.moveTo(Math.cos(t) * r, Math.sin(t) * r); }"
                        " ctx.stroke();", {"time": t}) for t in range(0, 1000, 100)])
    m.face.animation(s, "spring", springs, 100)
    m.turning("cage", f"window.NOOFF = true; ctx.translate(0, {180 - y}); F.cage(0);", x, y, k=1.0)
    m.layer("front", "ctx.drawImage(F.layers().tring, 0, 0, 360, 360); window.BLANK = true; F.dateWindow(NOW);")
    m.p.flush()
    s.write("sans600", "{DAY}", 158, 93, 18, "f4f4f4", align="center", upper=True)
    s.write("sans600", "{d}", 213, 93, 20, "111111", align="center")
    m.hand("hour", "F.lanceHand(0, 96, 13);", "hour", (3.5, 5.5))
    m.hand("minute", "F.lanceHand(0, 152, 11);", "minute", (3.5, 5.5))
    m.hand("second", "F.secondsHand(0);", "beat6", (2, 3.5))
    a = Layout()
    a.hand("hour", "hour")
    a.hand("minute", "minute")
    m.finish("Tourbillon", a)


# ---------------------------------------------------------------- Cylinder

def cylinder():
    m = Movement("cylinder", "cylinder.js", "CylinderFace", 'return { id: "cylinder",',
                 ["layers", "GEARS", "gearSprite", "lightGear", "shadow", "drawBalance", "drawDisc", "drum", "collar",
                  "crown", "bearing", "plaque", "secondsHand", "rimShadow", "DRUMS", "BALANCE", "DISC", "SUBDIAL", "PLAQUE"],
                 replace=[('ctx.strokeStyle = "#7fa6e8";', "ctx.strokeStyle = window.PART === 'wheel' ? 'transparent' : \"#7fa6e8\";"),
                          ("    ctx.rotate(angle);\n    shadow(ctx, 5, 2.5, 3.5",
                           "    if (window.PART === 'spring') { ctx.restore(); return; }\n    ctx.rotate(angle);\n    shadow(ctx, 5, 2.5, 3.5"),
                          ("ctx.drawImage(set.disc,", "if (window.PART !== 'bezel' && window.PART !== 'sheen') ctx.drawImage(set.disc,"),
                          ("const label = `${now.day.toUpperCase()}", "if (window.BLANK) { ctx.restore(); return; }\n    const label = `${now.day.toUpperCase()}")])
    s = m.s
    gears = read_gears(m)
    m.layer("art", "ctx.drawImage(F.layers().base, 0, 0, 360, 360);")
    for i, g in enumerate(gears):
        add_gear(m, i, g)
    m.layer("bridges", "ctx.drawImage(F.layers().bridges, 0, 0, 360, 360);")
    m.p.flush()
    springs = m.shots([("window.PART = 'spring'; F.drawBalance(3 * Math.sin(NOW.time / 1000 * 6.2832));", {"time": t})
                       for t in range(0, 1000, 100)])
    m.face.animation(s, "spring", springs, 100)
    bx, by = 86, 94
    m.turning("balance", f"window.PART = 'wheel'; window.NOOFF = true; ctx.translate({180 - bx}, {180 - by});"
              "F.drawBalance(0);", bx, by, swing=math.degrees(3))
    # The guilloche disc sweeps once a minute under a still sheen.
    dx, dy, r = 266, 92, 38
    m.layer("bezel", f"ctx.save(); F.shadow(ctx, 7, 2, 4, 'rgba(0,0,0,0.85)'); const g = ctx.createLinearGradient({dx - r}, {dy - r}, {dx + r}, {dy + r});"
                     "g.addColorStop(0, '#ffeab0'); g.addColorStop(0.5, '#b27a2c'); g.addColorStop(1, '#6a4614'); ctx.fillStyle = g;"
                     f"ctx.beginPath(); ctx.arc({dx}, {dy}, {r + 5}, 0, 6.2832); ctx.fill(); ctx.restore(); ctx.fillStyle = '#0b0a09';"
                     f"ctx.beginPath(); ctx.arc({dx}, {dy}, {r + 1}, 0, 6.2832); ctx.fill();")
    m.turning("disc", f"const d = F.layers().disc; ctx.drawImage(d, {180 - r - 2}, {180 - r - 2}, {2 * r + 4}, {2 * r + 4});",
              dx, dy, rate=0.0, k=0.0)
    s.items[-1]["rate"] = 6.0
    m.layer("sheen", f"const sheen = ctx.createLinearGradient({dx - r}, {dy - r}, {dx + r}, {dy + r});"
                     "sheen.addColorStop(0, 'rgba(255,230,190,0.18)'); sheen.addColorStop(0.5, 'rgba(255,255,255,0)');"
                     f"sheen.addColorStop(1, 'rgba(0,0,0,0.35)'); ctx.fillStyle = sheen; ctx.beginPath(); ctx.arc({dx}, {dy}, {r}, 0, 6.2832); ctx.fill();"
                     f"const boss = ctx.createRadialGradient({dx - 3}, {dy - 3}, 1, {dx}, {dy}, 9); boss.addColorStop(0, '#ffeab0');"
                     "boss.addColorStop(0.6, '#b27a2c'); boss.addColorStop(1, '#3d2808'); ctx.fillStyle = boss;"
                     f"ctx.beginPath(); ctx.arc({dx}, {dy}, 8, 0, 6.2832); ctx.fill(); ctx.fillStyle = '#1a1008';"
                     f"ctx.beginPath(); ctx.arc({dx}, {dy}, 3, 0, 6.2832); ctx.fill();")
    # The drums: each digit at rest, and rolling up into place in the first moments of a minute.
    rolls = {"h2": [("minute", 0, 0)], "m1": [("m2", 0, 0)], "m2": []}
    for i, (field, count) in enumerate((("h1", 3), ("h2", 10), ("m1", 6), ("m2", 10))):
        for v in range(count):
            draw = f"const d = F.DRUMS[{i}]; F.drum(d, ({v} - 1 + d.base) % d.base, {v}, NOW.p);"
            if field not in rolls:
                m.p.add(f"drum_{field}_{v}", draw, [(field, v, v)], now={"p": 1})
                continue
            moving = rolls[field]
            for n in range(6):
                x = (n + 0.5) / 6
                eased = 1 + 2.5 * (x - 1) ** 3 + 1.5 * (x - 1) ** 2
                m.p.add(f"drum_{field}_{v}_{n}", draw,
                        [(field, v, v), *moving, ("second", 0, 0), ("roll", n, n)], now={"p": eased})
            # At rest: every other moment.
            m.p.add(f"drum_{field}_{v}", draw, [(field, v, v), ("second", 1, 59)], now={"p": 1})
            m.p.add(f"drum_{field}_{v}", draw, [(field, v, v), ("second", 0, 0), ("roll", 6, 7)], now={"p": 1})
            for name, low, high in moving:
                m.p.add(f"drum_{field}_{v}", draw, [(field, v, v), ("second", 0, 0), ("roll", 0, 5),
                                                    (name, high + 1, 99)], now={"p": 1})
    m.layer("axle", "F.bearing(); F.collar(56, 4); F.collar(110, 4); F.collar(164, 10); F.collar(224, 4); F.collar(278, 6);"
                    "F.crown(); window.BLANK = true; F.plaque(NOW); ctx.drawImage(F.layers().subdial, 0, 0, 360, 360);")
    m.p.flush()
    for x, y, colour, extra in ((181.5, 233.8, "ffffff", {"alpha": 46}), (181.5, 233, "e3b65c", {})):
        s.write("serifb", "{DAY}  ·  {dd}  {MON}", x, y, 13, colour, align="center", upper=True, spacing=3)
        s.items[-1].update(extra)
    sx, sy = 116, 288
    m.turning("second", f"ctx.translate({180 - sx}, {180 - sy}); window.NOOFF = true;"
              "const d = new Date(2026, 0, 1, 10, 8, 0); F.secondsHand(d);", sx, sy, k=0.0)
    s.items[-1]["rate"] = 6.0
    m.layer("rim", "F.rimShadow();")
    m.finish("Cylinder", time_ambient("serifb", 78, "e3b65c"))


# ---------------------------------------------------------------- Mandala

def mandala():
    m = Movement("mandala", "mandala.js", "MandalaFace", 'return { id: "mandala",',
                 ["BUILT", "brightness", "background", "SILVER", "CENTRE_R", "SANS", "REF_CENTRE"], scaled=False)
    s = m.s
    _, calls = capture(m.scripts, [{"js": m.prelude + "ctx.fillText(JSON.stringify(F.BUILT.map((r) => ({ r: r.r, speed: r.speed,"
                                          " b: F.brightness(r.r) }))), 0, 0); ctx.fillText(String(F.REF_CENTRE), 0, 0);", "now": NOW}],
                       mono_files(), m.expose, replace=m.replace, calls=True)[0]
    import json
    rings, ref = json.loads(calls[0]["s"]), float(calls[1]["s"])
    m.layer("art", "F.background();")
    for i, ring in enumerate(rings):
        # Each ring turns at its own pace; the pulse of light brightens it as it passes.
        m.turning(f"ring{i:02d}", f"const ring = F.BUILT[{i}]; ctx.translate(180, 180); ctx.lineCap = 'round'; ctx.lineJoin = 'round';"
                  "ctx.fillStyle = `rgba(${F.SILVER}, 1)`; ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = ring.width;"
                  "ctx.fill(ring.fill); ctx.stroke(ring.stroke);", 180, 180, rate=ring["speed"] * 6,
                  glow=(ring["r"] - ref, ring["b"]))
    m.layer("centre", "ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(180, 180, F.CENTRE_R - 1.2, 0, 6.2832); ctx.fill();")
    for second in range(60):
        m.p.add(f"dots{second:02d}", f"""for (let i = 0; i < 60; i++) {{ const a = (i / 60) * 6.2832, lit = i === {second};
            ctx.fillStyle = lit ? `rgba(${{F.SILVER}}, 1)` : `rgba(${{F.SILVER}}, ${{i < {second} ? 0.38 : 0.14}})`;
            ctx.beginPath(); ctx.arc(180 + Math.sin(a) * 44, 180 - Math.cos(a) * 44, lit ? 1.5 : 0.75, 0, 6.2832); ctx.fill(); }}""",
                [("second", second, second)])
    glow = "ctx.shadowColor = 'rgba(255,255,255,0.35)'; ctx.shadowBlur = 8 * 1.25; ctx.fillStyle = '#f2f2f4';"

    def text(v, x, y):
        return f"ctx.font = '300 30px ' + F.SANS; ctx.textAlign = 'left'; ctx.fillText('{v}', {x}, {y});"

    colon = digit_times(m, "sans300", 30, 180, 187, text, glow=glow)
    m.p.add("colon", glow + text(":", colon, 187))
    m.p.flush()
    s.add(type="text", font="sans600", size=7.5, x=181, base=202, align="center", color="e4e4e9", alpha=225,
          text="{DAY} {dd}", upper=True, spacing=2 / 7.5)
    m.finish("Mandala", time_ambient("sans300", 76, "e8e8ec"))


FACES = {"mechanical": mechanical, "tourbillon": tourbillon, "cylinder": cylinder, "mandala": mandala}
ORIGINALS = {
    "mechanical": ("mechanical", "MechanicalFace", []),
    "tourbillon": ("tourbillon", "TourbillonFace", []),
    "cylinder": ("cylinder", "CylinderFace", []),
    "mandala": ("mandala", "MandalaFace", []),
}
