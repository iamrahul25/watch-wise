"""Starlit and Dot Matrix (starlit.js, dot-matrix.js)."""

import math
import os

from PIL import Image

from gen_html_faces import GRID, K, SIZE, HtmlFace, Layout, capture, measure, mono_files
from html_capture import NOW, SOURCES
from html_lcd import DAY_NAMES, Sprites, place


class Scene:
    def __init__(self, module, script, js_name, names, replace=()):
        self.face, self.s = HtmlFace(module), Layout()
        self.expose = {script: (f'return {{ id: "{script[:-3]}",', ["setCtx: (c) => { ctx = c; }", *names])}
        self.replace = {script: list(replace)}
        self.scripts = [script]
        self.prelude = f"const F = {js_name}; F.setCtx(ctx); "
        self.p = Sprites(self.face, self.s, script, self.prelude, self.expose, replace=self.replace)

    def shots(self, jobs):
        out = []
        for i in range(0, len(jobs), 60):
            out += capture(self.scripts, [{"js": self.prelude + js, "now": {**NOW, **now}} for js, now in jobs[i:i + 60]],
                           mono_files(), self.expose, replace=self.replace)
        return out

    def loop(self, name, js, times, step=100):
        self.p.flush()
        self.face.animation(self.s, name, self.shots([(js, {"time": t}) for t in times]), step)


# ---------------------------------------------------------------- Starlit

def starlit():
    m = Scene("starlit", "starlit.js", "StarlitFace",
              ["stars", "shootingStar", "flowers", "rose", "hearts", "fireflies", "blinks", "SANS", "C"],
              replace=[("const wave = (t) => 0.5 + 0.5 * Math.sin(t); // 0..1",
                        "const wave = (t) => 0.5 + 0.5 * Math.sin(t); // 0..1")])
    s = m.s
    base = Image.open(os.path.join(SOURCES, "starlit", "base.webp")).convert("RGBA")
    m.face.picture("art", base.resize((SIZE, SIZE), Image.LANCZOS))
    s.image("art", 0, 0, GRID, GRID)
    art = "ctx.scale(360 / 1024, 360 / 1024); const t = NOW.time / 1000; "
    m.loop("stars", art + "F.stars(t);", range(0, 8000, 100))
    m.loop("shooting", art + "F.shootingStar(t);", range(18000, 36000, 100))
    m.loop("meadow", art + "F.flowers(t);", range(0, 9000, 150), 150)
    m.loop("rose", art + "F.rose(t);", range(0, 9000, 100))
    # Eyes: shut only for the blinks.
    m.loop("blinks", art + "F.blinks(t);", range(600, 22100, 100))
    m.loop("hearts", art + "F.hearts(t);", range(14400, 21600, 100))
    m.loop("fireflies", art + "F.fireflies(t);", range(0, 20000, 125), 125)
    # Date and time in the sky, with their shadows and glow.
    date_w = measure("sans600", "SAT  28 NOV", 13) + 2.5 * 10
    s.write("sans600", "{DAY}  {dd} {MON}", 181, 24.5, 13, "080218", align="center", upper=True, spacing=2.5)
    s.items[-1]["alpha"] = 150
    s.write("sans600", "{DAY}  {dd} {MON}", 180, 23.5, 13, "e6d4ff", align="center", upper=True, spacing=2.5)
    digit, colon = measure("sans300", "0", 52) + 1, measure("sans300", ":", 52) + 1
    left = 180 - (4 * digit + colon) / 2

    def drawn(text, x):
        write = (f"ctx.fillText('{text}', {x}, 75);")
        return ("ctx.font = '300 52px ' + F.SANS; ctx.textAlign = 'left'; ctx.fillStyle = '#fff';"
                "ctx.shadowColor = 'rgba(190,150,255,0.55)'; ctx.shadowBlur = 16 * 1.25;" + write +
                "ctx.shadowColor = 'rgba(8,2,24,0.85)'; ctx.shadowBlur = 4 * 1.25; ctx.shadowOffsetY = 1.25;" + write)

    for field, x, count in (("h1", left, 3), ("h2", left + digit, 10), ("m1", left + 2 * digit + colon, 6),
                            ("m2", left + 3 * digit + colon, 10)):
        for v in range(count):
            m.p.add(f"{field}_{v}", drawn(v, x), [(field, v, v)])
    m.p.add("colon", drawn(":", left + 2 * digit))
    m.p.flush()
    a = Layout()
    a.write("sans300", "{H}:{MM}", 180, 58, 52, "ffffff", align="center")
    m.face.emit("Starlit", s, a)


# ---------------------------------------------------------------- Dot Matrix

