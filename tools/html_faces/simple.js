// Simple watch face: a huge time on black, with four colourful icon readouts
// (weather, battery, heart rate, steps) above and below it, split by thin lines.
const SimpleFace = (() => {
  const C = {
    bg: "#0a0a0a",
    white: "#ffffff",
    line: "rgba(255, 255, 255, 0.18)",
    red: "#ff3b30",
    sun: "#ffb82e",
    cloud: "#f4f6fa",
    green: "#34d96b",
    blue: "#45a8ff",
  };
  const SANS = 'Roboto, "Segoe UI", system-ui, sans-serif';
  const TEMPERATURE = 20; // sample value: a browser has no weather feed

  let ctx;

  function text(value, x, y, size, colour = C.white, weight = "", align = "left") {
    ctx.font = `${weight} ${size}px ${SANS}`.trim();
    ctx.fillStyle = colour;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillText(value, x, y);
  }

  function weather(x, y) {
    ctx.fillStyle = C.sun;
    ctx.beginPath();
    ctx.arc(x + 6, y - 5, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.cloud;
    ctx.beginPath();
    ctx.arc(x - 8, y + 4, 7, 0, Math.PI * 2);
    ctx.arc(x, y - 1, 9, 0, Math.PI * 2);
    ctx.arc(x + 10, y + 4, 7, 0, Math.PI * 2);
    ctx.rect(x - 8, y + 4, 18, 7);
    ctx.fill();
  }

  function heart(x, y) {
    ctx.fillStyle = C.red;
    ctx.beginPath();
    ctx.moveTo(x, y + 11);
    ctx.bezierCurveTo(x - 20, y - 2, x - 11, y - 15, x, y - 6);
    ctx.bezierCurveTo(x + 11, y - 15, x + 20, y - 2, x, y + 11);
    ctx.fill();
  }

  function steps(x, y) {
    ctx.fillStyle = C.green;
    [[-6, 4, -0.25], [6, -4, -0.25]].forEach(([dx, dy, r]) => {
      ctx.beginPath();
      ctx.ellipse(x + dx, y + dy, 5, 8, r, 0, Math.PI * 2);
      ctx.fill();
    });
    [[-6, 14], [6, 6]].forEach(([dx, dy]) => {
      ctx.beginPath();
      ctx.arc(x + dx, y + dy - 1, 2.4, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function battery(x, y, level) {
    const colour = level > 20 ? C.green : C.red;
    ctx.strokeStyle = C.white;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - 13, y - 8, 26, 16, 4);
    ctx.stroke();
    ctx.fillStyle = C.white;
    ctx.fillRect(x + 14, y - 3, 3, 6);
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.roundRect(x - 10, y - 5, Math.max(3, (20 * level) / 100), 10, 2);
    ctx.fill();
  }

  function row(y, left, right) {
    left.icon(76, y);
    text(left.value, 104, y, 26, C.white, "", "left");
    right.icon(214, y);
    text(right.value, 236, y, 26, C.white, "", "left");
  }

  function draw(context, now) {
    ctx = context;
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, 360, 360);
    const glow = ctx.createRadialGradient(180, 180, 20, 180, 180, 200);
    glow.addColorStop(0, "rgba(255, 255, 255, 0.07)");
    glow.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 360, 360);

    row(
      68,
      { icon: weather, value: `${TEMPERATURE}°` },
      { icon: (x, y) => battery(x - 6, y, now.battery), value: `${now.battery}%` }
    );

    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1.5;
    [[48, 112], [48, 248]].forEach(([x, y]) => {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(360 - x, y);
      ctx.stroke();
    });

    // The time is fitted to the width so it stays big and never clips.
    const time = `${now.hours}${now.colon ? ":" : " "}${now.minutes}`;
    let size = 124;
    ctx.font = `500 ${size}px ${SANS}`;
    const wide = ctx.measureText("00:00").width;
    if (wide > 320) size *= 320 / wide;
    text(time, 180, 182, size, C.white, "500", "center");

    row(
      292,
      { icon: heart, value: String(now.heartRate) },
      { icon: steps, value: Number(now.steps).toLocaleString("en-US") }
    );
  }

  return { id: "simple", name: "Simple", animated: false, draw };
})();
