"""The Claude Code faces (claude.js, claude-detail.js, claude-buddy.js), round shape."""

from gen_html_faces import GRID, NOW, HtmlFace, Layout, capture, dim_time, measure, mono_files

BG, CHIP, WHITE, GRAY, CORAL = "15161a", "36373b", "f2f2f2", "9d9fa6", "d4774f"
RED, GREEN, DIM, YELLOW = "f76f78", "4cb866", "4a4c54", "e9ab22"
SPINNER = "·✢✶✻✽✻✶✢"
MASCOT_MS, MASCOT_LOOP = 100, 14000


def job(js, **now):
    return {"js": js, "now": {**NOW, **now}}


def mascot_frames(top, cell_w, cell_h):
    draw = (f"Mascot.draw(ctx, {{left: (360 - 16 * {cell_w}) / 2, top: {top}, cellW: {cell_w}, cellH: {cell_h},"
            f" color: '#{CORAL}', background: '#{BG}', bubble: '#{CHIP}', dots: '#{WHITE}', time: NOW.time}});")
    return capture(["mascot.js"], [job(draw, time=t) for t in range(0, MASCOT_LOOP, MASCOT_MS)], mono_files())


def spinner_frames(centre_x, y, size):
    draw = (f"ctx.font = '400 {size}px \"Segoe UI Symbol\"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';"
            f" ctx.fillStyle = '#{CORAL}'; ctx.fillText(NOW.glyph, {centre_x}, {y});")
    return capture([], [job(draw, glyph=char) for char in SPINNER])


def spinner_line(face, s, y, size):
    """"* Working... (32s)", centred: the spinner is an animation, the rest live text."""
    cell = measure("mono", "0", size)
    x = (GRID - cell * 15) / 2
    face.animation(s, "spinner", spinner_frames(x + cell / 2, y, size), 140)
    s.write("mono", "Working…", x + 2 * cell, y, size, CORAL)
    s.write("mono", "({SS}s)", x + 11 * cell, y, size, GRAY)


def colon_time(s, x, y, size, colour, key="monob"):
    """HH:MM in a monospace font, left edge at x, with the colon blinking."""
    cell = measure(key, "0", size)
    s.write(key, "{H}", x, y, size, colour)
    s.blink("on", lambda: s.write(key, ":", x + 2 * cell, y, size, colour))
    s.write(key, "{MM}", x + 3 * cell, y, size, colour)


def claude():
    face = HtmlFace("claude")
    s = Layout()
    s.rect(0, 0, GRID, GRID, BG)
    face.animation(s, "mascot", mascot_frames(20, 7, 15), MASCOT_MS)
    cell = measure("monob", "0", 78)
    colon_time(s, (GRID - 5 * cell) / 2, 137, 78, WHITE)

    # Date, like the highlighted prompt line.
    c = measure("mono", "0", 26)
    width = 12 * c  # "> Sat 28 Nov"
    x = (GRID - width) / 2
    s.rect(x - 8, 172, width + 16, 36, CHIP)
    s.write("mono", ">", x, 190, 26, GRAY)
    s.write("mono", "{DAY} {dd} {MON}", x + 2 * c, 190, 26, WHITE)

    # Steps and heart rate, like tool calls.
    c = measure("monob", "0", 28)
    s.circle(66, 234, 6, GREEN)
    s.write("monob", "Steps", 84, 234, 28, WHITE)
    s.write("mono", "({steps})", 84 + 5 * c, 234, 28, WHITE)
    s.blink("on", lambda: s.circle(66, 270, 8, RED))
    s.blink("off", lambda: s.circle(66, 270, 5.5, RED))
    s.write("monob", "Heart", 84, 270, 28, WHITE)
    s.between("hr", 1, 999, lambda: s.write("mono", "({hr} bpm)", 84 + 5 * c, 270, 28, WHITE))
    s.no_reading(lambda: s.write("mono", "(-- bpm)", 84 + 5 * c, 270, 28, WHITE))
    spinner_line(face, s, 310, 22)
    face.emit("Claude Code", s, dim_time("monob", 78))


