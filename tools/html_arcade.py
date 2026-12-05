"""Snake and Pac-Man (snake.js, pacman.js): games that run round the dial once a minute.

The runners are pictured once a second, as the prototype draws them, and carried round to
the next picture by turning them about the centre.
"""

from gen_html_faces import HtmlFace, Layout, dim_time
from html_lcd import Sprites, hops, place, when

FRUITS = ["apple", "cherry", "orange", "grape", "strawberry", "lemon"]
HEART_LOOP = 8  # frames of 100 ms: 75 beats a minute


def batches(sprites, jobs):
    out = []
    for i in range(0, len(jobs), 60):
        out += sprites.shots(jobs[i:i + 60])
    return out


def looped(face, layout, sprites, name, jobs):
    face.animation(layout, name, batches(sprites, jobs), 100)


def clock_digits(sprites, call):
    """Each of the four pixel digits by its value; `call` draws the clock."""
    for field, column, count, key in (("h1", 0, 3, "hours"), ("h2", 6, 10, "hours"),
                                      ("m1", 14, 6, "minutes"), ("m2", 20, 10, "minutes")):
        for v in range(count):
            text = f"{v}0" if field.endswith("1") else f"0{v}"
            sprites.add(f"{field}_{v}", f"window.ONLY = {column}; const n = {{ ...NOW, {key}: '{text}' }}; {call}",
                        [(field, v, v)])


def heartbeat(face, layout, sprites, x, y, size, rgb):
    """A heart beating at a resting 75 a minute."""
    beat = ("const phase = (NOW.time / 800) % 1; const beat = Math.max(Math.exp(-(((phase - 0.02) / 0.07) ** 2)),"
            " 0.6 * Math.exp(-(((phase - 0.26) / 0.07) ** 2)));")
    looped(face, layout, sprites, "heart",
           [(f"{beat} F.heart({x}, {y}, {size[0]} * (1 + {size[1]} * beat), {rgb});", {"time": t * 100})
            for t in range(HEART_LOOP)])


# (battery from, to, lit out of five, red)
BATTERY = [(0, 0, 0, True), (1, 19, 1, True), (20, 20, 1, False), (21, 40, 2, False), (41, 60, 3, False),
           (61, 80, 4, False), (81, 100, 5, False)]


def readings(s, text, hr_x, hr_y, hr_size):
    s.between("hr", 1, 999, lambda: s.write("monob", "{hr}", hr_x, hr_y, hr_size, text))
    s.no_reading(lambda: s.write("monob", "--", hr_x, hr_y, hr_size, text))


# ---------------------------------------------------------------- Snake

