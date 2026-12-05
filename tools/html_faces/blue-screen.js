// Windows 10 blue screen watch face. The step goal is the "% complete" figure.
const BlueScreenFace = (() => {
  const C = {
    blue: "#0076e5",
    white: "#ffffff",
    pale: "#cfe5fb",
  };
  const FONT = '"Segoe UI", Inter, system-ui, sans-serif';

  // A real QR code for https://www.windows.com/stopcode (25x25 modules).
  const QR = [
    "#######.##.#.#.##.#######",
    "#.....#.###.....#.#.....#",
    "#.###.#.##....#...#.###.#",
    "#.###.#.#..#.##.#.#.###.#",
    "#.###.#....#.#.##.#.###.#",
    "#.....#.#.#.#.#...#.....#",
    "#######.#.#.#.#.#.#######",
    ".........###..##.........",
    "##..###..##...#....#.####",
    "...#.#..#..#..####..##.#.",
    "#.########.######..####..",
    "##...#.###..#.....##..##.",
    "#.#..##....##..#.##..####",
    "##.#...##..#.#####..#..#.",
    "......#.####.#.#...####..",
    "..###...#.###.###.###.##.",
    "##...####.#....########..",
    "........##.#..#.#...#....",
    "#######..#.####.#.#.#....",
    "#.....#.###...#.#...####.",
    "#.###.#.##......#######.#",
    "#.###.#...##..###.##..#..",
    "#.###.#...###.#.###..#.#.",
    "#.....#.#...#.#...######.",
    "#######.##.##.##......###",
  ];
  const MODULE = 2.5;

  let ctx;

  function write(str, x, y, size, color = C.white, weight = 400) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function width(str, size, weight = 400) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    return ctx.measureText(str).width;
  }

  // The ":(" traced from the error screen, scaled to the given height.
  function sadFace(left, top, height) {
    ctx.save();
    ctx.translate(left, top);
    ctx.scale(height / 322, height / 322);
    ctx.translate(-86, -48);
    ctx.fillStyle = C.white;

    for (const y of [165, 303]) {
      ctx.beginPath();
      ctx.ellipse(109.5, y, 23.5, 22.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.beginPath();
    ctx.moveTo(192, 48);
    ctx.bezierCurveTo(139, 140, 139, 283, 192, 370);
    ctx.lineTo(222, 370);
    ctx.bezierCurveTo(171, 283, 171, 140, 222, 48);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function qrCode(left, top) {
    ctx.fillStyle = C.white;
    QR.forEach((row, r) => {
      // Fill whole runs at once so no seams show between modules.
      for (const run of row.matchAll(/#+/g)) {
        ctx.fillRect(left + run.index * MODULE, top + r * MODULE, run[0].length * MODULE, MODULE + 0.1);
      }
    });
  }

  function draw(context, now) {
    ctx = context;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = C.blue;
    ctx.fillRect(0, 0, SIZE, SIZE);

    // Left aligned like the real screen when square, centred when round.
    const place = (blockWidth) => (now.circle ? (SIZE - blockWidth) / 2 : 30);
    const row = (str, y, size, color) => write(str, place(width(str, size)), y, size, color);

    // One row: the sad face, then the time, then the date. The colon blinks once a second.
    const rowY = 118;
    const faceHeight = 70;
    const faceWidth = (136 * faceHeight) / 322;
    const faceGap = 28;
    const time = `${now.hours}:${now.minutes}`;
    const date = `${now.dd} ${now.month}`;
    const timeWidth = width(time, 66, 300);

    const left = place(faceWidth + faceGap + timeWidth + 14 + width(date, 19));
    sadFace(left, rowY - faceHeight / 2, faceHeight);

    const x = left + faceWidth + faceGap;
    write(now.hours, x, rowY, 66, C.white, 300);
    const colonX = x + width(now.hours, 66, 300);
    if (now.colon) write(":", colonX, rowY, 66, C.white, 300);
    write(now.minutes, colonX + width(":", 66, 300), rowY, 66, C.white, 300);
    write(now.day, x + timeWidth + 14, rowY - 11, 19, C.white, 600);
    write(date, x + timeWidth + 14, rowY + 12, 19);

    row("Your watch ran into a problem", 186, 18);
    row("and needs to restart.", 208, 18);

    const complete = Math.min(100, Math.floor((now.steps / now.stepGoal) * 100));

    // QR code with the watch readings where the help text sits.
    const readings = [`Steps: ${now.steps}`, `Heart rate: ${now.heartRate} bpm`, `Battery: ${now.battery}%`];
    const qrSize = QR.length * MODULE;
    const textWidest = Math.max(...readings.map((str) => width(str, 16)));
    const qrX = place(qrSize + 14 + textWidest);
    qrCode(qrX, 240);
    readings.forEach((str, i) => write(str, qrX + qrSize + 14, 249 + i * 22, 16));

    const code = complete >= 100 ? "GOAL_REACHED" : "MORE_STEPS";
    row(`Stop code: ${code}`, 328, 14, C.pale);
  }

  return { id: "blue-screen", name: "Blue Screen", draw };
})();
