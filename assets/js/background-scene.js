// Shared plumbing for the animated page backgrounds: sizing, the pause button,
// theme changes and reduced motion. Each scene supplies its own update and draw.
window.backgroundScene = ({ canvas, button, fps = 60, theme, resize, update, draw }) => {
  const ctx = canvas.getContext("2d");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let width = 0;
  let height = 0;
  let last = 0;
  let frame = 0;
  let paused = still.matches;

  const paint = () => {
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, width, height);
    draw(ctx, width, height);
  };
  const tick = (now) => {
    frame = requestAnimationFrame(tick);
    const dt = (now - last) / 1000;
    if (dt < 1 / fps - 0.004) return;
    last = now;
    update(Math.min(0.1, Math.max(0, dt)));
    paint();
  };
  const setPaused = (value) => {
    paused = value;
    button.textContent = paused ? "Play background" : "Pause background";
    cancelAnimationFrame(frame);
    last = performance.now();
    if (paused) paint();
    else frame = requestAnimationFrame(tick);
  };
  const fit = () => {
    width = document.documentElement.clientWidth;
    height = window.innerHeight;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    resize(width, height);
    paint();
  };

  button.addEventListener("click", () => setPaused(!paused));
  still.addEventListener("change", () => setPaused(still.matches));
  window.addEventListener("resize", fit);
  window.addEventListener("scroll", () => paused && paint(), { passive: true });
  new MutationObserver(() => {
    theme();
    paint();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  theme();
  fit();
  setPaused(paused);
  return { paint, paused: () => paused };
};