def claude_detail():
    face = HtmlFace("claudedetail")
    s = Layout()
    s.rect(0, 0, GRID, GRID, BG)
    face.animation(s, "mascot", mascot_frames(12, 5, 10.5), MASCOT_MS)

    c = measure("mono", "0", 15)
    x = (GRID - c * 19) / 2  # "Claude Code v2.0.76"
    s.write("monob", "Claude Code", x, 76, 15, WHITE)
    s.write("mono", "v2.0.76", x + 12 * c, 76, 15, GRAY)

    big, small = measure("monob", "0", 56) * 5, measure("mono", "0", 18) * 6
    x = (GRID - big - 14 - small) / 2
    colon_time(s, x, 113, 56, WHITE)
    s.write("monob", "{DAY}", x + big + 14, 101, 18, CORAL)
    s.write("mono", "{dd} {MON}", x + big + 14, 124, 18, WHITE)

    width = 16 * c  # "> how is my day?"
    s.rect((GRID - width) / 2 - 7, 139, width + 14, 20, CHIP)
    s.write("mono", ">", (GRID - width) / 2, 149, 15, GRAY)
    s.write("mono", "how is my day?", (GRID - width) / 2 + 2 * c, 149, 15, WHITE)

    bold = measure("monob", "0", 17)

    def call(name, value, y):
        s.write("monob", name, 80, y, 17, WHITE)
        s.write("mono", value, 80 + len(name) * bold, y, 17, WHITE)

    s.circle(68, 173, 4.5, GREEN)
    call("Steps", "({steps})", 173)
    s.write("mono", "└", 78, 192, 15, GRAY)
    s.rect(94, 188, 100, 8, DIM)
    s.rect(94, 188, 100, 8, GREEN, grow="pct")
    s.write("mono", "{pct}% of goal", 202, 192, 14, GRAY)

    s.blink("on", lambda: s.circle(68, 213, 5.5, RED))
    s.blink("off", lambda: s.circle(68, 213, 4, RED))
    s.write("monob", "Heart", 80, 213, 17, WHITE)
    s.between("hr", 1, 999, lambda: s.write("mono", "({hr} bpm)", 80 + 5 * bold, 213, 17, WHITE))
    s.no_reading(lambda: s.write("mono", "(-- bpm)", 80 + 5 * bold, 213, 17, WHITE))
    # The watch gives faces no daily heart range or yesterday's steps: shown as "--".
    s.write("mono", "└ low -- · high --", 78, 232, 15, GRAY)

    s.circle(68, 253, 4.5, GREEN)
    call("Update", "(activity)", 253)
    s.rect(60, 264, 240, 20, "6e2a31")
    s.write("mono", "- yesterday: --", 66, 274, 16, WHITE)
    s.rect(60, 284, 240, 20, "1c5c2e")
    s.write("mono", "+ {DAY} {kcal} kcal {km}.{kmf} km", 66, 294, 16, WHITE)
    spinner_line(face, s, 318, 15)

    # Battery: outline, nub and fill beside "78% battery".
    cell = measure("mono", "0", 14)

    def battery(digits):
        x = (GRID - (digits + 9) * cell - 32) / 2
        for bx, by, bw, bh in ((x, 333, 22, 1.5), (x, 343.5, 22, 1.5), (x, 333, 1.5, 12), (x + 20.5, 333, 1.5, 12)):
            s.rect(bx, by, bw, bh, GRAY)
        s.rect(x + 23, 336, 2.5, 6, GRAY)
        s.write("mono", "{battery}% battery", x + 32, 339, 14, GRAY)
        shortest, longest = (0 if digits == 1 else 10 ** (digits - 1)), 10 ** digits - 1
        for low, high, colour in ((0, 15, RED), (16, 40, YELLOW), (41, 10 ** 9, GREEN)):
            if low <= longest and high >= shortest:
                s.between("battery", max(low, shortest), min(high, longest),
                          lambda: s.rect(x + 2, 335, 18, 8, colour, grow="battery"))

    s.each_length("battery", battery)
    face.emit("Claude Detailed", s, dim_time("monob", 72))


BUDDY_MS, BUDDY_LOOP = 100, 11800
SKIN, PILL, TEXT, MUTED = "e37e52", "2b2c33", "f4f4f4", "9a9ca3"
BUDDY = {"claude-buddy.js": ('return { id: "claude-buddy",',
                             ["creature", "pose", "footprints", "heartIcon", "batteryIcon"])}


