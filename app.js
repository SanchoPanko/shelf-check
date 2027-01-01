// Shelf Check — front end. Talks to the Apps Script back end (or the demo back end).
const APP_VERSION = '4.2'; // see CHANGELOG.md
const MIN_SCRIPT = '4.2'; // oldest Code.gs this app works with (app-only releases keep the script as is)
const CFG = window.APP_CONFIG || {};
// Open the app with ?test=1 to use the test version of the script (config.js testApiUrl); everyone else uses apiUrl.
const TEST = /[?&]test=1\b/.test(location.search) && !!CFG.testApiUrl;
const API_URL = TEST ? CFG.testApiUrl : CFG.apiUrl;
const DEMO = !API_URL;
if (TEST) document.body.classList.add('test-mode');
const TIERS = [10, 20, 40, 50];
const app = document.getElementById('app');
const sheetRoot = document.getElementById('sheet-root');

const S = { token: null, user: null, home: null, autoLock: 5, store: '' };
const LISTS = {};          // last copy of each list, shown instantly while a fresh one loads
const GONE = new Set();    // items closed on this iPad, hidden even if an older list still has them

// ---------- helpers ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => '$' + Number(n).toFixed(2);
const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const addDays = (n) => iso(new Date(Date.now() + n * 86400000));
const niceDate = (s) => s ? new Date(s + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'No date';
const daysLabel = (d) => d === null ? ['?', 'no date'] : d < 0 ? [Math.abs(d), Math.abs(d) === 1 ? 'day ago' : 'days ago'] : d === 0 ? ['0', 'today'] : [d, d === 1 ? 'day left' : 'days left'];
const tierClass = (p) => p ? 't' + p : 'tfd';

const I = {
  pin: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s7-6.6 7-12a7 7 0 1 0-14 0c0 5.4 7 12 7 12Z"/><circle cx="12" cy="10" r="2.6"/></svg>',
  print: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v7H6z"/></svg>',
  tag: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>',
  scan: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 8v8M10 8v8M13 8v8M17 8v8"/></svg>',
  snow: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v20M4.9 4.9l14.2 14.2M2 12h20M4.9 19.1 19.1 4.9"/></svg>',
  layers: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/></svg>',
  cal: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
  back: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
  lock: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="11" width="16" height="10" rx="3"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  refresh: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
  dots: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  admin: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/></svg>',
  search: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  truck: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 17V5H2v12h3M14 9h4l4 4v4h-3M9 17h6"/><circle cx="7" cy="17.5" r="2"/><circle cx="17" cy="17.5" r="2"/></svg>',
  box: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8 12 3 3 8v8l9 5 9-5V8Z"/><path d="m3 8 9 5 9-5M12 13v8"/></svg>',
  clock: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>',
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
const offlineError = () => { const e = new Error('No connection. Check the Wi-Fi and try again.'); e.offline = true; return e; };
/** raw = true: used by the outbox; an expired session does not lock the app. */
async function apiCall(action, body, raw = false) {
  const req = { action, token: S.token, ...body };
  if (DEMO) { if (window.DEMO_OFFLINE) throw offlineError(); return window.DemoAPI.call(action, req); }
  let res, out;
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), action === 'received' ? 90000 : 30000);
  try {
    // text/plain keeps this a "simple" request, so Apps Script needs no CORS preflight.
    res = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow', signal: ctl.signal });
    out = await res.json().catch(() => null);
  } catch (e) { throw offlineError(); } finally { clearTimeout(timer); }
  if (!out) throw offlineError();
  if (!out.ok) {
    if (out.auth && !raw) { lock('Your session ended. Enter your PIN again.'); }
    const e = new Error(out.error || 'Something went wrong'); e.auth = !!out.auth; e.needCode = !!out.needCode; throw e;
  }
  return out.data;
}

// ---------- Outbox: every save waits on the iPad until the server has it ----------
// Kept in the iPad's storage, so nothing is lost if the Wi-Fi drops or the app is closed.
const OUTBOX_KEY = 'shelfcheck-outbox';
let outbox = [];
try { outbox = JSON.parse(localStorage.getItem(OUTBOX_KEY) || '[]'); } catch (e) { outbox = []; }
let lastOffline = false, flushing = false, retryTimer = null;
function saveOutbox() { try { localStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox)); } catch (e) {} paintOutbox(); }
function queue(action, body, meta = {}) {
  outbox.push({ rid: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), action, body, meta, token: S.token });
  saveOutbox(); flush();
}
async function flush() {
  if (flushing || !outbox.length) return;
  flushing = true; clearTimeout(retryTimer);
  try {
    while (outbox.length) {
      const e = outbox[0];
      if (!e.token) { if (!S.token) break; e.token = S.token; }
      try {
        const res = await apiCall(e.action, { ...e.body, rid: e.rid, token: e.token }, true);
        lastOffline = false; outbox.shift(); saveOutbox(); onSent(e, res);
      } catch (err) {
        if (err.offline) { lastOffline = true; retryTimer = setTimeout(flush, 15000); break; }
        if (err.auth) {
          // Session ran out before it was sent: send it with the current session, or wait for the next login.
          if (S.token && S.token !== e.token) { e.token = S.token; saveOutbox(); continue; }
          e.token = null; saveOutbox(); break;
        }
        outbox.shift(); saveOutbox(); onFailed(e, err);
      }
    }
  } finally { flushing = false; paintOutbox(); }
}
function onSent(e, res) {
  S.homeStale = true;
  if (!outbox.length && (onView('location') || onView('locations'))) loadPlaces();
  if (e.action === 'addItem') {
    const b = S.scan?.b[e.meta.key]?.find((x) => x[0] === e.meta.tmp);
    if (b && res?.id) { b[0] = res.id; storeScan(); }
    if (res?.replaced) toast(`${e.meta.label}: older entry with the same date replaced`);
  }
}
function onFailed(e, err) {
  if (e.meta.id) { GONE.delete(e.meta.id); GONE.delete((e.meta.ck || '') + '|' + e.meta.id); }
  Object.keys(LISTS).forEach((k) => delete LISTS[k]);
  toast(`Not saved: ${e.meta.label || 'an item'}. ${err.message}`, true, 7000);
  if (e.action === 'addItem' || e.action === 'setLocation' || e.action === 'setTags') loadScanData(true);
  if (e.meta.recv) { delete RECV.days[e.meta.recv]; if (onView('received')) VIEWS.received(); }
}
function paintOutbox() {
  let el = document.getElementById('outbox');
  if (!el) { el = document.createElement('div'); el.id = 'outbox'; document.body.appendChild(el); }
  const n = outbox.length;
  el.className = n ? (lastOffline || !navigator.onLine ? 'show off' : 'show') : '';
  el.textContent = !n ? '' : (lastOffline || !navigator.onLine) ? `No Wi-Fi · ${n} save${n === 1 ? '' : 's'} waiting, will send by itself` : `Sending ${n}…`;
}
window.addEventListener('online', () => { lastOffline = false; flush(); });
window.addEventListener('offline', paintOutbox);
setInterval(() => { if (outbox.length) flush(); }, 30000);

let toastTimer;
function toast(msg, err = false, ms = 2600) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.className = 'show' + (err ? ' err' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = err ? 'err' : ''; }, ms);
}

function render(html) { app.innerHTML = `<div class="view">${html}</div>`; window.scrollTo(0, 0); }

/** "Products updated today 3:02 AM" under the date on home; red when the last nightly update failed. */
function syncLine(s) {
  if (!s || !s.at) return '';
  const when = (iso) => {
    if (!iso) return 'never';
    const d = new Date(iso), now = new Date(), days = Math.round((new Date(now.toDateString()) - new Date(d.toDateString())) / 864e5);
    const t = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    return days === 0 ? `today ${t}` : days === 1 ? `yesterday ${t}` : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' ' + t;
  };
  if (!s.ok) return ` <span class="sync-line bad" title="${esc(s.error || '')}">· Product update failed ${esc(when(s.at))}${s.lastOk ? ` · last OK ${esc(when(s.lastOk))}` : ''}</span>`;
  const stale = Date.now() - new Date(s.at) > 36 * 3600e3;
  const extra = s.added ? ` · ${s.added} new` : '';
  return ` <span class="sync-line${stale ? ' bad' : ''}">· Products updated ${esc(when(s.at))}${extra}</span>`;
}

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
  S.token = null; S.user = null; S.home = null; GONE.clear(); Object.keys(LISTS).forEach((k) => delete LISTS[k]); stack.length = 0; closeSheet(); stopCamera();
  VIEWS.login({ msg });
}

// ---------- views ----------
const VIEWS = {};
const CODE_KEY = 'shelfcheck-storecode';

/** Store code: typed once per iPad. Without it the script refuses every PIN, so nobody can guess PINs from outside. */
VIEWS.storeCode = ({ msg = '' } = {}) => {
  document.onkeydown = null;
  render(`<section class="login"><div class="login-card">
    <div class="brand"><span class="brand-mark">${I.logo}</span> Shelf Check</div>
    <div class="store-name">This iPad needs the store code once.</div>
    <input id="scode" class="code-input" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX" maxlength="20">
    <button class="btn accent wide" id="scsave" style="margin-top:14px">Save</button>
    <div class="login-msg" id="msg">${esc(msg)}</div>
    <div class="muted code-help">A manager can find it in Admin › Settings, or in the sheet menu Expiry App › Show store code.</div>
    <div class="version">App v${APP_VERSION}</div>
  </div></section>`);
  const inp = document.getElementById('scode');
  const save = () => {
    const v = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (v.length < 12) { document.getElementById('msg').textContent = 'The code has 12 letters and numbers.'; return; }
    localStorage.setItem(CODE_KEY, v); localStorage.setItem(CODE_KEY + '-tried', '1');
    VIEWS.login({ msg: 'Store code saved. Enter your PIN.' });
  };
  document.getElementById('scsave').onclick = save;
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
  setTimeout(() => inp.focus(), 50);
};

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
    <div class="version" id="version">App v${APP_VERSION}</div>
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
      const r = await api('login', { pin, storeCode: localStorage.getItem(CODE_KEY) || '' });
      S.token = r.token; S.user = r.user; S.home = r.home || null; S.autoLock = r.autoLock || 5;
      resetIdle(); stack.length = 0; go('home'); flush();
    } catch (e) {
      card.classList.remove('is-signing');
      if (e.needCode) { localStorage.removeItem(CODE_KEY); return VIEWS.storeCode({ msg: localStorage.getItem(CODE_KEY + '-tried') ? e.message : '' }); }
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
  const showVersion = () => {
    const el = document.getElementById('version');
    if (!el) return;
    const sv = S.scriptVersion;
    el.textContent = `App v${APP_VERSION}` + (sv ? ` · Script v${sv}` : '') + (TEST ? ' · TEST VERSION' : '');
    el.classList.toggle('warn', !!sv && !DEMO && verLess(sv, MIN_SCRIPT));
    if (el.classList.contains('warn')) el.textContent += ' · versions don’t match, update the other one';
  };
  showVersion();
  api('info').then((r) => { S.store = r.store; S.scriptVersion = r.version || '1.3 or older'; const el = document.getElementById('store'); if (el) el.textContent = r.store; showVersion(); }).catch(() => {});
};

// Home numbers: shown right away from memory, refreshed quietly in the background.
let homeLoad = null;
function refreshHome() {
  if (!homeLoad) homeLoad = api('home').then((h) => { S.home = h; S.homeAt = Date.now(); S.homeStale = false; S.locs = h.locations || []; S.tags = h.tags || []; seedLists(); return h; })
    .finally(() => { homeLoad = null; });
  return homeLoad;
}
// After the home numbers load, fetch every list once in the background so opening any list is instant.
function seedLists() {
  const waiting = outbox.length;
  apiCall('list', { kind: 'all' }).then((all) => {
    const by = (f) => all.filter(f).sort((a, b) => (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999));
    LISTS.all = all; if (!waiting && !outbox.length) PLACE.done.clear();
    LISTS.expired = by((it) => it.expired);
    LISTS.nodate = by((it) => it.daysLeft === null);
    LISTS.noqty = by((it) => it.qty === null && !it.expired && it.daysLeft !== null);
    LISTS.discounted = all.filter((it) => it.discount > 0 && !it.expired).sort((a, b) => (a.checkedTs || 0) - (b.checkedTs || 0));
    TIERS.forEach((t) => { LISTS['tier' + t] = by((it) => !it.expired && it.tier === t && it.discount < it.tier); });
  }).catch(() => {});
}
const homeIsOld = () => S.homeStale || !S.homeAt || Date.now() - S.homeAt > 30000;
const onView = (v) => stack[stack.length - 1]?.view === v && !sheetRoot.innerHTML;

VIEWS.home = async ({ refresh = false } = {}) => {
  if (S.home && (refresh || homeIsOld())) {
    refreshHome().then(() => {
      const ni = document.getElementById('notein');
      if (onView('home') && !(ni && (ni.value || document.activeElement === ni))) VIEWS.home();
    }).catch((e) => toast(e.offline ? 'No Wi-Fi · showing the last numbers' : e.message, true));
    if (refresh) toast('Refreshing…');
  }
  if (!S.home) {
    {
      render(`${topbar(`Hi, ${esc(S.user.name.split(' ')[0])}`, 'Loading your shelf…', { back: false })}
        <div class="home-grid"><div class="tiles"><div class="skeleton" style="grid-column:span 2;height:220px"></div>
        <div class="skeleton" style="height:190px"></div><div class="skeleton" style="height:190px"></div></div>
        <aside><div class="skeleton" style="height:260px"></div></aside></div>`);
    }
    try { await refreshHome(); } catch (e) { return toast(e.message, true); }
    if (stack[stack.length - 1]?.view !== 'home') return;
  }
  const h = S.home, first = S.user.name.split(' ')[0];
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  render(`
    ${topbar(`${hello}, ${first}`, `${esc(today)}${syncLine(h.productSync)}`, { back: false, right: `
      <span class="chip"><span class="dot"></span>${h.checkedToday} checked today</span>
      <button class="icon-btn" id="refresh" aria-label="Refresh">${I.refresh}</button>
      ${isManager() ? `<button class="chip admin-chip" data-go="admin">${I.admin}<span>Admin</span></button>` : ''}
      <button class="icon-btn" id="lockbtn" aria-label="Lock">${I.lock}</button>` })}
    <div class="search-row"><button class="search-bar" data-go="search">${I.search}<span>Search any item by name or barcode</span></button>
      <button class="history-btn" data-go="history">${I.clock}<span>Item history</span></button></div>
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
          <h2>Freeze / Dispose today</h2><p>Past their date${new Date().getDay() === 0 ? ' · meat to freeze' : ''}</p>
        </button>
        <button class="side-card wide recv" data-go="received">
          <span class="ico">${I.truck}</span>
          <span class="txt"><b>Received deliveries</b><small>Get today's received items from the register and add their dates, vendor by vendor</small></span></button>
        <button class="side-card wide recv places" data-go="locations">
          <span class="ico">${I.pin}</span>
          <span class="txt"><b>Check by location or tag</b><small>All the dates to check, grouped by where the items are in the store or by your own tags</small></span>
          ${h.toCheck ? `<span class="count">${h.toCheck}</span>` : ''}</button>
        ${h.nodate ? `<button class="tile nodate big" data-go="list" data-params='{"kind":"nodate"}' style="min-height:150px">
          <span class="ico">${I.cal}</span><span class="count">${h.nodate}</span>
          <h2>Dates to fix</h2><p>Items with a missing or unreadable expiration date</p></button>` : ''}
      </div>
      <aside>
        <div class="notes" id="notes"></div>
        <div class="stats">
          <div class="stat"><b>${h.tracked}</b><span>Items tracked</span></div>
          <div class="stat"><b>${h.checkedToday}</b><span>You checked today</span></div>
        </div>
        ${h.recount ? `<button class="side-card recount" data-go="recount">
          <span class="ico">${I.layers}</span>
          <span class="txt"><b>Count on hand</b><small>Items with more than one date</small></span>
          <span class="count">${h.recount}</span></button>` : ''}
        ${h.noqty ? `<button class="side-card noqty" data-go="list" data-params='{"kind":"noqty"}'>
          <span class="ico">${I.box}</span>
          <span class="txt"><b>Needs quantity</b><small>New dates that haven't been counted</small></span>
          <span class="count">${h.noqty}</span></button>` : ''}
      </aside>
    </div>`);
  renderNotes(h.notes);
  loadScanData();
  document.getElementById('lockbtn').onclick = () => lock('');
  document.getElementById('refresh').onclick = () => VIEWS.home({ refresh: true });
};

