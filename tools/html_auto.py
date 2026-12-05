"""Turns a prototype into a face mostly by itself.

Chrome draws the face; its fillText calls are logged. The calls the config names as live
become text on the watch, at the logged position, size and colour. Everything else is the
prototype's own picture: a background, plus layers for whatever changes with the blink,
with time (animations) or with a level (bars).
"""

import math
import re

import numpy as np
from PIL import Image

from gen_html_faces import GRID, K, NOW, SIZE, HtmlFace, Layout, capture, mono_files


def font_key(css):
    size = float(re.search(r"([\d.]+)px", css)[1])
    head = css[:css.index("px")]
    weight = re.search(r"\b([1-9]00)\b", head)
    weight = int(weight[1]) if weight else 700 if "bold" in head else 400
    if re.search(r"monospace|Consolas|Menlo|SF Mono|Courier", css):
        return ("monob" if weight >= 600 else "mono"), size
    key = next(k for limit, k in ((350, "sans300"), (450, "sans400"), (550, "sans500"), (650, "sans600"),
                                  (750, "sans700"), (1000, "sans800")) if weight <= limit)
    return key, size


def colour(fill):
    """A canvas fillStyle as (rrggbb, alpha 0..1)."""
    if fill.startswith("#"):
        return fill[1:7], 1.0
    r, g_, b, *a = [float(v) for v in re.findall(r"[\d.]+", fill)]
    return f"{int(r):02x}{int(g_):02x}{int(b):02x}", a[0] if a else 1.0


def text_item(layout, call, template, opts):
    a, b, c, d, e, f = call["m"]
    if abs(b) > 1e-3 or abs(c) > 1e-3:
        raise ValueError(f"rotated live text: {call['s']}")
    key, size = font_key(call["font"])
    align = {"left": "start", "start": "start", "center": "center"}.get(call["align"], "end")
    x = call["x"]
    wanted = opts.get("align")
    if wanted and wanted != align:
        left = x - call["width"] * {"start": 0, "center": 0.5, "end": 1}[align]
        x = left + call["width"] * {"start": 0, "center": 0.5, "end": 1}[wanted]
        align = wanted
    if "color" in opts:
        rgb, alpha = opts["color"], 1.0
    elif call["fill"] is None:
        raise ValueError(f"gradient text needs a color: {call['s']}")
    else:
        rgb, alpha = colour(call["fill"])
    alpha *= call["alpha"]
    extra = {} if alpha >= 0.999 else {"alpha": round(alpha * 255)}
    spacing = call.get("spacing", 0)
    if spacing > 0:  # the canvas counts the gap after the last letter when aligning
        extra["spacing"] = spacing / size
        x -= spacing * {"start": 0, "center": 0.5, "end": 1}[align]
    if opts.get("upper"):
        extra["upper"] = True
    layout.add(type="text", font=opts.get("font", key), size=size * d, x=a * x + e + opts.get("dx", 0),
               base=d * call["base"] + f + opts.get("dy", 0), align=align, color=rgb, text=template, **extra)


def changed(a, b):
    return (np.abs(np.asarray(a, np.int16) - np.asarray(b, np.int16)).max(axis=2) > 3)


