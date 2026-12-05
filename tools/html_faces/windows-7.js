// Windows 7 watch face: blue light wallpaper, an Aero glass window, Start orb and taskbar.
const Windows7Face = (() => {
  const C = {
    white: "#ffffff",
    black: "#1b1b1b",
    value: "#0b5394",
    track: "#e6e6e6",
    trackBorder: "#a8a8a8",
  };
  const FONT = '"Segoe UI", Inter, system-ui, sans-serif';

  let ctx;

  function box(x, y, w, h, radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
  }

  function outline(x, y, w, h, radius, color, lineWidth = 1) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.stroke();
  }

  // Top-to-bottom gradient from a list of [position, color] stops.
  function gradient(top, bottom, stops) {
    const fill = ctx.createLinearGradient(0, top, 0, bottom);
    stops.forEach(([position, color]) => fill.addColorStop(position, color));
    return fill;
  }

  function glow(x, y, radius, color) {
    const fill = ctx.createRadialGradient(x, y, 0, x, y, radius);
    fill.addColorStop(0, color);
    fill.addColorStop(1, "rgba(255, 255, 255, 0)");
    box(x - radius, y - radius, radius * 2, radius * 2, radius, fill);
  }

  function width(str, size, weight = 400) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    return ctx.measureText(str).width;
  }

  function write(str, x, y, size, color, weight = 400, shadow = "") {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.save();
    if (shadow) {
      ctx.shadowColor = shadow;
      ctx.shadowBlur = 12;
    }
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  /* ---------- wallpaper ---------- */

  function wallpaper() {
    const sky = ctx.createRadialGradient(180, 175, 10, 180, 175, 250);
    sky.addColorStop(0, "#8fe0fb");
    sky.addColorStop(0.35, "#2f9fdc");
    sky.addColorStop(0.75, "#0f5ca6");
    sky.addColorStop(1, "#07356b");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, SIZE, SIZE);

    // Sweeping bands of light
    for (const [startY, bend, endY, alpha] of [[300, 150, 60, 0.16], [340, 220, 120, 0.12], [90, 170, 330, 0.08]]) {
      ctx.fillStyle = `rgba(220, 250, 255, ${alpha})`;
      ctx.beginPath();
      ctx.moveTo(0, startY);
      ctx.quadraticCurveTo(180, bend, SIZE, endY);
      ctx.quadraticCurveTo(180, bend + 45, 0, startY + 14);
      ctx.fill();
    }
    glow(180, 175, 120, "rgba(255, 255, 255, 0.35)");

    // A few green leaves drifting in from the lower corners
    for (const [x, y, angle] of [[34, 262, -0.6], [58, 285, -0.2], [322, 252, 0.7], [300, 283, 0.25]]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = gradient(-6, 6, [[0, "#c6ec5c"], [1, "#4d9a1c"]]);
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // The four-colour waving flag, drawn on a 20x18 grid.
  function flag(x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 20, size / 20);
    const panes = [
      ["#f4642c", 0, 1],
      ["#8fcf3c", 10.5, 1],
      ["#3d9df0", 0, 10],
      ["#ffc425", 10.5, 10],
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

  /* ---------- Aero window ---------- */

  function captionButton(x, y, w, symbol, top, bottom) {
    box(x, y, w, 15, [0, 0, 3, 3], gradient(y, y + 15, [[0, top], [1, bottom]]));
    outline(x + 0.5, y + 0.5, w - 1, 14, [0, 0, 3, 3], "rgba(20, 40, 70, 0.55)");

    ctx.strokeStyle = C.white;
    ctx.lineWidth = 2;
    ctx.beginPath();
    const middle = x + w / 2;
    if (symbol === "minimise") {
      ctx.moveTo(middle - 4, y + 10);
      ctx.lineTo(middle + 4, y + 10);
    } else if (symbol === "maximise") {
      ctx.rect(middle - 4, y + 4, 8, 7);
    } else {
      ctx.moveTo(middle - 4, y + 4);
      ctx.lineTo(middle + 4, y + 11);
      ctx.moveTo(middle + 4, y + 4);
      ctx.lineTo(middle - 4, y + 11);
    }
    ctx.stroke();
  }

  function field(label, value, y) {
    write(label, 78, y, 16, C.black);
    write(value, 282 - width(value, 16, 600), y, 16, C.value, 600);
  }

  function glassWindow(now) {
    const x = 62;
    const y = 134;
    const w = SIZE - x * 2;
    const h = 154;

    // Frosted frame with a soft drop shadow
    ctx.save();
    ctx.shadowColor = "rgba(0, 20, 50, 0.55)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 4;
    box(x, y, w, h, 8, "rgba(185, 218, 248, 0.62)");
    ctx.restore();
    box(x, y, w, 30, [8, 8, 0, 0],
      gradient(y, y + 30, [[0, "rgba(255, 255, 255, 0.55)"], [0.5, "rgba(255, 255, 255, 0.12)"], [1, "rgba(255, 255, 255, 0.25)"]]));
    outline(x + 0.5, y + 0.5, w - 1, h - 1, 8, "rgba(10, 30, 60, 0.7)");
    outline(x + 1.5, y + 1.5, w - 3, h - 3, 7, "rgba(255, 255, 255, 0.75)");

    flag(x + 9, y + 8, 15);
    write("My Watch", x + 30, y + 16, 14, C.black, 400, C.white);

    captionButton(x + w - 86, y + 2, 23, "minimise", "#d9e9f8", "#6d93bb");
    captionButton(x + w - 63, y + 2, 23, "maximise", "#d9e9f8", "#6d93bb");
    captionButton(x + w - 40, y + 2, 34, "close", "#f3a08d", "#b4301c");

    box(x + 7, y + 30, w - 14, h - 37, 1, C.white);
    outline(x + 6.5, y + 29.5, w - 13, h - 36, 1, "rgba(30, 60, 100, 0.6)");

    field("Steps", String(now.steps), 178);
    field("Heart rate", `${now.heartRate} bpm`, 200);
    field("Battery", `${now.battery}%`, 222);

    // Step goal, shown with the glossy green progress bar.
    const progress = now.steps / now.stepGoal;
    field("Step goal", `${Math.floor(progress * 100)}%`, 244);
    box(78, 260, 204, 16, 2, C.track);
    box(79, 261, 202 * Math.min(1, progress), 14, 2,
      gradient(261, 275, [[0, "#b9f2a8"], [0.45, "#52d33c"], [0.5, "#17b41a"], [1, "#5fdd55"]]));
    outline(78.5, 260.5, 203, 15, 2, C.trackBorder);
  }

  /* ---------- taskbar ---------- */

  function startOrb(x, y, radius) {
    ctx.save();
    ctx.shadowColor = "rgba(120, 220, 255, 0.9)";
    ctx.shadowBlur = 10;
    const body = ctx.createRadialGradient(x, y + radius * 0.5, 1, x, y, radius);
    body.addColorStop(0, "#7fe3ff");
    body.addColorStop(0.45, "#1d72b8");
    body.addColorStop(1, "#0a2a55");
    box(x - radius, y - radius, radius * 2, radius * 2, radius, body);
    ctx.restore();
    outline(x - radius, y - radius, radius * 2, radius * 2, radius, "rgba(190, 230, 255, 0.8)", 1.5);
    flag(x - radius * 0.62, y - radius * 0.55, radius * 1.25);
    // Gloss across the top half
    ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
    ctx.beginPath();
    ctx.ellipse(x, y - radius * 0.48, radius * 0.72, radius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function folderIcon(x, y) {
    box(x, y - 10, 12, 6, 2, "#d9a93f");
    box(x, y - 7, 28, 18, 2, gradient(y - 7, y + 11, [[0, "#fbe49a"], [1, "#e0ac3c"]]));
    box(x + 3, y + 2, 22, 6, 2, "#7fc3ee");
  }

  function taskbar(now) {
    // The round face needs a taller bar, with its items pulled in from the edge.
    const top = now.circle ? 298 : 316;
    const middle = now.circle ? 319 : 338;

    ctx.fillStyle = gradient(top, top + 44,
      [[0, "rgba(120, 170, 215, 0.85)"], [0.45, "rgba(40, 84, 128, 0.88)"], [0.5, "rgba(16, 48, 86, 0.9)"], [1, "rgba(30, 70, 112, 0.92)"]]);
    ctx.fillRect(0, top, SIZE, SIZE - top);
    ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
    ctx.fillRect(0, top, SIZE, 1);

    startOrb(now.circle ? 126 : 30, middle, 17);
    if (!now.circle) folderIcon(64, middle);

    // Clock with the date under it, as in the notification area
    const centre = now.circle ? 214 : 308;
    const time = now.hours + (now.colon ? ":" : " ") + now.minutes;
    const date = `${now.day} ${now.dd} ${now.month}`;
    write(time, centre - width(`${now.hours}:${now.minutes}`, 15) / 2, middle - 8, 15, C.white);
    write(date, centre - width(date, 13) / 2, middle + 9, 13, C.white);
  }

  function draw(context, now) {
    ctx = context;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    wallpaper();

    // Large time and date. The colon blinks once a second.
    const shadow = "rgba(0, 25, 60, 0.85)";
    const timeX = (SIZE - width(`${now.hours}:${now.minutes}`, 68, 300)) / 2;
    const colonX = timeX + width(now.hours, 68, 300);
    write(now.hours, timeX, 66, 68, C.white, 300, shadow);
    if (now.colon) write(":", colonX, 66, 68, C.white, 300, shadow);
    write(now.minutes, colonX + width(":", 68, 300), 66, 68, C.white, 300, shadow);

    const date = `${now.day}, ${now.dd} ${now.month}`;
    write(date, (SIZE - width(date, 20)) / 2, 112, 20, C.white, 400, shadow);

    glassWindow(now);
    taskbar(now);
  }

  return { id: "windows-7", name: "Windows 7", draw };
})();
