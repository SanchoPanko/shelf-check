// Demo back end: used only when config.js has no apiUrl. Data lives in memory and resets on reload.
(function () {
  const day = 86400000;
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const todayIso = () => iso(new Date());
  const addDays = (n) => iso(new Date(Date.now() + n * day));
  const diff = (a) => Math.round((Date.parse(a) - Date.parse(todayIso())) / day);

  const products = {
    '34500151191': ['LNCHMT OVEN ROASTED TURKEY HILLSHIRE FARM 9OZ', 'Chilled', 'Lunchmeat', 'Chilled', 6.49, 4.1],
    '16000374201': ['CEREAL CHEERIOS HONEY NUT 10.8OZ', 'Groceries', 'Breakfast Cereal & Oatmeal', 'Dry', 5.95, 3.9],
    '894700010267': ['YGRT GREEK STRAWBERRY CHOBANI 5.3OZ', 'Chilled', 'Yogurt & Cultured Milk', 'Chilled', 1.89, 1.1],
    '30000650707': ['OATMEAL QUAKER INSTANT ORIGINAL 10CT', 'Groceries', 'Breakfast Cereal & Oatmeal', 'Dry', 5.49, 3.6],
    '39000045049': ['PASTA SAUCE MARINARA HUNTS 24OZ', 'Cooking & Baking', 'Pasta Sauces', 'Dry', 3.29, 2.05],
    '46100400272': ['CHZ SHREDDED MOZZARELLA SARGENTO 16OZ', 'Chilled', 'Cheese', 'Chilled (freezable)', 7.99, 5.2],
    '46100001073': ['CHZ SLICED MUENSTER SARGENTO 8OZ', 'Chilled', 'Cheese', 'Chilled (freezable)', 5.49, 3.4],
    '44500976502': ['LNCHMT TURKEY BREAST ULTRA THIN HILLSHIRE 9OZ', 'Chilled', 'Lunchmeat', 'Chilled', 6.49, 4.1],
    '894700010120': ['YGRT RASPBERRY CHOBANI 5.3OZ', 'Chilled', 'Yogurt & Cultured Milk', 'Chilled', 1.89, 1.1],
    '28400090858': ['CHIPS DORITOS NACHO CHEESE 9.25OZ', 'Snacks', 'Chips, Popcorn & Pretzels', 'Dry', 5.99, 3.8],
    '72250037129': ['BREAD NATURES OWN HONEY WHEAT', 'Groceries', 'Bread', 'Dry', 4.79, 3.1],
    '13800100184': ['FRZ STOUFFERS LASAGNA 10.5OZ', 'Frozen', 'Frozen Meals & Entrées', 'Frozen', 5.29, 3.5],
    '70470003016': ['MILK ORGANIC VALLEY WHOLE 64OZ', 'Chilled', 'Milk & Cream', 'Chilled', 6.99, 4.9],
    '41196910759': ['SOUP PROGRESSO CHICKEN NOODLE 19OZ', 'Groceries', 'Soups', 'Dry', 3.79, 2.4]
  };
  const tiers = {
    'Chilled': { steps: [[10, 5], [20, 3], [40, 1], [50, 0]], fd: -1 },
    'Chilled (freezable)': { steps: [[10, 5], [20, 3]], fd: 1 },
    Meat: { steps: [], fd: 0 },
    Dry: { steps: [[10, 30], [20, 14], [40, 7], [50, 2]], fd: -1 }
  };
  let n = 1;
  const depts = [['Chilled', 'Cheese', 'Chilled (freezable)', 41], ['Chilled', 'Milk & Cream', 'Chilled', 18], ['Chilled', 'Yogurt & Cultured Milk', 'Chilled', 25],
    ['Groceries', 'Pickles & Olives', 'Dry', 12], ['Meat & Poultry', 'Beef', 'Meat', 9], ['Meat & Poultry', 'Chicken', 'Meat', 7], ['Frozen', 'Frozen Pizza', 'Frozen', 14]]
    .map(([c, s, g, k]) => ({ key: c + '|' + s, category: c, sub: s, group: g, count: k }));
  const mk = (bc, days, qty, disc = 0) => ({ id: 'D' + n++, key: bc, barcode: '0' + bc, expiry: days === null ? null : addDays(days), qty, discount: disc, status: 'Active', notes: '' });
  let items = [
    mk('34500151191', 4, 3), mk('894700010267', 2, 6), mk('46100400272', 1, 2), mk('70470003016', 0, 2),
    mk('16000374201', 25, 4), mk('30000650707', 12, 3), mk('39000045049', 5, 5), mk('28400090858', 1, 3),
    mk('41196910759', 20, 6, 10), mk('46100001073', -2, 1, 50), mk('13800100184', -1, 2), mk('894700010120', 45, 8),
    mk('44500976502', 3, 2, 10), mk('72250037129', null, 4), mk('894700010267', 9, 12), mk('16000374201', 60, 6),
    mk('39000045049', 40, null), mk('28400090858', 30, null)
  ];
  let notes = [
    { id: 'n1', text: 'Check the yogurt fridge first, delivery came in late.', from: 'Manager', created: todayIso() },
    { id: 'n2', text: 'Re-face the cheese section after discounting.', from: 'Getulio', created: todayIso() }
  ];
  let locs = ['Aisle 1', 'Aisle 2', 'Dairy fridge', 'Meat fridge'];
  const itemLoc = { '28400090858': 'Aisle 2' }, deptLoc = { 'Chilled|Cheese': 'Dairy fridge', 'Chilled|Milk & Cream': 'Dairy fridge', 'Chilled|Yogurt & Cultured Milk': 'Dairy fridge', 'Groceries|Breakfast Cereal & Oatmeal': 'Aisle 1', 'Groceries|Soups': 'Aisle 1' };
  const locOf = (k, p) => itemLoc[k] || deptLoc[p[1] + '|' + p[2]] || '';
  const adminLocs = () => ({ locations: locs.map((name) => ({ name, count: Object.entries(products).filter(([k, p]) => p[3] !== 'Frozen' && locOf(k, p) === name).length })),
    none: Object.entries(products).filter(([k, p]) => p[3] !== 'Frozen' && !locOf(k, p)).length,
    depts: [...new Set(Object.values(products).filter((p) => p[1] && p[3] !== 'Frozen').map((p) => p[1] + '|' + p[2]))].sort().map((key) => ({ key, category: key.split('|')[0], sub: key.split('|')[1], count: Object.values(products).filter((p) => p[1] + '|' + p[2] === key).length, location: deptLoc[key] || '' })) });
  let tagList = ['Local', 'Promo'];
  const itemTag = { '894700010267': ['Promo'], '28400090858': ['Local', 'Promo'] };
  let checked = new Set();
  const noDate = new Set(['39000045049']);
  const deliveries = { 'Commissary Chill CASES': [['70470003016', 6], ['894700010267', 12]], 'Commissary Chill SINGLES': [['46100400272', 3], ['34500151191', 4]],
    'Commissary Dry CASES': [['16000374201', 12], ['39000045049', 24], ['28400090858', 10]], 'Commissary Dry SINGLES': [['30000650707', 2], ['41196910759', 5]], 'Commissary Frozen SINGLES': [['13800100184', 4]] };

  function enrich(it) {
    const p = products[it.key] || [it.name || 'Unknown item', '', '', 'Dry', 0, 0];
    const g = p[3], dl = it.expiry ? diff(it.expiry) : null;
    let tier = 0, expired = false;
    if (dl !== null && tiers[g]) {
      if (dl <= tiers[g].fd) expired = true;
      tiers[g].steps.forEach(([pct, d]) => { if (dl <= d && pct > tier) tier = pct; });
    }
    return { ...it, received: it.received || addDays(-7), name: p[0], category: p[1], subcategory: p[2], location: locOf(it.key, p), tags: itemTag[it.key] || [], group: g, price: p[4], daysLeft: dl, tier, expired, lastChecked: it.lastChecked || (it.discount ? addDays(-3) : ''), checkedBy: it.checkedBy || (it.discount ? 'Ana' : ''), checkedTs: it.checkedTs || (it.discount ? Date.now() - 3 * day : 0) };
  }
  const recountGroups = () => {
    const by = {};
    active().forEach((it) => { if (it.expiry) (by[it.key] = by[it.key] || []).push(it); });
    return Object.values(by).filter((l) => new Set(l.map((x) => x.expiry)).size > 1 && l.some((x) => !x.counted))
      .map((l) => ({ key: l[0].key, name: l[0].name, category: l[0].category, group: l[0].group, entries: l.sort((a, b) => (a.expiry < b.expiry ? -1 : 1)) }));
  };
  const applyCounts = (counts) => (counts || []).forEach((c) => {
    const it = items.find((x) => x.id === c.id); if (!it || c.qty === '') return;
    it.qty = Number(c.qty); it.counted = true; checked.add(it.id); if (it.qty === 0) it.status = 'Sold';
  });
  const needsQty = (i) => i.qty == null && !i.expired && i.daysLeft !== null;
  const active = () => items.filter((i) => i.status === 'Active').map(enrich).filter((i) => i.group !== 'Frozen');
  function home(user) {
    const t = { 10: 0, 20: 0, 40: 0, 50: 0 }; let expired = 0, nodate = 0;
    active().forEach((it) => {
      if (it.daysLeft === null) nodate++;
      else if (it.expired) expired++;
      else if (it.tier && it.discount < it.tier) t[it.tier]++;
    });
    return { locations: locs, tags: tagList, toCheck: active().filter((i) => i.daysLeft === null || i.expired || (i.tier && i.discount < i.tier) || needsQty(i)).length, tiers: t, needsDiscount: t[10] + t[20] + t[40] + t[50], expired, nodate, recount: recountGroups().length, noqty: active().filter(needsQty).length, onDiscount: active().filter((i) => i.discount > 0 && !i.expired).length, tracked: active().length, checkedToday: checked.size, notes, store: 'Demo Store', productSync: { ok: true, at: new Date(new Date().setHours(3, 2, 0, 0)).toISOString(), read: 12, added: 3, updated: 9 } };
  }
  const wait = (v) => new Promise((r) => setTimeout(() => r(v), 250));
  let users = [
    { name: 'Demo User', role: 'Manager', active: true, hasPin: true, lastLogin: 'Today 7:58' },
    { name: 'Ana', role: 'Staff', active: true, hasPin: true, lastLogin: 'Today 7:40' },
    { name: 'Ben', role: 'Staff', active: true, hasPin: true, lastLogin: 'Yesterday 18:02' },
    { name: 'Chris', role: 'Staff', active: false, hasPin: true, lastLogin: 'Nov 20, 09:15' }
  ];
  const log = [
    ['07:41', 'Ana', 'Login', '', ''], ['07:43', 'Ana', 'Discount', 'YGRT GREEK STRAWBERRY CHOBANI 5.3OZ', '20% on 6 units'],
    ['07:45', 'Ana', 'Dispose', 'CHZ SLICED MUENSTER SARGENTO 8OZ', 'Disposed, 1 units, cost $3.40'],
    ['07:50', 'Ana', 'Add date', 'CEREAL CHEERIOS HONEY NUT 10.8OZ', 'Expiry Jan 30, 2027, qty 4'],
    ['07:58', 'Demo User', 'Login', '', ''], ['08:02', 'Ben', 'Freeze', 'FRZ STOUFFERS LASAGNA 10.5OZ', 'Frozen, 2 units']
  ].map(([t, u, a, i, d]) => ({ time: 'Dec 7, ' + t, user: u, action: a, item: i, barcode: '', details: d }));
  let settings = { store: 'Demo Store', autoLock: '5', coldClasses: 'Chill, Prod, Bakery, Farmers Market', frozenClasses: 'Frozen' };
  const tierOut = () => Object.fromEntries(Object.entries(tiers).map(([g, t]) => [g, { steps: t.steps.map(([pct, days]) => ({ pct, days })), fd: t.fd }]));
  const fz = { newSubs: ['Milk & Cream', 'Cheese', 'Yogurt & Cultured Milk', 'Butter & Margarine', 'Lunchmeat', 'Hotdogs', 'Bacon & Breakfast Sausage'].map((x) => ({ category: 'Chilled', sub: x, on: x === 'Cheese' || x === 'Butter & Margarine' })),
    oldSubs: [['Butter', 20], ['Cheese', 139], ['Deli', 30], ['Lunch Meat/Bacon', 90], ['Milk/Cream/O.Juice', 140], ['Yogurt', 54]].map(([n, c]) => ({ name: n, count: c, on: n === 'Cheese' || n === 'Butter' })) };
  let allNotes = [{ id: 'a1', user: 'Ana', text: 'Restock the cheese fridge', from: 'Demo User', created: 'Dec 6' }];

  window.DemoAPI = {
    async call(action, req) {
      const user = { name: 'Demo User', role: 'Manager' };
      switch (action) {
        case 'info': return wait({ store: 'Demo Store', version: '4.2' });
        case 'login':
          if (String(req.pin) !== '1234') { await wait(); throw new Error('PIN not recognized (demo PIN is 1234)'); }
          return wait({ token: 'demo', user, autoLock: 5, home: home(user) });
        case 'logout': return wait(true);
        case 'home': return wait(home(user));
        case 'list': {
          const out = active().filter((it) =>
            req.kind === 'expired' ? it.expired :
            req.kind === 'nodate' ? it.daysLeft === null :
            req.kind === 'recount' ? false :
            req.kind === 'all' ? true :
            req.kind === 'noqty' ? needsQty(it) :
            req.kind === 'discounted' ? it.discount > 0 && !it.expired :
            !it.expired && it.tier === Number(req.tier) && it.discount < it.tier);
          out.sort((a, b) => (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999));
          if (req.kind === 'recount') return wait(recountGroups());
          return wait(out);
        }
        case 'history': {
          const q = String(req.q || '').toLowerCase(), dig = q.replace(/\D/g, '');
          const rows = items.map(enrich).filter((i) => dig.length >= 4 ? i.key.includes(dig.replace(/^0+/, '')) : q.split(/\s+/).every((w) => i.name.toLowerCase().includes(w)))
            .map((i) => ({ name: i.name, barcode: i.barcode, key: i.key, expiry: i.expiry, received: i.received, status: i.status === 'Active' ? 'On the shelf' : i.status, qty: i.qty, discount: i.discount, closed: i.status === 'Active' ? '' : todayIso(), closedBy: i.status === 'Active' ? '' : 'Demo User', lastChecked: i.lastChecked, checkedBy: i.checkedBy }))
            .sort((a, b) => (b.expiry || '').localeCompare(a.expiry || ''));
          return wait(rows);
        }
        case 'scanData': {
          const code = { Chilled: 'C', 'Chilled (freezable)': 'F', Dry: 'D', Frozen: 'Z' };
          const p = {}, b = {};
          Object.entries(products).forEach(([k, v]) => { p[k] = [v[0], v[1], v[2], code[v[3]] || 'D', v[4]]; });
          active().forEach((i) => (b[i.key] = b[i.key] || []).push([i.id, i.expiry, i.qty, i.received]));
          return wait({ p, u: {}, b, l: { ...itemLoc }, ld: { ...deptLoc }, t: JSON.parse(JSON.stringify(itemTag)) });
        }
        case 'lookup': {
          const key = String(req.barcode).replace(/\D/g, '').replace(/^0+/, '');
          const p = products[key];
          return wait({
            product: p ? { name: p[0], category: p[1], subcategory: p[2], group: p[3], price: p[4] } : null,
            batches: active().filter((i) => i.key === key)
          });
        }
        case 'received': return wait({ date: req.date, at: new Date().toISOString(), vendors: diff(req.date) < -1 ? [] : Object.entries(deliveries).map(([name, l]) => ({ name, items: l.map(([k, qty]) => {
          const p = products[k], own = items.filter((i) => i.key === k && i.status === 'Active' && i.expiry);
          return { key: k, barcode: '0' + k, name: p[0], dept: p[1] + ' · ' + p[2], group: p[3], qty, registered: own.filter((i) => i.received === req.date).map((i) => i.expiry), onFile: own.filter((i) => i.received !== req.date).map((i) => i.expiry), skip: noDate.has(k) ? 'marked' : p[3] === 'Frozen' ? 'group' : '' };
        }) })) });
        case 'setTags': { const k = String(req.barcode).replace(/\D/g, '').replace(/^0+/, ''); itemTag[k] = (itemTag[k] || []).filter((t) => !req.remove.includes(t) && !req.add.includes(t)).concat(req.add).sort(); if (!itemTag[k].length) delete itemTag[k]; return wait({ ok: true }); }
        case 'adminSaveTag': {
          if (!req.remove && tagList.some((t) => t !== req.was && t.toLowerCase() === req.name.toLowerCase())) { await wait(); throw new Error('There is already a tag called ' + req.name); }
          tagList = tagList.filter((t) => t !== req.was).concat(req.remove ? [] : [req.name]).sort();
          Object.keys(itemTag).forEach((k) => { if (itemTag[k].includes(req.was)) itemTag[k] = itemTag[k].filter((t) => t !== req.was).concat(req.remove ? [] : [req.name]); });
          return wait(tagList.slice());
        }
        case 'setLocation': { const k = String(req.barcode).replace(/\D/g, '').replace(/^0+/, ''); if (req.location) itemLoc[k] = req.location; else delete itemLoc[k]; return wait({ ok: true }); }
        case 'adminLocations': return wait(adminLocs());
        case 'adminSaveLocations': {
          const to = {}; req.removed.forEach((n) => { to[n] = ''; }); req.locations.forEach((l) => { if (l.was) to[l.was] = l.name.trim(); });
          [itemLoc, deptLoc].forEach((m) => Object.keys(m).forEach((k) => { if (to[m[k]] !== undefined) m[k] = to[m[k]]; if (!m[k]) delete m[k]; }));
          locs = req.locations.map((l) => l.name.trim()); return wait(adminLocs());
        }
        case 'adminSaveDeptLocations': Object.entries(req.changes).forEach(([k, v]) => { if (v) deptLoc[k] = v; else delete deptLoc[k]; }); return wait(Object.keys(req.changes).length);
        case 'noDate': { const k = String(req.barcode).replace(/^0+/, ''); if (req.on) noDate.add(k); else noDate.delete(k); return wait({ ok: true }); }
        case 'addItem': {
          const key = String(req.barcode).replace(/\D/g, '').replace(/^0+/, '');
          if (!products[key] && !req.name) throw new Error('This barcode is not in Products. Type the item name.');
          if (!products[key]) products[key] = [req.name, '', '', req.group || 'Dry', 0, 0];
          const it = { id: 'D' + n++, key, barcode: req.barcode, expiry: req.expiry, qty: Number(req.qty) || null, discount: 0, status: 'Active', notes: req.notes || '', counted: true, received: req.received || addDays(0) };
          let replaced = 0;
          items.forEach((x) => { if (x.status === 'Active' && x.key === key && x.expiry === req.expiry) { x.status = 'Sold'; replaced++; } });
          items.push(it); checked.add(it.id); applyCounts(req.counts);
          return wait({ id: it.id, replaced });
        }
        case 'act': {
          const it = items.find((i) => i.id === req.id);
          if (!it) throw new Error('Item not found');
          checked.add(it.id);
          if (req.type === 'discount') { it.discount = Number(req.pct); if (req.units !== '' && req.units != null) it.qty = Number(req.units); }
          else if (req.type === 'redate') { it.expiry = req.expiry; it.discount = 0; }
          else if (req.type === 'check') { if (req.units !== '' && req.units != null) it.qty = Number(req.units); }
          else it.status = { sold: 'Sold', freeze: 'Frozen', dispose: 'Disposed', remove: 'Removed' }[req.type];
          it.lastChecked = todayIso(); it.checkedBy = user.name; it.checkedTs = Date.now();
          return wait({ home: home(user) });
        }
        case 'printLabel': return wait({ job: 'P1', printer: { online: true, problem: '' } });
        case 'printStatus': return wait({ status: 'Printed', printer: { online: true, problem: '' } });
        case 'count': applyCounts(req.counts); return wait({ home: home(user) });
        case 'addNote':
          notes = [{ id: 'n' + Date.now(), text: req.text, from: user.name, created: todayIso() }, ...notes];
          return wait(notes);
        case 'doneNote':
          notes = notes.filter((x) => x.id !== req.id);
          return wait(notes);
        case 'adminSummary': {
          const h = home(user);
          return wait({ totals: { logins: 3, checked: checked.size + 4, added: 1, discounted: 1, frozen: 1, disposed: 1, sold: 0, lostCost: 3.4, discountValue: 2.27 },
            people: [{ name: 'Ana', logins: 1, checked: 3, added: 1, discounted: 1, frozen: 0, disposed: 1, sold: 0, last: '2026-12-07 07:50' },
              { name: 'Ben', logins: 1, checked: 1, added: 0, discounted: 0, frozen: 1, disposed: 0, sold: 0, last: '2026-12-07 08:02' },
              { name: 'Demo User', logins: 1, checked: checked.size, added: 0, discounted: 0, frozen: 0, disposed: 0, sold: 0, last: '2026-12-07 07:58' }], home: h });
        }
        case 'adminLog': return wait(log.filter((r) => (!req.person || r.user === req.person) && (!req.kind || r.action === req.kind)).slice().reverse());
        case 'adminUsers': return wait(users);
        case 'adminSaveUser': {
          if (!req.name) throw new Error('Name is required');
          const u = users.find((x) => x.name === (req.original || req.name));
          if (u) Object.assign(u, { name: req.name, role: req.role, active: req.active });
          else { if (!req.pin) throw new Error('Set a PIN for the new person'); users.push({ name: req.name, role: req.role, active: true, hasPin: true, lastLogin: '' }); }
          return wait(users);
        }
        case 'adminNotes': return wait(allNotes);
        case 'adminAddNote': req.to.forEach((n) => allNotes.unshift({ id: 'a' + Math.random(), user: n, text: req.text, from: user.name, created: 'Dec 7' })); return wait(allNotes);
        case 'adminDeleteNote': allNotes = allNotes.filter((n) => n.id !== req.id); return wait(allNotes);
        case 'adminTiers': return wait(tierOut());
        case 'adminSaveTiers':
          Object.entries(req.tiers).forEach(([g, t]) => { tiers[g] = { steps: t.steps.map((x) => [x.pct, x.days]), fd: t.fd }; });
          return wait(tierOut());
        case 'adminSettings': return wait(settings);
        case 'adminFreezable': return wait(fz);
        case 'adminDepartments': return wait({ groups: ['Chilled', 'Chilled (freezable)', 'Meat', 'Dry', 'Frozen'], depts: depts });
        case 'adminSaveDepartments': { let c = 0; depts.forEach((d) => { if (req.changes[d.key]) { d.group = req.changes[d.key]; c++; } }); return wait(c); }
        case 'adminSaveFreezable':
          fz.newSubs.forEach((x) => { x.on = req.newSubs.includes(x.category + '|' + x.sub); });
          fz.oldSubs.forEach((x) => { x.on = req.oldSubs.includes(x.name); });
          return wait(fz);
        case 'adminSaveSettings': settings = { ...settings, store: req.store, autoLock: String(req.autoLock), coldClasses: req.coldClasses, frozenClasses: req.frozenClasses }; return wait(settings);
      }
      throw new Error('Unknown action');
    }
  };
})();
