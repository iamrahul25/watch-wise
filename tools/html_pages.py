"""Faces converted with tools/html_auto.py: which drawn texts are live, and what levels grow."""

from gen_html_faces import measure
from html_auto import auto

COLON = (":", ":", {"blink": "on"})
HOUR, MINUTE = ("10", "{H}"), ("08", "{MM}")
STEP_BAR = ("pct", {"steps": 15000}, {"steps": 0})
BATTERY_BAR = ("battery", {"battery": 100}, {"battery": 0})
GOAL = r"(83|0|100)%"
STEPS = r"12480|0|15000"
BATTERY = r"(78)%"


def blue_screen():
    left = {"align": "center"}  # the round face centres each line
    auto("bluescreen", "Blue Screen", "blue-screen.js", "BlueScreenFace", [
        HOUR, COLON, MINUTE,
        ("Sat", "{DAY}"), ("28 Nov", "{dd} {MON}"),
        (r"Steps: (12480)", "Steps: {steps}"),
        ("Heart rate: 72 bpm", "Heart rate: {hr} bpm"),
        ("Battery: 78%", "Battery: {battery}%"),
        ("Stop code: MORE_STEPS", "Stop code: MORE_STEPS", {**left, "when": [("pct", 0, 99)]}),
    ], after=goal_reached)


def goal_reached(face, s):
    s.between("pct", 100, 10 ** 9, lambda: s.write("sans400", "Stop code: GOAL_REACHED", 180, 328, 14, "cfe5fb",
                                                    align="center"))


def windows_xp():
    end, centre = {"align": "end"}, {"align": "center"}
    auto("windowsxp", "Windows XP", "windows-xp.js", "WindowsXpFace", [
        HOUR, COLON, MINUTE,
        ("Sat, 28 Nov", "{DAY}, {dd} {MON}", centre),
        (STEPS, "{steps}", end), ("72 bpm", "{hr} bpm", end), (BATTERY, "{battery}%", end),
        (GOAL, "{pct}%", end),
        ("10:08", "{H}:{MM}", centre),
    ], bars=[STEP_BAR])


def windows_7():
    end, centre = {"align": "end"}, {"align": "center"}
    auto("windows7", "Windows 7", "windows-7.js", "Windows7Face", [
        HOUR, COLON, MINUTE,
        ("Sat, 28 Nov", "{DAY}, {dd} {MON}", centre),
        (STEPS, "{steps}", end), ("72 bpm", "{hr} bpm", end), (BATTERY, "{battery}%", end),
        (GOAL, "{pct}%", end),
        ("10:08", "{H}:{MM}", centre), ("Sat 28 Nov", "{DAY} {dd} {MON}", centre),
    ], bars=[STEP_BAR])


def windows_8():
    auto("windows8", "Windows 8", "windows-8.js", "Windows8Face", [
        HOUR, COLON, MINUTE,
        ("28", "{dd}"), ("Sat", "{DAY}"), ("Nov", "{MON}"),
        (STEPS, "{steps}"), (GOAL, "{pct}%"), ("72", "{hr}"), (BATTERY, "{battery}%"),
    ], bars=[STEP_BAR, BATTERY_BAR])


def follow(s, name, key, value, x, y, size, colour, shortest_x, cell, sample):
    """Text that sits right after a left-aligned changing value, moved with its length."""
    def line(digits):
        s.write(key, value, x + (digits - sample) * cell, y, size, colour)

    s.each_length(name, line)


def simple():
    auto("simple", "Simple", "simple.js", "SimpleFace", [
        ("20°", "{temp}°"), ("78%", "{battery}%"), ("10:08", "{H}:{MM}"), ("72", "{hr}"),
        ("12,480", "{commas}"),
    ], bars=[BATTERY_BAR])


def chat_readings(face, s):
    """"72 bpm  ·  78% battery": each part follows the length of the readings before it."""
    digit = measure("sans400", "0", 16)

    def row(hr, shift):
        def battery(digits):
            s.write("sans400", "{battery}%", 183 + shift, 254, 16, "10a37f")
            s.write("sans400", "battery", 216 + shift + (digits - 2) * digit, 254, 16, "a6a6a6")

        s.write("sans400", hr + " bpm  ·", 109, 254, 16, "a6a6a6")
        s.each_length("battery", battery)

    s.no_reading(lambda: row("--", measure("sans400", "--", 16) - 2 * digit))
    s.between("hr", 1, 99, lambda: row("{hr}", 0))
    s.between("hr", 100, 999, lambda: row("{hr}", digit))


def chatgpt():
    centre = {"align": "center"}
    auto("chatgpt", "ChatGPT", "chatgpt.js", "ChatGptFace", [
        HOUR, COLON, MINUTE,
        (r"It's Saturday, 28 Nov\.", "It's {DAYF}, {d} {MON}.", centre),
        ("12480 steps", "{steps} steps"),
        (r"(83|0|100)% of your goal\.", "{pct}% of your goal.", centre),
        (r"72 bpm  ·  ", None), ("78% ", None), ("battery", None),
    ], after=chat_readings)


def vs_code():
    def semicolons(face, s):
        cell = measure("mono", "0", 18)
        follow(s, "steps", "mono", ";", 244, 174, 18, "d4d4d4", 0, cell, 5)
        follow(s, "hr", "mono", ";", 214, 197, 18, "d4d4d4", 0, cell, 2)
        follow(s, "hr", "mono", " // bpm", 224, 197, 18, "6a9955", 0, cell, 2)
        s.no_reading(lambda: s.write("mono", ";", 214, 197, 18, "d4d4d4"))
        s.no_reading(lambda: s.write("mono", " // bpm", 224, 197, 18, "6a9955"))
        follow(s, "battery", "mono", ";", 264, 220, 18, "d4d4d4", 0, cell, 2)

    auto("vscode", "VS Code", "vs-code.js", "VsCodeFace", [
        ("// Sat 28 Nov", "// {DAY} {dd} {MON}"), ('"10:08"', '"{H}:{MM}"'),
        ("12480", "{steps}"), ("72", "{hr}"), ('"78%"', '"{battery}%"'),
        (r"(83|0|100)% done", "{pct}% done"), ("Ln 10, Col 08", "Ln {H}, Col {MM}"),
        (";", None), (" // bpm", None),
    ], bars=[STEP_BAR], after=semicolons)


FACES = {"simple": simple, "chatgpt": chatgpt, "vscode": vs_code, "bluescreen": blue_screen, "windowsxp": windows_xp, "windows7": windows_7, "windows8": windows_8}
ORIGINALS = {
    "simple": ("simple", "SimpleFace", []),
    "chatgpt": ("chatgpt", "ChatGptFace", []),
    "vscode": ("vs-code", "VsCodeFace", []),
    "bluescreen": ("blue-screen", "BlueScreenFace", []),
    "windowsxp": ("windows-xp", "WindowsXpFace", []),
    "windows7": ("windows-7", "Windows7Face", []),
    "windows8": ("windows-8", "Windows8Face", []),
}
