// Excel watch face: the readings in worksheet cells, with a formula bar and a steps chart.
const ExcelFace = (() => {
  const C = {
    green: "#217346",
    darkGreen: "#185c37",
    lightGreen: "#a9d18e",
    selectHeader: "#d3e6da",
    grid: "#d4d4d4",
    header: "#e6e6e6",
    text: "#262626",
    gray: "#6b6b6b",
    white: "#ffffff",
    bar: "#63be7b",
    goal: "#ed7d31",
  };
  const FONT = 'Calibri, "Segoe UI", system-ui, sans-serif';
  const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  // Column edges: row headers, A (labels), B (values), C and D (chart area).
  const COLUMNS = [34, 56, 146, 236, 283, 330];
  const ROW_TOP = 88;
  const ROW = 26;
  const ROWS = 8;

  let ctx;

  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  function write(str, x, y, size, color = C.text, { weight = 400, align = "left", style = "" } = {}) {
    ctx.font = `${style} ${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function line(x1, y1, x2, y2, color, lineWidth = 1) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function rowY(row) {
    return ROW_TOP + (row - 1) * ROW;
  }

  /* ---------- title bar and formula bar ---------- */

  function logo(x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 26, size / 26);
    ctx.fillStyle = C.darkGreen;
    ctx.beginPath();
    ctx.roundRect(0, 0, 26, 26, 4);
    ctx.fill();
    ctx.fillStyle = "#21a366";
    ctx.fillRect(12, 3, 11, 20);
    ctx.fillStyle = C.white;
    for (const stripe of [7, 12, 17]) ctx.fillRect(14, stripe, 7, 2);
    write("X", 7.5, 13.5, 17, C.white, { weight: 700, align: "center" });
    ctx.restore();
  }

  function titleBar(now) {
    rect(0, 0, SIZE, 38, C.green);
    if (now.circle) {
      logo(167, 6, 26);
    } else {
      logo(10, 6, 26);
      write("Book1 - Excel", SIZE / 2, 19, 15, C.white, { align: "center" });
    }
  }

  function formulaBar(now) {
    rect(0, 40, SIZE, 24, C.white);
    line(0, 64.5, SIZE, 64.5, C.grid);

    const nameBox = now.circle ? 78 : 10;
    ctx.strokeStyle = "#b8b8b8";
    ctx.lineWidth = 1;
    ctx.strokeRect(nameBox + 0.5, 44.5, 44, 16);
    write("B2", nameBox + 22, 52.5, 13, C.text, { align: "center" });
    write("fx", nameBox + 56, 52, 14, C.gray, { style: "italic", weight: 600 });
    line(nameBox + 79.5, 45, nameBox + 79.5, 60, "#c4c4c4");
    write("=NOW()", nameBox + 88, 52.5, 14);
  }

  /* ---------- worksheet ---------- */

  function sheet() {
    const left = COLUMNS[0];
    const right = COLUMNS[COLUMNS.length - 1];
    const bottom = rowY(ROWS + 1);
    const selected = 1; // column B

    rect(0, 65, SIZE, bottom - 65, C.white);

    // Column headers
    rect(left, 66, SIZE - left, 22, C.header);
    ["A", "B", "C", "D", "E"].forEach((letter, i) => {
      const x1 = COLUMNS[i + 1];
      const x2 = i === 4 ? SIZE : COLUMNS[i + 2];
      if (i === selected) {
        rect(x1, 66, x2 - x1, 22, C.selectHeader);
        rect(x1, 86, x2 - x1, 2, C.green);
      }
      write(letter, (x1 + x2) / 2, 77.5, 13, i === selected ? C.green : C.gray,
        { align: "center", weight: i === selected ? 700 : 400 });
    });

    // Row headers
    rect(left, 88, COLUMNS[1] - left, bottom - 88, C.header);
    for (let row = 1; row <= ROWS; row++) {
      const y = rowY(row);
      const active = row === 2 || row === 3;
      if (active) {
        rect(left, y, COLUMNS[1] - left, ROW, C.selectHeader);
        rect(COLUMNS[1] - 2, y, 2, ROW, C.green);
      }
      write(String(row), (left + COLUMNS[1]) / 2, y + ROW / 2, 12, active ? C.green : C.gray, { align: "center" });
    }

    // Gridlines
    for (let row = 0; row <= ROWS; row++) {
      const y = rowY(1) + row * ROW + 0.5;
      line(left, y, SIZE, y, C.grid);
    }
    COLUMNS.slice(1).forEach((x) => line(x + 0.5, 88, x + 0.5, bottom, C.grid));
    line(left + 0.5, 66, left + 0.5, bottom, C.grid);

    // Merged cells: A2:A3 and B2:D3 have no lines inside them.
    rect(COLUMNS[1] + 1, rowY(3), COLUMNS[2] - COLUMNS[1] - 1, 1, C.white);
    rect(COLUMNS[2] + 1, rowY(2) + 1, right - COLUMNS[2] - 1, ROW * 2 - 1, C.white);
  }

  function cells(now) {
    const labelX = COLUMNS[1] + 7;
    const valueRight = COLUMNS[3] - 8;

    // Row 1: date
    write("Date", labelX, rowY(1) + 13, 15);
    write(`${now.day} ${now.dd} ${now.month}`, valueRight, rowY(1) + 13, 15, C.text, { align: "right" });

    // Rows 2 and 3, merged: the time, as the selected cell
    write("Time", labelX, rowY(2) + 26, 15);
    const time = now.hours + (now.colon ? ":" : " ") + now.minutes;
    write(time, (COLUMNS[2] + COLUMNS[5]) / 2, rowY(2) + 27, 46, C.text, { weight: 700, align: "center" });
    ctx.strokeStyle = C.green;
    ctx.lineWidth = 2;
    ctx.strokeRect(COLUMNS[2] + 1, rowY(2) + 1, COLUMNS[5] - COLUMNS[2] - 2, ROW * 2 - 2);
    rect(COLUMNS[5] - 4, rowY(4) - 4, 7, 7, C.green); // fill handle
    ctx.strokeStyle = C.white;
    ctx.lineWidth = 1;
    ctx.strokeRect(COLUMNS[5] - 3.5, rowY(4) - 3.5, 6, 6);

    // Rows 4 to 7: readings
    const progress = Math.min(1, now.steps / now.stepGoal);
    const readings = [
      ["Steps", String(now.steps)],
      ["Heart", `${now.heartRate} bpm`],
      ["Battery", `${now.battery}%`],
      ["Goal", `${Math.floor(progress * 100)}%`],
    ];
    readings.forEach(([label, value], i) => {
      const y = rowY(4 + i) + 13;
      // Data bar behind the goal value
      if (label === "Goal") {
        rect(COLUMNS[2] + 3, rowY(4 + i) + 4, (COLUMNS[3] - COLUMNS[2] - 6) * progress, ROW - 8, C.bar);
      }
      write(label, labelX, y, 15);
      write(value, valueRight, y, 15, C.text, { weight: 700, align: "right" });
    });
  }

  /* ---------- chart ---------- */

  function chart(now) {
    const x = 242;
    const y = 170;
    const w = 88;
    const h = 100;

    rect(x, y, w, h, C.white);
    ctx.strokeStyle = "#bdbdbd";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    write("Steps", x + w / 2, y + 10, 12, C.text, { weight: 700, align: "center" });

    const values = [...now.weekSteps, now.steps];
    const top = Math.max(now.stepGoal, ...values) * 1.05;
    const base = y + h - 16;
    const plotTop = y + 21;
    const scale = (value) => ((base - plotTop) * value) / top;

    // Goal line
    ctx.setLineDash([3, 2]);
    line(x + 4, base - scale(now.stepGoal), x + w - 4, base - scale(now.stepGoal), C.goal, 1);
    ctx.setLineDash([]);
    line(x + 4, base + 0.5, x + w - 4, base + 0.5, "#9a9a9a");

    const slot = (w - 10) / values.length;
    const today = DAYS.indexOf(now.day);
    values.forEach((value, i) => {
      const barWidth = slot - 3;
      const left = x + 5 + i * slot + 1.5;
      const isToday = i === values.length - 1;
      rect(left, base - scale(value), barWidth, scale(value), isToday ? C.green : C.lightGreen);
      const initial = DAYS[(today - (values.length - 1 - i) + 14) % 7][0];
      write(initial, left + barWidth / 2, base + 8, 10, isToday ? C.green : C.gray,
        { align: "center", weight: isToday ? 700 : 400 });
    });
  }

  /* ---------- sheet tabs and status bar ---------- */

  function footer() {
    const top = rowY(ROWS + 1);
    rect(0, top, SIZE, 26, C.header);
    line(0, top + 0.5, SIZE, top + 0.5, "#bdbdbd");
    rect(142, top - 1, 62, 24, C.white);
    rect(142, top + 21, 62, 2, C.green);
    write("Sheet1", 173, top + 11, 14, C.green, { align: "center", weight: 700 });
    write("+", 222, top + 11, 18, C.gray, { align: "center" });

    rect(0, top + 26, SIZE, SIZE - top - 26, C.green);
    write("Ready", SIZE / 2, top + 40, 14, C.white, { align: "center" });
  }

  function draw(context, now) {
    ctx = context;
    ctx.textBaseline = "middle";
    rect(0, 0, SIZE, SIZE, C.white);

    titleBar(now);
    formulaBar(now);
    sheet();
    cells(now);
    chart(now);
    footer();
  }

  return { id: "excel", name: "Excel", draw };
})();
