// BIOS setup watch face: an AMI-style setup utility on the VGA bitmap font from font.js.
const BiosFace = (() => {
  const C = {
    blue: "#0b1fb0",
    navy: "#000070",
    gray: "#cacaca",
    black: "#000000",
    white: "#ffffff",
    text: "#dcdcdc",
    value: "#ffff55",
    select: "#00b4b4",
    red: "#e00000",
  };
  // Text is 1.5x the bitmap font: 12 units per character, crisp at the canvas scale.
  const ZOOM = 1.5;

  let ctx;

  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  const textWidth = (str, zoom = ZOOM) => [...str].length * 8 * zoom;

  function text(str, x, y, color, zoom = ZOOM) {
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

  function centerText(str, y, color) {
    text(str, Math.round((SIZE - textWidth(str)) / 2), y, color);
  }

  function rightText(str, right, y, color) {
    text(str, right - textWidth(str), y, color);
  }

  function tabs(now) {
    // The round face has less width at the top, so it shows fewer tabs.
    const names = now.circle ? ["Main", "Boot", "Exit"] : ["Main", "Advanced", "Boot", "Exit"];
    const gap = 14;
    const total = names.reduce((sum, name) => sum + textWidth(name) + 12, 0) + gap * (names.length - 1);
    rect(0, 40, SIZE, 26, C.navy);

    let x = (SIZE - total) / 2;
    names.forEach((name, i) => {
      const width = textWidth(name) + 12;
      if (i === 0) rect(x, 40, width, 26, C.gray);
      text(name, x + 6, 43, i === 0 ? C.black : C.text);
      x += width + gap;
    });
  }

  function settings(now) {
    const left = 44;
    const right = 316;
    const year = String(now.year).slice(-2);
    const seconds = now.seconds;
    const sep = now.colon ? ":" : " ";

    // The time is twice the size of the other fields, so it gets a taller highlighted block.
    rect(left - 8, 72, right - left + 16, 76, C.select);
    text("Time", left, 74, C.black);
    const time = `[${now.hours}${sep}${now.minutes}${sep}${seconds}]`;
    text(time, Math.round((SIZE - textWidth(time, ZOOM * 2)) / 2), 92, C.black, ZOOM * 2);

    const rows = [
      ["Date", `[${now.day} ${now.dd}/${now.mm}/${year}]`],
      ["Step Count", `[${now.steps}]`],
      ["Heart Rate", `[${now.heartRate} BPM]`],
      ["Battery", `[${now.battery}%]`],
    ];

    rows.forEach(([label, value], i) => {
      const y = 160 + i * 32;
      text(label, left, y, C.text);
      rightText(value, right, y, C.value);
    });
  }

  function draw(context, now) {
    ctx = context;
    rect(0, 0, SIZE, SIZE, C.blue);

    // Title bar
    rect(0, 0, SIZE, 38, C.gray);
    centerText(now.circle ? "BIOS SETUP" : "Aptio Setup Utility", 8, C.black);

    tabs(now);
    settings(now);

    // Key help bar
    rect(0, 306, SIZE, 54, C.gray);
    const keys = now.circle
      ? [["F10", " Save&Exit"]]
      : [["F10", " Save&Exit"], ["ESC", " Exit"]];
    const gap = 16;
    const total = keys.reduce((sum, [key, rest]) => sum + textWidth(key + rest), 0) + gap * (keys.length - 1);
    let x = Math.round((SIZE - total) / 2);
    for (const [key, rest] of keys) {
      text(key, x, 311, C.red);
      text(rest, x + textWidth(key), 311, C.black);
      x += textWidth(key + rest) + gap;
    }
  }

  return { id: "bios", name: "BIOS Setup", draw };
})();
