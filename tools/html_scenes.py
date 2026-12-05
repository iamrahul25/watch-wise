"""Christmas, Lofi and Nokia (christmas.js, lofi.js, nokia.js): scenes in layers.

Whatever moves is a picture the watch slides along or a short loop of the prototype's own
drawing; readings are live over them.
"""

import math
import os
import re

from PIL import Image

from gen_html_faces import GRID, K, SIZE, HtmlFace, Layout, capture, dim_time, measure, mono_files
from html_capture import NOW, SOURCES
from html_lcd import Sprites, block_font, place


def shots(scripts, prelude, jobs, expose=None, replace=None):
    """jobs: [(js, NOW overrides)], captured sixty to a page."""
    out = []
    for i in range(0, len(jobs), 60):
        out += capture(scripts, [{"js": prelude + js, "now": {**NOW, **now}} for js, now in jobs[i:i + 60]],
                       mono_files(), expose, replace=replace)
    return out


# ---------------------------------------------------------------- Christmas

def christmas():
    face, s = HtmlFace("christmas"), Layout()
    expose = {"christmas.js": ('return { id: "christmas",', ["setCtx: (c) => { ctx = c; }", "sky", "hills", "tree",
                                                            "garland", "star", "text", "STARS", "LAYERS", "C",
                                                            "SERIF", "SANS", "rand"])}
    replace = {"christmas.js": [
        ("for (const s of STARS) {", "for (const s of STARS) { if (window.BARE) break;"),
        ("for (let i = 0; i < 60; i++) {\n      const a = (i / 60)",
         "for (let i = 0; i < 60; i++) { if (window.ONLY !== undefined && window.ONLY !== i) continue;\n      const a = (i / 60)"),
    ]}
    scripts, prelude = ["christmas.js"], "const F = ChristmasFace; F.setCtx(ctx); "
    p = Sprites(face, s, "christmas.js", prelude, expose, replace=replace)

    def loop(name, js, times):
        face.animation(s, name, shots(scripts, prelude, [(js, {"time": t}) for t in times], expose, replace), 100)

    p.add("sky", "window.BARE = true; F.sky(0);")
    p.flush()
    # The stars twinkle in step every 3.9 seconds.
    loop("stars", "for (const st of F.STARS) { const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(NOW.time / 3900 * 6.2832"
                  " + st.phase)); ctx.fillStyle = `rgba(255,250,230,${a.toFixed(2)})`; ctx.beginPath();"
                  " ctx.arc(st.x, st.y, st.r, 0, 6.2832); ctx.fill(); }", range(0, 3900, 100))

    # Snow: flakes of nearly the same speed share a picture that falls, joined end to end.
    def snow(layer, count, size, speed, sway, alpha, seed):
        def rand(n):
            x = math.sin(n * 127.1 + 311.7) * 43758.5453
            return x - math.floor(x)

        span = 360 + size * 8
        groups = {}
        for i in range(count):
            k = seed + i
            loops = max(1, round(speed * (0.8 + rand(k + 7) * 0.4) * 60 / span))
            groups.setdefault(loops, []).append(i)
        tall = round(span * K)
        for n, (loops, members) in enumerate(sorted(groups.items())):
            draw = f"""const L = F.LAYERS[{layer}], range = {span};
              for (const i of {members}) {{ const k = L.seed + i, x = F.rand(k) * 360, y0 = F.rand(k + 0.5) * range;
                const r = L.size * (0.7 + F.rand(k + 11) * 0.6);
                for (const y of [y0 - range, y0, y0 + range]) {{
                  if (L.size > 3) {{ const h = ctx.createRadialGradient(x, y - NOW.from, 0, x, y - NOW.from, r * 2.6);
                    h.addColorStop(0, `rgba(255,255,255,${{L.alpha}})`); h.addColorStop(0.4, `rgba(235,244,255,${{L.alpha * 0.5}})`);
                    h.addColorStop(1, 'rgba(235,244,255,0)'); ctx.fillStyle = h; ctx.beginPath();
                    ctx.arc(x, y - NOW.from, r * 2.6, 0, 6.2832); ctx.fill(); }}
                  else {{ ctx.fillStyle = `rgba(255,255,255,${{L.alpha}})`; ctx.beginPath();
                    ctx.arc(x, y - NOW.from, r, 0, 6.2832); ctx.fill(); }} }} }}"""
            upper, lower = shots(scripts, prelude, [(draw, {"from": 0}), (draw, {"from": 360})], expose, replace)
            tile = Image.new("RGBA", (SIZE, tall), (0, 0, 0, 0))
            tile.paste(upper, (0, 0))
            tile.paste(lower.crop((0, 0, SIZE, tall - SIZE)), (0, SIZE))
            name = f"snow{layer}_{n}"
            face.picture(name, tile)
            s.fall(name, 0, -size * 4, GRID, tall / K, loops, sway * 0.8, 5 + 2 * n + layer, 1.9 * n + layer)

    snow(0, 70, 1.1, 14, 5, 0.45, 1000)
    p.add("hills", "F.hills();")
    p.flush()
    # Lights and star come back into step every 15.7 seconds.
    loop("tree", "F.tree(NOW.time / 1000);", range(0, 15700, 100))
    snow(1, 42, 1.9, 26, 9, 0.75, 2000)

    p.add("words", """const shine = ctx.createRadialGradient(180, 140, 10, 180, 140, 130);
        shine.addColorStop(0, 'rgba(10,20,55,0.55)'); shine.addColorStop(1, 'rgba(10,20,55,0)');
        ctx.fillStyle = shine; ctx.fillRect(0, 0, 360, 260);
        F.text('MERRY CHRISTMAS', 180, 62, 15, F.C.gold, F.SERIF, 'italic bold');
        ctx.strokeStyle = 'rgba(255,216,119,0.55)'; ctx.lineWidth = 1; ctx.beginPath();
        ctx.moveTo(118, 77); ctx.lineTo(172, 77); ctx.moveTo(188, 77); ctx.lineTo(242, 77); ctx.stroke();
        ctx.fillStyle = F.C.gold; F.star(180, 77, 3.6, 1.5); ctx.fill();
        F.text('STEPS', 96, 244, 9, F.C.soft, F.SANS, '600'); F.text('BPM', 264, 244, 9, F.C.soft, F.SANS, '600');""")
    # The time, with its warm glow: a picture of each digit in each place.
    digit, colon = measure("serifb", "0", 82), measure("serifb", ":", 82)
    left = 180 - (4 * digit + colon) / 2

    def glowing(text, x):
        return ("ctx.shadowColor = 'rgba(255,200,120,0.55)'; ctx.shadowBlur = 18 * 1.25;"
                f"F.text('{text}', {x}, 134, 82, F.C.cream, F.SERIF, 'bold', 'left');")

    for field, x, count in (("h1", left, 3), ("h2", left + digit, 10), ("m1", left + 2 * digit + colon, 6),
                            ("m2", left + 3 * digit + colon, 10)):
        for v in range(count):
            p.add(f"{field}_{v}", glowing(v, x), [(field, v, v)])
    p.add("colon", glowing(":", left + 2 * digit), blink="on")
    p.flush()
    s.write("sans600", "{DAY}  {dd} {MON}", 180, 188, 15, "a9c2ee", align="center", upper=True)
    s.between("xmas", 2, 400, lambda: s.write("serifi", "{xmas} days to Christmas", 180, 212, 13, "ffd877", align="center"))
    s.between("xmas", 1, 1, lambda: s.write("serifi", "1 day to Christmas", 180, 212, 13, "ffd877", align="center"))
    s.between("xmas", 0, 0, lambda: s.write("serifi", "It's Christmas Day!", 180, 212, 13, "ffd877", align="center"))
    s.between("steps", 0, 999, lambda: s.write("sans700", "{steps}", 96, 261, 16, "eef5ff", align="center"))
    s.between("steps", 1000, 10 ** 9, lambda: s.write("sans700", "{ks},{kr}", 96, 261, 16, "eef5ff", align="center"))
    s.between("hr", 1, 999, lambda: s.write("sans700", "{hr}", 264, 261, 16, "eef5ff", align="center"))
    s.no_reading(lambda: s.write("sans700", "--", 264, 261, 16, "eef5ff", align="center"))
    s.write("sans600", "{battery}%", 180, 331, 11, "6f8bbd", align="center")
    snow(2, 16, 3.4, 44, 14, 0.9, 3000)
    # Sixty bulbs: one more lights each second.
    p.add("unlit", "F.garland(-1, 0);")
    for i in range(60):
        p.add(f"current{i}", f"window.ONLY = {i}; F.garland({i}, 0);", [("second", i, i)])
        p.add(f"passed{i}", f"window.ONLY = {i}; F.garland(60, 0);", [("second", i + 1, 59)])
    p.flush()
    face.emit("Christmas", s, dim_time("serifb", 82, 150))


