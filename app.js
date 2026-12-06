// Shelf Check — front end. Talks to the Apps Script back end (or the demo back end).
const CFG = window.APP_CONFIG || {};
const DEMO = !CFG.apiUrl;
const TIERS = [10, 20, 40, 50];
const app = document.getElementById('app');
const sheetRoot = document.getElementById('sheet-root');

const S = { token: null, user: null, home: null, autoLock: 5, store: '' };

// ---------- helpers ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => '$' + Number(n).toFixed(2);
const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const addDays = (n) => iso(new Date(Date.now() + n * 86400000));
const niceDate = (s) => s ? new Date(s + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'No date';
const daysLabel = (d) => d === null ? ['?', 'no date'] : d < 0 ? [Math.abs(d), Math.abs(d) === 1 ? 'day ago' : 'days ago'] : d === 0 ? ['0', 'today'] : [d, d === 1 ? 'day left' : 'days left'];
const tierClass = (p) => p ? 't' + p : 'tfd';

const I = {
  tag: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>',
  scan: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 8v8M10 8v8M13 8v8M17 8v8"/></svg>',
  snow: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v20M4.9 4.9l14.2 14.2M2 12h20M4.9 19.1 19.1 4.9"/></svg>',
  cal: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
  back: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
  lock: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="11" width="16" height="10" rx="3"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  refresh: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
  dots: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  logo: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><path d="m8 12 2.5 2.5L15 9"/></svg>'
};

// Thin progress bar at the top whenever the app is waiting on the server.
let pending = 0;
function busy(on) {
  pending = Math.max(0, pending + (on ? 1 : -1));
  document.body.classList.toggle('busy', pending > 0);
}
async function api(action, body = {}) {
  busy(true);
  try { return await apiCall(action, body); } finally { busy(false); }
}
async function apiCall(action, body) {
  const req = { action, token: S.token, ...body };
  if (DEMO) return window.DemoAPI.call(action, req);
  let res;
  try {
    // text/plain keeps this a "simple" request, so Apps Script needs no CORS preflight.
    res = await fetch(CFG.apiUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow' });
  } catch (e) { throw new Error('No connection. Check the Wi-Fi and try again.'); }
  const out = await res.json().catch(() => ({ ok: false, error: 'Unexpected reply from the server' }));
  if (!out.ok) {
    if (out.auth) { lock('Your session ended. Enter your PIN again.'); }
    throw new Error(out.error || 'Something went wrong');
  }
  return out.data;
}

let toastTimer;
function toast(msg, err = false) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.className = 'show' + (err ? ' err' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = err ? 'err' : ''; }, 2600);
}

function render(html) { app.innerHTML = `<div class="view">${html}</div>`; window.scrollTo(0, 0); }

function topbar(title, sub, { back = true, right = '' } = {}) {
  return `<header class="topbar">
    ${back ? `<button class="back" data-go="back" aria-label="Back">${I.back}</button>` : ''}
    <div class="grow"><h1>${esc(title)}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>${right}</header>`;
}

// ---------- navigation ----------
const stack = [];
function go(view, params = {}, push = true) {
  stopCamera();
  if (push) stack.push({ view, params });
  VIEWS[view](params);
}
function back() {
  stack.pop();
  const prev = stack[stack.length - 1] || { view: 'home', params: {} };
  if (!stack.length) stack.push(prev);
  go(prev.view, prev.params, false);
}
app.addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]');
  if (!b) return;
  const to = b.dataset.go;
  if (to === 'back') return back();
  go(to, JSON.parse(b.dataset.params || '{}'));
});

// ---------- auto-lock ----------
let idleTimer;
function resetIdle() {
  clearTimeout(idleTimer);
  if (S.token) idleTimer = setTimeout(() => lock('Locked after being idle.'), S.autoLock * 60000);
}
['pointerdown', 'keydown'].forEach((ev) => document.addEventListener(ev, resetIdle, { passive: true }));

function lock(msg) {
  if (S.token && !DEMO) api('logout').catch(() => {});
  S.token = null; S.user = null; stack.length = 0; closeSheet(); stopCamera();
  VIEWS.login({ msg });
}

// ---------- views ----------
const VIEWS = {};

