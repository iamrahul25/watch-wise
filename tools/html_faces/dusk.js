// Dusk watch face: a minimal dial where the hour is a sharp edge of shadow.
// Darkness trails anticlockwise behind the edge and fades back into the pale dial,
// so the edge itself points at the hour. A single steel hand shows the minutes.
const DuskFace = (() => {
  const C = {
    dial: "#dce6e0",
    sage: "#a3bfae",
    moss: "#3f6b52",
    forest: "#163323",
    ink: "#07140d",
    numeralDark: "#1d3d2b", // on the pale dial
    numeralLight: "#ffffff", // on the shadow
    steelDark: "#1b1b22",
    steelLight: "#c9ced8",
    brass: "#c39a5f",
    brassDark: "#7a5a2e",
  };
  const SANS = '"Helvetica Neue", "Segoe UI", Roboto, system-ui, sans-serif';
  const CX = 180;
  const CY = 180;
  const NUMERAL_RADIUS = 152; // pushed out towards the border
  const MINUTE_LENGTH = 158;
  const TAIL_LENGTH = 34;

  // The shadow fade, as [position along the conic gradient, colour].
  const SHADE = [
    [0, C.dial],
    [0.56, C.dial],
    [0.67, C.sage],
    [0.77, C.moss],
    [0.88, C.forest],
    [1, C.ink],
  ];

  let ctx;

  // Angle measured clockwise from 12 o'clock, converted to canvas radians.
  const toCanvas = (turns) => turns * Math.PI * 2 - Math.PI / 2;

  function dial(hourTurns) {
    ctx.fillStyle = C.dial;
    ctx.fillRect(0, 0, 360, 360);

    // The gradient starts on the hour edge. Clockwise from it the dial is pale;
    // the shadow builds up anticlockwise and is darkest right behind the edge.
    const edge = toCanvas(hourTurns);
    const shade = ctx.createConicGradient(edge, CX, CY);
    for (const [at, colour] of SHADE) shade.addColorStop(at, colour);
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 360, 360);

    // A soft vignette gives the flat dial a little depth near the rim.
    const rim = ctx.createRadialGradient(CX, CY, 120, CX, CY, 230);
    rim.addColorStop(0, "rgba(10, 30, 20, 0)");
    rim.addColorStop(1, "rgba(10, 30, 20, 0.22)");
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, 360, 360);
  }

  const rgbOf = (hex) => [0, 1, 2].map((i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16));

  // The dial colour under a numeral: where it sits along the fade, read from SHADE.
  function dialColour(numeralTurns, hourTurns) {
    const t = (((numeralTurns - hourTurns) % 1) + 1) % 1; // position along the gradient
    for (let i = 1; i < SHADE.length; i++) {
      const [a, from] = SHADE[i - 1];
      const [b, to] = SHADE[i];
      if (t > b) continue;
      const k = (t - a) / (b - a);
      const f = rgbOf(from);
      const g = rgbOf(to);
      return f.map((v, c) => v + (g[c] - v) * k);
    }
    return rgbOf(C.ink);
  }

  // WCAG relative luminance and contrast ratio.
  function luminance([r, g, b]) {
    const lin = (v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  }
  const contrast = (l1, l2) => (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  const DARK_LUM = luminance(rgbOf(C.numeralDark));
  const LIGHT_LUM = luminance(rgbOf(C.numeralLight));

  // True when white reads better than dark ink on the dial under this numeral.
  // Each numeral picks one or the other outright: a colour blended halfway between
  // them lands on the same mid-green as the fade and disappears.
  function onDark(numeralTurns, hourTurns) {
    const bg = luminance(dialColour(numeralTurns, hourTurns));
    return contrast(LIGHT_LUM, bg) > contrast(DARK_LUM, bg);
  }

  function numerals(hourTurns) {
    ctx.font = `500 23px ${SANS}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let n = 1; n <= 12; n++) {
      const k = onDark(n / 12, hourTurns) ? 1 : 0;
      ctx.fillStyle = k ? C.numeralLight : C.numeralDark;
      // A soft shadow only on the white numerals, so they lift off the dark side.
      ctx.shadowColor = `rgba(0, 0, 0, ${0.35 * k})`;
      ctx.shadowBlur = 3;
      ctx.shadowOffsetY = 1;
      const a = toCanvas(n / 12);
      ctx.fillText(String(n), CX + Math.cos(a) * NUMERAL_RADIUS, CY + Math.sin(a) * NUMERAL_RADIUS + 1);
    }
    ctx.shadowColor = "transparent";
  }

  function minuteHand(minuteTurns) {
    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(minuteTurns * Math.PI * 2);

    ctx.shadowColor = "rgba(5, 20, 12, 0.35)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 1.5;
    ctx.shadowOffsetY = 2.5;

    // Polished steel: a dark edge and a bright edge, so it reads on both halves of the dial.
    const steel = ctx.createLinearGradient(-2.4, 0, 2.4, 0);
    steel.addColorStop(0, C.steelDark);
    steel.addColorStop(0.45, C.steelDark);
    steel.addColorStop(0.55, C.steelLight);
    steel.addColorStop(1, "#8e94a0");
    ctx.fillStyle = steel;
    ctx.beginPath();
    ctx.moveTo(-1.1, -MINUTE_LENGTH);
    ctx.lineTo(1.1, -MINUTE_LENGTH);
    ctx.lineTo(2.4, TAIL_LENGTH);
    ctx.lineTo(-2.4, TAIL_LENGTH);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function pin() {
    const brass = ctx.createRadialGradient(CX - 2, CY - 2, 1, CX, CY, 8);
    brass.addColorStop(0, "#f0d7a4");
    brass.addColorStop(0.6, C.brass);
    brass.addColorStop(1, C.brassDark);
    ctx.fillStyle = brass;
    ctx.beginPath();
    ctx.arc(CX, CY, 7.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#2a2220";
    ctx.beginPath();
    ctx.arc(CX, CY, 3.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = C.brass;
    ctx.beginPath();
    ctx.arc(CX, CY, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function draw(context, now) {
    ctx = context;
    const d = new Date(now.time);
    const minutes = d.getMinutes() + d.getSeconds() / 60;
    const hourTurns = ((d.getHours() % 12) + minutes / 60) / 12;

    dial(hourTurns);
    numerals(hourTurns);
    minuteHand(minutes / 60);
    pin();
  }

  return { id: "dusk", name: "Dusk", animated: false, draw };
})();
