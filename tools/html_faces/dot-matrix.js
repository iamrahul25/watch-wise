// Dot Matrix watch face: a big clean time on true black, with rounded status pills whose
// little dot-matrix icons double as gauges: a heart that beats at your pulse, a step grid that
// fills towards the goal (and turns into a tick when you get there), and a week strip for the date.
// A dotted seconds track sits under the time, with a gliding comet and a shimmer running ahead of it.
// Everything is kept inside the circle, so the same layout works for both watch shapes.
const DotMatrixFace = (() => {
  const C = {
    bg: "#000000",
    hours: "#f4f3f8",
    text: "#ececf1",
    muted: "#7d7d89",
    pillTop: "#141418",
    pillBottom: "#08080a",
    violet: [155, 123, 255],
    pink: [255, 95, 184],
    red: [255, 77, 109],
    green: [46, 212, 122],
    cyan: [46, 200, 220],
    blue: [92, 128, 255],
  };
  const SANS = '"SF Pro Display", "Segoe UI", Inter, system-ui, sans-serif';
  const rgba = ([r, g, b], a = 1) => `rgba(${r}, ${g}, ${b}, ${a})`;
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const two = (n) => String(n).padStart(2, "0");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

  // 7 x 7 icons for the pills.
  const HEART = [".##.##.", "#######", "#######", "#######", ".#####.", "..###..", "...#..."];
  const TICK = [".......", "......#", ".....#.", "#...#..", ".#.#...", "..#....", "......."];

  const TIME_Y = 150; // optical centre of the digits
  const TIME_ROOM = 292; // widest the time may get, so it stays inside the circle
  const ROLL_MS = 450; // digits roll up when they change

  let ctx;

  // Shadows are measured in canvas pixels, so scale them with the drawing.
  const blur = (value) => value * ctx.getTransform().a;

  function addDot(path, x, y, r) {
    path.moveTo(x + r, y);
    path.arc(x, y, r, 0, Math.PI * 2);
  }

  function fillGlow(path, fill, glow, size) {
    ctx.save();
    ctx.shadowColor = glow;
    ctx.shadowBlur = blur(size);
    ctx.fillStyle = fill;
    ctx.fill(path);
    ctx.restore();
  }

  // Width without the trailing letter spacing, so measured text centres properly.
  function measure(value, font, spacing = 0) {
    ctx.font = font;
    ctx.letterSpacing = `${spacing}px`;
    return ctx.measureText(value).width - (value.length ? spacing : 0);
  }

  function text(value, x, y, font, colour, spacing = 0) {
    ctx.font = font;
    ctx.letterSpacing = `${spacing}px`;
    ctx.fillStyle = colour;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(value, x, y);
  }

  /* ---------- time ---------- */

  // Draws one part of the time (hours or minutes). When it has just changed, the old value
  // rolls up and fades out while the new one rises into place.
  function timePart(value, old, x, baseline, rise, roll, fill, glow) {
    const show = (shown, y, alpha) => {
      if (alpha <= 0) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.shadowColor = glow;
      ctx.shadowBlur = blur(14);
      ctx.fillStyle = fill;
      ctx.fillText(shown, x, y);
      ctx.restore();
    };
    if (roll >= 1 || value === old) {
      show(value, baseline, 1);
      return;
    }
    show(old, baseline - roll * rise, 1 - roll);
    show(value, baseline + (1 - roll) * rise, roll);
  }

  function drawTime(now) {
    // A faint violet haze behind the time, so the black has some depth.
    const haze = ctx.createRadialGradient(180, TIME_Y, 10, 180, TIME_Y, 170);
    haze.addColorStop(0, rgba(C.violet, 0.075));
    haze.addColorStop(1, rgba(C.violet, 0));
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, 360, 360);

    // Size the time to the room available, using the widest digits so it never jumps.
    let size = 104;
    const colonGap = 5;
    const fontAt = (s) => `500 ${s}px ${SANS}`;
    const wideAt = (s) => measure("00", fontAt(s)) * 2 + measure(":", fontAt(s)) + colonGap * 2;
    if (wideAt(size) > TIME_ROOM) size *= TIME_ROOM / wideAt(size);

    const font = fontAt(size);
    const pairWide = measure("00", font);
    const colonWide = measure(":", font);
    const left = 180 - (pairWide * 2 + colonWide + colonGap * 2) / 2;
    const colonX = left + pairWide + colonGap;
    const minutesX = colonX + colonWide + colonGap;

    ctx.font = font;
    ctx.letterSpacing = "0px";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    const digit = ctx.measureText("0");
    const baseline = TIME_Y + (digit.actualBoundingBoxAscent - digit.actualBoundingBoxDescent) / 2;

    // Which values were showing just before this minute, for the roll.
    const sinceMinute = now.time % 60000;
    const roll = motion.matches ? 1 : clamp(sinceMinute / ROLL_MS);
    const eased = 1 - Math.pow(1 - roll, 3);
    const before = new Date(now.time - sinceMinute - 1000);
    const rise = size * 0.32;

    timePart(now.hours, two(before.getHours()), left, baseline, rise, eased,
      C.hours, "rgba(255, 255, 255, 0.28)");
    timePart(now.minutes, two(before.getMinutes()), minutesX, baseline, rise, eased,
      C.hours, "rgba(255, 255, 255, 0.28)");

    // Colon breathes rather than switching fully off.
    ctx.save();
    ctx.globalAlpha = now.colon ? 1 : 0.3;
    ctx.shadowColor = rgba(C.pink, 0.6);
    ctx.shadowBlur = blur(12);
    ctx.fillStyle = rgba(C.pink);
    // Font colons sit low next to digits, so lift it onto the digits' optical centre.
    ctx.fillText(":", colonX, baseline - size * 0.09);
    ctx.restore();
  }

  /* ---------- seconds track ---------- */

  // 30 dots, two seconds each. A bright head glides smoothly along the track with a fading
  // comet tail behind it, passed dots stay dim cyan, and a soft shimmer keeps scanning the
  // dots still to come, like a search in progress.
  function drawSeconds(now) {
    const count = 30;
    const gap = 8;
    const x0 = 180 - ((count - 1) * gap) / 2;
    const y = 210;
    const position = ((now.time % 60000) / 60000) * (count - 1); // 0 .. 29, continuous
    const tail = 5; // dots in the comet tail
    // The shimmer sweeps from the head to the end of the track every 1.6 seconds.
    const scan = motion.matches ? -99 : position + ((now.time % 1600) / 1600) * (count + 4 - position);

    for (let i = 0; i < count; i++) {
      const x = x0 + i * gap;
      const behind = position - i;
      let colour = "#1b1b21";
      let r = 1.5;

      if (behind >= 0 && behind < tail) {
        const heat = 1 - behind / tail;
        colour = rgba(C.cyan, 0.35 + 0.6 * heat);
        r = 1.7 + 0.6 * heat;
      } else if (behind >= tail) {
        colour = rgba(C.cyan, 0.3);
        r = 1.6;
      } else {
        const glint = Math.max(0, 1 - Math.abs(i - scan) / 2.2);
        if (glint > 0) {
          colour = rgba(C.cyan, 0.12 + 0.45 * glint);
          r = 1.5 + 0.4 * glint;
        }
      }
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    const breathe = motion.matches ? 1 : 0.85 + 0.15 * Math.sin(now.time / 180);
    const head = new Path2D();
    addDot(head, x0 + position * gap, y, 2.5 * breathe);
    fillGlow(head, "#d4faff", rgba(C.cyan, 1), 9);
  }

  /* ---------- pills ---------- */

  function pill(x, y, w, h, border, glow) {
    ctx.save();
    if (glow) {
      ctx.shadowColor = glow;
      ctx.shadowBlur = blur(16);
    }
    const fill = ctx.createLinearGradient(0, y, 0, y + h);
    fill.addColorStop(0, C.pillTop);
    fill.addColorStop(1, C.pillBottom);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.fill();
    ctx.restore();

    ctx.lineWidth = 1;
    ctx.strokeStyle = border;
    ctx.beginPath();
    ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, (h - 1) / 2);
    ctx.stroke();
  }

  // A 7 x 7 icon. isOn(col, row) picks the lit dots; unlit ones stay as a dim tinted grid.
  // shine(col, row), if given, returns 0..1 to brighten a lit dot towards white.
  function icon(x, y, isOn, colour, level = 1, shine = null, pitch = 5) {
    const off = new Path2D();
    const on = new Path2D();
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 7; col++) {
        addDot(isOn(col, row) ? on : off, x + col * pitch, y + row * pitch, 1.9);
      }
    }
    ctx.fillStyle = rgba(colour, 0.14);
    ctx.fill(off);
    ctx.save();
    ctx.globalAlpha = level;
    fillGlow(on, rgba(colour), rgba(colour, 0.9), 6);
    ctx.restore();

    if (!shine) return;
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 7; col++) {
        const amount = isOn(col, row) ? shine(col, row) : 0;
        if (amount <= 0) continue;
        ctx.fillStyle = `rgba(225, 255, 238, ${0.8 * amount})`;
        ctx.beginPath();
        ctx.arc(x + col * pitch, y + row * pitch, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // A bright band that sweeps diagonally up through the grid, bottom left to top right.
  function sweepShine(now, period) {
    if (motion.matches) return null;
    const front = ((now.time % period) / period) * 18 - 3; // runs past both ends, then pauses
    return (col, row) => Math.max(0, 1 - Math.abs(col + (6 - row) - front) / 1.8);
  }

  // Value on top, small spaced label underneath, both fitted to the room left in the pill.
  function readout(x, centreY, room, value, label, colour) {
    let size = 21;
    const wide = measure("88,888", `700 ${size}px ${SANS}`);
    if (wide > room) size *= room / wide;
    text(value, x, centreY - 6, `700 ${size}px ${SANS}`, C.text);

    let labelSize = 9.5;
    const labelWide = measure(label, `600 ${labelSize}px ${SANS}`, 1.2);
    if (labelWide > room) labelSize *= room / labelWide;
    text(label, x, centreY + 13, `600 ${labelSize}px ${SANS}`, rgba(colour), 1.2);
  }

  const PILL = { y: 232, h: 54, w: 140 };
  const ICON_INSET = 16; // first icon dot from the pill's left edge
  const TEXT_INSET = 60; // readout from the pill's left edge

  function heartPill(x, now) {
    const { y, h, w } = PILL;
    // Lub-dub: a strong beat then a softer echo, once per heartbeat.
    const period = 60000 / Math.max(30, now.heartRate);
    const phase = (now.time % period) / period;
    const beat = motion.matches
      ? 0.45
      : clamp(Math.exp(-phase * 10) + (phase > 0.17 ? 0.55 * Math.exp(-(phase - 0.17) * 12) : 0));

    pill(x, y, w, h, rgba(C.red, 0.16 + 0.32 * beat), rgba(C.red, 0.1 + 0.32 * beat));
    const top = y + h / 2 - 15;
    icon(x + ICON_INSET, top, (col, row) => HEART[row][col] === "#", C.red, 0.55 + 0.45 * beat);

    // A white glint on the heart's upper left lobe at the peak of each beat.
    const glint = new Path2D();
    addDot(glint, x + ICON_INSET + 5, top + 5, 1.9);
    ctx.save();
    ctx.globalAlpha = beat;
    fillGlow(glint, "#ffe3e9", rgba(C.red, 1), 6);
    ctx.restore();

    readout(x + TEXT_INSET, y + h / 2, w - TEXT_INSET - 18, String(now.heartRate), "BPM", C.red);
  }

  function stepsPill(x, now) {
    const { y, h, w } = PILL;
    const progress = now.steps / now.stepGoal;
    const reached = progress >= 1;
    const lit = Math.min(49, Math.floor(progress * 49));

    pill(
      x, y, w, h,
      rgba(C.green, reached ? 0.45 : 0.14),
      reached ? rgba(C.green, 0.35) : null
    );

    const left = x + ICON_INSET;
    const top = y + h / 2 - 15;
    // An energy band climbs through the lit dots every couple of seconds.
    const shine = sweepShine(now, 2400);
    if (reached) {
      icon(left, top, (col, row) => TICK[row][col] === "#", C.green, 1, shine);
    } else {
      // Fills from the bottom row up, left to right: one dot is about 2% of the goal.
      const order = (col, row) => (6 - row) * 7 + col;
      icon(left, top, (col, row) => order(col, row) < lit, C.green, 0.85, shine);

      // The next dot to fill pulses gently.
      const pulse = motion.matches ? 0.5 : 0.5 + 0.5 * Math.sin(now.time / 260);
      const nextDot = new Path2D();
      addDot(nextDot, left + (lit % 7) * 5, top + (6 - Math.floor(lit / 7)) * 5, 1.9);
      ctx.save();
      ctx.globalAlpha = 0.25 + 0.55 * pulse;
      fillGlow(nextDot, rgba(C.green), rgba(C.green, 0.9), 6);
      ctx.restore();
    }

    const percent = Math.floor(progress * 100);
    readout(
      x + TEXT_INSET, y + h / 2, w - TEXT_INSET - 18,
      Number(now.steps).toLocaleString("en-US"),
      reached ? "GOAL MET" : `STEPS · ${percent}%`,
      C.green
    );
  }

  /* ---------- date pill ---------- */

  // A seven-dot week strip (Monday first): past days dim, today glowing, the rest unlit.
  function datePill(now) {
    const weekday = (new Date(now.time).getDay() + 6) % 7;
    const dayFont = `700 13px ${SANS}`;
    const dateFont = `500 13px ${SANS}`;
    const day = now.day.toUpperCase();
    const date = `${now.dd} ${now.month.toUpperCase()}`;
    const dayWide = measure(day, dayFont, 1.5);
    const dateWide = measure(date, dateFont, 1.5);

    const dotGap = 6.5;
    const stripWide = dotGap * 6;
    const h = 32;
    const w = 18 + stripWide + 14 + dayWide + 7 + dateWide + 20;
    const x = 180 - w / 2;
    const y = 54;
    const mid = y + h / 2;

    pill(x, y, w, h, rgba(C.violet, 0.2), null);

    const strip = x + 18;
    const past = new Path2D();
    const future = new Path2D();
    for (let i = 0; i < 7; i++) {
      if (i < weekday) addDot(past, strip + i * dotGap, mid, 2);
      else if (i > weekday) addDot(future, strip + i * dotGap, mid, 2);
    }
    ctx.fillStyle = rgba(C.violet, 0.38);
    ctx.fill(past);
    ctx.fillStyle = rgba(C.violet, 0.13);
    ctx.fill(future);
    const today = new Path2D();
    addDot(today, strip + weekday * dotGap, mid, 2.6);
    fillGlow(today, "#e4dcff", rgba(C.violet, 1), 7);

    const textX = strip + stripWide + 14;
    text(day, textX, mid + 0.5, dayFont, "#c2b2ff", 1.5);
    text(date, textX + dayWide + 7, mid + 0.5, dateFont, C.text, 1.5);
  }

  /* ---------- bottom stats ---------- */

  function drawStats(now) {
    const valueFont = `600 16px ${SANS}`;
    const unitFont = `600 11px ${SANS}`;
    const items = [
      { colour: C.blue, value: kilometresFor(now.steps), unit: "KM" },
      { colour: now.battery > 20 ? C.green : C.red, value: `${now.battery}%`, unit: "BAT" },
    ].map((item) => {
      const valueWide = measure(item.value, valueFont);
      const unitWide = measure(item.unit, unitFont, 1.2);
      return { ...item, valueWide, wide: 11 + valueWide + 5 + unitWide };
    });

    const gap = 26;
    let x = 180 - (items.reduce((sum, item) => sum + item.wide, 0) + gap * (items.length - 1)) / 2;
    const y = 313;
    items.forEach((item) => {
      const bullet = new Path2D();
      addDot(bullet, x + 3, y, 3);
      fillGlow(bullet, rgba(item.colour), rgba(item.colour, 0.8), 6);
      text(item.value, x + 11, y, valueFont, C.text);
      text(item.unit, x + 11 + item.valueWide + 5, y + 1, unitFont, C.muted, 1.2);
      x += item.wide + gap;
    });
  }

  function draw(context, now) {
    ctx = context;
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, 360, 360);

    datePill(now);
    drawTime(now);
    drawSeconds(now);
    heartPill(180 - PILL.w - 5, now);
    stepsPill(180 + 5, now);
    drawStats(now);
  }

  return { id: "dot-matrix", name: "Dot Matrix", animated: true, draw };
})();
