// The mountain: a rendered landscape for each kind of sky, with the explorer's party walking the trail on top.
import TRAIL from './trail.json';

const W = 2800, H = 1000;
const ART = import.meta.glob('./art/*.webp', { eager: true, query: '?url', import: 'default' });
const art = name => ART[`./art/${name}.webp`];

// Joins on the 1st of each month
export const MONTHLY = [
  { text: 'He sets off with a daypack' },
  { text: 'He finds a wool beanie', wear: 'beanie' },
  { text: 'A fox starts following him', walk: 'fox' },
  { text: 'He carves a walking stick', wear: 'stick' },
  { text: 'A new friend joins the trail', walk: 'friend1' },
  { text: 'He picks up a camera', wear: 'camera' },
  { text: 'A deer joins the party', walk: 'deer' },
  { text: 'He straps on a tent for the high camps', wear: 'tent' },
  { text: 'A second friend catches up', walk: 'friend2' },
  { text: 'He lights a lantern for the darker days', wear: 'lantern' },
  { text: 'A hawk circles overhead', walk: 'hawk' },
  { text: 'He carries a flag for the summit', wear: 'flag' },
];
// Earned by finishing meaningful tasks, in this order
export const EARNED = [
  { id: 'bandana', name: 'Red bandana' },
  { id: 'rope', name: 'Climbing rope' },
  { id: 'sunglasses', name: 'Sunglasses' },
  { id: 'bird', name: 'Bluebird' },
  { id: 'bottle', name: 'Water bottle' },
  { id: 'axe', name: 'Ice axe' },
  { id: 'guitar', name: 'Guitar' },
  { id: 'husky', name: 'Husky' },
];
export const icon = id => art('icon-' + id);

const LEN = TRAIL.length - 1;
const at = q => {
  const t = Math.max(0, Math.min(1, q)) * LEN, i = Math.min(LEN - 1, Math.floor(t)), u = t - i;
  return [TRAIL[i][0] + (TRAIL[i + 1][0] - TRAIL[i][0]) * u, TRAIL[i][1] + (TRAIL[i + 1][1] - TRAIL[i][1]) * u];
};
const STEP = 1 / 6340; // one picture pixel, as a share of the trail

const div = (cls, parent) => { const n = document.createElement('div'); n.className = cls; parent.append(n); return n; };

