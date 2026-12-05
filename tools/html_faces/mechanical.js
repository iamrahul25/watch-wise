// Mechanical watch face: a black dial with a skeleton opening onto a working movement.
// Gold and bronze gears tick forward with each swing of the balance wheel, steel gears
// turn behind them, and a sweeping orange seconds hand crosses polished silver hands.
// Steps, heart rate and battery sit in three sunken sub-dials.
const MechanicalFace = (() => {
  const SANS = '"Segoe UI", Roboto, "Helvetica Neue", system-ui, sans-serif';
  const CX = 180;
  const CY = 180;
  const ORANGE = "#ff6a1a";

  const METALS = {
    gold: { base: "#d8a640", light: "#ffe9a8", dark: "#7a4f12", edge: "#3d2808" },
    bronze: { base: "#b8702f", light: "#f2b878", dark: "#5e3010", edge: "#2e1706" },
    steel: { base: "#3d4046", light: "#7d828a", dark: "#1c1d20", edge: "#0b0c0d" },
  };

  // The skeleton opening: two lobes either side and a dome over the date window.
  const LOBES = [
    { x: 106, y: 136, r: 68 },
    { x: 254, y: 136, r: 68 },
  ];
  const DOME = { x: 180, y: 100, rx: 56, ry: 46 };

  const SUBDIALS = {
    steps: { x: 104, y: 222, r: 37 },
    heart: { x: 256, y: 222, r: 37 },
    battery: { x: 180, y: 282, r: 37 },
  };
  const DATE = { x: 180, y: 92, w: 88, h: 30 };
  const BALANCE = { x: 274, y: 152, r: 27 };

  // Gears, back to front. A gear either sits at a point and turns at `drive` times the
  // train speed, or meshes with an earlier gear at an angle (degrees, clockwise from 3 o'clock).
  const GEAR_DEFS = [
    { id: "s1", teeth: 40, m: 2.2, metal: "steel", at: [58, 100], drive: -0.22 },
    { id: "s2", teeth: 36, m: 2.2, metal: "steel", at: [302, 96], drive: 0.27 },
    { id: "s3", teeth: 22, m: 2.2, metal: "steel", at: [182, 136], drive: -0.5 },
    { id: "a", teeth: 34, m: 2.4, metal: "gold", at: [100, 144], drive: 1 },
    { id: "b", teeth: 12, m: 2.4, metal: "bronze", mesh: ["a", -38] },
    { id: "c", teeth: 22, m: 2.4, metal: "gold", mesh: ["b", -100] },
    { id: "d", teeth: 14, m: 2.4, metal: "bronze", mesh: ["c", -5] },
    { id: "e", teeth: 28, m: 2.4, metal: "gold", mesh: ["d", 30] },
    { id: "f", teeth: 12, m: 2.4, metal: "bronze", mesh: ["e", 58] },
  ];

  // Resolve meshing gears into positions and phase offsets so their teeth interlock.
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

  const TAU = Math.PI * 2;
  const toCanvas = (turns) => turns * TAU - Math.PI / 2;

  function offscreen(size) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.max(1, Math.ceil(size));
    return canvas;
  }

  function aperturePath(c) {
    c.beginPath();
    for (const lobe of LOBES) {
      c.moveTo(lobe.x + lobe.r, lobe.y);
      c.arc(lobe.x, lobe.y, lobe.r, 0, TAU);
    }
    c.moveTo(DOME.x + DOME.rx, DOME.y);
    c.ellipse(DOME.x, DOME.y, DOME.rx, DOME.ry, 0, 0, TAU);
  }

  // Union of the lobes and dome, as a single fillable region (nonzero winding).
  function inAperture(c) {
    aperturePath(c);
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

  function jewel(c, x, y, r) {
    const chaton = c.createRadialGradient(x - r * 0.4, y - r * 0.4, 0, x, y, r * 1.7);
    chaton.addColorStop(0, "#fff0c0");
    chaton.addColorStop(0.5, "#d6aa52");
    chaton.addColorStop(1, "#6a4614");
    c.fillStyle = chaton;
    c.beginPath();
    c.arc(x, y, r * 1.6, 0, TAU);
    c.fill();
    const ruby = c.createRadialGradient(x - r * 0.35, y - r * 0.35, 0, x, y, r);
    ruby.addColorStop(0, "#ffb3c0");
    ruby.addColorStop(0.35, "#e0294f");
    ruby.addColorStop(1, "#5c0016");
    c.fillStyle = ruby;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(255, 255, 255, 0.85)";
    c.beginPath();
    c.arc(x - r * 0.35, y - r * 0.4, r * 0.22, 0, TAU);
    c.fill();
  }

  function screw(c, x, y, r, angle, blued = true) {
    const head = c.createRadialGradient(x - r * 0.4, y - r * 0.4, 0, x, y, r);
    if (blued) {
      head.addColorStop(0, "#9fc2ff");
      head.addColorStop(0.5, "#2f5bb0");
      head.addColorStop(1, "#0d1f4a");
    } else {
      head.addColorStop(0, "#f2f2f2");
      head.addColorStop(0.6, "#8d9097");
      head.addColorStop(1, "#33353a");
    }
    c.fillStyle = head;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
    c.strokeStyle = "rgba(0, 0, 0, 0.75)";
    c.lineWidth = r * 0.32;
    c.beginPath();
    c.moveTo(x - Math.cos(angle) * r * 0.85, y - Math.sin(angle) * r * 0.85);
    c.lineTo(x + Math.cos(angle) * r * 0.85, y + Math.sin(angle) * r * 0.85);
    c.stroke();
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

  // Window cut-outs between the spokes, wound the other way so they punch through.
  function windowPaths(c, g, spokes, ri, rh, sw) {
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
    const size = (ro + 2) * 2 * s;
    const canvas = offscreen(size);
    const c = canvas.getContext("2d");
    c.translate(canvas.width / 2, canvas.height / 2);
    c.scale(s, s);

    const spokes = g.teeth >= 30 ? 6 : g.teeth >= 18 ? 5 : 0;
    const ri = rr - Math.max(3, g.rp * 0.14);
    const rh = Math.max(6.5, g.rp * 0.3);
    const sw = Math.max(2, g.rp * 0.075);

    toothPath(c, g.teeth, g.rp, g.m);
    if (spokes) windowPaths(c, g, spokes, ri, rh, sw);
    const body = c.createRadialGradient(0, 0, 0, 0, 0, ro);
    body.addColorStop(0, metal.light);
    body.addColorStop(0.55, metal.base);
    body.addColorStop(1, metal.dark);
    c.fillStyle = body;
    c.fill("evenodd");

    c.save();
    toothPath(c, g.teeth, g.rp, g.m);
    if (spokes) windowPaths(c, g, spokes, ri, rh, sw);
    c.clip("evenodd");
    // Circular graining.
    c.lineWidth = 0.35;
    for (let r = 2; r < ro; r += 0.7) {
      const light = Math.sin(r * 7.3) > 0;
      c.strokeStyle = light ? "rgba(255, 245, 220, 0.07)" : "rgba(0, 0, 0, 0.08)";
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.stroke();
    }
    // Polished chamfers on the rim and hub.
    c.strokeStyle = "rgba(255, 250, 230, 0.45)";
    c.lineWidth = 0.9;
    c.beginPath();
    c.arc(0, 0, rr - 0.6, 0, TAU);
    c.stroke();
    if (spokes) {
      c.beginPath();
      c.arc(0, 0, ri + 0.5, 0, TAU);
      c.stroke();
      c.beginPath();
      c.arc(0, 0, rh - 0.5, 0, TAU);
      c.stroke();
    }
    c.restore();

    // Dark outline gives the edges thickness.
    c.strokeStyle = metal.edge;
    c.lineWidth = 0.7;
    toothPath(c, g.teeth, g.rp, g.m);
    if (spokes) windowPaths(c, g, spokes, ri, rh, sw);
    c.stroke();

    // A steel pinion on the arbor, turning with the gear.
    const leaves = 8;
    const pr = Math.min(rh - 1.5, Math.max(4, g.rp * 0.22));
    if (g.teeth >= 14) {
      toothPath(c, leaves, pr - 0.9, 0.9);
      const pin = c.createRadialGradient(-pr * 0.3, -pr * 0.3, 0, 0, 0, pr + 1);
      pin.addColorStop(0, "#f4f5f7");
      pin.addColorStop(0.6, "#9aa0a8");
      pin.addColorStop(1, "#3a3d42");
      c.fillStyle = pin;
      c.fill();
      c.strokeStyle = "rgba(0, 0, 0, 0.6)";
      c.lineWidth = 0.5;
      c.stroke();
    }

    return { canvas, half: canvas.width / 2 / s, ro };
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
    const hi = metal === "steel" ? "rgba(220, 230, 255, 0.28)" : "rgba(255, 244, 200, 0.5)";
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

    const fall = c.createLinearGradient(0, 0, w, w);
    fall.addColorStop(0, "rgba(255, 240, 210, 0.16)");
    fall.addColorStop(1, "rgba(0, 0, 0, 0.35)");
    c.fillStyle = fall;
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
      train: (beat + ease) * (TAU / 120), // the gold wheel turns once a minute
      balance: 3.3 * Math.sin(t * TAU),
    };
  }

  function gearAngle(g, train) {
    if (g.parent) return gearAngle(g.parent, train) * g.ratio + g.offset;
    return train * g.drive;
  }

  /* ---------- static layers, cached per scale ---------- */

  function movementBase() {
    const canvas = offscreen(360 * s);
    const c = canvas.getContext("2d");
    c.scale(s, s);
    c.save();
    inAperture(c);
    c.clip();
    c.fillStyle = "#1b1c1f";
    c.fillRect(0, 0, 360, 360);
    // Perlage: overlapping circular grain on the main plate.
    for (let y = 40; y < 230; y += 8) {
      for (let x = 30 + ((y / 8) % 2) * 4; x < 340; x += 8) {
        const p = c.createRadialGradient(x - 1.5, y - 1.5, 0, x, y, 6.5);
        p.addColorStop(0, "rgba(200, 205, 215, 0.13)");
        p.addColorStop(0.7, "rgba(120, 125, 135, 0.05)");
        p.addColorStop(1, "rgba(0, 0, 0, 0.12)");
        c.fillStyle = p;
        c.beginPath();
        c.arc(x, y, 6.5, 0, TAU);
        c.fill();
      }
    }
    const depth = c.createRadialGradient(180, 130, 20, 180, 130, 190);
    depth.addColorStop(0, "rgba(0, 0, 0, 0)");
    depth.addColorStop(1, "rgba(0, 0, 0, 0.55)");
    c.fillStyle = depth;
    c.fillRect(0, 0, 360, 360);
    c.restore();
    return canvas;
  }

  function bridgePath(c, points, width) {
    c.lineCap = "round";
    c.lineJoin = "round";
    c.lineWidth = width;
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  }

  function bridge(c, points, width) {
    shadow(c, 6, 2, 3, "rgba(0, 0, 0, 0.75)");
    bridgePath(c, points, width);
    c.strokeStyle = "#2b2d32";
    c.stroke();
    noShadow(c);
    // Bevelled, polished edges and a brushed top.
    bridgePath(c, points, width);
    const bevel = c.createLinearGradient(0, 40, 0, 230);
    bevel.addColorStop(0, "#a3a8b1");
    bevel.addColorStop(1, "#4a4d54");
    c.strokeStyle = bevel;
    c.stroke();
    bridgePath(c, points, width - 2.4);
    const top = c.createLinearGradient(30, 40, 330, 230);
    top.addColorStop(0, "#5a5e66");
    top.addColorStop(0.5, "#3a3d43");
    top.addColorStop(1, "#2a2c31");
    c.strokeStyle = top;
    c.stroke();
    for (let i = 0; i < 9; i++) {
      bridgePath(c, points, width - 3 - i * 0.9);
      c.strokeStyle = i % 2 ? "rgba(255, 255, 255, 0.025)" : "rgba(0, 0, 0, 0.04)";
      c.stroke();
    }
  }

  function bridges() {
    const canvas = offscreen(360 * s);
    const c = canvas.getContext("2d");
    c.scale(s, s);
    c.save();
    inAperture(c);
    c.clip();
    const a = byId.a;
    const b = byId.b;
    // A slim bridge holding the big gold wheel, its far end tucked under the dial.
    bridge(c, [[44, 204], [a.x, a.y]], 10);
    c.fillStyle = "#3a3d43";
    c.beginPath();
    c.arc(a.x, a.y, 6.5, 0, TAU);
    c.fill();
    c.strokeStyle = "#a3a8b1";
    c.lineWidth = 0.9;
    c.stroke();
    jewel(c, a.x, a.y, 2.6);
    screw(c, 62, 188, 3.4, 0.6);
    // Jewels on the other arbors.
    for (const id of ["b", "c", "d", "e", "f", "s1", "s2", "s3"]) {
      const g = byId[id];
      jewel(c, g.x, g.y, id.startsWith("s") ? 1.8 : 2.2);
    }
    c.restore();
    return canvas;
  }

  function balanceCock() {
    const canvas = offscreen(360 * s);
    const c = canvas.getContext("2d");
    c.scale(s, s);
    c.save();
    inAperture(c);
    c.clip();
    bridge(c, [[330, 120], [BALANCE.x, BALANCE.y]], 13);
    c.fillStyle = "#3b3e44";
    c.beginPath();
    c.arc(BALANCE.x, BALANCE.y, 8, 0, TAU);
    c.fill();
    c.strokeStyle = "#9da2ab";
    c.lineWidth = 1;
    c.stroke();
    // Shock-protection spring around the cap jewel.
    c.strokeStyle = "#d9b25e";
    c.lineWidth = 0.9;
    c.beginPath();
    c.arc(BALANCE.x, BALANCE.y, 5.2, 0.4, Math.PI - 0.4);
    c.moveTo(BALANCE.x - 5.2 * Math.cos(0.4) * -1, BALANCE.y - 5.2 * Math.sin(0.4));
    c.arc(BALANCE.x, BALANCE.y, 5.2, -0.4, -Math.PI + 0.4, true);
    c.stroke();
    jewel(c, BALANCE.x, BALANCE.y, 2.4);
    screw(c, 316, 128, 4, 1.1);
    c.restore();
    return canvas;
  }

  function plate() {
    const canvas = offscreen(360 * s);
    const c = canvas.getContext("2d");
    c.scale(s, s);

    // The dial plate with a faint sunburst.
    const dial = c.createRadialGradient(180, 170, 10, 180, 180, 260);
    dial.addColorStop(0, "#1d1e21");
    dial.addColorStop(0.6, "#111214");
    dial.addColorStop(1, "#050506");
    c.fillStyle = dial;
    c.fillRect(0, 0, 360, 360);
    c.lineWidth = 0.5;
    for (let i = 0; i < 240; i++) {
      const a = (i / 240) * TAU;
      c.strokeStyle = i % 2 ? "rgba(255, 255, 255, 0.018)" : "rgba(0, 0, 0, 0.05)";
      c.beginPath();
      c.moveTo(CX, CY);
      c.lineTo(CX + Math.cos(a) * 260, CY + Math.sin(a) * 260);
      c.stroke();
    }

    // Polished chamfer around the opening: stroked across the edge, then the inner half
    // (and every line crossing inside the opening) is erased with the cut-out below.
    inAperture(c);
    const chamfer = c.createLinearGradient(0, 60, 0, 210);
    chamfer.addColorStop(0, "#55585f");
    chamfer.addColorStop(1, "#d4d7dc");
    c.strokeStyle = chamfer;
    c.lineWidth = 3.4;
    c.stroke();

    // Cut the movement opening out of the plate.
    c.globalCompositeOperation = "destination-out";
    inAperture(c);
    c.fill();
    c.globalCompositeOperation = "source-over";

    // Inner shadow: a plate-shaped mask drawn with a shadow, clipped to the opening,
    // so only the shadow falling into the hole shows.
    const mask = offscreen(360 * s);
    const m = mask.getContext("2d");
    m.scale(s, s);
    m.fillStyle = "#000";
    m.fillRect(-20, -20, 400, 400);
    m.globalCompositeOperation = "destination-out";
    inAperture(m);
    m.fill();
    c.save();
    inAperture(c);
    c.clip();
    shadow(c, 9, 0, 4, "rgba(0, 0, 0, 0.95)");
    c.drawImage(mask, 0, 0, 360, 360);
    c.restore();
    noShadow(c);

    minuteTrack(c);
    indices(c);
    for (const dial of Object.values(SUBDIALS)) subdialBody(c, dial);
    dateFrame(c);
    return canvas;
  }

  function minuteTrack(c) {
    for (let i = 0; i < 60; i++) {
      const a = toCanvas(i / 60);
      const major = i % 5 === 0;
      c.strokeStyle = major ? "#8e9198" : "#4a4c52";
      c.lineWidth = major ? 1.4 : 0.9;
      const r1 = major ? 167 : 170;
      c.beginPath();
      c.moveTo(CX + Math.cos(a) * r1, CY + Math.sin(a) * r1);
      c.lineTo(CX + Math.cos(a) * 176, CY + Math.sin(a) * 176);
      c.stroke();
    }
  }

  function baton(c, a, r1, r2, width) {
    c.save();
    c.translate(CX, CY);
    c.rotate(a + Math.PI / 2);
    shadow(c, 3, 1.2, 1.8, "rgba(0, 0, 0, 0.8)");
    const metal = c.createLinearGradient(-width / 2, 0, width / 2, 0);
    metal.addColorStop(0, "#ffffff");
    metal.addColorStop(0.48, "#d8dbe0");
    metal.addColorStop(0.52, "#8b8f97");
    metal.addColorStop(1, "#c3c6cc");
    c.fillStyle = metal;
    c.beginPath();
    c.roundRect(-width / 2, -r2, width, r2 - r1, 1);
    c.fill();
    c.restore();
    noShadow(c);
  }

  function indices(c) {
    for (let h = 1; h <= 12; h++) {
      const a = toCanvas(h / 12);
      if (h === 12) {
        // Three bars at twelve, like the reference.
        for (const dx of [-7.5, 0, 7.5]) {
          c.save();
          c.translate(dx, 0);
          baton(c, a, 140, 165, 4.6);
          c.restore();
        }
      } else {
        baton(c, a, h === 6 ? 150 : 144, 165, 4.6);
      }
    }
  }

  function subdialBody(c, d) {
    // Sunken: dark well, inner shadow, and a polished ring.
    c.save();
    c.beginPath();
    c.arc(d.x, d.y, d.r, 0, TAU);
    const well = c.createRadialGradient(d.x, d.y - 8, 2, d.x, d.y, d.r);
    well.addColorStop(0, "#17181b");
    well.addColorStop(1, "#060607");
    c.fillStyle = well;
    c.fill();
    c.clip();
    shadow(c, 6, 0, 3, "rgba(0, 0, 0, 0.95)");
    c.beginPath();
    c.arc(d.x, d.y, d.r + 20, 0, TAU);
    c.arc(d.x, d.y, d.r, 0, TAU, true);
    c.fill();
    c.restore();
    noShadow(c);
    const ring = c.createLinearGradient(d.x, d.y - d.r, d.x, d.y + d.r);
    ring.addColorStop(0, "#2a2b2f");
    ring.addColorStop(1, "#8d9097");
    c.strokeStyle = ring;
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(d.x, d.y, d.r, 0, TAU);
    c.stroke();
  }

  function dateFrame(c) {
    const { x, y, w, h } = DATE;
    shadow(c, 6, 0, 3, "rgba(0, 0, 0, 0.8)");
    const frame = c.createLinearGradient(0, y - h / 2, 0, y + h / 2);
    frame.addColorStop(0, "#e9ebee");
    frame.addColorStop(0.5, "#8d9198");
    frame.addColorStop(1, "#d3d6db");
    c.fillStyle = frame;
    c.beginPath();
    c.roundRect(x - w / 2, y - h / 2, w, h, 5);
    c.fill();
    noShadow(c);
    c.fillStyle = "#0b0b0c";
    c.beginPath();
    c.roundRect(x - w / 2 + 2.5, y - h / 2 + 2.5, w - 5, h - 5, 3);
    c.fill();
    c.fillStyle = "#b8bbc1";
    c.fillRect(x + 6, y - h / 2 + 3, 1.4, h - 6);
  }

  function layers() {
    let set = caches.get(s);
    if (!set) {
      set = {
        base: movementBase(),
        bridges: bridges(),
        cock: balanceCock(),
        plate: plate(),
        sprites: GEARS.map(gearSprite),
      };
      caches.set(s, set);
    }
    return set;
  }

  /* ---------- moving parts ---------- */

  function drawGears(set, train) {
    ctx.save();
    inAperture(ctx);
    ctx.clip();
    GEARS.forEach((g, i) => {
      const sprite = set.sprites[i];
      const lit = lightGear(sprite, gearAngle(g, train), g.metal);
      const back = g.metal === "steel";
      shadow(ctx, back ? 4 : 6, back ? 1.5 : 3, back ? 2 : 4, "rgba(0, 0, 0, 0.7)");
      ctx.globalAlpha = back ? 0.7 : 1;
      ctx.drawImage(lit, g.x - sprite.half, g.y - sprite.half, sprite.half * 2, sprite.half * 2);
      ctx.globalAlpha = 1;
    });
    noShadow(ctx);
    ctx.restore();
  }

  function drawBalance(angle) {
    const { x, y, r } = BALANCE;
    ctx.save();
    inAperture(ctx);
    ctx.clip();
    ctx.translate(x, y);

    // Hairspring: fixed at the outside, wound tighter or looser as the balance turns.
    ctx.strokeStyle = "#7fa6e8";
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    const turns = 8;
    for (let i = 0; i <= 320; i++) {
      const k = i / 320;
      const a = k * turns * TAU + angle * (1 - k) * 0.9;
      const rad = 3.6 + k * (r * 0.55);
      i ? ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad) : ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.stroke();

    ctx.rotate(angle);
    shadow(ctx, 5, 2.5, 3.5, "rgba(0, 0, 0, 0.75)");
    // Rim.
    const rim = ctx.createLinearGradient(-r, -r, r, r);
    rim.addColorStop(0, "#fbe3a6");
    rim.addColorStop(0.5, "#c99a3e");
    rim.addColorStop(1, "#6a4614");
    ctx.strokeStyle = rim;
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.arc(0, 0, r - 2, 0, TAU);
    ctx.stroke();
    // Arms.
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
    // Timing screws around the rim.
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU + 0.26;
      const sx = Math.cos(a) * (r - 0.2);
      const sy = Math.sin(a) * (r - 0.2);
      const head = ctx.createRadialGradient(sx - 0.5, sy - 0.5, 0, sx, sy, 1.7);
      head.addColorStop(0, "#fff3cc");
      head.addColorStop(1, "#8a6420");
      ctx.fillStyle = head;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.6, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function hand(angle, length, tail, width, lume) {
    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(angle);
    shadow(ctx, 5, 3, 5, "rgba(0, 0, 0, 0.7)");
    // Faceted steel: one bright face and one darker face, split down the middle.
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(0, -length);
      ctx.lineTo(width / 2, -length + width * 1.4);
      ctx.lineTo(width / 2, 0);
      ctx.lineTo(width * 0.3, tail);
      ctx.lineTo(-width * 0.3, tail);
      ctx.lineTo(-width / 2, 0);
      ctx.lineTo(-width / 2, -length + width * 1.4);
      ctx.closePath();
    };
    path();
    ctx.fillStyle = "#c8ccd2";
    ctx.fill();
    noShadow(ctx);
    ctx.save();
    path();
    ctx.clip();
    ctx.fillStyle = "#fbfcfd";
    ctx.fillRect(-width, -length, width, length + tail);
    ctx.fillStyle = "#7f848c";
    ctx.fillRect(0, -length, width, length + tail);
    ctx.restore();
    // Luminous insert.
    if (lume) {
      ctx.fillStyle = "#eef1e6";
      ctx.strokeStyle = "rgba(60, 64, 70, 0.9)";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(0, -length + width * 1.2);
      ctx.lineTo(width * 0.22, -length + width * 2.2);
      ctx.lineTo(width * 0.22, -lume);
      ctx.lineTo(-width * 0.22, -lume);
      ctx.lineTo(-width * 0.22, -length + width * 2.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function secondsHand(angle) {
    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(angle);
    shadow(ctx, 3, 2, 3.5, "rgba(0, 0, 0, 0.6)");
    ctx.fillStyle = ORANGE;
    ctx.beginPath();
    ctx.moveTo(-0.6, -164);
    ctx.lineTo(0.6, -164);
    ctx.lineTo(1.3, 36);
    ctx.lineTo(-1.3, 36);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 26, 3.6, 0, TAU);
    ctx.fill();
    noShadow(ctx);
    ctx.beginPath();
    ctx.arc(0, 0, 5.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#1a1a1c";
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /* ---------- sub-dial content ---------- */

  function label(value, x, y, size, colour = "#f2f2f2", weight = 500) {
    ctx.font = `${weight} ${size}px ${SANS}`;
    ctx.fillStyle = colour;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(value, x, y);
  }

  function shoe(x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#f2f2f2";
    ctx.beginPath();
    ctx.moveTo(-10, 5);
    ctx.lineTo(-10, -4);
    ctx.quadraticCurveTo(-9, -7, -6, -6);
    ctx.lineTo(-2, -2);
    ctx.quadraticCurveTo(4, 0, 9, 1);
    ctx.quadraticCurveTo(11, 2, 11, 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#0b0b0c";
    ctx.lineWidth = 0.9;
    for (const dx of [-3.5, -0.5, 2.5]) {
      ctx.beginPath();
      ctx.moveTo(dx, -2 + dx * 0.15);
      ctx.lineTo(dx + 1.5, 0.5 + dx * 0.15);
      ctx.stroke();
    }
    ctx.fillStyle = "#0b0b0c";
    ctx.fillRect(-10, 3, 21, 0.9);
    ctx.restore();
  }

  function heart(x, y) {
    ctx.fillStyle = ORANGE;
    ctx.beginPath();
    ctx.moveTo(x, y + 7);
    ctx.bezierCurveTo(x - 13, y - 1, x - 7, y - 10, x, y - 4);
    ctx.bezierCurveTo(x + 7, y - 10, x + 13, y - 1, x, y + 7);
    ctx.fill();
  }

  function battery(d, level) {
    const r = d.r - 5;
    const start = Math.PI * 0.75;
    const sweep = Math.PI * 1.5;
    ctx.lineCap = "round";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#26272b";
    ctx.beginPath();
    ctx.arc(d.x, d.y, r, start, start + sweep);
    ctx.stroke();
    const glow = ctx.createLinearGradient(d.x - r, d.y, d.x + r, d.y);
    glow.addColorStop(0, ORANGE);
    glow.addColorStop(1, "#ffc21a");
    ctx.strokeStyle = glow;
    ctx.beginPath();
    ctx.arc(d.x, d.y, r, start, start + (sweep * level) / 100);
    ctx.stroke();

    // Battery icon, filled to the level.
    const bx = d.x;
    const by = d.y - 10;
    ctx.fillStyle = "#f2f2f2";
    ctx.fillRect(bx - 2, by - 9, 4, 2);
    ctx.strokeStyle = "#f2f2f2";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(bx - 5, by - 7, 10, 15, 1.5);
    ctx.stroke();
    const fill = (13 * level) / 100;
    ctx.fillRect(bx - 3.5, by + 6.5 - fill, 7, fill);
  }

  function readouts(now) {
    const { steps, heart: hr, battery: bat } = SUBDIALS;
    shoe(steps.x, steps.y - 10);
    label(Number(now.steps).toLocaleString("en-US"), steps.x, steps.y + 12, 15);
    heart(hr.x, hr.y - 10);
    label(String(now.heartRate), hr.x, hr.y + 12, 15);
    battery(bat, now.battery);
    label(`${now.battery}%`, bat.x, bat.y + 13, 14);
  }

  function date(now) {
    label(now.day.toUpperCase(), DATE.x - 15, DATE.y + 0.5, 15, "#f4f4f4", 600);
    label(now.dd, DATE.x + 24, DATE.y + 0.5, 15, "#f4f4f4", 600);
  }

  /* ---------- draw ---------- */

  function draw(context, now) {
    ctx = context;
    s = ctx.getTransform().a || 1;
    const set = layers();
    const d = new Date(now.time);
    const { train, balance } = timing(now.time);

    ctx.drawImage(set.base, 0, 0, 360, 360);
    drawGears(set, train);
    ctx.drawImage(set.bridges, 0, 0, 360, 360);
    drawBalance(balance);
    ctx.drawImage(set.cock, 0, 0, 360, 360);
    ctx.drawImage(set.plate, 0, 0, 360, 360);

    date(now);
    readouts(now);

    const seconds = d.getSeconds() + d.getMilliseconds() / 1000;
    const minutes = d.getMinutes() + seconds / 60;
    const hours = (d.getHours() % 12) + minutes / 60;
    hand((hours / 12) * TAU, 98, 16, 8.5, 26);
    hand((minutes / 60) * TAU, 150, 18, 7, 28);
    // Hub of the hour and minute hands.
    const hub = ctx.createRadialGradient(CX - 2, CY - 2, 0, CX, CY, 8);
    hub.addColorStop(0, "#ffffff");
    hub.addColorStop(1, "#6d7179");
    ctx.fillStyle = hub;
    ctx.beginPath();
    ctx.arc(CX, CY, 7.5, 0, TAU);
    ctx.fill();
    secondsHand((seconds / 60) * TAU);
  }

  return { id: "mechanical", name: "Mechanical", animated: true, draw };
})();