function renderNotes(notes) {
  const box = document.getElementById('notes');
  if (!box) return;
  S.home.notes = notes;
  box.innerHTML = `<h3>My notes ${notes.length ? `<span class="badge">${notes.length}</span>` : ''}</h3>
    ${notes.length ? notes.map((n) => `<div class="note"><button class="check" data-done="${esc(n.id)}" aria-label="Mark done"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg></button>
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
  if (!S.home) { try { await refreshHome(); } catch (e) { return toast(e.message, true); } }
  else if (homeIsOld()) refreshHome().then(() => { if (onView('discount')) VIEWS.discount(); }).catch(() => {});
  const h = S.home;
  const labels = { 10: 'First markdown', 20: 'Getting close', 40: 'Almost out of date', 50: 'Last chance' };
  render(`${topbar('Items to discount', `${h.needsDiscount} item${h.needsDiscount === 1 ? '' : 's'} waiting`)}
    <div class="tier-grid">${TIERS.map((t) => `
      <button class="tier t${t} ${h.tiers[t] ? '' : 'zero'}" data-go="list" data-params='{"kind":"tier","tier":${t}}'>
        <div class="pct">${t}%</div><div class="lbl">${labels[t]}</div>
        <div class="n"><b>${h.tiers[t] || 0}</b><span>item${h.tiers[t] === 1 ? '' : 's'}</span></div>
      </button>`).join('')}</div>
    <button class="side-card ondisc wide" data-go="list" data-params='{"kind":"discounted"}'>
      <span class="ico">${I.tag}</span>
      <span class="txt"><b>Items currently on discount</b><small>Check they're still on the shelf and update how many are left. Oldest check first.</small></span>
      <span class="count">${h.onDiscount ?? ''}</span></button>
    <p class="hint">Each department follows its own rules (chilled, freezable, meat or dry). Managers can change them under Admin → Discount rules.</p>`);
};

VIEWS.list = async ({ kind, tier }) => {
  const title = kind === 'tier' ? `Discount ${tier}%` : kind === 'expired' ? 'Freeze / Dispose today' : kind === 'noqty' ? 'Needs quantity' : kind === 'discounted' ? 'Items currently on discount' : 'Dates to fix';
  const cls = kind === 'tier' ? `t${tier}` : kind === 'expired' ? 'tfd' : kind === 'noqty' ? 'tq' : kind === 'discounted' ? 't10' : 't20';
  const ck = kind + (tier || '');
  const cached = LISTS[ck];
  render(`${topbar(title, cached ? '&nbsp;' : 'Loading…')}<div class="list ${cls}">${cached ? '' : '<div class="skeleton"></div>'.repeat(4)}</div>`);
  let items = cached ? cached.filter((x) => !GONE.has(x.id) && !GONE.has(ck + '|' + x.id)) : null;
  const sub = document.querySelector('.topbar .sub');
  const draw = () => {
    LISTS[ck] = items;
    if (sub) sub.textContent = kind === 'discounted' ? `${items.length} item${items.length === 1 ? '' : 's'} · checked longest ago first` : kind === 'noqty' ? `${items.length} item${items.length === 1 ? '' : 's'} · count them when you pass by` : `${items.length} item${items.length === 1 ? '' : 's'} · most urgent first`;
    const list = app.querySelector('.list');
    if (!list) return;
    if (!items.length) {
      list.innerHTML = `<div class="empty" style="grid-column:1/-1"><div class="big">✓</div><h3>All done here</h3><p>Nothing in this list right now. Nice work.</p></div>`;
      return;
    }
    list.innerHTML = items.map((it, i) => itemCard(it, kind, tier, i)).join('');
    wireSteppers(list);
    list.querySelectorAll('[data-act]').forEach((b) => b.onclick = () => {
      const it = items.find((x) => x.id === b.dataset.id);
      itemAction(b.dataset.act, it, tier, (removed) => {
        if (removed) {
          const card = b.closest('.item'); card.classList.add('leaving');
          setTimeout(() => { items = items.filter((x) => x.id !== it.id); draw(); }, 280);
        } else draw();
      }, ck);
    });
  };
  if (items) draw();
  try {
    const fresh = await api('list', { kind, tier });
    if (stack[stack.length - 1]?.view !== 'list' || stack[stack.length - 1]?.params?.kind !== kind || stack[stack.length - 1]?.params?.tier !== tier) { LISTS[ck] = fresh; return; }
    items = fresh.filter((x) => !GONE.has(x.id) && !GONE.has(ck + '|' + x.id));
    if (!sheetRoot.innerHTML) draw(); else LISTS[ck] = items;
  } catch (e) { toast(e.message, true); if (!items) { items = []; draw(); } }
};

VIEWS.recount = async () => {
  render(`${topbar('Count on hand', 'Loading…')}<div class="list">${'<div class="skeleton"></div>'.repeat(3)}</div>`);
  let groups;
  try { groups = await api('list', { kind: 'recount' }); } catch (e) { return toast(e.message, true); }
  const sub = document.querySelector('.topbar .sub');
  const draw = () => {
    if (sub) sub.textContent = `${groups.length} item${groups.length === 1 ? '' : 's'} with more than one date · 0 left = sold`;
    const list = app.querySelector('.list');
    if (!groups.length) { list.outerHTML = `<div class="empty"><div class="big">✓</div><h3>All counted</h3><p>No items with more than one date need counting.</p></div>`; return; }
    list.innerHTML = groups.map((g, gi) => `<article class="item recount-card" data-g="${gi}">
      <div class="item-name">${esc(g.name)}</div><div class="item-meta">${esc(g.category || g.group)} · ${g.entries.length} dates on file</div>
      ${g.entries.map((e, ei) => { const [n, u] = daysLabel(e.daysLeft); return `<div class="count-row">
        <div><b>${esc(niceDate(e.expiry))}</b><small>${n} ${u}${e.received ? ' · received ' + esc(niceDate(e.received)) : ''}</small><small class="gone-note">Not found, will be marked sold</small></div>
        <div class="count-ctl">${stepper(`c${gi}_${ei}`, e.qty ?? '')}${notFoundBtn(`c${gi}_${ei}`)}</div></div>`; }).join('')}
      <div class="actions"><button class="btn primary" style="background:var(--accent)" data-save="${gi}">Save counts</button>
        <button class="btn" data-none="${gi}">None found · all sold</button></div></article>`).join('');
    wireSteppers(list);
    wireNotFound(list);
    list.querySelectorAll('[data-none]').forEach((b) => b.onclick = () => {
      if (!b.classList.contains('confirm')) { b.classList.add('confirm'); b.textContent = 'Tap again to mark all sold'; setTimeout(() => { b.classList.remove('confirm'); b.textContent = 'None found · all sold'; }, 3500); return; }
      const gi = Number(b.dataset.none);
      groups[gi].entries.forEach((e, ei) => { document.getElementById(`c${gi}_${ei}`).value = 0; });
      list.querySelector(`[data-save="${gi}"]`).click();
    });
    list.querySelectorAll('[data-save]').forEach((b) => b.onclick = async () => {
      const gi = Number(b.dataset.save), g = groups[gi];
      const counts = g.entries.map((e, ei) => ({ id: e.id, qty: document.getElementById(`c${gi}_${ei}`).value }));
      if (counts.some((c) => c.qty === '')) return toast('Enter a count for every date, or tap Not found', true);
      b.disabled = true;
      queue('count', { counts }, { label: g.name });
      S.homeStale = true;
      const sold = counts.filter((c) => Number(c.qty) === 0).length;
      toast(sold === counts.length ? 'All dates marked sold' : sold ? `Saved · ${sold} date${sold === 1 ? '' : 's'} marked sold` : 'Counts saved');
      b.closest('.item').classList.add('leaving');
      setTimeout(() => { groups = groups.filter((x) => x !== g); draw(); }, 280);
    });
  };
  draw();
};

