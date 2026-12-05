// Starlit watch face: a boy hides a red flower behind his back for a girl on a park bench
// under the night sky. The pixel art stays as it is; small things on top bring it to life:
// stars twinkle, a shooting star crosses now and then, fireflies wander over the meadow,
// the little flowers in the grass glow and fade, the red flower pulses with sparkles,
// pixel hearts float up in the space between them, and both of them blink.
// Date and time sit in the empty sky at the top in a plain typeface.
// Positions come from starlit/build_layers.py (starlit/layers.json), in artwork pixels.
const StarlitFace = (() => {
  const SRC = 1024; // the artwork is 1024 px square
  const FACE = 360; // the shared face grid from script.js
  const K = FACE / SRC; // artwork pixels to face units
  const ART = 6; // one chunky art pixel is about 6 artwork pixels

  const C = {
    time: "#ffffff",
    date: "#e6d4ff",
    glow: "rgba(190, 150, 255, 0.55)",
    shadow: "rgba(8, 2, 24, 0.85)",
    star: "255, 248, 230",
    firefly: "255, 236, 140",
    fireflyCore: "#fff8c8",
    rose: "255, 60, 60",
    hearts: ["#ff6f9f", "#ff9fc4", "#ff4f7f"],
    fallback: "#1a0d3a",
  };
  const SANS = '"Segoe UI", "Helvetica Neue", Roboto, system-ui, sans-serif';

  function image(name) {
    const img = new Image();
    img.src = `starlit/${name}`;
    return img;
  }
  const IMG = {
    base: image("base.webp"), // source.webp with the lower trousers lifted to match the top
    girlLeft: image("blink-girl-left.png"),
    girlRight: image("blink-girl-right.png"),
    boy: image("blink-boy.png"),
  };
  const ready = (img) => img.complete && img.naturalWidth > 0;

  // STARS: [x, y, size in pixels]  FLOWERS: [x, y, size in pixels, colour]
  const STARS = [[690,22,2],[962,43,7],[856,132,11],[91,145,6],[157,148,8],[44,168,4],[969,186,7],[936,187,5],[236,266,12],[526,349,7],[572,379,3],[126,412,4],[530,422,6],[174,457,8]];
  const FLOWERS = [[441,751,21,"#cca28e"],[456,756,23,"#bfb36e"],[432,757,12,"#c3b568"],[219,765,51,"#d176b4"],[461,777,25,"#a067c4"],[164,782,40,"#d36fb7"],[453,785,36,"#a06bc6"],[98,790,95,"#cc71b8"],[248,793,34,"#cb9580"],[434,795,69,"#d96fae"],[49,805,46,"#db9198"],[229,806,15,"#d885b4"],[58,812,74,"#ab70d2"],[36,814,19,"#9265ba"],[108,813,14,"#ba7b7c"],[101,831,20,"#d080a8"],[173,836,141,"#ae6ddb"],[79,840,16,"#d5b48e"],[92,840,24,"#cbbf70"],[191,849,137,"#a86ad6"],[151,852,196,"#b46edc"],[74,852,107,"#e3c965"],[772,854,167,"#b56edf"],[476,865,54,"#dc8c9d"],[698,871,189,"#e074b1"],[997,868,59,"#6fb2d9"],[983,869,25,"#cf71b1"],[934,883,311,"#d169c6"],[984,876,41,"#76b9de"],[721,881,161,"#e06bb2"],[813,885,9,"#b5ab6b"],[980,888,21,"#9668b8"],[182,897,47,"#d0bd56"],[665,901,197,"#de70b0"],[901,899,17,"#bb6799"],[727,908,149,"#e487c1"],[588,904,21,"#9c743f"],[692,909,54,"#d4c458"],[594,909,6,"#986c38"],[588,911,6,"#a07943"],[800,918,145,"#eb86c8"],[626,917,22,"#cf9894"],[540,920,79,"#e09097"],[93,974,84,"#da8995"],[954,989,78,"#6ca9d2"],[21,995,33,"#c56c91"],[942,993,7,"#b66c9d"],[951,1002,22,"#72a4cb"],[49,1008,157,"#d671a5"],[122,1009,114,"#e287a5"],[110,1016,65,"#d1709b"],[879,1015,68,"#a569d0"]];
  const BLINK_GIRL = [[627,459],[664,463]];
  const BLINK_BOY = [380,388];

  const ROSE = { x: 262, y: 532 }; // the red flower he hides
  // Hearts rise through the gap between them, clear of both faces.
  const HEART_FROM = { x: 490, y: 540 };
  const HEART_TO = { x: 540, y: 330 };

  // A tiny deterministic random number, so a star or firefly behaves the same every frame.
  const rand = (n) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const snap = (v) => Math.round(v / ART) * ART;
  const wave = (t) => 0.5 + 0.5 * Math.sin(t); // 0..1

  // Extra faint stars scattered through the open sky, away from the boy's head.
  const DUST = [];
  for (let i = 0; DUST.length < 34 && i < 400; i++) {
    const x = rand(i * 3 + 1) * SRC;
    const y = 120 + rand(i * 3 + 2) * 300;
    if (x > 240 && x < 480 && y > 250) continue;
    if (x > 590 && y > 380) continue;
    DUST.push([snap(x), snap(y), rand(i * 3 + 3)]);
  }

  const HEART = [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."];

  let ctx;

  /* ---------- sky ---------- */

  function stars(t) {
    // Faint dust stars blink softly.
    for (const [x, y, r] of DUST) {
      const a = 0.15 + 0.6 * Math.max(0, Math.sin(t * (0.8 + r * 1.6) + r * 40));
      ctx.fillStyle = `rgba(${C.star}, ${a.toFixed(3)})`;
      ctx.fillRect(x, y, ART * 0.6, ART * 0.6);
    }

    // The painted stars flare into a little cross.
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    STARS.forEach(([x, y, size], i) => {
      const k = Math.pow(wave(t * (1.1 + rand(i) * 1.4) + i * 2.3), 3);
      const w = ART * 0.7;
      const arm = w * (1 + k * (size > 6 ? 2.2 : 1.2));
      ctx.fillStyle = `rgba(${C.star}, ${(0.2 + 0.5 * k).toFixed(3)})`;
      ctx.fillRect(x - w / 2, y - arm, w, arm * 2);
      ctx.fillRect(x - arm, y - w / 2, arm * 2, w);
    });
    ctx.restore();
  }

  function shootingStar(t) {
    const PERIOD = 9;
    const cycle = Math.floor(t / PERIOD);
    const p = (t % PERIOD) / 1.1; // the streak lasts 1.1 seconds
    if (p > 1) return;
    const x0 = 520 + rand(cycle) * 460;
    const y0 = 30 + rand(cycle + 7) * 140;
    const dx = -360;
    const dy = 170;
    const fade = Math.sin(p * Math.PI);
    for (let i = 0; i < 12; i++) {
      const q = p - i * 0.022;
      if (q < 0) break;
      const a = fade * (1 - i / 12);
      ctx.fillStyle = `rgba(${C.star}, ${a.toFixed(3)})`;
      const s = i === 0 ? ART * 1.2 : ART * 0.8;
      ctx.fillRect(snap(x0 + dx * q), snap(y0 + dy * q), s, s);
    }
  }

  /* ---------- meadow ---------- */

  function flowers(t) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    FLOWERS.forEach(([x, y, px, colour], i) => {
      const k = wave(t * (0.7 + rand(i + 50) * 0.9) + i * 1.7);
      const r = 8 + Math.sqrt(px) * 1.6;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, hexA(colour, 0.05 + 0.45 * k));
      g.addColorStop(1, hexA(colour, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    });
    ctx.restore();
  }

  function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a.toFixed(3)})`;
  }

  function fireflies(t) {
    ctx.save();
    for (let i = 0; i < 11; i++) {
      const s = 0.6 + rand(i + 200) * 0.8;
      const p = rand(i + 300) * Math.PI * 2;
      const bx = 60 + rand(i + 100) * 900;
      const by = 560 + rand(i + 150) * 360;
      const x = bx + Math.sin(t * 0.23 * s + p) * 80 + Math.sin(t * 0.61 + p * 2) * 26;
      const y = by + Math.sin(t * 0.19 * s + p * 3) * 50 + Math.cos(t * 0.73 + p) * 18;
      const k = Math.max(0, Math.sin(t * 1.6 * s + p * 5)); // each one glows and goes dark
      if (k < 0.02) continue;

      ctx.globalCompositeOperation = "lighter";
      const r = 26;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${C.firefly}, ${(0.55 * k).toFixed(3)})`);
      g.addColorStop(1, `rgba(${C.firefly}, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);

      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = Math.min(1, k * 1.4);
      ctx.fillStyle = C.fireflyCore;
      ctx.fillRect(snap(x) - ART / 2, snap(y) - ART / 2, ART, ART);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  /* ---------- the two of them ---------- */

  function rose(t) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const k = wave(t * 1.4);
    const r = 46 + k * 14;
    const g = ctx.createRadialGradient(ROSE.x, ROSE.y, 6, ROSE.x, ROSE.y, r);
    g.addColorStop(0, `rgba(${C.rose}, ${(0.18 + 0.22 * k).toFixed(3)})`);
    g.addColorStop(1, `rgba(${C.rose}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(ROSE.x - r, ROSE.y - r, r * 2, r * 2);

    // A few sparkles pop around the petals.
    for (let i = 0; i < 3; i++) {
      const slot = Math.floor(t * 1.5 + i * 0.33);
      const life = (t * 1.5 + i * 0.33) % 1;
      const a = Math.sin(life * Math.PI);
      const ang = rand(slot * 3 + i) * Math.PI * 2;
      const dist = 28 + rand(slot * 5 + i) * 22;
      const sx = snap(ROSE.x + Math.cos(ang) * dist);
      const sy = snap(ROSE.y + Math.sin(ang) * dist);
      ctx.fillStyle = `rgba(255, 230, 200, ${(a * 0.9).toFixed(3)})`;
      ctx.fillRect(sx - ART / 2, sy - ART * 1.5, ART, ART * 3);
      ctx.fillRect(sx - ART * 1.5, sy - ART / 2, ART * 3, ART);
    }
    ctx.restore();
  }

  function hearts(t) {
    const EVERY = 2.4; // a new heart every few seconds
    const LIFE = 5;
    for (let n = Math.floor(t / EVERY); n * EVERY > t - LIFE; n--) {
      const age = (t - n * EVERY) / LIFE; // 0..1
      if (age < 0 || age > 1) continue;
      const ease = 1 - Math.pow(1 - age, 2);
      const x = HEART_FROM.x + (HEART_TO.x - HEART_FROM.x) * ease + Math.sin(age * 9 + n) * 14;
      const y = HEART_FROM.y + (HEART_TO.y - HEART_FROM.y) * ease - age * 40;
      const a = Math.min(1, age * 5) * Math.min(1, (1 - age) * 3);
      const cell = rand(n + 900) > 0.6 ? 4 : 3;
      ctx.globalAlpha = a * 0.95;
      ctx.fillStyle = C.hearts[((n % 3) + 3) % 3];
      const left = snap(x) - (HEART[0].length * cell) / 2;
      const top = snap(y);
      HEART.forEach((row, r) => {
        for (let c = 0; c < row.length; c++) {
          if (row[c] === "X") ctx.fillRect(left + c * cell, top + r * cell, cell, cell);
        }
      });
      // A small highlight on the top left of the heart.
      ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
      ctx.fillRect(left + cell, top + cell, cell, cell);
    }
    ctx.globalAlpha = 1;
  }

  // Returns true while a blink is showing. Every few seconds, sometimes a double blink.
  function blinking(t, period, offset) {
    const cycle = Math.floor((t + offset) / period);
    const phase = (t + offset) % period;
    if (phase < 0.14) return true;
    return rand(cycle + offset) > 0.65 && phase > 0.3 && phase < 0.44;
  }

  function blinks(t) {
    if (blinking(t, 4.3, 0) && ready(IMG.girlLeft) && ready(IMG.girlRight)) {
      ctx.drawImage(IMG.girlLeft, BLINK_GIRL[0][0], BLINK_GIRL[0][1]);
      ctx.drawImage(IMG.girlRight, BLINK_GIRL[1][0], BLINK_GIRL[1][1]);
    }
    if (blinking(t, 5.1, 1.9) && ready(IMG.boy)) {
      ctx.drawImage(IMG.boy, BLINK_BOY[0], BLINK_BOY[1]);
    }
  }

  /* ---------- date and time ---------- */

  // Baselines in face units: high in the sky, well clear of the boy's hair.
  const DATE_Y = 28;
  const TIME_Y = 75;

  function readout(now) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";

    // Date, small and spaced out, above the time.
    ctx.font = `600 13px ${SANS}`;
    if ("letterSpacing" in ctx) ctx.letterSpacing = "2.5px";
    const date = `${now.day.toUpperCase()}  ${now.dd} ${now.month.toUpperCase()}`;
    ctx.shadowColor = C.shadow;
    ctx.shadowBlur = 6;
    ctx.fillStyle = C.date;
    ctx.fillText(date, 180, DATE_Y);

    // Time, large, with a soft violet glow behind it.
    if ("letterSpacing" in ctx) ctx.letterSpacing = "1px";
    ctx.font = `300 52px ${SANS}`;
    const time = `${now.hours}:${now.minutes}`;
    ctx.shadowColor = C.glow;
    ctx.shadowBlur = 16;
    ctx.fillStyle = C.time;
    ctx.fillText(time, 180, TIME_Y);
    ctx.shadowColor = C.shadow;
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 1;
    ctx.fillText(time, 180, TIME_Y);
    ctx.restore();
  }

  function draw(context, now) {
    ctx = context;
    const t = now.time / 1000;

    if (!ready(IMG.base)) {
      ctx.fillStyle = C.fallback;
      ctx.fillRect(0, 0, FACE, FACE);
      readout(now);
      return;
    }

    ctx.save();
    ctx.scale(K, K);
    // Keep pixels crisp on the large watch; smooth them when shrinking for the small cards.
    ctx.imageSmoothingEnabled = ctx.getTransform().a < 1;
    ctx.drawImage(IMG.base, 0, 0);
    stars(t);
    shootingStar(t);
    flowers(t);
    rose(t);
    blinks(t);
    hearts(t);
    fireflies(t);
    ctx.restore();

    readout(now);
  }

  return { id: "starlit", name: "Starlit", animated: true, draw };
})();
