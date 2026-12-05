"""Draws parts of the HTML prototypes (tools/html_faces) in headless Chrome. Every picture
comes back with a recording of the canvas calls behind it (tools/html_record.js), which
tools/html_vector.py turns into shapes the watch draws itself. The prototypes' system fonts are replaced by the
free fonts the faces ship with, so captures match the live text on the watch.
"""

import base64
import http.server
import io
import json
import os
import subprocess
import tempfile
import threading

from PIL import Image

from html_vector import attach

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCES = os.path.join(ROOT, "tools", "html_faces")
SANS_FILE = os.path.join(ROOT, "shared", "src", "main", "assets", "fonts", "roboto.ttf")
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
SANS_NAMES = ["Segoe UI", "Inter", "Roboto", "SF Pro Display", "SF Pro Text", "Tahoma", "Verdana",
              "Trebuchet MS", "Calibri", "Arial", "Helvetica Neue", "Helvetica", "Bahnschrift", "DIN Alternate",
              "DIN 2014", "Arial Narrow", "Arial Black"]
MONO_NAMES = ["SF Mono", "Menlo", "Consolas", "DejaVu Sans Mono", "JetBrains Mono", "IBM Plex Mono",
              "Courier New"]

# The sample reading every preview shows: Saturday 28 November 2026, 10:08:32.
NOW = dict(circle=True, hours="10", minutes="08", seconds="32", day="Sat", yesterday="Fri", dd="28", mm="11",
           year=2026, month="Nov", colon=True, frame=0, time=0, steps=12480, stepGoal=15000,
           yesterdaySteps=10790, weekSteps=[8240, 9610, 7310, 12100, 9480, 10790], heartRate=72, heartLow=58,
           heartHigh=112, battery=78)

PAGE = r"""<!doctype html><meta charset="utf-8"><style>%(fonts)s</style><body>
<script>
const SIZE = 360;
// Pictures the prototypes load themselves are waited for.
const LOADS = [], NativeImage = window.Image;
window.Image = function () {
  const img = new NativeImage();
  LOADS.push(new Promise((done) => { img.addEventListener("load", done); img.addEventListener("error", done); }));
  return img;
};
const caloriesFor = (s) => Math.round(s * 0.04), kilometresFor = (s) => (s * 0.00076).toFixed(1);
</script>
%(scripts)s
<script>
const JOBS = %(jobs)s;
(async () => {
  await Promise.all([...document.fonts].map((f) => f.load()));
  await Promise.all(LOADS);
  const out = [];
  for (const job of JOBS) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 450;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(1.25, 0, 0, 1.25, 0, 0);
    const fill = ctx.fillText.bind(ctx);
    const skip = (job.skip || []).map((p) => new RegExp("^(?:" + p + ")$"));
    const calls = [];
    ctx.fillText = (s, x, y, ...rest) => {
      const m = ctx.getTransform(), now = ctx.measureText(String(s)), keep = ctx.textBaseline;
      ctx.textBaseline = "alphabetic";
      const flat = ctx.measureText(String(s));
      ctx.textBaseline = keep;
      calls.push({ s: String(s), x, y, base: y + now.actualBoundingBoxDescent - flat.actualBoundingBoxDescent,
        align: ctx.textAlign, font: ctx.font, width: now.width, alpha: ctx.globalAlpha, spacing: parseFloat(ctx.letterSpacing) || 0,
        fill: typeof ctx.fillStyle === "string" ? ctx.fillStyle : null,
        m: [m.a / 1.25, m.b / 1.25, m.c / 1.25, m.d / 1.25, m.e / 1.25, m.f / 1.25] });
      // Also left out: other readings drawn where a skipped one was (same line and font).
      const moved = /\d/.test(String(s)) && (job.at || []).includes(Math.round(y) + "|" + ctx.font);
      if (!moved && !skip.some((p) => p.test(String(s)))) fill(s, x, y, ...rest);
    };
    ctx.save();
    new Function("ctx", "NOW", job.js)(ctx, job.now);
    ctx.restore();
    const r = REC_OF(ctx);
    out.push({ png: canvas.toDataURL("image/png"), calls, rec: { ops: r.ops, clips: r.clips } });
  }
  await fetch("/done", { method: "POST", body: JSON.stringify({ shots: out, snaps: REC_SNAPS }) });
})().catch((e) => fetch("/done", { method: "POST", body: JSON.stringify({ error: String(e.stack || e) }) }));
</script>"""


