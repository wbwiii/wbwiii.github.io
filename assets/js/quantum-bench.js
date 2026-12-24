// Projects page background: a quantum optics bench. Single photons enter a
// Mach-Zehnder interferometer that frames the project list, travel both arms at
// once, and are found at one detector with probability set by the phase plate:
// P(D1) = cos^2(phase / 2), P(D2) = sin^2(phase / 2).
(() => {
  const canvas = document.getElementById("quantum-bench");
  const button = document.getElementById("bench-pause");
  if (!canvas || !button) return;

  const SPEED = 330; // px per second
  const EVERY = 1.05; // seconds between photons
  const HOLE = 34; // spacing of the threaded holes in the table

  const projects = [...document.querySelectorAll(".work-list li")];
  const footer = document.querySelector("footer");
  const post = document.querySelector(".post");
  let colors = {};
  let column = { left: 0, right: 0 };
  let roomy = false;
  let g = {}; // positions of the optics
  let photons = [];
  let clicks = [0, 0];
  let flash = [0, 0];
  let phase = 0.8;
  let target = null;
  let next = 0.2;

  const theme = () => {
    const css = getComputedStyle(canvas);
    const get = (name) => css.getPropertyValue(name).trim();
    colors = { ink: get("--bench-ink"), photon: get("--bench-photon"), glass: get("--bench-glass"), font: getComputedStyle(document.body).fontFamily };
  };

  // The frame is anchored to the content, so beams never cross the text on scroll.
  const place = (width) => {
    const top = post.getBoundingClientRect().top - 18;
    const bottom = footer.getBoundingClientRect().top - 34;
    const x1 = roomy ? column.left - 46 : 9;
    const x2 = roomy ? column.right + 46 : width - 9;
    g = { x1, x2, y1: top, y2: bottom, laser: roomy ? x1 - 48 : -10, d1: roomy ? x2 + 52 : width + 10, d2: bottom + (roomy ? 52 : 20) };
    g.enter = g.x1 - g.laser;
    g.arm = g.x2 - g.x1 + (g.y2 - g.y1);
  };

  const resize = (width) => {
    const box = post.getBoundingClientRect();
    column = { left: box.left, right: box.right };
    roomy = column.left > 140;
    place(width);
    // Open mid-experiment, with photons already in flight.
    if (!photons.length) photons = [0.15, 0.55, 0.85].map((t) => ({ s: g.enter + g.arm * t, port: -1 }));
  };

  const update = (dt) => {
    if (target === null) {
      phase += dt * 0.3;
    } else {
      const gap = Math.atan2(Math.sin(target - phase), Math.cos(target - phase));
      phase += gap * Math.min(1, dt * 4);
    }
    next -= dt;
    if (next <= 0) {
      photons.push({ s: 0, port: -1 });
      next = EVERY;
    }
    for (const p of photons) {
      p.s += SPEED * dt;
      const past = p.s - g.enter - g.arm;
      if (past < 0) continue;
      if (p.port < 0) p.port = Math.random() < Math.cos(phase / 2) ** 2 ? 0 : 1;
      if (past > (p.port ? g.d2 - g.y2 : g.d1 - g.x2)) {
        clicks[p.port]++;
        flash[p.port] = 1;
        p.done = true;
      }
    }
    photons = photons.filter((p) => !p.done);
    flash = flash.map((f) => Math.max(0, f - dt * 1.8));
  };

  const draw = (ctx, width, height) => {
    place(width);
    const { x1, x2, y1, y2, laser, d1, d2 } = g;
    const line = (points, w = 1.5) => {
      ctx.lineWidth = w;
      ctx.beginPath();
      points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    };

    // The table: rows of threaded holes, fainter under the text.
    ctx.fillStyle = colors.ink;
    const shift = (window.scrollY * 0.3) % HOLE;
    for (let x = HOLE / 2; x < width; x += HOLE) {
      ctx.globalAlpha = x > column.left - 8 && x < column.right + 8 ? 0.1 : 0.26;
      for (let y = HOLE / 2 - shift; y < height + HOLE; y += HOLE) {
        ctx.beginPath();
        ctx.arc(x, y, 1.7, 0, 6.29);
        ctx.fill();
      }
    }

    // Beam paths.
    ctx.strokeStyle = colors.photon;
    ctx.globalAlpha = 0.28;
    line([[laser, y1], [x2, y1], [x2, d2]]);
    line([[x1, y1], [x1, y2], [d1, y2]]);

    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const size = roomy ? 13 : 6;

    // Beam splitters are glass cubes; mirrors sit at the other two corners.
    for (const [x, y] of [[x1, y1], [x2, y2]]) {
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = colors.glass;
      ctx.fillRect(x - size, y - size, size * 2, size * 2);
      ctx.strokeStyle = colors.ink;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x - size, y - size, size * 2, size * 2);
      line([[x - size, y - size], [x + size, y + size]]);
    }
    ctx.globalAlpha = 0.75;
    for (const [x, y, side] of [[x2, y1, 1], [x1, y2, -1]]) {
      line([[x - size, y - size], [x + size, y + size]], roomy ? 4 : 3);
      if (!roomy) continue;
      // Mount and its two adjustment screws.
      const o = 7 * side;
      line([[x - 9 + o, y - 9 - o], [x + 9 + o, y + 9 - o]], 2);
      for (const k of [-6, 6]) line([[x + k + o, y + k - o], [x + k + o * 1.9, y + k - o * 1.9]], 3);
    }

    // Phase plate: a tilting disc in the left arm.
    const py = (y1 + y2) / 2;
    ctx.save();
    ctx.translate(x1, py);
    ctx.rotate(Math.sin(phase / 2) * 0.55);
    ctx.fillStyle = colors.glass;
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    ctx.ellipse(0, 0, roomy ? 20 : 7, roomy ? 5 : 3, 0, 0, 6.29);
    ctx.fill();
    ctx.globalAlpha = 0.65;
    ctx.stroke();
    ctx.restore();

    // Each photon is a little wave packet. In the arms it is in both places.
    const packet = (x, y, dx, dy, strength) => {
      const half = roomy ? 27 : 18;
      const tall = roomy ? 9 : 5;
      ctx.strokeStyle = colors.photon;
      ctx.globalAlpha = strength;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let u = -half; u <= half; u += 1.5) {
        const w = Math.exp(-((u / half) ** 2) * 4) * Math.cos(u * 0.62) * tall;
        const px = x + u * dx - w * dy;
        const pyy = y + u * dy + w * dx;
        u === -half ? ctx.moveTo(px, pyy) : ctx.lineTo(px, pyy);
      }
      ctx.stroke();
    };
    const across = x2 - x1;
    const down = y2 - y1;
    for (const p of photons) {
      const s = p.s - g.enter;
      if (s < 0) packet(laser + p.s, y1, 1, 0, 1);
      else if (s < g.arm) {
        s < across ? packet(x1 + s, y1, 1, 0, 0.7) : packet(x2, y1 + s - across, 0, 1, 0.7);
        s < down ? packet(x1, y1 + s, 0, 1, 0.7) : packet(x1 + s - down, y2, 1, 0, 0.7);
      } else if (p.port === 0) packet(x2 + s - g.arm, y2, 1, 0, 1);
      else packet(x2, y2 + s - g.arm, 0, 1, 1);
    }

    if (!roomy) return;

    // Laser and the two detectors, which light up when a photon lands.
    ctx.strokeStyle = colors.ink;
    ctx.fillStyle = colors.glass;
    ctx.globalAlpha = 0.95;
    ctx.fillRect(laser - 44, y1 - 11, 44, 22);
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(laser - 44, y1 - 11, 44, 22);
    line([[laser, y1 - 5], [laser + 5, y1 - 5], [laser + 5, y1 + 5], [laser, y1 + 5]]);

    [[d1, y2, 0], [x2, d2, Math.PI / 2]].forEach(([x, y, turn], i) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(turn);
      ctx.beginPath();
      ctx.moveTo(2, -12);
      ctx.arc(2, 0, 12, -Math.PI / 2, Math.PI / 2);
      ctx.closePath();
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = colors.glass;
      ctx.fill();
      ctx.globalAlpha = flash[i];
      ctx.fillStyle = colors.photon;
      ctx.fill();
      ctx.globalAlpha = 0.7;
      ctx.stroke();
      ctx.restore();
    });

    // Tools someone left on the table: a hex key and a ball driver.
    ctx.globalAlpha = 0.4;
    const ty = y1 + (y2 - y1) * 0.36;
    line([[x1 - 92, ty], [x1 - 58, ty + 58], [x1 - 46, ty + 51]], 4);
    line([[x2 + 48, ty + 86], [x2 + 66, ty + 34]], 3.5);
    line([[x2 + 66, ty + 34], [x2 + 78, ty - 2]], 11);

    ctx.fillStyle = colors.ink;
    ctx.globalAlpha = 0.85;
    ctx.font = `500 13px ${colors.font}`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText("laser", laser - 22, y1 + 26);
    ctx.textAlign = "right";
    ctx.fillText("phase plate", x1 - 27, py);
    ctx.font = `700 14px ${colors.font}`;
    ctx.textAlign = "center";
    ctx.fillText(`D1: ${clicks[0]}`, d1 + 6, y2 - 27);
    ctx.textAlign = "left";
    ctx.fillText(`D2: ${clicks[1]}`, x2 + 24, d2 + 6);
  };

  // Each project turns the phase plate: all D1, an even split, or all D2.
  projects.forEach((item, i) => {
    const turn = () => (target = [0, Math.PI / 2, Math.PI][i % 3]);
    const release = () => (target = null);
    item.addEventListener("pointerenter", turn);
    item.addEventListener("pointerleave", release);
    item.addEventListener("focusin", turn);
    item.addEventListener("focusout", release);
  });

  window.backgroundScene({ canvas, button, theme, resize, update, draw });
})();