function checkedWhen(d) {
  const n = Math.round((Date.parse(addDays(0)) - Date.parse(d)) / 86400000);
  return n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${niceDate(d)} (${n} days ago)`;
}
/** Discount that goes on a price label: the one being applied, or the one the item already has. 0 = no label. */
const labelPct = (it, kind) => !it.price || it.expired ? 0 : (kind !== 'discounted' && it.tier > it.discount ? it.tier : it.discount) || 0;
/** Sends labels to the store's label printer, then checks that they really came out. */
async function printLabel(it, pct, qty = 1) {
  const many = qty === 1 ? 'label' : `${qty} labels`;
  toast(`Sending ${many} to the printer…`);
  try {
    const r = await api('printLabel', { id: it.id, pct, qty });
    if (!r.printer.online) return toast('The label is waiting: the store PC that prints is not answering. It prints if the PC is back within an hour.', true, 7000);
    for (const wait of [4000, 5000, 7000]) {
      await new Promise((ok) => setTimeout(ok, wait));
      if (!S.token) return;
      const s = await apiCall('printStatus', { job: r.job }, true);
      if (s.status === 'Printed') return toast(qty === 1 ? 'Label printed ✓' : `${qty} labels printed ✓`);
      if (s.printer.problem) return toast(`${s.printer.problem}. The label prints once that is fixed.`, true, 7000);
    }
    toast('The label has not printed yet. Check the label printer.', true, 7000);
  } catch (e) { toast('Label not confirmed. ' + e.message, true, 5000); }
}
function itemCard(it, kind, tier, i) {
  const [num, unit] = daysLabel(it.daysLeft);
  const pct = kind === 'tier' ? tier : kind === 'discounted' ? it.discount : 0;
  const priceRow = it.price ? (pct ? `<span class="old">${money(it.price)}</span><span class="new">${money(it.price * (1 - pct / 100))}</span>` : `<span>${money(it.price)}</span>`) : '';
  const buttons = kind === 'tier'
    ? `<button class="btn primary" data-act="discount" data-id="${esc(it.id)}">Discounted ${tier}%</button>
       <button class="btn" data-act="sold" data-id="${esc(it.id)}">Sold out</button>`
    : kind === 'expired'
      ? `<button class="btn primary" style="background:#2563eb" data-act="freeze" data-id="${esc(it.id)}">Freeze</button>
         <button class="btn danger" data-act="dispose" data-id="${esc(it.id)}">Dispose</button>`
      : kind === 'ok'
        ? `<button class="btn" data-act="sold" data-id="${esc(it.id)}">Sold out</button>`
      : kind === 'discounted'
        ? `<div class="qty-line full">${stepper('q_' + esc(it.id), it.qty ?? 1)}<button class="btn primary" style="background:var(--accent)" data-act="setqty" data-id="${esc(it.id)}">Save count</button></div>
           <button class="btn" data-act="sold" data-id="${esc(it.id)}">Sold out</button>`
      : kind === 'noqty'
        ? `<div class="qty-line">${stepper('q_' + esc(it.id), 1)}<button class="btn primary" style="background:var(--accent)" data-act="setqty" data-id="${esc(it.id)}">Save</button></div>`
        : `<button class="btn primary" style="background:var(--accent)" data-act="redate" data-id="${esc(it.id)}">Set date</button>`;
  return `<article class="item ${kind === 'tier' ? 't' + tier : kind === 'expired' ? 'tfd' : ''}" style="animation-delay:${Math.min(i, 12) * 30}ms">
    <div class="item-top">
      <div style="flex:1"><div class="item-name">${esc(it.name)}</div>
        <div class="item-meta">${esc([it.category, it.subcategory].filter(Boolean).join(' · ') || it.group)} · ${esc(niceDate(it.expiry))}</div></div>
      <div class="days"><b>${num}</b><small>${unit}</small></div>
    </div>
    <div class="price-row">${priceRow}${it.qty != null ? `<span class="pill">Qty ${it.qty}</span>` : ''}
      ${it.discount ? `<span class="pill ${kind === 'discounted' ? 'on' : ''}">${kind === 'discounted' ? 'On' : 'Already'} ${it.discount}% off</span>` : ''}${it.notes ? `<span class="pill">${esc(it.notes.slice(0, 40))}</span>` : ''}${locPill(it)}${tagPill(it)}${['tier', 'discounted', 'ok'].includes(kind) && labelPct(it, kind) ? `<button class="print-btn" data-act="print" data-id="${esc(it.id)}">${I.print}<span>Print label</span></button>` : ''}</div>
    <div class="actions">${buttons}<button class="btn" data-act="more" data-id="${esc(it.id)}" aria-label="More">${I.dots}</button></div>
    <div class="card-foot"><div>${it.received ? `Received ${esc(niceDate(it.received))}` : ''}</div><div>${it.lastChecked ? `Last checked ${esc(checkedWhen(it.lastChecked))}${it.checkedBy ? ' by ' + esc(it.checkedBy) : ''}` : ''}</div></div>
  </article>`;
}

// ---------- locations: where an item is kept in the store ----------
const PLACE = { all: false, by: 'loc', done: new Set() };   // all: every date instead of only the ones to check; done: handled here, until the fresh list arrives
const kindOf = (it) => it.expired ? 'expired' : it.daysLeft === null ? 'nodate' : it.tier && it.discount < it.tier ? 'tier' : 'ok';
/** Like kindOf, plus "needs quantity" and "on discount": what has to be done when someone stands in front of the item. */
const placeKind = (it) => { const k = kindOf(it); return k !== 'ok' ? k : it.qty == null ? 'noqty' : it.discount > 0 ? 'discounted' : 'ok'; };
const toCheck = (it) => !['ok', 'discounted'].includes(placeKind(it));
/** A location picked on this iPad that the server does not have yet. */
const pendingLoc = (key) => { const e = outbox.filter((x) => x.action === 'setLocation' && x.meta.key === key).pop(); return e ? e.meta.loc : null; };
const deptLoc = (key, cat, sub) => { const p = S.scan?.p[key]; return S.scan?.ld?.[(p ? p[1] : cat || '') + '|' + (p ? p[2] : sub || '')] || ''; };
const locOf = (it) => pendingLoc(it.key) ?? (it.location || '');
const scanLoc = (key, cat, sub) => pendingLoc(key) ?? (S.scan?.l?.[key] || deptLoc(key, cat, sub));
const locPill = (it) => !S.locs?.length ? '' : `<button type="button" class="pill loc-pill ${locOf(it) ? '' : 'none'}" data-act="loc" data-id="${esc(it.id)}">${I.pin}<span>${esc(locOf(it) || 'Set location')}</span></button>`;

/** Saves the location of an item. It goes for every date of that item. loc '' = back to its department's location. */
function saveLocation(it, loc) {
  const shown = loc || deptLoc(it.key, it.category, it.subcategory);
  if (S.scan) { S.scan.l = S.scan.l || {}; if (loc) S.scan.l[it.key] = loc; else delete S.scan.l[it.key]; storeScan(); }
  Object.values(LISTS).forEach((l) => l.forEach((x) => { if (x.key === it.key) x.location = shown; }));
  it.location = shown;
  queue('setLocation', { barcode: it.barcode, name: it.name, location: loc }, { label: it.name, key: it.key, loc: shown });
}
function pickLocation(it, done) {
  const now = locOf(it), own = S.scan?.l?.[it.key], dept = deptLoc(it.key, it.category, it.subcategory);
  const sh = openSheet(`<h3>Where is it kept?</h3><div class="muted">${esc(it.name)}</div>
    <div class="loc-grid">${S.locs.map((l, i) => `<button type="button" class="btn ${l === now ? 'accent' : ''}" data-loc="${i}">${esc(l)}</button>`).join('')}</div>
    <div class="row">${own ? `<button class="btn" id="locclear">${dept ? `Same as its department (${esc(dept)})` : 'No location'}</button>` : ''}<button class="btn" id="cancel">Cancel</button></div>`);
  const set = (loc) => { closeSheet(); saveLocation(it, loc); toast(it.location ? `${it.name}: ${it.location}` : 'Location removed'); done(); };
  sh.querySelectorAll('[data-loc]').forEach((b) => b.onclick = () => set(S.locs[b.dataset.loc]));
  sh.querySelector('#cancel').onclick = closeSheet;
  const c = sh.querySelector('#locclear'); if (c) c.onclick = () => set('');
}

// ---------- tags: your own labels, an item can have several ----------
/** Tags of an item, with the changes made on this iPad that the server does not have yet. */
const tagsOf = (key, base) => outbox.filter((x) => x.action === 'setTags' && x.meta.key === key)
  .reduce((l, x) => l.filter((t) => !x.body.remove.includes(t) && !x.body.add.includes(t)).concat(x.body.add), base || []).sort();
const itemTags = (it) => tagsOf(it.key, it.tags);
const scanTags = (key) => tagsOf(key, S.scan?.t?.[key]);
const tagPill = (it) => {
  const l = itemTags(it);
  if (!l.length && !S.tags?.length && !isManager()) return '';
  return `<button type="button" class="pill loc-pill tag-pill ${l.length ? '' : 'none'}" data-act="tag" data-id="${esc(it.id)}">${I.tag}<span>${esc(l.join(', ') || 'Add tag')}</span></button>`;
};
function saveTags(it, add, remove) {
  if (!add.length && !remove.length) return;
  const next = itemTags(it).filter((t) => !remove.includes(t) && !add.includes(t)).concat(add).sort();
  if (S.scan) { S.scan.t = S.scan.t || {}; if (next.length) S.scan.t[it.key] = next; else delete S.scan.t[it.key]; storeScan(); }
  Object.values(LISTS).forEach((l) => l.forEach((x) => { if (x.key === it.key) x.tags = next; }));
  it.tags = next;
  queue('setTags', { barcode: it.barcode, name: it.name, add, remove }, { label: it.name, key: it.key });
}
function pickTags(it, done) {
  const had = itemTags(it), on = new Set(had);
  const sh = openSheet(`<h3>Tags</h3><div class="muted">${esc(it.name)}</div><div class="quick tag-pick" id="tagpick"></div>
    ${isManager() ? '<form class="loc-add" id="tagadd"><input id="tagnew" maxlength="40" placeholder="New tag, e.g. Local" autocomplete="off"><button class="btn">Create</button></form>' : ''}
    <div class="row"><button class="btn" id="cancel">Cancel</button><button class="btn accent" id="ok">Save tags</button></div>`);
  const paint = () => {
    const box = sh.querySelector('#tagpick');
    box.innerHTML = S.tags.map((t, i) => `<button type="button" class="${on.has(t) ? 'on' : ''}" data-t="${i}">${esc(t)}</button>`).join('') || '<div class="muted">No tags yet. Create the first one below.</div>';
    box.querySelectorAll('[data-t]').forEach((b) => b.onclick = () => { const t = S.tags[b.dataset.t]; if (on.has(t)) on.delete(t); else on.add(t); paint(); });
  };
  paint();
  const create = async () => {
    const i = sh.querySelector('#tagnew'), v = i?.value.trim();
    if (!v) return true;
    const same = S.tags.find((t) => t.toLowerCase() === v.toLowerCase());
    if (same) on.add(same);
    else { try { S.tags = await api('adminSaveTag', { was: '', name: v }); on.add(v); } catch (e) { toast(e.message, true); return false; } }
    i.value = ''; paint(); return true;
  };
  const f = sh.querySelector('#tagadd'); if (f) f.onsubmit = (e) => { e.preventDefault(); create(); };
  sh.querySelector('#cancel').onclick = closeSheet;
  sh.querySelector('#ok').onclick = async (e) => {
    e.target.disabled = true;
    if (!await create()) { e.target.disabled = false; return; }   // a name typed but not created yet counts too
    closeSheet();
    saveTags(it, [...on].filter((t) => !had.includes(t)), had.filter((t) => !on.has(t)));
    toast(on.size ? 'Tags saved' : 'No tags on this item'); done();
  };
}
/** Managers: create, rename or delete a tag. after(newName) runs when saved ('' = deleted). */
function tagSheet(was, after) {
  const n = was && S.scan?.t ? Object.values(S.scan.t).filter((l) => l.includes(was)).length : 0;
  const sh = openSheet(`<h3>${was ? 'Edit tag' : 'New tag'}</h3><div class="field"><label>Name</label><input id="tname" maxlength="40" value="${esc(was)}" placeholder="e.g. Local" autocomplete="off"></div>
    <div class="row"><button class="btn" id="cancel">Cancel</button><button class="btn accent" id="ok">${was ? 'Save' : 'Create tag'}</button></div>
    ${was ? '<div class="row"><button class="btn danger" id="tdel">Delete tag</button></div>' : ''}`);
  const send = async (body, name, msg) => {
    sh.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    try {
      // Tags saved a moment ago go first, so renaming never leaves one behind.
      if (outbox.length) { await flush(); if (outbox.length) throw new Error('Some saves are still being sent. Try again in a moment.'); }
      S.tags = await api('adminSaveTag', body);
      const swap = (l) => l.filter((t) => t !== was).concat(l.includes(was) && name ? [name] : []).sort();
      if (was) {
        Object.values(LISTS).forEach((l) => l.forEach((x) => { if (x.tags?.includes(was)) x.tags = swap(x.tags); }));
        if (S.scan?.t) { Object.keys(S.scan.t).forEach((k) => { S.scan.t[k] = swap(S.scan.t[k]); }); storeScan(); }
      }
      closeSheet(); toast(msg); after(name);
    } catch (e) { toast(e.message, true); sh.querySelectorAll('button').forEach((b) => { b.disabled = false; }); }
  };
  sh.querySelector('#cancel').onclick = closeSheet;
  sh.querySelector('#ok').onclick = () => { const v = sh.querySelector('#tname').value.trim(); if (!v) return toast('Type a name for the tag', true); if (v === was) return closeSheet(); send({ was, name: v }, v, was ? 'Tag renamed' : 'Tag created'); };
  const d = sh.querySelector('#tdel');
  if (d) d.onclick = () => {
    if (!d.classList.contains('confirm')) { d.classList.add('confirm'); d.textContent = n ? `Tap again to take it off ${n} item${n === 1 ? '' : 's'} and delete it` : 'Tap again to delete it'; return; }
    send({ was, remove: true }, '', 'Tag deleted');
  };
}

/** Reads every open date again and repaints the location screens. */
let placeLoad = null;
function loadPlaces() {
  if (placeLoad) { PLACE.again = true; return placeLoad; }   // something was saved meanwhile: read once more after this one
  const sent = outbox.length;
  placeLoad = api('list', { kind: 'all' }).then((l) => { LISTS.all = l; if (!sent && !outbox.length) PLACE.done.clear(); paintPlaces(); })
    .catch((e) => { if (e.auth) return; toast(e.offline && LISTS.all ? 'No Wi-Fi · showing the last list' : e.message, true); if (!LISTS.all) { const l = app.querySelector('.recv-list, .list'); if (l && (onView('locations') || onView('location'))) l.innerHTML = '<div class="empty"><h3>Couldn\u2019t load the dates</h3><p>Go back and try again.</p></div>'; } })
    .finally(() => { placeLoad = null; if (PLACE.again) { PLACE.again = false; if (S.token) loadPlaces(); } });
  return placeLoad;
}
function paintPlaces() {
  const top = stack[stack.length - 1];
  // Never repaint under someone typing a count.
  if (!top || sheetRoot.innerHTML || (document.activeElement?.tagName === 'INPUT' && app.contains(document.activeElement))) return;
  if (top.view === 'locations') VIEWS.locations({ fresh: true });
  else if (top.view === 'location') PLACE.draw?.();
}
const placeItems = () => (LISTS.all || []).filter((it) => !GONE.has(it.id) && !PLACE.done.has(it.id));

VIEWS.locations = ({ fresh = false } = {}) => {
  const byTag = PLACE.by === 'tag', locs = (byTag ? S.tags : S.locs) || [], y = window.scrollY;
  const seg = `<div class="recv-days"><div class="seg" id="byseg"><button type="button" data-by="loc" class="${byTag ? '' : 'on'}">Location</button><button type="button" data-by="tag" class="${byTag ? 'on' : ''}">Tag</button></div>
    ${byTag && isManager() ? '<button class="btn" id="newtag">+ New tag</button>' : ''}</div>`;
  const wire = () => {
    app.querySelectorAll('[data-by]').forEach((b) => b.onclick = () => { PLACE.by = b.dataset.by; VIEWS.locations({ fresh: !!LISTS.all }); });
    const nt = document.getElementById('newtag'); if (nt) nt.onclick = () => tagSheet('', (name) => { PLACE.all = false; go('location', { name, by: 'tag' }); });
  };
  if (!locs.length && byTag) {
    render(`${topbar('Check by tag', 'No tags yet')}${seg}<div class="empty"><h3>No tags yet</h3><p>${isManager() ? 'Create a tag, for example Local or Promo, then add it to any item.' : 'A manager can create tags.'}</p></div>`);
    return wire();
  }
  if (!locs.length) {
    render(`${topbar('Check by location', 'No locations yet')}${seg}<div class="empty"><h3>Add your store locations first</h3>
      <p>${isManager() ? 'For example Aisle 1, Dairy fridge, Freezer. Then pick where each department is kept.' : 'A manager can add them in Admin › Locations.'}</p>
      ${isManager() ? `<button class="btn accent" data-go="admin" data-params='{"tab":"locations"}'>Add locations</button>` : ''}</div>`);
    return wire();
  }
  const all = LISTS.all ? placeItems() : null, due = all ? all.filter(toCheck).length : 0;
  const row = (name) => {
    const own = all.filter((it) => byTag ? itemTags(it).includes(name) : locOf(it) === name), n = own.filter(toCheck).length, old = own.filter((it) => placeKind(it) === 'expired').length;
    if (!name && !own.length) return '';
    return `<button class="panel recv-vendor recv-head ${name ? '' : 'noloc'}" data-place="${esc(name)}">
      <span class="grow"><b>${esc(name || 'No location yet')}</b><small>${own.length} date${own.length === 1 ? '' : 's'} on file${old ? ` · ${old} to freeze or dispose` : ''}</small></span>
      <span class="recv-left ${n ? '' : 'zero'}">${n ? `${n} to check` : '✓ Done'}</span><span class="recv-arrow side">${I.back}</span></button>`;
  };
  render(`${topbar(byTag ? 'Check by tag' : 'Check by location', all ? `${due} date${due === 1 ? '' : 's'} to check in the store` : 'Loading…')}${seg}
    <div class="recv-list">${all ? locs.map(row).join('') + (byTag ? '' : row('')) : '<div class="skeleton" style="height:76px"></div>'.repeat(5)}</div>
    <p class="hint">To check: discounts to put on, items to freeze or dispose, dates to fix and dates that need a count.</p>`);
  if (fresh) window.scrollTo(0, y);
  wire();
  app.querySelectorAll('[data-place]').forEach((b) => b.onclick = () => { PLACE.all = false; go('location', { name: b.dataset.place, by: byTag ? 'tag' : 'loc' }); });
  if (!fresh) loadPlaces();
};

VIEWS.location = ({ name = '', by = 'loc' } = {}) => {
  const tag = by === 'tag';
  render(`${topbar(name || 'No location yet', '&nbsp;', { right: `${tag && isManager() ? '<button class="chip admin-chip" id="tagedit"><span>Edit tag</span></button>' : ''}${name ? `<button class="chip admin-chip" id="placescan">${I.scan}<span>${tag ? 'Scan items to tag' : 'Scan items into here'}</span></button>` : ''}` })}
    <div class="seg" id="placeseg"><button type="button" data-all="0">To check</button><button type="button" data-all="1">All dates</button></div>
    <div class="list"></div>${tag ? '<div id="nodates"></div>' : ''}`);
  const list = app.querySelector('.list'), sub = app.querySelector('.topbar .sub');
  // Tagged items without an open date have no card, so they are listed below.
  const drawNoDates = () => {
    const box = document.getElementById('nodates'); if (!box) return;
    const onFile = new Set((LISTS.all || []).map((it) => it.key));
    const keys = LISTS.all ? [...new Set([...Object.keys(S.scan?.t || {}), ...outbox.filter((x) => x.action === 'setTags').map((x) => x.meta.key)])].filter((k) => !onFile.has(k) && scanTags(k).includes(name)) : [];
    const its = keys.map((k) => ({ key: k, barcode: k, name: S.scan?.p[k]?.[0] || S.scan?.u[k]?.[0] || 'Barcode ' + k, tags: S.scan?.t?.[k] || [] })).sort((a, b) => a.name.localeCompare(b.name));
    box.innerHTML = its.length ? `<div class="panel" style="margin-top:18px"><h3>Tagged, no date on file</h3>${its.map((it, i) => `<div class="recv-row placed"><div class="recv-txt"><b>${esc(it.name)}</b></div>
      <button class="btn" data-tags="${i}">Tags</button><button class="btn" data-reg="${i}">Add a date</button></div>`).join('')}</div>` : '';
    box.querySelectorAll('[data-tags]').forEach((b) => b.onclick = () => pickTags(its[b.dataset.tags], () => draw()));
    box.querySelectorAll('[data-reg]').forEach((b) => b.onclick = () => go('scan', { code: its[b.dataset.reg].key }));
  };
  const draw = PLACE.draw = () => {
    if (!document.body.contains(list)) return;
    app.querySelectorAll('#placeseg button').forEach((b) => b.classList.toggle('on', (b.dataset.all === '1') === PLACE.all));
    if (!LISTS.all) { list.innerHTML = '<div class="skeleton"></div>'.repeat(4); return; }
    // Counts typed but not saved yet stay as they are.
    const typed = [...list.querySelectorAll('input[id^="q_"]')].filter((i) => i.value !== i.defaultValue).map((i) => [i.id, i.value]);
    const own = placeItems().filter((it) => tag ? itemTags(it).includes(name) : locOf(it) === name), due = own.filter(toCheck);
    const items = (PLACE.all ? own : due).slice().sort((a, b) => (a.daysLeft ?? -9999) - (b.daysLeft ?? -9999));
    sub.textContent = `${due.length} to check · ${own.length} date${own.length === 1 ? '' : 's'} on file`;
    list.innerHTML = items.map((it, i) => itemCard(it, placeKind(it), it.tier, i)).join('')
      || `<div class="empty" style="grid-column:1/-1"><div class="big">✓</div><h3>${own.length ? (tag ? 'All checked' : 'All checked here') : 'Nothing here yet'}</h3><p>${own.length ? `No dates need anything ${tag ? 'for this tag' : 'in this location'} right now.` : `No dates on file for this ${tag ? 'tag' : 'location'}.`}</p></div>`;
    drawNoDates();
    typed.forEach(([id, v]) => { const i = document.getElementById(id); if (i) i.value = v; });
    wireSteppers(list);
    list.querySelectorAll('[data-act]').forEach((b) => b.onclick = () => {
      const it = items.find((x) => x.id === b.dataset.id);
      itemAction(b.dataset.act, it, it.tier, (removed) => {
        if (!removed) return draw();
        PLACE.done.add(it.id);
        b.closest('.item').classList.add('leaving'); setTimeout(draw, 280);
      }, placeKind(it));
    });
  };
  app.querySelectorAll('#placeseg button').forEach((b) => b.onclick = () => { PLACE.all = b.dataset.all === '1'; draw(); });
  const ps = document.getElementById('placescan'); if (ps) ps.onclick = () => go('scan', { place: name, by });
  const te = document.getElementById('tagedit');
  if (te) te.onclick = () => tagSheet(name, (now) => { if (!now) return back(); stack[stack.length - 1].params = { name: now, by }; VIEWS.location({ name: now, by }); });
  draw(); loadPlaces(); loadScanData().then(drawNoDates);
};

// ---------- action sheets ----------
function openSheet(html) {
  sheetRoot.innerHTML = `<div class="backdrop"></div><div class="sheet" role="dialog"><div class="grabber"></div>${html}</div>`;
  sheetRoot.querySelector('.backdrop').onclick = closeSheet;
  return sheetRoot.querySelector('.sheet');
}
function closeSheet() { sheetRoot.innerHTML = ''; }

function verLess(a, b) {
  const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
  if (pa.some(isNaN)) return true;
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d < 0; }
  return false;
}
// "Not found" button for a count row: sets the count to 0 (= sold) and greys the row out. Tap again to undo.
const notFoundBtn = (id) => `<button type="button" class="nf-btn" data-nf="${id}">Not found</button>`;
function wireNotFound(root) {
  const sync = (inp) => {
    const row = inp.closest('.count-row'); if (!row) return;
    const gone = inp.value !== '' && Number(inp.value) === 0;
    row.classList.toggle('gone', gone);
    const b = row.querySelector('[data-nf]'); if (b) b.textContent = gone ? 'Undo' : 'Not found';
  };
  root.querySelectorAll('[data-nf]').forEach((b) => {
    const inp = root.querySelector('#' + b.dataset.nf);
    b.onclick = () => { inp.value = b.closest('.count-row').classList.contains('gone') ? '' : 0; sync(inp); };
    inp.addEventListener('input', () => sync(inp));
    root.querySelectorAll(`[data-for="${b.dataset.nf}"]`).forEach((s) => s.addEventListener('click', () => sync(inp)));
    sync(inp);
  });
}

function stepper(id, val) {
  const minus = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M5 12h14"/></svg>';
  const plus = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M5 12h14M12 5v14"/></svg>';
  return `<div class="stepper"><button type="button" data-step="-1" data-for="${id}" aria-label="Less">${minus}</button>
    <input id="${id}" type="number" inputmode="numeric" min="0" value="${val ?? ''}" placeholder="—">
    <button type="button" data-step="1" data-for="${id}" aria-label="More">${plus}</button></div>`;
}
function wireSteppers(root) {
  root.querySelectorAll('[data-step]').forEach((b) => b.onclick = () => {
    const inp = root.querySelector('#' + b.dataset.for);
    const v = (Number(inp.value) || 0) + Number(b.dataset.step);
    inp.value = inp.dataset.neg ? v : Math.max(0, v);
  });
}

function itemAction(act, it, tier, done, ck = '') {
  // The screen updates right away; the save runs in the background.
  const run = (type, extra, okMsg, removes) => {
    closeSheet(); toast(okMsg);
    if (removes) GONE.add(['sold', 'freeze', 'dispose', 'remove'].includes(type) ? it.id : ck + '|' + it.id);
    else if (extra && extra.units !== undefined && extra.units !== '') it.qty = Number(extra.units);
    if (!removes) { it.lastChecked = addDays(0); it.checkedBy = S.user?.name || ''; if (type === 'discount') it.discount = Number(extra.pct) || it.discount; }
    S.homeStale = true;
    done(removes);
    queue('act', { id: it.id, type, ...extra }, { label: it.name, id: it.id, ck });
  };
  const qtySheet = (title, sub, btnLabel, btnCls, type, msg, pct) => {
    const sh = openSheet(`<h3>${title}</h3><div class="muted">${esc(it.name)}</div>${sub || ''}
      <div class="field"><label>How many units</label>${stepper('units', it.qty ?? 1)}</div>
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

  if (act === 'print') {
    // One tap = one label. A second tap within 2 seconds is ignored; ⋯ has the choice of how many.
    if (Date.now() - (it.printedAt || 0) < 2000) return;
    it.printedAt = Date.now();
    return printLabel(it, labelPct(it, ck));
  }
  if (act === 'loc') return pickLocation(it, () => done(false));
  if (act === 'tag') return pickTags(it, () => done(false));
  if (act === 'setqty') {
    const q = document.getElementById('q_' + it.id)?.value;
    if (q === '' || q == null) return toast('Enter how many', true);
    if (Number(q) === 0) return run('sold', { units: 0 }, 'None left · marked sold', true);
    return run('check', { units: q }, `Quantity saved · ${q}`, ck === 'noqty');
  }
  if (act === 'discount') qtySheet(`Discounted ${tier}%`, it.price ? `<div class="muted">New price ${money(it.price * (1 - tier / 100))}</div>` : '', `Done · ${tier}%`, 'accent', 'discount', `Marked ${tier}% off`, tier);
  else if (act === 'sold') run('sold', {}, 'Marked sold out', true);
  else if (act === 'freeze') qtySheet('Freeze', '', 'Freeze', 'accent', 'freeze', 'Moved to freezer', null);
  else if (act === 'dispose') qtySheet('Dispose', '<div class="muted">This removes the item from the shelf list.</div>', 'Dispose', 'danger', 'dispose', 'Disposed', null);
  else if (act === 'redate') dateSheet();
  else if (act === 'more') {
    const sh = openSheet(`<h3>${esc(it.name)}</h3><div class="muted">${esc(niceDate(it.expiry))}${it.lastChecked ? ' · last checked ' + esc(it.lastChecked) + (it.checkedBy ? ' by ' + esc(it.checkedBy) : '') : ''}</div>
      <div class="field"><label>Still on the shelf? Update the count</label>${stepper('units', it.qty)}</div>
      <div class="row"><button class="btn accent" id="check">Save count</button></div>
      ${labelPct(it, ck) ? `<div class="field"><label>Price labels, ${labelPct(it, ck)}% off: ${money(it.price)} → ${money(it.price * (1 - labelPct(it, ck) / 100))}</label>${stepper('labels', 1)}</div>
      <div class="row"><button class="btn" id="printn">${I.print} Print labels</button></div>` : ''}
      <div class="row"><button class="btn" id="redate">Change date</button><button class="btn" id="sold">Sold out</button></div>
      <div class="row"><button class="btn" id="freeze">Freeze</button><button class="btn danger" id="dispose">Dispose</button></div>
      <div class="row"><button class="btn" id="remove">Remove (entered by mistake)</button></div>`);
    wireSteppers(sh);
    sh.querySelector('#check').onclick = () => run('check', { units: sh.querySelector('#units').value }, 'Count saved', ck === 'noqty');
    const pn = sh.querySelector('#printn');
    if (pn) pn.onclick = () => {
      const n = Number(sh.querySelector('#labels').value);
      if (!Number.isInteger(n) || n < 1 || n > 50) return toast('Print 1 to 50 labels at a time', true);
      closeSheet(); printLabel(it, labelPct(it, ck), n);
    };
    sh.querySelector('#redate').onclick = dateSheet;
    sh.querySelector('#sold').onclick = () => run('sold', {}, 'Marked sold out', true);
    sh.querySelector('#freeze').onclick = () => itemAction('freeze', it, tier, done, ck);
    sh.querySelector('#dispose').onclick = () => itemAction('dispose', it, tier, done, ck);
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
// One scanner at a time: camGen changes whenever the camera stops, so old loops end by themselves.
let camGen = 0, camStarting = false, scanning = false, lastCode = '', lastSeen = 0, detectFails = 0;
// Every camera stream this app ever opened, so none can be left holding the camera.
const allStreams = new Set();
function stopCamera() {
  camGen++; scanning = false;
  if (scanLoop) { clearTimeout(scanLoop); scanLoop = null; }
  if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
  allStreams.forEach((st) => st.getTracks().forEach((t) => t.stop())); allStreams.clear();
  // Let go of the camera fully, so it starts again next time (iPad).
  const v = document.getElementById('video');
  if (v) { try { v.pause(); } catch (e) {} v.srcObject = null; }
}
function runScanner(gen) {
  const video = document.getElementById('video');
  getDetector().then((det) => {
    const tick = async () => {
      if (gen !== camGen || !scanning || !stream) return;
      try {
        if (video.readyState >= 2) {
          const codes = await det.detect(video);
          detectFails = 0;
          if (gen !== camGen || !scanning) return;
          const c = codes[0]?.rawValue;
          if (c) {
            // The same barcode still in front of the camera right after saving is ignored,
            // so one item is never registered twice by mistake.
            const repeat = normKey(c) === normKey(lastCode) && Date.now() - lastSeen < 2500;
            lastSeen = Date.now();
            if (!repeat) {
              lastCode = c; scanning = false; scanLoop = null;
              beep(); document.getElementById('cam')?.classList.add('hit');
              found(c); return;
            }
          }
        }
      } catch (e) {
        // The scanner can get stuck after many errors: load a fresh one.
        if (++detectFails > 20) { detectFails = 0; detectorPromise = null; if (gen === camGen && scanning) { scanLoop = null; runScanner(gen); } return; }
      }
      if (gen === camGen && scanning) scanLoop = setTimeout(tick, 120);
    };
    tick();
  }).catch(() => { const m = document.getElementById('cammsg'); if (m) m.textContent = 'Could not load the scanner. Check the Wi-Fi, or type the barcode below.'; });
}
function beep() {
  try {
    const ctx = beep.ctx || (beep.ctx = new (window.AudioContext || window.webkitAudioContext)());
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = 1320; g.gain.value = 0.08; o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + 0.09);
  } catch (e) {}
}

VIEWS.scan = ({ code = '', place = '', by = 'loc' } = {}) => {
  loadScanData();
  render(`${place ? (by === 'tag' ? topbar('Tag: ' + place, 'Scan each item that gets this tag') : topbar('Items in ' + place, 'Scan each item that is kept here')) : topbar('Register new date', 'Scan a barcode or type it in', {})}
    <div class="scan-grid">
      <div>
        <div class="camera" id="cam"><video id="video" playsinline muted></video><div class="frame"></div>
          <div class="cam-msg" id="cammsg">Starting camera…</div>
          <button type="button" class="cam-restart" id="camrestart">${I.refresh}<span>Restart camera</span></button></div>
        <form class="manual" id="manual"><input id="bc" inputmode="numeric" placeholder="Or type / scan with a scanner gun" autocomplete="off"><button class="btn accent" style="height:54px">Look up</button></form>
      </div>
      <div class="panel placeholder-panel" id="result">Point the camera at a barcode.<br>${place ? `Each item you scan ${by === 'tag' ? 'gets the tag' : 'is saved in'} <b>${esc(place)}</b>.` : 'The item will appear here.'}</div>
    </div>`);
  document.getElementById('manual').onsubmit = (e) => {
    e.preventDefault();
    const v = document.getElementById('bc').value.replace(/\D/g, '');
    if (v) { stopScanning(); lastCode = v; found(v); }
  };
  startCamera(!!code);
  // Always there: restarts the camera without leaving the screen.
  document.getElementById('camrestart').onclick = () => {
    toast('Restarting camera…');
    stopCamera();
    // A brand-new video element, so nothing from the old one is kept.
    const old = document.getElementById('video'), fresh = document.createElement('video');
    fresh.id = 'video'; fresh.setAttribute('playsinline', ''); fresh.muted = true;
    old.replaceWith(fresh);
    setTimeout(() => startCamera(!document.querySelector('#result.placeholder-panel')), 300);
  };
  paintOutbox();
  if (code) { document.getElementById('bc').value = code; loadScanData().then(() => found(code)); }
};

async function startCamera(paused = false) {
  const cam = document.getElementById('cam'), msg = document.getElementById('cammsg'), video = document.getElementById('video');
  if (!cam) return;
  stopCamera();
  const gen = camGen;
  cam.classList.remove('off', 'hit');
  msg.textContent = 'Starting camera…';
  const fail = (e) => {
    camStarting = false;
    stopCamera();
    if (!document.getElementById('cam')) return;
    cam.classList.add('off');
    const n = e?.name || 'Error';
    const why = n === 'NotAllowedError' ? 'Camera access is turned off for this app.<br>On the iPad: Settings › Apps › Safari › Camera › Allow, then tap Try again.'
      : n === 'NotReadableError' ? 'Another app is using the camera.<br>Close it, then tap Try again.'
      : n === 'NoSupport' ? 'This browser can’t use the camera. Open the app in Safari.'
      : n === 'Timeout' ? 'The camera didn’t answer.'
      : 'The camera didn’t start.';
    msg.innerHTML = `<div>${why}<br><button class="btn accent" id="camretry" style="margin-top:14px">Try again</button><small class="cam-code">${esc(n)}</small><br><small>Or type the barcode below.</small></div>`;
    document.getElementById('camretry').onclick = () => startCamera(paused);
  };
  if (!navigator.mediaDevices?.getUserMedia) return fail({ name: 'NoSupport' });
  camStarting = true;
  // Same camera request as v2.0 (the one that works on the iPad). A request that never answers ends after 10 s with Try again.
  const ask = (c) => {
    const pr = navigator.mediaDevices.getUserMedia(c);
    let settled = false;
    pr.then((st) => { settled = true; allStreams.add(st); }, () => { settled = true; });
    return Promise.race([pr, new Promise((_, rej) => setTimeout(() => {
      // Only a camera that answered too late is closed here; a working camera is left alone.
      if (settled) return;
      pr.then((late) => late.getTracks().forEach((t) => t.stop()), () => {});
      rej({ name: 'Timeout' });
    }, 10000))]);
  };
  let s = null, lastErr = null;
  try { s = await ask({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }); }
  catch (e) {
    lastErr = e;
    if (e.name === 'OverconstrainedError' || e.name === 'NotFoundError') { try { s = await ask({ video: true, audio: false }); } catch (e2) { lastErr = e2; } }
  }
  camStarting = false;
  if (gen !== camGen || !document.getElementById('video')) { s?.getTracks().forEach((t) => t.stop()); return; }
  if (!s) return fail(lastErr);
  stream = s;
  msg.textContent = 'Starting camera… (video)';
  video.srcObject = stream;
  // Same as v2.0: start the video. If the iPad holds it back, a tap starts it.
  const played = await Promise.race([video.play().then(() => 'ok', () => 'blocked'), new Promise((r) => setTimeout(() => r('slow'), 4000))]);
  if (played === 'blocked') {
    msg.innerHTML = '<button class="btn accent" id="camtap">Tap to start the camera</button>';
    await new Promise((res) => { document.getElementById('camtap').onclick = () => video.play().then(res, res); });
  }
  if (gen !== camGen || !document.getElementById('video')) return;
  msg.textContent = '';
  // No picture after a few seconds: offer a restart instead of a black box.
  setTimeout(() => { if (gen === camGen && stream && video.readyState < 2) fail({ name: 'NoPicture' }); }, 6000);
  if (paused) return; // an item is already open; scanning starts again after it is saved
  scanning = true;
  runScanner(gen);
}
function stopScanning() { scanning = false; if (scanLoop) { clearTimeout(scanLoop); scanLoop = null; } }
function resumeScanning() {
  document.getElementById('cam')?.classList.remove('hit');
  lastSeen = Date.now(); // the item just handled may still be in view
  if (!stream || scanning) return;
  if (scanLoop) { clearTimeout(scanLoop); scanLoop = null; }
  scanning = true;
  runScanner(camGen);
}
window.addEventListener('pagehide', () => stopCamera());
document.addEventListener('visibilitychange', () => {
  // Back from the background with a dead camera: restart it.
  if (document.visibilityState === 'visible' && !camStarting && document.getElementById('video') && (!stream || stream.getVideoTracks().every((t) => t.readyState === 'ended'))) {
    startCamera(!document.querySelector('#result.placeholder-panel'));
  }
});

// ---------- scanner data kept on the iPad, so each scan shows up right away ----------
const GCODE = { C: 'Chilled', F: 'Chilled (freezable)', D: 'Dry', Z: 'Frozen', M: 'Meat' };
const GTOCODE = { Chilled: 'C', 'Chilled (freezable)': 'F', Dry: 'D', Frozen: 'Z', Meat: 'M' };
const gname = (c) => GCODE[c] || c;
// Barcode key: digits only, UPC-E written out as its UPC-A, leading zeros dropped (same rule as normKey_ in Code.gs).
function upcEtoA(d) {
  if (d.length === 7) d = '0' + d;
  if (d.length !== 8 || (d[0] !== '0' && d[0] !== '1')) return '';
  const x = d.slice(1, 7), l = x[5];
  const body = l <= '2' ? x.slice(0, 2) + l + '0000' + x.slice(2, 5) : l === '3' ? x.slice(0, 3) + '00000' + x.slice(3, 5)
    : l === '4' ? x.slice(0, 4) + '00000' + x[4] : x.slice(0, 5) + '0000' + l;
  const a = d[0] + body; let sum = 0;
  for (let i = 0; i < 11; i++) sum += Number(a[i]) * (i % 2 === 0 ? 3 : 1);
  return (10 - sum % 10) % 10 === Number(d[7]) ? a + d[7] : '';
}
const normKey = (c) => { const d = String(c || '').replace(/\D/g, ''); return (upcEtoA(d) || d).replace(/^0+/, ''); };
let scanLoad = null;
const SCAN_KEY = 'shelfcheck-products';
function storeScan() { try { localStorage.setItem(SCAN_KEY, JSON.stringify(S.scan)); } catch (e) {} }
function loadScanData(force) {
  if (!S.scan) { try { S.scan = JSON.parse(localStorage.getItem(SCAN_KEY) || 'null'); } catch (e) {} }
  if (!force && S.scan?.t && Date.now() - S.scan.at < 10 * 60000) return Promise.resolve(S.scan);
  if (scanLoad) return scanLoad;
  // No progress bar: this runs quietly in the background.
  scanLoad = apiCall('scanData', {}).then((d) => { if (S.token) { S.scan = { ...d, at: Date.now() }; storeScan(); } return S.scan; })
    .catch(() => S.scan || null).finally(() => { scanLoad = null; });
  return scanLoad;
}
function localLookup(code) {
  const d = S.scan; if (!d) return null;
  const key = normKey(code), p = d.p[key], u = d.u[key];
  const product = p ? { name: p[0], category: p[1], subcategory: p[2], group: gname(p[3]), price: p[4] }
    : u ? { name: u[0], category: '', subcategory: '', group: gname(u[1]), price: 0, remembered: true } : null;
  return { product, batches: (d.b[key] || []).map(([id, expiry, qty, received]) => ({ id, expiry, qty, received })) };
}
/** Updates the local copy straight away, so scanning the same item again shows the new date. */
function patchLocal(key, exp, counts, qty, name, group) {
  const d = S.scan; if (!d) return null;
  let list = (d.b[key] || []).filter((b) => b[1] !== exp);
  counts.forEach((c) => {
    const b = list.find((x) => x[0] === c.id); if (!b) return;
    if (Number(c.qty) === 0) list = list.filter((x) => x !== b); else b[2] = Number(c.qty);
  });
  const tmp = 'tmp' + Date.now();
  list.push([tmp, exp, Number(qty) || null, addDays(0)]);
  d.b[key] = list;
  if (!d.p[key] && name) d.u[key] = [name, GTOCODE[group] || group || 'D'];
  storeScan();
  return tmp;
}
// ---------- date entry: keypad + calendar + quick buttons ----------
const dateOrder = () => localStorage.getItem('dateOrder') || 'mdy';
function parseTyped(d, order) {
  let y = null, m, dd;
  if (order === 'mdy') {
    if (![4, 6, 8].includes(d.length)) return null;
    m = +d.slice(0, 2); dd = +d.slice(2, 4);
    if (d.length === 6) y = 2000 + +d.slice(4); else if (d.length === 8) y = +d.slice(4);
  } else {
    if (d.length === 6) { y = 2000 + +d.slice(0, 2); m = +d.slice(2, 4); dd = +d.slice(4); }
    else if (d.length === 8) { y = +d.slice(0, 4); m = +d.slice(4, 6); dd = +d.slice(6); }
    else return null;
  }
  if (y === null) { y = new Date().getFullYear(); if (iso(new Date(y, m - 1, dd)) < addDays(-30)) y++; }
  const dt = new Date(y, m - 1, dd);
  if (m < 1 || m > 12 || dt.getMonth() !== m - 1 || dt.getDate() !== dd) return null;
  return iso(dt);
}
function dateEntryHtml() {
  return `<div class="date-entry">
    <div class="date-display"><div class="dd-main"><div class="dd-val" id="ddv"></div><div class="dd-hint" id="ddh"></div></div>
      <span class="cal-btn" aria-label="Pick from calendar">${I.cal}<input type="date" id="exp" min="${addDays(-30)}"></span></div>
    <div class="dkeys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => `<button type="button" data-dk="${k}">${k}</button>`).join('')}
      <button type="button" data-dk="order" class="ghost" id="dorder"></button><button type="button" data-dk="0">0</button>
      <button type="button" data-dk="del" class="ghost" aria-label="Delete">⌫</button></div></div>`;
}
/** Wires the date entry inside root. onDate(isoOrEmpty) runs on every change. Returns a function that reads the date. */
function wireDateEntry(root, onDate) {
  let digits = '';
  const exp = root.querySelector('#exp'), val = root.querySelector('#ddv'), hint = root.querySelector('#ddh'), ord = root.querySelector('#dorder');
  const fromIso = (v) => { const [y, m, d] = v.split('-'); return dateOrder() === 'mdy' ? m + d + y : y + m + d; };
  const paint = () => {
    const o = dateOrder();
    ord.textContent = o === 'mdy' ? 'M/D/Y' : 'Y/M/D';
    const sizes = o === 'mdy' ? [2, 2, 4] : digits.length > 6 ? [4, 2, 2] : [2, 2, 2];
    const ph = o === 'mdy' ? ['MM', 'DD', 'YY'] : ['YY', 'MM', 'DD'];
    let i = 0;
    val.innerHTML = sizes.map((n, k) => { const part = digits.slice(i, i + n); i += n; return part ? `<b>${part}</b>` : `<span>${ph[k]}</span>`; }).join('<i>/</i>');
    const v = parseTyped(digits, o);
    exp.value = v || '';
    if (v) {
      const dl = Math.round((Date.parse(v) - Date.parse(addDays(0))) / 86400000);
      const bad = v < addDays(-30) || v > addDays(3650);
      hint.className = 'dd-hint ' + (bad ? 'bad' : 'ok');
      hint.textContent = niceDate(v) + (bad ? ' · check the year' : ` · ${dl < 0 ? Math.abs(dl) + ' days ago' : dl === 0 ? 'today' : dl + ' days left'}`);
    } else {
      hint.className = 'dd-hint';
      hint.textContent = !digits ? 'Type the date on the keypad, or use the calendar'
        : (o === 'mdy' ? (digits.length < 4 ? 'Keep typing: month, day, then year (optional)' : 'Not a real date. Check it') : (digits.length < 6 ? 'Keep typing: year, month, day' : 'Not a real date. Check it'));
    }
    onDate(exp.value);
  };
  const press = (k) => {
    root.querySelectorAll('[data-d]').forEach((x) => x.classList.remove('on'));
    if (k === 'del') digits = digits.slice(0, -1);
    else if (k === 'order') {
      const v = exp.value;
      localStorage.setItem('dateOrder', dateOrder() === 'mdy' ? 'ymd' : 'mdy');
      digits = v ? fromIso(v) : '';
    } else if (digits.length < 8) digits += k;
    paint();
  };
  root.querySelectorAll('[data-dk]').forEach((b) => b.onclick = () => press(b.dataset.dk));
  root.querySelectorAll('[data-d]').forEach((b) => b.onclick = () => {
    digits = fromIso(addDays(Number(b.dataset.d))); paint();
    root.querySelectorAll('[data-d]').forEach((x) => x.classList.remove('on')); b.classList.add('on');
  });
  exp.addEventListener('change', () => { if (exp.value) { digits = fromIso(exp.value); paint(); } });
  exp.addEventListener('click', () => { try { exp.showPicker(); } catch (e) {} });
  // Typing on a keyboard (when not in a text box) goes into the date too.
  // (digits arrive through the keyboard/scanner listener below, so a scanner gun never lands in the date)
  dateKey = (k) => { if (document.body.contains(exp)) press(k); };
  document.onkeydown = (e) => {
    if (!document.body.contains(exp) || /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return;
    if (e.key === 'Backspace') { e.preventDefault(); press('del'); }
  };
  paint();
  return () => exp.value;
}

// ---------- Bluetooth / USB barcode readers (they type like a keyboard) ----------
// A reader types the whole barcode in a few milliseconds and ends with Enter. That burst is taken as a scan,
// wherever the focus is. Slow typing on a real keyboard still goes to the date (or the box that has focus).
let dateKey = null;
const wedge = { buf: '', gaps: [], last: 0, timer: null };
function wedgeFlush() {
  const keys = wedge.buf; wedge.buf = ''; wedge.gaps = [];
  if (!keys) return;
  const ae = document.activeElement;
  if (ae && (ae.id === 'bc' || ae.id === 'q' || ae.id === 'hq')) { ae.value += keys; ae.dispatchEvent(new Event('input', { bubbles: true })); return; }
  if (dateKey && document.getElementById('ddv')) { for (const k of keys) if (/\d/.test(k)) dateKey(k); return; }
  const q = document.getElementById('q') || document.getElementById('hq'), bc = document.getElementById('bc');
  if (q) { q.value += keys; q.dispatchEvent(new Event('input', { bubbles: true })); } else if (bc) bc.value += keys;
}
function wedgeScan(code) {
  wedge.buf = ''; wedge.gaps = [];
  document.activeElement?.blur?.();
  const q = document.getElementById('q') || document.getElementById('hq');
  if (q) { q.value = code; q.dispatchEvent(new Event('input', { bubbles: true })); return; }
  if (document.getElementById('cam')) {
    stopScanning(); lastCode = code; lastSeen = Date.now(); beep();
    const bc = document.getElementById('bc'); if (bc) bc.value = code;
    found(code);
  }
}
window.addEventListener('keydown', (e) => {
  if (!S.token || (!document.getElementById('cam') && !document.getElementById('q') && !document.getElementById('hq'))) return;
  const ae = document.activeElement;
  if (ae && /INPUT|TEXTAREA/.test(ae.tagName) && ae.id !== 'bc' && ae.id !== 'q' && ae.id !== 'hq') return; // item name, note: normal typing
  const now = performance.now(), gap = now - wedge.last;
  if (e.key === 'Enter' || e.key === 'Tab') {
    const fast = wedge.buf.length >= 6 && wedge.gaps.every((g) => g < 60);
    if (fast) { e.preventDefault(); e.stopPropagation(); clearTimeout(wedge.timer); wedgeScan(wedge.buf); return; }
    if (wedge.buf) { clearTimeout(wedge.timer); wedgeFlush(); }
    return; // a normal Enter (e.g. Look up)
  }
  if (e.key.length !== 1 || e.metaKey || e.ctrlKey || !/[0-9A-Za-z]/.test(e.key)) return;
  e.preventDefault(); e.stopPropagation();
  if (gap > 150 && wedge.buf) { clearTimeout(wedge.timer); wedgeFlush(); }
  if (wedge.buf) wedge.gaps.push(gap);
  wedge.buf += e.key; wedge.last = now;
  clearTimeout(wedge.timer);
  // Burst over without Enter: a long fast burst is still a scan, anything else is normal typing.
  wedge.timer = setTimeout(() => {
    if (wedge.buf.length >= 8 && wedge.gaps.every((g) => g < 60)) wedgeScan(wedge.buf); else wedgeFlush();
  }, 150);
}, true);

/** Scanning items into a location: each scan is saved right away, the next one can follow. */
const PLACED = [];
function foundForPlace(code, p, place, by) {
  const tag = by === 'tag';
  const box = document.getElementById('result'), key = normKey(code);
  const bad = !p ? 'Not in the product list. Register a date for it first.' : p.group === 'Frozen' ? 'Frozen items are not tracked.' : '';
  if (!bad) {
    const it = { key, barcode: code, name: p.name, category: p.category, subcategory: p.subcategory, tags: S.scan?.t?.[key] || [] }, was = scanLoc(key, p.category, p.subcategory);
    const has = tag && itemTags(it).includes(place);
    if (tag) { if (!has) saveTags(it, [place], []); } else if (was !== place) saveLocation(it, place);
    const i = PLACED.findIndex((x) => x.it.key === key && x.place === place && x.by === by); if (i >= 0) PLACED.splice(i, 1);
    PLACED.unshift({ it, place, by, note: tag ? (has ? 'Already had this tag' : 'Tagged') : was === place ? 'Already here' : was ? 'Moved from ' + was : 'Saved here' });
  }
  const mine = PLACED.filter((x) => x.place === place && x.by === by);
  box.innerHTML = `${bad ? `<h3>${esc(p?.name || 'Barcode ' + code)}</h3><p class="muted">${bad}</p>` : ''}
    ${mine.length ? `<h3>${tag ? 'Tagged' : 'In'} ${esc(place)}</h3><div class="muted">${mine.length} scanned. Scan the next item.</div>` : ''}
    ${mine.slice(0, 12).map((x, i) => `<div class="recv-row placed"><div class="recv-txt"><b>${esc(x.it.name)}</b><small class="${i === 0 && !bad ? 'ok' : ''}">${esc(x.note)}</small></div><button class="btn" data-fix="${i}">${tag ? 'Undo' : 'Change'}</button></div>`).join('')}`;
  box.querySelectorAll('[data-fix]').forEach((b) => b.onclick = () => {
    const x = mine[b.dataset.fix];
    if (tag) { saveTags(x.it, [], [place]); PLACED.splice(PLACED.indexOf(x), 1); b.closest('.placed').remove(); return toast('Tag removed'); }
    pickLocation(x.it, () => { if (x.it.location !== place) { PLACED.splice(PLACED.indexOf(x), 1); b.closest('.placed').remove(); } });
  });
  document.getElementById('bc').value = '';
  resumeScanning();
}

async function found(code) {
  const box = document.getElementById('result');
  box.className = 'panel';
  let r = localLookup(code);
  if (!r) {
    box.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    try { r = await api('lookup', { barcode: code }); } catch (e) { toast(e.message, true); resumeScanning(); return; }
  }
  const key = normKey(code), p = r.product, known = !!(p && !p.remembered);
  const { place, by = 'loc' } = stack[stack.length - 1]?.params || {};
  if (place) return foundForPlace(code, p, place, by);
  if (p && p.group === 'Frozen') {
    box.innerHTML = `<div class="muted">Barcode ${esc(code)}</div><h3>${esc(p.name)}</h3>
      <div class="empty" style="padding:30px 10px"><div class="big">❄️</div><h3>Frozen items aren't tracked</h3><p>No date needed for this one.</p></div>
      <button class="btn accent wide" id="skip">Scan next</button>`;
    document.getElementById('skip').onclick = reset;
    return;
  }
  const groups = [['Chilled', 'Chilled'], ['Chilled (freezable)', 'Chilled, can freeze'], ['Meat', 'Meat'], ['Dry', 'Dry']];
  box.innerHTML = `
    <div class="muted">Barcode ${esc(code)}</div>
    ${known ? `<h3>${esc(p.name)}</h3><div class="muted">${esc([p.category, p.subcategory].filter(Boolean).join(' · '))}${p.group ? ' · ' + esc(p.group) : ''}${p.price ? ' · ' + money(p.price) : ''}</div>`
      : `<h3>${p ? esc(p.name) : 'New item'}</h3><span class="tag-new">${p ? 'Not in the product list · name from an earlier entry' : 'Not in the product list'}</span>
         <div class="field"><label>Item name</label><input id="name" value="${p ? esc(p.name) : ''}" placeholder="What is it?" autocomplete="off"></div>
         <div class="field"><label>Type (sets the discount rules)</label><div class="seg" id="grp">${groups.map(([g, l]) => `<button type="button" data-g="${g}" class="${p?.group === g ? 'on' : ''}">${l}</button>`).join('')}</div></div>`}
    ${p ? '<div id="scanloc" class="scan-tags"></div>' : ''}
    <div class="field"><label>Expiration date</label>${dateEntryHtml()}</div>
    <button type="button" class="add-note" id="addnote">+ Add a note</button>
    <div class="field" id="notefield" hidden><label>Note (optional)</label><input id="note" placeholder="e.g. back stock, top shelf" autocomplete="off"></div>
    <div class="row" style="display:flex;gap:10px;margin-top:20px">
      <button class="btn" id="skip" style="height:56px">Cancel</button>
      <button class="btn accent wide" id="save" style="flex:1">Save & scan next</button></div>`;
  document.getElementById('addnote').onclick = (e) => { e.target.hidden = true; const f = document.getElementById('notefield'); f.hidden = false; f.querySelector('input').focus(); };
  box.querySelectorAll('#grp [data-g]').forEach((b) => b.onclick = () => { box.querySelectorAll('#grp [data-g]').forEach((x) => x.classList.toggle('on', x === b)); });
  const sl = document.getElementById('scanloc');
  if (sl) {
    const it = { id: 'scan', key, barcode: code, name: p.name, category: p.category, subcategory: p.subcategory, location: scanLoc(key, p.category, p.subcategory), tags: S.scan?.t?.[key] || [] };
    const paintLoc = () => {
      sl.innerHTML = locPill(it) + tagPill(it);
      sl.querySelectorAll('[data-act]').forEach((b) => b.onclick = () => (b.dataset.act === 'loc' ? pickLocation : pickTags)(it, paintLoc));
    };
    paintLoc();
  }
  const getDate = wireDateEntry(box, () => {});
  document.getElementById('skip').onclick = reset;
  document.getElementById('save').onclick = () => {
    const exp = getDate();
    if (!exp) return toast('Enter the expiration date', true);
    if (exp < addDays(-30) || exp > addDays(3650)) return toast('That date looks wrong. Check the year.', true);
    const name = known ? p.name : (document.getElementById('name').value || '').trim();
    const group = known ? '' : box.querySelector('#grp .on')?.dataset.g || '';
    if (!known && !name) return toast('Type the item name', true);
    if (!known && !group) return toast('Pick Chilled, Chilled can freeze, or Dry', true);
    // Quantity is not asked here; the new date waits on the "Needs quantity" card.
    const body = { barcode: code, expiry: exp, notes: document.getElementById('note').value, name: known ? '' : name, group, counts: [] };
    const tmp = patchLocal(key, exp, [], '', name, group);
    queue('addItem', body, { label: name, key, tmp });
    toast('Saved ✓ ' + name);
    reset();
  };
  function reset() {
    document.onkeydown = null;
    box.className = 'panel placeholder-panel'; box.innerHTML = 'Ready for the next barcode.';
    document.getElementById('bc').value = '';
    resumeScanning();
  }
}

// ---------- received deliveries (from Material, only when asked) ----------
const RECV = { date: '', days: {}, open: {} };   // days: date -> last answer, open: date|vendor -> unfolded
VIEWS.received = ({ pull = false } = {}) => {
  const today = addDays(0);
  if (!RECV.date || RECV.shownOn !== today) { RECV.date = today; RECV.days = {}; RECV.shownOn = today; }
  const date = RECV.date, data = RECV.days[date];
  const todo = (v) => v.items.filter((i) => !i.skip && !i.registered.length);
  const all = data ? data.vendors.flatMap((v) => v.items) : [];
  const sub = !data ? 'Asking the register…' : !all.length ? 'Nothing received' : `${all.length} item${all.length === 1 ? '' : 's'} received · ${data.vendors.reduce((n, v) => n + todo(v).length, 0)} without a date`;
  const y = window.scrollY;
  const row = (it, vi, ii) => `<div class="recv-row ${it.registered.length ? 'done' : ''}">
    <div class="recv-txt"><b>${esc(it.name)}</b><small>${esc([`Received ${it.qty}`, it.dept].filter(Boolean).join(' · '))}</small>
      ${it.registered.length ? `<small class="ok">✓ ${it.registered.map((d) => esc(niceDate(d))).join(', ')}</small>` : ''}
      ${it.onFile.length ? `<small>Already on file: ${it.onFile.map((d) => esc(niceDate(d))).join(', ')}</small>` : ''}
      ${!it.key ? '<small class="warn">No barcode in Material. Use Register new date.</small>' : ''}</div>
    ${!it.key ? '' : it.skip === 'group' ? '<span class="tag">Not tracked</span>' : it.skip ? `<button class="btn" data-skip="0" data-v="${vi}" data-i="${ii}">Undo</button>`
      : `${it.registered.length ? '' : `<button class="btn" data-skip="1" data-v="${vi}" data-i="${ii}">No date needed</button>`}
        <button class="btn ${it.registered.length ? '' : 'accent'}" data-add="1" data-v="${vi}" data-i="${ii}">${it.registered.length ? 'Another date' : 'Add date'}</button>`}</div>`;
  const vendor = (v, vi) => {
    const open = RECV.open[date + '|' + v.name], left = todo(v).length, rows = v.items.map((it, ii) => ({ it, ii }));
    const main = rows.filter((r) => !r.it.skip), skipped = rows.filter((r) => r.it.skip), reg = v.items.filter((i) => i.registered.length && !i.skip).length;
    return `<section class="panel recv-vendor"><button class="recv-head" data-vendor="${vi}" aria-expanded="${!!open}">
      <span class="grow"><b>${esc(v.name)}</b><small>${v.items.length} item${v.items.length === 1 ? '' : 's'}${reg ? ` · ${reg} registered` : ''}</small></span>
      <span class="recv-left ${left ? '' : 'zero'}">${left ? `${left} without a date` : '✓ Done'}</span><span class="recv-arrow">${I.back}</span></button>
      ${open ? `<div>${main.map((r) => row(r.it, vi, r.ii)).join('')}
        ${skipped.length ? `<div class="recv-sep">No date needed</div>${skipped.map((r) => row(r.it, vi, r.ii)).join('')}` : ''}</div>` : ''}</section>`;
  };
  render(`${topbar('Received deliveries', esc(sub), { right: `<button class="icon-btn" id="rpull" aria-label="Get again from the register">${I.refresh}</button>` })}
    <div class="recv-days"><div class="seg">${[['Today', today], ['Yesterday', addDays(-1)]].map(([l, d]) => `<button type="button" data-day="${d}" class="${d === date ? 'on' : ''}">${l}</button>`).join('')}</div>
      <label class="recv-pick">Other day <input type="date" id="rday" value="${date}" max="${today}"></label></div>
    <div class="recv-list">${!data ? '<div class="skeleton" style="height:76px"></div>'.repeat(4) : data.vendors.map(vendor).join('')
      || `<div class="empty"><h3>Nothing received on ${esc(niceDate(date))}</h3><p>Items show up here once the delivery is received in Material.</p></div>`}</div>
    ${all.length ? '<p class="hint">You can leave items without a date. "No date needed" is remembered for the next deliveries too.</p>' : ''}`);
  if (data && !pull) window.scrollTo(0, RECV.keep ? y : 0);
  RECV.keep = false;
  const again = () => { RECV.keep = true; VIEWS.received(); };
  const pick = (d) => { if (!d || d > today) return; RECV.date = d; VIEWS.received(); };
  app.querySelectorAll('[data-day]').forEach((b) => b.onclick = () => pick(b.dataset.day));
  document.getElementById('rday').onchange = (e) => pick(e.target.value);
  document.getElementById('rpull').onclick = () => { delete RECV.days[date]; VIEWS.received(); };
  app.querySelectorAll('[data-vendor]').forEach((b) => b.onclick = () => { const k = date + '|' + data.vendors[b.dataset.vendor].name; RECV.open[k] = !RECV.open[k]; again(); });
  // The same item can be under two vendors: a change shows on both.
  const same = (key, f) => data.vendors.forEach((v) => v.items.forEach((i) => { if (i.key === key) f(i); }));
  app.querySelectorAll('[data-skip]').forEach((b) => b.onclick = () => {
    const it = data.vendors[b.dataset.v].items[b.dataset.i], on = b.dataset.skip === '1';
    same(it.key, (i) => { i.skip = on ? 'marked' : ''; });
    queue('noDate', { barcode: it.barcode, name: it.name, on }, { label: it.name, recv: date });
    toast(on ? 'No date needed: ' + it.name : 'Back on the list'); again();
  });
  app.querySelectorAll('[data-add]').forEach((b) => b.onclick = () => {
    const it = data.vendors[b.dataset.v].items[b.dataset.i];
    const sh = openSheet(`<h3>${esc(it.name)}</h3><div class="muted">Received ${it.qty} on ${esc(niceDate(date))}</div>
      <div class="field"><label>Expiration date</label>${dateEntryHtml()}</div>
      <div class="row"><button class="btn" id="rcancel">Cancel</button><button class="btn accent" id="rsave">Save date</button></div>`);
    const getDate = wireDateEntry(sh, () => {});
    sh.querySelector('#rcancel').onclick = closeSheet;
    sh.querySelector('#rsave').onclick = () => {
      const exp = getDate();
      if (!exp) return toast('Enter the expiration date', true);
      if (exp < addDays(-30) || exp > addDays(3650)) return toast('That date looks wrong. Check the year.', true);
      const tmp = patchLocal(it.key, exp, [], '', it.name, it.group);
      same(it.key, (i) => { if (!i.registered.includes(exp)) i.registered = [...i.registered, exp].sort(); i.onFile = i.onFile.filter((d) => d !== exp); });
      queue('addItem', { barcode: it.barcode, expiry: exp, received: date, notes: '', name: it.name, group: it.group, counts: [] }, { label: it.name, key: it.key, tmp, recv: date });
      closeSheet(); toast('Saved ✓ ' + it.name); again();
    };
  });
  if (!data && RECV.loading !== date) {
    RECV.loading = date;
    // Saves still waiting go first, so the answer already has them.
    flush().then(() => api('received', { date })).then((r) => { RECV.days[date] = r; })
      .catch((e) => { if (!e.auth && onView('received') && RECV.date === date) { const l = app.querySelector('.recv-list'); if (l) l.innerHTML = `<div class="empty"><h3>Couldn't get the deliveries</h3><p>${esc(e.message)}</p><button class="btn accent" id="rretry">Try again</button></div>`; document.getElementById('rretry')?.addEventListener('click', () => VIEWS.received()); } })
      .finally(() => { if (RECV.loading === date) RECV.loading = ''; if (RECV.days[date] && RECV.date === date && onView('received')) VIEWS.received(); });
  }
};

// ---------- item history (past dates, also sold out / disposed ones) ----------
const HIST = { q: '', rows: null };
VIEWS.history = ({ q = HIST.q } = {}) => {
  render(`${topbar('Item history', 'Every date entered for an item, also ones already sold or disposed')}
    <div class="search-box">${I.search}<input id="hq" type="search" placeholder="Item name or barcode, e.g. provolone" autocomplete="off" autocorrect="off" spellcheck="false" value="${esc(q)}"></div>
    <div id="hres"></div>`);
  const input = document.getElementById('hq'), res = document.getElementById('hres');
  input.focus();
  const statusCls = { 'On the shelf': 'on', Sold: 'sold', Disposed: 'gone', Frozen: 'frz', Removed: 'gone' };
  const draw = (rows) => {
    if (!rows) { res.innerHTML = '<div class="skeleton"></div>'; return; }
    if (!rows.length) { res.innerHTML = `<div class="empty"><h3>No dates found</h3><p>Nothing has been registered for that name or barcode yet.</p></div>`; return; }
    const groups = [];
    rows.forEach((r) => { let g = groups.find((x) => x.key === r.key && x.name === r.name); if (!g) groups.push(g = { key: r.key, name: r.name, rows: [] }); g.rows.push(r); });
    res.innerHTML = groups.map((g) => `<article class="hist-card"><div class="item-name">${esc(g.name)}</div>
      <div class="item-meta">${esc(g.rows[0].barcode)} · ${g.rows.length} date${g.rows.length === 1 ? '' : 's'}, newest first</div>
      ${g.rows.map((r) => `<div class="hist-row">
        <div class="hist-date"><b>${esc(niceDate(r.expiry))}</b><span class="hpill ${statusCls[r.status] || ''}">${esc(r.status)}</span>${r.discount ? `<span class="hpill">${r.discount}% off</span>` : ''}</div>
        <small>${[r.received ? 'Received ' + niceDate(r.received) : '', r.closed ? `${r.status} ${niceDate(r.closed)}${r.closedBy ? ' by ' + r.closedBy : ''}` : (r.lastChecked ? `Last checked ${checkedWhen(r.lastChecked)}${r.checkedBy ? ' by ' + r.checkedBy : ''}` : ''), r.qty != null ? 'Qty ' + r.qty : ''].filter(Boolean).map(esc).join(' · ')}</small>
      </div>`).join('')}</article>`).join('');
  };
  let t, seq = 0;
  const run = () => {
    const v = input.value.trim(); HIST.q = v;
    stack[stack.length - 1].params = { q: v };
    if (v.length < 2) { res.innerHTML = `<div class="empty"><h3>Look up past dates</h3><p>Type at least 2 letters of the name, or scan / type the barcode.</p></div>`; return; }
    const my = ++seq; draw(null);
    api('history', { q: v }).then((rows) => { if (my === seq && document.getElementById('hres')) { HIST.rows = rows; draw(rows); } })
      .catch((e) => { if (my === seq) res.innerHTML = `<div class="empty"><h3>Couldn't load</h3><p>${esc(e.message)}</p></div>`; });
  };
  input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 450); });
  if (q && HIST.rows && q === HIST.q) draw(HIST.rows); else run();
};

