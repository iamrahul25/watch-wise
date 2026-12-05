// Signal watch face: one orange dot per element on plain paper, line icons and
// small letterspaced mono labels. The orange dot on the line under the time
// sweeps through the seconds; the icons below show steps, heart rate and battery.
// makeSignalFace draws it in any palette: Signal is warm off-white, Signal Dark
// is the same face on near-black.
function makeSignalFace(id, name, C) {
  const MONO = '"JetBrains Mono", "IBM Plex Mono", Consolas, "Courier New", monospace';
  const SANS = '"Inter", "Helvetica Neue", "Segoe UI", Arial, sans-serif';
  const TAU = Math.PI * 2;

  let ctx;

  function setFont(size, weight, family, spacing = 0) {
    ctx.font = `${weight} ${size}px ${family}`;
    if ("letterSpacing" in ctx) ctx.letterSpacing = `${spacing}px`;
  }

  // Draws runs of [text, colour] side by side, centred on x as one line.
  function label(parts, x, y, size = 10, spacing = 2) {
    setFont(size, 700, MONO, spacing);
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    const widths = parts.map(([value]) => ctx.measureText(value).width);
    // letterSpacing adds a trailing gap after the last letter; trim it so the line centres.
    let left = x - (widths.reduce((a, b) => a + b, 0) - spacing) / 2;
    parts.forEach(([value, colour], i) => {
      ctx.fillStyle = colour;
      ctx.fillText(value, left, y);
      left += widths[i];
    });
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  }

  function dot(x, y, r = 4) {
    ctx.fillStyle = C.orange;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }

  function stroke(colour, width) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.lineCap = "square";
    ctx.lineJoin = "miter";
  }

  /* ---------- motion helpers ---------- */

  // With reduced motion the icons are drawn in their resting pose.
  const stillQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const bump = (d, width) => Math.exp(-((d / width) ** 2)); // a soft spike centred on d = 0

  function line(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  /* ---------- icons ---------- */

  // A staircase. The dot hops up from the ground one step at a time until it
  // reaches the step for today's progress, rests, then fades and starts again.
  // Each step it lands on flashes briefly.
  function stairs(x, y, steps, goal, time) {
    const n = 4, w = 9, h = 7;
    const x0 = x - (n * w) / 2, y0 = y + (n * h) / 2;
    const reached = Math.min(n - 1, Math.floor((steps / goal) * n));

    const HOP = 330, REST = 1500;
    const cycle = (reached + 1) * HOP + REST;
    const t = stillQuery.matches ? cycle - 1 : time % cycle;
    const hop = Math.min(reached + 1, t / HOP); // 0 → on the ground, reached + 1 → on top

    // Positions the dot can stand on: index 0 is the ground, 1..n the steps.
    const spot = (i) =>
      i === 0 ? [x0 - 6, y0 - 5] : [x0 + (i - 1) * w + w / 2, y0 - i * h - 5];

    // Fading lead-in at the bottom, like a line coming from further away.
    const fade = ctx.createLinearGradient(x0 - 12, 0, x0, 0);
    fade.addColorStop(0, C.inkClear);
    fade.addColorStop(1, C.ink);
    stroke(fade, 2.5);
    line(x0 - 12, y0, x0, y0);

    for (let i = 0; i < n; i++) {
      // The tread flashes as the dot lands on it, settling back over ~250ms.
      const since = t - (i + 1) * HOP;
      const flash = i <= reached && since >= 0 ? clamp(1 - since / 250) : 0;
      stroke(C.ink, 2.5 + flash * 1.2);
      line(x0 + i * w, y0 - i * h, x0 + i * w, y0 - (i + 1) * h);
      line(x0 + i * w - 1, y0 - (i + 1) * h, x0 + (i + 1) * w, y0 - (i + 1) * h);
    }

    const from = Math.min(Math.floor(hop), reached + 1);
    const to = Math.min(from + 1, reached + 1);
    const k = hop - from;
    const [ax, ay] = spot(from);
    const [bx, by] = spot(to);
    // A short arc for each hop, with a little squash on landing.
    const px = lerp(ax, bx, easeInOut(k));
    const py = lerp(ay, by, k) - Math.sin(Math.PI * k) * 7;
    const land = from === to ? clamp(1 - (t - (reached + 1) * HOP) / 160) : 0;

    // Fade in at the start of a cycle and out at the end.
    ctx.globalAlpha = clamp(t / 120) * clamp((cycle - t) / 220);
    if (stillQuery.matches) ctx.globalAlpha = 1;
    ctx.fillStyle = C.orange;
    ctx.beginPath();
    ctx.ellipse(px, py + land * 1.2, 3.6 * (1 + land * 0.3), 3.6 * (1 - land * 0.25), 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Rings around an orange centre that beat at the heart rate: a strong "lub"
  // and a softer "dub", each sending a ring outwards. A short black arc
  // sweeps slowly around the outer ring, like a sensor reading.
  function rings(x, y, bpm, time) {
    const period = 60000 / bpm;
    const p = stillQuery.matches ? 0.6 : (time % period) / period;
    const beat = bump(p, 0.05) + bump(p - 1, 0.05) + 0.55 * bump(p - 0.2, 0.05);

    [[p, 1], [(p - 0.2 + 1) % 1, 0.55]].forEach(([phase, strength]) => {
      if (stillQuery.matches) return;
      const grow = easeOut(phase);
      ctx.globalAlpha = (1 - grow) * strength;
      stroke(C.orange, 1.4);
      ctx.beginPath();
      ctx.arc(x, y, 10 + grow * 11, 0, TAU);
      ctx.stroke();
    });
    ctx.globalAlpha = 1;

    stroke(C.faint, 1.2);
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, TAU);
    ctx.stroke();

    const sweep = stillQuery.matches ? -Math.PI / 2 : (time / 2400) * TAU;
    stroke(C.ink, 1.6);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(x, y, 16, sweep, sweep + 0.9);
    ctx.stroke();

    stroke(C.ink, 2.5);
    ctx.beginPath();
    ctx.arc(x, y, 9.5 + beat * 1.1, 0, TAU);
    ctx.stroke();
    dot(x, y, 3.6 * (1 + beat * 0.45));
  }

  // A row of bars on a baseline: black bars are charge left. The dot rolls in
  // along the baseline, knocking each charged bar like a domino as it passes,
  // and stops at the level. The next empty bar glows as if filling up.
  function bars(x, y, level, time) {
    const n = 7, gap = 5.5, h = 24;
    const x0 = x - ((n - 1) * gap) / 2;
    const base = y + h / 2;
    const full = Math.round((level / 100) * n);

    const CYCLE = 3200, RUN = 1300;
    const t = stillQuery.matches ? CYCLE - 400 : time % CYCLE;
    const front = easeOut(clamp(t / RUN)) * full; // in bars, 0 → full

    stroke(C.faint, 2);
    ctx.beginPath();
    ctx.moveTo(x0 - 9, base + 2);
    ctx.lineTo(x0 + (n - 1) * gap + 6, base + 2);
    ctx.lineTo(x0 + (n - 1) * gap + 6, base - 8);
    ctx.stroke();

    for (let i = 0; i < n; i++) {
      const bx = x0 + i * gap;
      if (i < full) {
        // Lean forwards as the front passes, then spring back upright.
        const lean = stillQuery.matches ? 0 : 0.42 * bump(front - i - 0.4, 0.45);
        stroke(C.ink, 2.5);
        line(bx, base - 1, bx + Math.sin(lean) * h, base - 1 - Math.cos(lean) * h);
      } else if (i === full) {
        // The bar that would fill next breathes between faint and grey.
        const glow = stillQuery.matches ? 0 : 0.5 - 0.5 * Math.cos((time / 1600) * TAU);
        stroke(C.faint, 2.5);
        line(bx, base - 1, bx, base - h);
        ctx.globalAlpha = glow;
        stroke(C.grey, 2.5);
        line(bx, base - 1, bx, base - 1 - h * glow);
        ctx.globalAlpha = 1;
      } else {
        stroke(C.faint, 2.5);
        line(bx, base - 1, bx, base - h);
      }
    }

    // The dot rolls in from the left, fades in at the start and out at the end.
    ctx.globalAlpha = stillQuery.matches ? 1 : clamp(t / 150) * clamp((CYCLE - t) / 250);
    const stop = x0 + (full - 0.5) * gap;
    dot(full ? lerp(x0 - 6, stop, front / full) : x0 - 6, base + 2, 3.6);
    ctx.globalAlpha = 1;
  }

  /* ---------- face ---------- */

  function time(now, y) {
    let size = 100;
    setFont(size, 500, SANS, -2);
    const wide = ctx.measureText("00:00").width;
    if (wide > 270) size *= 270 / wide;
    setFont(size, 500, SANS, -2);
    ctx.fillStyle = C.ink;
    ctx.textBaseline = "alphabetic";

    // Hours and minutes sit either side of a fixed colon, so the time never shifts.
    const half = size * 0.17;
    ctx.textAlign = "right";
    ctx.fillText(now.hours, 180 - half, y);
    ctx.textAlign = "left";
    ctx.fillText(now.minutes, 180 + half, y);
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";

    const r = size * 0.045;
    ctx.fillStyle = C.ink;
    [0.5, 0.18].forEach((k) => {
      ctx.beginPath();
      ctx.arc(180, y - size * k, r, 0, TAU);
      ctx.fill();
    });
  }

  // A line with end stops and quarter ticks. The dot slides along it once a
  // minute with a fading trail, gives a small hop on each whole second, and the
  // end stop flicks as the minute rolls over.
  function secondsTrack(now, y) {
    const left = 120, right = 240;
    const d = new Date(now.time);
    const ms = d.getMilliseconds();
    const progress = (d.getSeconds() + ms / 1000) / 60;
    const still = stillQuery.matches;

    // The right stop leans out for the first half second of each new minute.
    const flick = still ? 0 : d.getSeconds() === 0 ? Math.sin(Math.PI * clamp(ms / 500)) : 0;

    stroke(C.ink, 2.5);
    line(left, y, right, y);
    line(left, y - 6, left, y + 6);
    line(right, y + 6, right + flick * 5, y - 6);

    stroke(C.grey, 1.2);
    [0.25, 0.5, 0.75].forEach((k) => line(left + k * (right - left), y + 4, left + k * (right - left), y + 8));

    const at = (p) => left + p * (right - left);
    if (!still) {
      for (let i = 1; i <= 5; i++) {
        const p = progress - i * 0.006;
        if (p < 0) break;
        ctx.globalAlpha = 0.35 * (1 - i / 6);
        dot(at(p), y - 9, 4.2 * (1 - i * 0.1));
      }
      ctx.globalAlpha = 1;
    }
    const hop = still ? 0 : Math.sin(Math.PI * clamp(ms / 260)) * 3;
    dot(at(progress), y - 9 - hop, 4.2);
  }

  function readout(x, value, name) {
    setFont(17, 600, MONO, 0);
    ctx.fillStyle = C.ink;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(value, x, 300);
    label([[name, C.grey]], x, 321, 9.5, 2);
  }

  function draw(context, now) {
    ctx = context;
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, 360, 360);

    label(
      [[`${now.day.toUpperCase()}  `, C.grey], [`${now.dd} ${now.month.toUpperCase()}`, C.ink]],
      180, 78, 11, 3
    );

    time(now, 172);
    secondsTrack(now, 210);

    stairs(105, 260, now.steps, now.stepGoal, now.time);
    rings(180, 260, now.heartRate, now.time);
    bars(255, 260, now.battery, now.time);

    readout(105, Number(now.steps).toLocaleString("en-US"), "STEPS");
    readout(180, String(now.heartRate), "BPM");
    readout(255, `${now.battery}%`, "BATT");
  }

  return { id, name, animated: true, draw };
}

const SignalFace = makeSignalFace("signal", "Signal", {
  bg: "#f2f1ec",
  ink: "#161616",
  inkClear: "rgba(22, 22, 22, 0)", // ink at zero opacity, for fading lines
  grey: "#8e8c85",
  faint: "#d6d4cd",
  orange: "#ff5a1f",
});

// Dark mode: the paper turns near-black and the ink turns warm white. Greys are
// pulled darker so the faint parts stay quiet, and the orange is lifted a touch
// so it keeps its punch against black.
const SignalDarkFace = makeSignalFace("signal-dark", "Signal Dark", {
  bg: "#121211",
  ink: "#eeece6",
  inkClear: "rgba(238, 236, 230, 0)",
  grey: "#7f7d77",
  faint: "#353430",
  orange: "#ff6a2c",
});
