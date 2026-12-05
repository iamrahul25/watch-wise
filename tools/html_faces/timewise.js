// Timewise watch face: a classic field watch. A dial in a dark steel case, bold numerals
// at the even hours, batons at the odd ones, and an orange tip at every hour. Battery sits
// on the left, day and date on the right. The hands carry cream lume with orange edges,
// and an orange seconds hand ticks once a second.
// makeTimewiseFace draws it in any palette: Timewise is a warm cream dial, Timewise Dark
// is the same face on black with topographic contour lines across the lower half.
function makeTimewiseFace(id, name, C) {
  const CX = 180;
  const CY = 180;
  const TAU = Math.PI * 2;
  // Bahnschrift ships with Windows and has the squared, DIN-like look of the numerals.
  const DIN = 'Bahnschrift, "DIN Alternate", "DIN 2014", "Arial Narrow", "Segoe UI", sans-serif';

  const DIAL_R = 163;
  const NUMERAL_R = 117;

  let ctx;

  const polar = (turns, r) => [CX + Math.sin(turns * TAU) * r, CY - Math.cos(turns * TAU) * r];

  function radialLine(turns, r1, r2, width, colour) {
    const [x1, y1] = polar(turns, r1);
    const [x2, y2] = polar(turns, r2);
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.lineCap = "butt";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function text(value, x, y, size, colour, weight = 700, spacing = 0) {
    ctx.font = `${weight} ${size}px ${DIN}`;
    if ("letterSpacing" in ctx) ctx.letterSpacing = `${spacing}px`;
    ctx.fillStyle = colour;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(value, x, y);
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  }

  /* ---------- case and dial ---------- */

  function caseAndDial() {
    ctx.fillStyle = C.back;
    ctx.fillRect(0, 0, 360, 360);

    // Brushed steel case, lit from the top left.
    const steel = ctx.createLinearGradient(40, 20, 320, 340);
    steel.addColorStop(0, C.caseLight);
    steel.addColorStop(0.35, C.caseMid);
    steel.addColorStop(0.6, C.caseDark);
    steel.addColorStop(0.85, C.caseMid);
    steel.addColorStop(1, C.caseLight);
    ctx.fillStyle = steel;
    ctx.beginPath();
    ctx.arc(CX, CY, 180, 0, TAU);
    ctx.fill();

    // A polished chamfer and a dark seat where the crystal meets the case.
    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(CX, CY, 177.5, Math.PI * 0.95, Math.PI * 1.75);
    ctx.stroke();
    ctx.fillStyle = C.seat;
    ctx.beginPath();
    ctx.arc(CX, CY, DIAL_R + 3, 0, TAU);
    ctx.fill();

    // The dial, a touch darker towards the rim.
    const dial = ctx.createRadialGradient(CX - 25, CY - 30, 20, CX, CY, DIAL_R);
    dial.addColorStop(0, C.dialCentre);
    dial.addColorStop(0.75, C.dial);
    dial.addColorStop(1, C.dialEdge);
    ctx.fillStyle = dial;
    ctx.beginPath();
    ctx.arc(CX, CY, DIAL_R, 0, TAU);
    ctx.fill();

    // Inner shadow from the case onto the dial.
    const lip = ctx.createRadialGradient(CX, CY, DIAL_R - 10, CX, CY, DIAL_R);
    lip.addColorStop(0, "rgba(0, 0, 0, 0)");
    lip.addColorStop(1, C.lip);
    ctx.fillStyle = lip;
    ctx.beginPath();
    ctx.arc(CX, CY, DIAL_R, 0, TAU);
    ctx.fill();
  }

  // Topographic contour lines across the lower half: a few hills, traced at even heights.
  // Each line fades out towards its ends so it melts into the dial.
  function contours() {
    if (!C.waves) return;
    const LEFT = 84;
    const RIGHT = 296;
    const LINES = 15;
    // Height of the ground at x, as a sum of soft hills (bigger means higher).
    const ground = (x) =>
      9 * Math.sin(x * 0.034 + 0.6) + 6 * Math.sin(x * 0.071 + 2.1) + 3 * Math.sin(x * 0.13 + 0.4);

    ctx.save();
    ctx.beginPath();
    ctx.arc(CX, CY, 146, 0, TAU);
    ctx.clip();
    ctx.lineWidth = 0.7;
    ctx.lineJoin = "round";
    for (let i = 0; i < LINES; i++) {
      const k = i / (LINES - 1); // 0 at the top line, 1 at the bottom
      const base = 222 + i * 4.1;
      const lift = 0.55 + 0.75 * Math.sin(k * Math.PI); // lines in the middle follow the hills most
      const [r, g, b] = k < 0.35 ? C.waves.high : k < 0.75 ? C.waves.mid : C.waves.low;
      const alpha = C.waves.alpha * (0.55 + 0.45 * Math.sin(k * Math.PI));
      const fade = ctx.createLinearGradient(LEFT, 0, RIGHT, 0);
      fade.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
      fade.addColorStop(0.22, `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`);
      fade.addColorStop(0.78, `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`);
      fade.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.strokeStyle = fade;
      ctx.beginPath();
      for (let x = LEFT; x <= RIGHT; x += 2) {
        const y = base - ground(x + i * 3.2) * lift;
        x === LEFT ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function markers() {
    // Minute track.
    for (let i = 0; i < 60; i++) {
      if (i % 5 === 0) continue;
      radialLine(i / 60, 151, 157, 1.3, C.minute);
    }

    for (let h = 0; h < 12; h++) {
      const turns = h / 12;
      // An orange tip at every hour.
      radialLine(turns, 145, 158, 3.6, C.orange);
      // Batons at the odd hours; the even hours carry numerals.
      if (h % 2 === 1) radialLine(turns, 112, 140, 6, C.ink);
    }

    for (const n of [12, 2, 4, 6, 8, 10]) {
      const [x, y] = polar((n % 12) / 12, NUMERAL_R);
      text(String(n), x, y + 1, 30, C.ink, 700);
    }
  }

  /* ---------- complications ---------- */

  function brand() {
    text("TIMEWISE", CX, 106, 15, C.ink, 700, 2.4);
    text("CLASSIC", CX, 123, 8.5, C.subInk, 600, 1.6);
  }

  function battery(level) {
    const x = 106;
    const y = 166;
    const w = 20;
    const h = 11;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, 2);
    ctx.stroke();
    ctx.fillStyle = C.ink;
    ctx.fillRect(x + w / 2 + 0.8, y - 2.5, 2, 5);
    // Four cells, lit by the charge level.
    const cells = Math.ceil(level / 25);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i < cells ? C.ink : C.cellOff;
      ctx.fillRect(x - w / 2 + 2.4 + i * 4, y - h / 2 + 2.4, 3, h - 4.8);
    }
    text(`${level}%`, x, 190, 19, C.ink, 700);
    text("BATTERY", x, 209, 8, C.subInk, 600, 1);
  }

  function dayDate(now) {
    text(now.day.toUpperCase(), 254, 168, 19, C.orange, 700, 0.5);
    text(String(Number(now.dd)), 254, 191, 18, C.ink, 700);
  }

  /* ---------- hands ---------- */

  // A baton hand with a pointed tip and a cream lume insert edged in orange.
  function hand(turns, length, width, lumeFrom) {
    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(turns * TAU);

    const body = () => {
      ctx.beginPath();
      ctx.moveTo(-width / 2, 16);
      ctx.lineTo(-width / 2, -length + width);
      ctx.lineTo(0, -length);
      ctx.lineTo(width / 2, -length + width);
      ctx.lineTo(width / 2, 16);
      ctx.closePath();
    };
    ctx.shadowColor = C.handShadow;
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 3;
    body();
    ctx.fillStyle = C.hand;
    ctx.fill();
    ctx.shadowColor = "transparent";
    if (C.handEdge) {
      ctx.strokeStyle = C.handEdge;
      ctx.lineWidth = 0.8;
      ctx.lineJoin = "miter";
      ctx.stroke();
    }

    // Lume insert.
    const inset = width * 0.24;
    const iw = width / 2 - inset;
    ctx.beginPath();
    ctx.moveTo(-iw, -lumeFrom);
    ctx.lineTo(-iw, -length + width + inset * 0.6);
    ctx.lineTo(0, -length + inset * 2.6);
    ctx.lineTo(iw, -length + width + inset * 0.6);
    ctx.lineTo(iw, -lumeFrom);
    ctx.closePath();
    ctx.fillStyle = C.lume;
    ctx.fill();
    ctx.strokeStyle = C.orange;
    ctx.lineWidth = 1.2;
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.restore();
  }

  function secondsHand(turns) {
    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(turns * TAU);
    ctx.shadowColor = C.handShadow;
    ctx.shadowBlur = 3;
    ctx.shadowOffsetX = 1.5;
    ctx.shadowOffsetY = 2.5;
    ctx.fillStyle = C.orange;
    ctx.beginPath();
    ctx.moveTo(-0.6, -150);
    ctx.lineTo(0.6, -150);
    ctx.lineTo(1.3, 28);
    ctx.lineTo(-1.3, 28);
    ctx.closePath();
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.restore();
  }

  function hub() {
    ctx.fillStyle = C.hand;
    ctx.beginPath();
    ctx.arc(CX, CY, 8.5, 0, TAU);
    ctx.fill();
    if (C.handEdge) {
      ctx.strokeStyle = C.handEdge;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    ctx.fillStyle = C.orange;
    ctx.beginPath();
    ctx.arc(CX, CY, 4.6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#7a2e05";
    ctx.beginPath();
    ctx.arc(CX, CY, 1.6, 0, TAU);
    ctx.fill();
  }

  function draw(context, now) {
    ctx = context;
    const d = new Date(now.time);
    const seconds = d.getSeconds(); // a quartz tick, once a second
    const minutes = d.getMinutes() + seconds / 60;
    const hours = (d.getHours() % 12) + minutes / 60;

    caseAndDial();
    contours();
    markers();
    brand();
    battery(now.battery);
    dayDate(now);

    hand(hours / 12, 84, 11, 30);
    hand(minutes / 60, 130, 9, 34);
    secondsHand(seconds / 60);
    hub();
  }

  return { id, name, animated: false, draw };
}

const TimewiseFace = makeTimewiseFace("timewise", "Timewise", {
  back: "#111112",
  caseLight: "#9c9b97",
  caseMid: "#555452",
  caseDark: "#1e1e1d",
  seat: "#1c1c1b",
  dialCentre: "#f8f0e3",
  dial: "#f3e9d9",
  dialEdge: "#e2d3bd",
  lip: "rgba(60, 40, 20, 0.28)",
  ink: "#141414",
  subInk: "#3a3a3a",
  minute: "#141414",
  cellOff: "rgba(20, 20, 20, 0.15)",
  orange: "#f26a1b",
  lume: "#fbf4e6",
  hand: "#141414",
  handShadow: "rgba(40, 25, 10, 0.4)",
});

const TimewiseDarkFace = makeTimewiseFace("timewise-dark", "Timewise Dark", {
  back: "#0a0a0b",
  caseLight: "#a3a29e",
  caseMid: "#4c4b49",
  caseDark: "#161616",
  seat: "#050505",
  dialCentre: "#1d1d1e",
  dial: "#131314",
  dialEdge: "#0a0a0a",
  lip: "rgba(0, 0, 0, 0.6)",
  ink: "#f0e5d0", // cream numerals, batons and text
  subInk: "#c9bfad",
  minute: "#6e6b66",
  cellOff: "rgba(240, 229, 208, 0.18)",
  orange: "#ff6a1a",
  lume: "#f6ecd8",
  hand: "#232325",
  handEdge: "#9a968f", // a steel edge so the dark hands read on the black dial
  handShadow: "rgba(0, 0, 0, 0.7)",
  // Contour lines: green on the high ground, orange and rust lower down.
  waves: { high: [74, 122, 84], mid: [230, 96, 36], low: [170, 58, 30], alpha: 0.65 },
});