def dot_pills():
    m = Scene("dotpills", "dot-matrix.js", "DotMatrixFace",
              ["C", "SANS", "pill", "icon", "text", "measure", "addDot", "fillGlow", "rgba", "datePill", "heartPill",
               "stepsPill", "drawTime", "drawSeconds"],
              replace=[('const motion = window.matchMedia("(prefers-reduced-motion: reduce)");',
                        "const motion = { matches: false };"),
                       ("    readout(x + TEXT_INSET, y + h / 2, w - TEXT_INSET - 18, String(now.heartRate)",
                        "    if (!window.BLANK) readout(x + TEXT_INSET, y + h / 2, w - TEXT_INSET - 18, String(now.heartRate)"),
                       ("    const percent = Math.floor(progress * 100);\n    readout(",
                        "    const percent = Math.floor(progress * 100);\n    if (!window.BLANK) readout("),
                       ('    text(day, textX, mid + 0.5, dayFont, "#c2b2ff", 1.5);\n    text(date,',
                        '    if (!window.BLANK) text(day, textX, mid + 0.5, dayFont, "#c2b2ff", 1.5);\n    if (!window.BLANK) text(date,')])
    s = m.s
    m.p.add("art", "ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 360, 360); const haze = ctx.createRadialGradient(180, 150, 10, 180, 150, 170);"
                   "haze.addColorStop(0, 'rgba(155,123,255,0.075)'); haze.addColorStop(1, 'rgba(155,123,255,0)');"
                   "ctx.fillStyle = haze; ctx.fillRect(0, 0, 360, 360);")
    # The date pill: a week strip for each day, as wide as that day's name needs.
    dated = measure("sans500", "28 NOV", 13) + 1.5 * 5
    for d, day in enumerate(DAY_NAMES, 1):
        named = measure("sans700", day.upper(), 13) + 1.5 * 2
        wide = 18 + 39 + 14 + named + 7 + dated + 20
        x = 180 - wide / 2
        m.p.add(f"week{d}", f"window.BLANK = true; F.datePill({{ ...NOW, day: '{day}', time: new Date(2026, 10, {21 + d}).getTime() }});",
                [("dow", d, d)])
        m.p.flush()
        s.between("dow", d, d, lambda: s.write("sans700", "{DAY}", x + 71, 70.5, 13, "c2b2ff", upper=True, spacing=1.5))
        s.between("dow", d, d, lambda: s.write("sans500", "{dd} {MON}", x + 71 + named + 7, 70.5, 13, "ececf1",
                                                upper=True, spacing=1.5))
    # The time, fitted to its room.
    size = 104
    room = measure("sans500", "00:00", 100) / 100
    size = min(size, (292 - 10) / room)
    pair, colon = measure("sans500", "00", size), measure("sans500", ":", size)
    left = 180 - (pair * 2 + colon + 10) / 2
    digit = pair / 2
    ascent = size * 0.711  # the height of Roboto's figures
    base = 150 + ascent / 2

    def drawn(text, x, y, colour, glow, blur, alpha=1):
        return (f"ctx.font = `500 {size}px ${{F.SANS}}`; ctx.textAlign = 'left'; ctx.globalAlpha = {alpha};"
                f"ctx.shadowColor = '{glow}'; ctx.shadowBlur = {blur} * 1.25; ctx.fillStyle = '{colour}';"
                f"ctx.fillText('{text}', {x}, {y});")

    minutes = left + pair + 5 + colon + 5
    for field, x, count in (("h1", left, 3), ("h2", left + digit, 10), ("m1", minutes, 6), ("m2", minutes + digit, 10)):
        for v in range(count):
            m.p.add(f"{field}_{v}", drawn(v, x, base, "#f4f3f8", "rgba(255,255,255,0.28)", 14), [(field, v, v)])
    for phase, alpha in (("on", 1), ("off", 0.3)):
        m.p.add(f"colon_{phase}", drawn(":", left + pair + 5, base - size * 0.09, "rgb(255,95,184)", "rgba(255,95,184,0.6)", 12, alpha),
                blink=phase)
    # The seconds track: the dots for each second, with a head that glides along it.
    m.p.add("track", "for (let i = 0; i < 30; i++) { ctx.fillStyle = '#1b1b21'; ctx.beginPath(); ctx.arc(64 + i * 8, 210, 1.5, 0, 6.2832); ctx.fill(); }")
    for second in range(60):
        m.p.add(f"tail{second:02d}", f"""const position = ({second} + 0.5) / 60 * 29;
            for (let i = 0; i < 30; i++) {{ const behind = position - i; if (behind < 0) continue;
              const heat = Math.max(0, 1 - behind / 5); ctx.fillStyle = `rgba(46,200,220,${{behind < 5 ? 0.35 + 0.6 * heat : 0.3}})`;
              ctx.beginPath(); ctx.arc(64 + i * 8, 210, behind < 5 ? 1.7 + 0.6 * heat : 1.6, 0, 6.2832); ctx.fill(); }}""",
                [("second", second, second)])
    m.p.flush()
    head = m.shots([("const head = new Path2D(); F.addDot(head, 64, 210, 2.5); F.fillGlow(head, '#d4faff', 'rgb(46,200,220)', 9);", {})])[0]
    m.face.picture("head", head.crop((65, 248, 95, 278)))
    s.slide("head", 52, 198.4, 24, 24, 29 * 8 / 60)
    # Heart pill, beating at a resting 75 a minute.
    m.loop("heart", "window.BLANK = true; F.heartPill(35, { ...NOW, heartRate: 75 });", range(0, 800, 100))
    # Steps pill: the grid fills with the goal, a band of light climbing through it.
    for lit in range(49):
        low = -int(-lit * 100 // 49)
        high = -int(-(lit + 1) * 100 // 49) - 1
        steps = int((lit + 0.5) / 49 * 15000)
        s._when = [("pct", low, high)]
        m.loop(f"grid{lit:02d}", f"window.BLANK = true; F.stepsPill(185, {{ ...NOW, steps: {steps} }});",
               range(0, 2400, 200), 200)
        s._when = []
    s._when = [("pct", 100, 10 ** 9)]
    m.loop("tick", "window.BLANK = true; F.stepsPill(185, { ...NOW, steps: 16000 });", range(0, 2400, 200), 200)
    s._when = []

    def readout(x, value, label, colour):
        room_ = 140 - 60 - 18
        big = min(21, 21 * room_ / measure("sans700", "88,888", 21))
        s.write("sans700", value, x, 253, big, "ececf1")
        wide = measure("sans600", label.replace("{pct}", "83"), 9.5) + 1.2 * (len(label.replace("{pct}", "83")) - 1)
        small = min(9.5, 9.5 * room_ / wide)
        s.write("sans600", label, x, 272, small, colour, spacing=1.2 * small / 9.5)

    s.between("hr", 1, 999, lambda: readout(95, "{hr}", "BPM", "ff4d6d"))
    s.no_reading(lambda: readout(95, "--", "BPM", "ff4d6d"))
    for value, low, high in (("{steps}", 0, 999), ("{ks},{kr}", 1000, 10 ** 9)):
        s.between("steps", low, high, lambda: s.between("pct", 0, 99, lambda: readout(245, value, "STEPS · {pct}%", "2ed47a")))
        s.between("steps", low, high, lambda: s.between("pct", 100, 10 ** 9, lambda: readout(245, value, "GOAL MET", "2ed47a")))
    # Distance and battery, centred together.
    def stats(km, kmd, battery, low_battery):
        items = [("5c80ff", km, "9" * kmd + ".9", "KM"), ("ff4d6d" if low_battery else "2ed47a", "{battery}%",
                                                              "9" * battery + "%", "BAT")]
        widths = [(measure("sans600", shown, 16), measure("sans600", unit, 11) + 1.2 * (len(unit) - 1))
                  for _, _, shown, unit in items]
        total = sum(11 + v + 5 + u for v, u in widths) + 26
        x = 180 - total / 2
        for (colour, value, _, unit), (v, u) in zip(items, widths):
            s.circle(x + 3, 313, 3, colour)
            s.write("sans600", value, x + 11, 313, 16, "ececf1")
            s.write("sans600", unit, x + 11 + v + 5, 314, 11, "7d7d89", spacing=1.2)
            x += 11 + v + 5 + u + 26

    for kmd, steps_low, steps_high in ((1, 0, 13092), (2, 13093, 10 ** 9)):
        for digits, low, high in ((1, 0, 9), (2, 10, 20), (2, 21, 99), (3, 100, 100)):
            s.between("steps", steps_low, steps_high, lambda: s.between(
                "battery", low, high, lambda: stats("{km}.{kmf}", kmd, digits, high <= 20)))
    a = Layout()
    a.write("sans500", "{H}:{MM}", 180, 150, size, "f4f3f8", align="center")
    m.face.emit("Dot Matrix Pills", s, a)


FACES = {"starlit": starlit, "dotpills": dot_pills}
ORIGINALS = {
    "starlit": ("starlit", "StarlitFace", []),
    "dotpills": ("dot-matrix", "DotMatrixFace", []),
}
