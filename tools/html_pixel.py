"""Faces drawn with the prototypes' bitmap font (turbo-c-detail.js), round shape."""

import math

from gen_html_faces import GRID, Layout, centred, emit, ring

BLACK, WHITE, BLUE, GRAY, DARK = "000000", "ffffff", "0a14c4", "cacaca", "55555f"
YELLOW, CYAN, BRIGHT_CYAN, TEAL, GREEN = "ffff55", "00c4c4", "55ffff", "0a7a7a", "008a2e"
RED, BRIGHT_RED, ORANGE = "e00000", "ff6e6e", "e89a20"
Z, CHAR = 1.25, 10
DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"]


def turbo_c_detail():
    s = Layout()
    s.rect(0, 0, GRID, GRID, BLUE)
    for inset, radius in ((0, 176), (4, 172)):
        upper, lower = 43 + inset, 314 - inset - 1
        for y in (upper, lower):
            half = math.floor(math.sqrt(radius ** 2 - (y + 0.5 - GRID / 2) ** 2))
            s.rect(GRID / 2 - half, y, half * 2, Z, WHITE)
        ring(s, radius, upper, lower, Z, WHITE)
    title = " NONAME00.CPP "
    s.rect((GRID - len(title) * CHAR) / 2, 37, len(title) * CHAR, 18, BLUE)
    centred(s, title, 35, Z, WHITE)

    # The Compiling dialog.
    x, y, w, h = 54, 74, GRID - 108, 236
    left = x + 11
    s.rect(x + 6, y + 6, w, h, BLACK)
    s.rect(x, y, w, h, GRAY)
    for inset in (3, 6):
        top, height = y + inset + 5, h - inset * 2 - 5
        s.rect(x + inset, top, w - inset * 2, Z, WHITE)
        s.rect(x + inset, top + height - Z, w - inset * 2, Z, WHITE)
        s.rect(x + inset, top, Z, height, WHITE)
        s.rect(x + w - inset - Z, top, Z, height, WHITE)
    caption = " Compiling "
    s.rect((GRID - len(caption) * CHAR) / 2, y, len(caption) * CHAR, 18, GRAY)
    centred(s, caption, y - 1, Z, BLACK)
    for i, label in enumerate(("Steps:", "Kcal:", "Km:")):
        s.text(label, left, 188 + i * 18, Z, BLACK)
    s.rect(x + 8, 282, w - 16, 18, TEAL)
    s.text("Success :", left, 281, Z, WHITE)

    # Bars: top menu and status line; the round face holds fewer entries.
    def bar(entries, top, height, text_y):
        s.rect(0, top, GRID, height, GRAY)
        width = sum(len(k + r) * CHAR for k, r in entries)
        at = math.floor((GRID - width - 10 * (len(entries) - 1)) / 2 + 0.5)
        for key, rest in entries:
            s.text([(key, RED), (rest, BLACK)], at, text_y, Z)
            at += len(key + rest) * CHAR + 10

    s.rect(0, 316, GRID, 22, CYAN)
    s.rect(0, 316, GRID, 1, WHITE)
    bar([("F", "ile"), ("E", "dit"), ("R", "un")], 0, 34, 12)
    bar([("F1", " Help")], 338, 22, 338)

    def line(value, at, y, colour, align="start", upper=False):
        extra = {"upper": True} if upper else {}
        s.add(type="text", font="dos", size=16 * Z, x=at, base=y + 13 * Z, align=align, color=colour, text=value,
              **extra)

    # printf("Hello World"); with the editor cursor.
    parts = [("printf(", YELLOW), ('"Hello World"', BRIGHT_RED), (");", YELLOW)]
    width = sum(len(p) for p, _ in parts) * CHAR
    start = math.floor((GRID - width) / 2 + 0.5)
    s.text(parts, start, 54, Z)
    s.blink("on", lambda: s.rect(start + width + 2, 57, 8, 15, ORANGE))

    date_x = math.floor((GRID - 16 * CHAR) / 2 + 0.5)
    line("Date:", date_x, 93, BLACK)
    line("{DAY} {dd} {MON}", date_x + 6 * CHAR, 93, BLUE, upper=True)

    clock_x = (GRID - 5 * 40) / 2
    s.text("{H}", clock_x, 106, 5, BLACK)
    s.blink("on", lambda: s.text(":", clock_x + 80, 106, 5, BLACK))
    s.text("{MM}", clock_x + 120, 106, 5, BLACK)

    # Today beside yesterday. The watch gives faces no readings for yesterday: shown as "--".
    today, before = left + 160, left + 230
    line("{DAY}", today, 170, BLACK, "end", upper=True)
    for number, name in enumerate(DAYS, 1):
        s.between("dow", number, number, lambda: line(DAYS[number - 2], before, 170, DARK, "end"))
    for i, value in enumerate(("{steps}", "{kcal}", "{km}.{kmf}")):
        line(value, today, 188 + i * 18, BLUE, "end")
        line("--", before, 188 + i * 18, DARK, "end")

    s.blink("on", lambda: line("♥", left, 244, RED))
    s.blink("off", lambda: line("♥", left, 244, DARK))

    def heart(value, digits):
        line(f"{value} bpm", left + 2 * CHAR, 244, BLUE)
        line("Lo -- Hi --", left + (8 + digits) * CHAR, 244, BLACK)

    s.between("hr", 1, 99, lambda: heart("{hr}", 2))
    s.between("hr", 100, 999, lambda: heart("{hr}", 3))
    s.no_reading(lambda: heart("--", 2))

    line("Goal:", left, 262, BLACK)

    def goal(digits):
        line("{pct}%", left + 6 * CHAR, 262, GREEN)
        at = left + (7 + digits) * CHAR
        line("Power:", at + 2 * CHAR, 262, BLACK)
        line("{battery}%", at + 9 * CHAR, 262, GREEN)

    s.each_length("pct", goal)
    s.blink("on", lambda: line("Press any key", x + w - 11, 281, YELLOW, "end"))
    s.blink("off", lambda: line("Press any key", x + w - 11, 281, WHITE, "end"))

    s.between("pct", 0, 99, lambda: line("•{left} steps to go", GRID / 2, 317, BLACK, "center"))
    s.between("pct", 100, 10 ** 9, lambda: line("•Step goal reached!", GRID / 2, 317, BLACK, "center"))

    ambient = Layout()
    ambient.text("{H}:{MM}", clock_x, 160, 5, WHITE)
    emit("turbocdetail", "Turbo C++ Detailed", s, ambient)


FACES = {"turbocdetail": turbo_c_detail}
ORIGINALS = {"turbocdetail": ("turbo-c-detail", "TurboCDetailFace", ["font.js"])}
