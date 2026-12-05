// Detailed Claude Code watch face: a copy of claude.js with smaller text and more to read.
const ClaudeDetailFace = (() => {
  const C = {
    background: "#15161a",
    chip: "#36373b",
    white: "#f2f2f2",
    gray: "#9d9fa6",
    dim: "#4a4c54",
    coral: "#d4774f",
    red: "#f76f78",
    green: "#4cb866",
    yellow: "#e9ab22",
    removedRow: "#6e2a31",
    addedRow: "#1c5c2e",
    trafficRed: "#ec5f52",
    trafficYellow: "#e9ab22",
    trafficGreen: "#25a83c",
  };
  const MONO = '"SF Mono", Menlo, Consolas, "DejaVu Sans Mono", monospace';
  const SPINNER = ["·", "✢", "✶", "✻", "✽", "✻", "✶", "✢"];

  let ctx;

  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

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
    return x;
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
    const cellW = 5;
    Mascot.draw(ctx, {
      left: (SIZE - 16 * cellW) / 2,
      top,
      cellW,
      cellH: 10.5,
      color: C.coral,
      background: C.background,
      bubble: C.chip,
      dots: C.white,
      time,
    });
  }

  // Large time with the weekday and date stacked beside it.
  function clock(now, y) {
    const time = now.hours + (now.colon ? ":" : " ") + now.minutes;
    const date = `${now.dd} ${now.month}`;
    const timeWidth = lineWidth([[time, C.white, 700]], 56);
    const dateWidth = lineWidth([[date, C.white]], 18);
    const gap = 14;
    const x = (SIZE - timeWidth - gap - dateWidth) / 2;

    line([[time, C.white, 700]], x, y, 56);
    line([[now.day, C.coral, 700]], x + timeWidth + gap, y - 12, 18);
    line([[date, C.white]], x + timeWidth + gap, y + 11, 18);
  }

  // A tool call header, such as "● Steps(12480)".
  function toolCall(name, value, y, dotColor, radius = 4.5) {
    dot(68, y, radius, dotColor);
    line([[name, C.white, 700], [`(${value})`, C.white]], 80, y, 17);
  }

  // One row of the diff block: a day's calories and distance.
  function diffRow(sign, day, steps, y, background) {
    rect(60, y - 10, 240, 20, background);
    const row = `${sign} ${day} ${caloriesFor(steps)} kcal ${kilometresFor(steps)} km`;
    line([[row, C.white]], 66, y, 16);
  }

  function battery(level, y) {
    const label = [[`${level}% battery`, C.gray]];
    const width = lineWidth(label, 14);
    const x = (SIZE - width - 32) / 2;
    const color = level > 40 ? C.green : level > 15 ? C.yellow : C.red;

    // Battery outline, terminal nub and fill
    ctx.strokeStyle = C.gray;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y - 6, 22, 12);
    rect(x + 23, y - 3, 2.5, 6, C.gray);
    rect(x + 2, y - 4, (18 * level) / 100, 8, color);

    line(label, x + 32, y, 14);
  }

  function draw(context, now) {
    ctx = context;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    rect(0, 0, SIZE, SIZE, C.background);

    // Window buttons only have a corner to sit in on the square face.
    if (!now.circle) {
      [C.trafficRed, C.trafficYellow, C.trafficGreen].forEach((color, i) => dot(20 + i * 20, 20, 6.5, color));
    }

    mascot(12, now.time);
    centered([["Claude Code ", C.white, 700], ["v2.0.76", C.gray]], 76, 15);
    clock(now, 113);

    // Prompt line
    const prompt = [["> ", C.gray], ["how is my day?", C.white]];
    const promptWidth = lineWidth(prompt, 15);
    rect((SIZE - promptWidth) / 2 - 7, 139, promptWidth + 14, 20, C.chip);
    centered(prompt, 149, 15);

    // Steps, with progress towards the daily goal
    toolCall("Steps", now.steps, 173, C.green);
    const progress = now.steps / now.stepGoal;
    line([["└", C.gray]], 78, 192, 15);
    rect(94, 188, 100, 8, C.dim);
    rect(94, 188, 100 * Math.min(1, progress), 8, C.green);
    line([[`${Math.floor(progress * 100)}% of goal`, C.gray]], 202, 192, 14);

    // Heart rate, with today's range. The dot beats with the colon.
    toolCall("Heart", `${now.heartRate} bpm`, 213, C.red, now.colon ? 5.5 : 4);
    line([[`└ low ${now.heartLow} · high ${now.heartHigh}`, C.gray]], 78, 232, 15);

    // Today against yesterday, shown as a code diff
    toolCall("Update", "activity", 253, C.green);
    diffRow("-", now.yesterday, now.yesterdaySteps, 274, C.removedRow);
    diffRow("+", now.day, now.steps, 294, C.addedRow);

    // Spinner line, counting the seconds.
    const spinner = SPINNER[Math.floor(now.time / 140) % SPINNER.length];
    centered([[`${spinner} Working… `, C.coral], [`(${now.seconds}s)`, C.gray]], 318, 15);

    battery(now.battery, 339);
  }

  return { id: "claude-detail", name: "Claude Detailed", animated: true, draw };
})();
