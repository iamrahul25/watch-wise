// Windows 8.1 watch face: the Start screen, with each reading on a flat live tile.
const Windows8Face = (() => {
  const C = {
    background: "#1c0d52",
    accent: "#2a1a6b",
    white: "#ffffff",
    blue: "#2d7de0",
    teal: "#00827f",
    green: "#008a17",
    red: "#c1184a",
    orange: "#d24726",
    purple: "#6a3fc4",
  };
  const FONT = '"Segoe UI", Inter, system-ui, sans-serif';

  let ctx;

  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  function shape(color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
  }

  function width(str, size, weight = 400) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    return ctx.measureText(str).width;
  }

  function write(str, x, y, size, weight = 400) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = C.white;
    ctx.fillText(str, x, y);
  }

  // Flat geometric shapes behind the tiles.
  function wallpaper() {
    rect(0, 0, SIZE, SIZE, C.background);
    shape(C.accent, [[0, 250], [130, 130], [260, 360], [0, 360]]);
    shape(C.accent, [[250, 0], [360, 0], [360, 190]]);
  }

  // The flat four-pane logo, drawn on a 20x20 grid.
  function logo(x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 20, size / 20);
    shape(C.white, [[0, 2.9], [8.4, 1.7], [8.4, 9.5], [0, 9.5]]);
    shape(C.white, [[9.5, 1.55], [20, 0], [20, 9.5], [9.5, 9.5]]);
    shape(C.white, [[0, 10.5], [8.4, 10.5], [8.4, 18.3], [0, 17.1]]);
    shape(C.white, [[9.5, 10.5], [20, 10.5], [20, 20], [9.5, 18.45]]);
    ctx.restore();
  }

  // The small account picture beside "Start".
  function account(x, y) {
    rect(x, y, 24, 24, C.teal);
    ctx.fillStyle = C.white;
    ctx.beginPath();
    ctx.arc(x + 12, y + 9, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + 12, y + 24, 9, 8, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  }

  function heartIcon(x, y, size) {
    ctx.fillStyle = C.white;
    ctx.beginPath();
    ctx.moveTo(x, y + size * 0.75);
    ctx.bezierCurveTo(x - size * 1.35, y - size * 0.15, x - size * 0.55, y - size * 0.95, x, y - size * 0.3);
    ctx.bezierCurveTo(x + size * 0.55, y - size * 0.95, x + size * 1.35, y - size * 0.15, x, y + size * 0.75);
    ctx.fill();
  }

  function batteryIcon(x, y, level) {
    ctx.strokeStyle = C.white;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y - 7, 24, 14);
    rect(x + 25, y - 3, 3, 6, C.white);
    rect(x + 2.5, y - 4.5, (19 * level) / 100, 9, C.white);
  }

  // The tiles are laid out inside the round face; the square face scales them up.
  function tiles(now) {
    write("Start", 66, 58, 30, 300);
    account(272, 46);

    // Time: the wide tile
    rect(60, 76, 240, 86, C.blue);
    const time = `${now.hours}:${now.minutes}`;
    const x = (SIZE - width(time, 68, 300)) / 2;
    const colonX = x + width(now.hours, 68, 300);
    write(now.hours, x, 117, 68, 300);
    if (now.colon) write(":", colonX, 117, 68, 300);
    write(now.minutes, colonX + width(":", 68, 300), 117, 68, 300);
    logo(68, 140, 15);

    // Date, as the calendar tile
    rect(60, 168, 117, 70, C.purple);
    write(now.dd, 68, 197, 40, 300);
    write(now.day, 124, 188, 16, 600);
    write(now.month, 124, 208, 16);
    write("Calendar", 68, 227, 12);

    // Steps, with the goal as a bar along the tile
    const progress = now.steps / now.stepGoal;
    rect(183, 168, 117, 70, C.green);
    write(String(now.steps), 191, 191, 30, 300);
    rect(191, 211, 101, 5, "rgba(255, 255, 255, 0.3)");
    rect(191, 211, 101 * Math.min(1, progress), 5, C.white);
    write("Steps", 191, 227, 12);
    const goal = `${Math.floor(progress * 100)}%`;
    write(goal, 292 - width(goal, 12), 227, 12);

    // Heart rate. The icon beats with the colon.
    rect(60, 244, 117, 64, C.red);
    write(String(now.heartRate), 68, 267, 32, 300);
    heartIcon(150, 266, now.colon ? 14 : 11);
    write("Heart rate (bpm)", 68, 296, 12);

    // Battery
    rect(183, 244, 117, 64, C.orange);
    write(`${now.battery}%`, 191, 267, 32, 300);
    batteryIcon(262, 267, now.battery);
    write("Battery", 191, 296, 12);
  }

  function draw(context, now) {
    ctx = context;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    wallpaper();

    ctx.save();
    if (!now.circle) {
      // Grow the tiles to use the corners of the square.
      ctx.translate(SIZE / 2, SIZE / 2);
      ctx.scale(1.3, 1.3);
      ctx.translate(-SIZE / 2, -177);
    }
    tiles(now);
    ctx.restore();
  }

  return { id: "windows-8", name: "Windows 8.1", draw };
})();