// ---------- search ----------
VIEWS.search = ({ q = '' } = {}) => {
  render(`${topbar('Search', 'Items being tracked in the store')}
    <div class="search-box">${I.search}<input id="q" type="search" placeholder="Item name or barcode" autocomplete="off" autocorrect="off" spellcheck="false" value="${esc(q)}"></div>
    <div class="list" id="res"></div>`);
  const input = document.getElementById('q'), res = document.getElementById('res');
  input.focus();
  let items = null, t, showAll = false, lastQ = '';
  const draw = () => {
    const raw = input.value.trim(), words = raw.toLowerCase().split(/\s+/).filter(Boolean), digits = raw.replace(/\D/g, '');
    const isCode = digits.length >= 4 && digits.length === raw.replace(/\s/g, '').length;
    stack[stack.length - 1].params = { q: raw };
    if (raw !== lastQ) { showAll = false; lastQ = raw; }
    if (raw.length < 2) { res.innerHTML = `<div class="empty" style="grid-column:1/-1"><h3>Find any item</h3><p>Type at least 2 letters of the name, or part of the barcode.</p></div>`; return; }
    const match = (name, key) => isCode ? (normKey(key).includes(normKey(digits) || digits) || normKey(key).includes(digits.replace(/^0+/, ''))) : words.every((w) => String(name).toLowerCase().includes(w));
    const hits = (items || []).filter((it) => match(it.name + ' ' + itemTags(it).join(' '), it.key || it.barcode)).slice(0, 40);
    const onFile = new Set((items || []).map((it) => it.key));
    // The full product list has old and discontinued items, so it is only searched when asked.
    const prods = [];
    if (showAll && S.scan) for (const [k, p] of Object.entries(S.scan.p)) {
      if (prods.length >= 20) break;
      if (p[3] !== 'Z' && !onFile.has(k) && match(p[0], k)) prods.push([k, p]);
    }
    res.innerHTML = (items === null ? '<div class="skeleton"></div>' : '') +
      hits.map((it, i) => itemCard(it, kindOf(it), it.tier, i)).join('') +
      (items !== null && !hits.length ? `<div class="empty" style="grid-column:1/-1"><h3>Not being tracked</h3><p>No item with that name or barcode has a date on file.</p></div>` : '') +
      (showAll ? `<div class="search-sep">From the product list (not tracked, may be old items)</div>` +
        (prods.length ? prods.map(([k, p], i) => `<article class="item prod-hit" style="animation-delay:${Math.min(i, 12) * 30}ms">
          <div class="item-name">${esc(p[0])}</div><div class="item-meta">${esc([p[1], p[2]].filter(Boolean).join(' · ') || gname(p[3]))} · Not tracked</div>
          <div class="actions"><button class="btn" data-reg="${esc(k)}">It's in the store · add a date</button></div></article>`).join('')
          : `<div class="empty" style="grid-column:1/-1"><p>Nothing in the product list either.</p></div>`)
        : (items !== null ? `<button class="search-more" id="showall">Can't find it? Look in the full product list</button>` : ''));
    document.getElementById('showall')?.addEventListener('click', () => { showAll = true; loadScanData().then(draw); draw(); });
    res.querySelectorAll('[data-act]').forEach((b) => b.onclick = () => {
      const it = items.find((x) => x.id === b.dataset.id);
      itemAction(b.dataset.act, it, it.tier, (removed) => {
        if (removed) items = items.filter((x) => x.id !== it.id);
        draw();
      });
    });
    res.querySelectorAll('[data-reg]').forEach((b) => b.onclick = () => go('scan', { code: b.dataset.reg }));
  };
  input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(draw, 120); });
  draw();
  api('list', { kind: 'all' }).then((l) => { items = l; draw(); }).catch((e) => { items = []; toast(e.message, true); draw(); });
  loadScanData().then(() => draw());
};

