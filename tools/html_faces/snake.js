// Snake watch face: the seconds hand is a snake that laps the dial once a minute.
// Twelve fruits sit on the track and the snake eats one every five seconds, growing as it goes.
// The time is lit in pixels in the middle; steps, heart rate and battery are game-style readouts.
const SnakeFace = (() => {
  const C = {
    bg: "#08110c",
    dot: "rgba(120, 255, 150, 0.09)",
    track: "rgba(120, 255, 150, 0.045)",
    lit: ["#d6ff7a", "#6ff08a"],
    ghost: "rgba(120, 255, 150, 0.07)",
    text: "#8fe9a0",
    dim: "#4f8a5e",
    score: "#fff3a6",
    red: "#ff4d5e",
  };
  const FONT = 'Consolas, "Courier New", monospace';

  const CELL = 20;
  const GRID = 18;
  const RING_RADIUS = 8; // in cells, from the centre of the board
  const FRUITS = 12;
  const SECONDS_PER_FRUIT = 5;
  const BASE_LENGTH = 4;

  // 5 x 7 pixel digits
  const DIGITS = {
    0: ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
    1: ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    2: ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
    3: ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    4: ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    5: ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
    6: ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
    7: ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    8: ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    9: ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  };

  // The track: a ring of grid cells in clockwise order, starting at the top.
  const TRACK = (() => {
    const mid = GRID / 2;
    const offset = (cell) => Math.hypot(cell.i + 0.5 - mid, cell.j + 0.5 - mid) - RING_RADIUS;
    const angle = (cell) => {
      const a = Math.atan2(cell.i + 0.5 - mid, -(cell.j + 0.5 - mid));
      return a < 0 ? a + Math.PI * 2 : a;
    };

    const cells = [];
    for (let j = 0; j < GRID; j++) {
      for (let i = 0; i < GRID; i++) {
        if (Math.abs(offset({ i, j })) <= 0.55) cells.push({ i, j });
      }
    }
    cells.sort((a, b) => angle(a) - angle(b));

    // Neighbours must touch along an edge, so fill in the corner of any diagonal step.
    const path = [];
    cells.forEach((cell, n) => {
      path.push(cell);
      const next = cells[(n + 1) % cells.length];
      const di = next.i - cell.i;
      const dj = next.j - cell.j;
      if (di !== 0 && dj !== 0) {
        const a = { i: cell.i + di, j: cell.j };
        const b = { i: cell.i, j: cell.j + dj };
        path.push(Math.abs(offset(a)) < Math.abs(offset(b)) ? a : b);
      }
    });
    return path.map(({ i, j }) => [(i + 0.5) * CELL, (j + 0.5) * CELL]);
  })();
  const N = TRACK.length;

  let ctx;

  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const easeOut = (t) => 1 - (1 - clamp(t)) ** 3;
  const backOut = (t) => {
    t = clamp(t);
    const c = 2.2;
    return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
  };

  // A point on the track. The index is fractional, so the snake glides between cells.
  function pointAt(index) {
    const wrapped = ((index % N) + N) % N;
    const i = Math.floor(wrapped);
    const f = wrapped - i;
    const a = TRACK[i];
    const b = TRACK[(i + 1) % N];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }

  const eatTime = (k) => (k + 0.5) * SECONDS_PER_FRUIT;
  const fruitIndex = (k) => ((k + 0.5) / FRUITS) * N;

  /* ---------- fruit ---------- */

  const KINDS = ["apple", "cherry", "orange", "grape", "strawberry", "lemon"];
  const KIND_COLOUR = {
    apple: "#ff4d5e", cherry: "#e0204a", orange: "#ff9a2e",
    grape: "#a46bff", strawberry: "#ff5470", lemon: "#ffe84a",
  };

  function circle(x, y, r, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function leaf(x, y, size, turn = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.fillStyle = "#58e06a";
    ctx.beginPath();
    ctx.ellipse(size * 0.5, 0, size * 0.55, size * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function fruit(kind, x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 20, size / 20);
    const stem = (x0, y0, x1, y1) => {
      ctx.strokeStyle = "#7a4a22";
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    };

    if (kind === "apple") {
      circle(-2.6, 1, 5.6, "#ff4d5e");
      circle(2.6, 1, 5.6, "#ff4d5e");
      circle(0, 3, 5.4, "#ff4d5e");
      stem(0, -3, 1, -7);
      leaf(1, -5.5, 5, -0.5);
      circle(-3.2, -0.5, 1.5, "rgba(255,255,255,0.55)");
    } else if (kind === "cherry") {
      stem(-3.5, 3, 1.5, -7);
      stem(4, 4, 1.5, -7);
      circle(-3.5, 4, 4.4, "#e0204a");
      circle(4, 5, 4.4, "#e0204a");
      leaf(1.5, -7, 5, 0.2);
      circle(-4.8, 2.8, 1.2, "rgba(255,255,255,0.6)");
      circle(2.8, 3.8, 1.2, "rgba(255,255,255,0.6)");
    } else if (kind === "orange") {
      circle(0, 1.5, 7.4, "#ff9a2e");
      circle(-2.6, -0.8, 2, "rgba(255,230,160,0.45)");
      leaf(0, -5.2, 5, -0.4);
      circle(0, -5.4, 1.2, "#6a8a2a");
    } else if (kind === "grape") {
      const dots = [[-4, -2], [0, -2], [4, -2], [-2, 2], [2, 2], [0, 6]];
      dots.forEach(([dx, dy]) => circle(dx, dy, 3.4, "#a46bff"));
      dots.forEach(([dx, dy]) => circle(dx - 1, dy - 1.2, 1, "rgba(255,255,255,0.45)"));
      stem(0, -5, 0, -8);
      leaf(0, -7.5, 5, -0.3);
    } else if (kind === "strawberry") {
      ctx.fillStyle = "#ff5470";
      ctx.beginPath();
      ctx.moveTo(-6.4, -3);
      ctx.quadraticCurveTo(0, -6.4, 6.4, -3);
      ctx.quadraticCurveTo(5.6, 4.4, 0, 8);
      ctx.quadraticCurveTo(-5.6, 4.4, -6.4, -3);
      ctx.fill();
      ctx.fillStyle = "#ffe9a0";
      [[-2.8, -0.5], [2.6, -0.5], [0, 2], [-1.6, 4.4], [1.8, 4.6]].forEach(([dx, dy]) => ctx.fillRect(dx - 0.5, dy - 0.8, 1, 1.6));
      leaf(-1, -5, 5, 2.6);
      leaf(1, -5, 5, -0.4);
    } else {
      ctx.fillStyle = "#ffe84a";
      ctx.beginPath();
      ctx.ellipse(0, 1.5, 7.8, 5.6, -0.4, 0, Math.PI * 2);
      ctx.fill();
      circle(-3, -0.5, 1.6, "rgba(255,255,255,0.55)");
      leaf(4.8, -3.2, 4, -0.9);
    }
    ctx.restore();
  }

  /* ---------- background ---------- */

  function board() {
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, SIZE, SIZE);

    // faint grid of dots, one per cell
    ctx.fillStyle = C.dot;
    for (let j = 0; j <= GRID; j++) {
      for (let i = 0; i <= GRID; i++) ctx.fillRect(i * CELL - 0.75, j * CELL - 0.75, 1.5, 1.5);
    }

    // the track the snake follows
    ctx.fillStyle = C.track;
    TRACK.forEach(([x, y]) => {
      ctx.beginPath();
      ctx.roundRect(x - 8.5, y - 8.5, 17, 17, 4);
      ctx.fill();
    });

    const glow = ctx.createRadialGradient(180, 180, 40, 180, 180, 250);
    glow.addColorStop(0, "rgba(70, 200, 110, 0.10)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0.35)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, SIZE, SIZE);
  }

  /* ---------- the game on the track ---------- */

  function fruits(s, time) {
    for (let k = 0; k < FRUITS; k++) {
      const left = eatTime(k) - s;
      if (left <= 0) continue;
      // fruits pop in one after another at the start of each round, and shrink as they are eaten
      const pop = backOut((s - k * 0.09) / 0.45);
      if (pop <= 0) continue;
      const shrink = clamp(left / 0.3);
      const size = 17 * pop * shrink * (1 + 0.05 * Math.sin(time / 260 + k));
      const [x, y] = pointAt(fruitIndex(k));
      const bob = Math.sin(time / 380 + k * 1.7) * 1.3;

      // a soft glow under it so the fruit reads against the track
      const halo = ctx.createRadialGradient(x, y, 0, x, y, 15 * pop);
      halo.addColorStop(0, "rgba(255, 255, 255, 0.14)");
      halo.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(x - 16, y - 16, 32, 32);
      fruit(KINDS[k % KINDS.length], x, y + bob, size);
    }
  }

  // Sparkles and a "+1" where the last few fruits were eaten.
  function bursts(s) {
    for (let k = 0; k < FRUITS; k++) {
      const age = s - eatTime(k);
      if (age < 0 || age > 0.9) continue;
      const a = age / 0.9;
      const [x, y] = pointAt(fruitIndex(k));
      const colour = KIND_COLOUR[KINDS[k % KINDS.length]];
      for (let j = 0; j < 8; j++) {
        const turn = k * 1.3 + (j / 8) * Math.PI * 2;
        const reach = 26 * easeOut(a) * (j % 2 ? 0.7 : 1);
        ctx.globalAlpha = 1 - a;
        circle(x + Math.cos(turn) * reach, y + Math.sin(turn) * reach, 2.6 * (1 - a) + 0.4, j % 3 ? colour : "#fff6c8");
      }
      ctx.font = `bold 11px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = C.score;
      ctx.fillText("+1", x, y - 10 - 20 * easeOut(a));
      ctx.globalAlpha = 1;
    }
  }

  // How many cells long the snake is right now. Each fruit lengthens it smoothly,
  // and at the start of a new minute the tail pulls back in.
  function snakeLength(s) {
    let length = BASE_LENGTH;
    for (let k = 0; k < FRUITS; k++) length += easeOut((s - eatTime(k)) / 0.6);
    return length + FRUITS * (1 - easeOut(s / 1.4)) * (s < 1.4 ? 1 : 0);
  }

  function mouthOpen(s) {
    let open = 0;
    for (let k = 0; k < FRUITS; k++) {
      const left = eatTime(k) - s;
      if (left > 0 && left < 1.5) open = Math.max(open, clamp((1.5 - left) / 0.5));
      const since = s - eatTime(k);
      if (since >= 0 && since < 0.7) open = Math.max(open, 0.25 + 0.3 * Math.sin(since * 22) ** 2);
    }
    return clamp(open);
  }

  function snake(s, time) {
    const head = (s / 60) * N;
    const length = snakeLength(s);
    const STEP = 0.2;

    // sample the body from tail to head
    const samples = [];
    for (let u = length; u >= 0; u -= STEP) {
      const t = u / length; // 0 at the head, 1 at the tail
      const [x, y] = pointAt(head - u);
      const taper = clamp((1 - t) / 0.5);
      let r = 3.2 + 6.4 * easeOut(taper);

      // a lump moves down the body after each meal
      for (let k = 0; k < FRUITS; k++) {
        const travel = (s - eatTime(k)) * 3.2;
        if (travel > 0 && travel < length + 2) r += 3 * Math.exp(-(((u - travel) / 0.9) ** 2));
      }
      samples.push({ x, y, r, t, u });
    }

    // soft glow, dark outline, scaled body, highlight
    ctx.fillStyle = "rgba(90, 255, 130, 0.05)";
    samples.forEach(({ x, y, r }) => {
      ctx.beginPath();
      ctx.arc(x, y, r * 2.1, 0, Math.PI * 2);
      ctx.fill();
    });
    samples.forEach(({ x, y, r }) => circle(x, y, r + 1.5, "#03160b"));
    samples.forEach(({ x, y, r, t, u }) => {
      const scale = 0.5 + 0.5 * Math.cos(u * Math.PI * 2 - time / 500);
      const light = 24 + 24 * (1 - t) + scale * 5;
      circle(x, y, r, `hsl(${138 - 22 * t}, 68%, ${light}%)`);
    });
    samples.forEach(({ x, y, r, t }) => {
      if (r > 5) circle(x - r * 0.28, y - r * 0.32, r * 0.42, `rgba(220, 255, 200, ${0.22 * (1 - t)})`);
    });

    // head, facing the way the track is heading
    const [hx, hy] = pointAt(head);
    const [fx, fy] = pointAt(head + 0.5);
    const [bx, by] = pointAt(head - 0.5);
    const turn = Math.atan2(fy - by, fx - bx);
    const dx = Math.cos(turn);
    const dy = Math.sin(turn);
    const nx = -dy;
    const ny = dx;
    const open = mouthOpen(s);

    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(turn);

    // tongue, flicked every couple of seconds while the mouth is shut
    const flick = (time / 1000) % 2.2;
    if (open < 0.1 && flick < 0.5) {
      const reach = 5 + 9 * Math.sin((flick / 0.5) * Math.PI);
      ctx.strokeStyle = C.red;
      ctx.lineWidth = 1.7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(11 + reach, 0);
      ctx.moveTo(11 + reach, 0);
      ctx.lineTo(11 + reach + 3.5, -2.8);
      ctx.moveTo(11 + reach, 0);
      ctx.lineTo(11 + reach + 3.5, 2.8);
      ctx.stroke();
    }

    ctx.fillStyle = "#03160b";
    ctx.beginPath();
    ctx.ellipse(1.5, 0, 13.4, 11.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "hsl(138, 68%, 50%)";
    ctx.beginPath();
    ctx.ellipse(1.5, 0, 12, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    circle(-1, -4, 4, "rgba(220, 255, 200, 0.22)");

    // mouth: a dark wedge that opens as a fruit gets close
    if (open > 0.05) {
      ctx.fillStyle = "#2a0710";
      ctx.beginPath();
      ctx.moveTo(1, 0);
      ctx.lineTo(14, -9 * open);
      ctx.quadraticCurveTo(16.5, 0, 14, 9 * open);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ff7a8a";
      ctx.beginPath();
      ctx.ellipse(8, 0, 3.4, 3 * open, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // eyes
    const blink = (time % 3600) < 120 ? 0.2 : 1;
    [-1, 1].forEach((side) => {
      ctx.fillStyle = "#f4fff0";
      ctx.beginPath();
      ctx.ellipse(4.2, side * 5.6, 3.1, 3.1 * blink, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#08110c";
      ctx.beginPath();
      ctx.ellipse(5.1, side * 5.6, 1.6, 1.6 * blink, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  /* ---------- readouts ---------- */

  function text(value, x, y, size, colour, align = "center", weight = "bold") {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillStyle = colour;
    ctx.fillText(value, x, y);
  }

  // Lit pixels for the time. A new minute makes the pixels flicker on.
  function clock(now, s, time) {
    const PITCH = 8;
    const PIXEL = 6.8;
    const COLUMNS = 25;
    const left = (SIZE - COLUMNS * PITCH) / 2;
    const top = 143;
    const flicker = s < 0.7;

    const glyph = (char, col, group) => {
      const rows = DIGITS[char];
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 5; c++) {
          const x = left + (col + c) * PITCH;
          const y = top + r * PITCH;
          ctx.fillStyle = C.ghost;
          ctx.beginPath();
          ctx.roundRect(x, y, PIXEL, PIXEL, 1.6);
          ctx.fill();
          if (rows[r][c] !== "1") continue;

          let alpha = 1;
          if (flicker && group === "minutes") {
            const hash = Math.sin((r * 7 + c * 13 + Math.floor(time / 70)) * 91.7) * 43758.5;
            alpha = 0.35 + 0.65 * (hash - Math.floor(hash));
          }
          const fill = ctx.createLinearGradient(0, y, 0, y + PIXEL);
          fill.addColorStop(0, C.lit[0]);
          fill.addColorStop(1, C.lit[1]);
          ctx.globalAlpha = alpha;
          ctx.shadowColor = "rgba(120, 255, 140, 0.8)";
          ctx.shadowBlur = 6;
          ctx.fillStyle = fill;
          ctx.beginPath();
          ctx.roundRect(x, y, PIXEL, PIXEL, 1.6);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.globalAlpha = 1;
        }
      }
    };

    glyph(now.hours[0], 0, "hours");
    glyph(now.hours[1], 6, "hours");
    glyph(now.minutes[0], 14, "minutes");
    glyph(now.minutes[1], 20, "minutes");

    // the colon is two tiny fruit that blink once a second
    const cx = left + 12 * PITCH + PIXEL / 2;
    [[top + 2 * PITCH, "cherry"], [top + 4 * PITCH, "apple"]].forEach(([y, kind]) => {
      const on = now.colon ? 1 : 0.28;
      ctx.globalAlpha = on;
      fruit(kind, cx, y + PIXEL / 2, 9.5);
      ctx.globalAlpha = 1;
    });
  }

  function heart(x, y, size, fill) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 20, size / 20);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, 7);
    ctx.bezierCurveTo(-12, -1, -7, -9, 0, -3);
    ctx.bezierCurveTo(7, -9, 12, -1, 0, 7);
    ctx.fill();
    ctx.restore();
  }

  function readouts(now, time) {
    // date, like a level label
    text(`${now.day.toUpperCase()} ${now.dd} ${now.month.toUpperCase()}`, 180, 104, 12, C.dim);

    // score is today's steps, high score is the goal
    fruit("apple", 128, 126, 17);
    text(String(now.steps).padStart(5, "0"), 140, 126, 17, C.score, "left");
    text(`HI ${now.stepGoal}`, 232, 127, 10, C.dim, "left", "normal");

    // goal progress: a little snake crawling towards a fruit
    const segments = 16;
    const filled = Math.round(clamp(now.steps / now.stepGoal) * segments);
    const barLeft = 84;
    for (let i = 0; i < segments; i++) {
      const x = barLeft + i * 10;
      const on = i < filled;
      const isHead = on && i === filled - 1;
      ctx.fillStyle = on ? `hsl(138, 68%, ${30 + (i / segments) * 24}%)` : "rgba(120, 255, 150, 0.09)";
      ctx.beginPath();
      ctx.roundRect(x, 217, 9, 9, isHead ? 4 : 2.5);
      ctx.fill();
      if (isHead) {
        circle(x + 6, 219.5, 1.3, "#08110c");
        circle(x + 6, 223.5, 1.3, "#08110c");
      }
    }
    const pulse = 1 + 0.08 * Math.sin(time / 300);
    fruit("apple", barLeft + segments * 10 + 11, 222, 14 * pulse);

    // heart rate: a heart that beats at the real rate, and the number beside it
    const phase = ((time / 1000) * (now.heartRate / 60)) % 1;
    const beat = Math.max(Math.exp(-(((phase - 0.02) / 0.07) ** 2)), 0.6 * Math.exp(-(((phase - 0.26) / 0.07) ** 2)));
    heart(112, 252, 19 * (1 + 0.26 * beat), `rgb(${255}, ${77 + 20 * beat}, ${94 + 20 * beat})`);
    text(String(now.heartRate), 128, 252, 16, "#ffd0d6", "left");
    text("BPM", 158, 254, 9, C.dim, "left", "normal");

    // battery as energy pellets
    const pellets = 5;
    const level = Math.ceil((now.battery / 100) * pellets);
    const low = now.battery < 20;
    for (let i = 0; i < pellets; i++) {
      const x = 205 + i * 11;
      ctx.fillStyle = i < level ? (low ? C.red : "#ffd84a") : "rgba(255, 216, 74, 0.12)";
      ctx.beginPath();
      ctx.arc(x + 4, 252, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    text(`${now.battery}%`, 263, 253, 9, C.dim, "left", "normal");
  }

  function vignette() {
    const edge = ctx.createRadialGradient(180, 180, 150, 180, 180, 255);
    edge.addColorStop(0, "rgba(0, 0, 0, 0)");
    edge.addColorStop(1, "rgba(0, 0, 0, 0.45)");
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, SIZE, SIZE);
  }

  function draw(context, now) {
    ctx = context;
    const date = new Date(now.time);
    const s = date.getSeconds() + date.getMilliseconds() / 1000;

    board();
    fruits(s, now.time);
    readouts(now, now.time);
    clock(now, s, now.time);
    snake(s, now.time);
    bursts(s);
    vignette();
  }

  return { id: "snake", name: "Snake", animated: true, draw };
})();
