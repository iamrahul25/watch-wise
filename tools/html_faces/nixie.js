// Nixie tube watch face: four glowing glass tubes for the time, readings on a wooden base.
// Each tube is built in layers: gas glow, neon filament, anode mesh, then the glass on top.
const NixieFace = (() => {
  const C = {
    core: "#fff6e6",
    hot: "#ffd49a",
    bright: "#ffb066",
    orange: "#ff8420",
    deep: "#ff4d0a",
    glow: "255, 110, 10",
    brass: ["#e3c386", "#a98242", "#5e4322"],
    text: "#ffb870",
    label: "#a8794a",
  };
  const FONT = '"Segoe UI", Inter, system-ui, sans-serif';

  // Wire digits drawn in a 40 x 70 box. 9 is the 6 turned upside down.
  const GLYPHS = [
    "M20 3 C6 3 4 20 4 35 C4 50 6 67 20 67 C34 67 36 50 36 35 C36 20 34 3 20 3 Z",
    "M10 16 L22 4 L22 66",
    "M5 17 C6 7 14 3 21 3 C31 3 36 10 35 19 C34 30 20 42 5 66 L36 66",
    "M5 10 C10 4 17 3 21 3 C31 3 35 10 35 18 C35 28 27 33 19 34 C28 35 36 41 36 51 C36 62 28 67 20 67 C12 67 6 62 4 56",
    "M28 66 L28 3 L3 46 L38 46",
    "M34 4 L8 4 L6 34 C10 30 15 29 20 29 C30 29 36 37 36 48 C36 60 29 67 19 67 C12 67 7 63 4 57",
    "M33 8 C28 4 24 3 20 3 C10 3 5 15 5 40 C5 58 10 67 20 67 C30 67 36 58 36 48 C36 38 30 31 21 31 C13 31 7 36 5 43",
    "M4 4 L36 4 C28 24 22 46 20 66",
    "M20 3 C11 3 6 9 6 17 C6 26 13 31 20 34 C29 38 35 43 35 51 C35 61 28 67 20 67 C12 67 5 61 5 51 C5 43 11 38 20 34 C27 31 34 26 34 17 C34 9 29 3 20 3 Z",
    null,
  ].map((d) => (d ? new Path2D(d) : null));

  const TUBE_W = 58;
  const TUBE_TOP = 76;
  const TUBE_H = 108;
  const BASE_TOP = TUBE_TOP + TUBE_H;
  const GLYPH_TOP = TUBE_TOP + 17;
  const GLYPH_SCALE = 1.05;
  const GLYPH_CENTRE = GLYPH_TOP + 37;

  let ctx;

  // Shadows are measured in canvas pixels, so scale them with the drawing.
  const blur = (value) => value * ctx.getTransform().a;

  function glyphPath(digit) {
    // Returns a function that strokes the digit with the given line width and dash.
    return (x, top, width, scale = GLYPH_SCALE) => {
      ctx.save();
      ctx.translate(x - 20 * scale, top);
      ctx.scale(scale, scale);
      ctx.lineWidth = width / scale;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      if (digit === 9) {
        ctx.translate(40, 70);
        ctx.rotate(Math.PI);
        ctx.stroke(GLYPHS[6]);
      } else {
        ctx.stroke(GLYPHS[digit]);
      }
      ctx.restore();
    };
  }

  // Slot-machine spin when a new minute starts, so the tubes get exercised like a real clock.
  function shownDigits(now) {
    const digits = [...now.hours, ...now.minutes].map(Number);
    const sinceMinute = now.time % 60000;
    return digits.map((digit, i) => {
      const settle = 300 + i * 160;
      if (sinceMinute >= settle) return digit;
      return (Math.floor(sinceMinute / 55) + i * 3) % 10;
    });
  }

  // Draws with additive blending, so overlapping glows brighten like real light.
  function additive(draw) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    draw();
    ctx.restore();
  }

  function radial(cx, cy, inner, outer, stops) {
    const fill = ctx.createRadialGradient(cx, cy, inner, cx, cy, outer);
    stops.forEach(([position, color]) => fill.addColorStop(position, color));
    return fill;
  }

  /* ---------- one tube ---------- */

  function envelope(x, inset = 0) {
    ctx.beginPath();
    ctx.roundRect(x + inset, TUBE_TOP + inset, TUBE_W - inset * 2, TUBE_H - inset, [29 - inset, 29 - inset, 4, 4]);
  }

  function tube(x, digit, index, now) {
    const cx = x + TUBE_W / 2;
    // Slow shimmer, plus an occasional brief dip on one tube.
    const dipTube = Math.floor(now.time / 7000) % 4;
    const dipping = index === dipTube && now.time % 7000 < 110;
    const level = dipping ? 0.5 : 0.94 + 0.06 * Math.sin(now.time / 95 + index * 1.7);
    const stroke = glyphPath(digit);

    // Glass interior
    ctx.save();
    envelope(x);
    ctx.clip();

    const interior = ctx.createLinearGradient(x, 0, x + TUBE_W, 0);
    interior.addColorStop(0, "#241510");
    interior.addColorStop(0.5, "#0d0705");
    interior.addColorStop(1, "#271712");
    ctx.fillStyle = interior;
    ctx.fillRect(x, TUBE_TOP, TUBE_W, TUBE_H);

    // Neon gas glowing around the lit digit
    additive(() => {
      ctx.fillStyle = radial(cx, GLYPH_CENTRE, 3, 50, [
        [0, `rgba(${C.glow}, ${0.42 * level})`],
        [0.55, `rgba(${C.glow}, ${0.16 * level})`],
        [1, `rgba(${C.glow}, 0)`],
      ]);
      ctx.fillRect(x, TUBE_TOP, TUBE_W, TUBE_H);
    });

    // Unlit digits behind, dimmer and smaller the further back they sit
    for (let d = 0; d < 10; d++) {
      if (d === digit) continue;
      const depth = (d + 1) / 10;
      ctx.strokeStyle = `rgba(190, 100, 45, ${0.25 - 0.14 * depth})`;
      glyphPath(d)(cx, GLYPH_TOP + 2 + depth * 2, 1.2, GLYPH_SCALE * (0.96 - 0.07 * depth));
    }

    // The lit filament: a wide gas halo, a saturated orange wire, a hot inner wire and a white core
    additive(() => {
      ctx.shadowColor = `rgba(255, 70, 0, ${level})`;
      ctx.shadowBlur = blur(22);
      ctx.strokeStyle = `rgba(255, 85, 10, ${0.5 * level})`;
      stroke(cx, GLYPH_TOP, 8);
      ctx.shadowColor = `rgba(255, 120, 20, ${level})`;
      ctx.shadowBlur = blur(11);
      ctx.strokeStyle = `rgba(255, 130, 30, ${0.8 * level})`;
      stroke(cx, GLYPH_TOP, 4.6);
    });
    ctx.strokeStyle = C.orange;
    stroke(cx, GLYPH_TOP, 3.4);
    ctx.strokeStyle = C.hot;
    stroke(cx, GLYPH_TOP, 2);
    ctx.strokeStyle = C.core;
    stroke(cx, GLYPH_TOP, 0.9);

    // Bright dashes crawling along the wire, like the discharge moving over the cathode
    additive(() => {
      ctx.setLineDash([9 / GLYPH_SCALE, 17 / GLYPH_SCALE]);
      ctx.lineDashOffset = -(now.time / 45 + index * 11);
      ctx.strokeStyle = `rgba(255, 244, 220, ${0.5 * level})`;
      stroke(cx, GLYPH_TOP, 1.4);
    });

    // Anode mesh, brightest where the digit lights it
    const mesh = radial(cx, GLYPH_CENTRE, 6, 62, [
      [0, `rgba(255, 196, 120, ${0.34 * level})`],
      [1, "rgba(255, 150, 70, 0.07)"],
    ]);
    ctx.strokeStyle = mesh;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (let i = -TUBE_H; i < TUBE_W + TUBE_H; i += 4.2) {
      ctx.moveTo(x + i, TUBE_TOP);
      ctx.lineTo(x + i - TUBE_H, TUBE_TOP + TUBE_H);
      ctx.moveTo(x + i - TUBE_H, TUBE_TOP);
      ctx.lineTo(x + i, TUBE_TOP + TUBE_H);
    }
    ctx.stroke();

    // Anode posts holding the mesh
    for (const px of [x + 5.5, x + TUBE_W - 5.5]) {
      const post = ctx.createLinearGradient(px - 1.5, 0, px + 1.5, 0);
      post.addColorStop(0, "rgba(255, 200, 150, 0.12)");
      post.addColorStop(0.5, "rgba(255, 220, 190, 0.55)");
      post.addColorStop(1, "rgba(255, 200, 150, 0.12)");
      ctx.fillStyle = post;
      ctx.fillRect(px - 1.5, TUBE_TOP + 16, 3, TUBE_H - 16);
    }

    // Darken the sides so the tube reads as round
    const roundness = ctx.createLinearGradient(x, 0, x + TUBE_W, 0);
    roundness.addColorStop(0, "rgba(0, 0, 0, 0.55)");
    roundness.addColorStop(0.28, "rgba(0, 0, 0, 0)");
    roundness.addColorStop(0.72, "rgba(0, 0, 0, 0)");
    roundness.addColorStop(1, "rgba(0, 0, 0, 0.55)");
    ctx.fillStyle = roundness;
    ctx.fillRect(x, TUBE_TOP, TUBE_W, TUBE_H);
    ctx.restore();

    glass(x, cx, level);
    base(x);
  }

  // Everything that makes it look like glass: edge light, reflections and the sealed tip.
  function glass(x, cx, level) {
    // Bright edges, as light bends through the thick rim
    const rim = ctx.createLinearGradient(x, 0, x + TUBE_W, 0);
    rim.addColorStop(0, "rgba(255, 235, 215, 0.55)");
    rim.addColorStop(0.18, "rgba(255, 235, 215, 0.05)");
    rim.addColorStop(0.82, "rgba(255, 235, 215, 0.05)");
    rim.addColorStop(1, "rgba(255, 225, 200, 0.4)");
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2.2;
    envelope(x, 1.1);
    ctx.stroke();
    ctx.strokeStyle = "rgba(0, 0, 0, 0.5)";
    ctx.lineWidth = 1;
    envelope(x, -0.2);
    ctx.stroke();

    // Orange light caught on the inside of the glass
    additive(() => {
      ctx.strokeStyle = `rgba(${C.glow}, ${0.28 * level})`;
      ctx.lineWidth = 3;
      envelope(x, 2.8);
      ctx.stroke();
    });

    // Tall softbox reflection down the left, with a hot spot near the top
    const streak = ctx.createLinearGradient(0, TUBE_TOP + 16, 0, TUBE_TOP + 86);
    streak.addColorStop(0, "rgba(255, 255, 255, 0.5)");
    streak.addColorStop(0.5, "rgba(255, 255, 255, 0.16)");
    streak.addColorStop(1, "rgba(255, 255, 255, 0.03)");
    ctx.fillStyle = streak;
    ctx.beginPath();
    ctx.roundRect(x + 6, TUBE_TOP + 16, 5, 70, 2.5);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    ctx.beginPath();
    ctx.ellipse(x + 8.5, TUBE_TOP + 22, 2.4, 5, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Curved highlight following the dome
    ctx.strokeStyle = "rgba(255, 255, 255, 0.34)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, TUBE_TOP + 29, 22, Math.PI * 1.06, Math.PI * 1.42);
    ctx.stroke();

    // Thin reflection near the right edge
    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    ctx.beginPath();
    ctx.roundRect(x + TUBE_W - 10, TUBE_TOP + 30, 1.6, 52, 0.8);
    ctx.fill();

    // The sealed glass tip at the top
    const tip = ctx.createRadialGradient(cx - 0.8, TUBE_TOP - 3.2, 0.3, cx, TUBE_TOP - 2, 3.4);
    tip.addColorStop(0, "rgba(255, 245, 235, 0.9)");
    tip.addColorStop(1, "rgba(120, 90, 70, 0.55)");
    ctx.fillStyle = tip;
    ctx.beginPath();
    ctx.arc(cx, TUBE_TOP - 1.5, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Glass thickens where it meets the base
    const foot = ctx.createLinearGradient(0, BASE_TOP - 14, 0, BASE_TOP);
    foot.addColorStop(0, "rgba(0, 0, 0, 0)");
    foot.addColorStop(1, "rgba(0, 0, 0, 0.45)");
    ctx.save();
    envelope(x);
    ctx.clip();
    ctx.fillStyle = foot;
    ctx.fillRect(x, BASE_TOP - 14, TUBE_W, 14);
    ctx.restore();
  }

  // Polished brass collar with pins.
  function base(x) {
    const barrel = ctx.createLinearGradient(x - 3, 0, x + TUBE_W + 3, 0);
    barrel.addColorStop(0, "#4a341a");
    barrel.addColorStop(0.2, "#d6b072");
    barrel.addColorStop(0.45, "#f4dba0");
    barrel.addColorStop(0.75, "#a98242");
    barrel.addColorStop(1, "#4a341a");
    ctx.fillStyle = barrel;
    ctx.beginPath();
    ctx.roundRect(x - 3, BASE_TOP, TUBE_W + 6, 14, 3);
    ctx.fill();
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.fillRect(x - 3, BASE_TOP + 5, TUBE_W + 6, 1);
    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    ctx.fillRect(x - 1, BASE_TOP + 1, TUBE_W + 2, 1);
    for (let i = 0; i < 5; i++) {
      const pin = ctx.createLinearGradient(x + 6 + i * 11, 0, x + 9 + i * 11, 0);
      pin.addColorStop(0, "#6b4f27");
      pin.addColorStop(0.5, "#e6c88a");
      pin.addColorStop(1, "#6b4f27");
      ctx.fillStyle = pin;
      ctx.fillRect(x + 6 + i * 11, BASE_TOP + 14, 3, 6);
    }
  }

  // The two neon lamps between hours and minutes, each a tiny glass bulb.
  function separator(x, on) {
    if (!on) return;
    for (const y of [TUBE_TOP + 42, TUBE_TOP + 70]) {
      additive(() => {
        ctx.fillStyle = radial(x, y, 1, 10, [[0, `rgba(${C.glow}, 0.45)`], [1, `rgba(${C.glow}, 0)`]]);
        ctx.fillRect(x - 11, y - 11, 22, 22);
      });
      ctx.fillStyle = C.orange;
      ctx.beginPath();
      ctx.arc(x, y, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C.hot;
      ctx.beginPath();
      ctx.arc(x, y, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C.core;
      ctx.beginPath();
      ctx.arc(x, y, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
      ctx.beginPath();
      ctx.arc(x - 1.5, y - 1.8, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /* ---------- base and readings ---------- */

  function background() {
    ctx.fillStyle = "#0b0807";
    ctx.fillRect(0, 0, SIZE, SIZE);

    // Dark base under the tubes, with just a hint of grain
    const panel = ctx.createLinearGradient(0, 196, 0, SIZE);
    panel.addColorStop(0, "#15110e");
    panel.addColorStop(1, "#070605");
    ctx.fillStyle = panel;
    ctx.fillRect(0, 196, SIZE, SIZE - 196);
    ctx.fillStyle = "rgba(255, 255, 255, 0.025)";
    for (let x = 6; x < SIZE; x += 11) ctx.fillRect(x, 196, 1, SIZE - 196);

    // Brass strip the tubes stand on
    const strip = ctx.createLinearGradient(0, 192, 0, 202);
    strip.addColorStop(0, "#f0d79c");
    strip.addColorStop(0.35, "#b38a49");
    strip.addColorStop(1, "#5e4322");
    ctx.fillStyle = strip;
    ctx.fillRect(0, 192, SIZE, 8);
    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    ctx.fillRect(0, 192, SIZE, 1);
  }

  function amberText(str, x, y, size, color, weight = 600, align = "center") {
    ctx.save();
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  function label(str, x, y) {
    ctx.save();
    ctx.font = `600 11px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.letterSpacing = "2px";
    ctx.fillStyle = C.label;
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  function readings(now) {
    amberText(`${now.day.toUpperCase()}  ${now.dd}  ${now.month.toUpperCase()}`, SIZE / 2, 222, 20, C.text, 600);

    // Three columns separated by thin brass lines
    const columns = [
      [80, String(now.steps), "STEPS"],
      [180, String(now.heartRate), "BPM"],
      [280, `${now.battery}%`, "POWER"],
    ];
    columns.forEach(([x, value, name]) => {
      amberText(value, x, 262, 30, C.text, 700);
      label(name, x, 288);
    });
    ctx.fillStyle = "rgba(190, 150, 90, 0.35)";
    ctx.fillRect(130, 246, 1, 48);
    ctx.fillRect(230, 246, 1, 48);

    // Step goal as a glowing bar
    const progress = Math.min(1, now.steps / now.stepGoal);
    ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    ctx.beginPath();
    ctx.roundRect(80, 308, 200, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = C.bright;
    ctx.beginPath();
    ctx.roundRect(80, 308, 200 * progress, 7, 3.5);
    ctx.fill();
    label(`${Math.floor(progress * 100)}% OF GOAL`, SIZE / 2, 330);
  }

  function draw(context, now) {
    ctx = context;
    background();

    const digits = shownDigits(now);
    const gap = 6;
    const middle = 26;
    const pair = TUBE_W * 2 + gap;
    const left = (SIZE - pair * 2 - middle) / 2;

    tube(left, digits[0], 0, now);
    tube(left + TUBE_W + gap, digits[1], 1, now);
    separator(left + pair + middle / 2, now.colon);
    tube(left + pair + middle, digits[2], 2, now);
    tube(left + pair + middle + TUBE_W + gap, digits[3], 3, now);

    readings(now);
  }

  return { id: "nixie", name: "Nixie Tubes", animated: true, draw };
})();