export function createScene(root) {
  const world = div('world', root);
  world.style.cssText = `width:${W}px;height:${H}px`;
  const looks = div('looks', world);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  world.append(svg);
  const draw = (tag, attrs, parent = svg) => { const n = document.createElementNS(svg.namespaceURI, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); parent.append(n); return n; };
  const walked = draw('polyline', { class: 'walked' });
  const posts = draw('g', {}), flags = draw('g', {});
  const mist = div('mist', world);
  mist.style.backgroundImage = `url(${art('mist')})`;
  const party = div('party', world);

  // Every sheet holds 8 walking frames; pinning the start time keeps clothes and body in step
  function sheet(name, parent) {
    const n = div('sheet', parent);
    n.style.backgroundImage = `url(${art(name)})`;
    n.getAnimations().forEach(a => { a.startTime = 0; });
    return n;
  }
  // gap: how far behind the explorer each one walks
  const crew = [
    { id: 'friend2', gap: 455, size: 1 }, { id: 'deer', gap: 345, size: .95 }, { id: 'friend1', gap: 222, size: 1 },
    { id: 'husky', gap: 150, size: 1.15 }, { id: 'fox', gap: 88, size: 1.25 }, { id: 'explorer', gap: 0, size: 1 }, { id: 'hawk', gap: 0, size: 1 },
  ].map(c => ({ ...c, el: null }));
  const worn = {};
  const sign = div('sign', party);
  let pos = at(0), on = '';

  function frame() {
    const w = root.clientWidth, h = root.clientHeight;
    if (!w) return;
    const small = w < 700 && h > 400, top = small ? 60 : 0;
    const s = Math.max((h - top) / H, w / W);
    const pan = (pos_, size, view, share) => Math.min(0, Math.max(view - size, view * share - pos_));
    const wide = w / s > 1900;
    const x = wide ? pan(1480 * s, W * s, w, .5) : pan(pos[0] * s, W * s, w, small ? .66 : .55);
    const y = top || pan((h < 400 ? pos[1] - 60 : 480) * s, H * s, h, .56);
    world.style.transform = `translate(${x}px,${y}px) scale(${s})`;
    root.style.setProperty('--sign', String(Math.max(1, .8 / s)));
  }

  function place(el, x, y, scale, flip) { el.style.transform = `translate(${x}px,${y}px) scale(${scale * (flip ? -1 : 1)},${scale})`; }

  return {
    frame,
    setMonths(list) {
      posts.replaceChildren();
      list.forEach(q => {
        const [x, y] = at(q), k = .5 + (y - 80) / 870 * .5;
        const g = draw('g', { transform: `translate(${x} ${y - 5 * k}) scale(${k})` }, posts);
        draw('path', { d: 'M0 2V-30', stroke: '#3c281a', 'stroke-width': 7 }, g);
        draw('path', { d: 'M-1.5 1V-29', stroke: '#8a6642', 'stroke-width': 2.4 }, g);
        draw('path', { d: 'M-3.5-30H3.5', stroke: '#efe4c8', 'stroke-width': 4 }, g);
      });
    },
    setFlags(list) {
      flags.replaceChildren();
      list.forEach(({ frac, text }) => {
        const [x, y] = at(frac), k = .6 + (y - 80) / 870 * .5, g = draw('g', { transform: `translate(${x} ${y - 6}) scale(${k})` }, flags);
        draw('path', { d: 'M0 3V-58', stroke: '#e9dcc0', 'stroke-width': 4 }, g);
        draw('path', { d: 'M1-58Q14-63 22-55T40-54L33-45L40-34Q28-31 20-36T1-37Z', fill: '#c4472b' }, g);
        draw('title', {}, g).textContent = 'Goal reached: ' + text;
      });
    },
    // q: share of the year walked, month: 0-11, earned: how many meaningful finds
    setProgress(q, month, label, earned) {
      const n = Math.max(1, Math.round(q * LEN));
      walked.setAttribute('points', q > 0 ? [...TRAIL.slice(0, n), at(q)].map(p => p.join(',')).join(' ') : '');
      const here = new Set(['explorer', ...MONTHLY.slice(0, month + 1).map(m => m.walk).filter(Boolean)]);
      if (earned >= EARNED.length) here.add('husky');
      for (const c of crew) {
        if (!here.has(c.id)) { c.el?.remove(); c.el = null; continue; }
        if (!c.el) { c.el = div('walker ' + c.id, party); if (c.id !== 'hawk') div('shade', c.el); sheet(c.id, c.id === 'hawk' ? div('circling', c.el) : c.el); }
        const back = q - c.gap * STEP, p = at(back), a = at(back + 9 * STEP), b = at(back - 9 * STEP);
        const x = back < 0 ? p[0] + back / STEP : p[0], y = p[1], flip = a[0] - b[0] < -1;
        const scale = c.size * (.86 + .42 * (y - 80) / 870);
        c.el.style.zIndex = Math.round(y) + (c.id === 'explorer' ? 1 : 0);
        if (c.id === 'hawk') { place(c.el, x - 40, Math.max(150, y - 130 * scale), scale * .9, false); continue; }
        place(c.el, x, y, scale, flip);
        if (c.id === 'explorer') { pos = p; const tall = month >= 11 ? 200 : 142; sign.style.transform = `translate(${x}px,${y - tall * scale}px) translate(-50%,-100%) scale(var(--sign))`; }
      }
      const kit = [...MONTHLY.slice(0, month + 1).map(m => m.wear).filter(Boolean), ...EARNED.slice(0, earned).map(e => e.id)]
        .filter(k => k !== 'husky' && !(k === 'stick' && month >= 11));
      const me = crew.find(c => c.id === 'explorer').el;
      for (const k in worn) if (!kit.includes(k)) { worn[k].remove(); delete worn[k]; }
      for (const k of kit) if (!worn[k]) worn[k] = sheet(k, me);
      root.classList.toggle('lit', kit.includes('lantern'));
      sign.textContent = label;
      frame();
    },
    async setSky({ time, sky }) {
      root.dataset.time = time; root.dataset.sky = sky;
      const name = sky !== 'clear' && time !== 'night' ? 'cloudy' : time;
      if (name === on) return;
      on = name;
      const img = new Image();
      img.alt = ''; img.src = art('sky-' + name);
      try { await img.decode(); } catch { /* shows when it arrives */ }
      if (on !== name) return;
      looks.append(img);
      requestAnimationFrame(() => requestAnimationFrame(() => { img.style.opacity = 1; }));
      setTimeout(() => { while (looks.children.length > 1 && looks.lastChild === img) looks.firstChild.remove(); }, 1600);
    },
  };
}
