// Casio watch face: a classic digital watch with a green LCD, ghost segments and a backlight.
const CasioFace = (() => {
  const C = {
    lcdTop: "#aac47b",
    lcdBottom: "#94b068",
    litTop: "#d2f7ac",
    litBottom: "#a8e07f",
    ink: "#1a2611",
    gold: "#e0a63a",
    white: "#efefef",
    grey: "#c4c4c8",
  };
  const FONT = '"Arial Narrow", "Segoe UI", Arial, sans-serif';
  const LOGO_FONT = '"Arial Black", "Segoe UI", Arial, sans-serif';

  const LCD = { x: 44, y: 64, w: 272, h: 198 };
  const DAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

  // Which of the seven segments are lit for each digit: a b c d e f g
  const MASKS = {
    0: "abcdef", 1: "bc", 2: "abdeg", 3: "abcdg", 4: "bcfg",
    5: "acdfg", 6: "acdefg", 7: "abc", 8: "abcdefg", 9: "abcdfg", "-": "g", " ": "",
  };

  const BACKLIGHT_EVERY = 14000;
  const BACKLIGHT_AT = 10000;

  let ctx;

  function polygon(points) {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
  }

  // One seven-segment digit. Unlit segments stay faintly visible, as on a real LCD.
  function digit(char, x, y, w, h, t, ink) {
    const gap = t * 0.16;
    const half = h / 2;
    const horizontal = (cy, x0, x1) =>
      polygon([[x0, cy], [x0 + t / 2, cy - t / 2], [x1 - t / 2, cy - t / 2], [x1, cy], [x1 - t / 2, cy + t / 2], [x0 + t / 2, cy + t / 2]]);
    const vertical = (cx, y0, y1) =>
      polygon([[cx, y0], [cx + t / 2, y0 + t / 2], [cx + t / 2, y1 - t / 2], [cx, y1], [cx - t / 2, y1 - t / 2], [cx - t / 2, y0 + t / 2]]);
    const shapes = {
      a: () => horizontal(t / 2, t / 2 + gap, w - t / 2 - gap),
      g: () => horizontal(half, t / 2 + gap, w - t / 2 - gap),
      d: () => horizontal(h - t / 2, t / 2 + gap, w - t / 2 - gap),
      f: () => vertical(t / 2, t / 2 + gap, half - gap),
      b: () => vertical(w - t / 2, t / 2 + gap, half - gap),
      e: () => vertical(t / 2, half + gap, h - t / 2 - gap),
      c: () => vertical(w - t / 2, half + gap, h - t / 2 - gap),
    };

    ctx.save();
    ctx.translate(x, y + h);
    ctx.transform(1, 0, -0.07, 1, 0, 0); // slight lean, like an old LCD
    ctx.translate(0, -h);
    const lit = MASKS[char] || "";
    for (const [fill, offset, wanted] of [
      ["rgba(26, 38, 17, 0.17)", 1.3, true], // shadow under the segments
      ["rgba(26, 38, 17, 0.07)", 0, false], // segments that are off
      [ink, 0, true],
    ]) {
      ctx.fillStyle = fill;
      ctx.save();
      ctx.translate(offset, offset * 1.3);
      for (const [name, draw] of Object.entries(shapes)) {
        if (lit.includes(name) === wanted) draw();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // A run of digits with an optional blinking colon, returning the x where it ends.
  function number(str, x, y, w, h, t, spacing, ink, colonOn = true) {
    for (const char of str) {
      if (char === ":") {
        const dot = t * 1.05;
        if (colonOn) {
          ctx.fillStyle = "rgba(26, 38, 17, 0.17)";
          for (const cy of [y + h * 0.3, y + h * 0.7]) ctx.fillRect(x + 1.3, cy - dot / 2 + 1.7, dot, dot);
          ctx.fillStyle = ink;
          for (const cy of [y + h * 0.3, y + h * 0.7]) ctx.fillRect(x, cy - dot / 2, dot, dot);
        }
        x += dot + spacing * 1.4;
      } else {
        digit(char, x, y, w, h, t, ink);
        x += w + spacing;
      }
    }
    return x - spacing;
  }

  const numberWidth = (str, w, t, spacing) =>
    [...str].reduce((sum, char) => sum + (char === ":" ? t * 1.05 + spacing * 1.4 : w + spacing), 0) - spacing;

  /* ---------- printed text and bezel ---------- */

  function print(str, x, y, size, color, { weight = 700, style = "", spacing = 0, family = FONT, align = "center" } = {}) {
    ctx.save();
    ctx.font = `${style} ${weight} ${size}px ${family}`;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.letterSpacing = `${spacing}px`;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  function body() {
    const plastic = ctx.createRadialGradient(180, 150, 20, 180, 180, 260);
    plastic.addColorStop(0, "#2d2d31");
    plastic.addColorStop(1, "#121214");
    ctx.fillStyle = plastic;
    ctx.fillRect(0, 0, SIZE, SIZE);

    // Fine moulded texture
    ctx.fillStyle = "rgba(255, 255, 255, 0.025)";
    for (let y = 0; y < SIZE; y += 3) ctx.fillRect(0, y, SIZE, 1);

    print("CASIO", SIZE / 2, 29, 25, C.white, { weight: 900, style: "italic", spacing: 2, family: LOGO_FONT });
    print("ILLUMINATOR", SIZE / 2, 49, 10.5, C.gold, { spacing: 2.4 });
    print("ALARM CHRONOGRAPH", SIZE / 2, 284, 11, C.grey, { spacing: 1.6 });
    print("WATER RESIST", SIZE / 2, 304, 10, C.grey, { spacing: 2.4 });
    ctx.fillStyle = C.gold;
    ctx.fillRect(SIZE / 2 - 34, 316, 68, 2);
  }

  // The raised ring around the LCD window.
  function bezel() {
    const { x, y, w, h } = LCD;
    const ring = ctx.createLinearGradient(0, y - 7, 0, y + h + 7);
    ring.addColorStop(0, "#6a6b72");
    ring.addColorStop(0.5, "#2a2a2e");
    ring.addColorStop(1, "#0c0c0d");
    ctx.fillStyle = ring;
    ctx.beginPath();
    ctx.roundRect(x - 7, y - 7, w + 14, h + 14, 20);
    ctx.fill();
  }

  /* ---------- the LCD ---------- */

  // 0 normally, rising to 1 for a couple of seconds when the backlight button is "pressed".
  function backlight(time) {
    const local = time % BACKLIGHT_EVERY;
    const since = local - BACKLIGHT_AT;
    if (since < 0 || since > 2600) return 0;
    if (since < 250) return since / 250;
    if (since > 2000) return 1 - (since - 2000) / 600;
    return 1;
  }

  function glass(light) {
    const { x, y, w, h } = LCD;
    const fill = ctx.createLinearGradient(0, y, 0, y + h);
    const mix = (a, b) => {
      const pa = a.match(/\w\w/g).map((v) => parseInt(v, 16));
      const pb = b.match(/\w\w/g).map((v) => parseInt(v, 16));
      return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * light)).join(",")})`;
    };
    fill.addColorStop(0, mix(C.lcdTop.slice(1), C.litTop.slice(1)));
    fill.addColorStop(1, mix(C.lcdBottom.slice(1), C.litBottom.slice(1)));
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
  }

  // Shadow along the top and left edges, so the window looks recessed.
  function recess() {
    const { x, y, w, h } = LCD;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.clip();
    const top = ctx.createLinearGradient(0, y, 0, y + 22);
    top.addColorStop(0, "rgba(0, 0, 0, 0.38)");
    top.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = top;
    ctx.fillRect(x, y, w, 22);
    const left = ctx.createLinearGradient(x, 0, x + 16, 0);
    left.addColorStop(0, "rgba(0, 0, 0, 0.25)");
    left.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = left;
    ctx.fillRect(x, y, 16, h);
    ctx.restore();
  }

  // A diagonal sheen across the glass.
  function sheen() {
    const { x, y, w, h } = LCD;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.clip();
    ctx.fillStyle = "rgba(255, 255, 255, 0.075)";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w * 0.62, y);
    ctx.lineTo(x, y + h * 0.5);
    ctx.fill();
    ctx.restore();
  }

  function tinyLabel(str, x, y, on, size = 10, align = "left") {
    print(str, x, y, size, on ? C.ink : "rgba(26, 38, 17, 0.14)", { weight: 800, spacing: 0.6, align });
  }

  function batteryBars(x, y, level) {
    const bars = Math.max(1, Math.ceil(level / 25));
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i < bars ? C.ink : "rgba(26, 38, 17, 0.12)";
      ctx.fillRect(x + i * 7, y + 8 - (i + 1) * 2.4, 5, (i + 1) * 2.4 + 1);
    }
    tinyLabel("BAT", x + 30, y + 4, true, 9);
  }

  function display(now) {
    const { x, y } = LCD;
    const ink = C.ink;

    // Top row: mode marks, battery and the month-day
    tinyLabel("ALM", x + 14, y + 17, false, 9);
    tinyLabel("SIG", x + 40, y + 17, false, 9);
    tinyLabel("24H", x + 66, y + 17, true, 9);
    batteryBars(x + 110, y + 10, now.battery);
    const monthDay = `${Number(now.mm)}-${Number(now.dd)}`;
    const dateWidth = numberWidth(monthDay, 9, 2.4, 3);
    number(monthDay, x + LCD.w - 14 - dateWidth, y + 9, 9, 17, 2.4, 3, ink);

    // Day of the week, with today shown and the others faint
    const today = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(now.day);
    DAYS.forEach((name, i) => {
      const cx = x + 30 + i * 35.5;
      tinyLabel(name, cx, y + 38, i === today, 11, "center");
      if (i === today) {
        ctx.fillStyle = ink;
        ctx.fillRect(cx - 10, y + 46, 20, 2);
      }
    });

    // Large time, small seconds. The colon blinks once a second.
    const timeTop = y + 56;
    const hoursMinutes = `${now.hours}${":"}${now.minutes}`;
    const end = number(hoursMinutes, x + 10, timeTop, 38, 84, 9, 7, ink, now.colon);
    number(now.seconds, end + 12, timeTop + 50, 18, 34, 4.6, 5, ink);

    // Steps and heart rate in smaller digits, labelled underneath
    const rowTop = y + 150;
    number(String(now.steps), x + 12, rowTop, 14, 26, 3.8, 5, ink);
    tinyLabel("STEPS", x + 12, rowTop + 36, true, 9);

    const heart = String(now.heartRate).padStart(3, " ");
    const heartWidth = numberWidth(heart, 14, 3.8, 5);
    number(heart, x + LCD.w - 14 - heartWidth, rowTop, 14, 26, 3.8, 5, ink);
    tinyLabel("BPM", x + LCD.w - 14 - heartWidth, rowTop + 36, true, 9);
  }

  function draw(context, now) {
    ctx = context;
    const light = backlight(now.time);

    body();
    bezel();

    // The backlight lights the window and spills a little onto the bezel
    if (light > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const { y, h } = LCD;
      const spill = ctx.createRadialGradient(180, y + h / 2, 40, 180, y + h / 2, 190);
      spill.addColorStop(0, `rgba(140, 255, 150, ${0.16 * light})`);
      spill.addColorStop(1, "rgba(140, 255, 150, 0)");
      ctx.fillStyle = spill;
      ctx.fillRect(0, 0, SIZE, SIZE);
      ctx.restore();
    }

    glass(light);
    display(now);
    recess();
    sheen();
  }

  return { id: "casio", name: "Casio Digital", animated: true, draw };
})();