VIEWS.login = ({ msg = '' } = {}) => {
  let pin = '';
  render(`<section class="login"><div class="login-card">
    <div class="brand"><span class="brand-mark">${I.logo}</span> Shelf Check</div>
    <div class="store-name" id="store">${esc(S.store || ' ')}</div>
    <div class="pin-dots" id="dots">${'<span></span>'.repeat(4)}</div>
    <div class="keypad">
      ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => `<button class="key" data-k="${k}">${k}</button>`).join('')}
      <button class="key ghost" data-k="clear">Clear</button><button class="key" data-k="0">0</button><button class="key ghost" data-k="enter">Enter</button>
    </div>
    <div class="login-msg" id="msg">${esc(msg)}</div>
    <div class="signing" id="signing"><div class="spinner"></div><span>Signing in…</span></div>
    ${DEMO ? '<div class="demo-badge">Demo mode · PIN 1234</div>' : ''}
  </div></section>`);
  const dots = document.getElementById('dots'), m = document.getElementById('msg');
  const paint = () => {
    const n = Math.max(4, pin.length);
    dots.innerHTML = Array.from({ length: n }, (_, i) => `<span class="${i < pin.length ? 'on' : ''}"></span>`).join('');
  };
  let sending = false;
  const submit = async () => {
    if (sending || pin.length < 4) return;
    sending = true; m.textContent = '';
    const card = app.querySelector('.login-card');
    card.classList.add('is-signing');
    try {
      const r = await api('login', { pin });
      S.token = r.token; S.user = r.user; S.home = r.home || null; S.autoLock = r.autoLock || 5;
      resetIdle(); stack.length = 0; go('home');
    } catch (e) {
      card.classList.remove('is-signing');
      dots.classList.remove('shake'); void dots.offsetWidth; dots.classList.add('shake');
      m.textContent = e.message; pin = ''; paint();
    } finally { sending = false; }
  };
  const press = (k) => {
    if (k === 'clear') pin = '';
    else if (k === 'enter') return submit();
    else if (pin.length < 8) pin += k;
    paint();
  };
  app.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => press(b.dataset.k)));
  document.onkeydown = (e) => { if (!S.token) { if (/^\d$/.test(e.key)) press(e.key); if (e.key === 'Enter') press('enter'); if (e.key === 'Backspace') { pin = pin.slice(0, -1); paint(); } } };
  if (!S.store) api('info').then((r) => { S.store = r.store; const el = document.getElementById('store'); if (el) el.textContent = r.store; }).catch(() => {});
};

VIEWS.home = async ({ refresh = false } = {}) => {
  if (refresh || !S.home) {
    if (!S.home) {
      render(`${topbar(`Hi, ${esc(S.user.name.split(' ')[0])}`, 'Loading your shelf…', { back: false })}
        <div class="home-grid"><div class="tiles"><div class="skeleton" style="grid-column:span 2;height:220px"></div>
        <div class="skeleton" style="height:190px"></div><div class="skeleton" style="height:190px"></div></div>
        <aside><div class="skeleton" style="height:260px"></div></aside></div>`);
    }
    try { S.home = await api('home'); } catch (e) { return toast(e.message, true); }
    if (stack[stack.length - 1]?.view !== 'home') return;
  }
  const h = S.home, first = S.user.name.split(' ')[0];
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  render(`
    ${topbar(`${hello}, ${first}`, today, { back: false, right: `
      <span class="chip"><span class="dot"></span>${h.checkedToday} checked today</span>
      <button class="icon-btn" id="refresh" aria-label="Refresh">${I.refresh}</button>
      <button class="icon-btn" id="lockbtn" aria-label="Lock">${I.lock}</button>` })}
    <div class="home-grid">
      <div class="tiles">
        <button class="tile big discount" data-go="discount">
          <span class="ico">${I.tag}</span><span class="count">${h.needsDiscount}</span>
          <h2>Items to discount</h2><p>${h.needsDiscount ? 'Tap to see them by discount level' : 'Nothing to discount right now'}</p>
          <div class="tier-chips">${TIERS.map((t) => `<span>${t}% · ${h.tiers[t] || 0}</span>`).join('')}</div>
        </button>
        <button class="tile scan" data-go="scan">
          <span class="ico">${I.scan}</span><h2>Register new date</h2><p>Scan a barcode and add its expiration date</p>
        </button>
        <button class="tile fd" data-go="list" data-params='{"kind":"expired"}'>
          <span class="ico">${I.snow}</span><span class="count">${h.expired}</span>
          <h2>Freeze / Dispose today</h2><p>Past their date</p>
        </button>
        ${h.nodate ? `<button class="tile nodate big" data-go="list" data-params='{"kind":"nodate"}' style="min-height:150px">
          <span class="ico">${I.cal}</span><span class="count">${h.nodate}</span>
          <h2>Dates to fix</h2><p>Items with a missing or unreadable expiration date</p></button>` : ''}
      </div>
      <aside>
        <div class="notes" id="notes"></div>
        <div class="stats">
          <div class="stat"><b>${h.tracked}</b><span>items tracked</span></div>
          <div class="stat"><b>${h.checkedToday}</b><span>you checked today</span></div>
        </div>
      </aside>
    </div>`);
  renderNotes(h.notes);
  document.getElementById('lockbtn').onclick = () => lock('');
  document.getElementById('refresh').onclick = () => VIEWS.home({ refresh: true });
};