# ---------------------------------------------------------------- Lofi

ART = 360 / 1024  # artwork pixels to grid units


def lofi_data():
    with open(os.path.join(SOURCES, "lofi.js"), encoding="utf-8") as f:
        code = f.read()
    table = {}
    pix = code[code.index("const PIX = {"):code.index("// A run is [text, colour]")]
    for quoted, plain, body in re.findall(r'^\s*(?:"(.)"|(\w+)): \[(.*?)\],', pix, re.M):
        table[quoted or plain] = re.findall(r'"([.X]*)"', body)
    windows = [(int(a), int(b), int(c), int(d), e) for a, b, c, d, e in
               re.findall(r'\[(\d+),(\d+),(\d+),(\d+),"#(\w{6})"\]', code)]
    clouds_line = re.search(r"const CLOUDS = (\[\[.*?\]\]);", code)[1]
    clouds = [tuple(map(int, c.split(","))) for c in re.findall(r"\[(\d+,\d+,\d+,\d+)\]", clouds_line)]
    return table, windows, clouds


def lofi():
    face, s = HtmlFace("lofi"), Layout()
    table, windows, clouds = lofi_data()
    icons = {"heart": "♥", "heartBig": "♦", "steps": "§"}
    letters = {icons.get(name, name): rows for name, rows in table.items()}
    letters["-"] = [".....", ".....", ".....", "XXXXX", ".....", ".....", "....."]
    block_font("lofi", "html_lofi", letters, "X")
    block_font("lofiedge", "html_lofi_edge", letters, "X", grow=0.75)

    expose = {"lofi.js": ('return { id: "lofi",', ["setCtx: (c) => { ctx = c; }", "IMG", "stars", "shootingStar",
                                                  "moonGlow", "heads", "steam", "notes", "vignette", "time",
                                                  "rand", "STARS", "C"])}
    scripts = ["lofi.js"]
    prelude = "const F = LofiFace; F.setCtx(ctx); const art = () => ctx.scale(360 / 1024, 360 / 1024); "
    def pictures(jobs):
        return shots(scripts, prelude, jobs, expose)

    base = Image.open(os.path.join(SOURCES, "lofi", "base.jpg")).convert("RGBA")
    face.picture("art", base.resize((SIZE, SIZE), Image.LANCZOS))
    s.image("art", 0, 0, GRID, GRID)
    # Stars and the moon's glow, every cycle snapped to a 6.9 second loop.
    sky = ("art(); const t = NOW.time / 1000, T = 6.9;"
           "F.STARS.forEach(([x, y, size], i) => { const speed = 0.8 + F.rand(i + 40) * 2.2;"
           " const w = Math.max(1, Math.round(speed * T / 6.2832)) * 6.2832 / T;"
           " const glow = 0.5 + 0.5 * Math.sin(t * w + F.rand(i) * 6.28), a = 0.25 + 0.75 * glow;"
           " ctx.fillStyle = `rgba(255,246,255,${a.toFixed(2)})`; const big = size > 45;"
           " const s = big ? 4 : Math.max(2, Math.min(4, Math.round(Math.sqrt(size)) - 2));"
           " const cx = Math.round(x - s / 2), cy = Math.round(y - s / 2); ctx.fillRect(cx, cy, s, s);"
           " if (big || (glow > 0.93 && F.rand(i + 7) > 0.55)) { const arm = big ? Math.round(4 * (1 + glow * 1.5)) : 4;"
           " ctx.fillStyle = `rgba(255,246,255,${(a * 0.7).toFixed(2)})`; ctx.fillRect(cx - arm, cy, arm, s);"
           " ctx.fillRect(cx + s, cy, arm, s); ctx.fillRect(cx, cy - arm, s, arm); ctx.fillRect(cx, cy + s, s, arm); } });"
           " F.moonGlow(Math.round(0.9 * T / 6.2832) * 6.2832 / T * t / 0.9);")
    face.animation(s, "sky", pictures([(sky, {"time": t}) for t in range(0, 6900, 100)]), 100)
    face.animation(s, "shooting", pictures([("art(); F.shootingStar(NOW.time / 1000);", {"time": t})
                                            for t in range(11000, 33000, 100)]), 100)
    # Clouds drift across, each at its own pace.
    sheet = Image.open(os.path.join(SOURCES, "lofi", "clouds.png")).convert("RGBA")

    def rand(n):
        x = math.sin(n * 127.1 + 311.7) * 43758.5453
        return x - math.floor(x)

    for i, (x, y, w, h) in enumerate(clouds):
        speed = 3 + rand(i + 60) * 4
        wide, tall = max(1, round(w * ART * K)), max(1, round(h * ART * K))
        face.picture(f"cloud{i}", sheet.crop((x, y, x + w, y + h)).resize((wide, tall), Image.LANCZOS))
        s.drift(f"cloud{i}", x * ART, y * ART, wide / K, tall / K, (x + w) * ART, speed * ART, (1024 + w) * ART)
    fore = Image.open(os.path.join(SOURCES, "lofi", "fore.png")).convert("RGBA")
    tall = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))  # the layer covers the top of the artwork
    tall.paste(fore, (0, 0))
    place(face, s, "fore", tall.resize((SIZE, SIZE), Image.LANCZOS))
    # City windows that go dark now and then; their cycles are made to fit the minute.
    for i, (x, y, w, h, colour) in enumerate(windows):
        if rand(i + 500) > 0.35:
            continue
        period = 60 / max(3, round(60 / (7 + rand(i + 600) * 14)))
        off = 0.6 + rand(i + 700) * 2.4
        phase = rand(i + 800) * period
        dark = [(t + phase) % period < off for t in range(60)]
        start = None
        for t in range(61):
            if t < 60 and dark[t]:
                start = t if start is None else start
            elif start is not None:
                s.between("second", start, t - 1, lambda: s.rect(x * ART, y * ART, w * ART, h * ART, colour))
                start = None
    face.animation(s, "heads", pictures([("art(); F.heads(NOW.time / 1000);", {"time": t})
                                         for t in range(0, 1500, 100)]), 100)
    face.animation(s, "steam", pictures([("art(); F.steam(NOW.time / 1000);", {"time": 32000 + t})
                                         for t in range(0, 3200, 100)]), 100)
    face.animation(s, "notes", pictures([("art(); F.notes(NOW.time / 1000);", {"time": 30000 + t})
                                         for t in range(0, 6000, 100)]), 100)
    p = Sprites(face, s, "lofi.js", prelude, expose)
    p.add("vignette", "F.vignette();")
    # The time, drawn by the prototype for every hour and minute.
    for hour in range(24):
        p.add(f"hour{hour:02d}", f"const keep = ctx.fillRect.bind(ctx); ctx.fillRect = (x, y, w, h) => "
              f"{{ if (x < 180 - 7) keep(x, y, w, h); }}; F.time('{hour:02d}', '00', 180, 63);", [("shown", hour, hour)])
    for minute in range(60):
        p.add(f"min{minute:02d}", f"const keep = ctx.fillRect.bind(ctx); ctx.fillRect = (x, y, w, h) => "
              f"{{ if (x > 180 + 3) keep(x, y, w, h); }}; F.time('00', '{minute:02d}', 180, 63);",
              [("minute", minute, minute)])
    p.add("colon", "const keep = ctx.fillRect.bind(ctx); ctx.fillRect = (x, y, w, h) => "
                   "{ if (x > 180 - 7 && x < 180 + 1) keep(x, y, w, h); }; F.time('00', '00', 180, 63);")
    p.flush()

    def outlined(value, x, y, cell, colour, upper=False):
        o = cell * 0.75
        extra = {"upper": True} if upper else {}
        for key, ink, dy, top in (("lofiedge", "0c0320", o, y), ("lofiedge", "1d0a38", 0, y), ("lofi", colour, 0, y)):
            s.add(type="text", font=key, size=8 * cell, x=x, base=top + 7 * cell + dy, align="start", color=ink,
                  text=value, **extra)

    def wide(rows):
        return len(rows[0]) + 1

    cell = 1.8
    total = 3 * 6 + 2 * 3 + 2 * 6 + 3 + 3 * 6 - 1
    left = math.floor(180 - total * cell / 2 + 0.5)
    outlined("{DAY}", left, 36, cell, "ff9fd0", upper=True)
    outlined("  {dd} {MON}", left + 18 * cell, 36, cell, "fff2f9", upper=True)

    # Heart rate on his hoodie, the heart beating.
    def heart(value, digits):
        total_ = wide(table["heart"]) + 3 + 6 * digits - 1
        left_ = math.floor(244 - total_ * 2 / 2 + 0.5)
        outlined(" " + value, left_ + wide(table["heart"]) * 2, 229, 2, "fff2f9")
        s.blink("beat_off", lambda: outlined("♥", left_, 229, 2, "ff5c9a"))
        s.blink("beat_on", lambda: outlined("♦", left_ - 2, 228, 2, "ff86b6"))

    for digits, low, high in ((1, 1, 9), (2, 10, 99), (3, 100, 999)):
        s.between("hr", low, high, lambda: heart("{hr}", digits))
    s.no_reading(lambda: heart("--", 2))

    # Steps with the goal bar under them.
    def steps(value, columns):
        total_ = wide(table["steps"]) + 3 + columns - 1
        width = total_ * 2
        left_ = math.floor(180 - width / 2 + 0.5)
        outlined("§ ", left_, 318, 2, "ffc565")
        outlined(value, left_ + (wide(table["steps"]) + 3) * 2, 318, 2, "fff2f9")
        s.rect(left_ - 1.5, 336.5, width + 3, 6, "1d0a38")
        s.add(type="rect", x=left_, y=338, w=width, h=3, color="fff2f9", alpha=64)
        s.rect(left_, 338, width, 3, "ffc565", grow="pct")

    for digits in range(1, 4):
        low = 0 if digits == 1 else 10 ** (digits - 1)
        s.between("steps", low, 10 ** digits - 1, lambda: steps("{steps}", 6 * digits))
    for digits in range(4, 7):
        high = 10 ** 9 if digits == 6 else 10 ** digits - 1
        s.between("steps", 10 ** (digits - 1), high, lambda: steps("{ks},{kr}", 6 * digits + 3))
    ambient = Layout()
    ambient.add(type="text", font="lofi", size=8 * 6.3, x=183, base=202, align="center", color="ffd9ef", text="{H}:{MM}")
    face.emit("Lofi", s, ambient)


