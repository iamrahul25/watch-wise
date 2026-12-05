"""Pictures made of shapes (tools/html_vector.py), written as Watch Face Format XML.

A picture becomes a Group the size of its box, turned and faded like the PartImage it
replaces, holding PartDraws of its shapes with any text and photos between them in drawing
order. Animations become one such group per frame, chosen by the clock.
"""

import json
import math

import gen_watchfaces as g
import html_vector
from gen_more_faces import picture
from gen_watchfaces import indent
from html_vector import draw_xml, hex_argb, max_alpha, moved, simplify_lines

_ids = iter(range(10 ** 9))


def box(x, y, w, h):
    """Whole-pixel box around (x, y, w, h)."""
    gx, gy = math.floor(x + 1e-6), math.floor(y + 1e-6)
    return gx, gy, max(1, math.ceil(x + w - 1e-6) - gx), max(1, math.ceil(y + h - 1e-6) - gy)


def vector_group(face, v, x, y, w, h, angle=None, alpha=255, extra=""):
    gx, gy, gw, gh = box(x, y, w, h)
    k = w / v.w if v.w else 1.0
    dx, dy = (x - gx) / k, (y - gy) / k
    turn = f'\n  <Transform target="angle" value="{g.escape(angle)}"/>' if angle else ""
    body = shapes_xml(face, v.shapes, k, dx, dy, gw, gh)
    return (f'<Group name="art_{next(_ids)}" x="{gx}" y="{gy}" width="{gw}" height="{gh}" pivotX="0.5" '
            f'pivotY="0.5" alpha="{alpha}">{turn}{extra}\n{indent(body, 2)}\n</Group>')


def shapes_xml(face, shapes, k, dx, dy, gw, gh):
    """Shapes as PartDraws, with text and photos between them in drawing order."""
    parts, run = [], []

    def flush():
        if run:
            parts.append(f'<PartDraw x="0" y="0" width="{gw}" height="{gh}">\n' + "\n".join(run) + "\n</PartDraw>")
            run.clear()

    faint = html_vector.WATCH_FAINT
    for s in simplify_lines([moved(s, dx, dy) for s in shapes
                             if s["k"] in ("text", "img") or not faint or max_alpha(s["p"]) > faint]):
        if s["k"] == "text":
            flush()
            parts.append(face.text_xml(s, k))
        elif s["k"] == "img":
            flush()
            name = face.photo(s)
            parts.append(picture(name, s["x"] * k, s["y"] * k, s["w"] * k, s["h"] * k,
                                 alpha=round(255 * s.get("a", 1))))
        else:
            run.append(draw_xml(s, k))
    flush()
    return "\n".join(parts)


def text_item(s, k, grid_k):
    """A text shape as a generator text item (prototype units)."""
    c = s["p"]["c"]
    item = {"type": "text", "font": s["font"], "size": s["size"] * k / grid_k, "x": s["x"] * k / grid_k,
            "base": s["base"] * k / grid_k, "align": s["align"], "color": hex_argb(c)[3:].lower(),
            "text": s["s"].replace("{", "(").replace("}", ")")}
    if c[3] < 0.996:
        item["alpha"] = round(c[3] * 255)
    if s.get("spacing"):
        item["spacing"] = s["spacing"]
    return item


def vector_animation(face, frames, x, y, w, h, ms):
    """Frames of shapes, one shown at a time by the clock."""
    frames, ms = frames[::html_vector.STRIDE], ms * html_vector.STRIDE
    gx, gy, gw, gh = box(x, y, w, h)
    k = w / frames[0].w
    dx, dy = (x - gx) / k, (y - gy) / k
    index = f"(floor([SECOND_MILLISECOND] * {1000 / ms:.4f}) % {len(frames)})"
    groups = {}  # identical frames are written once
    for n, f in enumerate(frames):
        key = json.dumps(f.shapes, sort_keys=True)
        groups.setdefault(key, (f, []))[1].append(n)
    uid = next(_ids)
    exprs, compares = [], []
    for j, (f, ns) in enumerate(groups.values()):
        if not f.shapes:
            continue
        test = " || ".join(f"{index} == {n}" for n in ns)
        exprs.append(f'<Expression name="f{uid}_{j}"><![CDATA[{test}]]></Expression>')
        body = shapes_xml(face, f.shapes, k, dx, dy, gw, gh)
        compares.append(f'<Compare expression="f{uid}_{j}">\n{indent(body, 2)}\n</Compare>')
    if not compares:
        return ""
    return (f'<Group name="anim_{uid}" x="{gx}" y="{gy}" width="{gw}" height="{gh}">\n  <Condition>\n'
            f'    <Expressions>{"".join(exprs)}</Expressions>\n{indent(chr(10).join(compares), 4)}\n'
            f'  </Condition>\n</Group>')
