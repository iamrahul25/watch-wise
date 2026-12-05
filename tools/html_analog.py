"""The dial faces (timewise.js, dusk.js): the dial and hands are the prototypes' own pictures."""

import json

from PIL import Image

from gen_html_faces import GRID, K, SIZE, HtmlFace, Layout, capture, mono_files
from html_auto import auto, changed, regions
from html_capture import NOW


def shots(script, jobs, expose):
    return capture([script], [{"js": js, "now": {**NOW, **now}} for js, now in jobs], mono_files(), expose)


def timewise(module, title, js_name):
    expose = {"timewise.js": ("return { id, name,", ["caseAndDial", "contours", "markers", "brand", "battery",
                                                     "dayDate", "hand", "secondsHand", "hub"])}
    f = js_name
    set_up = f"{f}.setCtx(ctx); "
    dial = (set_up + f"{f}.caseAndDial(); {f}.contours(); {f}.markers(); {f}.brand(); "
            f"{f}.battery(NOW.battery); {f}.dayDate(NOW);")
    # The two palettes' hand arguments are the prototype's: length, width, where the lume starts.
    layers = shots("timewise.js", [
        (set_up + f"{f}.hand(0, 84, 11, 30);", {}),
        (set_up + f"{f}.hand(0, 130, 9, 34);", {}),
        (set_up + f"{f}.secondsHand(0);", {}),
        (set_up + f"{f}.hub();", {}),
    ], expose)

    def hands(face, s):
        for name, img in zip(("hand_hour", "hand_minute", "hand_second", "hub"), layers):
            face.picture(name, img)
        # The battery's four cells, one picture per number lit.
        levels = [0, 25, 50, 75, 100]
        cells = shots("timewise.js", [(dial, {"battery": v}) for v in levels], expose)
        icon = (round(93 * K), round(158 * K), round(120 * K), round(174 * K))
        for count, (level, img) in enumerate(zip(levels, cells)):
            face.picture(f"cells{count}", img.crop(icon))
            low, high = (0, 0) if count == 0 else (level - 24, level)
            s.between("battery", low, high, lambda: s.image(f"cells{count}", icon[0] / K, icon[1] / K,
                                                          (icon[2] - icon[0]) / K, (icon[3] - icon[1]) / K))
        s.hand("hand_hour", "hour")
        s.hand("hand_minute", "minute")
        s.hand("hand_second", "second")
        s.image("hub", 0, 0, GRID, GRID)

    def ambient(face, s, a):
        a.add(type="image", src="art", x=0, y=0, w=GRID, h=GRID, alpha=90)
        a.hand("hand_hour", "hour")
        a.hand("hand_minute", "minute")

    auto(module, title, "timewise.js", js_name, [
        (r"78%", "{battery}%"), ("SAT", "{DAY}", {"upper": True}), ("28", "{d}"),
    ], expose=expose, draw=dial, after=hands, ambient=ambient)


def dusk():
    face = HtmlFace("dusk")
    expose = {"dusk.js": ('return { id: "dusk",', ["dial", "numerals", "minuteHand", "pin", "onDark"])}
    f = "DuskFace"
    set_up = f"{f}.setCtx(ctx); "
    # White numerals are those far enough behind the hour edge: find which, by minute of 12 hours.
    jobs = [(set_up + f"{f}.dial(0);", {}), (set_up + f"{f}.minuteHand(0);", {}), (set_up + f"{f}.pin();", {})]
    for n in range(1, 13):
        for white in (False, True):
            # The edge a quarter turn past (pale) or just short (dark) of this numeral.
            edge = (n / 12 + (0.08 if white else -0.25)) % 1
            only = (f"const fill = ctx.fillText.bind(ctx); ctx.fillText = (s, x, y) => "
                    f"{{ if (s === '{n}') fill(s, x, y); }}; ")
            jobs.append((set_up + only + f"{f}.numerals({edge});", {}))
    ask = (set_up + "const found = []; for (let m = 0; m < 720; m++) "
           f"found.push({f}.onDark(NOW.n / 12, m / 720) ? 1 : 0); ctx.fillStyle = '#fff';"
           "found.forEach((v, m) => { if (v) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillRect(m % 400, "
           "Math.floor(m / 400), 1, 1); } });")
    jobs += [(ask, {"n": n}) for n in range(1, 13)]
    images = shots("dusk.js", jobs, expose)
    face.picture("shade", images[0])
    face.picture("hand_minute", images[1])
    face.picture("pin", images[2])
    s = Layout()
    s.hand("shade", "hour")
    for n in range(1, 13):
        white = images[-13 + n].getchannel("A")
        flags = [white.getpixel((m % 400, m // 400)) > 128 for m in range(720)]
        for k, wanted in enumerate((False, True)):
            img = images[3 + (n - 1) * 2 + k]
            box = img.getchannel("A").getbbox()
            box = (box[0] // 5 * 5, box[1] // 5 * 5, min(SIZE, box[2] // 5 * 5 + 5), min(SIZE, box[3] // 5 * 5 + 5))
            name = f"n{n}_{'light' if wanted else 'dark'}"
            face.picture(name, img.crop(box))
            start = None
            for m in range(721):
                inside = m < 720 and flags[m] == wanted
                if inside and start is None:
                    start = m
                elif not inside and start is not None:
                    s.between("h12m", start, m - 1, lambda: s.image(
                        name, box[0] / K, box[1] / K, (box[2] - box[0]) / K, (box[3] - box[1]) / K))
                    start = None
    s.hand("hand_minute", "minute")
    s.image("pin", 0, 0, GRID, GRID)
    a = Layout()
    a.hand("shade", "hour", alpha=90)
    a.hand("hand_minute", "minute")
    face.emit("Dusk", s, a)


FACES = {
    "timewise": lambda: timewise("timewise", "Timewise", "TimewiseFace"),
    "timewisedark": lambda: timewise("timewisedark", "Timewise Dark", "TimewiseDarkFace"),
    "dusk": dusk,
}
ORIGINALS = {
    "timewise": ("timewise", "TimewiseFace", []),
    "timewisedark": ("timewise", "TimewiseDarkFace", []),
    "dusk": ("dusk", "DuskFace", []),
}
