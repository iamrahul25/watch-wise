"""Checks the shapes made from a prototype against the prototype's own drawing.

Run: python tools/compare_vectors.py [face.js:FaceObject ...]
Writes build/compare_vectors/<face>.png (prototype | shapes | difference) and prints how far
apart they are (mean difference per pixel, 0..255) and how many shapes it took.
"""

import collections
import json
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import gen_html_faces as gh  # noqa: E402  (fonts)
from html_capture import NOW, ROOT, capture  # noqa: E402
from html_vector import ROW  # noqa: E402

REPLAY = open(os.path.join(ROOT, "tools", "html_replay.js"), encoding="utf-8").read()
OUT = os.path.join(ROOT, "build", "compare_vectors")

DEFAULT = ["bios.js:BiosFace", "windows-xp.js:WindowsXpFace", "nixie.js:NixieFace", "mechanical.js:MechanicalFace",
           "chatgpt.js:ChatGptFace", "dot-matrix.js:DotMatrixFace"]


def compare(script, name):
    scripts = ["font.js", "mascot.js", "world-map.js", script]
    original, = capture(scripts, [{"js": f"{name}.draw(ctx, NOW);", "now": NOW}], gh.mono_files())
    shapes = original.info["vec"].shapes
    js = REPLAY + f"\nREPLAY(ctx, {json.dumps(shapes)}, {ROW});"
    replay, = capture(["font.js"], [{"js": js, "now": NOW}], gh.mono_files())
    a, b = np.asarray(original, np.int16), np.asarray(replay, np.int16)
    # Compare as seen on black.
    fa = a[..., :3] * a[..., 3:] / 255
    fb = b[..., :3] * b[..., 3:] / 255
    yy, xx = np.mgrid[0:450, 0:450]
    screen = (xx + 0.5 - 225) ** 2 + (yy + 0.5 - 225) ** 2 <= 224 ** 2  # the round watch shows only this
    fa[~screen] = fb[~screen] = 0
    diff = np.abs(fa - fb).mean(axis=2)
    sheet = Image.new("RGB", (450 * 3, 450))
    sheet.paste(Image.fromarray(fa.astype("uint8")), (0, 0))
    sheet.paste(Image.fromarray(fb.astype("uint8")), (450, 0))
    sheet.paste(Image.fromarray(np.clip(diff * 4, 0, 255).astype("uint8")).convert("RGB"), (900, 0))
    os.makedirs(OUT, exist_ok=True)
    sheet.save(os.path.join(OUT, script.replace(".js", ".png")))
    kinds = collections.Counter(s["k"] for s in shapes)
    boxes = sum(len(s["boxes"]) for s in shapes if s["k"] == "bars")
    total = sum(n for k, n in kinds.items() if k != "bars") + boxes
    print(f"{script:22} diff {diff[screen].mean():5.2f}  elements {total:6}  {dict(kinds)}  bar boxes {boxes}")


if __name__ == "__main__":
    for arg in sys.argv[1:] or DEFAULT:
        compare(*arg.split(":"))
