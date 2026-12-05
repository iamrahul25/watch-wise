// The animated Claude Code mascot, shared by the Claude faces.
// It is 16 columns by 5 rows of blocks and loops through four scenes.
const Mascot = (() => {
  const SCENES = [
    ["idle", 3200],
    ["typing", 4200],
    ["hop", 3600],
    ["walk", 3000],
  ];
  const CYCLE = SCENES.reduce((sum, [, ms]) => sum + ms, 0);
  const HOP_MS = 900;
  const STEP_MS = 170;
  const TAP_MS = 110;

  function currentScene(time) {
    let local = time % CYCLE;
    for (const [name, duration] of SCENES) {
      if (local < duration) return { name, local, duration };
      local -= duration;
    }
  }

  // Offsets are in blocks, so the same motion works at any size.
  function pose(time) {
    const { name, local, duration } = currentScene(time);
    const p = {
      name, local, x: 0, y: 0, squash: 1, armLeft: 0, armRight: 0,
      eyeX: 0, eyeY: 0, liftedLegs: -1,
      eyeOpen: time % 3300 < 130 ? 0.12 : 1, // a quick blink every few seconds
    };

    if (name === "idle") {
      p.y = Math.sin(time / 500) * 0.04;
      p.eyeX = Math.sin(local / 700) * 0.6;
    } else if (name === "typing") {
      const tap = Math.floor(local / TAP_MS) % 2;
      p.armLeft = tap ? -0.4 : 0.05;
      p.armRight = tap ? 0.05 : -0.4;
      p.x = tap ? 0.04 : -0.04;
      p.eyeX = 0.6;
      p.eyeY = 0.1;
    } else if (name === "hop") {
      const s = (local % HOP_MS) / HOP_MS;
      const lift = 4 * s * (1 - s);
      p.y = -lift * 0.9;
      p.armLeft = p.armRight = -0.8 * lift;
      p.squash = s < 0.1 || s > 0.9 ? 0.88 : 1;
      p.eyeY = -0.25;
    } else {
      const progress = local / duration;
      p.x = Math.sin(progress * Math.PI * 2) * 2.6;
      p.eyeX = Math.cos(progress * Math.PI * 2) >= 0 ? 0.7 : -0.7;
      p.liftedLegs = Math.floor(local / STEP_MS) % 2;
      p.y = -Math.abs(Math.sin((local / STEP_MS) * Math.PI)) * 0.06;
    }
    return p;
  }

  // Three dots that bounce, like a chat typing indicator.
  function typingBubble(ctx, x, y, local, color, dots) {
    const grow = Math.min(1, local / 200);
    ctx.save();
    ctx.translate(x, y + 8);
    ctx.scale(grow, grow);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(0, -8, 30, 16, 8);
    ctx.fill();
    ctx.fillStyle = dots;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(8 + i * 7, Math.sin(local / 140 - i * 0.8) * 2.2, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function sparkle(ctx, x, y, size, alpha, color) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(x - size, y - 0.75, size * 2, 1.5);
    ctx.fillRect(x - 0.75, y - size, 1.5, size * 2);
    ctx.restore();
  }

  // Options: left and top of the sprite, block size, mascot colour, the face's
  // background colour (used for the eyes), typing bubble colours and the time in ms.
  function draw(ctx, { left, top, cellW, cellH, color, background, bubble, dots, time }) {
    const p = pose(time);

    ctx.save();
    // Scale around the feet so landing squashes the body into the ground.
    ctx.translate(left + p.x * cellW, top + 5 * cellH + p.y * cellH);
    ctx.scale(1, p.squash);
    ctx.translate(0, -5 * cellH);

    const block = (col, row, w, h, fill) => {
      ctx.fillStyle = fill;
      ctx.fillRect(col * cellW, row * cellH, w * cellW, h * cellH + 0.25);
    };

    block(2, 0, 12, 4, color); // body
    block(0, 2 + p.armLeft, 2, 1, color);
    block(14, 2 + p.armRight, 2, 1, color);

    [3, 5, 10, 12].forEach((col, i) => {
      const lifted = p.liftedLegs >= 0 && i % 2 === p.liftedLegs;
      block(col, 4, 1, lifted ? 0.5 : 1, color);
    });

    for (const col of [4, 11]) {
      block(col + p.eyeX, 1 + (1 - p.eyeOpen) / 2 + p.eyeY, 1, p.eyeOpen, background);
    }
    ctx.restore();

    if (p.name === "typing") {
      typingBubble(ctx, left + 16 * cellW + 6, top + cellH * 0.9, p.local, bubble, dots);
    } else if (p.name === "hop") {
      sparkle(ctx, left - 12, top + cellH * 1.2, 4, 0.5 + 0.5 * Math.sin(p.local / 110), color);
      sparkle(ctx, left + 16 * cellW + 12, top + cellH * 0.6, 3.5, 0.5 + 0.5 * Math.sin(p.local / 110 + 2), color);
    }
  }

  return { draw };
})();
