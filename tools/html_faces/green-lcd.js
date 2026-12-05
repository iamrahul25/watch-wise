// Green LCD watch face: a Game Boy / Nokia 3310 style screen made of chunky square pixels.
const GreenLcdFace = (() => {
  const C = {
    edge: "#8aa24f",
    centre: "#b0c66f",
    ink: "#1c2b10",
    ghost: "rgba(28, 43, 16, 0.13)",
  };

  // 5x7 pixel font. Each glyph is seven rows of five columns.
  const FONT = {
    " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
    "0": [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
    "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
    "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
    "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
    "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
    "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
    "6": ["..##.", ".#...", "#....", "####.", "#...#", "#...#", ".###."],
    "7": ["#####", "....#", "...#.", "..#..", ".#...", ".#...", ".#..."],
    "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
    "9": [".###.", "#...#", "#...#", ".####", "....#", "...#.", ".##.."],
    ":": ["..", "..", "#.", "..", "#.", "..", ".."],
    "%": ["##..#", "##..#", "...#.", "..#..", ".#...", "#..##", "#..##"],
    ".": [".", ".", ".", ".", ".", ".", "#"],
    "-": [".....", ".....", ".....", "#####", ".....", ".....", "....."],
    A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
    B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
    C: [".###.", "#...#", "#....", "#....", "#....", "#...#", ".###."],
    D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
    E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
    F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
    G: [".###.", "#...#", "#....", "#.###", "#...#", "#...#", ".####"],
    H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
    I: [".###.", "..#..", "..#..", "..#..", "..#..", "..#..", ".###."],
    J: ["..###", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
    K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
    L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
    M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
    N: ["#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#", "#...#"],
    O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
    P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
    Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
    R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
    S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
    T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
    U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
    V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
    W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
    X: ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
    Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
    Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  };
  const HEART = [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."];

  let ctx;

  // Draws rows of "#" and "." as square pixels with a thin gap, plus a faint ghost shadow.
  function pixels(rows, x, y, px, color = C.ink) {
    const gap = Math.max(0.5, px * 0.1);
    for (const [offset, fill] of [[px * 0.28, C.ghost], [0, color]]) {
      ctx.fillStyle = fill;
      rows.forEach((row, r) => {
        for (let c = 0; c < row.length; c++) {
          if (row[c] === "#") ctx.fillRect(x + c * px + offset, y + r * px + offset, px - gap, px - gap);
        }
      });
    }
  }

  function advance(char) {
    return ((FONT[char] || FONT[" "])[0].length + 1);
  }

  // Width of a string in pixel columns, without the trailing gap.
  function columns(str) {
    return [...str].reduce((sum, char) => sum + advance(char), 0) - 1;
  }

  function text(str, x, y, px, color = C.ink) {
    for (const char of str) {
      pixels(FONT[char] || FONT[" "], x, y, px, color);
      x += advance(char) * px;
    }
    return x;
  }

  function centered(str, y, px) {
    text(str, Math.round((SIZE - columns(str) * px) / 2), y, px);
  }

  function rightAligned(str, right, y, px) {
    text(str, right - columns(str) * px, y, px);
  }

  function solid(x, y, w, h, color = C.ink) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  /* ---------- status icons ---------- */

  // Four signal bars of rising height.
  function signal(x, y) {
    for (let i = 0; i < 4; i++) {
      solid(x + i * 7, y + 12 - (i + 1) * 3, 5, (i + 1) * 3);
    }
  }

  // Battery with four segments.
  function battery(x, y, level) {
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, 28, 12);
    solid(x + 30, y + 4, 3, 6);
    const filled = Math.ceil(level / 25);
    for (let i = 0; i < filled; i++) solid(x + 4 + i * 6, y + 4, 4, 6);
  }

  /* ---------- screen ---------- */

  function screen() {
    const fill = ctx.createRadialGradient(180, 175, 20, 180, 180, 255);
    fill.addColorStop(0, C.centre);
    fill.addColorStop(1, C.edge);
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, SIZE, SIZE);

    // Faint pixel grid over the whole screen
    ctx.fillStyle = "rgba(20, 40, 10, 0.07)";
    for (let i = 0; i < SIZE; i += 3) {
      ctx.fillRect(i, 0, 0.5, SIZE);
      ctx.fillRect(0, i, SIZE, 0.5);
    }
  }

  function draw(context, now) {
    ctx = context;
    screen();

    signal(120, 22);
    battery(205, 22, now.battery);

    centered(`${now.day} ${now.dd} ${now.month}`.toUpperCase(), 48, 3);

    // Big time in 9-unit pixels. The colon blinks once a second.
    const px = 9;
    const timeX = 58;
    text(now.hours, timeX, 84, px);
    text(now.minutes, timeX + 144, 84, px);
    if (now.colon) text(":", timeX + 117, 84, px);

    // Dotted divider
    for (let x = 62; x < 298; x += 6) solid(x, 163, 3, 2);

    const left = 70;
    const right = 290;
    text("STEPS", left, 182, 3);
    rightAligned(String(now.steps), right, 182, 3);

    text("HEART", left, 210, 3);
    rightAligned(`${now.heartRate} BPM`, right, 210, 3);
    // The heart beats in step with the colon.
    pixels(HEART, 38, now.colon ? 213 : 214.5, now.colon ? 3 : 2.5);

    text("BATT", left, 238, 3);
    rightAligned(`${now.battery}%`, right, 238, 3);

    // Step goal as a row of 16 blocks
    const progress = Math.min(1, now.steps / now.stepGoal);
    const lit = Math.round(progress * 16);
    for (let i = 0; i < 16; i++) {
      const block = (x) => solid(x, 270, 8, 12, i < lit ? C.ink : C.ghost);
      block(left + i * 10);
    }
    rightAligned(`${Math.floor(progress * 100)}%`, right, 266, 3);

    // Soft key label, as on a phone
    centered("MENU", 315, 2.5);
  }

  return { id: "green-lcd", name: "Green LCD", draw };
})();
