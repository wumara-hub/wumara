// ---- RAIN AND SNOW ----
export function createWeather(canvas) {
  const c = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let kind = null, drops = [], id = 0;
  const tick = () => {
    const w = canvas.width = canvas.clientWidth, h = canvas.height = canvas.clientHeight;
    c.strokeStyle = 'rgba(225,238,242,.45)'; c.fillStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.2;
    c.beginPath();
    for (const d of drops) {
      d.y += (kind === 'rain' ? 0.022 : 0.0025) * d.v; d.x += kind === 'snow' ? Math.sin(d.y * 14 + d.v * 9) * 0.0006 : -0.0012;
      if (d.y > 1) { d.y = -0.03; d.x = Math.random() * 1.05; }
      if (kind === 'rain') { c.moveTo(d.x * w, d.y * h); c.lineTo(d.x * w - 3, d.y * h + 15 * d.v); }
      else { c.moveTo(d.x * w + 2, d.y * h); c.arc(d.x * w, d.y * h, 1.4 * d.v + 0.4, 0, 7); }
    }
    kind === 'rain' ? c.stroke() : c.fill();
    if (!still) id = requestAnimationFrame(tick);
  };
  return next => {
    if (next === kind) return;
    cancelAnimationFrame(id); kind = next;
    c.clearRect(0, 0, canvas.width, canvas.height);
    if (!kind) return;
    drops = Array.from({ length: kind === 'rain' ? 170 : 130 }, () => ({ x: Math.random() * 1.05, y: Math.random(), v: 0.6 + Math.random() * 0.8 }));
    tick();
  };
}
