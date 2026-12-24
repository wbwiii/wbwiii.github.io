// Publications page background: slow-drifting stars and an occasional supernova
// that scatters p nuclei, the rare isotopes the 102Pd paper is about.
(() => {
  const canvas = document.getElementById("starfield");
  const button = document.getElementById("starfield-pause");
  if (!canvas || !button) return;

  const ctx = canvas.getContext("2d");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const P_NUCLEI = ["⁷⁴Se", "⁷⁸Kr", "⁸⁴Sr", "⁹²Mo", "⁹⁶Ru", "¹⁰⁶Cd", "¹¹²Sn", "¹²⁴Xe", "¹³⁰Ba", "¹⁴⁴Sm", "¹⁹⁰Pt", "¹⁹⁶Hg"];
  const LIFE = 8; // seconds a supernova lasts
  const GAP = 6; // seconds of quiet between them

  let width = 0;
  let height = 0;
  let column = { left: 0, right: 0 };
  let stars = [];
  let nova = null;
  let quiet = 1; // the first one goes off soon after the page opens
  let time = 0;
  let last = 0;
  let frame = 0;
  let paused = still.matches;
  let colors = {};

  const random = (min, max) => min + Math.random() * (max - min);

  const readColors = () => {
    const css = getComputedStyle(canvas);
    const get = (name) => css.getPropertyValue(name).trim();
    colors = { star: get("--star"), warm: get("--star-warm"), accent: get("--star-accent"), font: getComputedStyle(document.body).fontFamily };
  };

  const makeStars = () => {
    const count = Math.min(700, Math.round((width * height) / 2400));
    stars = Array.from({ length: count }, () => {
      const depth = Math.random() ** 3; // mostly small, distant stars
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        depth,
        r: 0.5 + depth * 1.5,
        warm: Math.random() < 0.18,
        phase: random(0, 6.28),
        rate: random(0.4, 1.4),
      };
    });
  };

  // Everything is fainter behind the text column, so the papers stay readable.
  const dim = (x) => (x > column.left && x < column.right ? 0.4 : 1);

  const explode = () => {
    const margin = column.left;
    const roomy = margin > 130;
    const x = roomy ? (Math.random() < 0.5 ? margin * 0.5 : width - margin * 0.5) : random(width * 0.2, width * 0.8);
    // Without side margins (phones, small windows) names would collide with the text.
    const labels = roomy ? [...P_NUCLEI.sort(() => Math.random() - 0.5).slice(0, 7), "¹⁰²Pd"] : [];
    const turn = random(0, 6.28);
    nova = {
      x,
      y: random(height * 0.25, height * 0.75),
      age: 0,
      size: roomy ? Math.max(120, margin * 0.75) : 130,
      halfWidth: roomy ? margin * 0.5 - 30 : 130, // keeps names on screen and off the text
      nuclei: labels.map((text, i) => ({ text, angle: turn + (i / labels.length) * 6.28 + random(-0.2, 0.2), reach: random(0.6, 1) })),
      sparks: Array.from({ length: 46 }, () => ({ angle: random(0, 6.28), reach: random(0.25, 1.15), r: random(0.6, 1.7) })),
    };
  };

  const drawStars = () => {
    const scroll = window.scrollY;
    for (const s of stars) {
      // Nearer stars drift and scroll a little faster than far ones.
      const x = (s.x + time * (1 + s.depth * 5)) % width;
      const y = (((s.y - scroll * (0.03 + s.depth * 0.12)) % height) + height) % height;
      ctx.globalAlpha = (0.3 + s.depth * 0.6) * (0.75 + 0.25 * Math.sin(s.phase + time * s.rate)) * dim(x);
      ctx.fillStyle = s.warm ? colors.warm : colors.star;
      ctx.beginPath();
      ctx.arc(x, y, s.r, 0, 6.29);
      ctx.fill();
    }
  };

  const drawNova = () => {
    if (!nova) return;
    const { x, y, age, size, halfWidth } = nova;
    const spread = 1 - Math.exp(-age * 0.75); // fast at first, then coasting
    const fade = Math.min(1, (LIFE - age) / 3);

    // A soft flash that swells and fades. It never flickers.
    const flash = Math.min(1, age / 0.5) * Math.exp(-Math.max(0, age - 0.5) * 0.9);
    const glowSize = size * (0.35 + spread * 0.5);
    const glow = ctx.createRadialGradient(x, y, 0, x, y, glowSize);
    glow.addColorStop(0, colors.accent);
    glow.addColorStop(1, "rgba(255, 140, 110, 0)");
    ctx.globalAlpha = flash * 0.6 * dim(x);
    ctx.fillStyle = glow;
    ctx.fillRect(x - glowSize, y - glowSize, glowSize * 2, glowSize * 2);

    for (const p of nova.sparks) {
      const px = x + Math.cos(p.angle) * p.reach * size * spread;
      const py = y + Math.sin(p.angle) * p.reach * size * spread;
      ctx.globalAlpha = 0.75 * fade * dim(px);
      ctx.fillStyle = p.r > 1.1 ? colors.accent : colors.warm;
      ctx.beginPath();
      ctx.arc(px, py, p.r, 0, 6.29);
      ctx.fill();
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const n of nova.nuclei) {
      const own = n.text === "¹⁰²Pd";
      const nx = x + Math.cos(n.angle) * n.reach * halfWidth * spread;
      const ny = y + Math.sin(n.angle) * n.reach * size * spread;
      ctx.globalAlpha = Math.min(1, Math.max(0, age - 0.4)) * fade * (own ? 1 : 0.7) * dim(nx);
      ctx.fillStyle = own ? colors.accent : colors.star;
      ctx.font = `${own ? "700 17px" : "500 14px"} ${colors.font}`;
      ctx.fillText(n.text, nx, ny);
    }
  };

  const draw = () => {
    ctx.clearRect(0, 0, width, height);
    drawStars();
    drawNova();
    ctx.globalAlpha = 1;
  };

  const tick = (now) => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    time += dt;
    if (nova) {
      nova.age += dt;
      if (nova.age >= LIFE) {
        nova = null;
        quiet = GAP;
      }
    } else if ((quiet -= dt) <= 0) {
      explode();
    }
    draw();
    frame = requestAnimationFrame(tick);
  };

  const setPaused = (value) => {
    paused = value;
    button.textContent = paused ? "Play background" : "Pause background";
    cancelAnimationFrame(frame);
    last = performance.now();
    if (paused) draw();
    else frame = requestAnimationFrame(tick);
  };

  const resize = () => {
    const newWidth = document.documentElement.clientWidth;
    const newHeight = window.innerHeight;
    // Phones change height as the address bar hides, so keep the same stars then.
    const reseed = newWidth !== width || newHeight > height;
    width = newWidth;
    height = newHeight;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const box = document.querySelector(".post").getBoundingClientRect();
    column = { left: box.left - 12, right: box.right + 12 };
    if (reseed) {
      makeStars();
      nova = null;
    }
    draw();
  };

  button.addEventListener("click", () => setPaused(!paused));
  still.addEventListener("change", () => setPaused(still.matches));
  window.addEventListener("resize", resize);
  window.addEventListener("scroll", () => paused && draw(), { passive: true });
  new MutationObserver(() => {
    readColors();
    draw();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  readColors();
  resize();
  setPaused(paused);
})();