# ---------------------------------------------------------------- Nokia

def nokia():
    face, s = HtmlFace("nokia"), Layout()
    expose = {"nokia.js": ('return { id: "nokia",', ["setCtx: (c) => { ctx = c; }", "screen", "signal", "battery",
                                                    "digit", "logo", "text", "SANS", "C"])}
    prelude = "const F = NokiaFace; F.setCtx(ctx); "
    ink = "ctx.shadowColor = 'rgba(30,70,0,0.45)'; ctx.shadowBlur = 5 * 1.25; "
    still = (ink + "F.signal(112, 38); ctx.imageSmoothingQuality = 'high';"
             "ctx.drawImage(F.logo(), (360 - 236 * 0.76) / 2, 47, 236 * 0.76, 148 * 0.76);"
             "ctx.shadowBlur = 0; ctx.fillStyle = F.C.ink; ctx.fillRect(130, 305, 100, 1.5);"
             "F.text('Menu', 180, 322, 14, F.SANS, 'bold');")
    # The screen at the two ends of the backlight's breath.
    dim, bright = shots(["nokia.js"], prelude, [("F.screen(-Math.PI / 2 / 1.4);", {}),
                                                ("F.screen(Math.PI / 2 / 1.4);", {})], expose)
    face.picture("art", dim)
    s.image("art", 0, 0, GRID, GRID)
    face.picture("glow", bright)
    s.lit("glow", 0, 0, GRID, GRID, kind="breath")
    p = Sprites(face, s, "nokia.js", prelude, expose)
    p.add("still", still)
    for bars, low, high in ((1, 0, 37), (2, 38, 62), (3, 63, 87), (4, 88, 100)):
        p.add(f"battery{bars}", ink + f"F.battery(228, 38, {bars * 25});", [("battery", low, high)])
    for field, x, count in (("h1", 88, 3), ("h2", 131, 10), ("m1", 209, 6), ("m2", 252, 10)):
        for v in range(count):
            p.add(f"{field}_{v}", ink + f"F.digit('{v}', {x}, 174);", [(field, v, v)])
    p.add("colon", ink + "ctx.fillStyle = F.C.ink; ctx.fillRect(180 + 0.16 * 66 * 0.7, 174 + 66 * 0.3, 8, 8);"
                   "ctx.fillRect(178 + 0.16 * 66 * 0.34, 174 + 66 * 0.66, 8, 8);", blink="on")
    p.flush()
    s.write("monob", "{DAY} {dd}.{mm}.20{yy}", 180, 264, 15, "142208", align="center", upper=True)
    s.between("hr", 1, 999, lambda: s.write("monob", "STEPS {steps}   HR {hr}", 180, 289, 12, "142208", align="center"))
    s.no_reading(lambda: s.write("monob", "STEPS {steps}   HR --", 180, 289, 12, "142208", align="center"))
    face.emit("Nokia", s, dim_time("sans300", 90))


FACES = {"christmas": christmas, "lofi": lofi, "nokia": nokia}
ORIGINALS = {
    "christmas": ("christmas", "ChristmasFace", []),
    "lofi": ("lofi", "LofiFace", []),
    "nokia": ("nokia", "NokiaFace", []),
}