function renderNotes(notes) {
  const box = document.getElementById('notes');
  if (!box) return;
  S.home.notes = notes;
  box.innerHTML = `<h3>My notes ${notes.length ? `<span class="badge">${notes.length}</span>` : ''}</h3>
    ${notes.length ? notes.map((n) => `<div class="note"><button class="check" data-done="${esc(n.id)}" aria-label="Mark done"></button>
      <div>${esc(n.text)}<small>${n.from && n.from !== S.user.name ? 'From ' + esc(n.from) + ' · ' : ''}${esc(n.created)}</small></div></div>`).join('')
      : '<div class="empty-notes">No notes. Add a reminder for yourself below.</div>'}
    <form class="note-add" id="noteform"><input id="notein" placeholder="Add a note…" maxlength="300"><button>Add</button></form>`;
  box.querySelectorAll('[data-done]').forEach((b) => b.onclick = async () => {
    b.closest('.note').classList.add('item', 'leaving');
    try { renderNotes(await api('doneNote', { id: b.dataset.done })); } catch (e) { toast(e.message, true); }
  });
  document.getElementById('noteform').onsubmit = async (e) => {
    e.preventDefault();
    const v = document.getElementById('notein').value.trim();
    if (!v) return;
    try { renderNotes(await api('addNote', { text: v })); } catch (er) { toast(er.message, true); }
  };
}

VIEWS.discount = async () => {
  try { S.home = await api('home'); } catch (e) { toast(e.message, true); }
  const h = S.home;
  const labels = { 10: 'First markdown', 20: 'Getting close', 40: 'Almost out of date', 50: 'Last chance' };
  render(`${topbar('Items to discount', `${h.needsDiscount} item${h.needsDiscount === 1 ? '' : 's'} waiting`)}
    <div class="tier-grid">${TIERS.map((t) => `
      <button class="tier t${t} ${h.tiers[t] ? '' : 'zero'}" data-go="list" data-params='{"kind":"tier","tier":${t}}'>
        <div class="pct">${t}%</div><div class="lbl">${labels[t]}</div>
        <div class="n"><b>${h.tiers[t] || 0}</b><span>item${h.tiers[t] === 1 ? '' : 's'}</span></div>
      </button>`).join('')}</div>
    <p class="hint">Chilled/frozen and dry items have their own timing. A manager can change the days in the Tiers sheet.</p>`);
};

VIEWS.list = async ({ kind, tier }) => {
  const title = kind === 'tier' ? `Discount ${tier}%` : kind === 'expired' ? 'Freeze / Dispose today' : 'Dates to fix';
  const cls = kind === 'tier' ? `t${tier}` : kind === 'expired' ? 'tfd' : 't20';
  render(`${topbar(title, 'Loading…')}<div class="list ${cls}">${'<div class="skeleton"></div>'.repeat(4)}</div>`);
  let items;
  try { items = await api('list', { kind, tier }); } catch (e) { return toast(e.message, true); }
  const sub = document.querySelector('.topbar .sub');
  const draw = () => {
    if (sub) sub.textContent = `${items.length} item${items.length === 1 ? '' : 's'} · most urgent first`;
    const list = app.querySelector('.list');
    if (!items.length) {
      list.outerHTML = `<div class="empty"><div class="big">✓</div><h3>All done here</h3><p>Nothing in this list right now. Nice work.</p></div>`;
      return;
    }
    list.innerHTML = items.map((it, i) => itemCard(it, kind, tier, i)).join('');
    list.querySelectorAll('[data-act]').forEach((b) => b.onclick = () => {
      const it = items.find((x) => x.id === b.dataset.id);
      itemAction(b.dataset.act, it, tier, (removed) => {
        if (removed) {
          const card = b.closest('.item'); card.classList.add('leaving');
          setTimeout(() => { items = items.filter((x) => x.id !== it.id); draw(); }, 280);
        }
      });
    });
  };
  draw();
};

