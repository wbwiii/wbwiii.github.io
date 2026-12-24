// Home page header: a simulated NaI(Tl) gamma-ray spectrum drawn as a mountain
// ridge at sunset. Counts build up live, and a snowboarder rides the ridgeline.
(() => {
  const hero = document.querySelector(".hero");
  const canvas = document.getElementById("spectrum");
  if (!hero || !canvas) return;

  const ctx = canvas.getContext("2d");
  const backdrop = document.createElement("canvas");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const pauseButton = document.getElementById("spectrum-pause");

  const E_MIN = 60; // keV
  const E_MAX = 1560;
  const BINS = 170;
  const START_COUNTS = 9000;
  const COUNTS_PER_SECOND = 900;
  const PEAKS = [
    { energy: 662, label: "Cs-137" },
    { energy: 1173, label: "Co-60" },
    { energy: 1332, label: "Co-60" },
  ];

  // Detector resolution: about 7% FWHM at 662 keV, scaling with sqrt(E).
  const sigma = (e) => 20 * Math.sqrt(e / 662);
  const gauss = (e, mean, s) => Math.exp(-((e - mean) ** 2) / (2 * s * s));
  const plateau = (e, edge) => 1 / (1 + Math.exp((e - edge) / 16));
  const energyOf = (bin) => E_MIN + ((bin + 0.5) / BINS) * (E_MAX - E_MIN);

  // Photopeaks + Compton plateaus + backscatter + room background.
  const model = (e) =>
    1.0 * gauss(e, 662, sigma(662)) +
    0.34 * gauss(e, 1173, sigma(1173)) +
    0.29 * gauss(e, 1332, sigma(1332)) +
    0.15 * plateau(e, 477) +
    0.045 * plateau(e, 963) +
    0.035 * plateau(e, 1118) +
    0.12 * gauss(e, 190, 32) +
    0.22 * Math.exp(-e / 260) +
    0.004;

  const cumulative = [];
  let total = 0;
  for (let i = 0; i < BINS; i++) cumulative.push((total += model(energyOf(i))));

  const randomBin = () => {
    const r = Math.random() * total;
    let lo = 0;
    let hi = BINS - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cumulative[mid] < r) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  const randomNormal = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

  let width = 0;
  let height = 0;
  let base = 0; // y of the energy axis
  let peakHeight = 0;
  let colors = {};
  let counts = new Float64Array(BINS);
  let scaleMax = 1;
  let photons = [];
  let pointer = null;
  let paused = still.matches;
  let visible = true;
  let last = 0;
  let owed = 0;
  let frame = 0;
  const rider = { x: 0, y: 0, vy: 0, spin: 0, angle: 0, air: false, wait: 0 };

  const addCounts = (n) => {
    for (let i = 0; i < n; i++) counts[randomBin()]++;
  };
  // Square-root scale, so the small peaks still read as mountains.
  const heightOf = (count) => Math.sqrt(count / scaleMax) * peakHeight;
  const xOfEnergy = (e) => ((e - E_MIN) / (E_MAX - E_MIN)) * width;
  const binAt = (x) => Math.min(BINS - 1, Math.max(0, Math.floor((x / width) * BINS)));

  const smoothCount = (bin) => {
    let sum = 0;
    let n = 0;
    for (let i = Math.max(0, bin - 2); i <= Math.min(BINS - 1, bin + 2); i++) {
      sum += counts[i];
      n++;
    }
    return sum / n;
  };
  const groundAt = (x) => {
    const p = (x / width) * BINS - 0.5;
    const i = Math.max(0, Math.min(BINS - 2, Math.floor(p)));
    const t = Math.min(1, Math.max(0, p - i));
    return base - heightOf(smoothCount(i) * (1 - t) + smoothCount(i + 1) * t);
  };

  const readColors = () => {
    const css = getComputedStyle(hero);
    const get = (name) => css.getPropertyValue(name).trim();
    colors = {
      sun: get("--hero-sun"),
      glow: get("--hero-glow"),
      glowEnd: get("--hero-glow-end"),
      far: get("--hero-far"),
      mid: get("--hero-mid"),
      snow: get("--hero-snow"),
      shade: get("--hero-shade"),
      rock: get("--hero-rock"),
      ground: get("--hero-ground"),
      photon: get("--hero-photon"),
      jacket: get("--hero-jacket"),
    };
  };

  // Sun and distant ranges never change between resizes, so draw them once.
  const drawBackdrop = () => {
    const c = backdrop.getContext("2d");
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, backdrop.width, backdrop.height);
    c.scale(backdrop.width / width, backdrop.height / height);
    const sx = width * 0.57; // over the valley between cesium and cobalt
    const sy = base - peakHeight * 0.78;
    const r = Math.max(38, Math.min(width, height) * 0.095);
    const glow = c.createRadialGradient(sx, sy, r * 0.8, sx, sy, r * 5);
    glow.addColorStop(0, colors.glow);
    glow.addColorStop(1, colors.glowEnd);
    c.fillStyle = glow;
    c.fillRect(0, 0, width, height);
    c.fillStyle = colors.sun;
    c.beginPath();
    c.arc(sx, sy, r, 0, 2 * Math.PI);
    c.fill();

    const range = (color, level, size, seed) => {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(0, height);
      for (let x = 0; x <= width + 6; x += 6) {
        const u = x / 210 + seed;
        const ridge = Math.abs(Math.sin(u)) * 0.55 + Math.abs(Math.sin(u * 2.3 + 1)) * 0.3 + Math.abs(Math.sin(u * 5.1)) * 0.12;
        c.lineTo(x, base - level - ridge * size);
      }
      c.lineTo(width, height);
      c.fill();
    };
    range(colors.far, peakHeight * 0.3, peakHeight * 0.42, 0.6);
    range(colors.mid, peakHeight * 0.12, peakHeight * 0.36, 4.2);
  };

  const label = (text, x, y, align = "center") => {
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
  };

  const drawRidge = () => {
    const step = width / BINS;
    const face = ctx.createLinearGradient(0, base - peakHeight, 0, base);
    face.addColorStop(0, colors.snow);
    face.addColorStop(0.5, colors.snow);
    face.addColorStop(0.62, colors.shade);
    face.addColorStop(0.68, colors.rock);
    face.addColorStop(1, colors.ground);
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.moveTo(0, base);
    for (let i = 0; i < BINS; i++) {
      const y = base - heightOf(counts[i]);
      ctx.lineTo(i * step, y);
      ctx.lineTo((i + 1) * step, y);
    }
    ctx.lineTo(width, base);
    ctx.fill();

    ctx.fillStyle = colors.ground;
    ctx.fillRect(0, base - 0.5, width, height - base + 1);
  };

  const drawLabels = () => {
    const small = width < 600;
    ctx.fillStyle = "#fff";
    ctx.font = `500 13px ${getComputedStyle(document.body).fontFamily}`;
    for (let e = small ? 400 : 200; e < E_MAX - 60; e += small ? 400 : 200) {
      const x = xOfEnergy(e);
      ctx.fillRect(x - 0.5, base, 1, 6);
      label(small ? `${e}` : `${e} keV`, x, base + 21);
    }
    for (const peak of PEAKS) {
      // On phones the two cobalt peaks are too close for two labels.
      if (small && peak.energy === 1332) continue;
      const x = xOfEnergy(peak.energy);
      const y = groundAt(x) - 44;
      label(small ? peak.label : `${peak.label}, ${peak.energy}`, x, y);
      ctx.fillRect(x - 0.5, y + 7, 1, 14);
    }
  };

  const drawPointer = () => {
    if (!pointer) return;
    const bin = binAt(pointer.x);
    ctx.fillStyle = "#fff";
    ctx.fillRect(pointer.x - 0.5, base - peakHeight * 0.95, 1, peakHeight * 0.95);
    ctx.font = `600 14px ${getComputedStyle(document.body).fontFamily}`;
    const right = pointer.x > width - 190;
    const text = `${Math.round(energyOf(bin))} keV, ${Math.round(counts[bin]).toLocaleString()} counts`;
    label(text, pointer.x + (right ? -10 : 10), base - peakHeight * 0.95 + 12, right ? "right" : "left");
  };

  const drawPhotons = () => {
    ctx.fillStyle = colors.photon;
    for (const p of photons) ctx.fillRect(p.x - 1, p.y - 12, 2, 12);
  };

  const drawRider = () => {
    if (rider.wait > 0) return;
    const s = width < 600 ? 0.85 : 1.1;
    ctx.save();
    ctx.translate(rider.x, rider.y);
    ctx.rotate(rider.angle + rider.spin);
    ctx.scale(s, s);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const line = (color, w, points) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath();
      points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    };
    const dark = "#14202f";
    line(dark, 3, [[-14, -4], [-11, -1.5], [11, -1.5], [14, -4]]); // board
    line(dark, 4, [[-6, -3], [-5, -9], [-1, -13], [4, -9], [6, -3]]); // legs
    line(colors.jacket, 6.5, [[-1, -14], [2, -21]]); // jacket
    line(colors.jacket, 3, [[-9, -19], [1, -20], [11, -17]]); // arms
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(4, -27.5, 4, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();
  };

  const moveRider = (dt) => {
    if (rider.wait > 0) {
      rider.wait -= dt;
      if (rider.wait <= 0) Object.assign(rider, { x: 0, y: groundAt(0), vy: 0, spin: 0, angle: 0, air: false });
      return;
    }
    const slope = (groundAt(rider.x + 8) - groundAt(rider.x - 8)) / 16; // positive is downhill
    const vx = Math.max(70, width / 11) * (rider.air ? 1.15 : 1 + Math.max(-0.35, Math.min(0.5, slope * 0.4)));
    const before = rider.y;
    rider.x += vx * dt;
    rider.vy += 420 * dt;
    rider.y += rider.vy * dt;
    const ground = groundAt(rider.x);
    if (rider.y >= ground - 1) {
      rider.y = ground;
      // Carry some of the climb into the jump at the top of a peak.
      rider.vy = Math.max(-190, Math.min(60, ((ground - before) / dt) * 0.8));
      rider.air = false;
      rider.spin = 0;
      const target = Math.max(-0.9, Math.min(0.9, Math.atan(slope)));
      rider.angle += (target - rider.angle) * Math.min(1, dt * 12);
    } else if (ground - rider.y > 14) {
      rider.air = true;
      rider.angle *= 1 - Math.min(1, dt * 3);
    }
    if (rider.x > width + 30) rider.wait = 1.2;
  };

  const updateScale = (ease) => {
    let max = 1;
    for (const c of counts) if (c > max) max = c;
    scaleMax += (max * 1.03 - scaleMax) * ease;
  };

  const draw = () => {
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(backdrop, 0, 0, width, height);
    drawPhotons();
    drawRidge();
    drawLabels();
    drawPointer();
    drawRider();
  };

  const tick = (now) => {
    frame = 0;
    const dt = Math.min(0.04, (now - last) / 1000 || 0.016);
    last = now;
    owed += COUNTS_PER_SECOND * dt;
    addCounts(Math.floor(owed));
    owed %= 1;
    if (photons.length < 26 && Math.random() < dt * 22) {
      photons.push({ bin: randomBin(), y: base - peakHeight * 1.15, x: -9, n: 1 });
    }
    for (const p of photons) {
      p.y += height * 0.95 * dt;
      p.x = ((p.bin + 0.5) / BINS) * width;
      p.done = p.y > base - heightOf(counts[p.bin]);
      if (p.done) counts[p.bin] += p.n;
    }
    photons = photons.filter((p) => !p.done);
    updateScale(Math.min(1, dt * 4));
    moveRider(dt);
    draw();
    schedule();
  };
  const schedule = () => {
    if (!frame && !paused && visible) frame = requestAnimationFrame(tick);
  };

  const dropSource = (energy) => {
    let sum = 0;
    for (const c of counts) sum += c;
    const size = Math.round(sum * 0.05);
    const s = sigma(energy);
    const bins = Array.from({ length: 40 }, () => binAt(xOfEnergy(energy + randomNormal() * s)));
    if (paused) {
      for (const bin of bins) counts[bin] += size / 40;
      updateScale(1);
      draw();
      return;
    }
    for (const bin of bins) photons.push({ bin, y: base - peakHeight * (1.15 + Math.random() * 0.4), x: -9, n: size / 40 });
  };

  const setPaused = (value) => {
    paused = value;
    pauseButton.textContent = paused ? "Play" : "Pause";
    last = performance.now();
    if (paused && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    schedule();
  };

  const reset = () => {
    counts = new Float64Array(BINS);
    photons = [];
    addCounts(START_COUNTS);
    updateScale(1);
    // Start mid-run, on the way down from the cesium peak.
    Object.assign(rider, { x: width * 0.2, y: 0, vy: 0, spin: 0, angle: 0, air: false, wait: 0 });
    rider.y = groundAt(rider.x);
    draw();
  };

  const resize = () => {
    const oldWidth = width;
    width = hero.clientWidth;
    height = hero.clientHeight;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    for (const c of [canvas, backdrop]) {
      c.width = Math.round(width * ratio);
      c.height = Math.round(height * ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    base = height - 36;
    peakHeight = height * 0.42;
    if (oldWidth) rider.x *= width / oldWidth;
    rider.y = groundAt(rider.x);
    drawBackdrop();
    draw();
  };

  const locate = (event) => {
    const box = canvas.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };
  canvas.addEventListener("pointermove", (event) => {
    pointer = event.pointerType === "mouse" ? locate(event) : null;
    if (paused) draw();
  });
  canvas.addEventListener("pointerleave", () => {
    pointer = null;
    if (paused) draw();
  });
  canvas.addEventListener("click", (event) => dropSource(energyOf(binAt(locate(event).x))));
  document.getElementById("spectrum-drop").addEventListener("click", () => dropSource(300 + Math.random() * 1150));
  document.getElementById("spectrum-reset").addEventListener("click", reset);
  pauseButton.addEventListener("click", () => setPaused(!paused));
  still.addEventListener("change", () => setPaused(still.matches));

  new ResizeObserver(resize).observe(hero);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    last = performance.now();
    schedule();
  }).observe(hero);
  new MutationObserver(() => {
    readColors();
    drawBackdrop();
    draw();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  readColors();
  resize();
  reset();
  setPaused(paused);
})();
