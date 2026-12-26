import { createScene, MONTHLY, EARNED, icon } from './scene.js';
import { createWeather } from './weather.js';
import * as store from './store.js';

const $ = id => document.getElementById(id);
const YEAR = 2027;
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAYS = new Date(YEAR, 1, 29).getMonth() === 1 ? 366 : 365;

// ---- DATES (kept as YYYY-MM-DD text) ----
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const dayNo = d => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(YEAR, 0, 1)) / 864e5);
const short = s => { const d = parse(s); return `${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`; };
const real = () => iso(new Date());
let peeking = null; // a date while "Look ahead" is in use
const today = () => peeking || new Date();
const monthNow = () => { const n = dayNo(new Date()); return n < 0 ? 0 : n >= DAYS ? 11 : new Date().getMonth(); };

// ---- SMALL HELPERS ----
function h(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const k in props) k in n ? (n[k] = props[k]) : n.setAttribute(k, props[k]);
  n.append(...kids.filter(k => k != null));
  return n;
}
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
function editable(text, save) {
  const b = h('button', { className: 'text', title: 'Click to edit', textContent: text });
  b.onclick = () => {
    const i = h('input', { value: text, maxLength: 200, 'aria-label': 'Edit' });
    let over = false;
    const end = keep => { if (over) return; over = true; i.blur(); keep && i.value.trim() && i.value.trim() !== text ? save(i.value.trim()) : render(); };
    i.onblur = () => end(true);
    i.onkeydown = e => { if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false); };
    b.replaceWith(h('span', { className: 'text' }, i)); i.focus();
  };
  return b;
}
const cross = (name, onclick) => h('button', { className: 'x', textContent: '×', 'aria-label': `Delete ${name}`, onclick });
function when(item, done) {
  if (!item.date) return h('span');
  const left = Math.round((parse(item.date) - parse(real())) / 864e5);
  const text = done ? short(item.date) : left === 0 ? 'Today' : left === 1 ? 'Tomorrow' : short(item.date);
  return h('span', { className: 'when' + (done ? '' : left < 0 ? ' late' : left <= 3 ? ' soon' : ''), textContent: text });
}
const byDate = (a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.id.localeCompare(b.id);
let toastTimer;
function toast(text, img) {
  $('toast').replaceChildren(...(img ? [h('img', { src: img, alt: '' })] : []), h('span', { textContent: text }));
  $('toast').classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('show'), 4500);
}

// ---- SETTINGS ----
const DEFAULTS = { id: 'settings', kind: 'settings', earn: true, place: { name: 'San Jose', lat: 37.3394, lon: -121.895 } };
const settings = () => ({ ...DEFAULTS, ...store.get('settings') });

// ---- SCENE ----
const scene = createScene($('scene'));
const fall = createWeather($('weather'));
scene.setMonths(MONTHS.slice(1).map((_, m) => dayNo(new Date(YEAR, m + 1, 1)) / DAYS));
document.querySelector('.months').append(...MONTHS.map(m => h('span', { textContent: m[0] })));
$('peek').max = DAYS - 1;
const earned = () => (settings().earn ? store.all('task').filter(t => t.meaningful && t.done).length : 0);

function drawScene() {
  const d = today(), n = dayNo(d);
  const q = Math.max(0, Math.min(1, peeking ? (n + (n === DAYS - 1 ? 1 : 0)) / DAYS : n < 0 ? 0 : (n + (d.getHours() * 60 + d.getMinutes()) / 1440) / DAYS));
  const month = n < 0 ? 0 : n >= DAYS ? 11 : d.getMonth();
  const pct = Math.floor(q * 100 + 1e-9) + '%';
  scene.setProgress(q, month, pct, earned());
  $('pct').textContent = pct;
  $('dayOf').textContent = n < 0 ? `${plural(-n, 'day')} until you set off` : n >= DAYS ? 'You made the summit' : `Day ${n + 1} of ${DAYS}`;
  const next = MONTHLY[month + 1]?.text;
  $('find').textContent = n < 0 || n >= DAYS ? '' : next ? `${MONTHS[month + 1]}: ${next[0].toLowerCase()}${next.slice(1)}` : 'The summit is close';
  scene.setFlags(store.all('goal').filter(g => g.reached).map(g => ({ text: g.text, frac: Math.max(0.012, Math.min(1, dayNo(parse(g.reached)) / DAYS)) })));
  if (!peeking) $('peek').value = Math.max(0, Math.min(DAYS - 1, n));
  $('peekOff').hidden = !peeking;
  $('peekOut').textContent = peeking ? `${short(iso(d))}. ${MONTHLY[month].text}.` : 'Slide to see the year unfold';
}
const endPeek = () => { peeking = null; picked = startDay(); view.m = monthNow(); };
$('peek').oninput = e => { peeking = new Date(YEAR, 0, 1 + +e.target.value, 12); picked = iso(peeking); view.m = peeking.getMonth(); drawScene(); drawCal(); };
$('peekOff').onclick = () => { endPeek(); drawScene(); drawCal(); };
new ResizeObserver(scene.frame).observe($('scene'));