function itemCard(it, kind, tier, i) {
  const [num, unit] = daysLabel(it.daysLeft);
  const pct = kind === 'tier' ? tier : 0;
  const priceRow = it.price ? (pct ? `<span class="old">${money(it.price)}</span><span class="new">${money(it.price * (1 - pct / 100))}</span>` : `<span>${money(it.price)}</span>`) : '';
  const buttons = kind === 'tier'
    ? `<button class="btn primary" data-act="discount" data-id="${esc(it.id)}">Discounted ${tier}%</button>
       <button class="btn" data-act="sold" data-id="${esc(it.id)}">Sold out</button>`
    : kind === 'expired'
      ? `<button class="btn primary" style="background:#2563eb" data-act="freeze" data-id="${esc(it.id)}">Freeze</button>
         <button class="btn danger" data-act="dispose" data-id="${esc(it.id)}">Dispose</button>`
      : `<button class="btn primary" style="background:var(--accent)" data-act="redate" data-id="${esc(it.id)}">Set date</button>`;
  return `<article class="item" style="animation-delay:${Math.min(i, 12) * 30}ms">
    <div class="item-top">
      <div style="flex:1"><div class="item-name">${esc(it.name)}</div>
        <div class="item-meta">${esc([it.category, it.subcategory].filter(Boolean).join(' · ') || it.group)} · ${esc(niceDate(it.expiry))}</div></div>
      <div class="days"><b>${num}</b><small>${unit}</small></div>
    </div>
    <div class="price-row">${priceRow}${it.qty != null ? `<span class="pill">Qty ${it.qty}</span>` : ''}
      ${it.discount ? `<span class="pill">Already ${it.discount}% off</span>` : ''}${it.notes ? `<span class="pill">${esc(it.notes.slice(0, 40))}</span>` : ''}</div>
    <div class="actions">${buttons}<button class="btn" data-act="more" data-id="${esc(it.id)}" aria-label="More">${I.dots}</button></div>
  </article>`;
}

// ---------- action sheets ----------
function openSheet(html) {
  sheetRoot.innerHTML = `<div class="backdrop"></div><div class="sheet" role="dialog"><div class="grabber"></div>${html}</div>`;
  sheetRoot.querySelector('.backdrop').onclick = closeSheet;
  return sheetRoot.querySelector('.sheet');
}
function closeSheet() { sheetRoot.innerHTML = ''; }

function stepper(id, val) {
  return `<div class="stepper"><button type="button" data-step="-1" data-for="${id}">−</button>
    <input id="${id}" type="number" inputmode="numeric" min="0" value="${val ?? ''}" placeholder="—">
    <button type="button" data-step="1" data-for="${id}">+</button></div>`;
}
function wireSteppers(root) {
  root.querySelectorAll('[data-step]').forEach((b) => b.onclick = () => {
    const inp = root.querySelector('#' + b.dataset.for);
    inp.value = Math.max(0, (Number(inp.value) || 0) + Number(b.dataset.step));
  });
}

