"""Puts each original HTML face (left, drawn by Chrome with the system fonts) beside the
generated preview (right), at the same sample reading.

Run:  python tools/compare_html_faces.py <output folder> [face ...]
"""

import datetime
import os
import sys

from PIL import Image, ImageDraw

from gen_html_faces import ACCENTS, FACES, ROOT
from html_capture import NOW, SOURCES, capture


SAMPLE_TIME = int(datetime.datetime(2026, 11, 28, 10, 8, 32).timestamp() * 1000)


def originals():
    """face module -> (scripts, JavaScript name), from the module name and the sources."""
    names = {
        "turboc": ("turbo-c", "TurboCFace", ["font.js"]),
        "bios": ("bios", "BiosFace", ["font.js"]),
        "claude": ("claude", "ClaudeFace", ["mascot.js"]),
        "claudedetail": ("claude-detail", "ClaudeDetailFace", ["mascot.js"]),
        "claudebuddy": ("claude-buddy", "ClaudeBuddyFace", []),
    }
    try:
        import html_analog
        import html_arcade
        import html_cozy
        import html_movements
        import html_scenes
        import html_lcd
        import html_motion
        import html_pixel
        import html_pages
        names.update(html_pages.ORIGINALS)
        names.update(html_analog.ORIGINALS)
        names.update(html_motion.ORIGINALS)
        names.update(html_pixel.ORIGINALS)
        names.update(html_lcd.ORIGINALS)
        names.update(html_arcade.ORIGINALS)
        names.update(html_scenes.ORIGINALS)
        names.update(html_movements.ORIGINALS)
        names.update(html_cozy.ORIGINALS)
    except ImportError:
        pass
    return {face: ([*needs, script + ".js"], js) for face, (script, js, needs) in names.items()}


def round_on_black(img):
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).ellipse([0, 0, 449, 449], fill=255)
    out = Image.new("RGBA", img.size, "black")
    out.alpha_composite(img)
    return Image.composite(out, Image.new("RGBA", img.size, "black"), mask).convert("RGB")


def main(folder, faces):
    os.makedirs(folder, exist_ok=True)
    known = originals()
    for face in faces:
        scripts, name = known[face]
        original = capture(scripts, [{"js": f"{name}.draw(ctx, NOW);", "now": {**NOW, "time": SAMPLE_TIME}}])[0]
        preview = Image.open(os.path.join(ROOT, "watchfaces", face, "src", ACCENTS[0][0], "res",
                                          "drawable-nodpi", "preview.png")).convert("RGBA")
        pair = Image.new("RGB", (920, 450), "#ff00ff")
        pair.paste(round_on_black(original), (0, 0))
        pair.paste(round_on_black(preview), (470, 0))
        path = os.path.join(folder, f"{face}_compare.png")
        pair.save(path)
        print(path)


if __name__ == "__main__":
    main(os.path.abspath(sys.argv[1]), sys.argv[2:] or list(FACES))