// ---- CALENDAR ----
const startDay = () => (dayNo(new Date()) >= 0 && dayNo(new Date()) < DAYS ? real() : `${YEAR}-01-01`);
let view = { m: monthNow(), year: false };
let picked = startDay(), filled = '';
const KINDS = [['reminder', 'Reminder'], ['task', 'Task due'], ['goal', 'Goal target']];
const onDay = s => KINDS.flatMap(([k]) => store.all(k).filter(x => x.date === s).map(item => ({ k, item, done: item.done || !!item.reached })));
const state = s => { const t = iso(today()); return s < t ? 'gone' : s === t ? 'today' : ''; };
const isBig = s => !!store.get('big-' + s);

function drawCal() {
  const body = $('calBody');
  body.textContent = '';
  $('calTitle').textContent = view.year ? String(YEAR) : MONTHS[view.m];
  $('viewBtn').textContent = view.year ? 'One month' : 'Whole year';
  $('prev').hidden = $('next').hidden = view.year;
  $('prev').disabled = view.m === 0; $('next').disabled = view.m === 11;
  $('dayPanel').hidden = view.year;

  if (view.year) {
    body.append(h('div', { className: 'year' }, ...MONTHS.map((name, m) => {
      const g = h('div');
      for (let i = 0; i < new Date(YEAR, m, 1).getDay(); i++) g.append(h('i', { className: 'none' }));
      for (let d = 1; d <= new Date(YEAR, m + 1, 0).getDate(); d++) {
        const s = iso(new Date(YEAR, m, d));
        g.append(h('i', { className: `${state(s)} ${onDay(s).length ? 'has' : ''} ${isBig(s) ? 'big' : ''}` }));
      }
      return h('button', { className: 'mini', 'aria-label': `Open ${name}`, onclick: () => { view = { m, year: false }; drawCal(); } }, h('strong', { textContent: name }), g);
    })));
    return;
  }

  const grid = h('div', { className: 'grid' }, ...['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(t => h('span', { className: 'dow', textContent: t })));
  for (let d = 1; d <= new Date(YEAR, view.m + 1, 0).getDate(); d++) {
    const s = iso(new Date(YEAR, view.m, d)), items = onDay(s), big = isBig(s);
    const b = h('button', {
      className: `d ${state(s)} ${big ? 'big' : ''} ${s === picked ? 'sel' : ''}`,
      'aria-label': `${MONTHS[view.m]} ${d}${big ? ', big day' : ''}${items.length ? `, ${plural(items.length, 'item')}` : ''}`,
      onclick: () => { picked = s; drawCal(); },
    }, h('span', { textContent: d }), h('span', { className: 'dots' }, ...KINDS.filter(([k]) => items.some(x => x.k === k && !x.done)).map(([k]) => h('i', { className: k + '-c' }))));
    if (big) b.append(h('span', { className: 'star', textContent: '★' }));
    if (d === 1) b.style.gridColumnStart = new Date(YEAR, view.m, 1).getDay() + 1;
    grid.append(b);
  }
  body.append(grid, h('div', { className: 'key' }, ...KINDS.map(([k, t]) => h('span', {}, h('i', { className: k + '-c' }), t)), h('span', {}, h('b', { textContent: '★' }), 'Big day')));

  const items = onDay(picked), big = isBig(picked);
  $('dayPanel').replaceChildren(
    h('div', { className: 'head' },
      h('h3', { textContent: parse(picked).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) }),
      h('button', { className: 'bigday', textContent: big ? '★ Big day' : '☆ Mark as a big day', 'aria-pressed': String(big), onclick: () => (big ? store.drop('big-' + picked) : store.put({ id: 'big-' + picked, kind: 'big', date: picked })) })),
    items.length ? h('ul', {}, ...items.map(({ k, item, done }) => h('li', { className: done ? 'done' : '' }, h('i', { className: k + '-c' }), item.text)))
      : h('p', { className: 'empty', textContent: 'Nothing planned. New reminders you add will use this date.' }));
  if (filled !== picked) { filled = picked; document.querySelector('.reminders [name=date]').value = picked; }
}
$('prev').onclick = () => { view.m = Math.max(0, view.m - 1); drawCal(); };
$('next').onclick = () => { view.m = Math.min(11, view.m + 1); drawCal(); };
$('viewBtn').onclick = () => { view.year = !view.year; drawCal(); };

// ---- TASKS, REMINDERS, GOALS ----
function tick(item) {
  const before = earned();
  store.put({ ...item, done: !item.done, doneAt: item.done ? null : real() });
  const now = earned(), won = EARNED[now - 1];
  if (item.meaningful && now > before && settings().earn) toast(now <= EARNED.length ? `Earned: ${won.name.toLowerCase()}` : 'Another meaningful one done. He already has all the gear.', now <= EARNED.length ? icon(won.id) : null);
}
function row(item) {
  const star = item.kind === 'task' && settings().earn
    ? h('button', { className: 'mean', textContent: item.meaningful ? '▲' : '△', title: item.meaningful ? 'Meaningful: earns gear' : 'Mark as meaningful', 'aria-label': `Meaningful: ${item.text}`, 'aria-pressed': String(!!item.meaningful), onclick: () => store.put({ ...item, meaningful: !item.meaningful }) })
    : h('span');
  return h('li', { className: item.done ? 'done' : '' },
    h('input', { type: 'checkbox', checked: !!item.done, 'aria-label': `Done: ${item.text}`, onchange: () => tick(item) }),
    editable(item.text, text => store.put({ ...item, text })), when(item, item.done), star, cross(item.text, () => store.drop(item.id)));
}
function drawList(kind, box, empty) {
  const list = store.all(kind).sort((a, b) => !!a.done - !!b.done || byDate(a, b));
  $(box).replaceChildren(...(list.length ? list.map(row) : [h('li', { className: 'empty', textContent: empty })]));
}
const progress = g => (g.reached ? 100 : g.steps.length ? Math.round((g.steps.filter(s => s.done).length / g.steps.length) * 100) : 0);
const bar = g => h('div', { className: 'bar', role: 'progressbar', 'aria-valuenow': String(progress(g)), 'aria-label': `Progress on ${g.text}` }, h('i', { style: `width:${progress(g)}%` }));
const sortedGoals = () => store.all('goal').sort((a, b) => !!a.reached - !!b.reached || byDate(a, b));
function goalRow(g) {
  const steps = fn => store.put({ ...g, steps: fn(g.steps) });
  const li = h('li', {},
    h('div', { className: 'goal-top' }, editable(g.text, text => store.put({ ...g, text })), when(g, !!g.reached), cross(g.text, () => store.drop(g.id))),
    g.steps.length || g.reached ? bar(g) : null,
    h('ul', { className: 'steps' }, ...g.steps.map((s, i) => h('li', { className: s.done ? 'done' : '' },
      h('input', { type: 'checkbox', checked: s.done, 'aria-label': `Done: ${s.text}`, onchange: () => steps(l => l.map((x, j) => (j === i ? { ...x, done: !x.done } : x))) }),
      editable(s.text, text => steps(l => l.map((x, j) => (j === i ? { ...x, text } : x)))),
      cross(s.text, () => steps(l => l.filter((_, j) => j !== i)))))));
  if (!g.reached) {
    const input = h('input', { placeholder: 'Add a step toward it', maxLength: 200, 'aria-label': `Add a step toward ${g.text}` });
    li.append(h('form', { className: 'step-add', onsubmit: e => {
      e.preventDefault(); const text = input.value.trim(); if (!text) return;
      input.value = ''; steps(l => [...l, { text, done: false }]);
      document.querySelector(`[data-goal="${g.id}"] .step-add input`)?.focus();
    } }, input, h('button', { textContent: 'Add step' })));
  }
  li.dataset.goal = g.id;
  li.append(h('button', { className: 'reach', textContent: g.reached ? `⚑ Reached ${short(g.reached)}. Undo` : '⚑ Plant a flag: goal reached', onclick: () => { store.put({ ...g, reached: g.reached ? null : real() }); if (!g.reached) toast('Flag planted on the trail'); } }));
  return li;
}
document.querySelectorAll('form.add').forEach(form => {
  form.onsubmit = e => {
    e.preventDefault();
    const f = form.elements, text = f.text.value.trim(), kind = form.dataset.kind;
    if (!text) return;
    const item = { id: store.uid(), kind, text, date: f.date.value };
    if (kind === 'goal') item.steps = [];
    if (kind === 'task') item.meaningful = f.meaningful.checked;
    form.reset(); filled = '';
    store.put(item); f.text.focus();
  };
});

function drawPack() {
  const on = settings().earn, n = earned(), next = EARNED[n];
  $('earn').checked = on; $('earnText').textContent = on ? 'On' : 'Off';
  $('meanNew').hidden = !on; $('pack').hidden = !on;
  $('packText').textContent = !on ? 'Turn this on to let meaningful tasks earn gear too.' : next ? `Finish a meaningful task to earn ${next.id === 'sunglasses' ? 'sunglasses' : next.id === 'axe' ? 'an ice axe' : 'a ' + next.name.toLowerCase()}.` : 'You earned everything. Nice climbing.';
  $('pack').replaceChildren(...EARNED.map((e, i) => h('li', { className: i < n ? '' : 'not' }, h('img', { src: icon(e.id), alt: '' }), e.name)));
}
$('earn').onchange = e => store.put({ ...settings(), earn: e.target.checked });

// ---- WRITING BOXES (journal and basecamp) ----
// Saves shortly after you stop typing, and never overwrites a box you're typing in
const waiting = new Map();
const flush = () => { waiting.forEach(run => run()); waiting.clear(); };
let flushTimer;
function box(area, value, save) {
  if (document.activeElement !== area || area.dataset.for !== area.dataset.was) area.value = value || '';
  area.dataset.was = area.dataset.for;
  area.oninput = () => { waiting.set(area, () => save(area.value)); clearTimeout(flushTimer); flushTimer = setTimeout(flush, 700); };
  area.onblur = flush;
}
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

// ---- JOURNAL ----
const FEEL = ['Steep', 'Rocky', 'Steady', 'Smooth', 'Soaring'];
const firstSunday = new Date(YEAR, 0, 1 - new Date(YEAR, 0, 1).getDay());
const WEEKS = Array.from({ length: 53 }, (_, i) => iso(new Date(firstSunday.getFullYear(), firstSunday.getMonth(), firstSunday.getDate() + i * 7)));
const weekNow = () => Math.max(0, Math.min(52, Math.floor((dayNo(new Date()) + new Date(YEAR, 0, 1).getDay()) / 7)));
let week = weekNow();
const weekName = s => { const a = parse(s), b = new Date(a); b.setDate(a.getDate() + 6); return `${short(s)} – ${a.getMonth() === b.getMonth() ? b.getDate() : short(iso(b))}`; };
const wrote = e => !!e && !!(e.wins || e.lessons || e.next || e.feel);
function drawJournal() {
  const id = 'week-' + WEEKS[week];
  const save = change => store.put({ id, kind: 'journal', week: WEEKS[WEEKS.indexOf(id.slice(5))], ...store.get(id), ...change });
  const e = store.get(id) || {};
  $('weeks').replaceChildren(...WEEKS.map((w, i) => h('button', { className: `${wrote(store.get('week-' + w)) ? 'wrote' : ''} ${i === week ? 'on' : ''}`, 'aria-label': `Week of ${short(w)}${wrote(store.get('week-' + w)) ? ', written' : ''}`, title: weekName(w), onclick: () => goWeek(i) })));
  $('weekTitle').textContent = weekName(WEEKS[week]);
  $('weekPrev').disabled = week === 0; $('weekNext').disabled = week === 52;
  if (!$('feel').contains(document.activeElement) || $('feel').dataset.for !== id) {
    $('feel').querySelector('div')?.remove();
    $('feel').append(h('div', {}, ...FEEL.map(f => h('label', {}, h('input', { type: 'radio', name: 'feel', checked: e.feel === f, onchange: () => save({ feel: f }) }), f))));
    $('feel').dataset.for = id;
  }
  document.querySelectorAll('[data-field]').forEach(a => { a.dataset.for = id; box(a, e[a.dataset.field], v => save({ [a.dataset.field]: v })); });
  const past = store.all('journal').filter(x => wrote(x) && x.id !== id).sort((a, b) => b.week.localeCompare(a.week));
  $('entries').replaceChildren(...(past.length ? past.map(x => h('li', {}, h('button', { onclick: () => goWeek(WEEKS.indexOf(x.week)) }, h('strong', {}, weekName(x.week), h('em', { textContent: x.feel || '' })), h('span', { textContent: x.wins || x.lessons || x.next || '' }))))
    : [h('li', { className: 'empty', textContent: 'Each week you write shows up here.' })]));
}
const goWeek = i => { flush(); week = Math.max(0, Math.min(52, i)); drawJournal(); };
$('weekPrev').onclick = () => goWeek(week - 1);
$('weekNext').onclick = () => goWeek(week + 1);

// ---- BASECAMP ----
let camp = monthNow();
function drawCamp() {
  const key = `${YEAR}-${String(camp + 1).padStart(2, '0')}`, id = 'camp-' + key;
  const save = change => store.put({ id, kind: 'camp', ...store.get(id), ...change });
  const e = store.get(id) || {};
  const did = store.all('task').filter(t => t.done && t.doneAt?.startsWith(key)), hit = store.all('goal').filter(g => g.reached?.startsWith(key));
  const weeks = store.all('journal').filter(x => wrote(x) && x.week.startsWith(key)).length;
  $('campTitle').textContent = MONTHS[camp];
  $('campPrev').disabled = camp === 0; $('campNext').disabled = camp === 11;
  $('focusLabel').textContent = camp < 11 ? `What's the one thing for ${MONTHS[camp + 1]}?` : "What's the one thing for next year?";
  const meant = did.filter(t => t.meaningful).length;
  $('campSum').textContent = did.length || hit.length || weeks
    ? `You finished ${plural(did.length, 'task')}${meant ? ` (${meant} meaningful)` : ''}, reached ${plural(hit.length, 'goal')} and wrote ${plural(weeks, 'journal entry').replace('entrys', 'entries')}.`
    : `Nothing logged for ${MONTHS[camp]} yet. Finished tasks, goals and journal weeks add up here.`;
  // Keep the goal boxes in place while one is being typed in
  const goals = sortedGoals().filter(g => !g.reached || g.reached >= key), sig = id + goals.map(g => g.id + g.text + progress(g)).join();
  if ($('campGoals').dataset.sig !== sig && !($('campGoals').dataset.id === id && $('campGoals').contains(document.activeElement))) {
    $('campGoals').dataset.sig = sig; $('campGoals').dataset.id = id;
    $('campGoals').replaceChildren(...(goals.length ? goals.map(g => h('div', { className: 'camp-goal' }, h('div', { className: 'head' }, h('h3', { textContent: g.text }), h('span', { className: 'count', textContent: g.reached ? '⚑ Reached' : progress(g) + '%' })), bar(g),
      h('label', {}, 'How is it going?', h('textarea', { rows: 2, 'data-note': g.id })))) : [h('p', { className: 'empty', textContent: 'Add goals on the Trail page and review them here each month.' })]));
  }
  document.querySelectorAll('[data-note]').forEach(a => { a.dataset.for = id; box(a, e.notes?.[a.dataset.note], v => save({ notes: { ...store.get(id)?.notes, [a.dataset.note]: v } })); });
  document.querySelectorAll('[data-camp]').forEach(a => { a.dataset.for = id; box(a, e[a.dataset.camp], v => save({ [a.dataset.camp]: v })); });
}
const goCamp = m => { flush(); camp = Math.max(0, Math.min(11, m)); drawCamp(); };
$('campPrev').onclick = () => goCamp(camp - 1);
$('campNext').onclick = () => goCamp(camp + 1);

// ---- LOOKOUT ----
async function shrink(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  // Small enough for one Firestore entry (1 MB)
  for (const [size, q] of [[1600, .82], [1400, .74], [1100, .68], [800, .6]]) {
    const k = Math.min(1, size / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const data = c.toDataURL('image/jpeg', q);
    if (data.length < 9e5) return { data, w: c.width, h: c.height };
  }
  throw new Error('too big');
}
async function addFiles(files) {
  let bad = 0, n = 0;
  for (const f of files) {
    if (!f.type.startsWith('image/')) { bad++; continue; }
    try { await store.putPhoto({ id: store.uid(), caption: '', at: Date.now() + n++, ...await shrink(f) }); }
    catch (e) { console.error(e); bad++; }
  }
  if (bad) toast(`${plural(bad, 'photo')} couldn't be added. JPG and PNG work best.`);
}
$('files').onchange = e => { addFiles([...e.target.files]); e.target.value = ''; };
const wall = $('wall');
$('page-lookout').ondragover = e => { e.preventDefault(); wall.classList.add('over'); };
$('page-lookout').ondragleave = () => wall.classList.remove('over');
$('page-lookout').ondrop = e => { e.preventDefault(); wall.classList.remove('over'); addFiles([...e.dataTransfer.files]); };
function drawWall() {
  if (wall.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
  const list = store.allPhotos();
  wall.replaceChildren(...(list.length ? list.map(p => h('figure', {},
    h('button', { 'aria-label': p.caption ? `Open ${p.caption}` : 'Open photo', onclick: () => { $('big').querySelector('img').src = p.data; $('big').showModal(); } }, h('img', { src: p.data, alt: p.caption || 'Vision board photo', width: p.w, height: p.h })),
    h('figcaption', {}, h('input', { value: p.caption, placeholder: 'What is this?', maxLength: 140, 'aria-label': 'Caption', onchange: e => store.putPhoto({ ...p, caption: e.target.value.trim() }).catch(err => { console.error(err); toast("That caption didn't save"); }) }), cross(p.caption || 'photo', () => store.dropPhoto(p.id).catch(err => { console.error(err); toast("That photo couldn't be deleted"); })))))
    : [h('p', { className: 'empty', textContent: 'Your vision board is empty. Start with one photo of something you want this year.' })]));
}
$('big').onclick = () => $('big').close();

// ---- PAGES ----
const PAGES = { trail: '2027', journal: 'Journal', basecamp: 'Basecamp', lookout: 'Lookout' };
let page = 'trail';
function open() {
  flush();
  const next = PAGES[location.hash.slice(1)] ? location.hash.slice(1) : 'trail';
  if (next !== 'trail' && peeking) endPeek();
  page = next;
  for (const p in PAGES) $('page-' + p).hidden = p !== page;
  $('hero').classList.toggle('slim', page !== 'trail');
  $('title').textContent = PAGES[page];
  document.title = `Wumara — ${page === 'trail' ? '2027' : PAGES[page]}`;
  document.querySelectorAll('nav a').forEach(a => (a.hash === '#' + page ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  render();
}
addEventListener('hashchange', () => { open(); scrollTo(0, 0); });

function drawAccount() {
  const { mode, name, message } = store.status, inside = mode !== 'local';
  $('who').textContent = mode === 'synced' ? `Synced${name ? ` · ${name}` : ''}` : mode === 'opening' ? 'Opening your entries' : inside ? 'Not synced' : '';
  $('signBtn').textContent = inside ? 'Sign out' : 'Sign in to sync';
  $('notice').hidden = !message; $('notice').textContent = message;
  $('saved').textContent = mode === 'synced' ? 'Private to your account, and synced to every device you sign in on.' : "Saved in this browser only. Sign in to see it on your other devices.";
}
$('signBtn').onclick = () => (store.status.mode === 'local' ? store.signIn() : store.leave());

let placeShown = '';
function render() {
  drawAccount(); drawScene();
  if (page === 'trail') {
    drawCal(); drawPack();
    drawList('task', 'tasks', 'No tasks yet. Add the first thing that needs doing.');
    drawList('reminder', 'reminders', 'No reminders yet. They show up as dots on the calendar.');
    const goals = sortedGoals(), open_ = store.all('task').filter(t => !t.done).length;
    $('goals').replaceChildren(...(goals.length ? goals.map(goalRow) : [h('li', { className: 'empty', textContent: 'No goals yet. Each one you reach plants a flag on the trail.' })]));
    $('tCount').textContent = store.all('task').length ? `${open_} to do` : '';
    $('gCount').textContent = goals.length ? `${goals.filter(g => g.reached).length} of ${goals.length} reached` : '';
  } else if (page === 'journal') drawJournal(); else if (page === 'basecamp') drawCamp(); else drawWall();
  const { place } = settings(), key = place.lat + ',' + place.lon;
  if (key !== placeShown) { placeShown = key; loadWeather(); }
}

// ---- WEATHER ----
const WORDS = { 0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Cloudy', 45: 'Foggy', 48: 'Foggy' };
const words = c => WORDS[c] || (c >= 95 ? 'Thunderstorm' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'Snow' : c >= 80 ? 'Showers' : c >= 61 ? 'Rain' : 'Drizzle');
let live = null;
function guess() { const t = new Date().getHours(); return { time: t < 6 || t >= 19 ? 'night' : 'day', sky: 'clear' }; }
function paint() {
  const pick = $('skySel').value, now = live || guess();
  const [time, sky] = pick === 'live' ? [now.time, now.sky] : pick.split(' ');
  scene.setSky({ time, sky });
  fall(sky === 'rain' || sky === 'snow' ? sky : null);
  $('hero').classList.toggle('dark', time === 'night');
}
async function loadWeather() {
  const { place: { name, lat, lon } } = settings();
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,is_day&daily=sunrise,sunset&forecast_days=1&temperature_unit=fahrenheit&timezone=auto&timeformat=unixtime`);
    if (!r.ok) throw new Error(r.status);
    const w = await r.json();
    if (settings().place.lat !== lat) return;
    const code = w.current.weather_code, now = Date.now() / 1000, word = words(code);
    const golden = [w.daily.sunrise[0], w.daily.sunset[0]].some(t => Math.abs(now - t) < 2700);
    live = { time: golden ? 'golden' : w.current.is_day ? 'day' : 'night', sky: word === 'Snow' ? 'snow' : code >= 51 ? 'rain' : code >= 3 ? 'low' : 'clear' };
    $('temp').textContent = Math.round(w.current.temperature_2m) + '°';
    $('wxText').textContent = `${word}, ${name}`;
  } catch {
    live = null; $('temp').textContent = ''; $('wxText').textContent = `Weather unavailable, ${name}`;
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
    const { results = [] } = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=5&name=${encodeURIComponent(q)}`)).json();
    out.replaceChildren(...(results.length ? results.map(p => h('li', {}, h('button', {
      textContent: [p.name, p.admin1, p.country_code].filter(Boolean).join(', '),
      onclick: () => { out.textContent = ''; $('place').value = ''; $('skySel').value = 'live'; store.put({ ...settings(), place: { name: p.name, lat: p.latitude, lon: p.longitude } }); },
    }))) : [h('li', { className: 'fine', textContent: 'No match. Try just the city name.' })]));
  } catch { out.replaceChildren(h('li', { className: 'fine', textContent: "Couldn't search right now. Try again in a minute." })); }
};

paint();
open();
// Don't redraw the lists while something in them is being edited
store.onChange(() => { if (!document.activeElement?.closest?.('.text, .step-add') || !document.activeElement.value) render(); else drawAccount(); });
store.start();
setInterval(() => { if (!peeking) drawScene(); loadWeather(); }, 15 * 60e3);
