// Claude Code watch face: the terminal look, with the mascot on top.
const ClaudeFace = (() => {
  const C = {
    background: "#15161a",
    chip: "#36373b",
    white: "#f2f2f2",
    gray: "#9d9fa6",
    coral: "#d4774f",
    red: "#f76f78",
    green: "#4cb866",
    trafficRed: "#ec5f52",
    trafficYellow: "#e9ab22",
    trafficGreen: "#25a83c",
  };
  const MONO = '"SF Mono", Menlo, Consolas, "DejaVu Sans Mono", monospace';
  const SPINNER = ["·", "✢", "✶", "✻", "✽", "✻", "✶", "✢"];

  let ctx;

  function dot(x, y, radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draws [string, color, weight] pieces one after another, vertically centred on y.
  function line(parts, x, y, size) {
    for (const [str, color, weight = 400] of parts) {
      ctx.font = `${weight} ${size}px ${MONO}`;
      ctx.fillStyle = color;
      ctx.fillText(str, x, y);
      x += ctx.measureText(str).width;
    }
  }

  function lineWidth(parts, size) {
    return parts.reduce((sum, [str, , weight = 400]) => {
      ctx.font = `${weight} ${size}px ${MONO}`;
      return sum + ctx.measureText(str).width;
    }, 0);
  }

  function centered(parts, y, size) {
    line(parts, (SIZE - lineWidth(parts, size)) / 2, y, size);
  }

  function mascot(top, time) {
    const cellW = 7;
    Mascot.draw(ctx, {
      left: (SIZE - 16 * cellW) / 2,
      top,
      cellW,
      cellH: 15,
      color: C.coral,
      background: C.background,
      bubble: C.chip,
      dots: C.white,
      time,
    });
  }

  function draw(context, now) {
    ctx = context;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    ctx.fillStyle = C.background;
    ctx.fillRect(0, 0, SIZE, SIZE);

    // Window buttons only have a corner to sit in on the square face.
    if (!now.circle) {
      [C.trafficRed, C.trafficYellow, C.trafficGreen].forEach((color, i) => dot(24 + i * 24, 24, 8, color));
    }

    mascot(20, now.time);

    // Time. The colon blinks once a second.
    const time = now.hours + (now.colon ? ":" : " ") + now.minutes;
    centered([[time, C.white, 700]], 137, 78);

    // Date, shown like the highlighted prompt line.
    const date = [["> ", C.gray], [`${now.day} ${now.dd} ${now.month}`, C.white]];
    const dateWidth = lineWidth(date, 26);
    ctx.fillStyle = C.chip;
    ctx.fillRect((SIZE - dateWidth) / 2 - 8, 172, dateWidth + 16, 36);
    centered(date, 190, 26);

    // Steps and heart rate, shown like tool calls.
    const x = 60;
    dot(x + 6, 234, 6, C.green);
    line([["Steps", C.white, 700], [`(${now.steps})`, C.white]], x + 24, 234, 28);
    dot(x + 6, 270, now.colon ? 8 : 5.5, C.red); // beats with the colon
    line([["Heart", C.white, 700], [`(${now.heartRate} bpm)`, C.white]], x + 24, 270, 28);

    // Spinner line, counting the seconds.
    const spinner = SPINNER[Math.floor(now.time / 140) % SPINNER.length];
    centered([[`${spinner} Working… `, C.coral], [`(${now.seconds}s)`, C.gray]], 310, 22);
  }

  return { id: "claude", name: "Claude Code", animated: true, draw };
})();
