// Christmas watch face: snow drifts down in three depths over a night sky, a lit tree glows below
// the time, and a ring of festive bulbs around the edge lights up one more each second.
// It also counts down the days to Christmas and shows steps and heart rate at the foot of the dial.
const ChristmasFace = (() => {
  const C = {
    skyTop: "#050c24",
    skyMid: "#12275a",
    skyLow: "#2a4a86",
    hillBack: "#bcd0f0",
    hillFront: "#eef5ff",
    snowShade: "#9db6e0",
    gold: "#ffd877",
    cream: "#fff8ea",
    soft: "#a9c2ee",
    green: ["#0f5b3a", "#157049", "#1c8458"],
    bulbs: ["#ff4d5e", "#ffd877", "#5fe08a", "#6cb8ff"],
    unlit: ["#b86a7a", "#bfa874", "#6f9f84", "#7a9cc4"],
  };
  const SERIF = 'Georgia, "Times New Roman", serif';
  const SANS = '"Segoe UI", system-ui, sans-serif';
  const CX = 180;

  // A tiny deterministic random number, so the same flake is in the same place every frame.
  const rand = (n) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  const STARS = Array.from({ length: 46 }, (_, i) => ({
    x: rand(i + 1) * 360,
    y: rand(i + 90) * 190,
    r: 0.4 + rand(i + 200) * 1.1,
    phase: rand(i + 300) * 6.28,
  }));

  // Falling snow: [count, size, speed in px/s, sway in px, opacity]
  const LAYERS = [
    { count: 70, size: 1.1, speed: 14, sway: 5, alpha: 0.45, seed: 1000 },
    { count: 42, size: 1.9, speed: 26, sway: 9, alpha: 0.75, seed: 2000 },
    { count: 16, size: 3.4, speed: 44, sway: 14, alpha: 0.9, seed: 3000 },
  ];

  let ctx;

  function text(value, x, y, size, colour, font = SANS, weight = "", align = "center") {
    ctx.font = `${weight} ${size}px ${font}`.trim();
    ctx.fillStyle = colour;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillText(value, x, y);
  }

  function sky(t) {
    const g = ctx.createLinearGradient(0, 0, 0, 360);
    g.addColorStop(0, C.skyTop);
    g.addColorStop(0.55, C.skyMid);
    g.addColorStop(1, C.skyLow);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 360, 360);

    // Northern glow
    const glow = ctx.createRadialGradient(CX, 330, 10, CX, 330, 230);
    glow.addColorStop(0, "rgba(255, 190, 120, 0.28)");
    glow.addColorStop(1, "rgba(255, 190, 120, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 360, 360);

    for (const s of STARS) {
      const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.6 + s.phase));
      ctx.fillStyle = `rgba(255, 250, 230, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function snow(layer, t) {
    const { count, size, speed, sway, alpha, seed } = layer;
    for (let i = 0; i < count; i++) {
      const k = seed + i;
      const range = 360 + size * 8;
      const y = ((rand(k + 0.5) * range + t * speed * (0.8 + rand(k + 7) * 0.4)) % range) - size * 4;
      const x = rand(k) * 360 + Math.sin(t * (0.4 + rand(k + 3) * 0.6) + rand(k + 5) * 6.28) * sway;
      const r = size * (0.7 + rand(k + 11) * 0.6);

      if (size > 3) {
        const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 2.6);
        halo.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
        halo.addColorStop(0.4, `rgba(235, 244, 255, ${alpha * 0.5})`);
        halo.addColorStop(1, "rgba(235, 244, 255, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(x, y, r * 2.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function hills() {
    ctx.fillStyle = C.hillBack;
    ctx.beginPath();
    ctx.moveTo(0, 360);
    ctx.lineTo(0, 292);
    ctx.bezierCurveTo(70, 268, 120, 290, 190, 282);
    ctx.bezierCurveTo(250, 274, 300, 262, 360, 284);
    ctx.lineTo(360, 360);
    ctx.fill();

    ctx.fillStyle = C.hillFront;
    ctx.beginPath();
    ctx.moveTo(0, 360);
    ctx.lineTo(0, 308);
    ctx.bezierCurveTo(80, 292, 150, 312, 200, 304);
    ctx.bezierCurveTo(260, 296, 310, 290, 360, 306);
    ctx.lineTo(360, 360);
    ctx.fill();

    // A soft shadow at the foot of the tree
    const shade = ctx.createRadialGradient(CX, 308, 4, CX, 308, 50);
    shade.addColorStop(0, "rgba(120, 150, 205, 0.55)");
    shade.addColorStop(1, "rgba(120, 150, 205, 0)");
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.ellipse(CX, 308, 50, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function star(x, y, outer, inner, points = 5) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 ? inner : outer;
      const a = (i * Math.PI) / points - Math.PI / 2;
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.closePath();
  }

  function tree(t) {
    const baseY = 306;
    const tiers = [
      { top: 236, bottom: 268, half: 24 },
      { top: 252, bottom: 286, half: 32 },
      { top: 268, bottom: 304, half: 41 },
    ];

    ctx.fillStyle = "#5a3a22";
    ctx.fillRect(CX - 5, 298, 10, 12);

    tiers.slice().reverse().forEach((tier, n) => {
      const idx = 2 - n;
      const g = ctx.createLinearGradient(CX - tier.half, 0, CX + tier.half, 0);
      g.addColorStop(0, C.green[0]);
      g.addColorStop(0.5, C.green[2]);
      g.addColorStop(1, C.green[0]);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(CX, tier.top);
      ctx.lineTo(CX + tier.half, tier.bottom);
      ctx.quadraticCurveTo(CX, tier.bottom + 5, CX - tier.half, tier.bottom);
      ctx.closePath();
      ctx.fill();

      // snow resting on the branch tips
      ctx.fillStyle = "rgba(245, 250, 255, 0.92)";
      ctx.beginPath();
      ctx.moveTo(CX, tier.top);
      ctx.lineTo(CX + tier.half * 0.34, tier.top + (tier.bottom - tier.top) * 0.34);
      ctx.quadraticCurveTo(CX + 4, tier.top + (tier.bottom - tier.top) * 0.28, CX, tier.top + (tier.bottom - tier.top) * 0.36);
      ctx.quadraticCurveTo(CX - 6, tier.top + (tier.bottom - tier.top) * 0.28, CX - tier.half * 0.34, tier.top + (tier.bottom - tier.top) * 0.34);
      ctx.closePath();
      ctx.fill();
      void idx;
    });

    // Twinkling baubles and lights
    const lights = [
      [CX - 8, 256], [CX + 9, 262], [CX - 17, 276], [CX + 3, 279], [CX + 19, 281],
      [CX - 28, 294], [CX - 9, 296], [CX + 12, 297], [CX + 29, 295],
    ];
    lights.forEach(([x, y], i) => {
      const a = 0.45 + 0.55 * Math.sin(t * 2.4 + i * 1.7);
      const colour = C.bulbs[i % C.bulbs.length];
      ctx.save();
      ctx.globalAlpha = 0.25 + 0.35 * Math.max(0, a);
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.6 + 0.4 * Math.max(0, a);
      ctx.beginPath();
      ctx.arc(x, y, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Star on top
    const pulse = 0.7 + 0.3 * Math.sin(t * 2);
    const halo = ctx.createRadialGradient(CX, 232, 0, CX, 232, 22);
    halo.addColorStop(0, `rgba(255, 224, 140, ${0.75 * pulse})`);
    halo.addColorStop(1, "rgba(255, 224, 140, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(CX, 232, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.gold;
    star(CX, 233, 8.5, 3.6);
    ctx.fill();
    void baseY;
  }

  // 60 bulbs round the edge: the ones for seconds already passed are lit.
  function garland(seconds, t) {
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const x = CX + Math.cos(a) * 168;
      const y = 180 + Math.sin(a) * 168;
      const colour = C.bulbs[i % C.bulbs.length];
      const lit = i <= seconds;
      const current = i === seconds;
      const flicker = 0.75 + 0.25 * Math.sin(t * 3 + i * 0.9);

      if (lit) {
        const r = current ? 13 : 9;
        const halo = ctx.createRadialGradient(x, y, 0, x, y, r);
        halo.addColorStop(0, colour);
        halo.addColorStop(1, colour + "00");
        ctx.globalAlpha = (current ? 1 : 0.45) * flicker;
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = lit ? colour : C.unlit[i % C.unlit.length];
      ctx.beginPath();
      ctx.arc(x, y, current ? 4.6 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function daysToChristmas(time) {
    const d = new Date(time);
    const today = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    let xmas = new Date(d.getFullYear(), 11, 25);
    if (today > xmas) xmas = new Date(d.getFullYear() + 1, 11, 25);
    return Math.round((xmas - today) / 86400000);
  }

  function face(now) {
    const t = now.time / 1000;

    // Gentle shine behind the time so it stays readable over the snow.
    const shine = ctx.createRadialGradient(CX, 140, 10, CX, 140, 130);
    shine.addColorStop(0, "rgba(10, 20, 55, 0.55)");
    shine.addColorStop(1, "rgba(10, 20, 55, 0)");
    ctx.fillStyle = shine;
    ctx.fillRect(0, 0, 360, 260);

    text("MERRY CHRISTMAS", CX, 62, 15, C.gold, SERIF, "italic bold");
    ctx.save();
    ctx.strokeStyle = "rgba(255, 216, 119, 0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(CX - 62, 77);
    ctx.lineTo(CX - 8, 77);
    ctx.moveTo(CX + 8, 77);
    ctx.lineTo(CX + 62, 77);
    ctx.stroke();
    ctx.fillStyle = C.gold;
    star(CX, 77, 3.6, 1.5);
    ctx.fill();
    ctx.restore();

    // Time, with a warm glow
    const timeText = `${now.hours}${now.colon ? ":" : " "}${now.minutes}`;
    ctx.save();
    ctx.shadowColor = "rgba(255, 200, 120, 0.55)";
    ctx.shadowBlur = 18;
    text(timeText, CX, 134, 82, C.cream, SERIF, "bold");
    ctx.restore();

    text(`${now.day.toUpperCase()}  ${now.dd} ${now.month.toUpperCase()}`, CX, 188, 15, C.soft, SANS, "600");

    const days = daysToChristmas(now.time);
    const label = days === 0 ? "It's Christmas Day!" : `${days} ${days === 1 ? "day" : "days"} to Christmas`;
    text(label, CX, 212, 13, C.gold, SERIF, "italic");

    // Readouts beside the tree
    text("STEPS", 96, 244, 9, C.soft, SANS, "600");
    text(Number(now.steps).toLocaleString("en-US"), 96, 261, 16, C.hillFront, SANS, "bold");
    text("BPM", 264, 244, 9, C.soft, SANS, "600");
    text(String(now.heartRate), 264, 261, 16, C.hillFront, SANS, "bold");
    text(`${now.battery}%`, CX, 331, 11, "#6f8bbd", SANS, "600");
  }

  function draw(context, now) {
    ctx = context;
    const t = now.time / 1000;
    const seconds = Number(now.seconds);

    sky(t);
    snow(LAYERS[0], t);
    hills();
    tree(t);
    snow(LAYERS[1], t);
    face(now);
    snow(LAYERS[2], t);
    garland(seconds, t);
  }

  return { id: "christmas", name: "Christmas", animated: true, draw };
})();
