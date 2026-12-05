// ChatGPT watch face: a small chat where the answer is the time and today's readings.
const ChatGptFace = (() => {
  const C = {
    background: "#212121",
    bubble: "#303030",
    white: "#f4f4f4",
    gray: "#a6a6a6",
    red: "#ff6b6b",
    green: "#10a37f",
  };
  const FONT = '"Segoe UI", Inter, system-ui, sans-serif';

  // The knot logo, on a 24x24 grid.
  const LOGO = new Path2D(
    "M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z"
  );
  const WEEKDAYS = {
    Sun: "Sunday", Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday",
    Thu: "Thursday", Fri: "Friday", Sat: "Saturday",
  };

  let ctx;

  function pill(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.fill();
  }

  function write(str, x, y, size, color = C.white, weight = 400) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function width(str, size, weight = 400) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    return ctx.measureText(str).width;
  }

  // Draws [string, color, weight] pieces as one centred line.
  function centered(parts, y, size) {
    let x = (SIZE - parts.reduce((sum, [str, , weight]) => sum + width(str, size, weight), 0)) / 2;
    for (const [str, color, weight] of parts) {
      write(str, x, y, size, color, weight);
      x += width(str, size, weight);
    }
    return x;
  }

  function logo(x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 24, size / 24);
    ctx.fillStyle = C.white;
    ctx.fill(LOGO);
    ctx.restore();
  }

  // Message box with a send button.
  function inputBar() {
    pill(70, 277, 220, 38, C.bubble);
    write("Ask anything", 88, 296, 16, C.gray);

    pill(255, 281, 30, 30, C.white);
    ctx.strokeStyle = C.background;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(270, 304);
    ctx.lineTo(270, 289);
    ctx.moveTo(264, 295);
    ctx.lineTo(270, 289);
    ctx.lineTo(276, 295);
    ctx.stroke();
  }

  function draw(context, now) {
    ctx = context;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = C.background;
    ctx.fillRect(0, 0, SIZE, SIZE);

    logo(157, 14, 46);

    // The question, on the right like a sent message.
    const question = "What time is it?";
    const bubbleWidth = width(question, 16) + 28;
    const right = now.circle ? 300 : 338;
    pill(right - bubbleWidth, 70, bubbleWidth, 30, C.bubble);
    write(question, right - bubbleWidth + 14, 85, 16);

    // The answer. The colon blinks once a second.
    const timeX = (SIZE - width(`${now.hours}:${now.minutes}`, 60, 700)) / 2;
    const colonX = timeX + width(now.hours, 60, 700);
    write(now.hours, timeX, 134, 60, C.white, 700);
    if (now.colon) write(":", colonX, 134, 60, C.white, 700);
    write(now.minutes, colonX + width(":", 60, 700), 134, 60, C.white, 700);

    centered([[`It's ${WEEKDAYS[now.day]}, ${Number(now.dd)} ${now.month}.`, C.white]], 176, 18);
    centered([["You've walked ", C.white], [`${now.steps} steps`, C.white, 700]], 203, 18);

    const goal = Math.floor((now.steps / now.stepGoal) * 100);
    const end = centered([[`${goal}% of your goal.`, C.white]], 227, 18);
    if (now.colon) pill(end + 5, 221, 12, 12, C.white); // typing cursor

    centered(
      [["♥ ", C.red], [`${now.heartRate} bpm  ·  `, C.gray], [`${now.battery}% `, C.green], ["battery", C.gray]],
      254,
      16
    );

    inputBar();
    centered([["ChatGPT can make mistakes.", C.gray]], 333, 12);
  }

  return { id: "chatgpt", name: "ChatGPT", draw };
})();
