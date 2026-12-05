// Tourbillon watch face: a black chapter ring with rose-gold Roman numerals and batons around
// a skeleton movement. Gunmetal and bronze gears tick behind cream lance hands, a blue jewel
// wheel turns on the right, and at six o'clock a tourbillon cage turns once a minute while
// its gold balance wheel swings inside it. A green seconds hand sweeps over everything.
const TourbillonFace = (() => {
  const SANS = '"Segoe UI", Roboto, "Helvetica Neue", system-ui, sans-serif';
  const SERIF = '"Times New Roman", Times, Georgia, serif';
  const CX = 180;
  const CY = 180;
  const TAU = Math.PI * 2;

  const C = {
    rose: { light: "#f8d6bd", base: "#d49b78", dark: "#7e4d31" },
    green: "#1fbf7f",
    cream: "#fbf6ee",
    creamShade: "#d9cfc3",
  };

  const METALS = {
    gunmetal: { base: "#3a3c41", light: "#7f838b", dark: "#16171a", edge: "#060607", cool: true },
    bronze: { base: "#b06c34", light: "#f2b77d", dark: "#58300f", edge: "#241205" },
    rose: { base: "#c98a63", light: "#f8cfb2", dark: "#6c3d22", edge: "#2c180b" },
  };

  const SKELETON_R = 130; // the open movement inside the chapter ring
  const DATE = { x: 180, y: 92, w: 108, h: 34 };
  const TOURB = { x: 180, y: 272, ring: 74, recess: 62 };
  const JEWEL_WHEEL = { x: 250, y: 186 };

  // Gears, back to front. A gear either sits at a point and turns at `drive` times the
  // train speed, or meshes with an earlier gear (same module) at an angle in degrees,
  // clockwise from 3 o'clock. `back` gears sit under the bridges and are dimmed.
  const GEAR_DEFS = [
    { id: "s1", teeth: 48, m: 2, metal: "gunmetal", at: [96, 148], drive: -0.18, back: true },
    { id: "s2", teeth: 40, m: 2, metal: "gunmetal", at: [272, 118], drive: 0.22, back: true },
    { id: "s3", teeth: 26, m: 2, metal: "gunmetal", at: [178, 150], drive: -0.42, back: true },
    { id: "a", teeth: 22, m: 2, metal: "bronze", at: [70, 226], drive: 1 },
    { id: "b", teeth: 12, m: 2, metal: "rose", mesh: ["a", -62] },
    { id: "c", teeth: 18, m: 2, metal: "bronze", mesh: ["b", -18] },
    { id: "g", teeth: 16, m: 2, metal: "rose", at: [118, 86], drive: 0.8 },
    { id: "d", teeth: 30, m: 1.8, metal: "gunmetal", at: [JEWEL_WHEEL.x, JEWEL_WHEEL.y], drive: 0.55 },
    { id: "e", teeth: 12, m: 1.8, metal: "bronze", mesh: ["d", 62] },
    { id: "f", teeth: 16, m: 1.8, metal: "rose", mesh: ["e", 8] },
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
      g.back = parent.back;
      g.ratio = -parent.teeth / g.teeth;
      // A tooth of the parent facing this gear lines up with a gap on this gear.
      g.offset = theta + Math.PI + (theta * parent.teeth) / g.teeth - Math.PI / g.teeth;
    } else {
      [g.x, g.y] = def.at;
    }
    GEARS.push(g);
    byId[g.id] = g;
  }

  // Skeleton bridges: thick gunmetal bars, as polylines with a width and screws at the ends.
  const BRIDGES = [
    { points: [[40, 112], [96, 94], [150, 116]], width: 13 },
    { points: [[312, 168], [268, 150], [222, 162]], width: 12 },
    { points: [[52, 262], [92, 240], [124, 238]], width: 11 },
    { points: [[306, 258], [276, 244], [246, 246]], width: 10 },
  ];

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

  // Polished rose gold, lit from the top left.
  function roseGradient(c, x0, y0, x1, y1) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, C.rose.light);
    g.addColorStop(0.45, C.rose.base);
    g.addColorStop(0.55, "#f0c3a3");
    g.addColorStop(1, C.rose.dark);
    return g;
  }

  function screw(c, x, y, r, angle) {
    const head = c.createRadialGradient(x - r * 0.4, y - r * 0.4, 0, x, y, r);
    head.addColorStop(0, "#f2f2f2");
    head.addColorStop(0.6, "#8d9097");
    head.addColorStop(1, "#2a2c30");
    c.fillStyle = head;
    circle(c, x, y, r);
    c.fill();
    c.strokeStyle = "rgba(0, 0, 0, 0.75)";
    c.lineWidth = r * 0.32;
    c.beginPath();
    c.moveTo(x - Math.cos(angle) * r * 0.85, y - Math.sin(angle) * r * 0.85);
    c.lineTo(x + Math.cos(angle) * r * 0.85, y + Math.sin(angle) * r * 0.85);
    c.stroke();
  }

  function ruby(c, x, y, r) {
    const chaton = c.createRadialGradient(x - r * 0.4, y - r * 0.4, 0, x, y, r * 1.8);
    chaton.addColorStop(0, "#fff0c0");
    chaton.addColorStop(0.5, "#d6aa52");
    chaton.addColorStop(1, "#6a4614");
    c.fillStyle = chaton;
    circle(c, x, y, r * 1.7);
    c.fill();
    const stone = c.createRadialGradient(x - r * 0.35, y - r * 0.35, 0, x, y, r);
    stone.addColorStop(0, "#ffb3c0");
    stone.addColorStop(0.35, "#e0294f");
    stone.addColorStop(1, "#5c0016");
    c.fillStyle = stone;
    circle(c, x, y, r);
    c.fill();
    c.fillStyle = "rgba(255, 255, 255, 0.85)";
    circle(c, x - r * 0.35, y - r * 0.4, r * 0.22);
    c.fill();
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
    if (spokes) {
      circle(c, 0, 0, ri + 0.5);
      c.stroke();
      circle(c, 0, 0, rh - 0.5);
      c.stroke();
    }
    c.restore();

    c.strokeStyle = metal.edge;
    c.lineWidth = 0.7;
    shape();
    c.stroke();

    // A steel pinion on the arbor.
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
    const step = (beat + ease) / 120; // 120 steps a minute
    return {
      train: step * TAU, // the drive wheel turns once a minute
      cage: step * TAU, // the tourbillon cage turns once a minute too
      balance: 2.6 * Math.sin(t * TAU),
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

  // Case rim, black chapter ring, minute track, numerals and batons.
  function dial(c) {
    c.fillStyle = "#030303";
    c.fillRect(0, 0, 360, 360);

    // Case rim: dark polished steel.
    const rim = c.createLinearGradient(0, 0, 360, 360);
    rim.addColorStop(0, "#4a4c52");
    rim.addColorStop(0.5, "#141518");
    rim.addColorStop(1, "#2c2e33");
    c.fillStyle = rim;
    circle(c, CX, CY, 180);
    c.fill();

    // Chapter ring: matte black with a soft sheen.
    const ring = c.createRadialGradient(CX - 40, CY - 60, 40, CX, CY, 178);
    ring.addColorStop(0, "#1c1c1f");
    ring.addColorStop(0.7, "#0d0d0f");
    ring.addColorStop(1, "#070708");
    c.fillStyle = ring;
    circle(c, CX, CY, 175.5);
    c.fill();

    // Minute track.
    c.strokeStyle = "rgba(170, 170, 176, 0.55)";
    c.lineCap = "round";
    for (let i = 0; i < 60; i++) {
      if (i % 15 === 0) continue; // the Roman numerals sit there
      const a = (i / 60) * TAU;
      const big = i % 5 === 0;
      c.lineWidth = big ? 1.6 : 1.1;
      const r1 = big ? 164 : 166;
      c.beginPath();
      c.moveTo(CX + Math.sin(a) * r1, CY - Math.cos(a) * r1);
      c.lineTo(CX + Math.sin(a) * 170, CY - Math.cos(a) * 170);
      c.stroke();
    }

    // Rose-gold batons at the hours without a numeral.
    for (const h of [1, 2, 4, 5, 7, 8, 10, 11]) {
      c.save();
      c.translate(CX, CY);
      c.rotate((h / 12) * TAU);
      shadow(c, 3, 1.2, 1.8, "rgba(0, 0, 0, 0.8)");
      const w = 5.2;
      c.fillStyle = roseGradient(c, -w / 2, 0, w / 2, 0);
      c.beginPath();
      c.roundRect(-w / 2, -161, w, 21, 1);
      c.fill();
      noShadow(c);
      c.fillStyle = "rgba(255, 240, 225, 0.5)";
      c.fillRect(-0.4, -160, 0.8, 19); // polished ridge
      c.restore();
    }

    // Roman numerals, upright.
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = `600 31px ${SERIF}`;
    for (const [text, x, y] of [["XII", CX, 30], ["III", 331, CY + 1], ["IX", 29, CY + 1]]) {
      shadow(c, 3, 1.2, 2, "rgba(0, 0, 0, 0.85)");
      c.fillStyle = roseGradient(c, x - 20, y - 14, x + 20, y + 14);
      c.fillText(text, x, y);
      noShadow(c);
      c.strokeStyle = "rgba(90, 50, 30, 0.6)";
      c.lineWidth = 0.5;
      c.strokeText(text, x, y);
    }
  }

  function skeletonClip(c) {
    circle(c, CX, CY, SKELETON_R);
    c.clip();
  }

  // The deepest layer of the movement: dark plate with perlage and engraved arcs.
  function movementBase(c) {
    c.save();
    skeletonClip(c);
    c.fillStyle = "#0e0f11";
    c.fillRect(0, 0, 360, 360);
    for (let y = 50; y < 320; y += 8) {
      for (let x = 50 + ((y / 8) % 2) * 4; x < 320; x += 8) {
        const p = c.createRadialGradient(x - 1.5, y - 1.5, 0, x, y, 6.5);
        p.addColorStop(0, "rgba(180, 186, 196, 0.09)");
        p.addColorStop(0.7, "rgba(110, 115, 125, 0.035)");
        p.addColorStop(1, "rgba(0, 0, 0, 0.1)");
        c.fillStyle = p;
        circle(c, x, y, 6.5);
        c.fill();
      }
    }
    // Copper flashes deep in the movement.
    c.strokeStyle = "rgba(196, 120, 70, 0.35)";
    c.lineWidth = 1.2;
    for (const [x, y, r, a0, a1] of [[150, 150, 96, 3.3, 4.2], [210, 150, 104, 5.2, 6.0], [100, 220, 44, 4.4, 5.8]]) {
      c.beginPath();
      c.arc(x, y, r, a0, a1);
      c.stroke();
    }
    const depth = c.createRadialGradient(CX, CY, 30, CX, CY, SKELETON_R);
    depth.addColorStop(0, "rgba(0, 0, 0, 0)");
    depth.addColorStop(1, "rgba(0, 0, 0, 0.6)");
    c.fillStyle = depth;
    c.fillRect(0, 0, 360, 360);
    c.restore();
  }

  function bridgePath(c, points) {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  }

  function bridges(c) {
    c.save();
    skeletonClip(c);
    c.lineJoin = "round";
    c.lineCap = "round";
    BRIDGES.forEach(({ points, width }, i) => {
      shadow(c, 7, 2.5, 4, "rgba(0, 0, 0, 0.8)");
      bridgePath(c, points);
      const g = c.createLinearGradient(points[0][0], points[0][1] - 20, points[points.length - 1][0], points[points.length - 1][1] + 20);
      g.addColorStop(0, "#5b5e65");
      g.addColorStop(0.5, "#2c2e33");
      g.addColorStop(1, "#45484e");
      c.strokeStyle = g;
      c.lineWidth = width;
      c.stroke();
      noShadow(c);
      // Bevelled, polished edges.
      c.strokeStyle = "rgba(230, 235, 245, 0.22)";
      c.lineWidth = width - 2;
      c.stroke();
      c.strokeStyle = "#2b2d32";
      c.lineWidth = width - 3.6;
      c.stroke();
      // Côtes de Genève stripes along the top face.
      c.strokeStyle = "rgba(255, 255, 255, 0.05)";
      c.lineWidth = width - 6;
      c.setLineDash([2, 2]);
      c.stroke();
      c.setLineDash([]);
      const [x0, y0] = points[0];
      const [x1, y1] = points[points.length - 1];
      screw(c, x0, y0, 3.1, 0.6 + i);
      screw(c, x1, y1, 3.1, 1.9 + i);
    });
    c.restore();
  }

  // Copper ring around the skeleton opening, with an inner shadow onto the movement.
  function skeletonRing(c) {
    c.save();
    skeletonClip(c);
    const inner = c.createRadialGradient(CX, CY, SKELETON_R - 14, CX, CY, SKELETON_R);
    inner.addColorStop(0, "rgba(0, 0, 0, 0)");
    inner.addColorStop(1, "rgba(0, 0, 0, 0.75)");
    c.fillStyle = inner;
    c.fillRect(0, 0, 360, 360);
    c.restore();
    c.strokeStyle = roseGradient(c, CX - SKELETON_R, CY - SKELETON_R, CX + SKELETON_R, CY + SKELETON_R);
    c.lineWidth = 2.4;
    circle(c, CX, CY, SKELETON_R + 0.6);
    c.stroke();
  }

  // The recess the tourbillon turns in.
  function tourbillonRecess(c) {
    const { x, y, recess } = TOURB;
    shadow(c, 10, 0, 4, "rgba(0, 0, 0, 0.9)");
    c.fillStyle = "#050506";
    circle(c, x, y, TOURB.ring);
    c.fill();
    noShadow(c);
    const floor = c.createRadialGradient(x - 10, y - 14, 4, x, y, recess);
    floor.addColorStop(0, "#26272b");
    floor.addColorStop(0.7, "#121315");
    floor.addColorStop(1, "#050506");
    c.fillStyle = floor;
    circle(c, x, y, recess);
    c.fill();
    // Fine circular graining on the floor.
    c.lineWidth = 0.35;
    for (let r = 4; r < recess; r += 1.1) {
      c.strokeStyle = Math.sin(r * 5.1) > 0 ? "rgba(255, 255, 255, 0.035)" : "rgba(0, 0, 0, 0.12)";
      circle(c, x, y, r);
      c.stroke();
    }
  }

  // The rose-gold ring around the tourbillon, with engraved ticks and lettering.
  function tourbillonRing(c) {
    const { x, y, ring, recess } = TOURB;
    c.save();
    shadow(c, 6, 1.5, 3, "rgba(0, 0, 0, 0.8)");
    c.beginPath();
    c.arc(x, y, ring, 0, TAU);
    c.arc(x, y, recess, 0, TAU, true);
    c.fillStyle = roseGradient(c, x - ring, y - ring, x + ring, y + ring);
    c.fill();
    noShadow(c);

    // Engraved groove and fine ticks.
    c.strokeStyle = "rgba(70, 35, 18, 0.7)";
    c.lineWidth = 0.7;
    circle(c, x, y, recess + 2.2);
    c.stroke();
    circle(c, x, y, ring - 1.2);
    c.stroke();
    c.lineWidth = 0.5;
    for (let i = 0; i < 120; i++) {
      const a = (i / 120) * TAU;
      if (Math.abs(((a + Math.PI) % TAU) - Math.PI) < 0.62) continue; // leave room for the lettering
      const r1 = recess + 3.4;
      const r2 = recess + (i % 5 === 0 ? 7.5 : 5.6);
      c.beginPath();
      c.moveTo(x + Math.sin(a) * r1, y - Math.cos(a) * r1);
      c.lineTo(x + Math.sin(a) * r2, y - Math.cos(a) * r2);
      c.stroke();
    }
    // Lettering engraved around the top of the ring.
    const text = "TOURBILLON";
    c.font = `600 6.4px ${SANS}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "rgba(70, 35, 18, 0.85)";
    const step = 0.105;
    [...text].forEach((ch, i) => {
      const a = (i - (text.length - 1) / 2) * step;
      c.save();
      c.translate(x + Math.sin(a) * (recess + 6), y - Math.cos(a) * (recess + 6));
      c.rotate(a);
      c.fillText(ch, 0, 0);
      c.restore();
    });

    // Bevel highlight on the inner edge.
    c.strokeStyle = "rgba(255, 235, 215, 0.55)";
    c.lineWidth = 0.9;
    c.beginPath();
    c.arc(x, y, recess + 0.4, Math.PI * 0.9, Math.PI * 1.6);
    c.stroke();
    c.restore();
  }

  function layers() {
    let set = caches.get(s);
    if (!set) {
      set = {
        dial: layer(dial),
        base: layer(movementBase),
        bridges: layer(bridges),
        ring: layer(skeletonRing),
        recess: layer(tourbillonRecess),
        tring: layer(tourbillonRing),
        sprites: GEARS.map(gearSprite),
      };
      caches.set(s, set);
    }
    return set;
  }

  /* ---------- moving parts ---------- */

  function drawGears(set, train, back) {
    ctx.save();
    skeletonClip(ctx);
    GEARS.forEach((g, i) => {
      if (!!g.back !== back) return;
      const sprite = set.sprites[i];
      const lit = lightGear(sprite, gearAngle(g, train), g.metal);
      shadow(ctx, back ? 4 : 6, back ? 1.5 : 3, back ? 2 : 4, "rgba(0, 0, 0, 0.75)");
      ctx.globalAlpha = back ? 0.75 : 1;
      ctx.drawImage(lit, g.x - sprite.half, g.y - sprite.half, sprite.half * 2, sprite.half * 2);
      ctx.globalAlpha = 1;
    });
    noShadow(ctx);
    ctx.restore();
  }

  // The blue cabochon set in the jewel wheel on the right.
  function cabochon() {
    const { x, y } = JEWEL_WHEEL;
    ctx.save();
    shadow(ctx, 4, 1, 2, "rgba(0, 0, 0, 0.8)");
    ctx.fillStyle = "#15161a";
    circle(ctx, x, y, 10.5);
    ctx.fill();
    noShadow(ctx);
    const bezel = ctx.createLinearGradient(x - 10, y - 10, x + 10, y + 10);
    bezel.addColorStop(0, "#d4d7dd");
    bezel.addColorStop(1, "#3a3c42");
    ctx.strokeStyle = bezel;
    ctx.lineWidth = 1.6;
    circle(ctx, x, y, 9.6);
    ctx.stroke();
    const stone = ctx.createRadialGradient(x - 3, y - 3.5, 0.5, x, y, 8.5);
    stone.addColorStop(0, "#d8f1ff");
    stone.addColorStop(0.25, "#4fb2ff");
    stone.addColorStop(0.6, "#0d58b8");
    stone.addColorStop(1, "#021433");
    ctx.fillStyle = stone;
    circle(ctx, x, y, 8.6);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.beginPath();
    ctx.ellipse(x - 2.8, y - 3.4, 2.2, 1.4, -0.6, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function balanceWheel(angle) {
    const { x, y } = TOURB;
    const r = 47;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    shadow(ctx, 4, 1.5, 2.5, "rgba(0, 0, 0, 0.8)");
    const rim = ctx.createLinearGradient(-r, -r, r, r);
    rim.addColorStop(0, "#ffe7a0");
    rim.addColorStop(0.5, "#d9a12e");
    rim.addColorStop(1, "#6e4a0c");
    ctx.strokeStyle = rim;
    ctx.lineWidth = 3.4;
    circle(ctx, 0, 0, r);
    ctx.stroke();
    ctx.lineWidth = 1.8;
    for (let k = 0; k < 2; k++) {
      const a = k * Math.PI + 0.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
      ctx.lineTo(Math.cos(a) * (r - 1.5), Math.sin(a) * (r - 1.5));
      ctx.stroke();
    }
    noShadow(ctx);
    // Gold timing screws on the rim.
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU + 0.2;
      const sx = Math.cos(a) * (r + 1.8);
      const sy = Math.sin(a) * (r + 1.8);
      const head = ctx.createRadialGradient(sx - 0.5, sy - 0.5, 0, sx, sy, 1.8);
      head.addColorStop(0, "#fff3cc");
      head.addColorStop(1, "#8a6420");
      ctx.fillStyle = head;
      circle(ctx, sx, sy, 1.6);
      ctx.fill();
    }
    ctx.restore();

    // Blue hairspring, breathing with the balance.
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = "rgba(120, 165, 235, 0.85)";
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (let i = 0; i <= 260; i++) {
      const k = i / 260;
      const a = k * 7 * TAU + angle * (1 - k) * 0.8;
      const rad = 17 + k * 14;
      i ? ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad) : ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.stroke();
    ctx.restore();
  }

  // The steel cage: four long tapered arms, four short ones, an inner ring and the hub.
  function cage(angle) {
    const { x, y } = TOURB;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    shadow(ctx, 5, 2, 3.5, "rgba(0, 0, 0, 0.85)");

    const steel = ctx.createLinearGradient(-60, -60, 60, 60);
    steel.addColorStop(0, "#f2f4f7");
    steel.addColorStop(0.45, "#9ba1aa");
    steel.addColorStop(0.55, "#e6e9ee");
    steel.addColorStop(1, "#4a4e55");
    ctx.fillStyle = steel;

    const arm = (a, length, root, tip) => {
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-root / 2, 0);
      ctx.lineTo(-tip / 2, -length);
      ctx.arc(0, -length, tip / 2, Math.PI, 0);
      ctx.lineTo(root / 2, 0);
      ctx.closePath();
      ctx.fill();
      // Polished centre line.
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.fillRect(-0.35, -length + 1, 0.7, length - 6);
      ctx.restore();
    };
    for (let k = 0; k < 4; k++) arm((k / 4) * TAU, 58, 7, 3);
    for (let k = 0; k < 4; k++) arm((k / 4) * TAU + Math.PI / 4, 32, 4.4, 2.2);

    // Inner ring.
    ctx.strokeStyle = steel;
    ctx.lineWidth = 2.6;
    circle(ctx, 0, 0, 24);
    ctx.stroke();
    noShadow(ctx);

    // Screws at the ends of the long arms.
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU;
      ctx.save();
      ctx.rotate(a);
      const head = ctx.createRadialGradient(-0.6, -56.6, 0, 0, -56, 2.4);
      head.addColorStop(0, "#9fc2ff");
      head.addColorStop(1, "#173070");
      ctx.fillStyle = head;
      circle(ctx, 0, -56, 2);
      ctx.fill();
      ctx.restore();
    }

    // Hub: polished steel with a ruby at the centre.
    const hub = ctx.createRadialGradient(-4, -4, 1, 0, 0, 13);
    hub.addColorStop(0, "#ffffff");
    hub.addColorStop(0.5, "#a7adb6");
    hub.addColorStop(1, "#3d4148");
    ctx.fillStyle = hub;
    circle(ctx, 0, 0, 12.5);
    ctx.fill();
    ctx.strokeStyle = "rgba(0, 0, 0, 0.55)";
    ctx.lineWidth = 0.8;
    circle(ctx, 0, 0, 8.6);
    ctx.stroke();
    ctx.restore();
    ruby(ctx, x, y, 3.4);
  }

  /* ---------- date window ---------- */

  function dateWindow(now) {
    const { x, y, w, h } = DATE;
    const left = x - w / 2;
    const top = y - h / 2;
    ctx.save();
    shadow(ctx, 8, 1.5, 4, "rgba(0, 0, 0, 0.85)");
    ctx.fillStyle = roseGradient(ctx, left, top, left + w, top + h);
    ctx.beginPath();
    ctx.roundRect(left, top, w, h, 8);
    ctx.fill();
    noShadow(ctx);

    const inside = ctx.createLinearGradient(0, top, 0, top + h);
    inside.addColorStop(0, "#26272b");
    inside.addColorStop(1, "#0b0b0d");
    ctx.fillStyle = inside;
    ctx.beginPath();
    ctx.roundRect(left + 2.6, top + 2.6, w - 5.2, h - 5.2, 6);
    ctx.fill();

    // The white date disc in its own frame on the right.
    const box = { x: x + 17, y: top + 5, w: 32, h: h - 10 };
    ctx.fillStyle = "#0b0b0d";
    ctx.fillRect(box.x - 1.5, box.y - 1.5, box.w + 3, box.h + 3);
    const paper = ctx.createLinearGradient(0, box.y, 0, box.y + box.h);
    paper.addColorStop(0, "#ffffff");
    paper.addColorStop(1, "#dcdcdc");
    ctx.fillStyle = paper;
    ctx.fillRect(box.x, box.y, box.w, box.h);
    // Inner shadow at the top of the disc.
    const lip = ctx.createLinearGradient(0, box.y, 0, box.y + 6);
    lip.addColorStop(0, "rgba(0, 0, 0, 0.35)");
    lip.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = lip;
    ctx.fillRect(box.x, box.y, box.w, 6);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `600 18px ${SANS}`;
    ctx.fillStyle = "#f4f4f4";
    ctx.fillText(now.day.toUpperCase(), x - 22, y + 1);
    ctx.font = `600 20px ${SANS}`;
    ctx.fillStyle = "#111111";
    ctx.fillText(String(Number(now.dd)), box.x + box.w / 2, y + 1);
    ctx.restore();
  }

  /* ---------- hands ---------- */

  // A lance: narrow at the centre, widest two thirds out, then a long point.
  function lanceHand(angle, length, width) {
    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(angle);
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(0, -length);
      ctx.lineTo(width / 2, -length * 0.66);
      ctx.lineTo(width * 0.17, -9);
      ctx.lineTo(width * 0.17, 12);
      ctx.lineTo(-width * 0.17, 12);
      ctx.lineTo(-width * 0.17, -9);
      ctx.lineTo(-width / 2, -length * 0.66);
      ctx.closePath();
    };
    shadow(ctx, 6, 3.5, 5.5, "rgba(0, 0, 0, 0.75)");
    path();
    ctx.fillStyle = C.cream;
    ctx.fill();
    noShadow(ctx);

    // Faceted: one bright half, one shaded half.
    ctx.save();
    path();
    ctx.clip();
    ctx.fillStyle = C.creamShade;
    ctx.fillRect(0, -length, width, length + 12);
    ctx.restore();

    // Rose-gold frame and centre ridge.
    path();
    ctx.strokeStyle = roseGradient(ctx, -width, -length, width, 0);
    ctx.lineWidth = 1.5;
    ctx.lineJoin = "miter";
    ctx.stroke();
    ctx.strokeStyle = "rgba(190, 130, 95, 0.75)";
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(0, -length + 3);
    ctx.lineTo(0, -10);
    ctx.stroke();
    ctx.restore();
  }

  function secondsHand(angle) {
    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(angle);
    shadow(ctx, 3, 2, 3.5, "rgba(0, 0, 0, 0.6)");
    ctx.fillStyle = C.green;
    ctx.beginPath();
    ctx.moveTo(-0.55, -170);
    ctx.lineTo(0.55, -170);
    ctx.lineTo(1.4, 40);
    ctx.lineTo(-1.4, 40);
    ctx.closePath();
    ctx.fill();
    noShadow(ctx);

    // Hub: green ring, dark collar, rose-gold cap.
    circle(ctx, 0, 0, 8);
    ctx.fill();
    ctx.fillStyle = "#0c0d0e";
    circle(ctx, 0, 0, 5.2);
    ctx.fill();
    const cap = ctx.createRadialGradient(-1, -1, 0, 0, 0, 3);
    cap.addColorStop(0, C.rose.light);
    cap.addColorStop(1, C.rose.dark);
    ctx.fillStyle = cap;
    circle(ctx, 0, 0, 2.6);
    ctx.fill();
    ctx.restore();
  }

  /* ---------- draw ---------- */

  function draw(context, now) {
    ctx = context;
    s = ctx.getTransform().a || 1;
    const set = layers();
    const d = new Date(now.time);
    const { train, cage: cageAngle, balance } = timing(now.time);

    ctx.drawImage(set.dial, 0, 0, 360, 360);
    ctx.drawImage(set.base, 0, 0, 360, 360);
    drawGears(set, train, true);
    ctx.drawImage(set.bridges, 0, 0, 360, 360);
    drawGears(set, train, false);
    cabochon();
    ctx.drawImage(set.ring, 0, 0, 360, 360);

    ctx.drawImage(set.recess, 0, 0, 360, 360);
    balanceWheel(cageAngle + balance);
    cage(cageAngle);
    ctx.drawImage(set.tring, 0, 0, 360, 360);

    dateWindow(now);

    // The seconds hand sweeps in small steps, six a second, like a fast mechanical beat.
    const seconds = d.getSeconds() + Math.floor(d.getMilliseconds() / (1000 / 6)) / 6;
    const minutes = d.getMinutes() + seconds / 60;
    const hours = (d.getHours() % 12) + minutes / 60;
    lanceHand((hours / 12) * TAU, 96, 13);
    lanceHand((minutes / 60) * TAU, 152, 11);
    secondsHand((seconds / 60) * TAU);
  }

  return { id: "tourbillon", name: "Tourbillon", animated: true, draw };
})();
