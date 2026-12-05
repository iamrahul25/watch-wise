// Nokia watch face: a glowing green backlit LCD like an old Nokia 1100, with the
// "connecting hands" start-up logo, the NOKIA wordmark and slanted segment digits.
const NokiaFace = (() => {
  const C = {
    lightCentre: "#d4f75a",
    lightMid: "#a6d935",
    lightEdge: "#6fa51f",
    ink: "#142208",
    ghost: "rgba(20, 34, 8, 0.012)",
    glow: "rgba(222, 255, 120, 0.9)",
  };
  const FONT = '"Arial Black", Impact, "Segoe UI", sans-serif';
  const SANS = 'Consolas, "Courier New", monospace';

  // seven segments: a top, b top right, c bottom right, d bottom, e bottom left, f top left, g middle
  const DIGITS = {
    0: "abcdef", 1: "bc", 2: "abdeg", 3: "abcdg", 4: "bcfg",
    5: "acdfg", 6: "acdefg", 7: "abc", 8: "abcdefg", 9: "abcdfg",
  };
  const W = 30;
  const H = 66;
  const T = 8;

  let ctx;

  function poly(points) {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
  }

  function hseg(x, y, len) {
    const h = T / 2;
    poly([[x, y], [x + h, y - h], [x + len - h, y - h], [x + len, y], [x + len - h, y + h], [x + h, y + h]]);
  }

  function vseg(x, y, len) {
    const h = T / 2;
    poly([[x, y], [x + h, y + h], [x + h, y + len - h], [x, y + len], [x - h, y + len - h], [x - h, y + h]]);
  }

  const SEGMENTS = {
    a: (x, y) => hseg(x + (T / 2 + 1.5), y, W - T - 3),
    d: (x, y) => hseg(x + (T / 2 + 1.5), y + H, W - T - 3),
    g: (x, y) => hseg(x + (T / 2 + 1.5), y + H / 2, W - T - 3),
    f: (x, y) => vseg(x, y + (T / 2 + 1.5), H / 2 - T - 3),
    b: (x, y) => vseg(x + W, y + (T / 2 + 1.5), H / 2 - T - 3),
    e: (x, y) => vseg(x, y + H / 2 + (T / 2 + 1.5), H / 2 - T - 3),
    c: (x, y) => vseg(x + W, y + H / 2 + (T / 2 + 1.5), H / 2 - T - 3),
  };

  function digit(value, x, y) {
    ctx.save();
    ctx.translate(value === 1 ? x - 12 : x, y + H); // a 1 sits left of centre so it never touches its neighbour
    ctx.transform(1, 0, -0.16, 1, 0, 0); // lean the digits like the real display
    ctx.translate(0, -H);
    for (const name of "abcdefg") {
      ctx.fillStyle = DIGITS[value].includes(name) ? C.ink : C.ghost;
      SEGMENTS[name](0, 0);
    }
    ctx.restore();
  }

  function text(value, x, y, size, font, weight = "", align = "center", colour = C.ink) {
    ctx.font = `${weight} ${size}px ${font}`.trim();
    ctx.fillStyle = colour;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillText(value, x, y);
  }

  // The start-up logo (two hands and the wordmark), traced from the phone's screen as a
  // 236 x 148 one-bit bitmap, packed 8 pixels to a byte.
  const LOGO_W = 236;
  const LOGO_H = 148;
  const LOGO_DATA =
    "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAfwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH4PAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD+DwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHzAA8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD8wEfAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA5IB3wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/wAA/8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAb8AAf/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHM0BABn/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/8AAw9/8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAd/AAM///AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAG4AAg7+//AAAAAAAAAAAAAAAAAAAAAAAAAAAAAADuAAOOPv/gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGQAAjf///4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAbgB2MHP//8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAGQAdnw/9/+AAAAAAAAAAAAAAAAAAAAAAAAAAAAANgAGb/////AAAAAAAAAAAAAAAAAAAAAAAAAAAAADAA4n3///+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwAOf/////wAAAAAAAAAAAAAAAAAAAAAAAAAAAABgAYHf////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AOH3////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMADv/////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAcMHP/////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAHDDz+////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAAd/////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAADjhx/////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAYw4cff3//gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHIMC+////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAjAMP////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAwD/////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAxgOXu///4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAM4Dn/v//8AAAAAAAAAAAAAAAAAAAAAAAAAAAAABwGAD/////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAJxxhw5/3//8AAAAAAAAAAAAAAAAAAAAAAAAAAAAHMYYMP/////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAEDL/////4AAAAAAAAAAAAAAAAAAAAAAAAAAAHAA4OOf+////wAAAAAAAAAAAAAAAAAAAAAAAAAABwMODjv/////8AAAAAAAAAAAAAAAAAAAAAAAAAAAcDhgwf//////AAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAx///////8AAAAAAAAAAAAAAAAAAAAAAAAAAHAAYc////////AAAAAAAAAAAAAAAAAAAAAAAAAABwAGH//////f/4AAAAAAAAAAAAAAAAAAAAAAAAAHAw4Oe/////////wAAAAAAAAAAAAAAAAAAAAAAABwMODnv//////P/8AAAAAAAAAAAAAAAAAAAAAAAAeDDg7///////j//gAAAAAAAAAAAAAAAAAAAAAAAAcABh7//////3HP//gAAAAAAAAAAAAAAAAAAAAABnN2f//////99wg//4AAAAAAAAAAAAAAAAAAAAAAdz7n/7/////P8AD//AAAAAAAAAAAAAAAAAAAAAAG/gBIP/v////OCMc///uAAAAAAAAAAAAAAAAAAAAP9+/n//////jh3HH///8AAAAAAAAAAAAAAAAAAAH///73/////84dzx////gAAAAAAAAAAAAAAAAAAHn2/8f//////xwHjgAP///gAAAAAAAAAAAAAAAAB9/v+cf////+8cB44EO///+AAAAAAAAAAAAAAAAAf///vD////f/BAeezjuH//wAAAAAAAAAAAAAAAAH///9Of/////6H//9/gB4P/AAAAAAAAAAAAAAAAB///vjn/////9x////4AEDP4AAAAAAAAAAAAAAAAff//Y78/f3++cP////+R/AeAAAAAAAAAAAAAAAAH///+w9/////3H///////4HgADGAAAAAAAAAAAHB9///8cf////8/v///////z4AAxzhgAAAAAAAABwffffnPPz//P/H7z////+D9+AAMX84AAAAAAAAAYG////7j+//3/ww8/////g//gAYAAAnEAAAAAMIwB/////w/vz97//+P////8P/4AGAAAfzgAAAMDGcAf////4Pw4/+///OODz+Hj/+ABjkDnMwAAADgRnAH3//3+3uO89sf//jg/8B4/8ADB/44AB/fzmBgIHB/////dzjvPbP//94f/Af//AAz///wwN385gYGBwf/////O+Ljwz/////PwH//wAO//8cMCACOYEB6YH/////nh3HnB/////g8d//AAZ////DAAAAA4cb2B/////x4Zx5wN////4Pvf/wAGf///8xgw4dGHO9wf////8+AIcYj////wD///8AB////ngYcOP4NvPcH//////sGMMN////8N///+ADn////8ACAAnnjw/B//////TBnHDf+H//Hf///AA7/////IMHDD//3vgf/////0wZx3H7jzzx/3//gAf/////3Dhx5//97wH//////5gAN/+4488////4AP//5///4gMO///34B//////+cAAf//+PPf///8AD//wf//+AAJf////wPf////+fYOP///zz3///8AA//4H///4MPP///78B3/////vHDr///j/9///8AAP/4H///+Dj3+//+/AN///////w6///x/////+AAD/8D////Aw//////wABv/////8w3//4f/////AAAfwB////BAf/////8AAD////8/8f4P4P////gAAAD8A/Hv/A5/////34AAAd//////HcD+H////4AAAAeAf///wO///////gAAAe////+/2HeP////gAAAAAAPn//8Afv/////8AAAAH//////hzn////wAAAAAAHh//4HP///////AAAAB//////6dx////4AAAAAAB4//+B3///////wAAAAB////3928f///wAAAAAAAMf/+AHv//////8AAAAAP///////////8AAAAAAAcf/4DB////////AAAAAAP///////////AAAAAAAHH/+Az////////8AAAAAD//////////4AAAAAAABz/+AN9////////AAAAAA//////////8AAAAAAAAD//P//////////gAAAAAAf////////DAAAAAAAAA/+D//////////wAAAAAAD////////wAAAAAAAABv/A//////////8AAAAAAAf///////4AAAAAAAAA/+Av//////////AAAAAAAAP//////AAAAAAAAAAP/Af//////////0AAAAAAAB//////wAAAAAAAAAB/wX///////x///AAAAAAAAD/////gAAAAAAAAAAP/P//////Dgf//QAAAAAAAAf////4AAAAAAAAAAB7z//////gAC9/0AAAAAAAAAAf//8AAAAAAAAAAAA+f//gAAAAAAB/AAAAAAAAAAAczAAAAAAAAAAAAAP///4AAAAAAAGAAAAAAAAAAAAAAAAAAAAAAAAAAD//+AAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAf//AAAAAAAAAHAAAAAAAAAAAAAAAAAAAAAAAAAAD/8AAAAAAAAAAwAAAAAAAAAAAAAAAAAAAAAAAAAAf+AAAAAAAAAAMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/8AD/Af///AfwAf8H8AAHwAAAAAAAAAAAAAAAAA//AA/wP///4H+AP/B/AAD/wAAAAAAAAAAAAAAAAP/wAP8D///+D/gH/w/4AA/8AAAAAAAAAAAAAAAAD/9AD/C////gf4B/8P8AAP/AAAAAAAAAAAAAAAAA//4A/x/////H+B//B/AAP/8AAAAAAAAAAAAAAAAP/+Af8f////x/g/+A/wAH//gAAAAAAAAAAAAAAAD//gH/H////8f4P/gH8AB//4AAAAAAAAAAAAAAAA///A/x/////H+P/4B/AAf/+AAAAAAAAAAAAAAAAP//4P8f8AA/x/n/wAfwAH//gAAAAAAAAAAAAAAAD//+D/H+AAP8f5/8AH8AB//4AAAAAAAAAAAAAAAA///4/x/AAD/H/f/AD/AB//+AAAAAAAAAAAAAAAAP9//P8/wAA/z//+AA/wA/8/8AAAAAAAAAAAAAAAD/f/z/P+AAP8///gAP8AP/P/AAAAAAAAAAAAAAAA/3/8/z/gAD/P//wAD/AH/z/wAAAAAAAAAAAAAAAP4///8/4AA/x//4AA/wB/8f8AAAAAAAAAAAAAAAD/H///v+AAP8///gAP+Af8D/AAAAAAAAAAAAAAAA/x///7/gAD/H//4AD/gH+A/wAAAAAAAAAAAAAAAP8P//8/4AA/x//+AA/wD/gP+AAAAAAAAAAAAAAAD/D///v+AAP8f//8AP+B////4AAAAAAAAAAAAAAA/wP//7/gAD/H+f/AD/gf///+AAAAAAAAAAAAAAAP8D//+/wAA/x/n/wA/wP////gAAAAAAAAAAAAAAD/AP//v////8f5//gP8D////+AAAAAAAAAAAAAAA/wB//7/////H+D/4D/A/////wAAAAAAAAAAAAAAf+Af/+/////x/g/+A/wP////8AAAAAAAAAAAAAAD/AD//n////4f4P/8P8P/4H//AAAAAAAAAAAAAAA/wAf/4////4H+B//D/n/8AP/wAAAAAAAAAAAAAAP8AD/+D///+B/gH/4/5/8AB/8AAAAAAAAAAAAAAD/AA//g////gf4B/+P+f/AAf/AAAAAAAAAAAAAAA/gAH/wP///wH8AP/h/H/wAD/wAAAAAAAAAAAAAAGAAAEAAA/AAAwABAQAAfwAAQwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==";

  let logoMask = null;
  function logo() {
    if (logoMask) return logoMask;
    const bytes = atob(LOGO_DATA);
    const canvas = document.createElement("canvas");
    canvas.width = LOGO_W;
    canvas.height = LOGO_H;
    const g = canvas.getContext("2d");
    const image = g.createImageData(LOGO_W, LOGO_H);
    for (let n = 0; n < LOGO_W * LOGO_H; n++) {
      if (n % LOGO_W < 10 && n < LOGO_W * 10) continue; // stray dots from the photo's screen edge
      if (!((bytes.charCodeAt(n >> 3) >> (7 - (n & 7))) & 1)) continue;
      image.data.set([20, 34, 8, 255], n * 4);
    }
    g.putImageData(image, 0, 0);
    logoMask = canvas;
    return canvas;
  }

  function signal(x, y) {
    ctx.fillStyle = C.ink;
    for (let i = 0; i < 4; i++) ctx.fillRect(x + i * 5, y - 3 - i * 3, 3, 3 + i * 3);
  }

  function battery(x, y, level) {
    const bars = Math.max(1, Math.round((level / 100) * 4));
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i < bars ? C.ink : C.ghost;
      ctx.fillRect(x + i * 5, y - 3 - (3 - i) * 3, 3, 3 + (3 - i) * 3);
    }
  }

  function screen(t) {
    // Backlight: bright in the middle, falling off towards the rim.
    const g = ctx.createRadialGradient(180, 170, 10, 180, 180, 250);
    g.addColorStop(0, C.lightCentre);
    g.addColorStop(0.55, C.lightMid);
    g.addColorStop(1, C.lightEdge);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 360, 360);

    // The glow breathes very slightly, like a backlight flickering.
    const pulse = 0.5 + 0.5 * Math.sin(t * 1.4);
    const bloom = ctx.createRadialGradient(180, 175, 0, 180, 175, 190);
    bloom.addColorStop(0, `rgba(235, 255, 140, ${0.25 + 0.1 * pulse})`);
    bloom.addColorStop(1, "rgba(235, 255, 140, 0)");
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, 360, 360);

    // Faint LCD pixel rows
    ctx.fillStyle = "rgba(20, 40, 0, 0.045)";
    for (let y = 0; y < 360; y += 3) ctx.fillRect(0, y, 360, 1);
  }

  function draw(context, now) {
    ctx = context;
    const t = now.time / 1000;
    screen(t);

    // Ink glows softly onto the lit screen.
    ctx.shadowColor = "rgba(30, 70, 0, 0.45)";
    ctx.shadowBlur = 5;

    signal(112, 38);
    battery(228, 38, now.battery);

    // Connecting hands logo and NOKIA wordmark
    const logoScale = 0.76;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(logo(), (360 - LOGO_W * logoScale) / 2, 47, LOGO_W * logoScale, LOGO_H * logoScale);

    // Time
    const gap = 13;
    const colonW = 22;
    const total = 4 * W + gap * 2 + colonW + gap * 2;
    let x = (360 - total) / 2 + 5;
    const y = 174;
    const [h1, h2, m1, m2] = [...now.hours, ...now.minutes];
    digit(h1, x, y); x += W + gap;
    digit(h2, x, y); x += W + gap;
    if (now.colon) {
      ctx.fillStyle = C.ink;
      ctx.fillRect(x + 6 + 0.16 * H * 0.7, y + H * 0.3, 8, 8);
      ctx.fillRect(x + 4 + 0.16 * H * 0.34, y + H * 0.66, 8, 8);
    }
    x += colonW + gap;
    digit(m1, x, y); x += W + gap;
    digit(m2, x, y);

    text(`${now.day.toUpperCase()} ${now.dd}.${now.mm}.${now.year}`, 180, 264, 15, SANS, "bold");
    text(`STEPS ${now.steps}   HR ${now.heartRate}`, 180, 289, 12, SANS, "bold");

    // Soft key label
    ctx.shadowBlur = 0;
    ctx.fillStyle = C.ink;
    ctx.fillRect(130, 305, 100, 1.5);
    text("Menu", 180, 322, 14, SANS, "bold");
  }

  return { id: "nokia", name: "Nokia", animated: true, draw };
})();