SERIF_NAMES = ["Georgia", "Times New Roman", "Cambria"]
SERIFS = [("/serif_b.ttf", "notoserif_bold.ttf", "normal", 700),
          ("/serif_i.ttf", "notoserif_italic.ttf", "italic", 400),
          ("/serif_bi.ttf", "notoserif_bolditalic.ttf", "italic", 700)]


def font_css(mono):
    """mono: (regular mono ttf, bold mono ttf), or None to leave the system fonts alone."""
    if not mono:
        return ""
    rules = [f'@font-face {{ font-family: "{n}"; src: url("/sans.ttf"); font-weight: 100 900; }}'
             for n in SANS_NAMES]
    for name in MONO_NAMES:
        rules.append(f'@font-face {{ font-family: "{name}"; src: url("/mono.ttf"); font-weight: 100 500; }}')
        rules.append(f'@font-face {{ font-family: "{name}"; src: url("/monob.ttf"); font-weight: 600 900; }}')
    rules += [f'@font-face {{ font-family: "{n}"; src: url("{url}"); font-style: {style}; font-weight: {weight}; }}'
              for n in SERIF_NAMES for url, _, style, weight in SERIFS]
    return "\n".join(rules)


def capture(scripts, jobs, mono=None, expose=None, calls=False, replace=None):
    """Runs each job {js, now, skip} and returns one 450 x 450 RGBA image per job (with
    calls=True, (image, fillText calls) pairs). skip: regexes; texts one matches whole are left out.

    js gets `ctx` (already scaled from the 360 grid) and `NOW`.
    expose: {script: (anchor, names)} adds those names (and setCtx) to
    the object the script's face returns.
    """
    files = {}
    for script in scripts:
        with open(os.path.join(SOURCES, script), encoding="utf-8") as f:
            code = f.read()
        if expose and script in expose:
            anchor, names = expose[script]
            code = code.replace(anchor, anchor + " setCtx: (c) => { ctx = c; }, " + ", ".join(names) + ",", 1)
        for old, new in (replace or {}).get(script, []):
            assert old in code, (script, old)
            code = code.replace(old, new, 1)
        files["/" + script] = code.encode("utf-8")
    with open(os.path.join(ROOT, "tools", "html_record.js"), "rb") as f:
        files["/html_record.js"] = f.read()
    files["/"] = (PAGE % {
        "fonts": font_css(mono),
        "scripts": "\n".join(f'<script src="/{s}"></script>' for s in ["html_record.js", *scripts]),
        "jobs": json.dumps(jobs),
    }).encode("utf-8")
    if mono:
        for url, path in zip(("/mono.ttf", "/monob.ttf", "/sans.ttf"), (*mono, SANS_FILE)):
            with open(path, "rb") as f:
                files[url] = f.read()
        for url, file, _, _ in SERIFS:
            with open(os.path.join(os.path.dirname(SANS_FILE), file), "rb") as f:
                files[url] = f.read()
    result, done = [], threading.Event()

    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            body = files.get(self.path)
            if body is None:  # pictures the prototypes load, e.g. lofi/base.jpg
                path = os.path.normpath(os.path.join(SOURCES, self.path.split("?")[0].lstrip("/")))
                if path.startswith(SOURCES + os.sep) and os.path.isfile(path):
                    with open(path, "rb") as f:
                        body = f.read()
            self.send_response(200 if body is not None else 404)
            kind = "application/octet-stream"
            if self.path == "/":
                kind = "text/html; charset=utf-8"
            elif self.path.endswith(".js"):
                kind = "text/javascript; charset=utf-8"
            self.send_header("Content-Type", kind)
            self.end_headers()
            self.wfile.write(body or b"")

        def do_POST(self):
            result.append(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
            self.send_response(200)
            self.end_headers()
            done.set()

    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
        chrome = subprocess.Popen(
            [CHROME, "--headless=new", "--disable-gpu", "--no-first-run", f"--user-data-dir={profile}",
             "--remote-debugging-port=0", f"http://127.0.0.1:{server.server_port}/"],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            if not done.wait(240):
                raise RuntimeError("Chrome did not finish drawing")
        finally:
            chrome.kill()
            chrome.wait()
            server.shutdown()
    if "error" in result[0]:
        raise RuntimeError(result[0]["error"])
    shots, snaps = result[0]["shots"], result[0]["snaps"]
    # Each picture also carries what was drawn, as shapes (tools/html_vector.py).
    images = [attach(Image.open(io.BytesIO(base64.b64decode(r["png"].split(",", 1)[1]))).convert("RGBA"), r["rec"], snaps)
              for r in shots]
    return [(img, r["calls"]) for img, r in zip(images, shots)] if calls else images
