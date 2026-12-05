"""Lists a generated HTML face everywhere the project names its faces.

Run:  python tools/register_html_face.py <faces.json>
faces.json: [{"module", "name" (enum), "title", "tagline", "category", "about", "readings": [], "sensors": bool}]
"""

import json
import sys


def edit(path, anchor, text, before=True):
    s = open(path, encoding="utf-8", newline="").read()
    crlf = "\r\n" in s
    s = s.replace("\r\n", "\n")
    assert anchor in s, (path, anchor)
    s = s.replace(anchor, text + anchor if before else anchor + text, 1)
    if crlf:
        s = s.replace("\n", "\r\n")
    open(path, "w", encoding="utf-8", newline="").write(s)


def snake(name):
    return name.lower()


def register(face):
    module, name = face["module"], face["name"]
    faces = "shared/src/main/java/com/nightwise/watchwise/faces/WatchFaces.kt"
    if f'pushName = "{module}"' in open(faces, encoding="utf-8").read():
        return
    edit(faces, "    ;\n\n    fun createPainter", f"""    {name}(
        id = "{snake(name)}",
        pushName = "{module}",
        title = "{face['title']}",
        tagline = "{face['tagline']}",
        category = FaceCategory.{face['category']},
        // One look, as designed.
        accents = listOf(accent("classic", 0x55FFFF)),
        usesSensors = {str(face['sensors']).lower()},
        animated = true,
    ),
""")
    edit(faces, " -> HtmlFacePainter(assets, pushName)", f", {name}")
    screen = "mobile/src/main/java/com/nightwise/watchwise/mobile/ui/DetailScreen.kt"
    edit(screen, "    }\n\nprivate val WatchFace.readings", f"        WatchFace.{name} -> {json.dumps(face['about'])}\n")
    readings = ", ".join(json.dumps(r) for r in face["readings"])
    edit(screen, "    }\n\n/** Readable text", f"        WatchFace.{name} -> listOf({readings})\n")
    edit("settings.gradle.kts", '":watchfaces:bios"', f', ":watchfaces:{module}"', before=False)
    edit("app/build.gradle.kts", '    "bios" to listOf("classic"),\n', f'    "{module}" to listOf("classic"),\n', before=False)
    edit("app.py", '    "bios": ("BIOS Setup", ["classic"]),\n', f'    "{module}": ("{face["title"]}", ["classic"]),\n', before=False)


if __name__ == "__main__":
    with open(sys.argv[1], encoding="utf-8") as f:
        for entry in json.load(f):
            register(entry)
