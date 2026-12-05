// Turbo C watch face: a blue DOS editor drawn with the bitmap font from font.js.
// A watch screen is small, so all text is drawn at 2x the font size or more.
const TurboCFace = (() => {
  // Brightened Turbo C palette.
  const C = {
    black: "#000000",
    white: "#ffffff",
    blue: "#0a14c4",
    gray: "#cacaca",
    yellow: "#ffff55",
    cyan: "#55ffff",
    red: "#e00000",
    brightRed: "#ff5555",
    orange: "#e89a20",
  };

  let ctx;

  /* ---------- drawing helpers ---------- */

  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  const textWidth = (str, zoom = 2) => [...str].length * 8 * zoom;

  function text(str, x, y, color, zoom = 2) {
    ctx.fillStyle = color;
    [...str].forEach((char, i) => {
      const glyph = GLYPHS[char] || GLYPHS["?"];
      for (let row = 0; row < 16; row++) {
        const bits = parseInt(glyph.substr(row * 2, 2), 16);
        for (let col = 0; col < 8; col++) {
          if (bits & (0x80 >> col)) {
            ctx.fillRect(x + (i * 8 + col) * zoom, y + row * zoom, zoom, zoom);
          }
        }
      }
    });
  }

  function centerText(str, y, color, zoom = 2) {
    text(str, Math.round((SIZE - textWidth(str, zoom)) / 2), y, color, zoom);
  }

  // Draws [string, color] pieces one after another and returns where the line ends.
  function colored(parts, x, y) {
    for (const [str, color] of parts) {
      text(str, x, y, color);
      x += textWidth(str);
    }
    return x;
  }

  // Pixel-stepped ring, limited to the rows between yMin and yMax.
  function ring(radius, yMin, yMax, color) {
    const center = SIZE / 2;
    ctx.fillStyle = color;
    for (let y = yMin; y < yMax; y++) {
      for (let x = 0; x < SIZE; x++) {
        const distance = Math.hypot(x + 0.5 - center, y + 0.5 - center);
        if (distance <= radius && distance > radius - 2) ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  /* ---------- menu and status bars ---------- */

  // Each entry is [red hotkey, rest of the label].
  function bar(entries, y, height, textY) {
    rect(0, y, SIZE, height, C.gray);
    const gap = 16;
    const width = entries.reduce((sum, [key, rest]) => sum + textWidth(key + rest), 0);
    let x = (SIZE - width - gap * (entries.length - 1)) / 2;
    for (const [key, rest] of entries) {
      x = colored([[key, C.red], [rest, C.black]], x, textY) + gap;
    }
  }

  /* ---------- blue editor window ---------- */

  function editorFrame(circle) {
    const top = 62;
    const bottom = 298;

    // Double border: straight on the square face, following the edge on the round one.
    for (const [inset, radius] of [[0, 176], [5, 171]]) {
      const upper = top + inset;
      const lower = bottom - inset - 2;
      if (circle) {
        const halfWidth = (y) => Math.floor(Math.sqrt(radius ** 2 - (y - SIZE / 2) ** 2));
        for (const y of [upper, lower]) {
          const half = halfWidth(y + 1);
          rect(SIZE / 2 - half, y, half * 2, 2, C.white);
        }
        ring(radius, upper, lower, C.white);
      } else {
        const left = 6 + inset;
        const width = SIZE - left * 2;
        rect(left, upper, width, 2, C.white);
        rect(left, lower, width, 2, C.white);
        rect(left, upper, 2, lower - upper, C.white);
        rect(left + width - 2, upper, 2, lower - upper + 2, C.white);
      }
    }

    // File name on the top border
    const title = "NONAME00.CPP";
    const gapWidth = textWidth(title) + 12;
    rect((SIZE - gapWidth) / 2, 54, gapWidth, 22, C.blue);
    centerText(title, 51, C.white);

    // The close box only fits beside the title on the square face.
    if (!circle) {
      rect(16, 54, 48, 22, C.blue);
      text("[ ]", 16, 51, C.white);
      text("■", 32, 51, C.cyan);
      rect(296, 54, 48, 22, C.blue);
      text("[ ]", 296, 51, C.white);
      text("↑", 312, 51, C.cyan);
    }
  }

  /* ---------- date and sensors, written as code ---------- */

  function code(now) {
    const x = 68;
    const date = `${now.day} ${now.dd} ${now.month}`.toUpperCase();

    colored([["// " + date, C.gray]], x, 80);

    const end = colored(
      [["steps ", C.yellow], ["= ", C.white], [String(now.steps), C.cyan], [";", C.yellow]],
      x,
      224
    );
    if (now.colon) rect(end + 2, 228, 12, 20, C.orange); // editor cursor

    const heartEnd = colored(
      [["heart ", C.yellow], ["= ", C.white], [String(now.heartRate), C.cyan], [";", C.yellow]],
      x,
      256
    );
    // The heart beats in step with the colon.
    text("♥", heartEnd + 8, 256, now.colon ? C.brightRed : C.red);
  }

  /* ---------- time, inside the Compiling dialog ---------- */

  function compilingDialog(now) {
    const x = 60;
    const y = 112;
    const w = SIZE - x * 2;
    const h = 98;

    rect(x + 8, y + 8, w, h, C.black); // drop shadow
    rect(x, y, w, h, C.gray);

    // Double border
    for (const inset of [5, 10]) {
      const top = y + inset + 3;
      const height = h - inset * 2 - 3;
      rect(x + inset, top, w - inset * 2, 2, C.white);
      rect(x + inset, top + height - 2, w - inset * 2, 2, C.white);
      rect(x + inset, top, 2, height, C.white);
      rect(x + w - inset - 2, top, 2, height, C.white);
    }

    const title = " Compiling ";
    rect((SIZE - textWidth(title)) / 2, y, textWidth(title), 22, C.gray);
    centerText(title, y - 2, C.black);

    const time = now.hours + (now.colon ? ":" : " ") + now.minutes;
    centerText(time, y + 21, C.black, 5);
  }

  function draw(context, now) {
    ctx = context;

    rect(0, 0, SIZE, SIZE, C.blue);
    editorFrame(now.circle);
    code(now);
    compilingDialog(now);

    // The round face is narrow at the top and bottom, so its bars hold fewer items.
    const menu = [["F", "ile"], ["E", "dit"]];
    const status = [["F1", " Help"]];
    if (!now.circle) {
      menu.push(["R", "un"]);
      status.push(["F10", " Menu"]);
    }
    bar(menu, 0, 48, 18);
    bar(status, 306, 54, 308);
  }

  return { id: "turbo-c", name: "Turbo C", draw };
})();