function itemAction(act, it, tier, done) {
  const run = async (type, extra, okMsg, removes) => {
    try {
      const r = await api('act', { id: it.id, type, ...extra });
      if (r && r.home) S.home = r.home;
      closeSheet(); toast(okMsg); done(removes);
    } catch (e) { toast(e.message, true); }
  };
  const qtySheet = (title, sub, btnLabel, btnCls, type, msg, pct) => {
    const sh = openSheet(`<h3>${title}</h3><div class="muted">${esc(it.name)}</div>${sub || ''}
      <div class="field"><label>How many units</label>${stepper('units', it.qty)}</div>
      <div class="row"><button class="btn" id="cancel">Cancel</button><button class="btn ${btnCls}" id="ok">${btnLabel}</button></div>`);
    wireSteppers(sh);
    sh.querySelector('#cancel').onclick = closeSheet;
    sh.querySelector('#ok').onclick = (e) => { e.target.disabled = true; run(type, { units: sh.querySelector('#units').value, pct }, msg, true); };
  };
  const dateSheet = () => {
    const sh = openSheet(`<h3>Set expiration date</h3><div class="muted">${esc(it.name)}</div>
      <div class="field"><label>Expiration date</label><input type="date" id="d" value="${it.expiry || ''}"></div>
      <div class="row"><button class="btn" id="cancel">Cancel</button><button class="btn accent" id="ok">Save date</button></div>`);
    sh.querySelector('#cancel').onclick = closeSheet;
    sh.querySelector('#ok').onclick = () => {
      const v = sh.querySelector('#d').value;
      if (!v) return toast('Pick a date', true);
      run('redate', { expiry: v }, 'Date updated', true);
    };
  };

  if (act === 'discount') qtySheet(`Discounted ${tier}%`, it.price ? `<div class="muted">New price ${money(it.price * (1 - tier / 100))}</div>` : '', `Done · ${tier}%`, 'accent', 'discount', `Marked ${tier}% off`, tier);
  else if (act === 'sold') run('sold', {}, 'Marked sold out', true);
  else if (act === 'freeze') qtySheet('Freeze', '', 'Freeze', 'accent', 'freeze', 'Moved to freezer', null);
  else if (act === 'dispose') qtySheet('Dispose', '<div class="muted">This removes the item from the shelf list.</div>', 'Dispose', 'danger', 'dispose', 'Disposed', null);
  else if (act === 'redate') dateSheet();
  else if (act === 'more') {
    const sh = openSheet(`<h3>${esc(it.name)}</h3><div class="muted">${esc(niceDate(it.expiry))}${it.lastChecked ? ' · last checked ' + esc(it.lastChecked) + (it.checkedBy ? ' by ' + esc(it.checkedBy) : '') : ''}</div>
      <div class="field"><label>Still on the shelf? Update the count</label>${stepper('units', it.qty)}</div>
      <div class="row"><button class="btn accent" id="check">Save count</button></div>
      <div class="row"><button class="btn" id="redate">Change date</button><button class="btn" id="sold">Sold out</button></div>
      <div class="row"><button class="btn" id="freeze">Freeze</button><button class="btn danger" id="dispose">Dispose</button></div>
      <div class="row"><button class="btn" id="remove">Remove (entered by mistake)</button></div>`);
    wireSteppers(sh);
    sh.querySelector('#check').onclick = () => run('check', { units: sh.querySelector('#units').value }, 'Count saved', false);
    sh.querySelector('#redate').onclick = dateSheet;
    sh.querySelector('#sold').onclick = () => run('sold', {}, 'Marked sold out', true);
    sh.querySelector('#freeze').onclick = () => itemAction('freeze', it, tier, done);
    sh.querySelector('#dispose').onclick = () => itemAction('dispose', it, tier, done);
    sh.querySelector('#remove').onclick = () => run('remove', {}, 'Removed', true);
  }
}

// ---------- scanner ----------
let stream = null, scanLoop = null, detectorPromise = null;
function getDetector() {
  if (!detectorPromise) {
    detectorPromise = import('https://fastly.jsdelivr.net/npm/barcode-detector@3.2.5/dist/es/ponyfill.js')
      .then(({ BarcodeDetector }) => new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39'] }));
  }
  return detectorPromise;
}
function stopCamera() {
  if (scanLoop) { clearTimeout(scanLoop); scanLoop = null; }
  if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
}
function beep() {
  try {
    const ctx = beep.ctx || (beep.ctx = new (window.AudioContext || window.webkitAudioContext)());
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = 1320; g.gain.value = 0.08; o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + 0.09);
  } catch (e) {}
}

VIEWS.scan = () => {
  render(`${topbar('Register new date', 'Scan a barcode or type it in')}
    <div class="scan-grid">
      <div>
        <div class="camera" id="cam"><video id="video" playsinline muted></video><div class="frame"></div>
          <div class="cam-msg" id="cammsg">Starting camera…</div></div>
        <form class="manual" id="manual"><input id="bc" inputmode="numeric" placeholder="Or type / scan with a scanner gun" autocomplete="off"><button class="btn accent" style="height:54px">Look up</button></form>
      </div>
      <div class="panel placeholder-panel" id="result">Point the camera at a barcode.<br>The item will appear here.</div>
    </div>`);
  document.getElementById('manual').onsubmit = (e) => {
    e.preventDefault();
    const v = document.getElementById('bc').value.replace(/\D/g, '');
    if (v) found(v);
  };
  startCamera();
};

