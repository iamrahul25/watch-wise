"""Faces with moving icons (signal.js), whose motion is captured per reading."""

from PIL import Image

from gen_html_faces import GRID, K, SIZE, HtmlFace, Layout, capture, measure, mono_files
from html_auto import auto
from html_capture import NOW
from html_sprites import digits

SIGNAL = {"signal.js": ("return { id, name,", ["stairs", "rings", "bars", "time", "label", "readout"])}
PALETTES = {
    "SignalFace": dict(bg="f2f1ec", ink="161616", grey="8e8c85", orange="ff5a1f"),
    "SignalDarkFace": dict(bg="121211", ink="eeece6", grey="7f7d77", orange="ff6a2c"),
}


def signal(module, title, name):
    face = HtmlFace(module)
    palette = PALETTES[name]
    set_up = f"{name}.setCtx(ctx); "

    def shots(js, nows, skip=()):
        return capture(["signal.js"], [{"js": set_up + js, "now": {**NOW, **palette, **n}, "skip": list(skip)}
                                       for n in nows], mono_files(), SIGNAL)

    # The still parts: paper, the colon, the seconds track and the labels under the icons.
    still = (f"ctx.fillStyle = '#' + NOW.bg; ctx.fillRect(0, 0, 360, 360); {name}.time(NOW, 172);"
             "const line = (c, w, a, b, d, e) => { ctx.strokeStyle = '#' + c; ctx.lineWidth = w; "
             "ctx.lineCap = 'square'; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(d, e); ctx.stroke(); };"
             "line(NOW.ink, 2.5, 120, 210, 240, 210); line(NOW.ink, 2.5, 120, 204, 120, 216);"
             "line(NOW.ink, 2.5, 240, 216, 240, 204);"
             "for (const x of [150, 180, 210]) line(NOW.grey, 1.2, x, 214, x, 218);"
             f"{name}.readout(105, '', 'STEPS'); {name}.readout(180, '', 'BPM'); {name}.readout(255, '', 'BATT');")
    s = Layout()
    face.picture("art", shots(still, [{}], skip=["10", "08"])[0])
    s.image("art", 0, 0, GRID, GRID)

    dot = shots("ctx.fillStyle = '#' + NOW.orange; ctx.beginPath(); ctx.arc(120, 201, 4.2, 0, 7); ctx.fill();",
                [{}])[0].crop((140, 240, 160, 265))
    face.picture("second_dot", dot)
    s.slide("second_dot", 112, 192, 16, 20, 2)

    # The stairs climb as far as the day's steps reach.
    for reached in range(4):
        loop = (reached + 1) * 330 + 1500
        frames = shots(f"{name}.stairs(105, 260, NOW.steps, NOW.stepGoal, NOW.time);",
                       [{"time": t, "steps": reached * 3750 + 100} for t in range(0, loop, 100)])
        low, high = reached * 25, 10 ** 9 if reached == 3 else reached * 25 + 24
        s.between("pct", low, high, lambda: face.animation(s, f"stairs{reached}", frames, 100))
    # The pulse rings beat at a resting 75 a minute: the watch plays them as a fixed loop.
    frames = shots(f"{name}.rings(180, 260, 75, NOW.time);", [{"time": t} for t in range(0, 2400, 100)])
    face.animation(s, "rings", frames, 100)
    # The battery bars: one loop for each number of charged bars.
    full = {level: int(level / 100 * 7 + 0.5) for level in range(101)}
    for bars in range(8):
        levels = [level for level, count in full.items() if count == bars]
        frames = shots(f"{name}.bars(255, 260, NOW.battery, NOW.time);",
                       [{"time": t, "battery": levels[len(levels) // 2]} for t in range(0, 3200, 100)])
        s.between("battery", levels[0], levels[-1], lambda: face.animation(s, f"bars{bars}", frames, 100))

    ink, grey = palette["ink"], palette["grey"]
    cell = measure("monob", "0", 11) + 3
    left = 180 - (cell * 11 - 3) / 2  # "SAT  28 NOV"
    s.write("monob", "{DAY}", left, 78, 11, grey, upper=True, spacing=3)
    s.write("monob", "{dd} {MON}", left + 5 * cell, 78, 11, ink, upper=True, spacing=3)

    size = 100 * min(1, 270 / (measure("sans500", "00:00", 100) - 10))
    clock = []
    for value, x, align in (("{H}", 180 - size * 0.17, "end"), ("{MM}", 180 + size * 0.17, "start")):
        item = dict(type="text", font="sans500", size=size, x=x, base=172, align=align, color=ink, text=value,
                    spacing=-2 / size)
        s.add(**item)
        clock.append({**item, "color": "ffffff"})

    def readout(value, x):
        s.write("monob", value, x, 300, 17, ink, align="center")

    s.between("steps", 0, 999, lambda: readout("{steps}", 105))
    s.between("steps", 1000, 10 ** 9, lambda: readout("{ks},{kr}", 105))
    s.between("hr", 1, 999, lambda: readout("{hr}", 180))
    s.no_reading(lambda: readout("--", 180))
    readout("{battery}%", 255)

    a = Layout()
    a.items = clock
    for y in (172 - size * 0.5, 172 - size * 0.18):
        a.circle(180, y, size * 0.045, "ffffff")
    face.emit(title, s, a)


FACES = {
    "signalface": lambda: signal("signalface", "Signal", "SignalFace"),
    "signaldark": lambda: signal("signaldark", "Signal Dark", "SignalDarkFace"),
}
ORIGINALS = {
    "signalface": ("signal", "SignalFace", []),
    "signaldark": ("signal", "SignalDarkFace", []),
}


def nixie():
    base = {**NOW, "time": 30000}  # well after the digits have settled for the minute

    def shots(nows):
        out = []
        for i in range(0, len(nows), 60):
            out += capture(["nixie.js"], [{"js": "NixieFace.draw(ctx, NOW);", "now": n,
                                          "skip": [r"SAT  28  NOV", "12480", "72", "78%", r"\d+% OF GOAL"]}
                                         for n in nows[i:i + 60]], mono_files())
        return out

    def tubes(face, s):
        digits(face, s, shots, ("h1", "h2", "m1", "m2"), base, times=range(0, 600, 100))

    auto("nixie", "Nixie Tubes", "nixie.js", "NixieFace", [
        (r"SAT  28  NOV", "{DAY}  {dd}  {MON}", {"upper": True}),
        ("12480", "{steps}"), ("72", "{hr}"), ("78%", "{battery}%"),
        (r"83% OF GOAL", "{pct}% OF GOAL"),
    ], bars=[("pct", {"steps": 15000}, {"steps": 0})], now={"time": 30000}, before=tubes,
        ambient=lambda face, s, a: a.write("sans300", "{H}:{MM}", 180, 160, 90, "ffb870", align="center"))


FACES["nixie"] = nixie
ORIGINALS["nixie"] = ("nixie", "NixieFace", [])
