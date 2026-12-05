// Windows XP watch face: green hills under a blue sky, a Luna window and the taskbar.
const WindowsXpFace = (() => {
  const C = {
    white: "#ffffff",
    black: "#1a1a1a",
    body: "#ece9d8",
    frame: "#0855dd",
    value: "#0a3cc4",
    fieldBorder: "#7f9db9",
    progress: "#35c735",
    red: "#d8201c",
  };
  const FONT = 'Tahoma, "Segoe UI", Verdana, sans-serif';
  const TITLE_FONT = '"Trebuchet MS", Tahoma, sans-serif';

  let ctx;

  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  function box(x, y, w, h, radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
  }

  // Top-to-bottom gradient from a list of [position, color] stops.
  function gradient(top, bottom, stops) {
    const fill = ctx.createLinearGradient(0, top, 0, bottom);
    stops.forEach(([position, color]) => fill.addColorStop(position, color));
    return fill;
  }

  function write(str, x, y, size, color, { weight = 400, family = FONT, style = "", shadow = false } = {}) {
    ctx.font = `${style} ${weight} ${size}px ${family}`;
    if (shadow) {
      ctx.fillStyle = "rgba(0, 30, 80, 0.65)";
      ctx.fillText(str, x + size / 28 + 0.5, y + size / 28 + 0.5);
    }
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
    return x + ctx.measureText(str).width;
  }

  function width(str, size, weight = 400) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    return ctx.measureText(str).width;
  }

  /* ---------- wallpaper ---------- */

  function cloud(x, y, scale) {
    for (const [dx, dy, r] of [[0, 0, 16], [18, -7, 20], [40, -1, 15], [20, 5, 18]]) {
      const cx = x + dx * scale;
      const cy = y + dy * scale;
      const puff = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * scale);
      puff.addColorStop(0, "rgba(255, 255, 255, 0.75)");
      puff.addColorStop(1, "rgba(255, 255, 255, 0)");
      box(cx - r * scale, cy - r * scale, r * scale * 2, r * scale * 2, r * scale, puff);
    }
  }

  function hill(points, top, stops) {
    ctx.fillStyle = gradient(top, SIZE, stops);
    ctx.beginPath();
    ctx.moveTo(0, points[0]);
    ctx.bezierCurveTo(100, points[1], 230, points[2], SIZE, points[3]);
    ctx.lineTo(SIZE, SIZE);
    ctx.lineTo(0, SIZE);
    ctx.fill();
  }

  function wallpaper() {
    rect(0, 0, SIZE, SIZE, gradient(0, 270, [[0, "#1f5fc9"], [0.55, "#4d93e6"], [1, "#bfdcf7"]]));
    cloud(18, 120, 1.5);
    cloud(268, 92, 1.4);
    cloud(290, 190, 1.1);
    cloud(40, 200, 0.9);
    hill([250, 215, 285, 225], 225, [[0, "#5f9a2c"], [1, "#2f6a14"]]);
    hill([300, 305, 215, 265], 245, [[0, "#9fd13a"], [0.5, "#5ea61f"], [1, "#35750f"]]);
  }

  /* ---------- window ---------- */

  // The four-colour waving flag, drawn on a 20x18 grid.
  function flag(x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 20, size / 20);
    const panes = [
      ["#f4511e", 0, 1],
      ["#7cc142", 10.5, 1],
      ["#2f8fe8", 0, 10],
      ["#fdbb12", 10.5, 10],
    ];
    for (const [color, px, py] of panes) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(px, py + 1);
      ctx.quadraticCurveTo(px + 4.5, py - 2, px + 9, py + 0.5);
      ctx.lineTo(px + 9, py + 8);
      ctx.quadraticCurveTo(px + 4.5, py + 5.5, px, py + 8.5);
      ctx.fill();
    }
    ctx.restore();
  }

  // Minimise, maximise and close buttons.
  function titleButton(x, y, symbol, colors) {
    box(x, y, 18, 18, 4, C.white);
    box(x + 1, y + 1, 16, 16, 3, gradient(y, y + 18, colors));

    ctx.strokeStyle = C.white;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (symbol === "minimise") {
      ctx.moveTo(x + 4, y + 13);
      ctx.lineTo(x + 10, y + 13);
    } else if (symbol === "maximise") {
      ctx.rect(x + 5, y + 5, 8, 8);
    } else {
      ctx.moveTo(x + 5, y + 5);
      ctx.lineTo(x + 13, y + 13);
      ctx.moveTo(x + 13, y + 5);
      ctx.lineTo(x + 5, y + 13);
    }
    ctx.stroke();
  }

  function field(label, value, y) {
    write(label, 76, y, 16, C.black);
    write(value, 284 - width(value, 16, 700), y, 16, C.value, { weight: 700 });
  }

  function propertiesWindow(now) {
    const x = 62;
    const y = 134;
    const w = SIZE - x * 2;

    box(x + 4, y + 5, w, 150, [9, 9, 2, 2], "rgba(0, 0, 0, 0.3)"); // shadow
    box(x, y, w, 150, [9, 9, 2, 2], C.frame);
    box(x, y, w, 28, [9, 9, 0, 0],
      gradient(y, y + 28, [[0, "#0a52d6"], [0.15, "#3a94ff"], [0.45, "#0b5be6"], [0.9, "#0a6cf5"], [1, "#0643b8"]]));
    rect(x + 3, y + 28, w - 6, 119, C.body);

    flag(x + 8, y + 6, 16);
    write("My Watch", x + 29, y + 15, 14, C.white, { weight: 700, family: TITLE_FONT, shadow: true });

    const blue = [[0, "#5d93f5"], [1, "#1f4fc4"]];
    titleButton(x + w - 66, y + 5, "minimise", blue);
    titleButton(x + w - 45, y + 5, "maximise", blue);
    titleButton(x + w - 24, y + 5, "close", [[0, "#f08a6c"], [1, "#c03316"]]);

    field("Steps:", String(now.steps), 177);
    field("Heart rate:", `${now.heartRate} bpm`, 199);
    field("Battery:", `${now.battery}%`, 221);

    // Step goal, shown with the blocky green progress bar.
    const progress = now.steps / now.stepGoal;
    field("Step goal:", `${Math.floor(progress * 100)}%`, 243);
    box(76, 256, 208, 18, 3, C.fieldBorder);
    box(77, 257, 206, 16, 2, C.white);
    const blocks = Math.round(Math.min(1, progress) * 20);
    for (let i = 0; i < blocks; i++) {
      rect(80 + i * 10, 259, 8, 12,
        gradient(259, 271, [[0, "#a6eca6"], [0.4, C.progress], [1, "#8be08b"]]));
    }
  }

  /* ---------- taskbar ---------- */

  function taskbar(now) {
    // The round face needs a taller bar, with its items pulled in from the edge.
    const top = now.circle ? 297 : 316;
    const middle = now.circle ? 317 : 338;
    const startX = now.circle ? 88 : 0;
    const trayX = now.circle ? 197 : 262;
    const trayWidth = now.circle ? 76 : SIZE - trayX;

    rect(0, top, SIZE, SIZE - top,
      gradient(top, top + 44, [[0, "#3f8cf3"], [0.12, "#2a66dd"], [0.8, "#245edb"], [1, "#1941a5"]]));

    // Start button
    box(startX, middle - 17, 100, 34, now.circle ? 12 : [0, 14, 14, 0],
      gradient(middle - 17, middle + 17, [[0, "#6fcf6a"], [0.2, "#3fa63c"], [0.8, "#37982f"], [1, "#23701f"]]));
    flag(startX + 10, middle - 10, 21);
    write("start", startX + 37, middle, 20, C.white,
      { weight: 700, style: "italic", family: TITLE_FONT, shadow: true });

    // Notification area with the clock
    box(trayX, middle - 17, trayWidth, 34, now.circle ? 8 : 0,
      gradient(middle - 17, middle + 17, [[0, "#38c0f5"], [0.2, "#1393e6"], [1, "#0f7fd6"]]));
    const time = now.hours + (now.colon ? ":" : " ") + now.minutes;
    const clockWidth = width(`${now.hours}:${now.minutes}`, 17);
    write(time, trayX + (trayWidth - clockWidth) / 2, middle, 17, C.white);
  }

  function draw(context, now) {
    ctx = context;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    wallpaper();

    // Large time and date on the desktop. The colon blinks once a second.
    const options = { weight: 700, shadow: true };
    const timeX = (SIZE - width(`${now.hours}:${now.minutes}`, 68, 700)) / 2;
    const colonX = timeX + width(now.hours, 68, 700);
    write(now.hours, timeX, 66, 68, C.white, options);
    if (now.colon) write(":", colonX, 66, 68, C.white, options);
    write(now.minutes, colonX + width(":", 68, 700), 66, 68, C.white, options);

    const date = `${now.day}, ${now.dd} ${now.month}`;
    write(date, (SIZE - width(date, 20, 700)) / 2, 112, 20, C.white, options);

    propertiesWindow(now);
    taskbar(now);
  }

  return { id: "windows-xp", name: "Windows XP", draw };
})();