// ---------- admin (managers only) ----------
const isManager = () => String(S.user?.role || '').toLowerCase() === 'manager';
const ADMIN_TABS = [['overview', 'Overview'], ['activity', 'Activity'], ['staff', 'Staff'], ['notes', 'Notes'], ['rules', 'Discount rules'], ['locations', 'Locations'], ['settings', 'Settings']];
const RANGES = [['today', 'Today', 0], ['7', 'Last 7 days', 6], ['30', 'Last 30 days', 29]];
const rangeDates = (r) => { const n = (RANGES.find((x) => x[0] === r) || RANGES[0])[2]; return { from: addDays(-n), to: addDays(0) }; };
const A = { range: 'today', person: '', kind: '' };

VIEWS.admin = ({ tab = 'overview' } = {}) => {
  if (!isManager()) return go('home');
  render(`${topbar('Admin', 'Manage your team, rules and reports')}
    <nav class="tabs">${ADMIN_TABS.map(([k, l]) => `<button class="tab ${k === tab ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}</nav>
    <section id="admin-body"><div class="loading"><div class="spinner"></div></div></section>`);
  app.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => {
    stack[stack.length - 1].params = { tab: b.dataset.tab };
    VIEWS.admin({ tab: b.dataset.tab });
  });
  ADMIN[tab]().catch((e) => toast(e.message, true));
};
const body = () => document.getElementById('admin-body');
const rangeChips = (cb) => {
  const html = `<div class="seg">${RANGES.map(([k, l]) => `<button class="${A.range === k ? 'on' : ''}" data-range="${k}">${l}</button>`).join('')}</div>`;
  setTimeout(() => body()?.querySelectorAll('[data-range]').forEach((b) => b.onclick = () => { A.range = b.dataset.range; cb(); }));
  return html;
};

const ADMIN = {
  async overview() {
    const r = await api('adminSummary', rangeDates(A.range));
    const t = r.totals;
    const kpi = (v, l, cls = '') => `<div class="kpi ${cls}"><b>${v}</b><span>${l}</span></div>`;
    body().innerHTML = `${rangeChips(ADMIN.overview)}
      <div class="kpis">
        ${kpi(t.checked, 'items checked')}${kpi(t.added, 'new dates added')}${kpi(t.discounted, 'discounts applied', 't20')}
        ${kpi(t.frozen, 'frozen', 'tfd')}${kpi(t.disposed, 'disposed', 't50')}${kpi(money(t.lostCost), 'cost lost to disposal', 't50')}
      </div>
      <div class="kpis small">
        ${kpi(r.home.needsDiscount, 'need a discount now')}${kpi(r.home.expired, 'waiting for freeze/dispose')}${kpi(r.home.nodate, 'dates to fix')}${kpi(t.logins, 'logins')}
      </div>
      <div class="panel"><h3>By person</h3>
      ${r.people.length ? `<table class="tbl"><thead><tr><th>Person</th><th>Logins</th><th>Checked</th><th>Added</th><th>Discounted</th><th>Frozen</th><th>Disposed</th><th>Last active</th></tr></thead>
        <tbody>${r.people.map((p) => `<tr><td><b>${esc(p.name)}</b></td><td>${p.logins}</td><td>${p.checked}</td><td>${p.added}</td><td>${p.discounted}</td><td>${p.frozen}</td><td>${p.disposed}</td><td class="muted">${esc(p.last)}</td></tr>`).join('')}</tbody></table>`
        : '<div class="muted">Nobody has used the app in this period yet.</div>'}</div>`;
  },

  async activity() {
    const [rows, users] = await Promise.all([api('adminLog', { ...rangeDates(A.range), person: A.person, kind: A.kind }), api('adminUsers')]);
    const kinds = ['Login', 'Logout', 'Scan', 'Add date', 'Discount', 'Sold', 'Freeze', 'Dispose', 'Check', 'Change date', 'Remove', 'Print label', 'Location', 'Tag', 'Note', 'Admin'];
    body().innerHTML = `${rangeChips(ADMIN.activity)}
      <div class="filters">
        <select id="f-person"><option value="">Everyone</option>${users.map((u) => `<option ${A.person === u.name ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select>
        <select id="f-kind"><option value="">All actions</option>${kinds.map((k) => `<option ${A.kind === k ? 'selected' : ''}>${k}</option>`).join('')}</select>
      </div>
      <div class="panel">${rows.length ? `<table class="tbl"><thead><tr><th>When</th><th>Person</th><th>Action</th><th>Item</th><th>Details</th></tr></thead>
        <tbody>${rows.map((r) => `<tr><td class="muted nowrap">${esc(r.time)}</td><td>${esc(r.user)}</td><td><span class="tag tag-${esc(r.action.replace(/\s/g, '-').toLowerCase())}">${esc(r.action)}</span></td><td>${esc(r.item)}</td><td class="muted">${esc(r.details)}</td></tr>`).join('')}</tbody></table>
        ${rows.length >= 300 ? '<div class="muted" style="margin-top:10px">Showing the latest 300. Narrow the dates or filters to see more.</div>' : ''}`
        : '<div class="muted">No activity matches these filters.</div>'}</div>`;
    document.getElementById('f-person').onchange = (e) => { A.person = e.target.value; ADMIN.activity(); };
    document.getElementById('f-kind').onchange = (e) => { A.kind = e.target.value; ADMIN.activity(); };
  },

  async staff(list) {
    const users = list || await api('adminUsers');
    body().innerHTML = `<div class="row-head"><div class="muted">${users.filter((u) => u.active).length} active · ${users.length} total</div>
        <button class="btn accent" id="adduser">+ Add person</button></div>
      <div class="list">${users.map((u, i) => `<article class="item person ${u.active ? '' : 'inactive'}">
        <div class="item-top"><div class="avatar">${esc(u.name.slice(0, 1).toUpperCase())}</div>
          <div style="flex:1"><div class="item-name">${esc(u.name)}</div>
          <div class="item-meta">${u.role}${u.active ? '' : ' · Turned off'}${u.lastLogin ? ' · last in ' + esc(u.lastLogin) : ' · never logged in'}${u.hasPin ? '' : ' · no PIN'}</div></div>
          <button class="btn" data-edit="${i}">Edit</button></div></article>`).join('')}</div>`;
    document.getElementById('adduser').onclick = () => userSheet(null);
    body().querySelectorAll('[data-edit]').forEach((b) => b.onclick = () => userSheet(users[b.dataset.edit]));
  },

  async notes() {
    const [notes, users] = await Promise.all([api('adminNotes'), api('adminUsers')]);
    const active = users.filter((u) => u.active);
    body().innerHTML = `<div class="panel"><h3>Send a note</h3><div class="muted">It shows up in their notes after they log in.</div>
        <div class="field"><label>To</label><div class="quick" id="to">${active.map((u) => `<button type="button" data-to="${esc(u.name)}">${esc(u.name)}</button>`).join('')}
          <button type="button" data-all="1">Everyone</button></div></div>
        <div class="field"><label>Note</label><textarea id="ntext" maxlength="300" placeholder="e.g. Please check the yogurt fridge first today"></textarea></div>
        <div style="margin-top:16px"><button class="btn accent wide" id="send">Send note</button></div></div>
      <div class="panel" style="margin-top:18px"><h3>Open notes</h3>
        ${notes.length ? notes.map((n) => `<div class="note"><div style="flex:1">${esc(n.text)}<small>To ${esc(n.user)} · from ${esc(n.from)} · ${esc(n.created)}</small></div>
          <button class="btn" data-del="${esc(n.id)}">Remove</button></div>`).join('') : '<div class="muted">No open notes.</div>'}</div>`;
    const to = document.getElementById('to');
    to.querySelectorAll('[data-to]').forEach((b) => b.onclick = () => b.classList.toggle('on'));
    to.querySelector('[data-all]').onclick = (e) => { const on = !e.target.classList.contains('on'); e.target.classList.toggle('on', on); to.querySelectorAll('[data-to]').forEach((b) => b.classList.toggle('on', on)); };
    document.getElementById('send').onclick = async (e) => {
      const names = [...to.querySelectorAll('[data-to].on')].map((b) => b.dataset.to);
      const text = document.getElementById('ntext').value.trim();
      if (!names.length) return toast('Pick who gets the note', true);
      if (!text) return toast('Write the note first', true);
      e.target.disabled = true;
      try { await api('adminAddNote', { to: names, text }); toast('Note sent'); ADMIN.notes(); } catch (er) { toast(er.message, true); e.target.disabled = false; }
    };
    body().querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => {
      try { await api('adminDeleteNote', { id: b.dataset.del }); ADMIN.notes(); } catch (er) { toast(er.message, true); }
    });
  },

  async rules() {
    const [tiers, fz, dp] = await Promise.all([api('adminTiers'), api('adminFreezable'), api('adminDepartments').catch(() => null)]);
    const groups = Object.keys(tiers);
    const isFz = (g) => /freezable|meat/i.test(g);
    const isMeat = (g) => /^meat$/i.test(g);
    const GLABEL = { Chilled: 'Chilled', 'Chilled (freezable)': 'Chilled, can freeze', Meat: 'Meat (freeze Sundays)', Dry: 'Dry', Frozen: 'Not tracked (frozen)' };
    const glabel = (g) => GLABEL[g] || g;
    const cats = [];
    (dp?.depts || []).forEach((d) => { let c = cats.find((x) => x.name === d.category); if (!c) cats.push(c = { name: d.category, list: [] }); c.list.push(d); });
    body().innerHTML = `<p class="hint" style="margin:0 4px 16px">Each discount starts when an item has this many days left before its expiration date. 0 is the expiration day, −1 the day after. Frozen items are not tracked.</p>
      <div class="rules">${groups.map((g, gi) => `<div class="panel"><h3>${esc(g)}</h3>
        <div class="muted" style="margin-bottom:6px">${isMeat(g) ? 'Never discounted. Every Sunday, meat that expires before the next Sunday goes on the Freeze list. Any other day, meat goes on it at:' : isFz(g) ? 'Cheese, butter and other chilled items you can freeze. Never more than 20% off, then freeze.' : /chill/i.test(g) ? 'Chilled items that can’t be frozen.' : 'Shelf-stable items.'}</div>
        ${tiers[g].steps.slice().sort((a, b) => a.pct - b.pct).map((st, i) => `<div class="rule t${st.pct}"><span class="rule-pct">${st.pct}%</span>
          <span class="rule-txt">at</span>${stepper(`r${gi}_${i}`, st.days)}<span class="rule-txt">days left</span>
          <input type="hidden" id="p${gi}_${i}" value="${st.pct}"></div>`).join('')}
        <div class="rule tfd"><span class="rule-pct" style="font-size:15px">${isFz(g) ? 'Freeze' : 'Dispose'}</span><span class="rule-txt">at</span>${stepper(`fd${gi}`, tiers[g].fd)}<span class="rule-txt">days left</span></div>
      </div>`).join('')}</div>
      <div style="margin-top:18px"><button class="btn accent wide" id="saverules">Save discount rules</button></div>
      ${dp ? `<div class="panel" style="margin-top:22px"><h3>Which rules does each department follow?</h3>
        <div class="muted">Departments come from Material. The number is how many products are in it.</div>
        ${cats.map((c) => `<div class="dept-cat"><div class="dept-cat-name">${esc(c.name)}</div>
          ${c.list.map((d) => `<div class="dept-row"><span class="dept-name">${esc(d.sub || c.name)} <small>${d.count}</small></span>
            <select data-dept="${esc(d.key)}" data-was="${esc(d.group)}">${dp.groups.concat(dp.groups.includes(d.group) ? [] : [d.group]).map((g) => `<option value="${esc(g)}" ${g === d.group ? 'selected' : ''}>${esc(glabel(g))}</option>`).join('')}</select></div>`).join('')}</div>`).join('')}
        <div style="margin-top:18px"><button class="btn accent wide" id="savedepts">Save departments</button></div></div>` : ''}
      ${fz.oldSubs.length ? `<div class="panel" style="margin-top:22px"><h3>Old products not in Material yet: which can be frozen?</h3>
        <div class="muted">Tap to switch. Highlighted ones follow the <b>Chilled (freezable)</b> rules.</div>
        <div class="field"><div class="quick" id="fz-old">${fz.oldSubs.map((x) => `<button type="button" class="${x.on ? 'on' : ''}" data-k="${esc(x.name)}">${esc(x.name)} · ${x.count}</button>`).join('')}</div></div>
        <div style="margin-top:18px"><button class="btn accent wide" id="savefz">Save freezable items</button></div></div>` : ''}`;
    body().querySelectorAll('.rule .stepper input').forEach((inp) => { inp.removeAttribute('min'); inp.dataset.neg = '1'; });
    wireSteppers(body());
    body().querySelectorAll('#fz-new button, #fz-old button').forEach((b) => b.onclick = () => b.classList.toggle('on'));
    document.getElementById('saverules').onclick = async (e) => {
      const out = {};
      groups.forEach((g, gi) => {
        const n = tiers[g].steps.length;
        out[g] = { steps: [], fd: Number(document.getElementById(`fd${gi}`).value) || 0 };
        for (let i = 0; i < n; i++) out[g].steps.push({ pct: Number(document.getElementById(`p${gi}_${i}`).value), days: Number(document.getElementById(`r${gi}_${i}`).value) || 0 });
      });
      e.target.disabled = true;
      try { await api('adminSaveTiers', { tiers: out }); toast('Discount rules saved'); S.home = null; Object.keys(LISTS).forEach((k) => delete LISTS[k]); } catch (er) { toast(er.message, true); }
      e.target.disabled = false;
    };
    const savefz = document.getElementById('savefz');
    if (savefz) savefz.onclick = async (e) => {
      const pick = (sel) => [...body().querySelectorAll(sel + ' button.on')].map((b) => b.dataset.k);
      // Departments are set in the list above; only the old products are sent here.
      const newSubs = (fz.newSubs || []).filter((x) => x.on).map((x) => x.category + '|' + x.sub);
      e.target.disabled = true;
      try { await api('adminSaveFreezable', { newSubs, oldSubs: pick('#fz-old') }); toast('Freezable items saved'); S.home = null; Object.keys(LISTS).forEach((k) => delete LISTS[k]); } catch (er) { toast(er.message, true); }
      e.target.disabled = false;
    };
    const savedepts = document.getElementById('savedepts');
    if (savedepts) savedepts.onclick = async (e) => {
      const changes = {};
      body().querySelectorAll('select[data-dept]').forEach((s) => { if (s.value !== s.dataset.was) changes[s.dataset.dept] = s.value; });
      if (!Object.keys(changes).length) return toast('Nothing changed');
      e.target.disabled = true;
      try {
        const n = await api('adminSaveDepartments', { changes });
        body().querySelectorAll('select[data-dept]').forEach((s) => { s.dataset.was = s.value; });
        toast(n === 1 ? '1 department saved' : n + ' departments saved'); S.home = null; if (S.scan) S.scan.at = 0; Object.keys(LISTS).forEach((k) => delete LISTS[k]);
      } catch (er) { toast(er.message, true); }
      e.target.disabled = false;
    };
  },

  async locations(given) {
    const r = given || await api('adminLocations');
    if (!body()) return;
    const rows = r.locations.map((l) => ({ was: l.name, name: l.name, count: l.count })), removed = [];
    S.locs = r.locations.map((l) => l.name);
    const cats = [];
    r.depts.forEach((d) => { let c = cats.find((x) => x.name === d.category); if (!c) cats.push(c = { name: d.category, list: [] }); c.list.push(d); });
    const opts = (on) => `<option value="">No location</option>${S.locs.map((l) => `<option ${l === on ? 'selected' : ''}>${esc(l)}</option>`).join('')}`;
    body().innerHTML = `<div class="panel"><h3>Store locations</h3>
        <div class="muted">In the order people walk the store. "Check by location" shows them in this order.</div>
        <div id="locrows"></div>
        <form class="loc-add" id="locadd"><input id="locnew" maxlength="40" placeholder="New location, e.g. Aisle 1" autocomplete="off"><button class="btn">Add</button></form>
        <div style="margin-top:18px"><button class="btn accent wide" id="savelocs">Save locations</button></div></div>
      ${S.locs.length ? `<div class="panel" style="margin-top:22px"><h3>Where is each department kept?</h3>
        <div class="muted">Every item follows its department. For an item kept somewhere else, tap the location on its card, or open the location and use "Scan items into here". ${r.none ? `${r.none} product${r.none === 1 ? ' has' : 's have'} no location yet.` : ''}</div>
        ${cats.map((c) => `<div class="dept-cat"><div class="dept-row all"><span class="dept-cat-name">${esc(c.name)}</span>
            ${c.list.length > 1 ? `<select data-cat="${esc(c.name)}"><option value="-">Set all…</option>${opts(null)}</select>` : ''}</div>
          ${c.list.map((d) => `<div class="dept-row"><span class="dept-name">${esc(d.sub || c.name)} <small>${d.count}</small></span>
            <select data-dept="${esc(d.key)}" data-was="${esc(d.location)}" data-in="${esc(c.name)}">${opts(d.location)}</select></div>`).join('')}</div>`).join('')}
        <div style="margin-top:18px"><button class="btn accent wide" id="savedl">Save departments</button></div></div>` : ''}`;
    const box = document.getElementById('locrows');
    const paint = () => {
      box.innerHTML = rows.map((l, i) => `<div class="loc-row"><input value="${esc(l.name)}" maxlength="40" data-n="${i}" aria-label="Location name"><small>${l.was ? `${l.count} item${l.count === 1 ? '' : 's'}` : 'new'}</small>
        <button class="btn" data-up="${i}" ${i ? '' : 'disabled'} aria-label="Move up">↑</button><button class="btn" data-down="${i}" ${i < rows.length - 1 ? '' : 'disabled'} aria-label="Move down">↓</button>
        <button class="btn" data-del="${i}">Remove</button></div>`).join('') || '<div class="muted" style="margin-top:14px">No locations yet. Add the first one below.</div>';
      box.querySelectorAll('[data-n]').forEach((x) => x.oninput = () => { rows[x.dataset.n].name = x.value; });
      const swap = (i, j) => { [rows[i], rows[j]] = [rows[j], rows[i]]; paint(); };
      box.querySelectorAll('[data-up]').forEach((b) => b.onclick = () => swap(+b.dataset.up, +b.dataset.up - 1));
      box.querySelectorAll('[data-down]').forEach((b) => b.onclick = () => swap(+b.dataset.down, +b.dataset.down + 1));
      box.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => {
        const l = rows[b.dataset.del];
        if (l.was && l.count && !b.classList.contains('confirm')) { b.classList.add('confirm', 'danger'); b.textContent = 'Tap again'; return; }
        if (l.was) removed.push(l.was);
        rows.splice(b.dataset.del, 1); paint();
      });
    };
    paint();
    const add = () => {
      const i = document.getElementById('locnew'), v = i.value.trim();
      if (!v) return true;
      if (rows.some((l) => l.name.trim().toLowerCase() === v.toLowerCase())) { toast('That location is already on the list', true); return false; }
      rows.push({ was: '', name: v, count: 0 }); i.value = ''; paint(); return true;
    };
    document.getElementById('locadd').onsubmit = (e) => { e.preventDefault(); add(); document.getElementById('locnew').focus(); };
    const deptChanges = () => { const ch = {}; body().querySelectorAll('select[data-dept]').forEach((s) => { if (s.value !== s.dataset.was) ch[s.dataset.dept] = s.value; }); return ch; };
    const changed = () => { S.home = null; if (S.scan) S.scan.at = 0; Object.keys(LISTS).forEach((k) => delete LISTS[k]); };
    document.getElementById('savelocs').onclick = async (e) => {
      if (!add()) return;
      if (Object.keys(deptChanges()).length) return toast('Save the departments below first', true);
      e.target.disabled = true;
      try { const res = await api('adminSaveLocations', { locations: rows.map(({ was, name }) => ({ was, name })), removed }); changed(); toast('Locations saved'); return ADMIN.locations(res); }
      catch (er) { toast(er.message, true); }
      e.target.disabled = false;
    };
    body().querySelectorAll('select[data-cat]').forEach((c) => c.onchange = () => {
      if (c.value !== '-') body().querySelectorAll('select[data-dept]').forEach((s) => { if (s.dataset.in === c.dataset.cat) s.value = c.value; });
      c.value = '-';
    });
    const dl = document.getElementById('savedl');
    if (dl) dl.onclick = async (e) => {
      const changes = deptChanges(), n = Object.keys(changes).length;
      if (!n) return toast('Nothing changed');
      e.target.disabled = true;
      try {
        await api('adminSaveDeptLocations', { changes });
        body()?.querySelectorAll('select[data-dept]').forEach((s) => { if (changes[s.dataset.dept] !== undefined) s.dataset.was = changes[s.dataset.dept]; });
        changed(); toast(n === 1 ? '1 department saved' : n + ' departments saved');
      } catch (er) { toast(er.message, true); }
      e.target.disabled = false;
    };
  },

  async settings() {
    const st = await api('adminSettings');
    body().innerHTML = `<div class="panel">
      <div class="field" style="margin-top:0"><label>Store name</label><input id="s-store" value="${esc(st.store)}"></div>
      <div class="field"><label>Lock the app after this many idle minutes</label>${stepper('s-lock', st.autoLock || 5)}</div>
      <div class="field"><label>Old product classes treated as Chilled</label><input id="s-cold" value="${esc(st.coldClasses)}">
        <div class="muted" style="margin-top:6px">Used until a product has its new category. Separate with commas.</div></div>
      <div class="field"><label>Old product classes that are frozen (not tracked)</label><input id="s-frozen" value="${esc(st.frozenClasses || 'Frozen')}"></div>
      ${st.storeCode ? `<div class="field"><label>Store code (type once on a new iPad)</label><div class="code-show">${esc(st.storeCode)}</div>
        <div class="muted" style="margin-top:6px">To change it: sheet menu Expiry App › Make a new store code. Every iPad then types the new one once.</div></div>` : ''}
      <div style="margin-top:20px"><button class="btn accent wide" id="savesettings">Save settings</button></div></div>`;
    wireSteppers(body());
    document.getElementById('savesettings').onclick = async (e) => {
      e.target.disabled = true;
      try {
        const r = await api('adminSaveSettings', { store: document.getElementById('s-store').value.trim(), autoLock: Math.max(1, Number(document.getElementById('s-lock').value) || 5), coldClasses: document.getElementById('s-cold').value, frozenClasses: document.getElementById('s-frozen').value });
        S.store = r.store; S.autoLock = Number(r.autoLock) || 5; resetIdle(); toast('Settings saved');
      } catch (er) { toast(er.message, true); }
      e.target.disabled = false;
    };
  }
};