def regions(mask, cell=15):
    """Boxes (in pixels, multiples of 5) around the separate patches of a change mask."""
    side = SIZE // cell
    grid = mask.reshape(side, cell, side, cell).any(axis=(1, 3))
    seen, boxes = set(), []
    for start in zip(*np.nonzero(grid)):
        if start in seen:
            continue
        stack, cells = [start], []
        seen.add(start)
        while stack:
            r, c = stack.pop()
            cells.append((r, c))
            for n in ((r + i, c + j) for i in (-1, 0, 1) for j in (-1, 0, 1)):
                if 0 <= n[0] < side and 0 <= n[1] < side and grid[n] and n not in seen:
                    seen.add(n)
                    stack.append(n)
        rows, cols = zip(*cells)
        y0, y1, x0, x1 = min(rows) * cell, (max(rows) + 1) * cell, min(cols) * cell, (max(cols) + 1) * cell
        ys, xs = np.nonzero(mask[y0:y1, x0:x1])
        boxes.append(((x0 + xs.min()) // 5 * 5, (y0 + ys.min()) // 5 * 5,
                      min(SIZE, (x0 + xs.max()) // 5 * 5 + 5), min(SIZE, (y0 + ys.max()) // 5 * 5 + 5)))
    return [tuple(int(v) for v in b) for b in boxes]


def auto(module, title, script, js_name, live, needs=(), bars=(), loop=None, now=None, after=None,
         expose=None, before=None, fixed=None, draw=None, ambient=None, replace=None):
    """live: [(regex matching a whole drawn text, template, options)]. Options: align, color,
    font, dx, dy, when [(value, low, high)], blink.
    bars: [(LEVELS name, NOW overrides when full, NOW overrides when empty)].
    loop: (milliseconds, step) for animated faces.
    before / after(face, layout): add items under / over the live text.
    fixed: NOW overrides kept for every capture."""
    face = HtmlFace(module)
    scripts = [*needs, script]
    sample = {**NOW, **(fixed or {}), **(now or {})}
    patterns = [rule[0] for rule in live]
    draw = draw or f"{js_name}.draw(ctx, NOW);"

    at = []

    def shots(nows, skip=patterns, calls=False):
        out = []
        for i in range(0, len(nows), 60):  # in batches, so one page stays small
            out += capture(scripts, [{"js": draw, "now": n, "skip": skip, "at": at} for n in nows[i:i + 60]],
                           mono_files(), expose, calls=calls, replace=replace)
        return out

    (_, calls), = shots([sample], skip=[], calls=True)
    at += sorted({f"{math.floor(c['y'] + 0.5)}|{c['font']}" for c in calls
                  if any(re.fullmatch(p, c["s"]) for p in patterns)})
    empty = dict(sample)
    for _, _, low in bars:
        empty.update(low)
    background = shots([empty])[0]
    s = Layout()
    layers = []
    if loop:
        total, step = loop
        frames = shots([{**empty, "time": t, "frame": t // 500, "colon": t % 1000 < 500}
                        for t in range(0, total, step)])
        background = frames[0]
        moving = np.zeros((SIZE, SIZE), bool)
        for frame in frames[1:]:
            moving |= changed(frames[0], frame)
        for n, box in enumerate(regions(moving)):
            cut = []
            for frame in frames:
                full = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
                full.paste(frame.crop(box), box[:2])
                cut.append(full)
            layers.append(("anim", f"move{n}", cut, step))
    face.picture("art", background)
    s.image("art", 0, 0, GRID, GRID)
    for _, name, frames, step in layers:
        face.animation(s, name, frames, step)

    def patch(name, source, box, **item):
        face.picture(name, source.crop(box))
        x0, y0, x1, y1 = box
        s.image(name, x0 / K, y0 / K, (x1 - x0) / K, (y1 - y0) / K, **item)

    if not loop:
        off = shots([{**empty, "colon": False}])[0]
        for n, box in enumerate(regions(changed(background, off))):
            s.blink("off", lambda: patch(f"off{n}", off, box))
    for n, (level, full, low) in enumerate(bars):
        high = shots([{**empty, **full}])[0]
        found = regions(changed(background, high))
        if found:
            box = (min(b[0] for b in found), min(b[1] for b in found), max(b[2] for b in found),
                   max(b[3] for b in found))
            patch(f"bar{n}", high, box, grow=level)
    if before:
        before(face, s)

    clock = Layout()
    used = set()
    for call in calls:
        for index, (pattern, template, *rest) in enumerate(live):
            if not re.fullmatch(pattern, call["s"]):
                continue
            used.add(index)
            opts = rest[0] if rest else {}
            if template is None:  # left out of the picture and drawn by before / after
                break

            def emit_one(layout, text_, blink=opts.get("blink")):
                layout._blink = blink
                layout._when = list(opts.get("when", []))
                text_item(layout, call, text_, opts)
                layout._blink, layout._when = None, []

            if "{hr}" in template:  # 0 means "no reading"
                base_when = opts.get("when", [])
                opts = {**opts, "when": [*base_when, ("hr", 0, 0)]}
                emit_one(s, template.replace("{hr}", "--"))
                opts = {**opts, "when": [*base_when, ("hr", 1, 999)]}
            if "{temp}" in template:
                base_when = opts.get("when", [])
                opts = {**opts, "when": [*base_when, ("weather", 0, 0)]}
                emit_one(s, template.replace("{temp}", "--"))
                opts = {**opts, "when": [*base_when, ("weather", 1, 1)]}
            if "{commas}" in template:  # steps with a thousands separator
                base_when = opts.get("when", [])
                opts = {**opts, "when": [*base_when, ("steps", 0, 999)]}
                emit_one(s, template.replace("{commas}", "{steps}"))
                opts = {**opts, "when": [*base_when, ("steps", 1000, 10 ** 9)]}
                template = template.replace("{commas}", "{ks},{kr}")
            if "{H}:{MM}" in template:
                emit_one(s, template, "on")
                emit_one(s, template.replace("{H}:{MM}", "{H} {MM}"), "off")
            else:
                emit_one(s, template)
            if ("{H}" in template or "{MM}" in template or template == ":") and "alpha" not in s.items[-1]:
                if not opts.get("shadow"):
                    text_item(clock, call, template, {**opts, "color": "ffffff"})
            break
    missing = [live[i][0] for i in range(len(live)) if i not in used]
    if missing:
        raise ValueError(f"{module}: nothing drawn matches {missing}; drawn: {[c['s'] for c in calls]}")
    if after:
        after(face, s)
    if not clock.items:
        clock.write("sans400", "{H}:{MM}", GRID / 2, 180, 72, "ffffff", align="center")
    if ambient:
        clock = Layout()
        ambient(face, s, clock)
    face.emit(title, s, clock)
    return face
