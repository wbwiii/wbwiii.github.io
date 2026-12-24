// Repos page background: a small neural network (2-8-8-1) that really trains in
// the browser. The page color is its current prediction at every point, and the
// side panels show the training loop, the live weights and the loss.
(() => {
  // --- network
  const LAYERS = [2, 8, 8, 1];
  const RATE = 0.02;

  const makeNet = () => {
    const layers = LAYERS.slice(1).map((n, l) => {
      const m = LAYERS[l];
      const size = n * (m + 1); // weights, then one bias, for each unit
      const w = Float64Array.from({ length: size }, () => (Math.random() * 2 - 1) * Math.sqrt(3 / m));
      return { n, m, w, g: new Float64Array(size), m1: new Float64Array(size), m2: new Float64Array(size), out: new Float64Array(n), d: new Float64Array(n) };
    });
    let steps = 0;

    const forward = (x, y) => {
      let input = [x, y];
      layers.forEach((L, l) => {
        for (let i = 0; i < L.n; i++) {
          const row = i * (L.m + 1);
          let sum = L.w[row + L.m];
          for (let j = 0; j < L.m; j++) sum += L.w[row + j] * input[j];
          L.out[i] = l === layers.length - 1 ? 1 / (1 + Math.exp(-sum)) : Math.tanh(sum);
        }
        input = L.out;
      });
      return input[0];
    };

    // One full-batch step: forward, backpropagate, then an Adam update.
    const train = (points) => {
      let loss = 0;
      let right = 0;
      for (const L of layers) L.g.fill(0);
      for (const p of points) {
        const out = forward(p.x, p.y);
        loss -= Math.log(Math.max(1e-9, p.label ? out : 1 - out));
        if (out > 0.5 === !!p.label) right++;
        layers[layers.length - 1].d[0] = out - p.label;
        for (let l = layers.length - 1; l >= 0; l--) {
          const L = layers[l];
          const input = l ? layers[l - 1].out : [p.x, p.y];
          if (l) layers[l - 1].d.fill(0);
          for (let i = 0; i < L.n; i++) {
            const row = i * (L.m + 1);
            for (let j = 0; j < L.m; j++) {
              L.g[row + j] += L.d[i] * input[j];
              if (l) layers[l - 1].d[j] += L.d[i] * L.w[row + j];
            }
            L.g[row + L.m] += L.d[i];
          }
          if (l) for (let j = 0; j < L.m; j++) layers[l - 1].d[j] *= 1 - input[j] ** 2;
        }
      }
      steps++;
      for (const L of layers) {
        for (let k = 0; k < L.w.length; k++) {
          const g = L.g[k] / points.length;
          L.m1[k] = 0.9 * L.m1[k] + 0.1 * g;
          L.m2[k] = 0.999 * L.m2[k] + 0.001 * g * g;
          L.w[k] -= (RATE * (L.m1[k] / (1 - 0.9 ** steps))) / (Math.sqrt(L.m2[k] / (1 - 0.999 ** steps)) + 1e-8);
        }
      }
      return { loss: loss / points.length, accuracy: right / points.length };
    };
    return { layers, forward, train };
  };

  const jitter = (s) => (Math.random() + Math.random() - 1) * s;
  const DATASETS = [
    // two spirals
    (i, n, label) => {
      const t = Math.sqrt((i + 0.6) / n);
      const a = t * 5.2 + label * Math.PI;
      return [Math.cos(a) * t * 0.95 + jitter(0.05), Math.sin(a) * t * 0.95 + jitter(0.05)];
    },
    // two moons
    (i, n, label) => {
      const a = (i / n) * Math.PI;
      const s = label ? -1 : 1;
      return [Math.cos(a) * 0.6 * s + (label ? 0.3 : -0.3) + jitter(0.12), (Math.sin(a) * 0.75 - 0.22) * s + jitter(0.12)];
    },
    // a ring around a blob
    (i, n, label) => {
      const a = (i / n) * 2 * Math.PI;
      const r = label ? 0.82 + jitter(0.14) : Math.sqrt(Math.random()) * 0.48;
      return [Math.cos(a) * r, Math.sin(a) * r];
    },
  ];
  const makePoints = (which, n = 90) => {
    const points = [];
    for (const label of [0, 1]) {
      for (let i = 0; i < n; i++) {
        const [x, y] = DATASETS[which](i, n, label);
        points.push({ x, y, label });
      }
    }
    return points;
  };
  // --- scene

  const canvas = document.getElementById("neural-net");
  const button = document.getElementById("net-pause");
  const again = document.getElementById("net-again");
  if (!canvas || !button || !again) return;

  const STEPS_PER_SECOND = 18; // slow enough to watch it learn
  const RUN = 400; // training steps on each set of points
  const HOLD = 7; // seconds to admire the result
  const COLS = 80;
  const ROWS = 48;
  const CODE = ["for x, y in data:", "  p = model(x)", "  loss = bce(p, y)", "  loss.backward()", "  opt.step()", "  opt.zero_grad()"];

  const field = document.createElement("canvas");
  field.width = COLS;
  field.height = ROWS;
  const fieldCtx = field.getContext("2d");
  const pixels = fieldCtx.createImageData(COLS, ROWS);

  let colors = {};
  let margin = 0;
  let column = { left: 0, right: 0 };
  let which = -1;
  let net;
  let points;
  let step = 0;
  let result = { loss: 0.7, accuracy: 0.5 };
  let history = [];
  let owed = 0;
  let hold = 0;
  let clock = 0;
  let painted = -1; // training step the color field was last drawn for

  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const theme = () => {
    const css = getComputedStyle(canvas);
    const get = (name) => css.getPropertyValue(name).trim();
    colors = {
      a: get("--net-a"),
      b: get("--net-b"),
      ink: get("--net-ink"),
      panel: get("--net-panel"),
      line: get("--net-line"),
      strength: Number(get("--net-strength")),
      font: getComputedStyle(document.body).fontFamily,
    };
    painted = -1;
  };

  const learn = (n) => {
    for (let i = 0; i < n && step < RUN; i++) {
      result = net.train(points);
      if (step++ % 4 === 0) history.push(result.loss);
    }
  };
  const restart = () => {
    which = (which + 1) % DATASETS.length;
    net = makeNet();
    points = makePoints(which);
    step = 0;
    owed = 0;
    hold = HOLD;
    history = [];
    painted = -1;
    learn(8);
  };

  const resize = () => {
    const box = document.querySelector(".post").getBoundingClientRect();
    margin = box.left;
    column = { left: box.left - 10, right: box.right + 10 };
  };

  const update = (dt) => {
    clock += dt;
    if (step < RUN) {
      owed += STEPS_PER_SECOND * dt;
      learn(Math.floor(owed));
      owed %= 1;
    } else if ((hold -= dt) <= 0) {
      restart();
    }
  };

  const colorField = () => {
    const a = rgb(colors.a);
    const b = rgb(colors.b);
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const p = net.forward(((c + 0.5) / COLS) * 2.2 - 1.1, ((r + 0.5) / ROWS) * 2.2 - 1.1);
        // Halving the log-odds softens the border, so it scales up smoothly.
        const k0 = Math.sqrt(p);
        const mix = k0 / (k0 + Math.sqrt(1 - p));
        const k = (r * COLS + c) * 4;
        for (let i = 0; i < 3; i++) pixels.data[k + i] = b[i] + (a[i] - b[i]) * mix;
        pixels.data[k + 3] = 255;
      }
    }
    fieldCtx.putImageData(pixels, 0, 0);
    painted = step;
  };

  const drawField = (ctx, width, height) => {
    if (painted < 0 || (step !== painted && (step - painted >= 2 || step === RUN))) colorField();
    ctx.globalAlpha = colors.strength;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(field, 0, 0, width, height);
    ctx.globalAlpha = 1;
  };

  const panel = (ctx, x, y, w, h) => {
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = colors.panel;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = colors.line;
    ctx.lineWidth = 1;
    ctx.stroke();
  };

  const drawCode = (ctx, x, y, w) => {
    const size = Math.min(15, (w - 24) / 18 / 0.6);
    const row = size * 1.75;
    panel(ctx, x, y, w, row * 10 + 14);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = `${size}px ui-monospace, Consolas, Menlo, monospace`;
    // The highlight walks the loop at a readable pace; training runs faster.
    const active = step < RUN ? 1 + (Math.floor(clock * 2.5) % (CODE.length - 1)) : -1;
    CODE.forEach((text, i) => {
      const ty = y + 10 + row * (i + 0.5);
      if (i === active) {
        ctx.globalAlpha = 0.2;
        ctx.fillStyle = colors.a;
        ctx.fillRect(x + 1, ty - row / 2, w - 2, row);
      }
      ctx.globalAlpha = i === active ? 1 : 0.8;
      ctx.fillStyle = colors.ink;
      ctx.fillText(text, x + 12, ty);
    });
    ctx.globalAlpha = 1;
    const base = y + 10 + row * 6.75;
    ctx.fillStyle = colors.line;
    ctx.fillRect(x, base - row * 0.4, w, 1);
    const rows = [
      ["step", String(step)],
      ["loss", result.loss.toFixed(3)],
      ["accuracy", `${Math.round(result.accuracy * 100)}%`],
    ];
    rows.forEach(([name, value], i) => {
      const ty = base + row * (i + 0.4);
      ctx.fillStyle = colors.ink;
      ctx.textAlign = "left";
      ctx.fillText(name, x + 12, ty);
      ctx.fillStyle = colors.a;
      ctx.textAlign = "right";
      ctx.fillText(value, x + w - 12, ty);
    });
  };

  const drawNetwork = (ctx, x, y, w) => {
    const h = 200;
    const chart = 84;
    panel(ctx, x, y, w, h + chart + 34);
    // Light the units up with one example at a time.
    const sample = points[(Math.floor(clock * 1.2) * 37) % points.length];
    net.forward(sample.x, sample.y);
    const values = [[sample.x, sample.y], ...net.layers.map((L) => [...L.out])];
    values[3][0] = values[3][0] * 2 - 1;
    const spot = (l, i) => [x + 20 + (l * (w - 40)) / 3, y + h / 2 + 4 + (i - (LAYERS[l] - 1) / 2) * 22];
    net.layers.forEach((L, l) => {
      for (let i = 0; i < L.n; i++) {
        for (let j = 0; j < L.m; j++) {
          const weight = L.w[i * (L.m + 1) + j];
          ctx.globalAlpha = Math.min(0.75, 0.06 + Math.abs(weight) * 0.16);
          ctx.strokeStyle = weight > 0 ? colors.a : colors.b;
          ctx.lineWidth = Math.min(3, 0.4 + Math.abs(weight) * 0.5);
          ctx.beginPath();
          ctx.moveTo(...spot(l, j));
          ctx.lineTo(...spot(l + 1, i));
          ctx.stroke();
        }
      }
    });
    values.forEach((layer, l) =>
      layer.forEach((v, i) => {
        ctx.beginPath();
        ctx.arc(...spot(l, i), 7, 0, 6.29);
        ctx.globalAlpha = 1;
        ctx.fillStyle = colors.panel;
        ctx.fill();
        ctx.globalAlpha = Math.min(1, Math.abs(v));
        ctx.fillStyle = v > 0 ? colors.a : colors.b;
        ctx.fill();
        ctx.globalAlpha = 0.7;
        ctx.strokeStyle = colors.ink;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }),
    );

    const cy = y + h + 24;
    ctx.globalAlpha = 1;
    ctx.fillStyle = colors.line;
    ctx.fillRect(x, y + h + 8, w, 1);
    ctx.fillStyle = colors.ink;
    ctx.font = `500 13px ${colors.font}`;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText("loss", x + w - 12, cy + 6);
    ctx.strokeStyle = colors.a;
    ctx.lineWidth = 2;
    ctx.beginPath();
    const most = Math.max(0.72, ...history);
    history.forEach((v, i) => {
      const px = x + 12 + (i / (RUN / 4)) * (w - 24);
      const py = cy + chart - 8 - (v / most) * (chart - 12);
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    });
    ctx.stroke();
  };

  const draw = (ctx, width, height) => {
    drawField(ctx, width, height);
    for (const p of points) {
      const x = ((p.x + 1.1) / 2.2) * width;
      ctx.globalAlpha = x > column.left && x < column.right ? 0.28 : 0.85;
      ctx.fillStyle = p.label ? colors.a : colors.b;
      ctx.beginPath();
      ctx.arc(x, ((p.y + 1.1) / 2.2) * height, 3.6, 0, 6.29);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (margin > 165) {
      const w = Math.min(230, margin - 28);
      const y = Math.max(76, height * 0.5 - 170);
      drawCode(ctx, (margin - w) / 2, y, w);
      drawNetwork(ctx, width - margin + (margin - w) / 2, y, w);
    }
  };

  restart();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) learn(RUN); // a still page shows the finished result
  const scene = window.backgroundScene({ canvas, button, fps: 30, theme, resize, update, draw });
  again.addEventListener("click", () => {
    restart();
    if (scene.paused()) {
      learn(RUN);
      scene.paint();
    }
  });
})();