def snake():
    face, s = HtmlFace("snake"), Layout()
    expose = {"snake.js": ('return { id: "snake",', ["setCtx: (c) => { ctx = c; }", "board", "fruit", "snake",
                                                    "bursts", "clock", "heart", "circle", "vignette", "pointAt",
                                                    "fruitIndex"])}
    replace = {"snake.js": [
        ("const rows = DIGITS[char];", "if (window.ONLY !== col) return; const rows = DIGITS[char];"),
        ("[[top + 2 * PITCH, \"cherry\"]", "if (window.ONLY === 'colon') [[top + 2 * PITCH, \"cherry\"]"),
    ]}
    p = Sprites(face, s, "snake.js", "const F = SnakeFace; F.setCtx(ctx); ", expose, replace=replace)
    p.add("art", "F.board();")
    p.flush()
    # The fruits ahead of the snake bob and breathe until it reaches them.
    for k in range(12):
        kind = FRUITS[k % 6]
        draw = (f"const [x, y] = F.pointAt(F.fruitIndex({k})); const t = NOW.time;"
                f"const size = 17 * (1 + 0.05 * Math.sin(t / 260 + {k})), bob = Math.sin(t / 380 + {k} * 1.7) * 1.3;"
                "const halo = ctx.createRadialGradient(x, y, 0, x, y, 15);"
                "halo.addColorStop(0, 'rgba(255,255,255,0.14)'); halo.addColorStop(1, 'rgba(255,255,255,0)');"
                "ctx.fillStyle = halo; ctx.fillRect(x - 16, y - 16, 32, 32);"
                f"F.fruit('{kind}', x, y + bob, size);")
        when(s, [("second", 0, 5 * k + 2)],
             lambda: looped(face, s, p, f"fruit{k}", [(draw, {"time": t * 100}) for t in range(24)]))

    # Score and high score.
    p.add("score_apple", "F.fruit('apple', 128, 126, 17);")
    p.flush()
    s.write("monob", "{DAY} {dd} {MON}", 180, 104, 12, "4f8a5e", align="center", upper=True)
    s.write("monob", "{score}", 140, 126, 17, "fff3a6")
    s.write("mono", "HI {goal}", 232, 127, 10, "4f8a5e")
    # The goal: a little snake of sixteen blocks.
    for filled in range(17):
        low = 0 if filled == 0 else -int(-(filled - 0.5) * 6.25 // 1)
        high = 10 ** 9 if filled == 16 else -int(-(filled + 0.5) * 6.25 // 1) - 1
        p.add(f"goal{filled}", f"""for (let i = 0; i < 16; i++) {{
            const x = 84 + i * 10, on = i < {filled}, head = on && i === {filled} - 1;
            ctx.fillStyle = on ? `hsl(138, 68%, ${{30 + (i / 16) * 24}}%)` : 'rgba(120,255,150,0.09)';
            ctx.beginPath(); ctx.roundRect(x, 217, 9, 9, head ? 4 : 2.5); ctx.fill();
            if (head) {{ F.circle(x + 6, 219.5, 1.3, '#08110c'); F.circle(x + 6, 223.5, 1.3, '#08110c'); }} }}""",
              [("pct", low, high)])
    p.flush()
    looped(face, s, p, "goal_apple", [("F.fruit('apple', 255, 222, 14 * (1 + 0.08 * Math.sin(NOW.time / 300)));",
                                       {"time": t * 100}) for t in range(19)])
    heartbeat(face, s, p, 112, 252, (19, 0.26), "`rgb(255, ${77 + 20 * beat}, ${94 + 20 * beat})`")
    readings(s, "ffd0d6", 128, 252, 16)
    s.write("mono", "BPM", 158, 254, 9, "4f8a5e")
    for low, high, level, red in BATTERY:
        p.add(f"pellets{low}", f"""for (let i = 0; i < 5; i++) {{
            ctx.fillStyle = i < {level} ? '{'#ff4d5e' if red else '#ffd84a'}' : 'rgba(255,216,74,0.12)';
            ctx.beginPath(); ctx.arc(209 + i * 11, 252, 3.6, 0, Math.PI * 2); ctx.fill(); }}""",
              [("battery", low, high)])
    p.flush()
    s.write("mono", "{battery}%", 263, 253, 9, "4f8a5e")
    # The time.
    clock_digits(p, "F.clock(n, 30, 0);")
    for phase, colon in (("on", "true"), ("off", "false")):
        p.add(f"colon_{phase}", f"window.ONLY = 'colon'; F.clock({{ ...NOW, colon: {colon} }}, 30, 0);", blink=phase)
    p.flush()
    # The snake, once a second.
    poses = batches(p, [("F.snake(NOW.s, NOW.time);", {"s": k, "time": k * 1000 + 1000}) for k in range(60)])
    for k, img in enumerate(poses):
        s._turn = "step"
        when(s, [("second", k, k)], lambda: place(face, s, f"snake{k:02d}", img))
        s._turn = None
    # Sparks and "+1" just after each meal.
    for k in range(12):
        p.add(f"burst{k}", f"F.bursts({5 * k + 2.5} + 0.3);", [("second", 5 * k + 3, 5 * k + 3)])
    p.add("vignette", "F.vignette();")
    p.flush()
    face.emit("Snake", s, dim_time("monob", 70))


# ---------------------------------------------------------------- Pac-Man

def pacman():
    face, s = HtmlFace("pacman"), Layout()
    expose = {"pacman.js": ('return { id: "pacman",', ["setCtx: (c) => { ctx = c; }", "maze", "pen", "actors",
                                                      "clock", "heart", "circle", "pointAt", "N"])}
    replace = {"pacman.js": [
        ("const rows = DIGITS[char];\n      for", "const col_ = col; if (window.ONLY !== col_) return; const rows = DIGITS[char];\n      for"),
        ("ctx.globalAlpha = now.colon ? 1 : 0.25;\n    [2, 4]",
         "ctx.globalAlpha = now.colon ? 1 : 0.25;\n    if (window.ONLY === 'colon') [2, 4]"),
        ("drawn.forEach(({ pos, dir, colour, mode }) => ghost(",
         "drawn.forEach(({ pos, dir, colour, mode }, gi) => window.PICK === gi && ghost("),
        ("pacman(hx, hy, turn, 11.5, time, boost);", "if (window.PICK === 'pac') pacman(hx, hy, turn, 11.5, time, boost);"),
        ("popups.forEach(({ x", "if (window.PICK === 'pop') popups.forEach(({ x"),
        # On whole watch pixels (1.25 a prototype unit), so the same pose anywhere is the
        # same picture, drawn once and moved (html_lcd.hops).
        ("ctx.translate(x, y);\n    ctx.rotate(turn);",
         "ctx.translate(Math.round(x * 1.25) / 1.25, Math.round(y * 1.25) / 1.25);\n"
         "    ctx.rotate(Math.round(turn / (Math.PI / 36)) * (Math.PI / 36));"),
        ("ctx.translate(x, y);\n    if (mode",
         "ctx.translate(Math.round(x * 1.25) / 1.25, Math.round(y * 1.25) / 1.25);\n    if (mode"),
        ("circle(ex + dx * 1.5, -2 + dy * 1.8,", "circle(ex + Math.round(dx * 3.75) / 2.5, -2 + Math.round(dy * 4.5) / 2.5,"),
    ]}
    p = Sprites(face, s, "pacman.js", "const F = PacManFace; F.setCtx(ctx); ", expose, replace=replace)
    labels = ("ctx.font = 'bold 11px \"Courier New\"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';"
              "ctx.fillStyle = '#f3f3ff'; ctx.fillText('HIGH SCORE', 232, 90);"
              "ctx.textAlign = 'left'; ctx.fillStyle = '#7f86d8'; ctx.font = 'bold 9px \"Courier New\"';"
              "ctx.fillText('BPM', 140, 234);")
    p.add("art", "F.maze(); F.pen();" + labels)
    p.flush()
    s.blink("on", lambda: s.write("monob", "1UP", 130, 90, 11, "ff2a2a", align="center"))
    s.blink("off", lambda: s.write("monob", "1UP", 130, 90, 11, "ffffff", align="center"))
    s.write("monob", "{steps}", 130, 104, 14, "f3f3ff", align="center")
    s.between("pct", 0, 99, lambda: s.write("monob", "{goal}", 232, 104, 14, "f3f3ff", align="center"))
    s.between("pct", 100, 10 ** 9, lambda: s.write("monob", "{goal}", 232, 104, 14, "ffe600", align="center"))
    s.write("monob", "{DAY} {dd} {MON}", 180, 120, 11, "ffb8de", align="center", upper=True)
    heartbeat(face, s, p, 98, 232, (18, 0.28), "`rgb(255, ${60 + 30 * beat}, ${80 + 30 * beat})`")
    readings(s, "ffd0d6", 112, 232, 15)
    for low, high, lives, red in BATTERY:
        p.add(f"lives{low}", f"""for (let i = 0; i < 5; i++) {{ const x = 206 + i * 16;
            if (i < {lives}) {{ ctx.fillStyle = '{'#ff2a2a' if red else '#ffe600'}'; ctx.beginPath(); ctx.moveTo(x, 232);
              ctx.arc(x, 232, 6.2, 0.22 * Math.PI, 1.78 * Math.PI); ctx.closePath(); ctx.fill(); }}
            else {{ ctx.strokeStyle = 'rgba(255,230,0,0.22)'; ctx.lineWidth = 1.2; ctx.beginPath();
              ctx.arc(x, 232, 5.4, 0, Math.PI * 2); ctx.stroke(); }} }}""", [("battery", low, high)])
    p.flush()
    s.write("monob", "{km}.{kmf} KM   {kcal} KCAL", 180, 254, 10, "7f86d8", align="center")
    # A dot for every second, gone once eaten; every fifteenth is a blinking power pellet.
    for k in range(60):
        where = f"const [x, y] = F.pointAt((({k} + 0.5) / 60) * F.N);"
        if k % 15:
            p.add(f"dot{k}", where + "F.circle(x, y, 2.1, '#ffd9b0');", [("second", 0, k)])
        else:
            for phase, r in (("fast_on", 5.6), ("fast_off", 3.1)):
                p.add(f"pellet{k}_{phase}", where + "ctx.shadowColor = 'rgba(255,220,170,0.9)'; ctx.shadowBlur = 8;"
                      f"F.circle(x, y, {r}, '#ffd9b0');", [("second", 0, k)], blink=phase)
    p.flush()
    clock_digits(p, "F.clock(n, 30, 0);")
    for phase, colon in (("on", "true"), ("off", "false")):
        p.add(f"colon_{phase}", f"window.ONLY = 'colon'; F.clock({{ ...NOW, colon: {colon} }}, 30, 0);", blink=phase)
    p.flush()
    # Ghosts and Pac-Man, once a second, mouth and skirts in two positions.
    jobs = [(f"window.PICK = {who}; F.actors(NOW.sh, NOW.time);", {"sh": (k + 59.5) % 60, "time": t})
            for k in range(60) for who in (0, 1, 2, 3, "'pac'") for t in (1055, 1167)]
    poses = iter(batches(p, jobs))
    popups = batches(p, [("window.PICK = 'pop'; F.actors(NOW.sh, NOW.time);", {"sh": (k + 59.5) % 60, "time": 1055})
                         for k in range(60)])
    sprites = {who: [] for who in range(5)}
    for k in range(60):
        for who in range(5):
            for n in range(2):
                sprites[who].append((k, next(poses), "fast_on" if n == 0 else "fast_off"))
    s._turn = "step"
    for who in range(5):
        hops(face, s, f"actor{who}_", sprites[who])
    s._turn = None
    for k in range(60):
        when(s, [("second", k, k)], lambda: place(face, s, f"score{k:02d}", popups[k]))
    p.add("vignette", "const edge = ctx.createRadialGradient(180, 180, 150, 180, 180, 255);"
                      "edge.addColorStop(0, 'rgba(0,0,0,0)'); edge.addColorStop(1, 'rgba(0,0,0,0.4)');"
                      "ctx.fillStyle = edge; ctx.fillRect(0, 0, 360, 360);")
    p.flush()
    face.emit("Pac-Man", s, dim_time("monob", 70))


FACES = {"snake": snake, "pacman": pacman}
ORIGINALS = {"snake": ("snake", "SnakeFace", []), "pacman": ("pacman", "PacManFace", [])}
