// Claude Buddy watch face: an orange pixel creature with animated eyes and a wristwatch.
// Its shape is drawn in the coordinates of the original 480x480 artwork and scaled down.
const ClaudeBuddyFace = (() => {
  const C = {
    background: "#1a1b1f",
    skin: "#e37e52",
    shade: "#c57047",
    black: "#010204",
    frame: "#383e81",
    frameBright: "#5560c4",
    white: "#fdfdfd",
    grey: "#494948",
    glow: "#7fd8ff",
    text: "#f4f4f4",
    muted: "#9a9ca3",
    pill: "#2b2c33",
    heart: "#ff6b6b",
    green: "#4cb866",
  };
  const FONT = '"Segoe UI", Inter, system-ui, sans-serif';

  // Artwork scale and where its top left corner lands on the 360x360 face.
  const SCALE = 0.5;
  const ORIGIN_X = 59;
  const ORIGIN_Y = -47;

  // Eyes: a lid bar with an iris block that hangs below it, one set per eye.
  const EYES = [
    { barX: 131, barY: 193, barW: 65, barH: 14, irisW: 33, irisH: 17 },
    { barX: 286, barY: 190.5, barW: 66, barH: 16.5, irisW: 36, irisH: 14 },
  ];

  const SCENES = [
    ["idle", 3200],
    ["look", 3600],
    ["check", 3000],
    ["hop", 2000],
  ];
  const CYCLE = SCENES.reduce((sum, [, ms]) => sum + ms, 0);

  let ctx;

  function currentScene(time) {
    let local = time % CYCLE;
    for (const [name, duration] of SCENES) {
      if (local < duration) return { name, local, duration };
      local -= duration;
    }
  }

  const ease = (x) => x * x * (3 - 2 * x);

  // Distances are in artwork pixels. gaze runs from 0 (looking right) to 1 (looking left).
  function pose(time) {
    const { name, local } = currentScene(time);
    const p = {
      name, local, lift: 0, squash: 1, tail: 0, paw: 0, gaze: 0, calm: 0, glow: 0,
      blink: time % 3700 < 130,
      tick: Math.floor(time / 1000) % 2,
    };

    if (name === "idle") {
      p.tail = Math.sin(time / 450) * 5;
    } else if (name === "look") {
      p.gaze = [0, 0.5, 1, 0.5][Math.floor(local / 900) % 4];
      p.calm = 0.6;
      p.tail = Math.sin(time / 300) * 7;
    } else if (name === "check") {
      // Raise the paw, hold it up to read the watch, then lower it again.
      const up = ease(Math.min(1, local / 400));
      const down = ease(Math.min(1, Math.max(0, (local - 2600) / 400)));
      p.paw = -16 * (up - down);
      p.glow = up - down;
      p.tail = Math.sin(time / 450) * 5;
    } else {
      const s = (local % 1000) / 1000;
      const air = 4 * s * (1 - s);
      p.lift = air;
      p.squash = s < 0.1 || s > 0.9 ? 0.9 : 1;
      p.gaze = 0.5;
      p.calm = 0.7;
      p.tail = Math.sin(time / 120) * 9;
    }
    return p;
  }

  function block(x1, y1, x2, y2, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
  }

  function eyes(p) {
    for (const { barX, barY, barW, barH, irisW, irisH } of EYES) {
      if (p.blink) {
        block(barX, barY + barH - 5, barX + barW, barY + barH, C.black);
        continue;
      }
      const height = irisH * (1 - 0.6 * p.calm);
      const x = barX + barW - irisW - (barW - irisW) * p.gaze;
      block(barX, barY, barX + barW, barY + barH, C.black);
      block(x, barY + barH, x + irisW, barY + barH + height, C.black);
    }
  }

  // The front paw with its wristwatch. The little checkerboard face swaps every second.
  function paw(p) {
    ctx.save();
    ctx.translate(0, p.paw);

    if (p.glow > 0) {
      const halo = ctx.createRadialGradient(397, 237, 4, 397, 237, 70);
      halo.addColorStop(0, `rgba(127, 216, 255, ${0.55 * p.glow})`);
      halo.addColorStop(1, "rgba(127, 216, 255, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(320, 160, 160, 160);
    }

    block(352, 222, 368, 285, C.shade); // shaded forearm
    block(428, 236, 445, 252, C.black);
    block(384, 266, 398, 285, C.black);
    block(414, 252, 445, 266, C.skin);
    block(398, 266, 445, 296, C.skin);

    const frame = p.tick ? C.frame : C.frameBright;
    block(384, 208, 414, 222, frame);
    block(367, 222, 384, 252, frame);
    block(414, 222, 428, 252, frame);
    block(384, 252, 414, 266, frame);
    const [a, b] = p.tick ? [C.white, C.grey] : [C.grey, C.white];
    block(384, 222, 400.5, 238, a);
    block(400.5, 222, 414, 238, b);
    block(384, 238, 400.5, 252, b);
    block(400.5, 238, 414, 252, a);
    ctx.restore();
  }

  function creature(p) {
    // Ground shadow stays put while the body hops.
    ctx.save();
    ctx.translate(ORIGIN_X, ORIGIN_Y);
    ctx.scale(SCALE, SCALE);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.38 - 0.18 * p.lift})`;
    ctx.beginPath();
    ctx.ellipse(246, 388, 175 - 30 * p.lift, 12 - 4 * p.lift, 0, 0, Math.PI * 2);
    ctx.fill();

    // Squash and lift around the feet
    ctx.translate(0, 380 - p.lift * 24);
    ctx.scale(1, p.squash);
    ctx.translate(0, -380);

    block(101, 146, 118, 255, C.shade); // back edge
    block(118, 146, 352, 332, C.skin); // body

    // Tail
    ctx.save();
    ctx.translate(0, p.tail);
    block(40, 255, 58, 318, C.shade);
    block(58, 255, 118, 318, C.skin);
    ctx.restore();

    // Legs tuck up a little while in the air
    const leg = 48 * (1 - 0.35 * p.lift);
    for (const [x1, x2] of [[101, 134], [166, 196], [258, 291], [320, 352]]) {
      block(x1, 332, x2, 332 + leg, C.skin);
    }

    eyes(p);
    paw(p);
    ctx.restore();
  }

  /* ---------- text and icons ---------- */

  function write(str, x, y, size, color, weight = 400, align = "center") {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function width(str, size, weight = 400) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    return ctx.measureText(str).width;
  }

  function pill(x, y, w, h) {
    ctx.fillStyle = C.pill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.fill();
  }

  function footprints(x, y) {
    ctx.fillStyle = C.skin;
    for (const [dx, dy] of [[0, 3], [6, -3]]) {
      ctx.beginPath();
      ctx.ellipse(x + dx, y + dy, 2.6, 4, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x + dx, y + dy + 6.5, 2, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function heartIcon(x, y, size) {
    ctx.fillStyle = C.heart;
    ctx.beginPath();
    ctx.moveTo(x, y + size * 0.55);
    ctx.bezierCurveTo(x - size * 1.1, y - size * 0.15, x - size * 0.45, y - size * 0.85, x, y - size * 0.25);
    ctx.bezierCurveTo(x + size * 0.45, y - size * 0.85, x + size * 1.1, y - size * 0.15, x, y + size * 0.55);
    ctx.fill();
  }

  function batteryIcon(x, y, level) {
    ctx.strokeStyle = C.green;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y - 5, 16, 10);
    ctx.fillStyle = C.green;
    ctx.fillRect(x + 16.5, y - 2, 2, 4);
    ctx.fillRect(x + 2, y - 3, (12 * level) / 100, 6);
  }

  function readouts(now) {
    const y = 252;
    const h = 32;
    const heart = `${now.heartRate}`;
    const battery = `${now.battery}%`;
    const steps = String(now.steps);
    const widths = [
      40 + width(steps, 17, 700),
      40 + width(heart, 17, 700),
      44 + width(battery, 17, 700),
    ];
    const gap = 8;
    let x = (SIZE - widths.reduce((sum, w) => sum + w, 0) - gap * 2) / 2;

    // Steps
    pill(x, y, widths[0], h);
    footprints(x + 15, y + h / 2 - 2);
    write(steps, x + 29, y + h / 2 + 1, 17, C.text, 700, "left");
    x += widths[0] + gap;

    // Heart rate, beating with the colon
    pill(x, y, widths[1], h);
    heartIcon(x + 16, y + h / 2, now.colon ? 7.5 : 6);
    write(heart, x + 28, y + h / 2 + 1, 17, C.text, 700, "left");
    x += widths[1] + gap;

    // Battery
    pill(x, y, widths[2], h);
    batteryIcon(x + 10, y + h / 2, now.battery);
    write(battery, x + 32, y + h / 2 + 1, 17, C.text, 700, "left");
  }

  function draw(context, now) {
    ctx = context;
    ctx.textBaseline = "middle";
    ctx.fillStyle = C.background;
    ctx.fillRect(0, 0, SIZE, SIZE);

    creature(pose(now.time));

    // Time. The colon blinks once a second.
    const hours = now.hours;
    const total = width(`${hours}:${now.minutes}`, 72, 700);
    const x = (SIZE - total) / 2;
    write(hours, x, 190, 72, C.text, 700, "left");
    const colonX = x + width(hours, 72, 700);
    if (now.colon) write(":", colonX, 190, 72, C.text, 700, "left");
    write(now.minutes, colonX + width(":", 72, 700), 190, 72, C.text, 700, "left");

    write(`${now.day}, ${now.dd} ${now.month}`, SIZE / 2, 229, 22, C.skin, 600);

    readouts(now);

    // Step goal
    const progress = Math.min(1, now.steps / now.stepGoal);
    ctx.fillStyle = C.pill;
    ctx.beginPath();
    ctx.roundRect(80, 300, 200, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = C.skin;
    ctx.beginPath();
    ctx.roundRect(80, 300, 200 * progress, 7, 3.5);
    ctx.fill();
    write(`${Math.floor(progress * 100)}% of daily goal`, SIZE / 2, 325, 15, C.muted, 400);
  }

  return { id: "claude-buddy", name: "Claude Buddy", animated: true, draw };
})();
