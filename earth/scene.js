// The mountain lake scene: draws the landscape, the trail and the explorer's party.
const NS = 'http://www.w3.org/2000/svg';
const H = 700, X0 = -900, X1 = 2500;

// Seeded random numbers, so the landscape is the same on every visit
let seed = 2027;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const between = (a, b) => a + rnd() * (b - a);
const f = n => n.toFixed(1);

function el(tag, attrs = {}, parent) {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(n);
  return n;
}

// ---- WHAT THE EXPLORER PICKS UP EACH MONTH ----
export const FINDS = [
  'He sets off with a daypack',
  'He finds a wool beanie',
  'A fox starts following him',
  'He carves a walking stick',
  'A new friend joins the trail',
  'He picks up a camera',
  'A deer joins the party',
  'He straps on a tent for the high camps',
  'A second friend catches up',
  'He lights a lantern for the darker days',
  'A hawk circles overhead',
  'He carries a flag for the summit',
];

// ---- LANDSCAPE SHAPES ----
function ridge(base, amp, step, rough) {
  // Jagged skyline made of a few waves plus noise
  const a = between(0, 9), b = between(0, 9);
  const pts = [];
  for (let x = X0; x <= X1; x += step) {
    const w = Math.sin(x / 210 + a) * 0.5 + Math.sin(x / 93 + b) * 0.3;
    pts.push([x, base - amp * (0.5 + w * 0.6) - rnd() * rough]);
  }
  return pts;
}
const line = pts => pts.map((p, i) => (i ? 'L' : 'M') + f(p[0]) + ' ' + f(p[1])).join('');
const fillDown = (pts, y = H) => `${line(pts)}L${X1} ${y}L${X0} ${y}Z`;

function pine(x, y, h) {
  const w = h * between(0.2, 0.27);
  let d = `M${f(x)} ${f(y - h)}`;
  const tiers = 4;
  for (let i = 1; i <= tiers; i++) {
    const ty = y - h + (h * 0.94 * i) / tiers, tw = (w * i) / tiers;
    d += `L${f(x + tw)} ${f(ty)}L${f(x + tw * 0.5)} ${f(ty - h * 0.035)}`;
  }
  d += `L${f(x + h * 0.025)} ${f(y)}L${f(x - h * 0.025)} ${f(y)}`;
  for (let i = tiers; i >= 1; i--) {
    const ty = y - h + (h * 0.94 * i) / tiers, tw = (w * i) / tiers;
    d += `L${f(x - tw * 0.5)} ${f(ty - h * 0.035)}L${f(x - tw)} ${f(ty)}`;
  }
  return d + 'Z';
}

const TRAIL = 'M110 640C280 628 420 634 580 616S880 604 1000 588C1090 575 1120 552 1040 532C960 514 860 520 770 498C690 478 690 452 780 440C920 422 1090 420 1240 396C1330 380 1330 350 1240 336C1160 324 1080 322 1020 300C970 278 1000 256 1070 248C1130 240 1190 236 1222 214C1250 192 1228 172 1204 158C1186 146 1180 134 1182 112';

const MOUNTAIN = [[470,545],[540,498],[610,446],[668,428],[740,372],[800,340],[846,292],[905,262],[950,214],[1012,186],[1060,142],[1110,126],[1150,92],[1184,72],[1222,104],[1262,122],[1300,166],[1362,188],[1410,238],[1476,262],[1530,318],[1604,346],[1670,404],[1760,440],[1850,500],[1960,545]];

// ---- LOOKS FOR EACH KIND OF SKY ----
// sky top, sky mid, sky low, far range, near range, mountain, shade, snow, forest, meadow, lake, lake light, cloud, mist
const LOOKS = {
  day:    ['#4f9bd0','#8cc3e0','#d9ebe6','#93b6c0','#6b9594','#64786a','#4e6257','#f4f6f1','#2c5a3f','#6f8f4d','#4c93a3','#a9d6d8','#ffffff','#f1f6f3'],
  cloudy: ['#8fa5ad','#b0c0c2','#d5dbd5','#a3b3b3','#7d928e','#5f7066','#4c5c54','#e6ebe8','#274d38','#5f7c49','#6c8f93','#b9cdcb','#dfe5e4','#e9eeeb'],
  golden: ['#4a6f97','#d99a72','#f7d9a4','#a98d8f','#7d7672','#6d6a55','#4d5145','#ffe9cf','#2c4a34','#7d803f','#7c8582','#f3c48e','#ffdcb8','#f9dfc0'],
  night:  ['#0b1a2b','#17304a','#2f4d5f','#2a4557','#213a48','#22362f','#1a2b27','#a9bcc6','#12291f','#22382a','#1b3a4a','#4b7383','#3a5164','#5b7482'],
};
const KEYS = ['sky1','sky2','sky3','far','near','mtn','shade','snow','forest','meadow','lake','lakelt','cloud','mist'];

