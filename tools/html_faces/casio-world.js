// Casio World Time watch face: the inner part of an AE-1200 style dial, drawn in the
// coordinates of the reference photo (696 x 717) and scaled down to fit the face.
const CasioWorldFace = (() => {
  const C = {
    body: "#181a22",
    bezelTop: "#2c2f3d",
    bezelBottom: "#1d202a",
    black: "#07080c",
    panel: "#13151d",
    bracket: "#272a33",
    gold: "#d2b77f",
    cream: "#e9e9ec",
    red: "#e2796d",
    ink: "#15181a",
    land: "#62665c",
    zone: "#1a1c19",
    lcdTop: "#c6cbb7",
    lcdBottom: "#b0b5a2",
    litTop: "#dbf5c2",
    litBottom: "#bfe7a2",
  };
  const FONT = '"Franklin Gothic Medium", "Arial Narrow", "Segoe UI", Arial, sans-serif';
  const WIDE = '"Century Gothic", "Segoe UI", Arial, sans-serif';

  // Where the photo sits on the face, and how much it is scaled down.
  const PHOTO_CENTRE = { x: 350, y: 327 };
  const SCALE = 0.54;

  const DIAL = { x: 227, y: 227 };
  const OCTAGON = [[135, 57], [560, 57], [644, 143], [644, 505], [580, 598], [142, 598], [62, 512], [62, 140]];

  // Which of the seven segments are lit for each character: a b c d e f g
  const MASKS = {
    0: "abcdef", 1: "bc", 2: "abdeg", 3: "abcdg", 4: "bcfg",
    5: "acdfg", 6: "acdefg", 7: "abc", 8: "abcdefg", 9: "abcdfg", "-": "g", " ": "",
  };

  // Letters for the day of the week, drawn as strokes in a unit square.
  const LETTERS = {
    S: [[[0.9, 0.08], [0.1, 0.08], [0.1, 0.5], [0.9, 0.5], [0.9, 0.92], [0.1, 0.92]]],
    U: [[[0.1, 0.08], [0.1, 0.92], [0.9, 0.92], [0.9, 0.08]]],
    N: [[[0.1, 0.92], [0.1, 0.08], [0.9, 0.92], [0.9, 0.08]]],
    M: [[[0.08, 0.92], [0.08, 0.08], [0.5, 0.6], [0.92, 0.08], [0.92, 0.92]]],
    O: [[[0.1, 0.08], [0.9, 0.08], [0.9, 0.92], [0.1, 0.92], [0.1, 0.08]]],
    T: [[[0.05, 0.08], [0.95, 0.08]], [[0.5, 0.08], [0.5, 0.92]]],
    E: [[[0.9, 0.08], [0.1, 0.08], [0.1, 0.92], [0.9, 0.92]], [[0.1, 0.5], [0.75, 0.5]]],
    W: [[[0.05, 0.08], [0.27, 0.92], [0.5, 0.4], [0.73, 0.92], [0.95, 0.08]]],
    D: [[[0.1, 0.08], [0.1, 0.92], [0.7, 0.92], [0.9, 0.72], [0.9, 0.28], [0.7, 0.08], [0.1, 0.08]]],
    H: [[[0.1, 0.08], [0.1, 0.92]], [[0.9, 0.08], [0.9, 0.92]], [[0.1, 0.5], [0.9, 0.5]]],
    F: [[[0.9, 0.08], [0.1, 0.08], [0.1, 0.92]], [[0.1, 0.5], [0.7, 0.5]]],
    R: [[[0.1, 0.92], [0.1, 0.08], [0.8, 0.08], [0.9, 0.22], [0.9, 0.38], [0.8, 0.5], [0.1, 0.5]], [[0.5, 0.5], [0.9, 0.92]]],
    I: [[[0.5, 0.08], [0.5, 0.92]], [[0.2, 0.08], [0.8, 0.08]], [[0.2, 0.92], [0.8, 0.92]]],
    A: [[[0.1, 0.92], [0.1, 0.3], [0.3, 0.08], [0.7, 0.08], [0.9, 0.3], [0.9, 0.92]], [[0.1, 0.55], [0.9, 0.55]]],
  };
  const DAY_NAMES = { Sun: "SUN", Mon: "MON", Tue: "TUE", Wed: "WED", Thu: "THU", Fri: "FRI", Sat: "SAT" };

  const BACKLIGHT_EVERY = 14000;
  const BACKLIGHT_AT = 10000;

  let ctx;
  let light = 0;

  /* ---------- helpers ---------- */

  function mix(a, b, amount) {
    const parse = (hex) => hex.slice(1).match(/\w\w/g).map((v) => parseInt(v, 16));
    const [pa, pb] = [parse(a), parse(b)];
    return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * amount)).join(",")})`;
  }

  function roundedRect(x, y, w, h, radius) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
  }

  function polygon(points) {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  }

  // Prints centred text. With fit, the letter spacing is chosen so the text is exactly that wide.
  function print(str, x, y, size, color, { weight = 700, rotate = 0, spacing = 0, family = FONT, style = "", stretch = 1, fit = 0 } = {}) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((rotate * Math.PI) / 180);
    ctx.scale(stretch, 1);
    ctx.font = `${style} ${weight} ${size}px ${family}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.letterSpacing = "0px";
    let gap = spacing;
    if (fit && str.length > 1) gap = (fit / stretch - ctx.measureText(str).width) / (str.length - 1);
    ctx.letterSpacing = `${gap}px`;
    ctx.fillStyle = color;
    ctx.fillText(str, gap / 2, 0);
    ctx.restore();
  }

  // Backlight: 0 normally, rising to 1 for a couple of seconds when the light button is "pressed".
  function backlight(time) {
    const since = (time % BACKLIGHT_EVERY) - BACKLIGHT_AT;
    if (since < 0 || since > 2600) return 0;
    if (since < 250) return since / 250;
    if (since > 2000) return 1 - (since - 2000) / 600;
    return 1;
  }

  function lcdFill(top, bottom) {
    const fill = ctx.createLinearGradient(0, top, 0, bottom);
    fill.addColorStop(0, mix(C.lcdTop, C.litTop, light));
    fill.addColorStop(1, mix(C.lcdBottom, C.litBottom, light));
    ctx.fillStyle = fill;
    ctx.fill();
  }

  // Shadow along the top edge of a window, so the glass looks recessed.
  function recess(x, y, w, h = 14) {
    const shade = ctx.createLinearGradient(0, y, 0, y + h);
    shade.addColorStop(0, "rgba(0, 0, 0, 0.32)");
    shade.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = shade;
    ctx.fillRect(x, y, w, h);
  }

  /* ---------- segment digits and letters ---------- */

  // One seven-segment digit with a lean. Unlit segments stay faintly visible.
  function digit(char, x, y, w, h, t, skew) {
    const gap = t * 0.1;
    const half = h / 2;
    const tip = t * 0.2; // segments end in a short flat edge, not a point
    const horizontal = (cy, x0, x1) =>
      polygon([
        [x0, cy - tip], [x0 + t / 2 - tip, cy - t / 2], [x1 - t / 2 + tip, cy - t / 2], [x1, cy - tip],
        [x1, cy + tip], [x1 - t / 2 + tip, cy + t / 2], [x0 + t / 2 - tip, cy + t / 2], [x0, cy + tip],
      ]);
    const vertical = (cx, y0, y1) =>
      polygon([
        [cx - tip, y0], [cx + tip, y0], [cx + t / 2, y0 + t / 2 - tip], [cx + t / 2, y1 - t / 2 + tip],
        [cx + tip, y1], [cx - tip, y1], [cx - t / 2, y1 - t / 2 + tip], [cx - t / 2, y0 + t / 2 - tip],
      ]);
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
    ctx.transform(1, 0, -skew, 1, 0, 0);
    ctx.translate(0, -h);
    const lit = MASKS[char] || "";
    for (const [fill, offset, wanted] of [
      ["rgba(21, 24, 26, 0.16)", t * 0.09, true], // shadow under the segments
      ["rgba(21, 24, 26, 0.075)", 0, false], // segments that are off
      [C.ink, 0, true],
    ]) {
      ctx.fillStyle = fill;
      ctx.save();
      ctx.translate(offset, offset * 1.2);
      for (const [name, draw] of Object.entries(shapes)) {
        if (lit.includes(name) === wanted) {
          ctx.beginPath();
          draw();
          ctx.fill();
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function letter(char, x, y, w, h, t, skew) {
    const strokes = LETTERS[char] || [];
    ctx.save();
    ctx.translate(x, y + h);
    ctx.transform(1, 0, -skew, 1, 0, 0);
    ctx.translate(0, -h);
    ctx.lineWidth = t;
    ctx.lineCap = "butt";
    ctx.lineJoin = "miter";
    for (const [colour, offset] of [["rgba(21, 24, 26, 0.16)", t * 0.12], [C.ink, 0]]) {
      ctx.strokeStyle = colour;
      for (const line of strokes) {
        ctx.beginPath();
        line.forEach(([px, py], i) => {
          const [sx, sy] = [offset + px * w, offset * 1.2 + py * h];
          return i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy);
        });
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /* ---------- the case, printing and dial ---------- */

  function bezel() {
    ctx.fillStyle = C.body;
    ctx.fillRect(-60, -60, 900, 900);

    const fill = ctx.createLinearGradient(0, 57, 0, 598);
    fill.addColorStop(0, C.bezelTop);
    fill.addColorStop(1, C.bezelBottom);
    ctx.fillStyle = fill;
    polygon(OCTAGON);
    ctx.fill();

    // The thin silver edge of the glass
    const edge = ctx.createLinearGradient(60, 57, 644, 598);
    edge.addColorStop(0, "#c9ced6");
    edge.addColorStop(0.5, "#6a707a");
    edge.addColorStop(1, "#b8bec6");
    ctx.strokeStyle = edge;
    ctx.lineWidth = 3.5;
    ctx.lineJoin = "round";
    polygon(OCTAGON);
    ctx.stroke();
  }

  function printing() {
    const wide = { stretch: 1.32 };
    print("WR100M", 245, 79, 25, C.gold, { ...wide, fit: 135 });
    print("CASIO", 475, 88, 34, C.cream, { stretch: 1.22, family: WIDE, fit: 131 });
    print("ADJUST", 82, 247, 23, C.gold, { ...wide, rotate: -90, fit: 121 });
    print("MODE", 86, 453, 23, C.gold, { ...wide, rotate: -90, fit: 93 });
    print("LIGHT", 618, 193, 23, C.gold, { ...wide, rotate: 90, fit: 96 });
    print("SEARCH", 618, 432, 23, C.gold, { ...wide, rotate: 90, fit: 135 });
    print("10 YEAR BATTERY", 218, 373, 19, C.gold, { stretch: 1.14, fit: 187 });
    print("ALARM", 216, 570, 25, C.gold, { ...wide, fit: 113 });
    print("CHRONO", 475, 570, 25, C.gold, { ...wide, fit: 136 });

    // The WR badge
    ctx.strokeStyle = C.red;
    ctx.lineWidth = 3.2;
    polygon([[300, 556], [382, 556], [389, 571], [380, 586], [302, 586], [293, 571]]);
    ctx.stroke();
    print("WR", 341, 572, 26, C.red, { style: "italic", weight: 800, spacing: 1 });
  }

  // A tapered hand, drawn pointing at an angle measured clockwise from 12 o'clock.
  function hand(angle, from, to, innerWidth, outerWidth) {
    ctx.save();
    ctx.translate(DIAL.x, DIAL.y);
    ctx.rotate((angle * Math.PI) / 180);
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.moveTo(-innerWidth, -from);
    ctx.lineTo(-outerWidth, -to);
    ctx.lineTo(outerWidth, -to);
    ctx.lineTo(innerWidth, -from);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const easeOutBack = (x) => 1 + 1.9 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2);

  function dial(now) {
    // The module with its four corner brackets and screws
    ctx.fillStyle = C.panel;
    roundedRect(100, 100, 250, 250, 22);
    ctx.fill();
    ctx.strokeStyle = C.black;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = C.bracket;
    for (const [cx, cy, sx, sy] of [[106, 106, 1, 1], [344, 106, -1, 1], [106, 344, 1, -1], [344, 344, -1, -1]]) {
      polygon([[cx, cy], [cx + 70 * sx, cy], [cx, cy + 70 * sy]]);
      ctx.fill();
    }
    for (const [sx, sy] of [[122, 129], [324, 129], [122, 326], [324, 326]]) {
      ctx.fillStyle = "#0a0b10";
      ctx.beginPath();
      ctx.arc(sx, sy, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#31343e";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#1d2029";
      ctx.beginPath();
      ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Black ring with gold marks and numbers
    ctx.fillStyle = "#0e0f15";
    ctx.beginPath();
    ctx.arc(DIAL.x, DIAL.y, 129, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#2a2d37";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = C.gold;
    for (let i = 0; i < 60; i++) {
      const cardinal = i % 15 === 0;
      const five = i % 5 === 0;
      ctx.save();
      ctx.translate(DIAL.x, DIAL.y);
      ctx.rotate((i * 6 * Math.PI) / 180);
      if (cardinal) ctx.fillRect(-4.5, -105, 9, 9);
      else if (five) ctx.fillRect(-3, -107, 6, 11);
      else ctx.fillRect(-1.2, -104, 2.4, 5.5);
      ctx.restore();
    }
    for (let k = 0; k < 12; k++) {
      const angle = k * 30;
      const radians = (angle * Math.PI) / 180;
      const text = k === 0 ? "60" : String(k * 5).padStart(2, "0");
      // Numbers on the lower half are turned so they stay readable
      const rotation = angle <= 90 || angle >= 270 ? angle : angle - 180;
      print(text, DIAL.x + Math.sin(radians) * 117, DIAL.y - Math.cos(radians) * 117, 16.5, C.gold,
        { rotate: rotation, spacing: 0.4, stretch: 1.1 });
    }

    // The LCD circle with its crosshair
    ctx.beginPath();
    ctx.arc(DIAL.x, DIAL.y, 94, 0, Math.PI * 2);
    lcdFill(DIAL.y - 94, DIAL.y + 94);
    ctx.save();
    ctx.beginPath();
    ctx.arc(DIAL.x, DIAL.y, 94, 0, Math.PI * 2);
    ctx.clip();
    recess(DIAL.x - 94, DIAL.y - 94, 188, 24);

    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(DIAL.x, DIAL.y, 73, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(DIAL.x, DIAL.y - 94);
    ctx.lineTo(DIAL.x, DIAL.y + 94);
    ctx.moveTo(DIAL.x - 94, DIAL.y);
    ctx.lineTo(DIAL.x + 94, DIAL.y);
    ctx.stroke();
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.arc(DIAL.x, DIAL.y, 30, 0, Math.PI * 2);
    ctx.fill();

    // Hour, minute and second hands. The seconds hand ticks forward with a small bounce.
    const hour = Number(now.hours) % 12;
    const minute = Number(now.minutes);
    const second = Number(now.seconds);
    const sinceTick = now.time % 1000;
    const eased = easeOutBack(Math.min(1, sinceTick / 170));
    hand(hour * 30 + minute * 0.5, 36, 72, 4.2, 0.9);
    hand(minute * 6 + second * 0.1, 34, 89, 3.6, 0.8);
    hand((second - 1) * 6 + 6 * eased, 76, 94, 1.8, 1.8);
    ctx.restore();
  }

  /* ---------- the LCD windows ---------- */

  function indicatorWindow() {
    ctx.fillStyle = C.black;
    roundedRect(363, 106, 238, 76, 14);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(380, 114);
    ctx.lineTo(578, 114);
    ctx.lineTo(592, 128);
    ctx.lineTo(592, 164);
    ctx.lineTo(580, 176);
    ctx.lineTo(380, 176);
    ctx.quadraticCurveTo(372, 176, 372, 168);
    ctx.lineTo(372, 122);
    ctx.quadraticCurveTo(372, 114, 380, 114);
    ctx.closePath();
    lcdFill(114, 176);
    recess(372, 114, 220, 10);

    ctx.fillStyle = C.ink;
    ctx.fillRect(374, 143, 218, 2.6);
    print("MUTE", 483, 130, 20, C.ink, { weight: 800, stretch: 1.5, fit: 112, family: '"Segoe UI", Arial, sans-serif' });
    print("ALM", 432, 159, 21, C.ink, { weight: 800, stretch: 1.5, fit: 80, family: '"Segoe UI", Arial, sans-serif' });
    print("SIG", 538, 159, 21, C.ink, { weight: 800, stretch: 1.5, fit: 77, family: '"Segoe UI", Arial, sans-serif' });
  }

  function mapWindow(now) {
    ctx.fillStyle = C.black;
    roundedRect(363, 187, 238, 140, 16);
    ctx.fill();

    roundedRect(373, 196, 218, 118, 10);
    lcdFill(196, 314);
    ctx.save();
    roundedRect(373, 196, 218, 118, 10);
    ctx.clip();
    recess(373, 196, 218, 12);

    // Continents, with the dark time-zone segments blinking once a second
    const { x, y, cell, rows } = WORLD_MAP;
    rows.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) {
        const mark = row[c];
        if (mark === ".") continue;
        ctx.fillStyle = mark === "@" && now.colon ? C.zone : C.land;
        ctx.fillRect(x + c * cell, y + r * cell, cell + 0.2, cell + 0.2);
      }
    });

    // Dotted grid, and the solid line
    ctx.strokeStyle = "rgba(21, 24, 26, 0.55)";
    ctx.lineWidth = 1.1;
    ctx.setLineDash([1.2, 3.4]);
    ctx.beginPath();
    for (const gx of [405, 465, 517, 569]) {
      ctx.moveTo(gx, 198);
      ctx.lineTo(gx, 313);
    }
    for (const gy of [222, 245, 289]) {
      ctx.moveTo(374, gy);
      ctx.lineTo(590, gy);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = C.ink;
    ctx.fillRect(373, 269, 218, 2.4);
    ctx.restore();
  }

  function dateWindow(now) {
    // One black frame around the date row and the time window, with the step between them
    ctx.fillStyle = C.black;
    polygon([[124, 392], [306, 392], [342, 358], [350, 332], [592, 332], [604, 342], [604, 532], [592, 546], [124, 546], [112, 534], [112, 404]]);
    ctx.fill();

    polygon([[351, 366], [377, 338], [590, 338], [590, 402], [351, 402]]);
    lcdFill(338, 402);
    ctx.save();
    polygon([[351, 366], [377, 338], [590, 338], [590, 402], [351, 402]]);
    ctx.clip();
    recess(351, 338, 240, 12);
    ctx.restore();

    ctx.fillStyle = C.ink;
    ctx.fillRect(469, 340, 2.4, 60);
    ctx.fillRect(351, 400, 240, 2);

    const day = DAY_NAMES[now.day];
    [...day].forEach((char, i) => {
      digit(" ", 368 + i * 32, 352, 24, 40, 4.4, 0.14); // the unlit segments behind each letter
      letter(char, 368 + i * 32, 352, 24, 40, 4.2, 0.14);
    });

    const monthDay = `${Number(now.mm)}-${Number(now.dd)}`;
    const slots = monthDay.length;
    const digitWidth = Math.min(19, (92 - (slots - 1) * 6) / slots);
    [...monthDay].forEach((char, i) => digit(char, 486 + i * (digitWidth + 6), 352, digitWidth, 40, 4.6, 0.16));
  }

  function timeWindow(now) {
    roundedRect(122, 401, 468, 134, 8);
    lcdFill(401, 535);
    ctx.save();
    roundedRect(122, 401, 468, 134, 8);
    ctx.clip();
    recess(122, 401, 468, 14);
    ctx.restore();

    // 12 hour time
    const hour = Number(now.hours) % 12 || 12;
    const hours = String(hour).padStart(2, " ");
    if (Number(now.hours) >= 12) print("PM", 160, 441, 27, C.ink, { weight: 800, fit: 50, family: '"Segoe UI", Arial, sans-serif' });

    const top = 412;
    const height = 111;
    digit(hours[0], 162, top, 52, height, 18, 0.17);
    digit(hours[1], 228, top, 52, height, 18, 0.17);
    digit(now.minutes[0], 328, top, 52, height, 18, 0.17);
    digit(now.minutes[1], 394, top, 52, height, 18, 0.17);
    if (now.colon) {
      ctx.fillStyle = "rgba(21, 24, 26, 0.16)";
      ctx.fillRect(309.5, 445.5, 11, 11);
      ctx.fillRect(303.5, 489.5, 11, 11);
      ctx.fillStyle = C.ink;
      ctx.fillRect(308, 444, 11, 11);
      ctx.fillRect(302, 488, 11, 11);
    }

    // Small seconds
    digit(now.seconds[0], 478, 445, 36, 79, 12, 0.22);
    digit(now.seconds[1], 522, 445, 36, 79, 12, 0.22);
  }

  function artwork(context, now) {
    ctx = context;
    light = backlight(now.time);

    bezel();
    printing();
    dial(now);
    indicatorWindow();
    mapWindow(now);
    dateWindow(now);
    timeWindow(now);

    // The backlight spills a faint green onto the bezel
    if (light > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const spill = ctx.createRadialGradient(350, 330, 80, 350, 330, 380);
      spill.addColorStop(0, `rgba(120, 255, 150, ${0.1 * light})`);
      spill.addColorStop(1, "rgba(120, 255, 150, 0)");
      ctx.fillStyle = spill;
      ctx.fillRect(-60, -60, 900, 900);
      ctx.restore();
    }
  }

  function draw(context, now) {
    context.fillStyle = C.body;
    context.fillRect(0, 0, SIZE, SIZE);
    context.save();
    context.translate(SIZE / 2, SIZE / 2);
    context.scale(SCALE, SCALE);
    context.translate(-PHOTO_CENTRE.x, -PHOTO_CENTRE.y);
    artwork(context, now);
    context.restore();
  }

  return { id: "casio-world", name: "Casio World Time", animated: true, draw, artwork };
})();
