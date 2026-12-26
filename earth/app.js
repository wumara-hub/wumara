import { createScene, createWeather, FINDS } from './scene.js';

const $ = id => document.getElementById(id);
const YEAR = 2027;
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const LEAP = new Date(YEAR, 1, 29).getMonth() === 1;
const DAYS = LEAP ? 366 : 365;
const KEY = 'wumara-earth-2027';

// ---- DATES (kept as YYYY-MM-DD text) ----
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const dayNo = d => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(YEAR, 0, 1)) / 864e5);
const short = s => { const d = parse(s); return `${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`; };
let peeking = null; // a date while "Look ahead" is in use
const today = () => peeking || new Date();

// ---- SAVED DATA ----
const blank = { tasks: [], reminders: [], goals: [], big: [], place: { name: 'San Jose', lat: 37.3394, lon: -121.895 } };
let data = structuredClone(blank);
try { data = { ...data, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* start fresh */ }
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); }
  catch { $('saved').textContent = "This browser is blocking saving, so changes will be lost when you close the page."; }
}
const change = () => { save(); render(); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// ---- SMALL HELPERS ----
function h(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const k in props) k in n ? (n[k] = props[k]) : n.setAttribute(k, props[k]);
  n.append(...kids.filter(k => k != null));
  return n;
}
function editable(item) {
  // Click the text to edit it
  const b = h('button', { className: 'text', title: 'Click to edit', textContent: item.text });
  b.onclick = () => {
    const i = h('input', { value: item.text, maxLength: 200, 'aria-label': 'Edit' });
    let over = false;
    const end = keep => { if (over) return; over = true; if (keep && i.value.trim()) item.text = i.value.trim(); change(); };
    i.onblur = () => end(true);
    i.onkeydown = e => { if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false); };
    b.replaceWith(h('span', { className: 'text' }, i)); i.focus();
  };
  return b;
}
const remove = (kind, item) => h('button', { className: 'x', textContent: '×', 'aria-label': `Delete ${item.text}`, onclick: () => { data[kind] = data[kind].filter(x => x !== item); change(); } });
function when(item, done) {
  if (!item.date) return h('span');
  const left = Math.round((parse(item.date) - parse(iso(new Date()))) / 864e5);
  const text = done ? short(item.date) : left === 0 ? 'Today' : left === 1 ? 'Tomorrow' : short(item.date);
  return h('span', { className: 'when' + (done ? '' : left < 0 ? ' late' : left <= 3 ? ' soon' : ''), textContent: text });
}
const byDate = (a, b) => (a.date || '9999').localeCompare(b.date || '9999');

// ---- SCENE ----
const scene = createScene($('scene'));
const fall = createWeather($('weather'));
const starts = MONTHS.map((_, m) => dayNo(new Date(YEAR, m, 1)) / DAYS);
scene.setMonths(starts.slice(1));
document.querySelector('.months').append(...MONTHS.map(m => h('span', { textContent: m[0] })));
$('peek').max = DAYS - 1;

function drawScene() {
  const d = today(), n = dayNo(d);
  const q = Math.max(0, Math.min(1, peeking ? (n + (n === DAYS - 1 ? 1 : 0)) / DAYS : n < 0 ? 0 : (n + (d.getHours() * 60 + d.getMinutes()) / 1440) / DAYS));
  const month = n < 0 ? 0 : n >= DAYS ? 11 : d.getMonth();
  const pct = Math.floor(q * 100 + 1e-9) + '%';
  scene.setProgress(q, month, pct);
  $('pct').textContent = pct;
  $('dayOf').textContent = n < 0 ? `${-n} ${n === -1 ? 'day' : 'days'} until you set off` : n >= DAYS ? 'You made the summit' : `Day ${n + 1} of ${DAYS}`;
  $('find').textContent = n < 0 || n >= DAYS ? '' : month < 11 ? `${MONTHS[month + 1]}: ${FINDS[month + 1][0].toLowerCase()}${FINDS[month + 1].slice(1)}` : 'The summit is close';
  scene.setFlags(data.goals.filter(g => g.reached).map(g => ({ text: g.text, frac: Math.max(0.01, Math.min(1, dayNo(parse(g.reached)) / DAYS)) })));
  if (!peeking) $('peek').value = Math.max(0, Math.min(DAYS - 1, n));
  $('peekOff').hidden = !peeking;
  $('peekOut').textContent = peeking ? `${short(iso(d))}. ${FINDS[month]}.` : 'Slide to see the year unfold';
}
$('peek').oninput = e => { peeking = new Date(YEAR, 0, 1 + +e.target.value, 12); picked = iso(peeking); view = { ...view, m: peeking.getMonth() }; drawScene(); drawCal(); };
$('peekOff').onclick = () => { peeking = null; picked = startDay(); view.m = startMonth(); drawScene(); drawCal(); };
addEventListener('resize', scene.frame);