export function createScene(svg) {
  const v = k => `var(--${k})`;
  const defs = el('defs', {}, svg);
  defs.innerHTML = `
    <linearGradient id="gSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="s-sky1"/><stop offset=".45" class="s-sky2"/><stop offset=".78" class="s-sky3"/></linearGradient>
    <linearGradient id="gLake" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="s-lakelt"/><stop offset="1" class="s-lake"/></linearGradient>
    <radialGradient id="gMist"><stop offset="0" class="s-mist" stop-opacity=".95"/><stop offset=".55" class="s-mist" stop-opacity=".6"/><stop offset="1" class="s-mist" stop-opacity="0"/></radialGradient>
    <radialGradient id="gGlow"><stop offset="0" stop-color="#fff6d6" stop-opacity=".9"/><stop offset=".3" stop-color="#ffeeb8" stop-opacity=".35"/><stop offset="1" stop-color="#ffeeb8" stop-opacity="0"/></radialGradient>
    <clipPath id="cLake"><path d="M${X0} 520H540C620 522 650 540 570 560C500 578 300 604 120 606L${X0} 604Z"/></clipPath>
    <clipPath id="cMtn"><path d="${line(MOUNTAIN)}Z"/></clipPath>`;

  el('rect', { x: X0, y: -220, width: X1 - X0, height: H + 220, fill: 'url(#gSky)' }, svg);

  // Stars, sun and moon
  const stars = el('g', { class: 'stars', fill: '#fff' }, svg);
  for (let i = 0; i < 230; i++) el('circle', { cx: f(between(X0, X1)), cy: f(between(-200, 330)), r: f(between(0.5, 1.6)), opacity: f(between(0.3, 1)) }, stars);
  const sun = el('g', { class: 'sun' }, svg);
  el('circle', { cx: 640, cy: 120, r: 190, fill: 'url(#gGlow)' }, sun);
  el('circle', { cx: 640, cy: 120, r: 34, fill: '#fff3c9' }, sun);
  const moon = el('g', { class: 'moon' }, svg);
  el('circle', { cx: 640, cy: 120, r: 120, fill: 'url(#gGlow)', opacity: 0.35 }, moon);
  el('path', { d: 'M652 92A30 30 0 1 0 668 136A25 25 0 0 1 652 92Z', fill: '#f3efd9' }, moon);

  // High clouds
  const puff = (g, cx, cy, s) => {
    let d = `M${f(cx - 95 * s)} ${f(cy)}`;
    const n = 6;
    for (let i = 0; i < n; i++) {
      const w = (190 * s) / n, r = w * between(0.55, 0.85) * (i > 0 && i < n - 1 ? 1.25 : 0.8);
      d += `a${f(r)} ${f(r)} 0 0 1 ${f(w)} ${f(i < n / 2 ? -5 * s : 5 * s)}`;
    }
    el('path', { d: d + 'Z', fill: v('cloud') }, g);
  };
  const fair = el('g', { class: 'fair drift-a' }, svg);
  [[-520,130,1.1],[-120,95,.8],[330,190,.7],[860,70,.6],[1430,110,1],[1850,170,1.2],[2280,90,.9]].forEach(c => puff(fair, ...c));
  const heavy = el('g', { class: 'heavy drift-b' }, svg);
  for (let i = 0; i < 60; i++) el('ellipse', { cx: f(X0 + (i % 34) * 104), cy: f(i < 34 ? between(10, 130) : between(-190, -40)), rx: f(between(170, 290)), ry: f(between(45, 85)), fill: 'url(#gMist)' }, heavy);

  // Far ranges
  const far = ridge(420, 150, 46, 42), near = ridge(480, 110, 38, 30);
  el('path', { d: fillDown(far), fill: v('far') }, svg);
  el('path', { d: fillDown(near), fill: v('near') }, svg);

  // The mountain
  el('path', { d: line(MOUNTAIN) + 'L1960 700L470 700Z', fill: v('mtn') }, svg);
  const face = el('g', { 'clip-path': 'url(#cMtn)' }, svg);
  el('path', { d: 'M1184 72L1206 150L1172 214L1236 290L1204 372L1290 450L1270 545H1960L1850 500L1530 318L1300 166Z', fill: v('shade') }, face);
  [[1060,142,1088,232,1030,300,1074,380,990,440,1012,300],[905,262,934,340,880,410,912,480,820,520,858,380],[740,372,766,440,716,500,650,530,690,450],[1410,238,1400,330,1452,400,1430,480,1520,520,1490,360]]
    .forEach((p, i) => el('path', { d: 'M' + p.reduce((s, n, j) => s + (j % 2 ? ' ' + n : (j ? 'L' : '') + n), '') + 'Z', fill: v(i === 3 ? 'mtn' : 'shade'), opacity: 0.5 }, face));
  el('path', { d: 'M900 60H1480V252L1440 262L1410 246L1384 268L1352 226L1322 236L1300 206L1272 226L1246 176L1222 192L1204 160L1184 214L1160 178L1138 226L1112 186L1084 236L1060 200L1030 238L1002 222L972 262L948 240L920 280L900 270Z', fill: v('snow') }, face);
  el('path', { d: 'M1184 72L1206 150L1204 160L1222 192L1246 176L1272 226L1300 206L1322 236L1352 226L1384 268L1410 246L1440 262L1480 252L1300 120Z', fill: v('shade'), opacity: 0.22 }, face);

  // Trail (measured early, so trees can keep clear of it)
  const base = el('path', { d: TRAIL, fill: 'none' }, svg);
  const LEN = base.getTotalLength();
  const samples = [];
  for (let i = 0; i <= 260; i++) { const p = base.getPointAtLength((LEN * i) / 260); samples.push([p.x, p.y]); }
  base.remove();
  const clear = (x, y, h) => samples.every(([tx, ty]) => Math.abs(tx - x) > h * 0.25 + 12 || ty < y - h - 10 || ty > y + 7);
  const forest = (n, xa, xb, ya, yb, ha, hb, fill, parent = svg, opacity = 1, ok = () => true) => {
    const list = [];
    for (let i = 0; i < n; i++) {
      const x = between(xa, xb), y = between(ya, yb), h = between(ha, hb);
      if (ok(x, y, h)) list.push([x, y, h]);
    }
    list.sort((a, b) => a[1] - b[1]);
    el('path', { d: list.map(t => pine(...t)).join(''), fill, opacity }, parent);
  };
  const skyline = x => {
    for (let i = 1; i < MOUNTAIN.length; i++) {
      const [ax, ay] = MOUNTAIN[i - 1], [bx, by] = MOUNTAIN[i];
      if (x >= ax && x <= bx) return ay + ((by - ay) * (x - ax)) / (bx - ax);
    }
    return 999;
  };
  const onMtn = (x, y, h) => y > skyline(x) + 14 && clear(x, y, h);
  forest(150, 640, 1700, 345, 440, 16, 30, v('forest'), svg, 0.75, onMtn);

  // Lake with the far range reflected in it
  el('path', { d: `M${X0} 500H500C640 504 740 556 900 620H${X0}Z`, fill: v('forest') }, svg);
  forest(170, X0, 640, 512, 524, 22, 46, v('forest'));
  const lake = el('g', { 'clip-path': 'url(#cLake)' }, svg);
  el('rect', { x: X0, y: 520, width: 1700, height: 90, fill: 'url(#gLake)' }, lake);
  el('path', { d: fillDown(near), fill: v('near'), opacity: 0.35, transform: 'translate(0 790) scale(1 -.55)' }, lake);
  const glints = el('g', { class: 'glints', stroke: '#fff', 'stroke-linecap': 'round' }, lake);
  for (let i = 0; i < 70; i++) { const x = between(X0, 640), y = between(530, 600); el('path', { d: `M${f(x)} ${f(y)}h${f(between(14, 70))}`, 'stroke-width': f(between(0.8, 2)), opacity: f(between(0.12, 0.5)) }, glints); }

  // Lower forest, with low cloud lying in it and treetops poking through
  forest(230, 560, 2500, 455, 545, 28, 52, v('forest'), svg, 1, (x, y, h) => (x > 1900 || onMtn(x, y, h)));
  const mist = el('g', { class: 'mist drift-c' }, svg);
  for (let i = 0; i < 46; i++) el('ellipse', { cx: f(X0 + i * 76), cy: f(between(452, 540)), rx: f(between(120, 230)), ry: f(between(20, 42)), fill: 'url(#gMist)' }, mist);
  forest(74, 700, 2500, 520, 556, 44, 78, v('forest'), svg, 1, clear);

  // Meadow
  el('path', { d: `M${X0} 612C-300 596 60 610 260 604S640 588 800 582S1100 556 1260 566S1800 540 ${X1} 560V${H}H${X0}Z`, fill: v('meadow') }, svg);
  el('path', { d: `M${X0} 660C-200 640 200 668 560 652S1100 622 1500 640S2100 610 ${X1} 630V${H}H${X0}Z`, fill: v('forest'), opacity: 0.45 }, svg);
  forest(60, 1130, 2500, 575, 640, 50, 96, v('forest'), svg, 1, clear);
  const flowers = el('g', {}, svg);
  for (let i = 0; i < 90; i++) el('circle', { cx: f(between(-100, 1300)), cy: f(between(648, 684)), r: f(between(1, 2.3)), fill: ['#e9b44c', '#f3ead2', '#d98a63'][i % 3], opacity: 0.85 }, flowers);

  // Trail: whole route dashed, walked part solid
  el('path', { d: TRAIL, class: 'trail-ahead' }, svg);
  const walked = el('path', { d: TRAIL, class: 'trail-walked', 'stroke-dasharray': `0 ${LEN}` }, svg);
  const track = walked;
  const at = l => track.getPointAtLength(Math.max(0, Math.min(LEN, l)));
  const posts = el('g', { class: 'posts' }, svg);
  const flags = el('g', {}, svg);

  // ---- THE PARTY ----
  const party = el('g', { class: 'party' }, svg);
  const person = (coat, hair, pack, skin) => `
    <g class="leg b"><path d="M-2-25L-4-3" stroke="#3b3a33" stroke-width="6.5"/><path d="M-6-1.5h8" stroke="#2a1e16" stroke-width="5"/></g>
    <g class="bob">
      <g class="p-tent"><rect x="-26" y="-59" width="19" height="7" rx="3.5" fill="#c9713f"/><path d="M-22-59v7M-12-59v7" stroke="#7c4022" stroke-width="1.6"/></g>
      <rect x="-22" y="-52" width="15" height="25" rx="5" fill="${pack}"/><rect x="-24" y="-41" width="7" height="11" rx="3" fill="${pack}" stroke="#0003"/>
      <g class="p-lantern"><circle cx="-23" cy="-22" r="13" fill="#ffd36b" opacity=".35"/><rect x="-26" y="-27" width="6" height="8" rx="1.5" fill="#ffdf8a" stroke="#4a3a22" stroke-width="1.4"/><path d="M-23-27v-4" stroke="#4a3a22" stroke-width="1.4"/></g>
      <rect x="-9" y="-51" width="17" height="29" rx="7" fill="${coat}"/>
      <path d="M-5-50Q-9-38-4-28" stroke="#3a2a1c" stroke-width="2.4" fill="none"/>
      <circle cx="1" cy="-60" r="8.6" fill="${skin}"/><path d="M-8-59A9 9 0 0 1 8-64Q1-63-1-59Q-3-54-6-54Q-8-56-8-59Z" fill="${hair}"/><circle cx="5.5" cy="-60" r="1.1" fill="#2a1e16"/>
      <g class="p-beanie"><path d="M-8.6-62A9.6 9.6 0 0 1 10-63Z" fill="#a8452c"/><rect x="-9.4" y="-65" width="20" height="4.6" rx="2.2" fill="#e9dfc6"/><circle cx="0" cy="-73" r="3" fill="#e9dfc6"/></g>
      <g class="p-camera"><path d="M-3-50L6-38L7-50" stroke="#2a1e16" stroke-width="1.4" fill="none"/><rect x="1" y="-41" width="11" height="8" rx="1.8" fill="#23262a"/><circle cx="7.5" cy="-37" r="2.6" fill="#8fb9c9"/></g>
    </g>
    <g class="leg a"><path d="M1-25L1-3" stroke="#4a4940" stroke-width="6.5"/><path d="M-1-1.5h9" stroke="#2f2219" stroke-width="5"/></g>
    <g class="arm"><g class="p-stick"><path d="M15-46L17 0" stroke="#7a5230" stroke-width="3"/></g>
      <g class="p-flag"><path d="M14-30V-98" stroke="#7a5230" stroke-width="2.6"/><path d="M14-98Q24-103 32-97T46-96V-79Q38-76 30-80T14-80Z" fill="#e0a53a"/></g>
      <path d="M0-46Q4-34 14-33" stroke="${coat}" stroke-width="6" fill="none"/><circle cx="14.5" cy="-33" r="3.3" fill="${skin}"/></g>`;
  const fox = `<path d="M-15-14Q-32-20-35-8Q-26-3-14-9Z" fill="#c8622d"/><path d="M-35-8Q-31-13-28-12L-29-6Q-33-5-35-8Z" fill="#f4ead8"/>
    <g class="leg b"><path d="M-10-8V0M9-8V0" stroke="#6e3519" stroke-width="3"/></g><g class="leg a"><path d="M-13-8V0M12-8V0" stroke="#3a2115" stroke-width="3"/></g>
    <ellipse cx="-1" cy="-12" rx="16" ry="6.5" fill="#d16a30"/><path d="M8-15L12-27L16-22L20-28L22-19L31-14Q24-9 14-10Z" fill="#d16a30"/><path d="M31-14Q24-9 16-11Q22-15 31-14Z" fill="#f4ead8"/><circle cx="21" cy="-18" r="1.1" fill="#22150e"/>`;
  const deer = `<g class="leg b"><path d="M-14-26L-15 0M11-26L10 0" stroke="#6d4a2e" stroke-width="3.6"/></g><g class="leg a"><path d="M-18-26L-19 0M15-26L16 0" stroke="#85603c" stroke-width="3.6"/></g>
    <ellipse cx="-2" cy="-31" rx="21" ry="9.5" fill="#a5744a"/><path d="M-22-36L-28-31L-21-29Z" fill="#f1e7d3"/><path d="M10-34L20-58L29-56L20-28Z" fill="#a5744a"/><path d="M18-60Q24-66 30-61L39-55Q36-51 28-52Z" fill="#a5744a"/><circle cx="28" cy="-58.500" r="1.2" fill="#22150e"/>
    <path d="M22-63L18-78M20-71L13-75M19-74L24-81M26-64L29-78M28-71L35-76" stroke="#d9c39a" stroke-width="2.2" fill="none"/><circle cx="-8" cy="-34" r="1.5" fill="#e6d3b0"/><circle cx="0" cy="-36" r="1.5" fill="#e6d3b0"/><circle cx="-13" cy="-31" r="1.5" fill="#e6d3b0"/>`;
  const add = (html, cls, gap, month, size = 1) => { const g = el('g', { class: 'walker ' + cls }, party); g.innerHTML = html; return { g, gap, month, size }; };
  const crew = [
    add(person('#7a4f86', '#2d2019', '#4b6b8a', '#b77f57'), 'friend', 196, 8, .95),
    add(deer, 'deer', 142, 6, .95),
    add(person('#3f7f86', '#6b3d22', '#b0813d', '#e6b891'), 'friend', 88, 4, .97),
    add(fox, 'fox', 44, 2, 1),
    add(person('#e0a53a', '#33241a', '#2f5a3d', '#d9a57c'), 'explorer', 0, 0, 1.12),
  ];
  const hawk = el('g', { class: 'hawk' }, party);
  hawk.innerHTML = '<g class="hawk-in"><path d="M0 0Q-10-9-26-5Q-13-2-3 5L0 9L3 5Q13-2 26-5Q10-9 0 0Z" fill="#4a3425"/></g>';
  const tag = el('g', { class: 'tag' }, party);
  tag.innerHTML = '<rect x="-34" y="-30" width="68" height="28" rx="5"/><path d="M-6-3L0 5L6-3Z"/><text y="-10" text-anchor="middle"></text>';

  // Dark trees up close, blending into the page below
  forest(24, X0, 40, 690, 720, 150, 300, 'var(--floor)');
  forest(24, 1440, X1, 690, 720, 140, 290, 'var(--floor)');
  const tufts = []; for (let x = X0; x <= X1; x += 9) tufts.push([x, 690 - rnd() * 9 - (Math.sin(x / 80) + 1) * 3]);
  el('path', { d: fillDown(tufts, H + 5), fill: 'var(--floor)' }, svg);

  let pos = { x: 110, y: 640 }, frac = 0;
  function frame() {
    const r = svg.getBoundingClientRect();
    if (!r.width) return;
    // Narrow screens get extra sky at the top, so the text stays off the trail
    const tall = r.width < 700, vh = tall ? H + 200 : H, w = (vh * r.width) / r.height;
    // Wide screens show the whole valley; narrow ones follow the explorer
    const x = w >= 1500 ? 780 - w / 2 : Math.max(20, Math.min(1500 - w, pos.x - w * (tall ? 0.64 : 0.5)));
    svg.setAttribute('viewBox', `${f(x)} ${H - vh} ${f(w)} ${vh}`);
  }

  return {
    frame,
    setMonths(fractions) {
      posts.textContent = '';
      fractions.forEach(q => { const p = at(LEN * q); el('path', { d: `M${f(p.x)} ${f(p.y + 2)}v-13` }, posts); });
    },
    // Little flags on the trail where goals were reached
    setFlags(list) {
      flags.textContent = '';
      list.forEach(({ frac: q, text }) => {
        const p = at(LEN * q), g = el('g', { transform: `translate(${f(p.x)} ${f(p.y)})`, class: 'goal-flag' }, flags);
        el('path', { d: 'M0 2V-30', stroke: '#f3ead2', 'stroke-width': 2.4 }, g);
        el('path', { d: 'M0-30L18-24L0-17Z', fill: '#d0714a' }, g);
        el('title', {}, g).textContent = 'Goal reached: ' + text;
      });
    },
    setProgress(q, month, label) {
      frac = q;
      const l = LEN * q;
      walked.setAttribute('stroke-dasharray', `${f(l)} ${LEN}`);
      for (const c of crew) {
        const back = l - c.gap, p = at(back), n = at(back + 6), m = at(back - 6);
        // Before the trail is long enough, the party lines up behind the start
        const x = back < 0 ? p.x + back : p.x;
        const face = n.x - m.x < -0.5 ? -1 : 1;
        const s = c.size * (1.08 - 0.42 * (640 - p.y) / 530);
        c.g.setAttribute('transform', `translate(${f(x)} ${f(p.y + 1)}) scale(${(s * face).toFixed(3)} ${s.toFixed(3)})`);
        c.g.style.display = month >= c.month ? '' : 'none';
        if (!c.gap) {
          pos = { x: p.x, y: p.y };
          const top = month >= 11 ? 112 : 84;
          tag.setAttribute('transform', `translate(${f(x)} ${f(p.y - top * s)})`);
          hawk.setAttribute('transform', `translate(${f(x - 70)} ${f(Math.max(34, p.y - 120 * s))})`);
        }
      }
      hawk.style.display = month >= 10 ? '' : 'none';
      const kit = { beanie: 1, stick: 3, camera: 5, tent: 7, lantern: 9, flag: 11 };
      for (const k in kit) svg.classList.toggle('has-' + k, month >= kit[k] && !(k === 'stick' && month >= 11));
      tag.querySelector('text').textContent = label;
      frame();
    },
    setSky({ time, sky }) {
      const grey = sky !== 'clear';
      const look = LOOKS[time === 'day' && grey ? 'cloudy' : time];
      KEYS.forEach((k, i) => svg.style.setProperty('--' + k, look[i]));
      svg.dataset.time = time; svg.dataset.sky = sky;
    },
  };
}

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