function userSheet(u) {
  const sh = openSheet(`<h3>${u ? 'Edit ' + esc(u.name) : 'Add a person'}</h3>
    <div class="field"><label>Name</label><input id="u-name" value="${esc(u?.name || '')}" placeholder="First name"></div>
    <div class="field"><label>Role</label><div class="seg" id="u-role">
      <button type="button" data-role="Staff" class="${(u?.role || 'Staff') === 'Staff' ? 'on' : ''}">Staff</button>
      <button type="button" data-role="Manager" class="${u?.role === 'Manager' ? 'on' : ''}">Manager</button></div></div>
    ${u ? `<div class="field"><label>Can log in</label><div class="seg" id="u-active">
      <button type="button" data-active="1" class="${u.active ? 'on' : ''}">On</button>
      <button type="button" data-active="0" class="${u.active ? '' : 'on'}">Off</button></div></div>` : ''}
    <div class="field"><label>${u ? 'New PIN (leave empty to keep the current one)' : 'PIN (4 to 8 digits)'}</label>
      <input id="u-pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="new-password" placeholder="••••"></div>
    <div class="row"><button class="btn" id="cancel">Cancel</button><button class="btn accent" id="ok">${u ? 'Save' : 'Add person'}</button></div>`);
  const pick = (id, attr) => sh.querySelectorAll(`#${id} button`).forEach((b) => b.onclick = () => { sh.querySelectorAll(`#${id} button`).forEach((x) => x.classList.remove('on')); b.classList.add('on'); });
  pick('u-role'); if (u) pick('u-active');
  sh.querySelector('#cancel').onclick = closeSheet;
  sh.querySelector('#ok').onclick = async (e) => {
    const req = { original: u?.name || '', name: sh.querySelector('#u-name').value.trim(), pin: sh.querySelector('#u-pin').value.trim(),
      role: sh.querySelector('#u-role .on').dataset.role, active: u ? sh.querySelector('#u-active .on').dataset.active === '1' : true };
    e.target.disabled = true;
    try { const list = await api('adminSaveUser', req); closeSheet(); toast(u ? 'Saved' : req.name + ' added'); ADMIN.staff(list); }
    catch (er) { toast(er.message, true); e.target.disabled = false; }
  };
}

// ---------- start ----------
VIEWS.login({});
paintOutbox();
