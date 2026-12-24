// Blog page background: a time-lapse of the sun going down over Washington, DC.
// Light mode runs from golden hour to dusk, dark mode from dusk into night.
// It moves by itself, and scrolling pushes it further along.
(() => {
  const canvas = document.getElementById("dc-sunset");
  const button = document.getElementById("sunset-pause");
  if (!canvas || !button) return;

  const CYCLE = 80; // seconds from start to end and back
  const SKY = [
    // top, upper, lower, horizon
    { at: 0, stops: ["#2f5288", "#665a96", "#ec8462", "#ffd488"] },
    { at: 0.5, stops: ["#182650", "#573a70", "#c9506a", "#ff9a5c"] },
    { at: 0.75, stops: ["#0b142b", "#1f2750", "#5a3a68", "#b4596a"] },
    { at: 1, stops: ["#060b17", "#0c152b", "#18233f", "#34426a"] },
  ];
  const LAND = [
    { at: 0, stops: ["#6b4a72", "#3a2f55"] },
    { at: 0.5, stops: ["#46305e", "#1f1d3d"] },
    { at: 1, stops: ["#141c33", "#080e1c"] },
  ];

  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const blend = (table, t) => {
    let i = 0;
    while (i < table.length - 2 && t > table[i + 1].at) i++;
    const a = table[i];
    const b = table[i + 1];
    const k = Math.min(1, Math.max(0, (t - a.at) / (b.at - a.at)));
    return a.stops.map((hex, j) => {
      const to = rgb(b.stops[j]);
      return `rgb(${rgb(hex).map((v, n) => Math.round(v + (to[n] - v) * k))})`;
    });
  };
  // Repeatable randomness, so the city looks the same after every resize.
  const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ramp = (t, from, to) => Math.min(1, Math.max(0, (t - from) / (to - from)));

  let range = [0, 0.6];
  let clock = 0;
  let stars = [];
  let blocks = [];
  let unit = 1; // px per foot of real height
  let shore = 0;
  let spots = {}; // where the landmarks stand

  const theme = () => {
    range = document.documentElement.dataset.theme === "dark" ? [0.55, 1] : [0, 0.6];
  };

  const resize = (width, height) => {
    shore = height - Math.min(64, height * 0.08);
    unit = Math.min(height * 0.27, width * 0.42) / 555; // the Washington Monument is 555 ft
    // On wide screens the monument, sun and Capitol stand clear of the post panel.
    const margin = document.querySelector(".post").getBoundingClientRect().left;
    spots =
      margin > 140
        ? { monument: margin * 0.3, sun: margin * 0.68, lincoln: width * 0.32, jefferson: width * 0.6, capitol: width - margin * 0.5 }
        : { monument: width * 0.2, sun: width * 0.44, lincoln: 0, jefferson: 0, capitol: width * 0.76 };
    const r = seeded(20008);
    stars = Array.from({ length: Math.round(width / 6) }, () => ({ x: r() * width, y: r() * height * 0.7, r: 0.5 + r() ** 3 * 1.3, phase: r() * 6.28 }));
    blocks = [];
    for (let x = -10; x < width; ) {
      const w = 26 + r() * 48;
      const h = (75 + r() * 65) * unit; // DC keeps its buildings low
      const windows = [];
      for (let wx = 6; wx < w - 7; wx += 8) for (let wy = 6; wy < h - 5; wy += 9) windows.push({ x: wx, y: wy, on: 0.42 + r() * 0.75 });
      blocks.push({ x, w, h, windows });
      x += w + (r() < 0.25 ? 10 + r() * 26 : 1);
    }
  };

  const update = (dt) => {
    clock += dt;
  };

  const monument = (ctx, x) => {
    const h = 555 * unit;
    const b = Math.max(5, 27 * unit);
    const t = b * 0.62;
    ctx.beginPath();
    ctx.moveTo(x - b, shore);
    ctx.lineTo(x - t, shore - h * 0.9);
    ctx.lineTo(x, shore - h);
    ctx.lineTo(x + t, shore - h * 0.9);
    ctx.lineTo(x + b, shore);
    ctx.fill();
  };
  const box = (ctx, x, w, top, bottom = 0) => ctx.fillRect(x - w / 2, shore - top, w, top - bottom);
  const dome = (ctx, x, y, rx, ry) => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, Math.PI, 0);
    ctx.fill();
  };
  const capitol = (ctx, x) => {
    const f = (feet) => feet * unit * 1.15;
    box(ctx, x, f(700), f(62));
    box(ctx, x - f(265), f(150), f(84));
    box(ctx, x + f(265), f(150), f(84));
    box(ctx, x, f(230), f(94));
    box(ctx, x, f(124), f(150));
    box(ctx, x, f(104), f(178));
    dome(ctx, x, shore - f(176), f(50), f(72));
    box(ctx, x, f(20), f(268), f(230));
    box(ctx, x, Math.max(2, f(7)), f(292), f(260));
  };
  // The two memorials are drawn a little over scale so they stay recognisable.
  const lincoln = (ctx, x, gap) => {
    const f = (feet) => feet * unit * 1.7;
    box(ctx, x, f(230), f(14));
    box(ctx, x, f(190), f(78), f(58));
    box(ctx, x, f(146), f(99), f(76));
    for (let i = 0; i < 12; i++) ctx.fillRect(x - f(93) + (i * f(180)) / 11, shore - f(60), f(7), f(48));
    ctx.save();
    ctx.globalAlpha = gap;
    ctx.fillStyle = "#ffd9a0";
    box(ctx, x, f(60), f(56), f(14));
    ctx.restore();
  };
  const jefferson = (ctx, x) => {
    const f = (feet) => feet * unit * 1.6;
    box(ctx, x, f(210), f(16));
    box(ctx, x, f(160), f(82), f(64));
    box(ctx, x, f(110), f(96), f(14));
    for (let i = 0; i < 10; i++) ctx.fillRect(x - f(78) + (i * f(150)) / 9, shore - f(66), f(7), f(52));
    dome(ctx, x, shore - f(94), f(54), f(40));
  };

  const draw = (ctx, width, height) => {
    const room = document.documentElement.scrollHeight - height;
    const scrolled = room > 0 ? window.scrollY / room : 0;
    const wave = (1 - Math.cos((clock / CYCLE) * 2 * Math.PI)) / 2;
    const t = range[0] + (range[1] - range[0]) * Math.min(1, 0.08 + wave * 0.92 + scrolled * 0.45);

    const [top, upper, lower, horizon] = blend(SKY, t);
    const sky = ctx.createLinearGradient(0, 0, 0, shore);
    sky.addColorStop(0, top);
    sky.addColorStop(0.42, upper);
    sky.addColorStop(0.76, lower);
    sky.addColorStop(1, horizon);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    const night = ramp(t, 0.55, 0.9);
    ctx.fillStyle = "#fff";
    for (const s of stars) {
      ctx.globalAlpha = night * (0.55 + 0.3 * Math.sin(s.phase + clock * 0.9)) * (1 - (s.y / height) * 0.9);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, 6.29);
      ctx.fill();
    }

    // The sun reaches the horizon just after dusk begins.
    const r = Math.max(30, Math.min(width, height) * 0.075);
    const sx = spots.sun;
    const sy = shore - r * 2.9 + ramp(t, 0, 0.62) * r * 4.2;
    ctx.globalAlpha = 1 - ramp(t, 0.6, 0.85);
    const glow = ctx.createRadialGradient(sx, sy, r * 0.7, sx, sy, r * 5.5);
    glow.addColorStop(0, "rgba(255, 220, 150, 0.6)");
    glow.addColorStop(1, "rgba(255, 220, 150, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#fff0c0";
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, 6.29);
    ctx.fill();
    ctx.globalAlpha = 1;

    const [far, near] = blend(LAND, t);
    const city = () => {
      ctx.fillStyle = far;
      if (spots.lincoln) {
        lincoln(ctx, spots.lincoln, night * 0.8);
        jefferson(ctx, spots.jefferson);
      }
      monument(ctx, spots.monument);
      capitol(ctx, spots.capitol);
      ctx.fillStyle = near;
      for (const b of blocks) ctx.fillRect(b.x, shore - b.h * 0.55, b.w, b.h * 0.55 + 1);
      ctx.fillStyle = "#ffd48a";
      for (const b of blocks) {
        for (const w of b.windows) {
          if (w.y > b.h * 0.55 - 6) continue;
          ctx.globalAlpha = ramp(t, w.on, w.on + 0.04) * 0.9;
          if (ctx.globalAlpha) ctx.fillRect(b.x + w.x, shore - b.h * 0.55 + w.y, 2.6, 3.6);
        }
      }
      ctx.globalAlpha = 1;
    };
    city();

    // The monument really does have red aircraft lights near its tip.
    const mx = spots.monument;
    ctx.fillStyle = "#ff5a4a";
    ctx.globalAlpha = night * (0.55 + 0.45 * Math.sin(clock * 2));
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(mx + side * Math.max(1.8, 7 * unit), shore - 555 * unit * 0.915, 1.6, 0, 6.29);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // The Potomac, with the city upside down in it.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, shore, width, height - shore);
    ctx.clip();
    ctx.fillStyle = lower;
    ctx.fillRect(0, shore, width, height - shore);
    ctx.translate(0, shore * 1.45);
    ctx.scale(1, -0.45);
    city();
    ctx.restore();
    ctx.fillStyle = near;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(0, shore, width, height - shore);
    ctx.fillStyle = horizon;
    for (let i = 0; i < 26; i++) {
      const y = shore + 5 + ((i * 7.3) % (height - shore - 6));
      const x = ((i * 0.381) % 1) * width + Math.sin(clock * 0.4 + i) * 9;
      ctx.globalAlpha = 0.4;
      ctx.fillRect(x, y, 22 + ((i * 13) % 40), 1.3);
    }
  };

  window.backgroundScene({ canvas, button, fps: 30, theme, resize, update, draw });
})();
