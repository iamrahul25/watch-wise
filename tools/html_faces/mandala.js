// Mandala watch face: concentric ornamental rings in silver on black, turning slowly,
// neighbours in opposite directions. The rings follow a classic mandala sequence:
// round beads, filled diamonds between hourglass bowties, rows of small triangles,
// fern stems with star flowers, chains of hollow diamonds, ornate lozenges with a star
// burst inside, and a band of large triangles. They are brightest near the middle and
// fade outwards, and a soft pulse of light travels out through them every few seconds.
// The time sits in the black centre, with the date below and a ring of dots for seconds.
const MandalaFace = (() => {
  const SANS = '"Segoe UI", "Helvetica Neue", Roboto, system-ui, sans-serif';
  const CX = 180;
  const CY = 180;
  const TAU = Math.PI * 2;
  const CENTRE_R = 50; // the black disc that holds the time
  const SILVER = "228, 228, 232";

  // Rings are laid out in the reference artwork's units, where the centre disc has
  // radius 51. They are mapped onto the face so the centre disc stays at CENTRE_R and
  // everything outside it is scaled by K: the bright rings fill the round dial and the
  // dim outer ones only show in the corners of the square face.
  const REF_CENTRE = 51;
  const K = 0.62;
  const toFace = (r) => CENTRE_R + (r - REF_CENTRE) * K;

  // motif, radius, band height h (or dot diameter d, or line width w), repeats n.
  const RINGS = [
    { motif: "line", r: 51, w: 2.2 },
    { motif: "line", r: 61, w: 2.2 },
    { motif: "beads", r: 72, d: 3.6, n: 100 },
    { motif: "diamonds", r: 84, h: 11, n: 58 },
    { motif: "line", r: 93, w: 2 },
    { motif: "teeth", r: 98, h: 8, n: 80 },
    { motif: "fern", r: 112, h: 18, n: 18 },
    { motif: "line", r: 126, w: 2 },
    { motif: "teeth", r: 133, h: 8, n: 110 },
    { motif: "hollow", r: 142, h: 10, n: 88 },
    { motif: "line", r: 150, w: 2 },
    { motif: "lozenges", r: 163, h: 17, n: 36 },
    { motif: "diamonds", r: 177, h: 10, n: 120 },
    { motif: "line", r: 185, w: 2.6 },
    { motif: "line", r: 191, w: 2.6 },
    { motif: "beads", r: 200, d: 3.8, n: 230 },
    { motif: "fern", r: 220, h: 18, n: 34 },
    { motif: "lozenges", r: 240, h: 15, n: 50 },
    { motif: "teeth", r: 253, h: 14, n: 92 },
    { motif: "line", r: 265, w: 2 },
    { motif: "line", r: 272, w: 2 },
    { motif: "hollow", r: 282, h: 10, n: 160 },
    { motif: "line", r: 295, w: 2 },
    { motif: "diamonds", r: 310, h: 15, n: 160 },
    { motif: "line", r: 323, w: 2 },
    { motif: "ladder", r: 333, h: 12, n: 250 },
    { motif: "lozenges", r: 348, h: 12, n: 78 },
    { motif: "rings", r: 363, d: 10, n: 175 },
    { motif: "fern", r: 383, h: 18, n: 60 },
  ];

  let ctx;

  /* ---------- building the ring paths, once ---------- */

  // Place a motif drawn around (0, 0) at angle a on a ring of radius r. In the motif's own
  // frame x runs along the ring and negative y points outwards.
  function place(target, motif, a, r) {
    target.addPath(motif, new DOMMatrix().rotateSelf((a * 180) / Math.PI).translateSelf(0, -r));
  }

  function poly(path, points, close = true) {
    points.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
    if (close) path.closePath();
  }

  function buildRing(ring) {
    const r = toFace(ring.r);
    const h = (ring.h || 0) * K;
    const n = ring.n || 1;
    const step = TAU / n;
    const pitch = (TAU * r) / n; // arc length between repeats
    const fill = new Path2D();
    const stroke = new Path2D();
    let width = 0.7;

    switch (ring.motif) {
      case "line":
        stroke.arc(0, 0, r, 0, TAU);
        width = ring.w * K;
        break;

      case "beads": {
        const dot = new Path2D();
        dot.arc(0, 0, (ring.d * K) / 2, 0, TAU);
        for (let i = 0; i < n; i++) place(fill, dot, i * step, r);
        break;
      }

      case "rings": {
        // Larger hollow beads with a dot in the middle.
        const ringPath = new Path2D();
        ringPath.arc(0, 0, (ring.d * K) / 2, 0, TAU);
        const dot = new Path2D();
        dot.arc(0, 0, (ring.d * K) / 6, 0, TAU);
        for (let i = 0; i < n; i++) {
          place(stroke, ringPath, i * step, r);
          place(fill, dot, i * step, r);
        }
        break;
      }

      case "diamonds": {
        // Filled diamonds, with an hourglass of two triangles meeting point to point
        // across the band between each pair.
        const w = pitch * 0.5;
        const diamond = new Path2D();
        poly(diamond, [[0, -h / 2], [w / 2, 0], [0, h / 2], [-w / 2, 0]]);
        const bw = pitch * 0.42;
        const bowtie = new Path2D();
        poly(bowtie, [[-bw / 2, -h / 2], [bw / 2, -h / 2], [0, -0.2]]);
        poly(bowtie, [[-bw / 2, h / 2], [bw / 2, h / 2], [0, 0.2]]);
        for (let i = 0; i < n; i++) {
          place(fill, diamond, i * step, r);
          place(fill, bowtie, (i + 0.5) * step, r);
        }
        break;
      }

      case "teeth": {
        // Triangles standing on the inner edge, pointing outwards.
        const w = pitch * 0.78;
        const tri = new Path2D();
        poly(tri, [[-w / 2, h / 2], [0, -h / 2], [w / 2, h / 2]]);
        for (let i = 0; i < n; i++) place(fill, tri, i * step, r);
        break;
      }

      case "fern": {
        // A stem along the ring carrying runs of V-shaped leaf pairs, broken every so
        // often by a pair of eight-pointed star flowers.
        stroke.arc(0, 0, r, 0, TAU);
        const slots = 6; // per repeat: two stars, then four leaf pairs
        const slot = pitch / slots;
        const star = new Path2D();
        const sr = h * 0.24;
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI;
          star.moveTo(Math.cos(a) * sr, Math.sin(a) * sr);
          star.lineTo(-Math.cos(a) * sr, -Math.sin(a) * sr);
        }
        const centre = new Path2D();
        centre.arc(0, 0, sr * 0.3, 0, TAU);
        const leaves = new Path2D();
        const reach = slot * 0.75;
        const spread = h * 0.28;
        poly(leaves, [[-reach, -spread], [0, 0], [-reach, spread]], false);
        const tips = new Path2D();
        for (const side of [-1, 1]) {
          tips.ellipse(-reach * 0.85, side * spread * 0.9, slot * 0.28, h * 0.08, side * -0.55, 0, TAU);
        }
        for (let i = 0; i < n; i++) {
          for (let k = 0; k < slots; k++) {
            const a = (i * slots + k + 0.5) * (step / slots);
            if (k < 2) {
              place(stroke, star, a, r);
              place(fill, centre, a, r);
            } else {
              place(stroke, leaves, a, r);
              place(fill, tips, a, r);
            }
          }
        }
        break;
      }

      case "hollow": {
        // Outlined diamonds joined tip to tip, each with a dot inside.
        const w = pitch * 0.62;
        const shape = new Path2D();
        poly(shape, [[0, -h / 2], [w / 2, 0], [0, h / 2], [-w / 2, 0]]);
        shape.moveTo(w / 2, 0);
        shape.lineTo(pitch - w / 2, 0);
        const dot = new Path2D();
        dot.arc(0, 0, 0.45, 0, TAU);
        for (let i = 0; i < n; i++) {
          place(stroke, shape, i * step, r);
          place(fill, dot, i * step, r);
        }
        break;
      }

      case "lozenges": {
        // Long diamonds joined tip to tip, each with a smaller diamond and a star burst
        // inside, like the ornate bands of the mandala.
        const L = pitch;
        const shape = new Path2D();
        poly(shape, [[-L / 2, 0], [0, -h / 2], [L / 2, 0], [0, h / 2]]);
        poly(shape, [[-L * 0.26, 0], [0, -h * 0.26], [L * 0.26, 0], [0, h * 0.26]]);
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * TAU;
          // Rays from the centre out to the outer diamond's edge.
          const dx = Math.cos(a);
          const dy = Math.sin(a);
          const t = 1 / (Math.abs(dx) / (L / 2) + Math.abs(dy) / (h / 2));
          shape.moveTo(dx * t * 0.3, dy * t * 0.3);
          shape.lineTo(dx * t * 0.92, dy * t * 0.92);
        }
        for (let i = 0; i < n; i++) place(stroke, shape, i * step, r);
        width = 0.6;
        break;
      }

      case "ladder": {
        // Pairs of small blocks across the band, like rungs.
        const w = pitch * 0.5;
        const block = new Path2D();
        block.rect(-w / 2, -h / 2, w, h * 0.4);
        block.rect(-w / 2, h * 0.1, w, h * 0.4);
        for (let i = 0; i < n; i++) place(fill, block, i * step, r);
        break;
      }
    }

    // Neighbours turn opposite ways; small rings faster than large ones. Lines don't
    // visibly turn, so they stay put.
    const index = RINGS.indexOf(ring);
    const speed = ring.motif === "line" ? 0 : (index % 2 ? -1 : 1) * (22 / ring.r);
    return { ...ring, R: r, fill, stroke, width, speed };
  }

  const BUILT = RINGS.map(buildRing);

  /* ---------- drawing ---------- */

  // Brightness by radius in the artwork's units: full in the middle, fading outwards.
  const FADE = [[0, 0.9], [200, 0.9], [260, 0.64], [330, 0.32], [390, 0.15]];
  function brightness(r) {
    for (let i = 1; i < FADE.length; i++) {
      const [r0, a0] = FADE[i - 1];
      const [r1, a1] = FADE[i];
      if (r <= r1) return a0 + ((r - r0) / (r1 - r0)) * (a1 - a0);
    }
    return FADE[FADE.length - 1][1];
  }

  function rings(t) {
    // A soft pulse of light runs outwards once every eight seconds.
    const pulse = REF_CENTRE + ((t % 8) / 8) * 340;
    ctx.save();
    ctx.translate(CX, CY);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const ring of BUILT) {
      const glow = 0.3 * Math.exp(-((ring.r - pulse) ** 2) / (2 * 22 ** 2));
      const alpha = Math.min(1, brightness(ring.r) + glow);
      ctx.save();
      ctx.rotate((((ring.speed * t) / 60) % 1) * TAU); // turns per minute, wrapped
      ctx.fillStyle = `rgba(${SILVER}, ${alpha.toFixed(3)})`;
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = ring.width;
      ctx.fill(ring.fill);
      ctx.stroke(ring.stroke);
      ctx.restore();
    }
    ctx.restore();
  }

  function background() {
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, 360, 360);
    // A faint grey haze behind the bright middle rings.
    const haze = ctx.createRadialGradient(CX, CY, CENTRE_R, CX, CY, 230);
    haze.addColorStop(0, "rgba(70, 70, 76, 0.3)");
    haze.addColorStop(0.5, "rgba(40, 40, 44, 0.18)");
    haze.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, 360, 360);
  }

  function centre(now) {
    ctx.fillStyle = "#000000";
    ctx.beginPath();
    ctx.arc(CX, CY, CENTRE_R - 1.2, 0, TAU);
    ctx.fill();

    // Seconds: a ring of dim dots with the current second lit.
    const second = Number(now.seconds);
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * TAU;
      const lit = i === second;
      ctx.fillStyle = lit ? `rgba(${SILVER}, 1)` : `rgba(${SILVER}, ${i < second ? 0.38 : 0.14})`;
      ctx.beginPath();
      ctx.arc(CX + Math.sin(a) * 44, CY - Math.cos(a) * 44, lit ? 1.5 : 0.75, 0, TAU);
      ctx.fill();
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.shadowColor = "rgba(255, 255, 255, 0.35)";
    ctx.shadowBlur = 8;
    ctx.fillStyle = "#f2f2f4";
    ctx.font = `300 30px ${SANS}`;
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0.5px";
    ctx.fillText(`${now.hours}:${now.minutes}`, CX, CY + 7);
    ctx.shadowColor = "transparent";

    ctx.fillStyle = `rgba(${SILVER}, 0.7)`;
    ctx.font = `600 7.5px ${SANS}`;
    if ("letterSpacing" in ctx) ctx.letterSpacing = "2px";
    ctx.fillText(`${now.day.toUpperCase()} ${now.dd}`, CX + 1, CY + 22);
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  }

  function draw(context, now) {
    ctx = context;
    const t = now.time / 1000; // ring angles wrap to whole turns, so nothing jumps
    background();
    rings(t);
    centre(now);
  }

  return { id: "mandala", name: "Mandala", animated: true, draw };
})();
