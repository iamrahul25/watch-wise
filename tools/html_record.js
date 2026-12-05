// Records what the prototypes draw, as shapes instead of pixels (read by tools/html_vector.py).
//
// Every 2D context keeps a list of operations in its own canvas's pixel space: fills and
// strokes (paths flattened to polylines, plus the original commands when there are only a
// few, so circles and rectangles can stay circles and rectangles), text, pictures, other
// canvases drawn into it, and clip regions. Styles are kept as colours or gradient
// descriptions; transforms, alpha, shadows and composite modes go with each operation.
(() => {
  const P = CanvasRenderingContext2D.prototype;
  const NATIVE = {};
  for (const k of Object.getOwnPropertyNames(P)) {
    const d = Object.getOwnPropertyDescriptor(P, k);
    if (d && typeof d.value === "function") NATIVE[k] = d.value;
  }
  const norm = document.createElement("canvas").getContext("2d");
  const colour = (s) => { norm.fillStyle = "#000"; norm.fillStyle = s; return norm.fillStyle; };
  const mat = (ctx) => { const t = NATIVE.getTransform.call(ctx); return [t.a, t.b, t.c, t.d, t.e, t.f]; };
  let nextId = 1;
  const SNAPS = {};
  window.REC_SNAPS = SNAPS;

  function rec(ctx) {
    let r = ctx.__rec;
    if (!r) {
      r = ctx.__rec = { id: nextId++, gen: 0, ops: [], clips: [], clip: -1, stack: [], path: [] };
      ctx.canvas.__rec = r;
    }
    return r;
  }
  window.REC_OF = (ctx) => rec(ctx);

  // A new size empties a canvas.
  for (const prop of ["width", "height"]) {
    const d = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, prop);
    Object.defineProperty(HTMLCanvasElement.prototype, prop, {
      get() { return d.get.call(this); },
      set(v) {
        d.set.call(this, v);
        const r = this.__rec;
        if (r) { r.gen++; r.ops = []; r.clips = []; r.clip = -1; r.stack = []; r.path = []; }
      },
      configurable: true,
    });
  }

  // ---- gradients
  for (const kind of ["createLinearGradient", "createRadialGradient", "createConicGradient"]) {
    P[kind] = function (...a) {
      const g = NATIVE[kind].apply(this, a);
      g.__g = { t: kind.slice(6, -8).toLowerCase(), a, stops: [] };
      return g;
    };
  }
  const nativeStop = CanvasGradient.prototype.addColorStop;
  CanvasGradient.prototype.addColorStop = function (pos, c) {
    nativeStop.call(this, pos, c);
    if (this.__g) this.__g.stops.push([pos, colour(c)]);
  };

  function paintOf(style) {
    if (typeof style === "string") return { c: colour(style) };
    if (style && style.__g) return { g: style.__g };
    return { c: "#808080" };
  }

  // ---- paths: commands, each with the transform it was made under (null for Path2D)
  const PATH_CMDS = ["moveTo", "lineTo", "bezierCurveTo", "quadraticCurveTo", "arc", "arcTo", "ellipse", "rect",
                     "roundRect", "closePath"];
  for (const c of PATH_CMDS) {
    P[c] = function (...a) {
      rec(this).path.push({ c, a: a.map((v) => (typeof v === "object" ? JSON.parse(JSON.stringify(v)) : v)), m: mat(this) });
      return NATIVE[c].apply(this, a);
    };
  }
  P.beginPath = function () { rec(this).path = []; return NATIVE.beginPath.call(this); };

  const NP2 = window.Path2D;
  const P2 = NP2.prototype;
  const NP2M = {};
  for (const c of [...PATH_CMDS, "addPath"]) NP2M[c] = P2[c];
  for (const c of PATH_CMDS) {
    P2[c] = function (...a) {
      (this.__cmds || (this.__cmds = [])).push({ c, a: a.map((v) => (typeof v === "object" ? JSON.parse(JSON.stringify(v)) : v)), m: null });
      return NP2M[c].apply(this, a);
    };
  }
  P2.addPath = function (p, t) {
    const m = t ? [t.a, t.b, t.c, t.d, t.e, t.f] : null;
    for (const cmd of p.__cmds || []) (this.__cmds || (this.__cmds = [])).push({ ...cmd, m: m || cmd.m });
    return NP2M.addPath.call(this, p, t);
  };
  window.Path2D = function (arg) {
    const p = arg === undefined ? new NP2() : new NP2(arg);
    p.__cmds = [];
    if (typeof arg === "string") p.__cmds = svgPath(arg);
    else if (arg && arg.__cmds) p.__cmds = arg.__cmds.slice();
    return p;
  };
  window.Path2D.prototype = P2;

  // SVG path data -> commands.
  function svgPath(d) {
    const toks = d.match(/[a-df-z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi) || [];
    const out = [];
    let i = 0, cmd = "", x = 0, y = 0, sx = 0, sy = 0, cx = 0, cy = 0, qx = 0, qy = 0, prev = "";
    const num = () => parseFloat(toks[i++]);
    const push = (c, a) => out.push({ c, a, m: null });
    while (i < toks.length) {
      if (/[a-z]/i.test(toks[i])) cmd = toks[i++];
      const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase();
      const ox = rel ? x : 0, oy = rel ? y : 0;
      if (C === "M") {
        x = ox + num(); y = oy + num(); sx = x; sy = y; push("moveTo", [x, y]);
        cmd = rel ? "l" : "L";
      } else if (C === "L") { x = ox + num(); y = oy + num(); push("lineTo", [x, y]); }
      else if (C === "H") { x = ox + num(); push("lineTo", [x, y]); }
      else if (C === "V") { y = (rel ? y : 0) + num(); push("lineTo", [x, y]); }
      else if (C === "C") {
        const a = [ox + num(), oy + num(), ox + num(), oy + num(), ox + num(), oy + num()];
        push("bezierCurveTo", a); cx = a[2]; cy = a[3]; x = a[4]; y = a[5];
      } else if (C === "S") {
        const r1 = /[CS]/i.test(prev) ? [2 * x - cx, 2 * y - cy] : [x, y];
        const a = [...r1, ox + num(), oy + num(), ox + num(), oy + num()];
        push("bezierCurveTo", a); cx = a[2]; cy = a[3]; x = a[4]; y = a[5];
      } else if (C === "Q") {
        const a = [ox + num(), oy + num(), ox + num(), oy + num()];
        push("quadraticCurveTo", a); qx = a[0]; qy = a[1]; x = a[2]; y = a[3];
      } else if (C === "T") {
        const c1 = /[QT]/i.test(prev) ? [2 * x - qx, 2 * y - qy] : [x, y];
        const a = [...c1, ox + num(), oy + num()];
        push("quadraticCurveTo", a); qx = a[0]; qy = a[1]; x = a[2]; y = a[3];
      } else if (C === "A") {
        const rx = num(), ry = num(), rot = num(), large = num(), sweep = num();
        const ex = ox + num(), ey = oy + num();
        for (const b of arcToBeziers(x, y, rx, ry, rot, large, sweep, ex, ey)) push("bezierCurveTo", b);
        x = ex; y = ey;
      } else if (C === "Z") {
        push("closePath", []); x = sx; y = sy;
      } else { i++; }
      prev = C;
    }
    return out;
  }

  function arcToBeziers(x1, y1, rx, ry, rotDeg, large, sweep, x2, y2) {
    if (!rx || !ry) return [[x1, y1, x2, y2, x2, y2]];
    const phi = rotDeg * Math.PI / 180, cos = Math.cos(phi), sin = Math.sin(phi);
    const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
    const x1p = cos * dx + sin * dy, y1p = -sin * dx + cos * dy;
    rx = Math.abs(rx); ry = Math.abs(ry);
    const lam = x1p * x1p / (rx * rx) + y1p * y1p / (ry * ry);
    if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
    let co = Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p) /
                                   (rx * rx * y1p * y1p + ry * ry * x1p * x1p)));
    if (large === sweep) co = -co;
    const cxp = co * rx * y1p / ry, cyp = -co * ry * x1p / rx;
    const cx = cos * cxp - sin * cyp + (x1 + x2) / 2, cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
    const ang = (ux, uy, vx, vy) => {
      const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
      return a;
    };
    const t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
    let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
    if (!sweep && dt > 0) dt -= 2 * Math.PI;
    if (sweep && dt < 0) dt += 2 * Math.PI;
    const n = Math.ceil(Math.abs(dt) / (Math.PI / 2)), step = dt / n, k = 4 / 3 * Math.tan(step / 4);
    const pt = (t) => [cx + rx * Math.cos(t) * cos - ry * Math.sin(t) * sin, cy + rx * Math.cos(t) * sin + ry * Math.sin(t) * cos];
    const dpt = (t) => [-rx * Math.sin(t) * cos - ry * Math.cos(t) * sin, -rx * Math.sin(t) * sin + ry * Math.cos(t) * cos];
    const out = [];
    for (let j = 0; j < n; j++) {
      const a = t1 + j * step, b = a + step, p0 = pt(a), p1 = pt(b), d0 = dpt(a), d1 = dpt(b);
      out.push([p0[0] + k * d0[0], p0[1] + k * d0[1], p1[0] - k * d1[0], p1[1] - k * d1[1], p1[0], p1[1]]);
    }
    return out;
  }

  // ---- flattening to polylines in canvas pixels
  const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const scaleOf = (m) => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;

  function sweepOf(a0, a1, ccw) {
    const T = 2 * Math.PI;
    if (!ccw) { if (a1 - a0 >= T) return T; let d = (a1 - a0) % T; if (d < 0) d += T; return d; }
    if (a0 - a1 >= T) return -T;
    let d = (a1 - a0) % T; if (d > 0) d -= T; return d;
  }

  function flatten(cmds, fallback) {
    const subs = [];
    let cur = null, ux = 0, uy = 0; // current point, user space of its command
    const start = (p) => { cur = { pts: [p[0], p[1]], closed: false }; subs.push(cur); };
    const to = (p) => { if (!cur) start(p); else cur.pts.push(p[0], p[1]); };
    for (const { c, a, m: m0 } of cmds) {
      const m = m0 || fallback, s = scaleOf(m);
      if (c === "moveTo") { start(apply(m, a[0], a[1])); ux = a[0]; uy = a[1]; }
      else if (c === "lineTo") { to(apply(m, a[0], a[1])); ux = a[0]; uy = a[1]; }
      else if (c === "closePath") {
        if (cur) { cur.closed = true; const p = [cur.pts[0], cur.pts[1]]; cur = null; start(p); cur.ghost = true; }
      } else if (c === "quadraticCurveTo" || c === "bezierCurveTo") {
        if (!cur) start(apply(m, ux, uy));
        let pts;
        if (c === "quadraticCurveTo") {  // as the equivalent cubic
          const [qx, qy, ex, ey] = a;
          pts = [ux, uy, ux + 2 / 3 * (qx - ux), uy + 2 / 3 * (qy - uy), ex + 2 / 3 * (qx - ex),
                 ey + 2 / 3 * (qy - ey), ex, ey];
        } else {
          pts = [ux, uy, ...a];
        }
        const len = Math.hypot(pts[2] - pts[0], pts[3] - pts[1]) + Math.hypot(pts[4] - pts[2], pts[5] - pts[3]) +
                    Math.hypot(pts[6] - pts[4], pts[7] - pts[5]);
        const n = Math.max(4, Math.min(64, Math.ceil(len * s / 4)));
        for (let k = 1; k <= n; k++) {
          const t = k / n, u = 1 - t;
          const x = u * u * u * pts[0] + 3 * u * u * t * pts[2] + 3 * u * t * t * pts[4] + t * t * t * pts[6];
          const y = u * u * u * pts[1] + 3 * u * u * t * pts[3] + 3 * u * t * t * pts[5] + t * t * t * pts[7];
          to(apply(m, x, y));
        }
        ux = pts[6]; uy = pts[7];
      } else if (c === "arc" || c === "ellipse") {
        const [x, y] = a;
        const rx = a[2], ry = c === "arc" ? a[2] : a[3], rot = c === "arc" ? 0 : a[4];
        const a0 = c === "arc" ? a[3] : a[5], a1 = c === "arc" ? a[4] : a[6], ccw = c === "arc" ? a[5] : a[7];
        const sw = sweepOf(a0, a1, !!ccw);
        const n = Math.max(6, Math.min(180, Math.ceil(Math.abs(sw) * Math.max(rx, ry) * s / 3.5)));
        const cr = Math.cos(rot), sr = Math.sin(rot);
        for (let k = 0; k <= n; k++) {
          const t = a0 + sw * k / n, ex = rx * Math.cos(t), ey = ry * Math.sin(t);
          const p = apply(m, x + ex * cr - ey * sr, y + ex * sr + ey * cr);
          if (k === 0 && (!cur || cur.ghost && cur.pts.length === 2)) { if (cur && cur.ghost) subs.pop(); start(p); }
          else to(p);
          if (k === n) { ux = x + ex * cr - ey * sr; uy = y + ex * sr + ey * cr; }
        }
      } else if (c === "arcTo") { to(apply(m, a[0], a[1])); ux = a[0]; uy = a[1]; }
      else if (c === "rect" || c === "roundRect") {
        const [x, y, w, h] = a;
        let r = c === "roundRect" ? a[4] : 0;
        if (Array.isArray(r)) r = r[0];
        if (typeof r === "object" && r) r = r.x || 0;
        r = Math.min(Math.abs(r || 0), Math.abs(w) / 2, Math.abs(h) / 2);
        if (cur && cur.ghost && cur.pts.length === 2) subs.pop();
        const pts = [];
        if (!r) pts.push([x, y], [x + w, y], [x + w, y + h], [x, y + h]);
        else {
          const sx = Math.sign(w) || 1, sy = Math.sign(h) || 1;
          const corners = [[x + w - sx * r, y + sy * r, -Math.PI / 2], [x + w - sx * r, y + h - sy * r, 0],
                           [x + sx * r, y + h - sy * r, Math.PI / 2], [x + sx * r, y + sy * r, Math.PI]];
          const n = Math.max(3, Math.min(24, Math.ceil(r * s / 2)));
          for (const [cx, cy, a0] of corners) {
            for (let k = 0; k <= n; k++) {
              const t = a0 + Math.PI / 2 * k / n;
              pts.push([cx + r * Math.cos(t) * sx, cy + r * Math.sin(t) * sy]);
            }
          }
        }
        cur = null;
        start(apply(m, ...pts[0]));
        for (const p of pts.slice(1)) to(apply(m, ...p));
        cur.closed = true;
        cur = null;
        start(apply(m, x, y));
        cur.ghost = true;
        ux = x; uy = y;
      }
    }
    return subs.filter((sp) => sp.pts.length >= 4 || sp.closed && sp.pts.length >= 2)
      .map((sp) => ({ pts: sp.pts.map((v) => Math.round(v * 1000) / 1000), closed: sp.closed }));
  }

  function shadow(ctx) {
    const b = ctx.shadowBlur, x = ctx.shadowOffsetX, y = ctx.shadowOffsetY;
    if (!b && !x && !y) return null;
    const c = colour(ctx.shadowColor);
    if (/rgba\([^)]*,\s*0\)$/.test(c)) return null;
    return { b, x, y, c };
  }

  function base(ctx, t) {
    const r = rec(ctx);
    return { t, a: ctx.globalAlpha, comp: ctx.globalCompositeOperation, clip: r.clip, sh: shadow(ctx), m: mat(ctx) };
  }

  function pathOp(ctx, t, path, rule) {
    const r = rec(ctx), m = mat(ctx);
    const cmds = path ? (path.__cmds || []) : r.path;
    const op = base(ctx, t);
    op.subs = flatten(cmds, m);
    if (cmds.length <= 3) op.cmds = cmds.map((c) => ({ ...c, m: c.m || m }));
    op.rule = rule || "nonzero";
    return op;
  }

  P.fill = function (a, b) {
    const path = a instanceof NP2 ? a : null, rule = typeof a === "string" ? a : b;
    const op = pathOp(this, "fill", path, rule);
    op.p = paintOf(this.fillStyle);
    rec(this).ops.push(op);
    return NATIVE.fill.apply(this, arguments);
  };

  function strokeStyle(ctx, op) {
    op.p = paintOf(ctx.strokeStyle);
    op.w = ctx.lineWidth;
    op.cap = ctx.lineCap;
    op.join = ctx.lineJoin;
    const dash = ctx.getLineDash();
    if (dash.length) { op.dash = dash; op.dashOff = ctx.lineDashOffset; }
  }

  P.stroke = function (a) {
    const op = pathOp(this, "stroke", a instanceof NP2 ? a : null);
    strokeStyle(this, op);
    rec(this).ops.push(op);
    return NATIVE.stroke.apply(this, arguments);
  };

  function rectOp(ctx, t, x, y, w, h) {
    const m = mat(ctx), cmds = [{ c: "rect", a: [x, y, w, h], m }];
    const op = base(ctx, t);
    op.subs = flatten(cmds, m);
    op.cmds = cmds;
    op.rule = "nonzero";
    return op;
  }

  P.fillRect = function (x, y, w, h) {
    const op = rectOp(this, "fill", x, y, w, h);
    op.p = paintOf(this.fillStyle);
    rec(this).ops.push(op);
    return NATIVE.fillRect.apply(this, arguments);
  };
  P.strokeRect = function (x, y, w, h) {
    const op = rectOp(this, "stroke", x, y, w, h);
    strokeStyle(this, op);
    rec(this).ops.push(op);
    return NATIVE.strokeRect.apply(this, arguments);
  };
  P.clearRect = function (x, y, w, h) {
    const op = rectOp(this, "clear", x, y, w, h);
    rec(this).ops.push(op);
    return NATIVE.clearRect.apply(this, arguments);
  };

  P.clip = function (a, b) {
    const r = rec(this), path = a instanceof NP2 ? a : null, rule = (typeof a === "string" ? a : b) || "nonzero";
    const subs = flatten(path ? (path.__cmds || []) : r.path, mat(this));
    r.clips.push({ subs, rule, parent: r.clip });
    r.clip = r.clips.length - 1;
    return NATIVE.clip.apply(this, arguments);
  };
  P.save = function () { const r = rec(this); r.stack.push(r.clip); return NATIVE.save.call(this); };
  P.restore = function () {
    const r = rec(this);
    if (r.stack.length) r.clip = r.stack.pop();
    return NATIVE.restore.call(this);
  };

  // Text, with the alphabetic baseline it lands on whatever textBaseline says.
  function textOp(ctx, s, x, y, style) {
    s = String(s);
    const now = NATIVE.measureText.call(ctx, s), keep = ctx.textBaseline;
    ctx.textBaseline = "alphabetic";
    const flat = NATIVE.measureText.call(ctx, s);
    ctx.textBaseline = keep;
    const op = base(ctx, "text");
    Object.assign(op, { s, x, y, base: y + now.actualBoundingBoxDescent - flat.actualBoundingBoxDescent,
                        font: ctx.font, align: ctx.textAlign, width: now.width,
                        spacing: parseFloat(ctx.letterSpacing) || 0, p: paintOf(style) });
    rec(ctx).ops.push(op);
    return op;
  }
  P.fillText = function (s, x, y, ...rest) {
    textOp(this, s, x, y, this.fillStyle);
    return NATIVE.fillText.call(this, s, x, y, ...rest);
  };
  P.strokeText = function (s, x, y, ...rest) {
    textOp(this, s, x, y, this.strokeStyle).outline = this.lineWidth;
    return NATIVE.strokeText.call(this, s, x, y, ...rest);
  };

  // Pictures and other canvases.
  P.drawImage = function (img, ...a) {
    let sx = 0, sy = 0, sw, sh, dx, dy, dw, dh;
    const nw = img.naturalWidth || img.width, nh = img.naturalHeight || img.height;
    if (a.length === 2) { [dx, dy] = a; sw = dw = nw; sh = dh = nh; }
    else if (a.length === 4) { [dx, dy, dw, dh] = a; sw = nw; sh = nh; }
    else { [sx, sy, sw, sh, dx, dy, dw, dh] = a; }
    const op = base(this, "image");
    Object.assign(op, { s: [sx, sy, sw, sh], d: [dx, dy, dw, dh], nw, nh });
    if (img instanceof HTMLCanvasElement) {
      const r = img.__rec;
      if (r) {
        const key = `${r.id}:${r.gen}:${r.ops.length}:${r.clips.length}`;
        if (!SNAPS[key]) SNAPS[key] = { ops: r.ops.slice(), clips: r.clips.slice(), w: img.width, h: img.height };
        op.snap = key;
      }
    } else if (img.src) {
      op.url = new URL(img.src).pathname;
    }
    rec(this).ops.push(op);
    return NATIVE.drawImage.call(this, img, ...a);
  };

  P.putImageData = function (data, dx, dy) {
    const bytes = data.data;
    let bin = "";
    for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    rec(this).ops.push({ t: "pixels", x: dx, y: dy, w: data.width, h: data.height, b64: btoa(bin) });
    return NATIVE.putImageData.apply(this, arguments);
  };
})();
