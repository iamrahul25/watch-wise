// Pac-Man watch face: Pac-Man is the seconds hand, eating one dot a second around a neon maze.
// Four ghosts chase him. Every 15 seconds he eats a power pellet, the ghosts turn blue,
// swing round in front of him and get eaten for 200 / 400 / 800 / 1600.
// The time sits in the ghost pen; steps, heart rate and battery are arcade readouts.
const PacManFace = (() => {
  const C = {
    bg: "#000004",
    wall: "#2a3cff",
    wallGlow: "rgba(60, 90, 255, 0.9)",
    dot: "#ffd9b0",
    yellow: "#ffe600",
    pink: "#ffb8de",
    cyan: "#18f0ff",
    text: "#f3f3ff",
    dim: "#7f86d8",
    red: "#ff2a2a",
  };
  const GHOSTS = ["#ff2a2a", "#ffb8ff", "#18e8ff", "#ffb852"];
  const FONT = '"Courier New", Consolas, monospace';

  const CELL = 20;
  const GRID = 18;
  const RING_RADIUS = 8;
  const DOTS = 60; // one for every second
  const PELLET_EVERY = 15;
  const OFFSET = 0.5; // dots are eaten half a second after their slot starts
  const EATEN_AT = [2.5, 4.5, 6.5, 8.5]; // seconds after a power pellet that each ghost is caught
  const SCORES = [200, 400, 800, 1600];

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

  // The corridor: a ring of grid cells in clockwise order, starting at the top.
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
  const SPEED = N / 60; // cells per second

  let ctx;

  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const easeOut = (t) => 1 - (1 - clamp(t)) ** 3;
  const easeInOut = (t) => (t = clamp(t)) * t * (3 - 2 * t);
  const backOut = (t) => {
    t = clamp(t);
    return 1 + 3.2 * (t - 1) ** 3 + 2.2 * (t - 1) ** 2;
  };

  function pointAt(index) {
    const wrapped = ((index % N) + N) % N;
    const i = Math.floor(wrapped);
    const f = wrapped - i;
    const a = TRACK[i];
    const b = TRACK[(i + 1) % N];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }

  const headAt = (sh) => ((sh + OFFSET) / 60) * N;

  function circle(x, y, r, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function text(value, x, y, size, colour, align = "center") {
    ctx.font = `bold ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillStyle = colour;
    ctx.fillText(value, x, y);
  }

  /* ---------- maze ---------- */

  function maze() {
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, SIZE, SIZE);

    // The corridor walls: a thick blue stroke along the track with a thinner black stroke on top
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    const trace = () => {
      ctx.beginPath();
      TRACK.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
    };
    ctx.save();
    ctx.shadowColor = C.wallGlow;
    ctx.shadowBlur = 8;
    ctx.strokeStyle = C.wall;
    ctx.lineWidth = 31;
    trace();
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = C.bg;
    ctx.lineWidth = 26.5;
    trace();
    ctx.stroke();
  }

  // The ghost pen that holds the time, with its pink door.
  function pen() {
    ctx.save();
    ctx.shadowColor = C.wallGlow;
    ctx.shadowBlur = 8;
    ctx.strokeStyle = C.wall;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(66, 132, 228, 80, 10);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = C.bg;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(158, 132);
    ctx.lineTo(202, 132);
    ctx.stroke();
    ctx.strokeStyle = C.pink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(160, 132);
    ctx.lineTo(200, 132);
    ctx.stroke();
  }

  /* ---------- dots ---------- */

  function dots(sh, time) {
    for (let k = 0; k < DOTS; k++) {
      if (sh >= k + OFFSET) continue; // already eaten
      // after the minute turns, the dots reappear in a quick ripple around the ring
      const appear = backOut((sh + OFFSET - k * 0.014) / 0.25);
      if (appear <= 0) continue;
      const [x, y] = pointAt(((k + OFFSET) / DOTS) * N);
      if (k % PELLET_EVERY === 0) {
        const blink = Math.floor(time / 260) % 2 ? 0.55 : 1;
        ctx.save();
        ctx.shadowColor = "rgba(255, 220, 170, 0.9)";
        ctx.shadowBlur = 8;
        circle(x, y, 5.6 * appear * blink, C.dot);
        ctx.restore();
      } else {
        circle(x, y, 2.1 * appear, C.dot);
      }
    }
  }

  /* ---------- characters ---------- */

  function pacman(x, y, turn, size, time, mouthBoost = 0) {
    const chomp = 0.5 + 0.5 * Math.sin((time / 1000) * Math.PI * 2 * 4.5);
    const gape = 0.05 + 0.4 * chomp + mouthBoost * 0.2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.shadowColor = "rgba(255, 220, 0, 0.8)";
    ctx.shadowBlur = 9;
    ctx.fillStyle = C.yellow;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, size, gape * Math.PI, (2 - gape) * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // mode: "normal", "scared", "flash" or "eyes"
  function ghost(x, y, dx, dy, colour, mode, time) {
    ctx.save();
    ctx.translate(x, y);
    if (mode !== "eyes") {
      const wave = Math.floor(time / 130) % 2;
      ctx.shadowColor = mode === "normal" ? colour : "rgba(60, 80, 255, 0.9)";
      ctx.shadowBlur = 7;
      ctx.fillStyle = mode === "normal" ? colour : mode === "flash" ? "#f6f6ff" : "#2233e6";
      ctx.beginPath();
      ctx.arc(0, -1, 9.4, Math.PI, 0);
      ctx.lineTo(9.4, 9);
      for (let n = 0; n < 6; n++) {
        const px = 9.4 - (n + 1) * (18.8 / 6);
        ctx.lineTo(px, (n + wave) % 2 ? 9 : 5.8);
      }
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    if (mode === "scared" || mode === "flash") {
      const face = mode === "flash" ? "#e63a3a" : "#ffd2b0";
      ctx.fillStyle = face;
      ctx.fillRect(-4.6, -3.4, 2.8, 2.8);
      ctx.fillRect(1.8, -3.4, 2.8, 2.8);
      ctx.strokeStyle = face;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-6.4, 4.6);
      for (let n = 1; n <= 6; n++) ctx.lineTo(-6.4 + n * 2.13, n % 2 ? 2.6 : 4.6);
      ctx.stroke();
    } else {
      [-3.7, 3.7].forEach((ex) => {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.ellipse(ex, -2, 3, 3.7, 0, 0, Math.PI * 2);
        ctx.fill();
        circle(ex + dx * 1.5, -2 + dy * 1.8, 1.7, "#1c2fe0");
      });
    }
    ctx.restore();
  }

  // Where the ghosts are in the 15 second cycle that starts with each power pellet.
  function actors(sh, time) {
    const q = Math.floor(sh / PELLET_EVERY);
    const t = sh - q * PELLET_EVERY;
    const head = headAt(sh);
    const [hx, hy] = pointAt(head);
    const [fx, fy] = pointAt(head + 0.5);
    const [bx, by] = pointAt(head - 0.5);
    const turn = Math.atan2(fy - by, fx - bx);
    let boost = 0;
    const popups = [];

    const chasePos = (i) => {
      const settle = clamp((t - 9) / 6);
      const gap = (3.1 + 2.3 * i) * (1 - 0.2 * settle) + 0.35 * Math.sin(time / 420 + i * 1.9);
      return head - gap;
    };
    // swing between two spots on an arc that bows in towards the middle of the board
    const swing = (a, b, e) => {
      const x = a[0] + (b[0] - a[0]) * e;
      const y = a[1] + (b[1] - a[1]) * e;
      const pull = 0.4 * Math.sin(Math.PI * e);
      return [x + (180 - x) * pull, y + (180 - y) * pull];
    };
    const heading = (index) => {
      const [x1, y1] = pointAt(index + 0.4);
      const [x0, y0] = pointAt(index - 0.4);
      const len = Math.hypot(x1 - x0, y1 - y0) || 1;
      return [(x1 - x0) / len, (y1 - y0) / len];
    };

    const drawn = [];
    for (let i = 0; i < 4; i++) {
      const eaten = EATEN_AT[i];
      const colour = GHOSTS[i];
      const flash = t > 6.6 && Math.floor(time / 220) % 2;
      const scared = flash ? "flash" : "scared";
      let pos;
      let dir;
      let mode;

      if (t < 1) {
        const from = pointAt(chasePos(i));
        const to = pointAt(head + 0.85 * SPEED * (eaten - 1) + SPEED * 0.85 * (1 - t));
        const e = easeInOut(t);
        pos = swing(from, to, e);
        dir = [to[0] - from[0], to[1] - from[1]];
        const len = Math.hypot(dir[0], dir[1]) || 1;
        dir = [dir[0] / len, dir[1] / len];
        mode = e > 0.3 ? "scared" : "normal";
      } else if (t < eaten) {
        // running away ahead, a little slower than Pac-Man
        const ahead = 0.85 * SPEED * (eaten - t);
        const index = head + ahead;
        pos = pointAt(index);
        dir = heading(index);
        mode = scared;
      } else if (t < eaten + 1.3) {
        // eaten: just the eyes, flying back behind Pac-Man
        const from = pointAt(headAt(q * PELLET_EVERY + eaten));
        const to = pointAt(chasePos(i));
        const e = easeInOut((t - eaten) / 1.3);
        pos = swing(from, to, e);
        dir = [to[0] - from[0], to[1] - from[1]];
        const len = Math.hypot(dir[0], dir[1]) || 1;
        dir = [dir[0] / len, dir[1] / len];
        mode = "eyes";
        if (t - eaten < 0.9) {
          const [px, py] = from;
          popups.push({ x: px, y: py, age: (t - eaten) / 0.9, value: SCORES[i] });
        }
      } else {
        const index = chasePos(i);
        pos = pointAt(index);
        dir = heading(index);
        mode = "normal";
      }

      if (Math.abs(t - eaten) < 0.35) boost = 1;
      drawn.push({ pos, dir, colour, mode });
    }

    // layering: ghosts first so Pac-Man is always on top
    drawn.forEach(({ pos, dir, colour, mode }) => ghost(pos[0], pos[1], dir[0], dir[1], colour, mode, time));
    pacman(hx, hy, turn, 11.5, time, boost);

    popups.forEach(({ x, y, age, value }) => {
      ctx.globalAlpha = 1 - age ** 3;
      text(String(value), x, y - 14 - 16 * easeOut(age), 11, C.cyan);
      ctx.globalAlpha = 1;
    });
  }

  /* ---------- readouts ---------- */

  function clock(now, s, time) {
    const PITCH = 8;
    const PIXEL = 6.8;
    const COLUMNS = 25;
    const left = (SIZE - COLUMNS * PITCH) / 2;
    const top = 143;
    const flicker = s < 0.7;

    const glyph = (char, col, minutes) => {
      const rows = DIGITS[char];
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 5; c++) {
          if (rows[r][c] !== "1") continue;
          const x = left + (col + c) * PITCH;
          const y = top + r * PITCH;
          let alpha = 1;
          if (flicker && minutes) {
            const hash = Math.sin((r * 7 + c * 13 + Math.floor(time / 70)) * 91.7) * 43758.5;
            alpha = 0.3 + 0.7 * (hash - Math.floor(hash));
          }
          ctx.globalAlpha = alpha;
          ctx.shadowColor = "rgba(255, 220, 0, 0.75)";
          ctx.shadowBlur = 6;
          ctx.fillStyle = r < 3 ? "#fff25c" : C.yellow;
          ctx.beginPath();
          ctx.roundRect(x, y, PIXEL, PIXEL, 1.8);
          ctx.fill();
        }
      }
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    };
    glyph(now.hours[0], 0, false);
    glyph(now.hours[1], 6, false);
    glyph(now.minutes[0], 14, true);
    glyph(now.minutes[1], 20, true);

    // the colon is two pellets that blink once a second
    const cx = left + 12 * PITCH + PIXEL / 2;
    ctx.globalAlpha = now.colon ? 1 : 0.25;
    [2, 4].forEach((row) => circle(cx, top + row * PITCH + PIXEL / 2, 3.1, C.dot));
    ctx.globalAlpha = 1;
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
    // arcade header: 1UP blinks, steps are the score, the step goal is the high score
    text("1UP", 130, 90, 11, now.frame % 2 ? "#ffffff" : C.red);
    text("HIGH SCORE", 232, 90, 11, C.text);
    text(String(now.steps), 130, 104, 14, C.text);
    text(String(now.stepGoal), 232, 104, 14, now.steps >= now.stepGoal ? C.yellow : C.text);

    text(`${now.day.toUpperCase()} ${now.dd} ${now.month.toUpperCase()}`, 180, 120, 11, C.pink);

    // heart rate: a heart that beats at the real rate
    const phase = ((time / 1000) * (now.heartRate / 60)) % 1;
    const beat = Math.max(Math.exp(-(((phase - 0.02) / 0.07) ** 2)), 0.6 * Math.exp(-(((phase - 0.26) / 0.07) ** 2)));
    heart(98, 232, 18 * (1 + 0.28 * beat), `rgb(255, ${60 + 30 * beat}, ${80 + 30 * beat})`);
    text(String(now.heartRate), 112, 232, 15, "#ffd0d6", "left");
    text("BPM", 140, 234, 9, C.dim, "left");

    // battery as spare lives
    const lives = Math.ceil((now.battery / 100) * 5);
    for (let i = 0; i < 5; i++) {
      const x = 206 + i * 16;
      if (i < lives) {
        ctx.save();
        ctx.translate(x, 232);
        ctx.fillStyle = now.battery < 20 ? C.red : C.yellow;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 6.2, 0.22 * Math.PI, 1.78 * Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        ctx.strokeStyle = "rgba(255, 230, 0, 0.22)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x, 232, 5.4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // distance and energy, like the bonus fruit row
    text(`${kilometresFor(now.steps)} KM   ${caloriesFor(now.steps)} KCAL`, 180, 254, 10, C.dim);
  }

  function draw(context, now) {
    ctx = context;
    const date = new Date(now.time);
    const s = date.getSeconds() + date.getMilliseconds() / 1000;
    const sh = (s - OFFSET + 60) % 60;

    maze();
    pen();
    readouts(now, now.time);
    dots(sh, now.time);
    clock(now, s, now.time);
    actors(sh, now.time);

    const edge = ctx.createRadialGradient(180, 180, 150, 180, 180, 255);
    edge.addColorStop(0, "rgba(0, 0, 0, 0)");
    edge.addColorStop(1, "rgba(0, 0, 0, 0.4)");
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, SIZE, SIZE);
  }

  return { id: "pacman", name: "Pac-Man", animated: true, draw };
})();
