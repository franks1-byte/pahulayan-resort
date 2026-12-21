/* Pahulayan Beach Resort — rates, live availability calendar, price builder and reservations.
   Reservations are kept in localStorage on this device. */
(() => {
  'use strict';

  const KEY = 'pahulayan-resv-v1';
  const PEAK = 0.20;
  const SENIOR_OFF = 0.20;
  const HOLIDAYS = ['01-01', '04-09', '05-01', '06-12', '08-21', '11-01', '11-30', '12-08', '12-24', '12-25', '12-30', '12-31'];
  const ENTRANCE = { day: { adult: 100, kid: 50 }, night: { adult: 150, kid: 80 } };
  const UNITS = [
    { id: 'nipa', mode: 'day', name: 'Nipa cottage', cap: 10, price: 500, qty: 6, desc: 'Beachfront, table and benches, shaded.' },
    { id: 'kubo', mode: 'day', name: 'Big kubo with grill', cap: 15, price: 900, qty: 4, desc: 'Two tables, own grill stand, near the pool.' },
    { id: 'pavilion', mode: 'day', name: 'Function pavilion', cap: 50, price: 4000, qty: 1, desc: 'For reunions and parties. Sound system plug-in.' },
    { id: 'fan', mode: 'night', name: 'Fan room', cap: 4, price: 1800, qty: 5, desc: 'Double deck + queen bed, own CR, 2 towels.' },
    { id: 'aircon', mode: 'night', name: 'Aircon room', cap: 4, price: 2800, qty: 4, desc: 'Queen bed + sofa bed, hot shower, TV.' },
    { id: 'villa', mode: 'night', name: 'Family villa', cap: 10, price: 6500, qty: 2, desc: '2 aircon rooms, kitchenette, private veranda.' },
  ];
  const ADDONS = [
    { id: 'grill', name: 'Grill + 1 sack charcoal', price: 150 },
    { id: 'videoke', name: 'Videoke (until 10 PM)', price: 500 },
    { id: 'kayak', name: 'Kayak, 1 hour', price: 200 },
    { id: 'mattress', name: 'Extra mattress (per night)', price: 250, nightOnly: true, perNight: true },
  ];

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const peso = n => '₱' + Math.round(n).toLocaleString('en-PH');
  const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const parse = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (k, n) => { const d = parse(k); d.setDate(d.getDate() + n); return key(d); };
  const pretty = k => parse(k).toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric' });
  const unit = id => UNITS.find(u => u.id === id);
  const isPeak = k => { const d = parse(k); return d.getDay() === 0 || d.getDay() === 6 || HOLIDAYS.includes(k.slice(5)); };
  const todayKey = () => key(new Date());

  /* ---------- reservations ---------- */
  function seed() {
    const out = [];
    const t = todayKey();
    for (let i = 1; i <= 60; i++) {
      const k = addDays(t, i);
      const peak = isPeak(k);
      // Day units: weekends are busy, weekdays light. Deterministic per date.
      const n = parse(k).getDate();
      const busy = peak ? { nipa: 4 + (n % 3), kubo: 2 + (n % 3), pavilion: n % 2 } : { nipa: n % 3, kubo: n % 2, pavilion: n % 5 === 0 ? 1 : 0 };
      Object.entries(busy).forEach(([id, q]) => { if (q) out.push({ code: 'SEED', mode: 'day', date: k, nights: 1, units: { [id]: Math.min(q, unit(id).qty) } }); });
      if (peak || n % 4 === 0) out.push({ code: 'SEED', mode: 'night', date: k, nights: 1 + (n % 2), units: { fan: 2 + (n % 3), aircon: 1 + (n % 3), villa: n % 2 } });
    }
    return out;
  }
  function load() {
    try { const r = localStorage.getItem(KEY); if (r) return JSON.parse(r); } catch (e) { /* blocked */ }
    return seed();
  }
  let RES;
  RES = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(RES)); } catch (e) { /* ignore */ } };

  function bookedOn(id, k) {
    const u = unit(id);
    return RES.reduce((a, r) => {
      if (!r.units[id]) return a;
      if (u.mode === 'day') return a + (r.date === k ? r.units[id] : 0);
      return a + (r.date <= k && k < addDays(r.date, r.nights) ? r.units[id] : 0);
    }, 0);
  }
  // Free units across the whole stay (the tightest night decides)
  function freeFor(id, start, nights) {
    let free = unit(id).qty;
    const len = unit(id).mode === 'day' ? 1 : nights;
    for (let i = 0; i < len; i++) free = Math.min(free, unit(id).qty - bookedOn(id, addDays(start, i)));
    return Math.max(0, free);
  }

  /* ---------- state ---------- */
  const S = { mode: 'day', adults: 2, kids: 0, seniors: 0, nights: 1, date: null, units: {}, addons: {}, month: null };
  const LIMITS = { adults: [0, 60], kids: [0, 60], seniors: [0, 30], nights: [1, 7] };
  const modeUnits = () => UNITS.filter(u => u.mode === S.mode);
  const guests = () => S.adults + S.kids + S.seniors;

  /* ---------- rates tables ---------- */
  $('#peakPct').textContent = Math.round(PEAK * 100) + '%';
  $('#entranceTable').innerHTML = `<thead><tr><th></th><th class="num">Day tour</th><th class="num">Overnight</th></tr></thead><tbody>
    <tr><td>Adult</td><td class="num">${peso(ENTRANCE.day.adult)}</td><td class="num">${peso(ENTRANCE.night.adult)}</td></tr>
    <tr><td>Kids 3–12</td><td class="num">${peso(ENTRANCE.day.kid)}</td><td class="num">${peso(ENTRANCE.night.kid)}</td></tr>
    <tr><td>Senior / PWD</td><td class="num">${peso(ENTRANCE.day.adult * (1 - SENIOR_OFF))}</td><td class="num">${peso(ENTRANCE.night.adult * (1 - SENIOR_OFF))}</td></tr></tbody>`;
  $('#unitTable').innerHTML = `<thead><tr><th>Unit</th><th class="num">Good for</th><th class="num">Weekday</th><th class="num">Weekend</th></tr></thead><tbody>` +
    UNITS.map(u => `<tr><td><strong>${esc(u.name)}</strong><small>${u.mode === 'day' ? 'Day tour' : 'Per night'} · ${esc(u.desc)}</small></td><td class="num">${u.cap} pax</td><td class="num">${peso(u.price)}</td><td class="num">${peso(u.price * (1 + PEAK))}</td></tr>`).join('') + '</tbody>';

  /* ---------- steppers ---------- */
  $$('.stepper').forEach(el => {
    const k = el.dataset.key;
    el.innerHTML = `<button type="button" data-d="-1" aria-label="Fewer ${k}">−</button><output aria-live="polite"></output><button type="button" data-d="1" aria-label="More ${k}">+</button>`;
    el.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      const [lo, hi] = LIMITS[k];
      S[k] = Math.min(hi, Math.max(lo, S[k] + +b.dataset.d));
      if (k === 'nights') { renderCalendar(); renderUnits(); }
      update();
    });
  });

  /* ---------- mode ---------- */
  $$('input[name="mode"]').forEach(r => r.addEventListener('change', () => {
    S.mode = r.value; S.units = {};
    if (S.mode === 'day') delete S.addons.mattress;
    $('#nightsRow').classList.toggle('hidden', S.mode !== 'night');
    $('#dateStepTitle').textContent = S.mode === 'night' ? 'Check-in date' : 'Date';
    $('#unitStepTitle').textContent = S.mode === 'night' ? 'Room' : 'Cottage';
    renderAddons(); renderCalendar(); renderUnits(); update();
  }));

  /* ---------- calendar ---------- */
  function dayStatus(k) {
    if (k <= todayKey()) return 'past';
    const picked = Object.keys(S.units).filter(id => S.units[id] > 0);
    const ids = picked.length ? picked : modeUnits().map(u => u.id);
    if (picked.length) {
      const ok = ids.every(id => freeFor(id, k, S.nights) >= S.units[id]);
      if (!ok) return 'full';
      return ids.some(id => freeFor(id, k, S.nights) - S.units[id] <= 0) ? 'few' : 'free';
    }
    const free = ids.reduce((a, id) => a + freeFor(id, k, S.nights), 0);
    const total = ids.reduce((a, id) => a + unit(id).qty, 0);
    if (free === 0) return S.mode === 'day' ? 'few' : 'full'; // day tour still allows entrance-only
    return free / total <= 0.25 ? 'few' : 'free';
  }
  function renderCalendar() {
    const m = S.month;
    const first = new Date(m.getFullYear(), m.getMonth(), 1);
    const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    $('#monthLabel').textContent = first.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });
    const now = new Date();
    $('#prevMonth').disabled = m.getFullYear() === now.getFullYear() && m.getMonth() === now.getMonth();
    $('#nextMonth').disabled = (m.getFullYear() - now.getFullYear()) * 12 + m.getMonth() - now.getMonth() >= 2;
    const stay = S.date ? Array.from({ length: S.mode === 'night' ? S.nights : 1 }, (_, i) => addDays(S.date, i)) : [];
    let html = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => `<span class="dow">${d}</span>`).join('');
    html += '<span></span>'.repeat(first.getDay());
    for (let d = 1; d <= days; d++) {
      const k = key(new Date(m.getFullYear(), m.getMonth(), d));
      const st = dayStatus(k);
      const label = `${pretty(k)}: ${st === 'past' ? 'not bookable' : st === 'full' ? 'fully booked' : st === 'few' ? 'few left' : 'available'}${isPeak(k) ? ', peak rate' : ''}`;
      html += `<button type="button" class="day ${st} ${isPeak(k) && st !== 'past' ? 'peak' : ''} ${stay.includes(k) && k !== S.date ? 'in-stay' : ''}" data-k="${k}" aria-selected="${k === S.date}" aria-label="${label}" ${st === 'past' || st === 'full' ? 'disabled' : ''}>${d}</button>`;
    }
    $('#calendar').innerHTML = html;
  }
  $('#calendar').addEventListener('click', e => {
    const b = e.target.closest('.day');
    if (!b || b.disabled) return;
    S.date = b.dataset.k;
    // keep selections that still fit, drop what no longer does
    Object.keys(S.units).forEach(id => { S.units[id] = Math.min(S.units[id], freeFor(id, S.date, S.nights)); });
    renderCalendar(); renderUnits(); update();
  });
  $('#prevMonth').addEventListener('click', () => { S.month = new Date(S.month.getFullYear(), S.month.getMonth() - 1, 1); renderCalendar(); });
  $('#nextMonth').addEventListener('click', () => { S.month = new Date(S.month.getFullYear(), S.month.getMonth() + 1, 1); renderCalendar(); });

  /* ---------- units ---------- */
  function renderUnits() {
    $('#unitHint').textContent = !S.date ? 'Pick a date to see what is free.' :
      S.mode === 'day' ? `Free on ${pretty(S.date)}. A cottage is optional — you can also stay beach-only.` :
        `Free for all ${S.nights} night${S.nights > 1 ? 's' : ''} from ${pretty(S.date)}.`;
    $('#unitList').innerHTML = modeUnits().map(u => {
      const free = S.date ? freeFor(u.id, S.date, S.nights) : u.qty;
      const n = S.units[u.id] || 0;
      const leftCls = free === 0 ? 'none' : free <= 1 ? 'few' : '';
      return `<div class="unit ${n ? 'selected' : ''} ${S.date && free === 0 ? 'soldout' : ''}">
        <div><h4>${esc(u.name)}</h4><p>${esc(u.desc)}</p>
          <div class="meta"><span class="price">${peso(u.price)}${u.mode === 'night' ? ' / night' : ''}</span><span>Good for ${u.cap}</span>
          ${S.date ? `<span class="left ${leftCls}">${free === 0 ? 'Fully booked' : `${free} of ${u.qty} free`}</span>` : ''}</div></div>
        <div class="stepper" data-unit="${u.id}"><button type="button" data-d="-1" aria-label="One less ${esc(u.name)}" ${n <= 0 ? 'disabled' : ''}>−</button><output>${n}</output><button type="button" data-d="1" aria-label="One more ${esc(u.name)}" ${!S.date || n >= free ? 'disabled' : ''}>+</button></div>
      </div>`;
    }).join('');
  }
  $('#unitList').addEventListener('click', e => {
    const b = e.target.closest('[data-unit] button');
    if (!b) return;
    const id = b.parentElement.dataset.unit;
    S.units[id] = Math.max(0, (S.units[id] || 0) + +b.dataset.d);
    if (!S.units[id]) delete S.units[id];
    renderUnits(); renderCalendar(); update();
  });

  /* ---------- add-ons ---------- */
  function renderAddons() {
    $('#addonList').innerHTML = ADDONS.filter(a => !a.nightOnly || S.mode === 'night').map(a => `<label class="addon"><input type="checkbox" value="${a.id}" ${S.addons[a.id] ? 'checked' : ''}><span>${esc(a.name)}</span><strong>${peso(a.price)}</strong></label>`).join('');
  }
  $('#addonList').addEventListener('change', e => { S.addons[e.target.value] = e.target.checked; if (!e.target.checked) delete S.addons[e.target.value]; update(); });

  /* ---------- pricing ---------- */
  function quote() {
    const lines = [];
    const fee = ENTRANCE[S.mode];
    if (S.adults) lines.push([`Entrance · ${S.adults} adult${S.adults > 1 ? 's' : ''} × ${peso(fee.adult)}`, S.adults * fee.adult]);
    if (S.kids) lines.push([`Entrance · ${S.kids} kid${S.kids > 1 ? 's' : ''} × ${peso(fee.kid)}`, S.kids * fee.kid]);
    if (S.seniors) {
      lines.push([`Entrance · ${S.seniors} senior/PWD × ${peso(fee.adult)}`, S.seniors * fee.adult]);
      lines.push([`Senior/PWD discount 20%`, -S.seniors * fee.adult * SENIOR_OFF, 'discount']);
    }
    const nights = S.mode === 'night' ? S.nights : 1;
    Object.entries(S.units).forEach(([id, n]) => {
      const u = unit(id);
      let sum = 0, peakNights = 0;
      for (let i = 0; i < nights; i++) {
        const k = S.date ? addDays(S.date, i) : null;
        const p = k && isPeak(k);
        if (p) peakNights++;
        sum += u.price * (p ? 1 + PEAK : 1);
      }
      const label = `${n} × ${u.name}${S.mode === 'night' ? ` · ${nights} night${nights > 1 ? 's' : ''}` : ''}${peakNights ? ` (incl. peak${S.mode === 'night' ? ` ×${peakNights}` : ''})` : ''}`;
      lines.push([label, n * sum]);
    });
    ADDONS.forEach(a => { if (S.addons[a.id]) lines.push([a.name + (a.perNight && nights > 1 ? ` × ${nights}` : ''), a.price * (a.perNight ? nights : 1)]); });
    const total = lines.reduce((s, l) => s + l[1], 0);
    const down = Math.ceil(total / 2);
    return { lines, total, down, bal: total - down };
  }

  /* ---------- validation + summary ---------- */
  const normPhone = p => p.replace(/\D/g, '').replace(/^63/, '0');
  function problems() {
    const cap = Object.entries(S.units).reduce((a, [id, n]) => a + unit(id).cap * n, 0);
    const p = [];
    if (!S.date) p.push('Choose a date.');
    if (S.adults + S.seniors < 1) p.push('At least one adult or senior must be in the group.');
    if (S.mode === 'night' && !Object.keys(S.units).length) p.push('Overnight stays need at least one room.');
    if (Object.keys(S.units).length && guests() > cap) p.push(`Your ${guests()} guests won't fit — the units you picked are good for ${cap}. Add another unit.`);
    if ($('#gName').value.trim().length < 2) p.push('Add a name for the reservation.');
    if (!/^09\d{9}$/.test(normPhone($('#gPhone').value))) p.push('Add an 11-digit mobile number starting with 09.');
    return { p, cap };
  }
  function update() {
    $$('.stepper[data-key]').forEach(el => {
      const k = el.dataset.key, [lo, hi] = LIMITS[k];
      el.querySelector('output').textContent = S[k];
      el.querySelector('[data-d="-1"]').disabled = S[k] <= lo;
      el.querySelector('[data-d="1"]').disabled = S[k] >= hi;
    });
    if (S.date && S.mode === 'night') $('#checkoutText').textContent = `Check-out ${pretty(addDays(S.date, S.nights))}, 12 NN`;
    else $('#checkoutText').textContent = 'Check-out 12 NN';
    const q = quote();
    $('#rWhen').textContent = S.date ? (S.mode === 'day' ? `Day tour · ${pretty(S.date)}` : `${pretty(S.date)} → ${pretty(addDays(S.date, S.nights))}`) + ` · ${guests()} guest${guests() === 1 ? '' : 's'}` : 'Pick a date';
    $('#rLines').innerHTML = q.lines.map(([l, v, c]) => `<li class="${c || ''}"><span>${esc(l)}</span><span>${v < 0 ? '−' + peso(-v) : peso(v)}</span></li>`).join('');
    $('#rTotal').textContent = peso(q.total);
    $('#rDown').textContent = peso(q.down);
    $('#rBal').textContent = peso(q.bal);
    const { p, cap } = problems();
    $('#capError').textContent = Object.keys(S.units).length && guests() > cap ? p.find(x => x.includes('fit')) : '';
    $('#reserveBtn').disabled = p.length > 0;
    $('#rWhy').textContent = p.length ? p[0] : 'Nothing is charged here. You pay the downpayment by GCash after reserving.';
  }

  ['#gName', '#gPhone'].forEach(id => $(id).addEventListener('input', update));
  $('#gName').addEventListener('blur', () => { const bad = $('#gName').value && $('#gName').value.trim().length < 2; $('#gNameErr').textContent = bad ? 'Enter at least 2 letters.' : ''; $('#gName').setAttribute('aria-invalid', String(!!bad)); });
  $('#gPhone').addEventListener('blur', () => { const v = $('#gPhone').value; const bad = v && !/^09\d{9}$/.test(normPhone(v)); $('#gPhoneErr').textContent = bad ? 'Use 11 digits starting with 09, e.g. 0917 123 4567.' : ''; $('#gPhone').setAttribute('aria-invalid', String(!!bad)); });

  $('#bookForm').addEventListener('submit', e => {
    e.preventDefault();
    if (problems().p.length) return;
    // Re-check availability at the moment of saving
    const short = Object.entries(S.units).find(([id, n]) => freeFor(id, S.date, S.nights) < n);
    if (short) { toast(`${unit(short[0]).name} just got booked. Please adjust.`); renderUnits(); renderCalendar(); update(); return; }
    const q = quote();
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const code = 'PH-' + Array.from({ length: 5 }, () => abc[Math.floor(Math.random() * abc.length)]).join('');
    RES.push({ code, mode: S.mode, date: S.date, nights: S.mode === 'night' ? S.nights : 1, units: { ...S.units }, guests: { adults: S.adults, kids: S.kids, seniors: S.seniors }, addons: Object.keys(S.addons), name: $('#gName').value.trim(), phone: normPhone($('#gPhone').value), total: q.total, down: q.down, created: Date.now() });
    save();
    $('#doneCode').textContent = code; $('#doneCode2').textContent = code;
    $('#doneText').textContent = `${$('#rWhen').textContent}. Total ${peso(q.total)}.`;
    $('#doneDown').textContent = peso(q.down); $('#doneBal').textContent = peso(q.bal);
    $('#doneDialog').showModal();
    S.units = {}; S.addons = {};
    renderAddons(); renderUnits(); renderCalendar(); update();
  });

  let tt;
  function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 3200); }

  S.month = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  renderAddons(); renderCalendar(); renderUnits(); update();
})();