async function startCamera() {
  const msg = document.getElementById('cammsg'), video = document.getElementById('video');
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    if (!document.getElementById('video')) return stopCamera();
    video.srcObject = stream; await video.play();
    msg.textContent = '';
  } catch (e) {
    document.getElementById('cam')?.classList.add('off');
    msg.innerHTML = 'Camera is not available.<br>Allow camera access in Safari settings, or type the barcode below.';
    return;
  }
  let det;
  try { det = await getDetector(); } catch (e) { msg.textContent = 'Could not load the scanner. Type the barcode below.'; return; }
  const tick = async () => {
    if (!stream) return;
    try {
      if (video.readyState >= 2) {
        const codes = await det.detect(video);
        if (codes.length) { const c = codes[0].rawValue; beep(); document.getElementById('cam').classList.add('hit'); stopScanning(); return found(c); }
      }
    } catch (e) {}
    scanLoop = setTimeout(tick, 120);
  };
  tick();
}
function stopScanning() { if (scanLoop) { clearTimeout(scanLoop); scanLoop = null; } }
function resumeScanning() {
  document.getElementById('cam')?.classList.remove('hit');
  if (stream) { const v = document.getElementById('video'); getDetector().then((det) => {
    const tick = async () => { if (!stream) return; try { const c = await det.detect(v); if (c.length) { beep(); document.getElementById('cam').classList.add('hit'); return found(c[0].rawValue); } } catch (e) {} scanLoop = setTimeout(tick, 120); };
    tick();
  }); }
}

async function found(code) {
  const box = document.getElementById('result');
  box.className = 'panel'; box.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
  let r;
  try { r = await api('lookup', { barcode: code }); } catch (e) { toast(e.message, true); resumeScanning(); return; }
  const p = r.product;
  const quick = [[7, '1 week'], [14, '2 weeks'], [30, '1 month'], [90, '3 months'], [180, '6 months'], [365, '1 year']];
  box.innerHTML = `
    <div class="muted">Barcode ${esc(code)}</div>
    ${p ? `<h3>${esc(p.name)}</h3><div class="muted">${esc([p.category, p.subcategory].filter(Boolean).join(' · '))}${p.group ? ' · ' + esc(p.group) : ''}${p.price ? ' · ' + money(p.price) : ''}</div>`
        : `<h3>New item</h3><span class="tag-new">Not in the product list</span>
           <div class="field"><label>Item name</label><input id="name" placeholder="What is it?"></div>`}
    ${r.batches.length ? `<div class="field"><label>Already tracking</label>${r.batches.map((b) => `<div class="batch"><span>Expires ${esc(niceDate(b.expiry))}</span><span>${b.qty != null ? 'Qty ' + b.qty : ''}</span></div>`).join('')}</div>` : ''}
    <div class="field"><label>Expiration date</label><input type="date" id="exp" min="${addDays(-30)}">
      <div class="quick">${quick.map(([d, l]) => `<button type="button" data-d="${d}">+${l}</button>`).join('')}</div></div>
    <div class="field"><label>Quantity</label>${stepper('qty', 1)}</div>
    <div class="field"><label>Note (optional)</label><input id="note" placeholder="e.g. back stock, top shelf"></div>
    <div class="row" style="display:flex;gap:10px;margin-top:20px">
      <button class="btn" id="skip" style="height:56px">Cancel</button>
      <button class="btn accent wide" id="save" style="flex:1">Save & scan next</button></div>`;
  wireSteppers(box);
  box.querySelectorAll('[data-d]').forEach((b) => b.onclick = () => {
    box.querySelectorAll('[data-d]').forEach((x) => x.classList.remove('on')); b.classList.add('on');
    document.getElementById('exp').value = addDays(Number(b.dataset.d));
  });
  document.getElementById('skip').onclick = reset;
  document.getElementById('save').onclick = async (e) => {
    const exp = document.getElementById('exp').value;
    if (!exp) return toast('Pick the expiration date', true);
    if (exp < addDays(-30) || exp > addDays(3650)) return toast('That date looks wrong. Check the year.', true);
    e.target.disabled = true;
    try {
      await api('addItem', { barcode: code, expiry: exp, qty: document.getElementById('qty').value,
        notes: document.getElementById('note').value, name: document.getElementById('name')?.value || '' });
      toast('Saved ✓'); S.home = null; reset();
    } catch (er) { toast(er.message, true); e.target.disabled = false; }
  };
  function reset() {
    box.className = 'panel placeholder-panel'; box.innerHTML = 'Ready for the next barcode.';
    document.getElementById('bc').value = '';
    resumeScanning();
  }
}

// ---------- start ----------
VIEWS.login({});