def claude_buddy():
    face = HtmlFace("claudebuddy")
    set_up = "ClaudeBuddyFace.setCtx(ctx); ctx.textBaseline = 'middle'; "

    def shots(jobs):
        return capture(["claude-buddy.js"], jobs, mono_files(), BUDDY)

    s = Layout()
    s.rect(0, 0, GRID, GRID, "1a1b1f")
    face.animation(s, "buddy", shots([job(set_up + "ClaudeBuddyFace.creature(ClaudeBuddyFace.pose(NOW.time));",
                                          time=t) for t in range(0, BUDDY_LOOP, BUDDY_MS)]), BUDDY_MS)
    # Icons, each drawn around the point (40, 40).
    icons = shots([job(set_up + "ClaudeBuddyFace.footprints(40, 40);"),
                   job(set_up + "ClaudeBuddyFace.heartIcon(40, 40, 7.5);"),
                   job(set_up + "ClaudeBuddyFace.heartIcon(40, 40, 6);"),
                   job(set_up + "ClaudeBuddyFace.batteryIcon(40, 40, 0);")])
    for name, img in zip(("feet", "heart_big", "heart_small", "cell"), icons):
        face.picture(name, img.crop((25, 25, 75, 75)))  # 40 x 40 prototype units from (20, 20)

    def icon(name, x, y):
        s.image(name, x - 20, y - 20, 40, 40)

    digit = measure("sans700", "0", 72)
    total = 4 * digit + measure("sans700", ":", 72)
    x = (GRID - total) / 2
    s.write("sans700", "{H}", x, 190, 72, TEXT)
    s.blink("on", lambda: s.write("sans700", ":", x + 2 * digit, 190, 72, TEXT))
    s.write("sans700", "{MM}", x + total - 2 * digit, 190, 72, TEXT)
    s.write("sans600", "{DAY}, {dd} {MON}", GRID / 2, 229, 22, SKIN, align="center")

    # The three pills; their widths follow the readings.
    def pills(steps, heart, battery):
        y, h = 252, 32
        widths = [40 + measure("sans700", steps, 17), 40 + measure("sans700", heart, 17),
                  44 + measure("sans700", battery + "%", 17)]
        x = (GRID - sum(widths) - 16) / 2
        s.round(x, y, widths[0], h, h / 2, PILL)
        icon("feet", x + 15, y + h / 2 - 2)
        s.write("sans700", "{steps}", x + 29, y + h / 2 + 1, 17, TEXT)
        x += widths[0] + 8
        s.round(x, y, widths[1], h, h / 2, PILL)
        s.blink("on", lambda: icon("heart_big", x + 16, y + h / 2))
        s.blink("off", lambda: icon("heart_small", x + 16, y + h / 2))
        s.write("sans700", "--" if heart == "--" else "{hr}", x + 28, y + h / 2 + 1, 17, TEXT)
        x += widths[1] + 8
        s.round(x, y, widths[2], h, h / 2, PILL)
        icon("cell", x + 10, y + h / 2)
        s.rect(x + 12, y + h / 2 - 3, 12, 6, GREEN, grow="battery")
        s.write("sans700", "{battery}%", x + 32, y + h / 2 + 1, 17, TEXT)

    def with_steps(_):
        def with_battery(__):
            steps, battery = s.digits("steps"), s.digits("battery")
            s.between("hr", 1, 99, lambda: pills(steps, "00", battery))
            s.between("hr", 100, 999, lambda: pills(steps, "000", battery))
            s.no_reading(lambda: pills(steps, "--", battery))

        s.each_length("battery", with_battery)

    s.each_length("steps", with_steps)

    s.round(80, 300, 200, 7, 3.5, PILL)
    s.round(80, 300, 200, 7, 3.5, SKIN, grow="pct")
    s.write("sans400", "{pct100}% of daily goal", GRID / 2, 325, 15, MUTED, align="center")
    face.emit("Claude Buddy", s, dim_time("sans700", 72))


FACES = {"claude": claude, "claudedetail": claude_detail, "claudebuddy": claude_buddy}
