// Cylinder watch face: the time is read off four rolling digit drums laid across a
// black and gunmetal movement. When the minute changes, each drum that needs to rolls up
// to its next digit with a small overshoot and settle. Around the drums: a gold balance
// wheel swinging under its cock, a bronze guilloché disc turning once a minute, gold and
// bronze gears ticking behind the bridges, a small seconds dial, and an engraved plate
// carrying the day and date.
const CylinderFace = (() => {
  const SANS = 'Bahnschrift, "DIN Alternate", "Segoe UI", Roboto, system-ui, sans-serif';
  const SERIF = '"Trajan Pro", "Times New Roman", Times, Georgia, serif';
  const CX = 180;
  const CY = 180;
  const TAU = Math.PI * 2;
  const PLATE_R = 168;

  const METALS = {
    gunmetal: { base: "#3a3c41", light: "#7f838b", dark: "#16171a", edge: "#060607", cool: true },
    gold: { base: "#d8a640", light: "#ffe9a8", dark: "#7a4f12", edge: "#3d2808" },
    bronze: { base: "#b06c34", light: "#f2b77d", dark: "#58300f", edge: "#241205" },
  };

  // The drum bar: four drums (hours, hours, minutes, minutes) on one axle.
  const BAR_Y = 172;
  const DRUM_R = 31; // cylinder radius, seen side on
  const DRUMS = [
    { x: 60, w: 50, base: 3 }, // tens of hours, 0-2
    { x: 114, w: 50, base: 10 },
    { x: 174, w: 50, base: 6 }, // tens of minutes, 0-5
    { x: 228, w: 50, base: 10 },
  ];
  const SLOT = (68 * Math.PI) / 180; // angle between digits around a drum
  const ROLL_MS = 750;

  const BALANCE = { x: 86, y: 94, r: 30 };
  const DISC = { x: 266, y: 92, r: 38 };
  const SUBDIAL = { x: 116, y: 288, r: 34 };
  const PLAQUE = { x: 180, y: 232, w: 196, h: 26 };

  // Gears, back to front, as in the other mechanical faces: a gear sits at a point and
  // turns at `drive` times the train speed, or meshes with an earlier gear at an angle.
  const GEAR_DEFS = [
    { id: "g1", teeth: 32, m: 2, metal: "gold", at: [178, 92], drive: 1 },
    { id: "g2", teeth: 14, m: 2, metal: "bronze", mesh: ["g1", -150] },
    { id: "g3", teeth: 24, m: 2, metal: "gunmetal", mesh: ["g1", -40] },
    { id: "g4", teeth: 28, m: 2, metal: "gold", at: [266, 288], drive: -0.6 },
    { id: "g5", teeth: 12, m: 2, metal: "bronze", mesh: ["g4", 196] },
    { id: "g6", teeth: 20, m: 2, metal: "gunmetal", mesh: ["g4", -62] },
  ];

  const GEARS = [];
  const byId = {};
  for (const def of GEAR_DEFS) {
    const g = { ...def, rp: (def.teeth * def.m) / 2 };
    if (def.mesh) {
      const parent = byId[def.mesh[0]];
      const theta = (def.mesh[1] * Math.PI) / 180;
      const dist = parent.rp + g.rp;
      g.x = parent.x + Math.cos(theta) * dist;
      g.y = parent.y + Math.sin(theta) * dist;
      g.parent = parent;
      g.ratio = -parent.teeth / g.teeth;
      // A tooth of the parent facing this gear lines up with a gap on this gear.
      g.offset = theta + Math.PI + (theta * parent.teeth) / g.teeth - Math.PI / g.teeth;
    } else {
      [g.x, g.y] = def.at;
    }
    GEARS.push(g);
    byId[g.id] = g;
  }

  let ctx;
  let s = 1; // device pixels per face unit, for crisp offscreen layers and shadows
  const caches = new Map();

  /* ---------- small helpers ---------- */

  function offscreen(size) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.max(1, Math.ceil(size));
    return canvas;
  }

  function shadow(c, blur, dx, dy, colour = "rgba(0, 0, 0, 0.6)") {
    c.shadowColor = colour;
    c.shadowBlur = blur * s;
    c.shadowOffsetX = dx * s;
    c.shadowOffsetY = dy * s;
  }

  function noShadow(c) {
    c.shadowColor = "transparent";
    c.shadowBlur = 0;
    c.shadowOffsetX = 0;
    c.shadowOffsetY = 0;
  }

  function circle(c, x, y, r) {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
  }

  function goldGradient(c, x0, y0, x1, y1) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, "#ffe9a8");
    g.addColorStop(0.45, "#d8a640");
    g.addColorStop(0.55, "#f5d58a");
    g.addColorStop(1, "#7a4f12");
    return g;
  }

  function screw(c, x, y, r, angle) {
    const head = c.createRadialGradient(x - r * 0.4, y - r * 0.4, 0, x, y, r);
    head.addColorStop(0, "#fff1c8");
    head.addColorStop(0.55, "#c08a38");
    head.addColorStop(1, "#4a300c");
    c.fillStyle = head;
    circle(c, x, y, r);
    c.fill();
    c.strokeStyle = "rgba(30, 18, 4, 0.85)";
    c.lineWidth = r * 0.32;
    c.beginPath();
    c.moveTo(x - Math.cos(angle) * r * 0.85, y - Math.sin(angle) * r * 0.85);
    c.lineTo(x + Math.cos(angle) * r * 0.85, y + Math.sin(angle) * r * 0.85);
    c.stroke();
  }

  function jewel(c, x, y, r) {
    const chaton = c.createRadialGradient(x - r * 0.4, y - r * 0.4, 0, x, y, r * 1.7);
    chaton.addColorStop(0, "#fff0c0");
    chaton.addColorStop(0.5, "#d6aa52");
    chaton.addColorStop(1, "#6a4614");
    c.fillStyle = chaton;
    circle(c, x, y, r * 1.6);
    c.fill();
    const ruby = c.createRadialGradient(x - r * 0.35, y - r * 0.35, 0, x, y, r);
    ruby.addColorStop(0, "#ffb3c0");
    ruby.addColorStop(0.35, "#e0294f");
    ruby.addColorStop(1, "#5c0016");
    c.fillStyle = ruby;
    circle(c, x, y, r);
    c.fill();
  }

  // A gunmetal plate with a bevelled edge, filled from a path builder.
  function plate(c, build, light = "#5c5f66", dark = "#24262a") {
    c.save();
    shadow(c, 8, 2.5, 4.5, "rgba(0, 0, 0, 0.85)");
    build(c);
    const g = c.createLinearGradient(0, 40, 0, 330);
    g.addColorStop(0, light);
    g.addColorStop(1, dark);
    c.fillStyle = g;
    c.fill();
    noShadow(c);
    build(c);
    c.strokeStyle = "rgba(230, 235, 245, 0.25)";
    c.lineWidth = 1.2;
    c.stroke();
    c.restore();
  }

  /* ---------- gears ---------- */

  function toothPath(c, teeth, rp, m) {
    const ro = rp + m * 0.9;
    const rr = rp - m * 1.15;
    const pitch = TAU / teeth;
    c.beginPath();
    for (let k = 0; k < teeth; k++) {
      const a = k * pitch;
      c.arc(0, 0, rr, a - 0.5 * pitch, a - 0.27 * pitch);
      c.lineTo(Math.cos(a - 0.15 * pitch) * ro, Math.sin(a - 0.15 * pitch) * ro);
      c.arc(0, 0, ro, a - 0.15 * pitch, a + 0.15 * pitch);
      c.lineTo(Math.cos(a + 0.27 * pitch) * rr, Math.sin(a + 0.27 * pitch) * rr);
      c.arc(0, 0, rr, a + 0.27 * pitch, a + 0.5 * pitch);
    }
    c.closePath();
  }

  function windowPaths(c, spokes, ri, rh, sw) {
    for (let j = 0; j < spokes; j++) {
      const a1 = (j / spokes) * TAU + 0.3;
      const a2 = ((j + 1) / spokes) * TAU + 0.3;
      c.moveTo(Math.cos(a2 - sw / ri) * ri, Math.sin(a2 - sw / ri) * ri);
      c.arc(0, 0, ri, a2 - sw / ri, a1 + sw / ri, true);
      c.lineTo(Math.cos(a1 + sw / rh) * rh, Math.sin(a1 + sw / rh) * rh);
      c.arc(0, 0, rh, a1 + sw / rh, a2 - sw / rh);
      c.closePath();
    }
  }

  // A gear drawn once at rest, with circular graining that looks right at any angle.
  function gearSprite(g) {
    const metal = METALS[g.metal];
    const ro = g.rp + g.m * 0.9;
    const rr = g.rp - g.m * 1.15;
    const canvas = offscreen((ro + 2) * 2 * s);
    const c = canvas.getContext("2d");
    c.translate(canvas.width / 2, canvas.height / 2);
    c.scale(s, s);

    const spokes = g.teeth >= 30 ? 5 : g.teeth >= 18 ? 4 : 0;
    const ri = rr - Math.max(3, g.rp * 0.14);
    const rh = Math.max(6, g.rp * 0.3);
    const sw = Math.max(1.8, g.rp * 0.07);
    const shape = () => {
      toothPath(c, g.teeth, g.rp, g.m);
      if (spokes) windowPaths(c, spokes, ri, rh, sw);
    };

    shape();
    const body = c.createRadialGradient(0, 0, 0, 0, 0, ro);
    body.addColorStop(0, metal.light);
    body.addColorStop(0.55, metal.base);
    body.addColorStop(1, metal.dark);
    c.fillStyle = body;
    c.fill("evenodd");

    c.save();
    shape();
    c.clip("evenodd");
    c.lineWidth = 0.35;
    for (let r = 2; r < ro; r += 0.7) {
      c.strokeStyle = Math.sin(r * 7.3) > 0 ? "rgba(255, 245, 220, 0.07)" : "rgba(0, 0, 0, 0.08)";
      circle(c, 0, 0, r);
      c.stroke();
    }
    c.strokeStyle = metal.cool ? "rgba(210, 220, 235, 0.35)" : "rgba(255, 240, 220, 0.45)";
    c.lineWidth = 0.8;
    circle(c, 0, 0, rr - 0.6);
    c.stroke();
    c.restore();

    c.strokeStyle = metal.edge;
    c.lineWidth = 0.7;
    shape();
    c.stroke();

    if (g.teeth >= 14) {
      const pr = Math.min(rh - 1.5, Math.max(3.5, g.rp * 0.22));
      toothPath(c, 8, pr - 0.9, 0.9);
      const pin = c.createRadialGradient(-pr * 0.3, -pr * 0.3, 0, 0, 0, pr + 1);
      pin.addColorStop(0, "#f4f5f7");
      pin.addColorStop(0.6, "#9aa0a8");
      pin.addColorStop(1, "#3a3d42");
      c.fillStyle = pin;
      c.fill();
    }
    return { canvas, half: canvas.width / 2 / s };
  }

  // Lighting stays fixed while the gear turns underneath it, like a real brushed surface.
  function lightGear(sprite, angle, metal) {
    const temp = sprite.temp || (sprite.temp = offscreen(sprite.canvas.width));
    const c = temp.getContext("2d");
    const w = temp.width;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, w, w);
    c.translate(w / 2, w / 2);
    c.rotate(angle);
    c.drawImage(sprite.canvas, -w / 2, -w / 2);
    c.setTransform(1, 0, 0, 1, 0, 0);

    c.globalCompositeOperation = "source-atop";
    const sheen = c.createConicGradient(-Math.PI / 4, w / 2, w / 2);
    const hi = METALS[metal].cool ? "rgba(220, 230, 255, 0.26)" : "rgba(255, 236, 210, 0.45)";
    sheen.addColorStop(0, hi);
    sheen.addColorStop(0.1, "rgba(255, 255, 255, 0)");
    sheen.addColorStop(0.25, "rgba(0, 0, 0, 0.3)");
    sheen.addColorStop(0.4, "rgba(255, 255, 255, 0)");
    sheen.addColorStop(0.5, hi);
    sheen.addColorStop(0.6, "rgba(255, 255, 255, 0)");
    sheen.addColorStop(0.75, "rgba(0, 0, 0, 0.3)");
    sheen.addColorStop(0.9, "rgba(255, 255, 255, 0)");
    sheen.addColorStop(1, hi);
    c.fillStyle = sheen;
    c.fillRect(0, 0, w, w);
    c.globalCompositeOperation = "source-over";
    return temp;
  }

  /* ---------- timing ---------- */

  // The balance swings once a second; each half swing lets the train jump one step,
  // with a quick overshoot and settle like a real escapement.
  function timing(ms) {
    const t = (ms % 3600000) / 1000;
    const beat = Math.floor(t * 2);
    const f = t * 2 - beat;
    let ease = 1;
    if (f < 0.14) {
      const x = f / 0.14;
      ease = 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2);
    }
    return {
      train: ((beat + ease) / 120) * TAU, // the gold wheel turns once a minute
      balance: 3 * Math.sin(t * TAU),
      disc: ((ms % 60000) / 60000) * TAU, // the guilloché disc sweeps once a minute
    };
  }

  function gearAngle(g, train) {
    if (g.parent) return gearAngle(g.parent, train) * g.ratio + g.offset;
    return train * g.drive;
  }

  /* ---------- static layers, cached per scale ---------- */

  function layer(draw) {
    const canvas = offscreen(360 * s);
    const c = canvas.getContext("2d");
    c.scale(s, s);
    draw(c);
    return canvas;
  }

  // Case, the black movement plate with perlage, and its shadowed rim.
  function caseAndPlate(c) {
    c.fillStyle = "#050506";
    c.fillRect(0, 0, 360, 360);

    const steel = c.createLinearGradient(30, 20, 330, 340);
    steel.addColorStop(0, "#6b6e75");
    steel.addColorStop(0.4, "#24262a");
    steel.addColorStop(0.7, "#121315");
    steel.addColorStop(1, "#45484e");
    c.fillStyle = steel;
    circle(c, CX, CY, 180);
    c.fill();
    c.strokeStyle = goldGradient(c, 20, 20, 340, 340);
    c.lineWidth = 2;
    circle(c, CX, CY, PLATE_R + 2);
    c.stroke();

    c.save();
    circle(c, CX, CY, PLATE_R);
    c.clip();
    c.fillStyle = "#0d0e10";
    c.fillRect(0, 0, 360, 360);
    for (let y = 10; y < 352; y += 8) {
      for (let x = 10 + ((y / 8) % 2) * 4; x < 352; x += 8) {
        const p = c.createRadialGradient(x - 1.5, y - 1.5, 0, x, y, 6.5);
        p.addColorStop(0, "rgba(190, 195, 205, 0.09)");
        p.addColorStop(0.7, "rgba(110, 115, 125, 0.035)");
        p.addColorStop(1, "rgba(0, 0, 0, 0.1)");
        c.fillStyle = p;
        circle(c, x, y, 6.5);
        c.fill();
      }
    }
    c.restore();
  }

  // Bridges over the gears: the cradle for the drum bar, the balance cock and the
  // disc bridge, all gunmetal with gold screws.
  function bridges(c) {
    c.save();
    circle(c, CX, CY, PLATE_R);
    c.clip();

    // Balance cock: an arm from the left edge out to the balance.
    plate(c, (p) => {
      p.beginPath();
      p.moveTo(14, 118);
      p.lineTo(60, 104);
      p.arc(BALANCE.x, BALANCE.y, 11, Math.PI * 0.85, Math.PI * 2.85);
      p.lineTo(60, 128);
      p.lineTo(14, 140);
      p.closePath();
    });
    screw(c, 30, 126, 3.4, 0.5);

    // Disc bridge: a broad crescent arm from the right edge to the disc.
    plate(c, (p) => {
      p.beginPath();
      p.moveTo(346, 118);
      p.lineTo(300, 128);
      p.lineTo(300, 140);
      p.lineTo(346, 142);
      p.closePath();
    });
    screw(c, 330, 132, 3.4, 1.2);

    // Cradle under the drum bar.
    plate(c, (p) => {
      p.beginPath();
      p.roundRect(22, BAR_Y - DRUM_R - 9, 316, DRUM_R * 2 + 18, 14);
    });
    for (const [x, y] of [[34, BAR_Y - DRUM_R - 1], [34, BAR_Y + DRUM_R + 1], [326, BAR_Y - DRUM_R - 1], [326, BAR_Y + DRUM_R + 1]]) {
      screw(c, x, y, 3, x * 0.07 + y * 0.03);
    }

    // Lower bridge holding the plate and the seconds dial.
    plate(c, (p) => {
      p.beginPath();
      p.moveTo(36, 250);
      p.quadraticCurveTo(180, 205, 324, 250);
      p.lineTo(318, 262);
      p.quadraticCurveTo(180, 222, 42, 262);
      p.closePath();
    });
    c.restore();
  }

  // Small seconds dial: black, gold indices, sunk into the plate.
  function subdialFace(c) {
    const { x, y, r } = SUBDIAL;
    shadow(c, 6, 0, 2, "rgba(0, 0, 0, 0.9)");
    c.fillStyle = goldGradient(c, x - r, y - r, x + r, y + r);
    circle(c, x, y, r + 2.5);
    c.fill();
    noShadow(c);
    const face = c.createRadialGradient(x - 6, y - 8, 2, x, y, r);
    face.addColorStop(0, "#202124");
    face.addColorStop(1, "#08080a");
    c.fillStyle = face;
    circle(c, x, y, r);
    c.fill();
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * TAU;
      const big = i % 5 === 0;
      c.strokeStyle = big ? "#e8c070" : "rgba(220, 190, 130, 0.55)";
      c.lineWidth = big ? 1.4 : 0.6;
      const r1 = big ? r - 7 : r - 4;
      c.beginPath();
      c.moveTo(x + Math.sin(a) * r1, y - Math.cos(a) * r1);
      c.lineTo(x + Math.sin(a) * (r - 1.5), y - Math.cos(a) * (r - 1.5));
      c.stroke();
    }
    c.fillStyle = "#e8c070";
    c.font = `600 7px ${SANS}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (const [label, a] of [["60", 0], ["15", 0.25], ["30", 0.5], ["45", 0.75]]) {
      const ang = a * TAU;
      c.fillText(label, x + Math.sin(ang) * (r - 13), y - Math.cos(ang) * (r - 13));
    }
  }

  // Guilloché disc: a rose-engine pattern of wavy rings, drawn once and turned.
  function discSprite() {
    const { r } = DISC;
    const canvas = offscreen((r + 2) * 2 * s);
    const c = canvas.getContext("2d");
    c.translate(canvas.width / 2, canvas.height / 2);
    c.scale(s, s);
    const base = c.createRadialGradient(-8, -10, 2, 0, 0, r);
    base.addColorStop(0, "#3a2614");
    base.addColorStop(1, "#120b05");
    c.fillStyle = base;
    circle(c, 0, 0, r);
    c.fill();
    c.lineWidth = 0.45;
    for (let k = 0; k < 30; k++) {
      const rad = 6 + k * 1.05;
      c.strokeStyle = `rgba(${k % 2 ? "232, 160, 90" : "255, 210, 140"}, ${0.35 + (k % 3) * 0.12})`;
      c.beginPath();
      for (let i = 0; i <= 240; i++) {
        const a = (i / 240) * TAU;
        const rr = rad + 1.4 * Math.sin(a * 12 + k * 0.5);
        i ? c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      c.stroke();
    }
    return canvas;
  }

  function layers() {
    let set = caches.get(s);
    if (!set) {
      set = {
        base: layer(caseAndPlate),
        bridges: layer(bridges),
        subdial: layer(subdialFace),
        disc: discSprite(),
        sprites: GEARS.map(gearSprite),
      };
      caches.set(s, set);
    }
    return set;
  }

  /* ---------- moving parts ---------- */

  function drawGears(set, train) {
    ctx.save();
    circle(ctx, CX, CY, PLATE_R);
    ctx.clip();
    GEARS.forEach((g, i) => {
      const sprite = set.sprites[i];
      const lit = lightGear(sprite, gearAngle(g, train), g.metal);
      shadow(ctx, 5, 2, 3, "rgba(0, 0, 0, 0.75)");
      ctx.drawImage(lit, g.x - sprite.half, g.y - sprite.half, sprite.half * 2, sprite.half * 2);
    });
    noShadow(ctx);
    ctx.restore();
  }

  function drawBalance(angle) {
    const { x, y, r } = BALANCE;
    ctx.save();
    ctx.translate(x, y);

    // Hairspring, wound tighter or looser as the balance turns.
    ctx.strokeStyle = "#7fa6e8";
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    for (let i = 0; i <= 300; i++) {
      const k = i / 300;
      const a = k * 7 * TAU + angle * (1 - k) * 0.9;
      const rad = 3.6 + k * (r * 0.55);
      i ? ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad) : ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.stroke();

    ctx.rotate(angle);
    shadow(ctx, 5, 2.5, 3.5, "rgba(0, 0, 0, 0.75)");
    ctx.strokeStyle = goldGradient(ctx, -r, -r, r, r);
    ctx.lineWidth = 3.8;
    circle(ctx, 0, 0, r - 2);
    ctx.stroke();
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 3, Math.sin(a) * 3);
      ctx.lineTo(Math.cos(a) * (r - 3), Math.sin(a) * (r - 3));
      ctx.stroke();
    }
    noShadow(ctx);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU + 0.26;
      const sx = Math.cos(a) * (r - 0.2);
      const sy = Math.sin(a) * (r - 0.2);
      const head = ctx.createRadialGradient(sx - 0.5, sy - 0.5, 0, sx, sy, 1.7);
      head.addColorStop(0, "#fff3cc");
      head.addColorStop(1, "#8a6420");
      ctx.fillStyle = head;
      circle(ctx, sx, sy, 1.6);
      ctx.fill();
    }
    ctx.restore();
    jewel(ctx, x, y, 2.6);
  }

  function drawDisc(set, angle) {
    const { x, y, r } = DISC;
    // Gold bezel around the disc.
    ctx.save();
    shadow(ctx, 7, 2, 4, "rgba(0, 0, 0, 0.85)");
    ctx.fillStyle = goldGradient(ctx, x - r, y - r, x + r, y + r);
    circle(ctx, x, y, r + 5);
    ctx.fill();
    noShadow(ctx);
    ctx.fillStyle = "#0b0a09";
    circle(ctx, x, y, r + 1);
    ctx.fill();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.drawImage(set.disc, -(r + 2), -(r + 2), (r + 2) * 2, (r + 2) * 2);
    ctx.restore();

    // A light sheen that stays put while the disc turns.
    const sheen = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
    sheen.addColorStop(0, "rgba(255, 230, 190, 0.18)");
    sheen.addColorStop(0.5, "rgba(255, 255, 255, 0)");
    sheen.addColorStop(1, "rgba(0, 0, 0, 0.35)");
    ctx.fillStyle = sheen;
    circle(ctx, x, y, r);
    ctx.fill();

    // Centre boss and the bridge notch, like the hub on the reference.
    const boss = ctx.createRadialGradient(x - 3, y - 3, 1, x, y, 9);
    boss.addColorStop(0, "#ffeab0");
    boss.addColorStop(0.6, "#b27a2c");
    boss.addColorStop(1, "#3d2808");
    ctx.fillStyle = boss;
    circle(ctx, x, y, 8);
    ctx.fill();
    ctx.fillStyle = "#1a1008";
    circle(ctx, x, y, 3);
    ctx.fill();
  }

  /* ---------- the drums ---------- */

  // Overshoot then settle, so a drum lands on its digit with a little bounce.
  function rollEase(x) {
    const c1 = 1.5;
    return 1 + (c1 + 1) * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  }

  // One drum: a gold cylinder seen side on, with digits wrapped round it. `from` rolls
  // up and away while `to` rolls up into view; p runs 0 to 1.
  function drum(d, from, to, p) {
    const top = BAR_Y - DRUM_R;
    const { x, w, base } = d;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, top, w, DRUM_R * 2);
    ctx.clip();

    const body = ctx.createLinearGradient(0, top, 0, top + DRUM_R * 2);
    body.addColorStop(0, "#3d2808");
    body.addColorStop(0.18, "#a8792c");
    body.addColorStop(0.38, "#ffe6a2");
    body.addColorStop(0.55, "#d9a845");
    body.addColorStop(0.85, "#7a4f12");
    body.addColorStop(1, "#2a1a05");
    ctx.fillStyle = body;
    ctx.fillRect(x, top, w, DRUM_R * 2);

    // Fine turning lines around the drum.
    ctx.strokeStyle = "rgba(60, 35, 5, 0.12)";
    ctx.lineWidth = 0.4;
    for (let k = x + 1.5; k < x + w; k += 1.6) {
      ctx.beginPath();
      ctx.moveTo(k, top);
      ctx.lineTo(k, top + DRUM_R * 2);
      ctx.stroke();
    }

    // The tape of digits: the one before `from`, `from`, `to`, and the one after `to`.
    const tape = [
      [(from - 1 + base) % base, -1],
      [from, 0],
      [to, 1],
      [(to + 1) % base, 2],
    ];
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 38px ${SANS}`;
    for (const [digit, slot] of tape) {
      const phi = (slot - p) * SLOT;
      if (Math.abs(phi) >= Math.PI / 2) continue;
      const cos = Math.cos(phi);
      ctx.save();
      ctx.translate(x + w / 2, BAR_Y + Math.sin(phi) * DRUM_R);
      ctx.scale(1, cos);
      // Engraved: a light lower edge, then the dark cut.
      ctx.fillStyle = "rgba(255, 240, 200, 0.55)";
      ctx.fillText(String(digit), 0, 2.5);
      ctx.fillStyle = "#1c1206";
      ctx.fillText(String(digit), 0, 1.5);
      ctx.restore();
    }

    // Shade the rolled-away parts of the cylinder.
    const shade = ctx.createLinearGradient(0, top, 0, top + DRUM_R * 2);
    shade.addColorStop(0, "rgba(10, 6, 0, 0.85)");
    shade.addColorStop(0.22, "rgba(10, 6, 0, 0)");
    shade.addColorStop(0.75, "rgba(10, 6, 0, 0)");
    shade.addColorStop(1, "rgba(10, 6, 0, 0.9)");
    ctx.fillStyle = shade;
    ctx.fillRect(x, top, w, DRUM_R * 2);
    ctx.restore();
  }

  // Bronze collars between the drums, slightly larger than the drums themselves.
  function collar(x, w) {
    const top = BAR_Y - DRUM_R - 3;
    const h = DRUM_R * 2 + 6;
    const across = ctx.createLinearGradient(x, 0, x + w, 0);
    across.addColorStop(0, "#58300f");
    across.addColorStop(0.4, "#f2b77d");
    across.addColorStop(1, "#58300f");
    ctx.fillStyle = across;
    ctx.beginPath();
    ctx.roundRect(x, top, w, h, 2);
    ctx.fill();
    const down = ctx.createLinearGradient(0, top, 0, top + h);
    down.addColorStop(0, "rgba(0, 0, 0, 0.75)");
    down.addColorStop(0.35, "rgba(0, 0, 0, 0)");
    down.addColorStop(0.7, "rgba(0, 0, 0, 0)");
    down.addColorStop(1, "rgba(0, 0, 0, 0.8)");
    ctx.fillStyle = down;
    ctx.fill();
  }

  // Knurled crown on the right end of the axle.
  function crown() {
    const x = 284;
    const w = 40;
    const r = DRUM_R - 4;
    const top = BAR_Y - r;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, top, w, r * 2, 6);
    ctx.clip();
    const body = ctx.createLinearGradient(0, top, 0, top + r * 2);
    body.addColorStop(0, "#241205");
    body.addColorStop(0.35, "#f2b77d");
    body.addColorStop(0.6, "#b06c34");
    body.addColorStop(1, "#1c0e04");
    ctx.fillStyle = body;
    ctx.fillRect(x, top, w, r * 2);
    // Diamond knurling.
    ctx.strokeStyle = "rgba(30, 14, 2, 0.55)";
    ctx.lineWidth = 0.6;
    for (let k = -r * 2; k < w + r * 2; k += 3.2) {
      ctx.beginPath();
      ctx.moveTo(x + k, top);
      ctx.lineTo(x + k + r * 2, top + r * 2);
      ctx.moveTo(x + k, top + r * 2);
      ctx.lineTo(x + k + r * 2, top);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Left end: a gunmetal bearing block with a jewel for the axle.
  function bearing() {
    const x = 30;
    const w = 26;
    const h = DRUM_R * 2 + 10;
    const top = BAR_Y - h / 2;
    ctx.save();
    shadow(ctx, 5, 2, 3, "rgba(0, 0, 0, 0.8)");
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, "#2a2c30");
    g.addColorStop(0.5, "#8b8f97");
    g.addColorStop(1, "#2a2c30");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x, top, w, h, 6);
    ctx.fill();
    noShadow(ctx);
    ctx.restore();
    jewel(ctx, x + w / 2, BAR_Y, 3.2);
  }

  function drumBar(now, d) {
    const ms = d.getSeconds() * 1000 + d.getMilliseconds();
    const p = ms < ROLL_MS ? rollEase(ms / ROLL_MS) : 1;
    const before = new Date(d.getTime() - 60000);
    const digits = (date) => {
      const hh = String(date.getHours()).padStart(2, "0");
      const mm = String(date.getMinutes()).padStart(2, "0");
      return [...hh, ...mm].map(Number);
    };
    const nowDigits = digits(d);
    const oldDigits = digits(before);

    bearing();
    collar(56, 4);
    DRUMS.forEach((drumDef, i) => {
      const to = nowDigits[i];
      const rolling = p < 1 && oldDigits[i] !== to;
      const from = rolling ? oldDigits[i] : (to - 1 + drumDef.base) % drumDef.base;
      drum(drumDef, from, to, rolling ? p : 1);
    });
    collar(110, 4);
    collar(164, 10); // the wider collar between hours and minutes
    collar(224, 4);
    collar(278, 6);
    crown();
  }

  /* ---------- plaque and seconds ---------- */

  function plaque(now) {
    const { x, y, w, h } = PLAQUE;
    ctx.save();
    shadow(ctx, 5, 1.5, 3, "rgba(0, 0, 0, 0.85)");
    const g = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2);
    g.addColorStop(0, "#4b4e55");
    g.addColorStop(1, "#1d1f23");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, 4);
    ctx.fill();
    noShadow(ctx);
    ctx.strokeStyle = goldGradient(ctx, x - w / 2, y - h / 2, x + w / 2, y + h / 2);
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const label = `${now.day.toUpperCase()}  ·  ${now.dd}  ${now.month.toUpperCase()}`;
    ctx.font = `600 13px ${SERIF}`;
    if ("letterSpacing" in ctx) ctx.letterSpacing = "3px";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // Engraved: a thin light edge below, then gold infill.
    ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
    ctx.fillText(label, x + 1.5, y + 1.8);
    ctx.fillStyle = "#e3b65c";
    ctx.fillText(label, x + 1.5, y + 1);
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
    ctx.restore();
  }

  function secondsHand(d) {
    const { x, y, r } = SUBDIAL;
    const sec = d.getSeconds();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((sec / 60) * TAU);
    shadow(ctx, 3, 1.5, 2.5, "rgba(0, 0, 0, 0.7)");
    ctx.fillStyle = goldGradient(ctx, -2, -r, 2, 0);
    ctx.beginPath();
    ctx.moveTo(-0.7, -(r - 4));
    ctx.lineTo(0.7, -(r - 4));
    ctx.lineTo(1.6, 8);
    ctx.lineTo(-1.6, 8);
    ctx.closePath();
    ctx.fill();
    noShadow(ctx);
    circle(ctx, 0, 0, 3.2);
    ctx.fill();
    ctx.restore();
  }

  // A soft shadow from the case onto the movement.
  function rimShadow() {
    const g = ctx.createRadialGradient(CX, CY, PLATE_R - 22, CX, CY, PLATE_R);
    g.addColorStop(0, "rgba(0, 0, 0, 0)");
    g.addColorStop(1, "rgba(0, 0, 0, 0.7)");
    ctx.fillStyle = g;
    circle(ctx, CX, CY, PLATE_R);
    ctx.fill();
  }

  function draw(context, now) {
    ctx = context;
    s = ctx.getTransform().a || 1;
    const set = layers();
    const d = new Date(now.time);
    const { train, balance, disc } = timing(now.time);

    ctx.drawImage(set.base, 0, 0, 360, 360);
    drawGears(set, train);
    ctx.drawImage(set.bridges, 0, 0, 360, 360);
    drawBalance(balance);
    drawDisc(set, disc);
    drumBar(now, d);
    plaque(now);
    ctx.drawImage(set.subdial, 0, 0, 360, 360);
    secondsHand(d);
    rimShadow();
  }

  return { id: "cylinder", name: "Cylinder", animated: true, draw };
})();
