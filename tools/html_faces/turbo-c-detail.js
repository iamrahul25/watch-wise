// Detailed Turbo C++ watch face: a copy of turbo-c.js with smaller text and more to read.
const TurboCDetailFace = (() => {
  // Brightened Turbo C palette.
  const C = {
    black: "#000000",
    white: "#ffffff",
    blue: "#0a14c4",
    gray: "#cacaca",
    darkGray: "#55555f",
    yellow: "#ffff55",
    cyan: "#00c4c4",
    brightCyan: "#55ffff",
    teal: "#0a7a7a",
    green: "#008a2e",
    red: "#e00000",
    brightRed: "#ff6e6e",
    orange: "#e89a20",
  };
  // Detail text is 1.25x the bitmap font: 10 units per character.
  const SMALL = 1.25;

  let ctx;

  /* ---------- drawing helpers ---------- */

  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  const textWidth = (str, zoom = SMALL) => [...str].length * 8 * zoom;

  function text(str, x, y, color, zoom = SMALL) {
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

  function centerText(str, y, color, zoom = SMALL) {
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

  function centerColored(parts, y) {
    const width = textWidth(parts.map(([str]) => str).join(""));
    return colored(parts, Math.round((SIZE - width) / 2), y);
  }

  // Pixel-stepped ring, limited to the rows between yMin and yMax.
  function ring(radius, yMin, yMax, color) {
    const center = SIZE / 2;
    ctx.fillStyle = color;
    for (let y = yMin; y < yMax; y++) {
      for (let x = 0; x < SIZE; x++) {
        const distance = Math.hypot(x + 0.5 - center, y + 0.5 - center);
        if (distance <= radius && distance > radius - 1.25) ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  /* ---------- menu, message and status bars ---------- */

  // Each entry is [red hotkey, rest of the label].
  function bar(entries, y, height, textY, gap) {
    rect(0, y, SIZE, height, C.gray);
    const width = entries.reduce((sum, [key, rest]) => sum + textWidth(key + rest), 0);
    let x = Math.round((SIZE - width - gap * (entries.length - 1)) / 2);
    for (const [key, rest] of entries) {
      x = colored([[key, C.red], [rest, C.black]], x, textY) + gap;
    }
  }

  function messageBar(now) {
    const left = Math.max(0, now.stepGoal - now.steps);
    let message = left ? `•${left} steps to go` : "•Step goal reached!";
    if (!now.circle && left) message = `•Warning: ${left} steps to goal`;

    rect(0, 316, SIZE, 22, C.cyan);
    rect(0, 316, SIZE, 1, C.white);
    centerText(message, 317, C.black);
  }

  /* ---------- blue editor window ---------- */

  function editorFrame(circle) {
    const top = 43;
    const bottom = 314;

    // Double border: straight on the square face, following the edge on the round one.
    for (const [inset, radius] of [[0, 176], [4, 172]]) {
      const upper = top + inset;
      const lower = bottom - inset - 1;
      if (circle) {
        const halfWidth = (y) => Math.floor(Math.sqrt(radius ** 2 - (y - SIZE / 2) ** 2));
        for (const y of [upper, lower]) {
          const half = halfWidth(y + 0.5);
          rect(SIZE / 2 - half, y, half * 2, 1.25, C.white);
        }
        ring(radius, upper, lower, C.white);
      } else {
        const left = 4 + inset;
        const width = SIZE - left * 2;
        rect(left, upper, width, 1.25, C.white);
        rect(left, lower, width, 1.25, C.white);
        rect(left, upper, 1.25, lower - upper, C.white);
        rect(left + width - 1.25, upper, 1.25, lower - upper + 1.25, C.white);
      }
    }

    // File name on the top border
    const title = " NONAME00.CPP ";
    rect((SIZE - textWidth(title)) / 2, 37, textWidth(title), 18, C.blue);
    centerText(title, 35, C.white);

    // The close and zoom boxes only fit beside the title on the square face.
    if (!circle) {
      rect(20, 37, 30, 18, C.blue);
      colored([["[", C.white], ["■", C.brightCyan], ["]", C.white]], 20, 35);
      rect(290, 37, 50, 18, C.blue);
      colored([["1=[", C.white], ["↑", C.brightCyan], ["]", C.white]], 290, 35);
    }
  }

  /* ---------- the Compiling dialog, holding the time and stats ---------- */

  // Writes a value so that it ends at the given right edge.
  function alignRight(value, right, y, color) {
    text(String(value), right - textWidth(String(value)), y, color);
  }

  function statsTable(now, left) {
    const todayEnd = left + 160;
    const yesterdayEnd = left + 230;
    const kcal = (steps) => caloriesFor(steps);
    const rows = [
      ["Steps:", now.steps, now.yesterdaySteps],
      ["Kcal:", kcal(now.steps), kcal(now.yesterdaySteps)],
      ["Km:", kilometresFor(now.steps), kilometresFor(now.yesterdaySteps)],
    ];

    alignRight(now.day.toUpperCase(), todayEnd, 170, C.black);
    alignRight(now.yesterday.toUpperCase(), yesterdayEnd, 170, C.darkGray);
    rows.forEach(([name, today, yesterday], i) => {
      const y = 188 + i * 18;
      text(name, left, y, C.black);
      alignRight(today, todayEnd, y, C.blue);
      alignRight(yesterday, yesterdayEnd, y, C.darkGray);
    });
  }

  function compilingDialog(now) {
    const x = 54;
    const y = 74;
    const w = SIZE - x * 2;
    const h = 236;
    const left = x + 11;

    rect(x + 6, y + 6, w, h, C.black); // drop shadow
    rect(x, y, w, h, C.gray);

    // Double border
    for (const inset of [3, 6]) {
      const top = y + inset + 5;
      const height = h - inset * 2 - 5;
      rect(x + inset, top, w - inset * 2, 1.25, C.white);
      rect(x + inset, top + height - 1.25, w - inset * 2, 1.25, C.white);
      rect(x + inset, top, 1.25, height, C.white);
      rect(x + w - inset - 1.25, top, 1.25, height, C.white);
    }

    const title = " Compiling ";
    rect((SIZE - textWidth(title)) / 2, y, textWidth(title), 18, C.gray);
    centerText(title, y - 1, C.black);

    centerColored(
      [["Date: ", C.black], [`${now.day} ${now.dd} ${now.month}`.toUpperCase(), C.blue]],
      93
    );

    // Big time. The colon blinks once a second.
    const time = now.hours + (now.colon ? ":" : " ") + now.minutes;
    centerText(time, 106, C.black, 5);

    statsTable(now, left);

    // The heart beats in step with the colon.
    text("♥", left, 244, now.colon ? C.red : C.darkGray);
    colored(
      [[` ${now.heartRate} bpm`, C.blue], [`  Lo ${now.heartLow} Hi ${now.heartHigh}`, C.black]],
      left + textWidth("♥"),
      244
    );
    const goal = Math.floor((now.steps / now.stepGoal) * 100);
    colored(
      [["Goal: ", C.black], [`${goal}%`, C.green], ["  Power: ", C.black], [`${now.battery}%`, C.green]],
      left,
      262
    );

    rect(x + 8, 282, w - 16, 18, C.teal);
    text("Success :", left, 281, C.white);
    const press = "Press any key";
    alignRight(press, x + w - 11, 281, now.colon ? C.yellow : C.white);
  }

  function draw(context, now) {
    ctx = context;

    rect(0, 0, SIZE, SIZE, C.blue);
    editorFrame(now.circle);

    const end = centerColored(
      [["printf(", C.yellow], ['"Hello World"', C.brightRed], [");", C.yellow]],
      54
    );
    if (now.colon) rect(end + 2, 57, 8, 15, C.orange); // editor cursor

    compilingDialog(now);
    messageBar(now);

    // The round face is narrow at the top and bottom, so its bars hold fewer items.
    const menu = [["F", "ile"], ["E", "dit"], ["R", "un"]];
    const status = [["F1", " Help"]];
    if (!now.circle) {
      menu.splice(2, 0, ["S", "earch"]);
      menu.push(["C", "ompile"]);
      status.push(["Alt-F9", " Compile"], ["F10", " Menu"]);
    }
    bar(menu, 0, 34, 12, 10);
    bar(status, 338, 22, 338, 10);
  }

  return { id: "turbo-c-detail", name: "Turbo C++ Detailed", draw };
})();
