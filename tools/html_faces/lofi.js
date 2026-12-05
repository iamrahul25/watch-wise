// Lofi watch face: a couple on a bench sharing earphones and coffee, looking over the city at dusk.
// The pixel art is split into layers by lofi/build_layers.py so parts of it can move:
// clouds drift behind the couple, stars twinkle, a shooting star crosses now and then,
// city windows switch off and on, both heads nod to the music, steam rises from the cups,
// and music notes float up from the earphones. Date and time sit in the sky in a pixel font sized
// to the art; heart rate sits on his hoodie, and steps with a step-goal bar at the foot of the dial.
const LofiFace = (() => {
  const SRC = 1024; // the artwork is 1024 px square
  const FACE = 360; // the shared face grid from script.js
  const K = FACE / SRC; // artwork pixels to face units
  const ART = 4; // one chunky art pixel is about 4 artwork pixels

  const C = {
    ink: "#1d0a38", // outline around all text
    drop: "#0c0320", // hard drop shadow under the outline (opaque, so overlaps stay even)
    timeTop: "#ffffff",
    timeLow: "#ffd9ef", // lower half of the digits, a soft pink shade
    colon: "#ff8fc8",
    day: "#ff9fd0",
    text: "#fff2f9",
    heart: "#ff5c9a",
    heartBeat: "#ff86b6", // brighter, on the beat
    steps: "#ffc565", // the warm colour of the city windows
    track: "rgba(255, 242, 249, 0.25)",
    star: "255, 246, 255",
    steam: "255, 238, 248",
    notes: ["#ffe3f3", "#ffc2e6", "#e2ccff"],
    fallback: "#5b3a9e",
  };

  function image(name) {
    const img = new Image();
    img.src = `lofi/${name}`;
    return img;
  }
  const IMG = {
    base: image("base.jpg"),
    clouds: image("clouds.png"),
    fore: image("fore.png"),
    boy: image("boy.png"),
    girl: image("girl.png"),
  };
  const ready = (img) => img.complete && img.naturalWidth > 0;

  // Layer data from lofi/layers.json, in artwork pixels.
  // CLOUDS: [x, y, w, h]  STARS: [x, y, size]  WINDOWS: [x, y, w, h, unlit colour]
  const CLOUDS = [[801,114,223,112],[0,146,338,140],[613,237,411,174],[0,293,226,90],[248,317,70,30],[304,348,50,23],[926,417,74,40],[817,453,130,53]];
  const STARS = [[367,24,21],[119,34,17],[878,46,26],[792,54,21],[56,60,21],[231,60,21],[565,61,24],[154,62,32],[953,74,21],[762,105,34],[954,108,22],[145,109,29],[400,112,21],[889,112,21],[261,119,24],[977,151,21],[606,154,19],[292,198,24],[300,234,16],[219,236,16],[930,241,18],[547,246,21],[583,246,16],[531,260,24],[90,261,5],[367,263,20],[955,264,36],[669,267,74],[600,270,26],[477,271,19],[580,278,12],[559,284,62],[1002,281,8],[975,286,5],[959,293,30],[973,291,5],[966,293,8],[998,293,9],[943,295,5],[992,295,12],[1014,295,5],[1008,296,8],[211,298,21],[270,298,26],[148,300,24],[434,303,59],[987,299,5],[992,300,5],[1008,300,8],[1,308,24],[772,304,8],[1014,304,8],[21,305,5],[1016,308,8],[24,310,5],[198,318,30],[36,318,5],[595,319,13],[629,319,5],[712,322,11],[271,330,31],[682,334,5],[603,338,35],[205,338,10],[880,342,14],[34,348,14],[688,352,36],[630,352,14],[627,354,8],[557,357,5],[593,358,17],[692,358,5],[283,359,5],[288,359,5],[600,359,8],[897,360,10],[561,360,10],[282,363,8],[293,366,33],[673,365,13],[324,365,5],[328,365,5],[618,366,8],[784,367,10],[352,367,5],[480,367,5],[534,367,13],[630,368,12],[499,368,5],[625,368,13],[620,369,5],[340,370,5],[438,374,8],[1015,390,5],[1007,391,5],[983,393,5],[992,395,13],[1010,394,8],[1015,394,8],[7,396,10],[36,396,10],[114,395,5],[1022,396,7],[80,397,5],[997,397,5],[1012,397,5],[949,398,8],[991,400,13],[1016,398,5],[113,400,10],[963,399,5],[999,399,5],[72,400,8],[76,400,5],[851,403,14],[848,406,8],[859,406,14],[863,408,9],[898,422,8],[962,422,5],[895,423,5],[693,429,5]];
  const WINDOWS = [[613,514,5,7,"#2b050e"],[690,514,15,5,"#260616"],[349,515,4,5,"#451631"],[686,515,4,6,"#140614"],[516,518,7,6,"#371027"],[496,532,5,9,"#2a0e21"],[472,534,11,7,"#321526"],[117,600,6,4,"#502c77"],[889,617,5,5,"#472b6f"],[986,621,5,4,"#492568"],[867,639,5,7,"#492b69"],[933,643,6,7,"#49296a"],[927,644,5,5,"#492563"],[150,645,7,10,"#44234e"],[108,647,6,8,"#32163b"],[116,647,7,8,"#3b193f"],[127,647,7,8,"#422145"],[137,647,6,8,"#4e2648"],[193,647,4,4,"#422561"],[108,656,6,7,"#301842"],[127,656,6,7,"#3b1d45"],[117,657,5,6,"#3a1943"],[137,657,6,5,"#442149"],[228,663,7,8,"#482762"],[888,663,5,7,"#382155"],[897,663,6,7,"#3b2253"],[907,663,7,7,"#392155"],[217,664,5,6,"#392560"],[799,668,7,7,"#3b235e"],[826,672,11,8,"#492759"],[999,679,12,14,"#56223d"],[1013,679,9,13,"#4b1e3f"],[987,680,10,12,"#4c203b"],[113,682,10,7,"#4a2146"],[126,682,10,7,"#491f46"],[139,682,7,7,"#501f4d"],[156,686,7,6,"#471e4c"],[165,686,7,6,"#451d4b"],[185,686,5,4,"#442359"],[201,687,4,5,"#48255c"],[113,688,10,8,"#481e48"],[126,688,10,8,"#4b204a"],[139,688,7,8,"#54264e"],[861,688,6,3,"#462254"],[908,688,7,6,"#46265f"],[859,689,9,7,"#402054"],[166,692,6,6,"#522555"],[991,692,5,5,"#592342"],[999,692,12,5,"#562342"],[156,693,7,5,"#512652"],[184,693,8,5,"#40245a"],[987,693,4,4,"#431b45"],[1013,693,5,4,"#552345"],[807,697,5,5,"#362259"],[26,707,5,5,"#572242"],[32,707,8,4,"#662544"],[106,712,9,9,"#4d234f"],[987,742,11,13,"#3e1d35"],[1000,742,11,13,"#5f2633"],[1013,742,4,13,"#572436"],[31,749,8,18,"#4d2340"],[16,752,11,15,"#210d29"],[990,755,7,7,"#5f2543"],[1000,755,10,7,"#612645"],[17,771,9,4,"#1a0b22"],[17,777,8,4,"#4d1c33"],[969,789,7,10,"#371736"],[104,801,9,17,"#5b2940"],[108,819,5,5,"#4c283a"],[115,819,8,7,"#4a2b3c"]];
  const HEADS = {"boy":{"x":528,"y":382,"w":202,"h":193},"girl":{"x":300,"y":425,"w":260,"h":175}};

  const CUPS = [
    { x: 284, y: 597 }, // her cup lid
    { x: 547, y: 576 }, // his cup lid
  ];
  const EARBUDS = [
    { x: 483, y: 546 }, // hers
    { x: 606, y: 508 }, // his
  ];
  const MOON = { x: 259, y: 452 };
  const BEAT = 0.75; // seconds per beat, 80 bpm

  // A tiny deterministic random number, so a star or window behaves the same every frame.
  const rand = (n) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const snap = (v) => Math.round(v / ART) * ART;

  const NOTE_SHAPES = [
    ["...X..", "...XX.", "...X.X", "...X..", ".XXX..", "XXXX..", ".XX..."],
    ["..XXXXX", "..X...X", "..X...X", "..X...X", ".XX..XX", "XXX.XXX", ".X...X."],
  ];

  let ctx;

  /* ---------- pixel font, in face units ---------- */

  // 5x7 pixel glyphs: digits, the letters day and month names use, and two icons.
  // Each string is one row; X is a lit cell.
  const PIX = {
    0: [".XXX.", "X...X", "X...X", "X...X", "X...X", "X...X", ".XXX."],
    1: ["..X..", ".XX..", "..X..", "..X..", "..X..", "..X..", ".XXX."],
    2: [".XXX.", "X...X", "....X", "...X.", "..X..", ".X...", "XXXXX"],
    3: [".XXX.", "X...X", "....X", "..XX.", "....X", "X...X", ".XXX."],
    4: ["...X.", "..XX.", ".X.X.", "X..X.", "XXXXX", "...X.", "...X."],
    5: ["XXXXX", "X....", "XXXX.", "....X", "....X", "X...X", ".XXX."],
    6: ["..XX.", ".X...", "X....", "XXXX.", "X...X", "X...X", ".XXX."],
    7: ["XXXXX", "....X", "...X.", "..X..", ".X...", ".X...", ".X..."],
    8: [".XXX.", "X...X", "X...X", ".XXX.", "X...X", "X...X", ".XXX."],
    9: [".XXX.", "X...X", "X...X", ".XXXX", "....X", "...X.", ".XX.."],
    A: [".XXX.", "X...X", "X...X", "XXXXX", "X...X", "X...X", "X...X"],
    B: ["XXXX.", "X...X", "X...X", "XXXX.", "X...X", "X...X", "XXXX."],
    C: [".XXX.", "X...X", "X....", "X....", "X....", "X...X", ".XXX."],
    D: ["XXXX.", "X...X", "X...X", "X...X", "X...X", "X...X", "XXXX."],
    E: ["XXXXX", "X....", "X....", "XXXX.", "X....", "X....", "XXXXX"],
    F: ["XXXXX", "X....", "X....", "XXXX.", "X....", "X....", "X...."],
    G: [".XXX.", "X...X", "X....", "X.XXX", "X...X", "X...X", ".XXXX"],
    H: ["X...X", "X...X", "X...X", "XXXXX", "X...X", "X...X", "X...X"],
    I: [".XXX.", "..X..", "..X..", "..X..", "..X..", "..X..", ".XXX."],
    J: ["..XXX", "...X.", "...X.", "...X.", "...X.", "X..X.", ".XX.."],
    L: ["X....", "X....", "X....", "X....", "X....", "X....", "XXXXX"],
    M: ["X...X", "XX.XX", "X.X.X", "X.X.X", "X...X", "X...X", "X...X"],
    N: ["X...X", "X...X", "XX..X", "X.X.X", "X..XX", "X...X", "X...X"],
    O: [".XXX.", "X...X", "X...X", "X...X", "X...X", "X...X", ".XXX."],
    P: ["XXXX.", "X...X", "X...X", "XXXX.", "X....", "X....", "X...."],
    R: ["XXXX.", "X...X", "X...X", "XXXX.", "X.X..", "X..X.", "X...X"],
    S: [".XXXX", "X....", "X....", ".XXX.", "....X", "....X", "XXXX."],
    T: ["XXXXX", "..X..", "..X..", "..X..", "..X..", "..X..", "..X.."],
    U: ["X...X", "X...X", "X...X", "X...X", "X...X", "X...X", ".XXX."],
    V: ["X...X", "X...X", "X...X", "X...X", "X...X", ".X.X.", "..X.."],
    W: ["X...X", "X...X", "X...X", "X.X.X", "X.X.X", "X.X.X", ".X.X."],
    Y: ["X...X", "X...X", ".X.X.", "..X..", "..X..", "..X..", "..X.."],
    ":": [".", "X", "X", ".", "X", "X", "."],
    ",": ["..", "..", "..", "..", "..", ".X", ".X", "X."], // dips one row below the line
    " ": ["..", "..", "..", "..", "..", "..", ".."],
    heart: [".XX.XX.", "XXXXXXX", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."],
    heartBig: [".XXX.XXX.", "XXXXXXXXX", "XXXXXXXXX", "XXXXXXXXX", ".XXXXXXX.", "..XXXXX..", "...XXX...", "....X...."],
    steps: ["XXX.....", "XXX.....", "XX.X....", "XXX.XX..", "XXXXXXXX", "........", "XXXXXXXX"], // a sneaker
  };

  // A run is [text, colour] or [icon name, colour, true]. Colour may be a function of the row (0-6).
  const glyphsOf = ([str, , icon]) => (icon ? [PIX[str]] : [...str].map((ch) => PIX[ch] || PIX[" "]));
  const runWidth = (runs) =>
    runs.reduce((sum, run) => sum + glyphsOf(run).reduce((w, g) => w + g[0].length + 1, 0), 0) - 1;

  // First and last lit column of a glyph, so spacing can follow the pixels people see
  // rather than the glyph box (a 1 has a blank column on its left, for example).
  const inkFrom = (rows) => Math.min(...rows.map((row) => row.indexOf("X")).filter((c) => c >= 0));
  const inkTo = (rows) => Math.max(...rows.map((row) => row.lastIndexOf("X")));

  // Draws runs centred on cx with their top at y, or from a given left edge.
  // Every lit cell gets an outline and a hard drop shadow, so the text reads over bright clouds
  // and the dark city alike. Returns the left edge and width, in face units.
  function pixelText(runs, cx, y, cell, outline, leftEdge) {
    const width = runWidth(runs) * cell;
    const left = leftEdge ?? Math.round(cx - width / 2);
    const cells = [];
    let col = 0;
    runs.forEach((run) => {
      const colour = run[1];
      glyphsOf(run).forEach((rows) => {
        rows.forEach((row, r) => {
          [...row].forEach((bit, c) => {
            if (bit === "X") cells.push([left + (col + c) * cell, y + r * cell, r, colour]);
          });
        });
        col += rows[0].length + 1;
      });
    });

    // Cell edges are snapped to whole screen pixels, so cells of any size (6.3 units, say)
    // meet cleanly with no faint seams between them.
    const px = ctx.getTransform().a; // screen pixels per face unit
    const snap = (v) => Math.round(v * px) / px;
    const rect = (x, top, w, h) => {
      const x0 = snap(x);
      const y0 = snap(top);
      ctx.fillRect(x0, y0, snap(x + w) - x0, snap(top + h) - y0);
    };
    const o = outline;
    const box = cell + o * 2;
    ctx.fillStyle = C.drop;
    cells.forEach(([x, top]) => rect(x - o, top, box, box)); // outline, moved down by o
    ctx.fillStyle = C.ink;
    cells.forEach(([x, top]) => rect(x - o, top - o, box, box));
    cells.forEach(([x, top, r, colour]) => {
      ctx.fillStyle = typeof colour === "function" ? colour(r) : colour;
      rect(x, top, cell, cell);
    });
    return { left, width };
  }

  /* ---------- layers, in artwork pixels ---------- */

  function stars(t) {
    STARS.forEach(([x, y, size], i) => {
      const speed = 0.8 + rand(i + 40) * 2.2;
      const glow = 0.5 + 0.5 * Math.sin(t * speed + rand(i) * 6.28);
      const a = 0.25 + 0.75 * glow;
      ctx.fillStyle = `rgba(${C.star}, ${a.toFixed(2)})`;
      const big = size > 45;
      const s = big ? ART : Math.max(2, Math.min(ART, Math.round(Math.sqrt(size)) - 2));
      const cx = Math.round(x - s / 2);
      const cy = Math.round(y - s / 2);
      ctx.fillRect(cx, cy, s, s);
      // The bigger stars, and the odd small one at its brightest, flare into a little cross.
      if (big || (glow > 0.93 && rand(i + 7) > 0.55)) {
        const arm = big ? Math.round(ART * (1 + glow * 1.5)) : ART;
        ctx.fillStyle = `rgba(${C.star}, ${(a * 0.7).toFixed(2)})`;
        ctx.fillRect(cx - arm, cy, arm, s);
        ctx.fillRect(cx + s, cy, arm, s);
        ctx.fillRect(cx, cy - arm, s, arm);
        ctx.fillRect(cx, cy + s, s, arm);
      }
    });
  }

  // One shooting star every 11 seconds, at a different place each time.
  function shootingStar(t) {
    const PERIOD = 11;
    const RUN = 0.9;
    const n = Math.floor(t / PERIOD);
    const age = t - n * PERIOD;
    if (age > RUN) return;
    const p = age / RUN;
    const x0 = 250 + rand(n) * 650;
    const y0 = 30 + rand(n + 1) * 150;
    const dx = -260;
    const dy = 120;
    const hx = x0 + dx * p;
    const hy = y0 + dy * p;
    const fade = Math.sin(p * Math.PI);
    for (let k = 0; k < 14; k++) {
      const q = k / 14;
      ctx.fillStyle = `rgba(${C.star}, ${(fade * (1 - q)).toFixed(2)})`;
      ctx.fillRect(snap(hx - dx * 0.25 * q), snap(hy - dy * 0.25 * q), ART, ART);
    }
  }

  function moonGlow(t) {
    const pulse = 0.22 + 0.08 * Math.sin(t * 0.9);
    const g = ctx.createRadialGradient(MOON.x, MOON.y, 4, MOON.x, MOON.y, 46);
    g.addColorStop(0, `rgba(255, 240, 250, ${pulse.toFixed(2)})`);
    g.addColorStop(1, "rgba(255, 240, 250, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(MOON.x - 46, MOON.y - 46, 92, 92);
  }

  // Each cloud drifts right at its own pace and comes back round from the left.
  function clouds(t) {
    CLOUDS.forEach(([x, y, w, h], i) => {
      const speed = 3 + rand(i + 60) * 4;
      const span = SRC + w;
      const at = ((((x + w + t * speed) % span) + span) % span) - w;
      ctx.drawImage(IMG.clouds, x, y, w, h, Math.round(at), y, w, h);
    });
  }

  // About a third of the lit windows switch off for a moment now and then.
  function windows(t) {
    WINDOWS.forEach(([x, y, w, h, colour], i) => {
      if (rand(i + 500) > 0.35) return;
      const period = 7 + rand(i + 600) * 14;
      const off = 0.6 + rand(i + 700) * 2.4;
      const phase = (t + rand(i + 800) * period) % period;
      if (phase < off) {
        ctx.fillStyle = colour;
        ctx.fillRect(x, y, w, h);
      }
    });
  }

  // He nods on every beat; she sways more slowly, every other beat.
  function heads(t) {
    const beat = (t % BEAT) / BEAT;
    const nod = Math.round(Math.pow(1 - beat, 3) * 4);
    const sway = Math.round((0.5 + 0.5 * Math.sin((t / (BEAT * 2)) * Math.PI * 2)) * 3);
    const { girl, boy } = HEADS;
    ctx.drawImage(IMG.girl, girl.x, girl.y - sway);
    ctx.drawImage(IMG.boy, boy.x, boy.y - nod);
  }

  function steam(t) {
    const LIFE = 3.2;
    const COUNT = 9;
    CUPS.forEach((cup, c) => {
      for (let i = 0; i < COUNT; i++) {
        const age = (t + (i / COUNT) * LIFE + c * 0.7) % LIFE;
        const p = age / LIFE;
        const wobble = Math.sin(age * 2.2 + i * 1.7 + c) * (4 + p * 16);
        const x = snap(cup.x + wobble);
        const y = snap(cup.y - 6 - p * 95);
        const a = Math.min(1, p * 5) * (1 - p) * 0.8;
        ctx.fillStyle = `rgba(${C.steam}, ${a.toFixed(2)})`;
        const s = p > 0.5 ? ART * 2 : ART + 2;
        ctx.fillRect(x, y, s, s);
      }
    });
  }

  // A note leaves one of the earbuds every 1.5 seconds and floats up for 4.5 seconds.
  function notes(t) {
    const EVERY = 1.5;
    const LIFE = 4.5;
    const newest = Math.floor(t / EVERY);
    for (let n = newest; n > newest - LIFE / EVERY - 1; n--) {
      const age = t - n * EVERY;
      if (age < 0 || age > LIFE) continue;
      const p = age / LIFE;
      const bud = EARBUDS[((n % 2) + 2) % 2];
      const side = bud === EARBUDS[0] ? -1 : 1;
      const x = snap(bud.x + side * (8 + p * 40) + Math.sin(age * 2.4 + n) * 14);
      const y = snap(bud.y - 40 - p * 110);
      const a = Math.min(1, age * 3) * (1 - p);
      const shape = NOTE_SHAPES[Math.floor(rand(n) * NOTE_SHAPES.length)];
      ctx.globalAlpha = a;
      ctx.fillStyle = C.notes[Math.floor(rand(n + 9) * C.notes.length)];
      shape.forEach((row, r) => {
        [...row].forEach((cell, col) => {
          if (cell === "X") ctx.fillRect(x + col * ART, y + r * ART, ART, ART);
        });
      });
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- face ---------- */

  // Darkens the top and foot of the dial a touch so the text keeps its contrast.
  function vignette() {
    const top = ctx.createLinearGradient(0, 0, 0, 140);
    top.addColorStop(0, "rgba(22, 8, 52, 0.5)");
    top.addColorStop(1, "rgba(22, 8, 52, 0)");
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, FACE, 140);

    const foot = ctx.createLinearGradient(0, 262, 0, FACE);
    foot.addColorStop(0, "rgba(12, 4, 28, 0)");
    foot.addColorStop(1, "rgba(12, 4, 28, 0.65)");
    ctx.fillStyle = foot;
    ctx.fillRect(0, 262, FACE, FACE - 262);
  }

  // The colon stays at the centre of the dial and the hours and minutes sit the same visible
  // distance either side of it, measured to their lit pixels, whatever the digits are.
  function time(hours, minutes, cx, y) {
    const CELL = 6.3;
    const OUTLINE = 2.7;
    const GAP = CELL * 2; // clear space between the colon and the digits on each side
    const shade = (r) => (r < 4 ? C.timeTop : C.timeLow);
    const colonLeft = cx - CELL / 2;

    const hourGlyphs = [...hours].map((ch) => PIX[ch]);
    const last = hourGlyphs[hourGlyphs.length - 1];
    const hoursRight = colonLeft - GAP; // where the last lit pixel of the hours ends
    const hoursLeft = hoursRight - (runWidth([[hours]]) - (last[0].length - 1 - inkTo(last))) * CELL;

    const first = PIX[minutes[0]];
    const minutesLeft = colonLeft + CELL + GAP - inkFrom(first) * CELL;

    pixelText([[hours, shade]], 0, y, CELL, OUTLINE, hoursLeft);
    pixelText([[":", C.colon]], 0, y, CELL, OUTLINE, colonLeft);
    pixelText([[minutes, shade]], 0, y, CELL, OUTLINE, minutesLeft);
  }

  // The heart beats in time with the heart rate: for the first fifth of each beat it swaps to a
  // bigger, brighter heart, one cell larger all round, then settles back. The number stays still.
  function heartRate(now, cx, y) {
    const CELL = 2;
    const width = runWidth([["heart", null, true], [` ${now.heartRate}`]]) * CELL;
    const left = Math.round(cx - width / 2);
    pixelText([[` ${now.heartRate}`, C.text]], 0, y, CELL, 1.5, left + (PIX.heart[0].length + 1) * CELL);

    const period = 60000 / now.heartRate;
    const beat = (now.time % period) / period < 0.2;
    if (beat) pixelText([["heartBig", C.heartBeat, true]], 0, y - CELL / 2, CELL, 1.5, left - CELL);
    else pixelText([["heart", C.heart, true]], 0, y, CELL, 1.5, left);
  }

  // Layout on the 360 grid, all inside the round dial's safe area:
  //   date        y 36-49    centred, 1.8-unit cells
  //   time        y 63-107   centred, 6.3-unit cells, a little under half the dial wide
  //   heart rate  y 229-243  on his hoodie, right of the earphone wire
  //   steps       y 318-332  centred at the foot, with the step-goal bar at y 338
  function readout(now) {
    const CX = FACE / 2;

    pixelText([[now.day.toUpperCase(), C.day], [`  ${now.dd} ${now.month.toUpperCase()}`, C.text]], CX, 36, 1.8, 1.35);
    time(now.hours, now.minutes, CX, 63);

    heartRate(now, 244, 229);

    const y = 318;
    const bar = pixelText([["steps", C.steps, true], [` ${now.steps.toLocaleString("en-US")}`, C.text]], CX, y, 2, 1.5);

    // Step goal: a thin bar under the step count.
    const progress = Math.min(1, now.steps / now.stepGoal);
    const by = y + 20;
    ctx.fillStyle = C.ink;
    ctx.fillRect(bar.left - 1.5, by - 1.5, bar.width + 3, 6);
    ctx.fillStyle = C.track;
    ctx.fillRect(bar.left, by, bar.width, 3);
    ctx.fillStyle = C.steps;
    ctx.fillRect(bar.left, by, Math.round(bar.width * progress), 3);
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
    ctx.drawImage(IMG.base, 0, 0);
    stars(t);
    shootingStar(t);
    moonGlow(t);
    if (ready(IMG.clouds)) clouds(t);
    if (ready(IMG.fore)) ctx.drawImage(IMG.fore, 0, 0);
    windows(t);
    if (ready(IMG.boy) && ready(IMG.girl)) heads(t);
    steam(t);
    notes(t);
    ctx.restore();

    vignette();
    readout(now);
  }

  return { id: "lofi", name: "Lofi", animated: true, draw };
})();
