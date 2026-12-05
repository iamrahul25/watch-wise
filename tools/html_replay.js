// Draws shapes from tools/html_vector.py the way the watch will, on a 450 px canvas.
// Used by tools/compare_vectors.py to check the shapes against the prototype's own drawing.
function REPLAY(ctx, shapes, row) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const FONTS = {
    mono: "400 %spx Consolas", monob: "800 %spx Consolas", sans300: "300 %spx Roboto", sans400: "400 %spx Roboto",
    sans500: "500 %spx Roboto", sans600: "600 %spx Roboto", sans700: "700 %spx Roboto", sans800: "800 %spx Roboto",
    serifb: "700 %spx Georgia", serifi: "italic 400 %spx Georgia", serifbi: "italic 700 %spx Georgia",
  };
  const rgba = (c) => `rgba(${c[0]},${c[1]},${c[2]},${c[3]})`;
  const style = (p) => {
    if (p.c) return rgba(p.c);
    let g;
    if (p.lin) g = ctx.createLinearGradient(...p.lin);
    else if (p.rad) g = ctx.createRadialGradient(p.rad[0], p.rad[1], 0, p.rad[0], p.rad[1], Math.max(p.rad[2], 0.01));
    else g = ctx.createConicGradient(p.sweep[2] * Math.PI / 180, p.sweep[0], p.sweep[1]);
    for (const [pos, c] of p.stops) g.addColorStop(Math.min(1, Math.max(0, pos)), rgba(c));
    return g;
  };
  for (const s of shapes) {
    ctx.save();
    ctx.fillStyle = ctx.strokeStyle = style(s.p || { c: [128, 128, 128, 1] });
    if (s.k === "rect") ctx.fillRect(s.x, s.y, s.w, s.h);
    else if (s.k === "rrect") { ctx.beginPath(); ctx.roundRect(s.x, s.y, s.w, s.h, s.r); ctx.fill(); }
    else if (s.k === "oval") { ctx.beginPath(); ctx.ellipse(s.x + s.w / 2, s.y + s.h / 2, s.w / 2, s.h / 2, 0, 0, 2 * Math.PI); ctx.fill(); }
    else if (s.k === "line" || s.k === "arc") {
      ctx.lineWidth = s.t;
      ctx.lineCap = s.cap.toLowerCase();
      if (s.dash) ctx.setLineDash(s.dash);
      ctx.beginPath();
      if (s.k === "line") { ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); }
      else {
        const a0 = (s.a0 - 90) * Math.PI / 180;
        ctx.ellipse(s.cx, s.cy, s.w / 2, s.h / 2, 0, a0, a0 + s.sweep * Math.PI / 180);
      }
      ctx.stroke();
    } else if (s.k === "spans") {
      for (const r of s.rows) {
        for (let i = 1; i < r.length; i += 2) ctx.fillRect(r[i], r[0] * row, r[i + 1] - r[i], row);
      }
    } else if (s.k === "bars") {
      for (const b of s.boxes) ctx.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
    } else if (s.k === "text") {
      ctx.font = FONTS[s.font].replace("%s", s.size);
      ctx.textAlign = s.align === "center" ? "center" : s.align === "end" ? "right" : "left";
      if (s.spacing) ctx.letterSpacing = s.spacing * s.size + "px";
      ctx.translate(s.x, s.base);
      if (s.angle) ctx.rotate(s.angle * Math.PI / 180);
      ctx.fillText(s.s, 0, 0);
    } else if (s.k === "img") {
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = "#808080";
      ctx.fillRect(s.x, s.y, s.w, s.h);
    }
    ctx.restore();
  }
}
