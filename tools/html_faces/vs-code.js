// VS Code watch face: the Dark+ editor, with the time and readings written as code.
const VsCodeFace = (() => {
  const C = {
    editor: "#1e1e1e",
    panel: "#181818",
    tabs: "#2d2d2d",
    border: "#3c3c3c",
    blue: "#007acc",
    logo: "#23a9f2",
    white: "#ffffff",
    text: "#d4d4d4",
    gray: "#858585",
    keyword: "#569cd6",
    variable: "#4fc1ff",
    string: "#ce9178",
    number: "#b5cea8",
    comment: "#6a9955",
    prompt: "#4ec9b0",
  };
  const MONO = 'Consolas, "SF Mono", Menlo, "DejaVu Sans Mono", monospace';

  // The ribbon logo, on a 24x24 grid.
  const LOGO = new Path2D(
    "M23.15 2.587L18.21.21a1.494 1.494 0 0 0-1.705.29l-9.46 8.63-4.12-3.128a.999.999 0 0 0-1.276.057L.327 7.261A1 1 0 0 0 .326 8.74L3.899 12 .326 15.26a1 1 0 0 0 .001 1.479L1.65 17.94a.999.999 0 0 0 1.276.057l4.12-3.128 9.46 8.63a1.492 1.492 0 0 0 1.704.29l4.942-2.377A1.5 1.5 0 0 0 24 20.06V3.939a1.5 1.5 0 0 0-.85-1.352zm-5.146 14.861L10.826 12l7.178-5.448v10.896z"
  );

  let ctx;

  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  // Draws [string, color, weight] pieces one after another, vertically centred on y.
  function line(parts, x, y, size) {
    for (const [str, color, weight = 400] of parts) {
      ctx.font = `${weight} ${size}px ${MONO}`;
      ctx.fillStyle = color;
      ctx.fillText(str, x, y);
      x += ctx.measureText(str).width;
    }
    return x;
  }

  function lineWidth(parts, size) {
    return parts.reduce((sum, [str, , weight = 400]) => {
      ctx.font = `${weight} ${size}px ${MONO}`;
      return sum + ctx.measureText(str).width;
    }, 0);
  }

  function centered(parts, y, size) {
    return line(parts, (SIZE - lineWidth(parts, size)) / 2, y, size);
  }

  function logo(x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 24, size / 24);
    ctx.fillStyle = C.logo;
    ctx.fill(LOGO, "evenodd");
    ctx.restore();
  }

  // A numbered line of code.
  function codeLine(number, parts, y) {
    line([[String(number), C.gray]], 34, y, 15);
    return line(parts, 56, y, 18);
  }

  function constant(number, name, value, valueColor, y, note = "") {
    return codeLine(
      number,
      [
        ["const ", C.keyword],
        [name, C.variable],
        [" = ", C.text],
        [String(value), valueColor],
        [";", C.text],
        [note, C.comment],
      ],
      y
    );
  }

  function draw(context, now) {
    ctx = context;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    rect(0, 0, SIZE, SIZE, C.editor);

    // Title area with the open file's tab
    rect(0, 0, SIZE, 82, C.panel);
    logo(162, 12, 36);
    rect(0, 56, SIZE, 26, C.tabs);
    const tab = [["TS ", C.keyword, 700], ["watch.ts ", C.white], ["×", C.gray]];
    const tabWidth = lineWidth(tab, 15) + 22;
    rect((SIZE - tabWidth) / 2, 56, tabWidth, 26, C.editor);
    rect((SIZE - tabWidth) / 2, 56, tabWidth, 2, C.blue);
    centered(tab, 70, 15);

    codeLine(1, [[`// ${now.day} ${now.dd} ${now.month}`, C.comment]], 98);

    // The time is a big string. The colon blinks once a second.
    const time = now.hours + (now.colon ? ":" : " ") + now.minutes;
    centered([[`"${time}"`, C.string, 700]], 135, 54);

    constant(2, "steps", now.steps, C.number, 174);
    const end = constant(3, "heart", now.heartRate, C.number, 197, " // bpm");
    if (now.colon) rect(end + 2, 188, 2, 18, C.white); // text cursor
    constant(4, "battery", `"${now.battery}%"`, C.string, 220);

    // Terminal panel: step goal progress
    rect(0, 238, SIZE, 78, C.panel);
    rect(0, 238, SIZE, 1, C.border);
    centered([["TERMINAL", C.white]], 252, 12);
    rect(150, 261, 60, 1.5, C.blue);
    centered([["❯ ", C.prompt, 700], ["npm run walk", C.text]], 277, 16);

    const progress = now.steps / now.stepGoal;
    rect(86, 295, 120, 10, C.border);
    rect(86, 295, 120 * Math.min(1, progress), 10, C.comment);
    line([[`${Math.floor(progress * 100)}% done`, C.text]], 214, 300, 14);

    // Status bar. The cursor position reads as the time: line = hour, column = minute.
    rect(0, 316, SIZE, 44, C.blue);

    // Git branch icon
    ctx.strokeStyle = C.white;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(103, 324);
    ctx.lineTo(103, 334);
    ctx.moveTo(111, 324);
    ctx.quadraticCurveTo(111, 330, 103, 332);
    ctx.stroke();
    for (const [x, y] of [[103, 323], [103, 336], [111, 323]]) {
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.stroke();
    }

    line([["main*", C.white]], 119, 329, 14);
    line([[`Ln ${now.hours}, Col ${now.minutes}`, C.white]], 169, 329, 14);
  }

  return { id: "vs-code", name: "VS Code", draw };
})();
