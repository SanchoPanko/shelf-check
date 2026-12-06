// Demo back end: used only when config.js has no apiUrl. Data lives in memory and resets on reload.
(function () {
  const day = 86400000;
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const todayIso = () => iso(new Date());
  const addDays = (n) => iso(new Date(Date.now() + n * day));
  const diff = (a) => Math.round((Date.parse(a) - Date.parse(todayIso())) / day);

  const products = {
    '34500151191': ['LNCHMT OVEN ROASTED TURKEY HILLSHIRE FARM 9OZ', 'Chilled', 'Lunchmeat', 'Chilled/Frozen', 6.49, 4.1],
    '16000374201': ['CEREAL CHEERIOS HONEY NUT 10.8OZ', 'Groceries', 'Breakfast Cereal & Oatmeal', 'Dry', 5.95, 3.9],
    '894700010267': ['YGRT GREEK STRAWBERRY CHOBANI 5.3OZ', 'Chilled', 'Yogurt & Cultured Milk', 'Chilled/Frozen', 1.89, 1.1],
    '30000650707': ['OATMEAL QUAKER INSTANT ORIGINAL 10CT', 'Groceries', 'Breakfast Cereal & Oatmeal', 'Dry', 5.49, 3.6],
    '39000045049': ['PASTA SAUCE MARINARA HUNTS 24OZ', 'Cooking & Baking', 'Pasta Sauces', 'Dry', 3.29, 2.05],
    '46100400272': ['CHZ SHREDDED MOZZARELLA SARGENTO 16OZ', 'Chilled', 'Cheese', 'Chilled/Frozen', 7.99, 5.2],
    '46100001073': ['CHZ SLICED MUENSTER SARGENTO 8OZ', 'Chilled', 'Cheese', 'Chilled/Frozen', 5.49, 3.4],
    '44500976502': ['LNCHMT TURKEY BREAST ULTRA THIN HILLSHIRE 9OZ', 'Chilled', 'Lunchmeat', 'Chilled/Frozen', 6.49, 4.1],
    '894700010120': ['YGRT RASPBERRY CHOBANI 5.3OZ', 'Chilled', 'Yogurt & Cultured Milk', 'Chilled/Frozen', 1.89, 1.1],
    '28400090858': ['CHIPS DORITOS NACHO CHEESE 9.25OZ', 'Snacks', 'Chips, Popcorn & Pretzels', 'Dry', 5.99, 3.8],
    '72250037129': ['BREAD NATURES OWN HONEY WHEAT', 'Groceries', 'Bread', 'Dry', 4.79, 3.1],
    '13800100184': ['FRZ STOUFFERS LASAGNA 10.5OZ', 'Frozen', 'Frozen Meals & Entrées', 'Chilled/Frozen', 5.29, 3.5],
    '70470003016': ['MILK ORGANIC VALLEY WHOLE 64OZ', 'Chilled', 'Milk & Cream', 'Chilled/Frozen', 6.99, 4.9],
    '41196910759': ['SOUP PROGRESSO CHICKEN NOODLE 19OZ', 'Groceries', 'Soups', 'Dry', 3.79, 2.4]
  };
  const tiers = {
    'Chilled/Frozen': { steps: [[10, 5], [20, 3], [40, 1], [50, 0]], fd: -1 },
    Dry: { steps: [[10, 30], [20, 14], [40, 7], [50, 2]], fd: -1 }
  };
  let n = 1;
  const mk = (bc, days, qty, disc = 0) => ({ id: 'D' + n++, key: bc, barcode: '0' + bc, expiry: days === null ? null : addDays(days), qty, discount: disc, status: 'Active', notes: '' });
  let items = [
    mk('34500151191', 4, 3), mk('894700010267', 2, 6), mk('46100400272', 1, 2), mk('70470003016', 0, 2),
    mk('16000374201', 25, 4), mk('30000650707', 12, 3), mk('39000045049', 5, 5), mk('28400090858', 1, 3),
    mk('41196910759', 20, 6, 10), mk('46100001073', -2, 1, 50), mk('13800100184', -1, 2), mk('894700010120', 45, 8),
    mk('44500976502', 3, 2, 10), mk('72250037129', null, 4)
  ];
  let notes = [
    { id: 'n1', text: 'Check the yogurt fridge first, delivery came in late.', from: 'Manager', created: todayIso() },
    { id: 'n2', text: 'Re-face the cheese section after discounting.', from: 'Getulio', created: todayIso() }
  ];
  let checked = new Set();

  function enrich(it) {
    const p = products[it.key] || [it.name || 'Unknown item', '', '', 'Dry', 0, 0];
    const g = p[3], dl = it.expiry ? diff(it.expiry) : null;
    let tier = 0, expired = false;
    if (dl !== null) {
      if (dl <= tiers[g].fd) expired = true;
      tiers[g].steps.forEach(([pct, d]) => { if (dl <= d && pct > tier) tier = pct; });
    }
    return { ...it, name: p[0], category: p[1], subcategory: p[2], group: g, price: p[4], daysLeft: dl, tier, expired, lastChecked: '', checkedBy: '' };
  }
  const active = () => items.filter((i) => i.status === 'Active').map(enrich);
  function home(user) {
    const t = { 10: 0, 20: 0, 40: 0, 50: 0 }; let expired = 0, nodate = 0;
    active().forEach((it) => {
      if (it.daysLeft === null) nodate++;
      else if (it.expired) expired++;
      else if (it.tier && it.discount < it.tier) t[it.tier]++;
    });
    return { tiers: t, needsDiscount: t[10] + t[20] + t[40] + t[50], expired, nodate, tracked: active().length, checkedToday: checked.size, notes, store: 'Demo Store' };
  }
  const wait = (v) => new Promise((r) => setTimeout(() => r(v), 250));

  window.DemoAPI = {
    async call(action, req) {
      const user = { name: 'Demo User', role: 'Manager' };
      switch (action) {
        case 'info': return wait({ store: 'Demo Store' });
        case 'login':
          if (String(req.pin) !== '1234') { await wait(); throw new Error('PIN not recognized (demo PIN is 1234)'); }
          return wait({ token: 'demo', user, autoLock: 5, home: home(user) });
        case 'logout': return wait(true);
        case 'home': return wait(home(user));
        case 'list': {
          const out = active().filter((it) =>
            req.kind === 'expired' ? it.expired :
            req.kind === 'nodate' ? it.daysLeft === null :
            !it.expired && it.tier === Number(req.tier) && it.discount < it.tier);
          out.sort((a, b) => (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999));
          return wait(out);
        }
        case 'lookup': {
          const key = String(req.barcode).replace(/\D/g, '').replace(/^0+/, '');
          const p = products[key];
          return wait({
            product: p ? { name: p[0], category: p[1], subcategory: p[2], group: p[3], price: p[4] } : null,
            batches: active().filter((i) => i.key === key)
          });
        }
        case 'addItem': {
          const key = String(req.barcode).replace(/\D/g, '').replace(/^0+/, '');
          if (!products[key] && !req.name) throw new Error('This barcode is not in Products. Type the item name.');
          if (!products[key]) products[key] = [req.name, '', '', 'Dry', 0, 0];
          const it = { id: 'D' + n++, key, barcode: req.barcode, expiry: req.expiry, qty: Number(req.qty) || null, discount: 0, status: 'Active', notes: req.notes || '' };
          items.push(it); checked.add(it.id);
          return wait({ id: it.id });
        }
        case 'act': {
          const it = items.find((i) => i.id === req.id);
          if (!it) throw new Error('Item not found');
          checked.add(it.id);
          if (req.type === 'discount') { it.discount = Number(req.pct); if (req.units !== '' && req.units != null) it.qty = Number(req.units); }
          else if (req.type === 'redate') { it.expiry = req.expiry; it.discount = 0; }
          else if (req.type === 'check') { if (req.units !== '' && req.units != null) it.qty = Number(req.units); }
          else it.status = { sold: 'Sold', freeze: 'Frozen', dispose: 'Disposed', remove: 'Removed' }[req.type];
          return wait({ home: home(user) });
        }
        case 'addNote':
          notes = [{ id: 'n' + Date.now(), text: req.text, from: user.name, created: todayIso() }, ...notes];
          return wait(notes);
        case 'doneNote':
          notes = notes.filter((x) => x.id !== req.id);
          return wait(notes);
      }
      throw new Error('Unknown action');
    }
  };
})();