// ---- CALENDAR ----
const startMonth = () => { const n = dayNo(new Date()); return n < 0 ? 0 : n >= DAYS ? 11 : new Date().getMonth(); };
let view = { m: startMonth(), year: false };
const startDay = () => (dayNo(new Date()) >= 0 && dayNo(new Date()) < DAYS ? iso(new Date()) : `${YEAR}-01-01`);
let picked = startDay();

const KINDS = [['reminders', 'Reminder'], ['tasks', 'Task due'], ['goals', 'Goal target']];
const onDay = s => KINDS.flatMap(([k]) => data[k].filter(x => x.date === s).map(item => ({ k, item, done: item.done || !!item.reached })));
const state = s => { const t = iso(today()); return s < t ? 'gone' : s === t ? 'today' : ''; };

function drawCal() {
  const body = $('calBody');
  body.textContent = '';
  $('calTitle').textContent = view.year ? String(YEAR) : MONTHS[view.m];
  $('viewBtn').textContent = view.year ? 'One month' : 'Whole year';
  $('prev').hidden = $('next').hidden = view.year;
  $('prev').disabled = view.m === 0; $('next').disabled = view.m === 11;
  $('prev').style.opacity = view.m === 0 ? 0.3 : 1; $('next').style.opacity = view.m === 11 ? 0.3 : 1;
  $('dayPanel').hidden = view.year;

  if (view.year) {
    body.append(h('div', { className: 'year' }, ...MONTHS.map((name, m) => {
      const g = h('div');
      for (let i = 0; i < new Date(YEAR, m, 1).getDay(); i++) g.append(h('i', { className: 'none' }));
      for (let d = 1; d <= new Date(YEAR, m + 1, 0).getDate(); d++) {
        const s = iso(new Date(YEAR, m, d));
        g.append(h('i', { className: `${state(s)} ${onDay(s).length ? 'has' : ''} ${data.big.includes(s) ? 'big' : ''}` }));
      }
      return h('button', { className: 'mini', 'aria-label': `Open ${name}`, onclick: () => { view = { m, year: false }; drawCal(); } }, h('strong', { textContent: name }), g);
    })));
    return;
  }

  const grid = h('div', { className: 'grid' }, ...['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(t => h('span', { className: 'dow', textContent: t })));
  const first = new Date(YEAR, view.m, 1).getDay();
  for (let d = 1; d <= new Date(YEAR, view.m + 1, 0).getDate(); d++) {
    const s = iso(new Date(YEAR, view.m, d)), items = onDay(s), big = data.big.includes(s);
    const kinds = KINDS.filter(([k]) => items.some(x => x.k === k && !x.done));
    const b = h('button', {
      className: `d ${state(s)} ${big ? 'big' : ''} ${s === picked ? 'sel' : ''}`,
      'aria-label': `${MONTHS[view.m]} ${d}${big ? ', big day' : ''}${items.length ? `, ${items.length} item${items.length > 1 ? 's' : ''}` : ''}`,
      onclick: () => { picked = s; drawCal(); },
    }, h('span', { textContent: d }), h('span', { className: 'dots' }, ...kinds.map(([k]) => h('i', { className: k + '-c' }))));
    if (big) b.append(h('span', { className: 'star', textContent: '★' }));
    if (d === 1) b.style.gridColumnStart = first + 1;
    grid.append(b);
  }
  body.append(grid, h('div', { className: 'key' }, ...KINDS.map(([k, t]) => h('span', {}, h('i', { className: k + '-c' }), t)), h('span', {}, h('b', { textContent: '★' }), 'Big day')));

  const items = onDay(picked), big = data.big.includes(picked), pd = parse(picked);
  const panel = $('dayPanel');
  panel.textContent = '';
  panel.append(
    h('div', { className: 'head' },
      h('h3', { textContent: pd.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) }),
      h('button', { className: 'bigday', textContent: big ? '★ Big day' : '☆ Mark as a big day', 'aria-pressed': String(big), onclick: () => { data.big = big ? data.big.filter(x => x !== picked) : [...data.big, picked]; change(); } })),
    items.length ? h('ul', {}, ...items.map(({ k, item, done }) => h('li', { className: done ? 'done' : '' }, h('i', { className: k + '-c' }), item.text)))
      : h('p', { className: 'empty', textContent: 'Nothing planned. New reminders you add will use this date.' }));
  document.querySelector('.reminders [name=date]').value = picked;
}
$('prev').onclick = () => { view.m = Math.max(0, view.m - 1); drawCal(); };
$('next').onclick = () => { view.m = Math.min(11, view.m + 1); drawCal(); };
$('viewBtn').onclick = () => { view.year = !view.year; drawCal(); };

// ---- LISTS ----
function row(kind, item) {
  const done = !!item.done;
  const box = h('input', { type: 'checkbox', checked: done, 'aria-label': `Done: ${item.text}`, onchange: () => { item.done = !done; change(); } });
  return h('li', { className: done ? 'done' : '' }, box, editable(item), when(item, done), remove(kind, item));
}
function drawList(kind, empty) {
  const ul = $(kind), sorted = [...data[kind]].sort((a, b) => !!a.done - !!b.done || byDate(a, b));
  ul.replaceChildren(...(sorted.length ? sorted.map(x => row(kind, x)) : [h('li', { className: 'empty', textContent: empty })]));
}
function goalRow(g) {
  const done = g.steps.filter(s => s.done).length, all = g.steps.length;
  const pct = g.reached ? 100 : all ? Math.round((done / all) * 100) : 0;
  const li = h('li', {},
    h('div', { className: 'goal-top' }, editable(g), when(g, !!g.reached), remove('goals', g)),
    all || g.reached ? h('div', { className: 'bar', role: 'progressbar', 'aria-valuenow': String(pct), 'aria-label': `Progress on ${g.text}` }, h('i', { style: `width:${pct}%` })) : null,
    h('ul', { className: 'steps' }, ...g.steps.map(s => h('li', { className: s.done ? 'done' : '' },
      h('input', { type: 'checkbox', checked: s.done, 'aria-label': `Done: ${s.text}`, onchange: () => { s.done = !s.done; change(); } }),
      editable(s),
      h('button', { className: 'x', textContent: '×', 'aria-label': `Delete ${s.text}`, onclick: () => { g.steps = g.steps.filter(x => x !== s); change(); } })))));
  if (!g.reached) {
    const input = h('input', { placeholder: 'Add a step toward it', maxLength: 200, 'aria-label': `Add a step toward ${g.text}` });
    li.append(h('form', { className: 'step-add', onsubmit: e => {
      e.preventDefault(); if (!input.value.trim()) return;
      g.steps.push({ text: input.value.trim(), done: false }); change();
      document.querySelector(`[data-goal="${g.id}"] .step-add input`)?.focus();
    } }, input, h('button', { textContent: 'Add step' })));
  }
  li.dataset.goal = g.id;
  li.append(h('button', { className: 'reach', textContent: g.reached ? `⚑ Reached ${short(g.reached)}. Undo` : '⚑ Plant a flag: goal reached', onclick: () => { g.reached = g.reached ? null : iso(new Date()); change(); } }));
  return li;
}

document.querySelectorAll('form.add').forEach(form => {
  form.onsubmit = e => {
    e.preventDefault();
    const text = form.elements.text.value.trim();
    if (!text) return;
    const item = { id: uid(), text, date: form.elements.date.value };
    if (form.dataset.kind === 'goals') item.steps = [];
    data[form.dataset.kind].push(item);
    form.reset(); change(); form.elements.text.focus();
  };
});

function render() {
  drawScene(); drawCal();
  drawList('tasks', 'No tasks yet. Add the first thing that needs doing.');
  drawList('reminders', 'No reminders yet. They show up as dots on the calendar.');
  const goals = [...data.goals].sort((a, b) => !!a.reached - !!b.reached || byDate(a, b));
  $('goals').replaceChildren(...(goals.length ? goals.map(goalRow) : [h('li', { className: 'empty', textContent: 'No goals yet. Each one you reach plants a flag on the trail.' })]));
  const open = data.tasks.filter(t => !t.done).length, hit = data.goals.filter(g => g.reached).length;
  $('tCount').textContent = data.tasks.length ? `${open} to do` : '';
  $('gCount').textContent = data.goals.length ? `${hit} of ${data.goals.length} reached` : '';
}

// ---- WEATHER ----
const WORDS = { 0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Cloudy', 45: 'Foggy', 48: 'Foggy' };
const words = c => WORDS[c] || (c >= 95 ? 'Thunderstorm' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'Snow' : c >= 80 ? 'Showers' : c >= 61 ? 'Rain' : 'Drizzle');
let live = null;

function guess() { const t = new Date().getHours(); return { time: t < 6 || t >= 19 ? 'night' : 'day', sky: 'clear' }; }
function paint() {
  const pick = $('skySel').value;
  const [time, sky] = pick === 'live' ? [(live || guess()).time, (live || guess()).sky] : pick.split(' ');
  scene.setSky({ time, sky });
  fall(sky === 'rain' || sky === 'snow' ? sky : null);
  document.querySelector('.hero').classList.toggle('dark', time === 'night');
}
async function loadWeather() {
  const { name, lat, lon } = data.place;
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,is_day&daily=sunrise,sunset&forecast_days=1&temperature_unit=fahrenheit&timezone=auto&timeformat=unixtime`);
    if (!r.ok) throw new Error(r.status);
    const w = await r.json();
    if (data.place.name !== name) return;
    const code = w.current.weather_code, now = Date.now() / 1000;
    const golden = [w.daily.sunrise[0], w.daily.sunset[0]].some(t => Math.abs(now - t) < 2700);
    const word = words(code);
    live = {
      time: golden ? 'golden' : w.current.is_day ? 'day' : 'night',
      sky: word === 'Snow' ? 'snow' : code >= 51 ? 'rain' : code >= 3 ? 'low' : 'clear',
    };
    $('temp').textContent = Math.round(w.current.temperature_2m) + '°';
    $('wxText').textContent = `${word}, ${name}`;
  } catch {
    live = null;
    $('temp').textContent = '';
    $('wxText').textContent = `Weather unavailable, ${name}`;
  }
  paint();
}
$('wxBtn').onclick = () => { const p = $('wxPanel'); p.hidden = !p.hidden; $('wxBtn').setAttribute('aria-expanded', String(!p.hidden)); };
$('skySel').onchange = paint;
$('placeForm').onsubmit = async e => {
  e.preventDefault();
  const q = $('place').value.trim(), out = $('places');
  if (!q) return;
  try {
    const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=5&name=${encodeURIComponent(q)}`);
    const { results = [] } = await r.json();
    out.replaceChildren(...(results.length ? results.map(p => h('li', {}, h('button', {
      textContent: [p.name, p.admin1, p.country_code].filter(Boolean).join(', '),
      onclick: () => { data.place = { name: p.name, lat: p.latitude, lon: p.longitude }; save(); out.textContent = ''; $('place').value = ''; $('skySel').value = 'live'; loadWeather(); },
    }))) : [h('li', { className: 'fine', textContent: 'No match. Try just the city name.' })]));
  } catch { out.replaceChildren(h('li', { className: 'fine', textContent: "Couldn't search right now. Try again in a minute." })); }
};

render(); paint(); loadWeather();
setInterval(() => { if (!peeking) drawScene(); loadWeather(); }, 15 * 60e3);
