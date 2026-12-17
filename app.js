/* Rebuild — app shell, views and charts */
(function () {
  'use strict';
  const E = window.Engine;
  const KEY = 'rebuild.v1', UIKEY = 'rebuild.ui';
  const DAY = E.DAY;
  const $ = s => document.querySelector(s);
  const view = $('#view');

  /* ------------------------------------------------------------ storage */
  function load() {
    try { return E.normalise(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return E.newState(); }
  }
  let state = load();
  let ui = Object.assign({ tab: 'train', minutes: 45, focus: 'auto', readiness: 'normal', progressEx: null, tables: {}, summary: null, sMinutes: 15 }, readUi());
  ui.sSalt = 0; ui.sPreview = null; ui.sSummary = null;
  ui.dash = false; ui.preview = null;
  ui.summary = null;
  function readUi() { try { return JSON.parse(localStorage.getItem(UIKEY)) || {}; } catch (e) { return {}; } }
  let saveTimer = null;
  const Cloud = window.Cloud && window.Cloud.available ? window.Cloud : null;
  function write(noUpload) {
    if (Cloud) Cloud.stamp(state, Date.now());
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      localStorage.setItem(UIKEY, JSON.stringify({ tab: ui.tab, minutes: ui.minutes, focus: ui.focus, readiness: ui.readiness, progressEx: ui.progressEx, sMinutes: ui.sMinutes }));
    } catch (e) { toast('Could not save: this browser is blocking storage.'); }
    if (Cloud && !noUpload) Cloud.schedule();
  }
  function save(now) { clearTimeout(saveTimer); if (now) write(); else saveTimer = setTimeout(write, 120); }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') write();
    else { tickRest(); tickStretch(); requestWake(); }
  });
  window.addEventListener('pagehide', write);
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* not supported */ }

  /* ------------------------------------------------------------ helpers */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const f = E.fmt;
  const ex = id => E.exById(state, id);
  const dShort = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const dLong = t => new Date(t).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const clock = ms => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const kg = n => Math.round(n).toLocaleString('en-GB');
  function unitLabel(e) {
    return { plates: 'kg', barbell: 'kg', dumbbell: 'kg each', stack: 'stack', bodyweight: '+ kg', assist: 'assist' }[e.load] || 'kg';
  }
  function wText(e, w) {
    if (w == null) return '—';
    if (e.load === 'bodyweight') return w > 0 ? `bodyweight + ${f(w)} kg` : 'bodyweight';
    if (e.load === 'stack') return `${f(w)} on the stack`;
    if (e.load === 'assist') return `${f(w)} assistance`;
    if (e.load === 'dumbbell') return `${f(w)} kg each`;
    return `${f(w)} kg`;
  }
  function stepFor(e) {
    if (e.load === 'plates' || e.load === 'barbell' || e.load === 'bodyweight') return 2.5;
    return E.increment(state, e);
  }
  function toast(msg, ms) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), ms || 2600);
  }
  const ICON = {
    swap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4L4 7l3 3M4 7h12M17 20l3-3-3-3M20 17H8"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l10.5-6.5z"/></svg>',
    photo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="4" height="14" rx="1"/><rect x="13.5" y="5" width="4" height="14" rx="1"/></svg>',
    skip: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 5.5v13l9-6.5z"/><rect x="15.5" y="5.5" width="3" height="13" rx="1"/></svg>',
    stop: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
    scan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 9v6M11 9v6M14 9v6M17 9v6"/></svg>',
    camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5.5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="18.5" cy="12" r="1.8"/></svg>'
  };
  const SLOT_NAMES = {
    squat: 'Squat or hack squat', quad2: 'Leg press or split squat', quadIso: 'Leg extension', hinge: 'Hip hinge',
    hamIso: 'Leg curl', glute: 'Glutes', calf: 'Calves', core: 'Core', hPress: 'Chest press', iPress: 'Incline press',
    vPress: 'Shoulder press', chestIso: 'Chest fly', latRaise: 'Lateral raise', triceps: 'Triceps', vPull: 'Pulldown or chin-up',
    hRow: 'Row', row2: 'Second back exercise', rearDelt: 'Rear delts', biceps: 'Biceps', traps: 'Traps'
  };

  /* ------------------------------------------------------------ frame */
  function render() {
    document.querySelectorAll('.tabbar [data-tab]').forEach(b => b.setAttribute('aria-current', b.dataset.tab === ui.tab ? 'page' : 'false'));
    const dot = document.querySelector('.tabbar [data-tab="train"] .dot');
    if (state.active && ui.tab !== 'train') { if (!dot) document.querySelector('.tabbar [data-tab="train"]').insertAdjacentHTML('beforeend', '<span class="dot" aria-hidden="true"></span>'); }
    else if (dot) dot.remove();
    if (ui.tab === 'train') renderTrain();
    else if (ui.tab === 'history') renderHistory();
    else if (ui.tab === 'progress') renderProgress();
    else if (ui.tab === 'stretch') renderStretch();
    else if (ui.tab === 'food') renderFood();
    else renderSetup();
    renderTop();
  }
  function renderTop() {
    const m = $('#topmeta');
    if (state.active && state.active.start) { m.innerHTML = `Session <span class="num" style="font-size:18px">${clock(Date.now() - state.active.start)}</span>`; return; }
    if (ui.tab === 'train' && !state.active) { m.textContent = ''; return; }
    if (ui.tab === 'stretch') {
      if (state.stretchActive && state.stretchActive.start) { m.innerHTML = `Stretch <span class="num" style="font-size:18px">${clock(Date.now() - state.stretchActive.start)}</span>`; return; }
      const w = S.weekStats(state, Date.now()); m.textContent = `${w.count} stretch session${w.count === 1 ? '' : 's'} this week`; return;
    }
    if (ui.tab === 'food') { const ft = F.dayTotals(state, fDay()); m.textContent = `${kc(ft.n.kcal)} of ${kc(F.targets(state).kcal)} kcal`; return; }
    const d = E.dashboard(state, Date.now());
    m.textContent = `${d.weekSessions} of ${d.goal} this week`;
  }
  setInterval(() => { if ((state.active && state.active.start) || (state.stretchActive && state.stretchActive.start)) renderTop(); }, 1000);
  window.addEventListener('scroll', () => $('#top').classList.toggle('scrolled', window.scrollY > 4), { passive: true });

  /* ------------------------------------------------------------ train: builder */
  function renderTrain() {
    if (ui.summary) return renderSummary();
    if (state.active && !ui.dash) return renderSession();
    renderDashboard();
  }

  function weekStrip(d) {
    const today = (new Date().getDay() + 6) % 7;
    const names = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    return `<div class="week" role="img" aria-label="${d.weekSessions} sessions this week">${names.map((n, k) => {
      const done = d.weekDays.includes(k);
      return `<span class="day${done ? ' done' : ''}${k === today ? ' today' : ''}"><i>${done ? ICON.check : ''}</i>${n}</span>`;
    }).join('')}</div>`;
  }

  function previewSession() {
    const key = [ui.minutes, ui.focus, ui.readiness, state.sessions.length, JSON.stringify(state.settings.equipment).length, Object.keys(state.prefs.excluded).length, state.settings.repFocus, new Date().toDateString()].join('|');
    if (!ui.preview || ui.previewKey !== key) {
      ui.preview = E.buildSession(state, { minutes: ui.minutes, focus: ui.focus, readiness: ui.readiness, now: Date.now() });
      ui.previewKey = key;
    }
    return ui.preview;
  }

  function renderDashboard() {
    const now = Date.now();
    const d = E.dashboard(state, now);
    const ms = E.muscleStatus(state, now);
    const opts = [20, 30, 40, 45, 60, 75];
    const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    const volChange = d.lastWeekToDate ? Math.round((d.weekVolume - d.lastWeekToDate) / d.lastWeekToDate * 100) : null;
    let banners = '';
    if (!state.sessions.length) banners += `<div class="banner">Each exercise starts with a calibration: work up to a solid weight and the app takes it from there. First, untick any machines your gym lacks in <button class="linkish" data-tab="setup" style="padding:0">Setup</button>.</div>`;

    let next;
    if (state.active) {
      const a = state.active, doneEx = a.items.filter(it => it.log.some(x => x.done)).length;
      next = `<section class="next"><h3 class="next-title">${esc(E.sessionName(a))} in progress</h3>
        <p class="sub">${doneEx} of ${a.items.length} exercises started${a.start ? ', ' + clock(now - a.start) + ' so far' : ''}.</p>
        <button type="button" class="btn primary block" data-action="resume">Resume session</button></section>`;
    } else {
      const p = previewSession();
      const focuses = [['auto', 'Auto'], ['lower', 'Lower body'], ['upper', 'Upper body'], ['full', 'Full body'], ['push', 'Push'], ['pull', 'Pull']];
      next = `<section class="next">
        <div class="row" style="align-items:baseline"><h3 class="next-title grow">Next: ${esc(E.sessionName(p))}</h3><span class="small">about ${p.estMinutes} min</span></div>
        <p class="why" style="margin-top:4px">${esc(p.focusReason)}</p>
        <p class="lbl" style="margin-top:10px">How long have you got?</p>
        <div class="minutes" role="group" aria-label="Minutes available">
          ${opts.map(m => `<button type="button" data-action="minutes" data-v="${m}" aria-pressed="${ui.minutes === m}">${m}</button>`).join('')}
        </div>
        <div class="seg" role="group" aria-label="Readiness" style="margin:10px 0 12px">
          <button type="button" data-action="readiness" data-v="normal" aria-pressed="${ui.readiness === 'normal'}">Ready to train</button>
          <button type="button" data-action="readiness" data-v="flat" aria-pressed="${ui.readiness === 'flat'}">Flat today</button>
        </div>
        <button type="button" class="btn primary block big" data-action="start-next">Start next session</button>
        <ol class="plan" aria-label="Today's plan">${p.items.map(it => { const e = ex(it.exId); return `<li><span class="grow">${esc(e.name)}${it.superset === 'b' ? ' <span class="small">(superset)</span>' : ''}</span><span class="pt">${it.mode === 'calibrate' ? 'calibration' : `${it.sets} × ${it.lo}–${it.hi}${it.weight ? ' at ' + esc(wShort(e, it.weight)) : ''}`}</span></li>`; }).join('')}</ol>
        <details class="focusbox"${ui.focus !== 'auto' ? ' open' : ''}><summary>Change focus${ui.focus !== 'auto' ? ': ' + esc(focuses.find(x => x[0] === ui.focus)[1].toLowerCase()) : ''}</summary>
          <div class="chips" role="group" aria-label="Focus">${focuses.map(([k, l]) => `<button type="button" class="chip" data-action="focus" data-v="${k}" aria-pressed="${ui.focus === k}">${esc(l)}</button>`).join('')}</div>
        </details>
      </section>`;
    }

    const last = d.last;
    const lastT = last ? (last.totals || E.sessionTotals(state, last)) : null;
    view.innerHTML = `
      <p class="sub" style="margin:14px 0 0">${today}</p>
      ${hipCard(now)}
      <div class="row" style="align-items:baseline;margin-top:2px"><h2 class="grow" style="margin:0">This week</h2><span class="sub"><b class="num" style="font-size:22px;color:var(--ink)">${d.weekSessions}</b> of ${d.goal} sessions</span></div>
      ${weekStrip(d)}
      <div class="tiles">
        <div class="tile"><span>Sets</span><b>${d.weekSets}</b></div>
        <div class="tile"><span>Volume</span><b>${compact(d.weekVolume)}<small> kg</small></b>${volChange != null ? `<em class="${volChange >= 0 ? 'up' : 'down'}">${volChange >= 0 ? '+' : '−'}${Math.abs(volChange)}% on this point last week</em>` : ''}</div>
        <div class="tile"><span>Streak</span><b>${d.streak}<small> wk${d.streak === 1 ? '' : 's'}</small></b><em>at ${d.goal}+ a week</em></div>
      </div>
      ${banners}
      ${next}
      ${stretchCard(now)}
      <div class="duo">
        <div class="panel tight"><p class="lbl">Last session</p>${last ? `<p class="strong">${esc(E.sessionName(last))}</p><p class="small">${dShort(last.end)}${lastT.minutes != null ? ', ' + lastT.minutes + ' min' : ''}, ${lastT.sets} sets</p>` : '<p class="small">None yet</p>'}</div>
        <div class="panel tight"><p class="lbl">Latest best</p>${d.pr && ex(d.pr.exId) ? `<p class="strong">${esc(ex(d.pr.exId).name)}</p><p class="small">${d.pr.kind === 'e1rm' ? f(d.pr.value) + ' kg est. max' : d.pr.value + ' reps'}, ${dShort(d.pr.t)}</p>` : '<p class="small">Appears once you beat an earlier lift</p>'}</div>
      </div>
      <h4>Recovery</h4>
      <div class="panel"><div class="recov">${ms.map(recovRow).join('')}</div>
      <p class="small" style="margin-top:10px">Based on when each muscle group last worked and how many sets it did.</p></div>
      <p class="cloudline" id="cloudline">${cloudLine()}</p>`;
  }
  function wShort(e, w) {
    if (e.load === 'bodyweight') return w > 0 ? `+${f(w)} kg` : 'bodyweight';
    if (e.load === 'stack') return `${f(w)} stack`;
    if (e.load === 'assist') return `${f(w)} assist`;
    if (e.load === 'dumbbell') return `${f(w)} kg each`;
    return `${f(w)} kg`;
  }
  function recovRow(m) {
    const pct = Math.round(m.recovery * 100);
    let when;
    if (m.last == null) when = 'Not trained yet';
    else if (m.recovery >= 0.999) when = 'Ready';
    else { const h = m.readyIn; when = h < 20 ? `Ready in ${Math.max(1, Math.round(h))} h` : `Ready in ${Math.round(h / 24) <= 1 ? 'a day' : Math.round(h / 24) + ' days'}`; }
    return `<span>${m.name}</span><div class="bar" role="img" aria-label="${m.name} ${pct}% recovered"><i class="${pct >= 100 ? 'ready' : ''}" style="width:${pct}%"></i></div><span class="when">${when}</span>`;
  }

  /* ------------------------------------------------------------ train: session */
  function renderSession() {
    const s = state.active;
    const n = s.items.length;
    const rirText = 'Finish each set with one or two reps left in reserve.';
    view.innerHTML = `
      <button type="button" class="back" data-action="to-dash">‹ Dashboard</button>
      <div class="sess-head">
        <h2 style="margin:4px 0 2px">${esc(E.sessionName(s))}${s.deload ? ' (deload)' : ''}</h2>
        <p class="sub">About ${s.estMinutes} minutes, ${n} exercise${n === 1 ? '' : 's'}. ${rirText}</p>
        <p class="why">${esc(s.focusReason)}${s.start ? '' : ' The session clock starts when you tick your first set.'}</p>
      </div>
      <div class="panel" style="padding:12px 14px"><p class="small" style="margin:0;color:var(--ink-2)">Warm-up, ${s.warmup} minutes: easy bike or rower, then a couple of light ramp-up sets on the first exercise.</p></div>
      <div id="items">${s.items.map((it, i) => exBlock(it, i)).join('')}</div>
      <div class="row" style="margin:8px 0 16px"><button type="button" class="btn grow" data-action="add-ex">Add an exercise</button></div>
      <button type="button" class="btn primary block" data-action="finish">Finish and save</button>
      <div class="row" style="justify-content:center;margin-top:8px"><button type="button" class="btn ghost danger" data-action="discard">Discard this session</button></div>`;
  }

  function exBlock(it, i) {
    const e = ex(it.exId);
    if (!e) return '';
    const s = state.active;
    const done = it.log.filter(x => x.done).length;
    const cal = it.mode === 'calibrate';
    const target = cal
      ? `<span class="tag">Calibration</span><b>${it.sets} sets</b>, working up to about <b>${it.lo + 2}</b> reps`
      : `<b>${it.sets} × ${it.lo}–${it.hi}</b> at <b>${esc(wText(e, it.weight))}</b>`;
    let pair = '';
    if (it.superset === 'a') pair = '<div class="pair">Superset: alternate sets with the next exercise, then rest</div>';
    if (it.superset === 'b') pair = '<div class="pair">Superset with the exercise above</div>';
    const last = E.performances(state, e.id).slice(-1)[0];
    const lastText = last ? `Last time, ${dShort(last.date)}: ${lastSets(last.sets)}${last.effort ? ' (last set ' + last.effort + ')' : ''}` : '';
    const pw = it.log.find(x => !x.done && x.w > 0) || it.log.find(x => x.w > 0);
    const plateW = pw ? pw.w : it.weight;
    return `<section class="ex ${it.superset ? 'superset-' + it.superset : ''}" id="ex-${i}">
      ${pair}
      <h3>${esc(e.name)}</h3>
      <p class="eqname">${esc(E.equipmentLabel(e, state.settings))}${e.uni ? ', one side at a time' : ''}</p>
      <div class="pills"><button type="button" class="pill" data-action="howto" data-ex="${e.id}">${ICON.info}How to</button><button type="button" class="pill" data-action="swap" data-i="${i}">${ICON.swap}Swap</button></div>
      <p class="target">${target}</p>
      <p class="why">${esc(it.reason)}</p>
      ${plateDiagram(e, plateW)}
      <div class="set-head"><span></span><span>${unitLabel(e)}</span><span>reps</span><span></span></div>
      <div class="sets">${it.log.map((x, k) => setRow(it, i, x, k, e)).join('')}</div>
      ${done ? effortRow(it, i) : ''}
      ${lastText ? `<p class="last">${esc(lastText)}</p>` : ''}
      <div class="ex-foot"><button type="button" class="linkish" data-action="add-set" data-i="${i}">Add a set</button>${it.log.length > 1 ? `<button type="button" class="linkish" data-action="del-set" data-i="${i}">Remove last set</button>` : ''}</div>
    </section>`;
  }
  function lastSets(sets) {
    const same = sets.every(x => x.w === sets[0].w);
    return same ? `${f(sets[0].w)} × ${sets.map(x => x.r).join(', ')}` : sets.map(x => `${f(x.w)}×${x.r}`).join(', ');
  }
  function setRow(it, i, x, k, e) {
    const tgt = it.target[k] != null ? it.target[k] : it.lo;
    const wph = it.mode === 'calibrate' ? '' : (it.weight != null ? f(it.weight) : '');
    return `<div class="set ${x.done ? 'done' : ''}" data-i="${i}" data-k="${k}">
      <span class="n">${k + 1}</span>
      <div class="stepper"><button type="button" data-action="w-" aria-label="Less weight">−</button><input type="text" inputmode="decimal" data-field="w" value="${x.w != null ? f(x.w) : ''}" placeholder="${wph}" aria-label="Set ${k + 1} weight"><button type="button" data-action="w+" aria-label="More weight">+</button></div>
      <div class="stepper"><button type="button" data-action="r-" aria-label="Fewer reps">−</button><input type="text" inputmode="numeric" data-field="r" value="${x.r != null ? x.r : ''}" placeholder="${tgt}" aria-label="Set ${k + 1} reps"><button type="button" data-action="r+" aria-label="More reps">+</button></div>
      <button type="button" class="tick" data-action="tick" aria-pressed="${x.done}" aria-label="Set ${k + 1} done">${ICON.check}</button>
    </div>`;
  }
  function effortRow(it, i) {
    const v = it.effort;
    return `<div class="effort"><span>Last set felt</span><div class="seg" role="group" aria-label="How hard was the last set">
      ${[['easy', 'Easy', '4+ left'], ['solid', 'Solid', '2–3 left'], ['hard', 'Hard', '0–1 left']].map(([k, l, d]) => `<button type="button" data-action="effort" data-i="${i}" data-v="${k}" aria-pressed="${v === k}" aria-label="${l}, ${d}" style="line-height:1.15;padding:4px 0">${l}<br><span style="font-size:12px;font-weight:400;color:var(--ink-3)">${d}</span></button>`).join('')}
    </div></div>`;
  }

  function plateDiagram(e, total) {
    const pb = E.plateBreakdown(state, e, total);
    if (!pb || !pb.plates.length) return '';
    const H = { 25: 56, 20: 56, 15: 50, 10: 42, 5: 30, 2.5: 24, 1.25: 20 }, Wd = { 25: 10, 20: 9, 15: 8, 10: 7, 5: 6, 2.5: 5, 1.25: 4 };
    const col = { 25: 'var(--p25)', 20: 'var(--p20)', 15: 'var(--p15)', 10: 'var(--p10)', 5: 'var(--p5)', 2.5: 'var(--p25s)', 1.25: 'var(--p125)' };
    let x = 12, rects = '';
    pb.plates.forEach(p => {
      const h = H[p] || 30, w = Wd[p] || 6;
      rects += `<rect x="${x}" y="${30 - h / 2}" width="${w}" height="${h}" rx="2" fill="${col[p] || 'var(--ink-3)'}" stroke="${p === 5 ? 'var(--ink-3)' : 'none'}" stroke-width="1"/>`;
      x += w + 2;
    });
    const width = Math.max(x + 14, 60);
    const svg = `<svg width="${width}" height="60" viewBox="0 0 ${width} 60" aria-hidden="true"><rect x="0" y="22" width="10" height="16" rx="2" fill="var(--sleeve)"/><rect x="10" y="27" width="${width - 10}" height="6" rx="3" fill="var(--sleeve)"/>${rects}</svg>`;
    const words = pb.plates.map(p => f(p)).join(' + ');
    const lead = e.load === 'barbell' ? `Bar ${f(pb.bar)} kg, then each side:` : 'Each side:';
    return `<div class="plates">${svg}<div class="txt">${lead}<br><b>${words}</b>${pb.remainder ? `<br><span class="small">${f(pb.remainder)} kg per side can't be made with your plates</span>` : ''}</div></div>`;
  }

  function rerenderItem(i) {
    const el = document.getElementById('ex-' + i);
    if (!el) return renderSession();
    el.outerHTML = exBlock(state.active.items[i], i);
  }

  /* ------------------------------------------------------------ rest timer */
  let rest = null, audio = null;
  function startRest(seconds, label) {
    rest = { end: Date.now() + seconds * 1000, total: seconds * 1000, label, beeped: false };
    tickRest();
  }
  function tickRest() {
    const bar = $('#restbar');
    if (!rest) { bar.classList.remove('on', 'done'); document.body.classList.remove('resting'); return; }
    const left = rest.end - Date.now();
    bar.classList.add('on'); document.body.classList.add('resting');
    if (left <= 0) {
      bar.classList.add('done');
      $('#resttime').textContent = 'Go';
      $('#restlab').textContent = 'Rest over: next set';
      $('#restprog').style.width = '100%';
      if (!rest.beeped) { rest.beeped = true; beep(); setTimeout(() => { if (rest && rest.end <= Date.now()) { rest = null; tickRest(); } }, 6000); }
      return;
    }
    bar.classList.remove('done');
    $('#resttime').textContent = clock(left);
    $('#restlab').textContent = rest.label;
    $('#restprog').style.width = (100 * (1 - left / rest.total)) + '%';
  }
  setInterval(tickRest, 250);
  function unlockAudio() {
    if (audio || !state.settings.beep) return;
    try {
      audio = new (window.AudioContext || window.webkitAudioContext)();
      // play a silent blip inside this tap so iOS allows sound later
      const o = audio.createOscillator(), g = audio.createGain(); g.gain.value = 0.0001;
      o.connect(g); g.connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.02);
      if (audio.state === 'suspended') audio.resume();
    } catch (e) { audio = null; }
  }
  function beep() {
    if (!audio || !state.settings.beep) return;
    try {
      if (audio.state === 'suspended') audio.resume();
      [0, 0.22].forEach(d => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.frequency.value = 880; o.connect(g); g.connect(audio.destination);
        const t = audio.currentTime + d;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        o.start(t); o.stop(t + 0.18);
      });
    } catch (e) { /* audio unavailable */ }
  }

  /* ------------------------------------------------------------ wake lock */
  let wake = null;
  async function requestWake() {
    if (!(((state.active && state.active.start) || player) && state.settings.keepAwake && 'wakeLock' in navigator) || wake) return;
    try { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } catch (e) { wake = null; }
  }
  function releaseWake() { try { if (wake) wake.release(); } catch (e) { /* ignore */ } wake = null; }
  function releaseWakeIfIdle() { if (!(state.active && state.active.start) && !player) releaseWake(); }

  /* ------------------------------------------------------------ session actions */
  function startSession() {
    if (!state.active.start) { state.active.start = Date.now(); save(); requestWake(); }
  }
  function onTick(i, k) {
    const s = state.active, it = s.items[i], x = it.log[k], e = ex(it.exId);
    unlockAudio();
    if (x.done) { x.done = false; save(); rerenderItem(i); return; }
    // read whatever is in the inputs now
    const row = document.querySelector(`.set[data-i="${i}"][data-k="${k}"]`);
    if (row) {
      const wv = parseFloat(row.querySelector('[data-field="w"]').value.replace(',', '.'));
      const rv = parseInt(row.querySelector('[data-field="r"]').value, 10);
      x.w = isNaN(wv) ? x.w : wv; x.r = isNaN(rv) ? x.r : rv;
    }
    if (x.w == null) {
      if (e.load === 'bodyweight') x.w = 0;
      else if (it.mode !== 'calibrate' && it.weight != null) x.w = it.weight;
      else { toast('Enter the weight for this set first.'); if (row) row.querySelector('[data-field="w"]').focus(); return; }
    }
    if (x.r == null) x.r = it.target[k] != null ? it.target[k] : it.lo;
    x.done = true;
    startSession();
    // calibration: suggest the next step up
    if (it.mode === 'calibrate' && it.log[k + 1] && it.log[k + 1].w == null && !it.log[k + 1].done) {
      const jump = e.load === 'bodyweight' ? 0 : (e.load === 'assist' ? -E.increment(state, e) : E.increment(state, e) * 2);
      it.log[k + 1].w = Math.max(0, E.roundLoad(state, e, x.w + jump, 'nearest'));
    }
    // carry an edited weight forward to later unticked sets
    if (it.mode !== 'calibrate') it.log.slice(k + 1).forEach(n => { if (!n.done && (n.w == null || n.w === it.weight)) n.w = x.w; });
    save();
    rerenderItem(i);
    const rs = it.mode === 'calibrate' ? 90 : (e.kind === 'compound' ? state.settings.restCompound : state.settings.restIsolation);
    if (it.superset === 'a') { rest = null; tickRest(); toast('Now the paired exercise, then rest.'); return; }
    const allDone = it.log.every(n => n.done);
    const next = s.items[i + 1];
    startRest(rs, allDone ? (next ? `Next: ${ex(next.exId).name}` : 'Last exercise done') : `Rest, then set ${k + 2}`);
  }

  let scan = null;   // the running barcode scanner, if any
  function openSheet(html) { stopScan(); $('#sheetbody').innerHTML = html; $('#sheet').classList.add('on'); $('#scrim').classList.add('on'); $('#sheet').scrollTop = 0; }
  function closeSheet() { stopScan(); $('#sheet').classList.remove('on'); $('#scrim').classList.remove('on'); }
  $('#scrim').addEventListener('click', closeSheet);

  function swapSheet(i, showAll) {
    const it = state.active.items[i], e = ex(it.exId);
    const { top, rest } = E.topAlternatives(state, state.active, i, Date.now(), 3);
    const machines = machineIds(e);
    const card = a => {
      const last = E.performances(state, a.id).slice(-1)[0];
      return `<div class="alt"><button type="button" class="alt-main" data-action="swap-to" data-i="${i}" data-ex="${a.id}"><b>${esc(a.name)}</b><span>${esc(E.equipmentLabel(a, state.settings))}</span><span class="small">${last ? 'Last done ' + dShort(last.date) + ': ' + esc(lastSets(last.sets)) : 'New to you: starts with a calibration'}</span></button>
        <button type="button" class="alt-how" data-action="howto" data-ex="${a.id}" data-back="${i}" aria-label="How to do ${esc(a.name)}">${ICON.info}</button></div>`;
    };
    openSheet(`<h3 style="margin-bottom:2px">Swap ${esc(e.name)}</h3><p class="small">Three alternatives that do the same job. Tap one to use it today.</p>
      ${top.length ? top.map(card).join('') : '<p class="sub">No alternatives with your current equipment.</p>'}
      ${rest.length ? (showAll ? `<h4>More options</h4>${rest.slice(0, 15).map(card).join('')}` : `<button type="button" class="linkish" data-action="swap-more" data-i="${i}">Show ${Math.min(rest.length, 15)} more options</button>`) : ''}
      <h4>Or</h4>
      ${machines.length ? `<button type="button" class="opt" data-action="not-at-gym" data-i="${i}"><b>My gym doesn't have this</b><span>Untick it in your equipment and swap now</span></button>` : ''}
      <button type="button" class="opt" data-action="exclude" data-i="${i}"><b>Never suggest this exercise</b><span>You can bring it back in Setup</span></button>
      <button type="button" class="opt" data-action="remove-item" data-i="${i}"><b>Remove from today</b><span>Just for this session</span></button>
      <div style="height:10px"></div><button type="button" class="btn block" data-action="close-sheet">Cancel</button>`);
  }

  function howSheet(exId, backTo) {
    const e = ex(exId); if (!e) return;
    const g = window.Guides.guide(e);
    const muscles = [E.MUSCLE[e.primary].name].concat((e.secondary || []).map(m => E.MUSCLE[m].name.toLowerCase())).join(', ');
    openSheet(`<h3 style="margin-bottom:2px">${esc(e.name)}</h3>
      <p class="small">${esc(E.equipmentLabel(e, state.settings))}. Works: ${esc(muscles)}.</p>
      <ol class="cues">${g.cues.map(c => `<li>${esc(c)}</li>`).join('')}</ol>
      ${g.note ? `<p class="why">${esc(g.note)}</p>` : ''}
      ${g.clip ? `<a class="clip" href="${g.clip.url}" target="_blank" rel="noopener"><span class="clip-play">${ICON.play}</span><span><b>${esc(g.clip.title)}</b><span>${esc(g.clip.channel)}, ${g.clip.year}</span></span></a>
        ${g.clip.note ? `<p class="small" style="margin:6px 0 0">${esc(g.clip.note)}</p>` : ''}` : ''}
      <div class="stack-gap" style="margin-top:12px">
        ${g.clip ? '' : `<a class="btn block" href="${g.video}" target="_blank" rel="noopener">${ICON.play}Watch video guides</a>`}
        ${g.machine ? `<a class="btn block" href="${g.machine}" target="_blank" rel="noopener">${ICON.photo}See photos of the machine</a>` : ''}
      </div>
      ${g.clip ? `<p class="small" style="margin-top:8px"><a href="${g.video}" target="_blank" rel="noopener" style="color:var(--accent)">More videos for “${esc(g.videoLabel)}”</a></p>` : `<p class="small" style="margin-top:8px">This opens a YouTube search for “${esc(g.videoLabel)}”. Pick a clip from a coach or channel you trust.</p>`}
      <div style="height:10px"></div>
      ${backTo != null ? `<button type="button" class="btn block" data-action="swap" data-i="${backTo}">Back to the alternatives</button>` : '<button type="button" class="btn block" data-action="close-sheet">Close</button>'}`);
  }
  function machineIds(e) {
    if (e.custom) return [];
    return [].concat.apply([], e.eq.filter(g => g.length === 1 && /^(w_|hs_|c_)/.test(g[0])).concat(e.eq.filter(g => g.length > 1 && g.every(id => /^w_/.test(id)))));
  }
  function bestReplacement(i) {
    const alts = E.alternatives(state, state.active, i, Date.now());
    return alts[0];
  }

  function addSheet(muscle) {
    muscle = muscle || ex(state.active.items[0] ? state.active.items[0].exId : 'pendulum').primary;
    const list = E.allExercises(state).filter(x => x.primary === muscle && E.isAvailable(x, state.settings) && !state.prefs.excluded[x.id] && !state.active.items.some(it => it.exId === x.id));
    openSheet(`<h3>Add an exercise</h3>
      <div class="chips" style="margin-top:10px">${E.MUSCLES.map(m => `<button type="button" class="chip" data-action="add-muscle" data-v="${m.id}" aria-pressed="${m.id === muscle}">${m.name}</button>`).join('')}</div>
      ${list.length ? list.map(x => `<button type="button" class="opt" data-action="add-to" data-ex="${x.id}"><b>${esc(x.name)}</b><span>${esc(E.equipmentLabel(x, state.settings))}</span></button>`).join('') : '<p class="sub" style="margin-top:12px">Nothing available for this group with your equipment.</p>'}
      <div style="height:10px"></div><button type="button" class="btn block" data-action="close-sheet">Cancel</button>`);
  }

  function finish() {
    const s = state.active;
    const logged = s.items.filter(it => it.log.some(x => x.done));
    if (!logged.length) { toast('Log at least one set, or discard the session.'); return; }
    const empty = s.items.length - logged.length;
    if (empty && !confirm(`${empty} exercise${empty === 1 ? ' has' : 's have'} no sets logged and will be left out. Save the session?`)) return;
    const now = Date.now();
    const fin = E.completeSession(state, s, now);
    fin.updatedAt = fin.end;
    E.commitSession(state, fin);
    ui.summary = fin.id; rest = null; tickRest(); releaseWake();
    save(true); render(); window.scrollTo(0, 0);
  }

  /* ------------------------------------------------------------ summary */
  function renderSummary() {
    const s = state.sessions.find(x => x.id === ui.summary);
    if (!s) { ui.summary = null; return renderTrain(); }
    const t = s.totals || E.sessionTotals(state, s);
    const words = { up: ['up', 'Weight goes up next time'], hold: ['hold', 'Same weight, aim for more reps'], miss: ['miss', 'Repeat the weight and aim for the range'], calibrated: ['cal', 'Calibrated: working weight set'], deload: ['deload', 'Deload done'] };
    view.innerHTML = `<h2>Session saved</h2>
      <p class="sub">${esc(E.sessionName(s))}, ${dLong(s.end)}</p>
      <div class="statline"><div><b>${t.minutes != null ? t.minutes : '—'}</b><span>minutes</span></div><div><b>${t.sets}</b><span>sets</span></div><div><b>${kg(t.volume)}</b><span>kg lifted</span></div></div>
      ${s.prs && s.prs.length ? `<h4>New bests</h4><div class="panel">${s.prs.map(p => `<div class="pr"><span>${esc(ex(p.exId).name)}</span><span class="num">${p.kind === 'e1rm' ? f(p.value) + ' kg est. max' : p.value + ' reps'}</span></div>`).join('')}</div>` : ''}
      <h4>What happens next time</h4>
      <div class="panel">${(s.results || []).map(r => { const w = words[r.outcome] || ['hold', r.outcome]; return `<div class="outcome"><span>${esc(ex(r.exId).name)}</span><span class="badge ${w[0]}">${w[1]}</span></div>`; }).join('')}</div>
      <button type="button" class="btn primary block" data-action="summary-done">Done</button>`;
  }

  /* ------------------------------------------------------------ stretch */
  const S = window.Stretch;
  const SMINS = [10, 15, 20, 30];
  let player = null;   // { i, mode: 'all' | 'one', steps, k, end, paused, left, pip }
  const aboutMin = sec => { const h = Math.max(1, Math.round(sec / 30)) / 2; return `${Math.floor(h) || ''}${h % 1 ? '½' : ''} min`; };

  function previewStretch() {
    const ex = state.prefs.stretchExcluded || {};
    const key = [ui.sMinutes, ui.sSalt, (state.mobility || []).length, Object.keys(ex).filter(k => ex[k]).join(','), new Date().toDateString()].join('|');
    if (!ui.sPreview || ui.sPreviewKey !== key) { ui.sPreview = S.build(state, { minutes: ui.sMinutes, now: Date.now(), salt: ui.sSalt }); ui.sPreviewKey = key; }
    return ui.sPreview;
  }
  const sPlan = () => state.stretchActive || previewStretch();
  function ensureStretch() {
    if (!state.stretchActive) {
      state.stretchActive = JSON.parse(JSON.stringify(previewStretch()));
      state.stretchActive.start = Date.now(); ui.sPreview = null; save(true);
    }
    return state.stretchActive;
  }
  function nextUndone(plan, from) { for (let j = from; j < plan.items.length; j++) if (!plan.items[j].done) return j; for (let j = 0; j < from; j++) if (!plan.items[j].done) return j; return -1; }

  function stretchCard(now) {
    const sa = state.stretchActive, w = S.weekStats(state, now);
    const sub = sa ? `${sa.items.filter(it => it.done).length} of ${sa.items.length} done. Tap to carry on.`
      : `${w.count ? w.count + ' this week' : 'None yet this week'}${w.last ? ', last on ' + dShort(w.last.end) : ''}. 10 to 30 minutes for hips, lower back and core.`;
    return `<button type="button" class="stretchcard" data-tab="stretch"><span class="sc-fig">${S.figure('hip_flexor')}</span>
      <span class="grow"><b>${sa ? 'Stretch in progress' : 'Stretch and mobility'}</b><span class="small">${sub}</span></span><span class="chev" aria-hidden="true">›</span></button>`;
  }

  function renderStretch() {
    if (ui.tab !== 'stretch') return;
    if (ui.sSummary) return renderStretchSummary();
    const active = state.stretchActive, plan = sPlan(), now = Date.now();
    const n = plan.items.length, done = plan.items.filter(it => it.done).length;
    const physio = plan.items.filter(it => S.get(it.exId).physio).length;
    const w = S.weekStats(state, now);
    const nxt = nextUndone(plan, player ? player.i : 0);
    let head;
    if (!active) {
      head = `<section class="next">
        <div class="row" style="align-items:baseline"><h3 class="next-title grow">Today: ${n} exercises</h3><span class="small">about ${plan.estMinutes} min</span></div>
        <p class="why" style="margin-top:4px">Hips, lower back and core${physio ? `, including ${physio} from your physio` : ''}. The mix changes each session.</p>
        <p class="lbl" style="margin-top:10px">How long have you got?</p>
        <div class="minutes four" role="group" aria-label="Minutes available">${SMINS.map(m => `<button type="button" data-action="st-minutes" data-v="${m}" aria-pressed="${ui.sMinutes === m}">${m}</button>`).join('')}</div>
        <button type="button" class="btn primary block big" data-action="st-all">${ICON.play}Start stretch session</button>
        <button type="button" class="linkish" data-action="st-newmix" style="margin-top:4px">Show me a different mix</button>
      </section>`;
    } else {
      head = `<section class="next">
        <h3 class="next-title">Stretch in progress</h3>
        <p class="sub">${done} of ${n} done${active.start ? ', ' + clock(now - active.start) + ' so far' : ''}.</p>
        ${!player && nxt >= 0 ? `<button type="button" class="btn primary block big" data-action="st-all">${ICON.play}${done ? 'Carry on' : 'Start'} with ${esc(S.get(plan.items[nxt].exId).name)}</button>` : ''}
        <div class="row" style="margin-top:10px"><button type="button" class="btn grow" data-action="st-finish">Finish and save</button><button type="button" class="btn ghost danger" data-action="st-discard">Discard</button></div>
      </section>`;
    }
    view.innerHTML = `
      <h2 style="margin:14px 0 0">Stretch</h2>
      ${head}
      ${plan.items.map((it, i) => stCard(it, i)).join('')}
      <p class="small" style="margin:14px 2px">Exercises marked Physio are from your physio's programme, at the doses they set. Stop anything that causes pain and check with your physio. These plans are general guidance, not medical advice.</p>`;
  }

  function stCard(it, i) {
    const x = S.get(it.exId); if (!x) return '';
    const on = player && player.i === i;
    return `<article class="stc${it.done ? ' done' : ''}${on ? ' on' : ''}" id="stc-${i}">
      <button type="button" class="stc-fig" data-action="st-how" data-i="${i}" aria-label="How to do ${esc(x.name)}">${S.figure(x.id)}</button>
      <div class="stc-body">
        <div class="stc-head"><h3>${esc(x.name)}</h3>${x.physio ? '<span class="tag physio">Physio</span>' : ''}</div>
        <p class="stc-dose">${esc(S.doseText(x, it.dose))}</p>
        <p class="small">${esc(x.works)}. About ${aboutMin(S.secs(x, it.dose))}.</p>
      </div>
      ${on ? `<div class="stc-now"><span id="stc-step">${esc(stepLabel(player.steps[player.k]))}</span><div class="stc-prog"><i id="stc-prog"></i></div></div>` : ''}
      <div class="stc-acts">
        <button type="button" class="pill${on ? ' stop' : ''}" data-action="st-play" data-i="${i}">${on ? ICON.stop + 'Stop' : ICON.play + (it.done ? 'Again' : 'Timer')}</button>
        <button type="button" class="pill" data-action="st-how" data-i="${i}">${ICON.info}How to</button>
        ${it.done ? '' : `<button type="button" class="pill" data-action="st-swap" data-i="${i}" aria-label="Swap ${esc(x.name)}">${ICON.swap}Swap</button>`}
      </div>
      <button type="button" class="tick-s" data-action="st-tick" data-i="${i}" aria-pressed="${it.done}" aria-label="${it.done ? 'Mark not done' : 'Mark done'}">${ICON.check}</button>
    </article>`;
  }

  function stepLabel(st) {
    if (!st) return '';
    if (st.kind === 'work') return st.label + (st.of > 1 ? ` · set ${st.set} of ${st.of}` : '');
    return st.label;
  }
  function scrollToCard(i) { const c = document.getElementById('stc-' + i); if (c && ui.tab === 'stretch') c.scrollIntoView({ block: 'center', behavior: 'smooth' }); }

  function startPlayer(i, mode) {
    const plan = ensureStretch();
    const it = plan.items[i]; if (!it) return;
    unlockAudio();
    const steps = S.steps(S.get(it.exId), it.dose);
    player = { i, mode, steps, k: 0, end: Date.now() + steps[0].secs * 1000, paused: false, left: 0, pip: '' };
    requestWake();
    renderStretch(); tickStretch(); setTimeout(() => scrollToCard(i), 30);
  }
  // Move to the next step; returns false when the timer has stopped.
  function advance() {
    const plan = state.stretchActive;
    if (!plan || !plan.items[player.i]) { player = null; return false; }
    player.k++;
    if (player.k < player.steps.length) { player.end += player.steps[player.k].secs * 1000; return true; }
    plan.items[player.i].done = true; save();
    const nxt = player.mode === 'all' ? nextUndone(plan, player.i + 1) : -1;
    if (nxt >= 0) {
      const steps = S.steps(S.get(plan.items[nxt].exId), plan.items[nxt].dose);
      player = { i: nxt, mode: 'all', steps, k: 0, end: player.end + steps[0].secs * 1000, paused: false, left: 0, pip: '' };
      setTimeout(() => scrollToCard(nxt), 60);
      return true;
    }
    player = null; releaseWakeIfIdle();
    if (plan.items.every(it => it.done)) setTimeout(finishStretch, 600);
    else toast('Done. Start the next one when you’re ready.');
    return false;
  }
  function pip() {
    if (!audio || !state.settings.beep) return;
    try {
      if (audio.state === 'suspended') audio.resume();
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
      o.frequency.value = 660; o.connect(g); g.connect(audio.destination);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.15, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      o.start(t); o.stop(t + 0.1);
    } catch (e) { /* audio unavailable */ }
  }
  function tickStretch() {
    const bar = $('#stbar'); if (!bar) return;
    if (!player || !state.stretchActive) { player = player && state.stretchActive ? player : null; bar.classList.remove('on'); document.body.classList.remove('stretching'); return; }
    const now = Date.now();
    if (!player.paused && now >= player.end) {
      let alive = true;
      while (alive && player && now >= player.end) alive = advance();
      beep();
      if (ui.tab === 'stretch') renderStretch();
      if (!player) { tickStretch(); return; }
    }
    const st = player.steps[player.k];
    const left = player.paused ? player.left : player.end - now;
    if (!player.paused && st.kind === 'work') {
      const sec = Math.ceil(left / 1000), tag = player.k + ':' + sec;
      if (sec >= 1 && sec <= 3 && player.pip !== tag) { player.pip = tag; pip(); }
    }
    const x = S.get(state.stretchActive.items[player.i].exId);
    bar.classList.add('on'); document.body.classList.add('stretching');
    bar.dataset.kind = player.paused ? 'paused' : st.kind;
    $('#sttime').textContent = clock(left);
    $('#stname').textContent = x.name;
    $('#stlab').textContent = player.paused ? 'Paused: ' + stepLabel(st) : stepLabel(st);
    $('#stprog').style.width = Math.min(100, 100 * (1 - left / (st.secs * 1000))) + '%';
    $('#stpause').innerHTML = player.paused ? ICON.play : ICON.pause;
    $('#stpause').setAttribute('aria-label', player.paused ? 'Resume' : 'Pause');
    const total = player.steps.reduce((t, s) => t + s.secs, 0) * 1000;
    const before = player.steps.slice(0, player.k).reduce((t, s) => t + s.secs, 0) * 1000;
    const cp = document.getElementById('stc-prog'); if (cp) cp.style.width = Math.min(100, 100 * (before + st.secs * 1000 - left) / total) + '%';
    const cs = document.getElementById('stc-step'); if (cs) cs.textContent = $('#stlab').textContent;
  }
  setInterval(tickStretch, 250);

  function finishStretch() {
    const plan = state.stretchActive; if (!plan) return;
    if (!plan.items.some(it => it.done)) { toast('Do at least one exercise first, or discard the session.'); return; }
    const rec = S.record(plan, Date.now());
    state.mobility = (state.mobility || []).concat([rec]);
    state.stretchActive = null; player = null; releaseWakeIfIdle(); tickStretch();
    ui.sSummary = rec.id; ui.sPreview = null;
    save(true); render(); window.scrollTo(0, 0);
  }
  function renderStretchSummary() {
    const m = (state.mobility || []).find(x => x.id === ui.sSummary);
    if (!m) { ui.sSummary = null; return renderStretch(); }
    const xs = m.items.map(id => S.get(id)).filter(Boolean);
    view.innerHTML = `<h2>Stretch saved</h2>
      <p class="sub">${dLong(m.end)}</p>
      <div class="statline"><div><b>${m.minutes}</b><span>minutes</span></div><div><b>${xs.length}</b><span>exercises</span></div><div><b>${S.weekStats(state, Date.now()).count}</b><span>this week</span></div></div>
      <div class="panel">${xs.map(x => `<div class="pr"><span>${esc(x.name)}</span><span class="small">${esc(S.AREAS[x.area])}${x.physio ? ', physio' : ''}</span></div>`).join('')}</div>
      <p class="small" style="margin:0 2px 12px">Next time the planner leans towards the exercises you didn't do today.</p>
      <button type="button" class="btn primary block" data-action="st-summary-done">Done</button>`;
  }

  function stHowSheet(exId, backTo) {
    const x = S.get(exId); if (!x) return;
    openSheet(`<div class="howfig">${S.figure(x.id)}</div>
      <h3 style="margin-bottom:2px">${esc(x.name)}${x.physio ? ' <span class="tag physio">Physio</span>' : ''}</h3>
      <p class="small">${esc(S.AREAS[x.area])}. Works: ${esc(x.works.charAt(0).toLowerCase() + x.works.slice(1))}.</p>
      <ol class="cues">${x.cues.map(c => `<li>${esc(c)}</li>`).join('')}</ol>
      <p class="why">${esc(x.dose)}</p>
      <a class="clip" href="${x.video.url}" target="_blank" rel="noopener"><span class="clip-play">${ICON.play}</span><span><b>${esc(x.video.title)}</b><span>${esc(x.video.channel)}${x.video.year ? ', ' + x.video.year : ''}</span></span></a>
      <p class="small" style="margin-top:8px"><a href="https://www.youtube.com/results?search_query=${encodeURIComponent(x.name + ' how to')}" target="_blank" rel="noopener" style="color:var(--accent)">More videos for “${esc(x.name)}”</a></p>
      <div style="height:10px"></div>
      ${backTo != null ? `<button type="button" class="btn block" data-action="st-swap" data-i="${backTo}">Back to the alternatives</button>` : '<button type="button" class="btn block" data-action="close-sheet">Close</button>'}`);
  }
  function stSwapSheet(i) {
    const plan = sPlan(); const it = plan.items[i]; if (!it) return;
    const x = S.get(it.exId);
    const alts = S.alternatives(state, plan, i, Date.now());
    openSheet(`<h3 style="margin-bottom:2px">Swap ${esc(x.name)}</h3><p class="small">Alternatives that work the same area where possible. Tap one to use it today.</p>
      ${alts.map(a => `<div class="alt"><button type="button" class="alt-main stalt" data-action="st-swap-to" data-i="${i}" data-ex="${a.id}"><span class="mini">${S.figure(a.id)}</span><span class="grow"><b>${esc(a.name)}</b><span>${esc(S.AREAS[a.area])}: ${esc(S.doseText(a, S.minDose(a)))}</span></span></button>
        <button type="button" class="alt-how" data-action="st-how" data-ex="${a.id}" data-back="${i}" aria-label="How to do ${esc(a.name)}">${ICON.info}</button></div>`).join('')}
      <h4>Or</h4>
      <button type="button" class="opt" data-action="st-exclude" data-i="${i}"><b>Never suggest this exercise</b><span>${x.physio ? 'It’s one of your physio’s. ' : ''}You can bring it back in Setup</span></button>
      <button type="button" class="opt" data-action="st-remove" data-i="${i}"><b>Remove from today</b><span>Just for this session</span></button>
      <div style="height:10px"></div><button type="button" class="btn block" data-action="close-sheet">Cancel</button>`);
  }
  function stHistSheet(id) {
    const m = (state.mobility || []).find(x => x.id === id); if (!m) return;
    const xs = m.items.map(e => S.get(e)).filter(Boolean);
    openSheet(`<h3>Stretch and mobility</h3><p class="small">${dLong(m.end)}, ${m.minutes} min</p>
      <div>${xs.map(x => `<div class="outcome"><span><b>${esc(x.name)}</b><br><span class="small">${esc(S.AREAS[x.area])}${x.physio ? ', from your physio' : ''}</span></span></div>`).join('') || '<p class="sub">No exercises recorded.</p>'}</div>
      <div class="row" style="margin-top:12px"><button type="button" class="btn ghost danger grow" data-action="st-hist-del" data-id="${id}">Delete session</button><button type="button" class="btn grow" data-action="close-sheet">Close</button></div>`);
  }
  function stretchSummaryText(days) {
    const since = Date.now() - days * DAY;
    const list = (state.mobility || []).filter(m => m.end >= since).sort((a, b) => a.end - b.end);
    if (!list.length) return '';
    return `\n\nStretch and mobility sessions (last ${days} days):\n` + list.map(m => `${new Date(m.end).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}: ${m.minutes} min. ${m.items.map(id => (S.get(id) || { name: id }).name).join(', ')}`).join('\n');
  }

  /* ------------------------------------------------------------ history */
  function renderHistory() {
    const list = state.sessions.filter(s => s.end).concat((state.mobility || []).filter(m => m.end).map(m => Object.assign({ stretch: true }, m))).sort((a, b) => b.end - a.end);
    if (!list.length) { view.innerHTML = `<h2>History</h2><div class="empty"><p>No sessions yet.</p><p class="sub">Start one from Home or the Stretch tab. Everything you finish appears here and feeds the next plan.</p><button type="button" class="btn primary" data-tab="train">Go to Home</button></div>`; return; }
    let html = '<h2>History</h2>', month = '';
    list.forEach(s => {
      const m = new Date(s.end).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
      if (m !== month) { html += `<p class="month">${m}</p>`; month = m; }
      if (s.stretch) {
        const d = new Date(s.end), n = (s.items || []).length;
        html += `<button type="button" class="hist st" data-action="st-hist" data-id="${s.id}">
          <span class="d"><b>${d.getDate()}</b><span>${d.toLocaleDateString('en-GB', { weekday: 'short' })}</span></span>
          <span><b>Stretch and mobility</b><br><span class="small">${s.minutes} min, ${n} exercise${n === 1 ? '' : 's'}</span></span>
          <span class="small">Stretch</span></button>`;
        return;
      }
      const t = s.totals || E.sessionTotals(state, s);
      const d = new Date(s.end);
      html += `<button type="button" class="hist" data-action="hist-open" data-id="${s.id}">
        <span class="d"><b>${d.getDate()}</b><span>${d.toLocaleDateString('en-GB', { weekday: 'short' })}</span></span>
        <span><b>${esc(E.sessionName(s))}${s.deload ? ' (deload)' : ''}</b><br><span class="small">${t.minutes != null ? t.minutes + ' min, ' : ''}${t.sets} sets, ${kg(t.volume)} kg</span></span>
        <span class="small">${s.prs && s.prs.length ? s.prs.length + ' best' + (s.prs.length > 1 ? 's' : '') : ''}</span></button>`;
    });
    view.innerHTML = html;
  }
  function histSheet(id, editing) {
    const s = state.sessions.find(x => x.id === id); if (!s) return;
    const body = s.items.map((it, i) => {
      const e = ex(it.exId); if (!e) return '';
      const sets = it.log.filter(x => x.done);
      if (!editing) return `<div class="outcome"><span><b>${esc(e.name)}</b>${it.mode === 'calibrate' ? ' <span class="small">(calibration)</span>' : ''}<br><span class="small">${esc(lastSets(sets.length ? sets : [{ w: 0, r: 0 }]))}${it.effort ? ', last set ' + it.effort : ''}</span></span></div>`;
      return `<div style="margin:12px 0"><b>${esc(e.name)}</b>${it.log.map((x, k) => x.done ? `<div class="row" style="margin-top:6px"><span class="small" style="width:44px">Set ${k + 1}</span><input type="text" inputmode="decimal" data-hfield="w" data-i="${i}" data-k="${k}" value="${f(x.w)}" aria-label="Weight"><input type="text" inputmode="numeric" data-hfield="r" data-i="${i}" data-k="${k}" value="${x.r}" aria-label="Reps"></div>` : '').join('')}</div>`;
    }).join('');
    openSheet(`<h3>${esc(E.sessionName(s))}</h3><p class="small">${dLong(s.end)}</p><div>${body}</div>
      <div style="height:12px"></div>
      ${editing ? `<button type="button" class="btn primary block" data-action="hist-save" data-id="${id}">Save changes</button>` : `<button type="button" class="btn block" data-action="hist-edit" data-id="${id}">Edit sets</button>`}
      <div class="row" style="margin-top:8px"><button type="button" class="btn ghost danger grow" data-action="hist-del" data-id="${id}">Delete session</button><button type="button" class="btn grow" data-action="close-sheet">Close</button></div>`);
  }

  /* ------------------------------------------------------------ hip and lower back */
  const H = window.Hip;
  const hipName = s => E.sessionName(s);
  const one = v => v == null ? '–' : (Math.round(v * 10) / 10).toFixed(1);
  const localInput = t => { const d = new Date(t); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
  function hipCard(now) {
    const c = H.card(state, now, hipName);
    if (!c) return '';
    if (c.kind === 'rate') return `<section class="hipcard"><p class="hip-k">Hip and lower back</p>
      <p class="strong">You trained yesterday: ${esc(c.workout)}.</p><p class="small">How stiff are your hip and lower back this morning?</p>
      <div class="row" style="margin-top:10px"><button type="button" class="btn primary grow" data-action="hip-rate" data-v="1">Rate stiffness</button><button type="button" class="btn" data-action="hip-skip">Not today</button></div></section>`;
    return `<section class="hipcard"><p class="hip-k">Hip and lower back</p>
      <p class="strong">Trained yesterday?</p><p class="small">If you did, rate your hip and lower back stiffness this morning.</p>
      <div class="row" style="margin-top:10px"><button type="button" class="btn primary grow" data-action="hip-rate" data-v="1">Yes</button><button type="button" class="btn grow" data-action="hip-skip">No</button></div>
      <button type="button" class="linkish" data-action="hip-rate" data-v="0">Rested, but rate it anyway</button></section>`;
  }
  // The entry sheet. `id` edits an existing check; `trained` presets the answer for a new one.
  function hipSheet(id, trained) {
    const now = Date.now(), h = id ? (state.hips || []).find(x => x.id === id) : null;
    const t = h ? h.t : now, score = h ? h.score : 3;
    const done = H.trainingDayBefore(state, t, hipName);
    const tr = h ? h.trained : (done.length ? true : trained);
    const activity = h && h.trained ? (done.length ? (h.workout || '').split('; ').slice(1).join('; ') : h.workout) : '';
    const recent = Array.from(new Set(list2(state.hips).filter(x => x.trained && x.workout && !(x.sessionIds || []).length).map(x => x.workout))).slice(0, 4);
    openSheet(`<h3>Hip and lower back</h3><p class="small">How stiff are they? 1 = no stiffness, 10 = severe.</p>
      <div class="hipscore"><b class="num" id="hip-n">${score}</b><span id="hip-w">${hipWord(score)}</span></div>
      <input type="range" min="1" max="10" step="1" value="${score}" id="hip-score" aria-label="Stiffness, 1 to 10">
      <div class="hipscale"><span>1 none</span><span>10 severe</span></div>
      <label class="field"><span>When</span><input type="datetime-local" id="hip-t" value="${localInput(t)}" max="${localInput(now)}"></label>
      <div id="hip-trained">${hipTrainedPart(t, tr, activity, recent)}</div>
      <label class="field"><span>Notes (optional)</span><textarea id="hip-notes" style="min-height:80px" placeholder="e.g. tight getting out of bed, eased after ten minutes">${esc(h ? h.notes : '')}</textarea></label>
      <button type="button" class="btn primary block" data-action="hip-save" data-id="${id || ''}">Save</button>
      <div class="row" style="margin-top:8px">${h ? `<button type="button" class="btn ghost danger grow" data-action="hip-del" data-id="${h.id}">Delete</button>` : ''}<button type="button" class="btn grow" data-action="close-sheet">Cancel</button></div>`);
    const r = $('#hip-score');
    r.addEventListener('input', () => { $('#hip-n').textContent = r.value; $('#hip-w').textContent = hipWord(+r.value); });
    $('#hip-t').addEventListener('change', () => {
      const tt = new Date($('#hip-t').value).getTime(); if (isNaN(tt)) return;
      const cur = $('#hip-trained'), sel = cur.querySelector('[aria-pressed="true"]');
      cur.innerHTML = hipTrainedPart(tt, sel ? sel.dataset.v === '1' : null, ($('#hip-act') || {}).value || '', recent);
    });
  }
  function list2(a) { return (a || []).slice().sort((x, y) => y.t - x.t); }
  function hipWord(n) { return n <= 2 ? 'None or barely any' : n <= 4 ? 'Mild' : n <= 6 ? 'Moderate' : n <= 8 ? 'Marked' : 'Severe'; }
  function hipTrainedPart(t, trained, activity, recent) {
    const done = H.trainingDayBefore(state, t, hipName);
    if (done.length) return `<div class="panel tight" style="margin:6px 0 4px"><p class="lbl">Training the day before</p><p class="strong">${esc(done.map(d => d.text).join(' and '))}</p></div>
      <label class="field"><span>Anything else that day? (optional)</span><input type="text" id="hip-act" value="${esc(activity)}" placeholder="e.g. rugby coaching, a long walk"></label>`;
    return `<p class="lbl" style="margin-top:12px">Trained the day before?</p>
      <div class="seg" role="group" aria-label="Trained the day before"><button type="button" data-action="hip-tr" data-v="1" aria-pressed="${trained === true}">Yes</button><button type="button" data-action="hip-tr" data-v="0" aria-pressed="${trained === false}">No</button></div>
      <label class="field" id="hip-act-f" ${trained === true ? '' : 'hidden'}><span>What did you do?</span><input type="text" id="hip-act" value="${esc(activity)}" placeholder="e.g. rugby training, a run, gym elsewhere"></label>
      ${recent.length ? `<div class="chips" id="hip-recent" ${trained === true ? '' : 'hidden'}>${recent.map(w => `<button type="button" class="chip" data-action="hip-act" data-v="${esc(w)}">${esc(w)}</button>`).join('')}</div>` : ''}`;
  }
  function hipSaveFromSheet(id) {
    const t = new Date($('#hip-t').value).getTime();
    if (isNaN(t)) { toast('Pick a date and time.'); return; }
    if (t > Date.now() + 60000) { toast('That time is in the future.'); return; }
    const sel = document.querySelector('#hip-trained [aria-pressed="true"]');
    const trained = sel ? sel.dataset.v === '1' : null;
    const existing = !id && H.checkOn(state, t);
    if (existing && !confirm(`There is already a check for ${dLong(t)} (score ${existing.score}). Replace it?`)) return;
    H.save(state, { id: id || null, t, score: +$('#hip-score').value, notes: $('#hip-notes').value, trained, activity: ($('#hip-act') || {}).value || '' }, Date.now(), hipName);
    save(true); closeSheet(); render(); toast('Hip check saved.');
  }
  function hipChart(rows, now, days) {
    const W = chartW(), Ht = 200, m = { l: 28, r: 12, t: 12, b: 28 };
    const x1 = H.startOfDay(now) + E.DAY, x0 = hipStart(rows, now, days);
    const X = t => m.l + (t - x0) / ((x1 - x0) || 1) * (W - m.l - m.r), Y = v => Ht - m.b - (v - 0) / 10 * (Ht - m.t - m.b);
    const P = rows.map(r => ({ x: X(r.t), y: Y(r.score), r }));
    charts.hip = { pts: P };
    const gym = (state.sessions || []).filter(s => s.end && s.end >= x0 && s.end < x1);
    const path = P.map((p, i) => (i ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1)).join(' ');
    return `<div class="chart" data-chart="hip"><svg viewBox="0 0 ${W} ${Ht}" role="img" aria-label="Hip and lower back stiffness, ${rows.length} checks">
      ${[0, 2, 4, 6, 8, 10].map(v => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--grid)"/><text x="${m.l - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="var(--muted)">${v}</text>`).join('')}
      ${gym.map(s => `<rect x="${(X(H.startOfDay(s.end)) ).toFixed(1)}" y="${Ht - m.b + 4}" width="${Math.max(2, X(H.startOfDay(s.end) + E.DAY) - X(H.startOfDay(s.end)) - 1).toFixed(1)}" height="5" rx="1.5" fill="var(--series-2)"/>`).join('')}
      <text x="${m.l}" y="${Ht - 4}" font-size="11" fill="var(--muted)">${dShort(x0)}</text><text x="${W - m.r}" y="${Ht - 4}" font-size="11" fill="var(--muted)" text-anchor="end">${dShort(now)}</text>
      ${P.length > 1 ? `<path d="${path}" fill="none" stroke="var(--series)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" opacity=".55"/>` : ''}
      ${P.map(p => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5" fill="${p.r.trained === true ? 'var(--series)' : 'var(--surface)'}" stroke="var(--series)" stroke-width="2"/>`).join('')}
    </svg><div class="tip"></div></div>
    <div class="legend"><span><i style="background:var(--series);border-radius:50%"></i>Trained the day before</span><span><i style="background:var(--surface);border:2px solid var(--series);border-radius:50%"></i>Rest day before</span><span><i style="background:var(--series-2)"></i>Rebuild gym session</span></div>`;
  }
  // Chart start: the period's first day, but no earlier than just before the first check, so a short history isn't squashed.
  function hipStart(rows, now, days) {
    const first = rows.length ? H.addDays(rows[0].t, -1) : H.addDays(now, -29);
    return days ? Math.max(H.addDays(now, -(days - 1)), first) : first;
  }
  function hipSection(now) {
    const days = ui.hipDays || 30;
    const rows = H.inRange(state, days === 'all' ? 0 : days, now), st = H.stats(rows), last = H.list(state).slice(-1)[0];
    return `<section class="panel"><div class="row" style="align-items:baseline"><h4 class="grow" style="margin:0">Hip and lower back</h4><button type="button" class="linkish" data-action="hip-rate" data-v="">Add a check</button></div>
      ${!H.list(state).length ? `<p class="sub" style="margin-top:8px">No checks yet. Each morning after training, Home asks how stiff your hip and lower back are, so you can see how training affects them.</p>` : `
      <div class="seg" role="group" aria-label="Period" style="margin:10px 0">${[[30, '30 days'], [90, '90 days'], ['all', 'All']].map(([v, l]) => `<button type="button" data-action="hip-days" data-v="${v}" aria-pressed="${String(days) === String(v)}">${l}</button>`).join('')}</div>
      <div class="statline"><div><b>${one(st.average)}</b><span>average</span></div><div><b>${one(st.afterTraining)}</b><span>after training</span></div><div><b>${one(st.afterRest)}</b><span>after rest</span></div></div>
      ${rows.length ? hipChart(rows, now, days === 'all' ? 0 : days) : '<p class="small">No checks in this period.</p>'}
      ${last ? `<p class="small" style="margin-top:8px">Latest: ${last.score} on ${dShort(last.t)}.</p>` : ''}
      <div class="row wrap" style="margin-top:10px"><button type="button" class="btn sm grow" data-action="hip-list">All checks</button><button type="button" class="btn sm grow" data-action="hip-report">GP report</button><button type="button" class="btn sm grow" data-action="hip-csv">CSV file</button></div>`}
    </section>`;
  }
  function hipListSheet() {
    const rows = list2(state.hips);
    openSheet(`<h3>Hip and lower back checks</h3><p class="small">Tap one to change or delete it.</p>
      ${rows.map(r => `<button type="button" class="opt" data-action="hip-edit" data-id="${r.id}"><b><span class="num">${r.score}</span> · ${dLong(r.t)}</b><span>${r.trained === true ? 'Trained the day before' + (r.workout ? ': ' + esc(r.workout) : '') : r.trained === false ? 'Rest day before' : 'Training not recorded'}${r.notes ? ' · ' + esc(r.notes) : ''}</span></button>`).join('') || '<p class="sub">No checks yet.</p>'}
      <div style="height:12px"></div><button type="button" class="btn block" data-action="close-sheet">Close</button>`);
  }
  async function hipCSV() {
    const rows = H.list(state);
    const name = `hip-and-lower-back-${new Date().toISOString().slice(0, 10)}.csv`;
    await shareFile(H.csv(rows), name, 'text/csv', 'Hip and lower back checks');
  }
  async function shareFile(text, name, type, title) {
    try {
      const file = new File([text], name, { type });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  // A plain, printable page over the app. Print gives "Save to Files" as a PDF on the iPhone.
  function hipReport(days) {
    ui.reportDays = days || ui.reportDays || 90;
    const now = Date.now(), d = ui.reportDays === 'all' ? 0 : ui.reportDays;
    const rows = H.inRange(state, d, now), st = H.stats(rows);
    const range = rows.length ? `${dLong(rows[0].t)} to ${dLong(rows[rows.length - 1].t)}` : 'No checks in this period';
    const W = 520, Ht = 190, m = { l: 26, r: 8, t: 10, b: 22 };
    const x1 = H.startOfDay(now) + E.DAY, x0 = hipStart(rows, now, d);
    const X = t => m.l + (t - x0) / ((x1 - x0) || 1) * (W - m.l - m.r), Y = v => Ht - m.b - v / 10 * (Ht - m.t - m.b);
    const svg = `<svg viewBox="0 0 ${W} ${Ht}" class="rep-chart">${[0, 2, 4, 6, 8, 10].map(v => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#ddd"/><text x="${m.l - 5}" y="${Y(v) + 4}" text-anchor="end" font-size="10" fill="#666">${v}</text>`).join('')}
      <text x="${m.l}" y="${Ht - 4}" font-size="10" fill="#666">${dShort(x0)}</text><text x="${W - m.r}" y="${Ht - 4}" font-size="10" fill="#666" text-anchor="end">${dShort(now)}</text>
      ${rows.length > 1 ? `<path d="${rows.map((r, i) => (i ? 'L' : 'M') + X(r.t).toFixed(1) + ' ' + Y(r.score).toFixed(1)).join(' ')}" fill="none" stroke="#1B2A04" stroke-width="1.5" opacity=".5"/>` : ''}
      ${rows.map(r => `<circle cx="${X(r.t).toFixed(1)}" cy="${Y(r.score).toFixed(1)}" r="4" fill="${r.trained === true ? '#1B2A04' : '#fff'}" stroke="#1B2A04" stroke-width="1.5"/>`).join('')}</svg>`;
    let el = document.getElementById('report');
    if (!el) { el = document.createElement('div'); el.id = 'report'; document.body.appendChild(el); }
    el.innerHTML = `<div class="rep-bar noprint"><button type="button" class="btn" data-action="report-close">Close</button><button type="button" class="btn primary" data-action="report-print">Print or save as PDF</button></div>
      <div class="seg noprint" style="margin:0 0 16px">${[[30, '30 days'], [90, '90 days'], [365, 'A year'], ['all', 'All']].map(([v, l]) => `<button type="button" data-action="report-days" data-v="${v}" aria-pressed="${String(ui.reportDays) === String(v)}">${l}</button>`).join('')}</div>
      <h1>Hip and lower back stiffness</h1>
      <p>Morning stiffness in the hip and lower back, scored 1 (none) to 10 (severe). ${range}.</p>
      <table class="rep-stats"><tr><td>Checks</td><td>${st.count}</td><td>Average</td><td>${one(st.average)}</td></tr><tr><td>After a training day</td><td>${one(st.afterTraining)}</td><td>After a rest day</td><td>${one(st.afterRest)}</td></tr></table>
      ${rows.length ? svg + '<p class="rep-key">Filled points: trained the day before. Open points: rest day before.</p>' : ''}
      <table class="rep-table"><thead><tr><th>Date</th><th>Score</th><th>Training the day before</th><th>Notes</th></tr></thead><tbody>
      ${rows.slice().reverse().map(r => `<tr><td>${new Date(r.t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}<br><small>${new Date(r.t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</small></td><td><b>${r.score}</b></td><td>${r.trained === true ? esc(r.workout || 'Yes') : r.trained === false ? 'Rest' : ''}</td><td>${esc(r.notes || '')}</td></tr>`).join('')}
      </tbody></table>
      <p class="rep-foot">Made with Rebuild on ${dLong(now)}. Self-recorded scores, not a clinical assessment.</p>`;
    document.body.classList.add('reporting'); window.scrollTo(0, 0);
  }
  function closeReport() { document.body.classList.remove('reporting'); const el = document.getElementById('report'); if (el) el.remove(); render(); }

  /* ------------------------------------------------------------ food */
  const F = window.Food;
  F.ensure(state);
  const kc = v => Math.round(v || 0).toLocaleString('en-GB');
  const gr = v => F.g(v);
  const fDay = () => ui.fday && ui.fday <= F.dayKey(Date.now()) ? ui.fday : F.dayKey(Date.now());
  function dayTitle(k) {
    const today = F.dayKey(Date.now());
    if (k === today) return 'Today';
    if (k === F.addDaysKey(today, -1)) return 'Yesterday';
    return new Date(F.keyToTime(k)).toLocaleDateString('en-GB', { weekday: 'long' });
  }
  function ring(v, target, label, unit, kind) {
    const r = 30, c = 2 * Math.PI * r, frac = target > 0 ? v / target : 0;
    const over = kind === 'cap' && frac > 1.02;
    const col = over ? 'var(--warn)' : 'var(--accent)';
    return `<div class="ring" role="img" aria-label="${label}: ${kc(v)} of ${kc(target)} ${unit}">
      <div class="rw"><svg viewBox="0 0 76 76"><circle cx="38" cy="38" r="${r}" fill="none" stroke="var(--sunk)" stroke-width="8"/>
      <circle cx="38" cy="38" r="${r}" fill="none" stroke="${col}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(Math.min(1, frac) * c).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 38 38)"/>
      ${frac > 1 ? `<circle cx="38" cy="38" r="${r}" fill="none" stroke="${over ? 'var(--bad)' : '#E4FF9A'}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(Math.min(1, frac - 1) * c).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 38 38)"/>` : ''}</svg>
      <b class="num">${unit === 'kcal' ? kc(v) : gr(v)}</b></div><span>${label}</span><em>of ${kc(target)}${unit === 'kcal' ? '' : ' g'}</em></div>`;
  }
  function bar(label, v, target, kind, unit) {
    const frac = target > 0 ? v / target : 0, bad = kind === 'cap' && frac > 1.02, good = kind === 'min' && frac >= 1;
    return `<div class="fbar"><span>${label}</span><div class="bar"><i class="${bad ? 'over' : good ? 'met' : ''}" style="width:${Math.min(100, frac * 100).toFixed(1)}%"></i></div>
      <span class="v"><b>${unit === 'L' ? F.fmtNum(v) : gr(v)}</b> ${kind === 'cap' ? 'of ≤' : kind === 'min' && unit !== 'L' ? 'of ≥' : 'of '}${unit === 'L' ? F.fmtNum(target) + ' L' : kc(target) + (unit ? ' ' + unit : '')}</span></div>`;
  }
  function entryLine(e) {
    const amt = e.kind === 'quick' ? (e.amount ? `${gr(e.amount)} g` : 'Quick add') : e.kind === 'alcohol' ? `${kc(e.ml)} ml, ${F.fmtNum(e.units)} units` :
      (e.servings && Math.abs(e.servings - Math.round(e.servings * 4) / 4) < 0.01 && e.servings !== 0 ? `${F.fmtNum(e.servings)} serving${e.servings === 1 ? '' : 's'}, ` : '') + `${gr(e.amount)} ${e.unit}`;
    return `<button type="button" class="fentry" data-action="f-entry" data-id="${e.id}"><span class="grow"><b>${esc(e.name)}</b>${e.missing ? ' <span class="tag">values missing</span>' : ''}<br><span class="small">${e.brand ? esc(e.brand) + ' · ' : ''}${amt}</span></span>
      <span class="fk"><b class="num">${kc(e.n.kcal)}</b><span>${e.kind === 'alcohol' ? F.fmtNum(e.units) + ' units' : 'P ' + gr(e.n.protein)}</span></span></button>`;
  }
  function renderFood() {
    const now = Date.now(), k = fDay(), today = F.dayKey(now), tg = F.targets(state);
    const es = F.entriesOn(state, k), t = F.totals(es), wk = F.weekUnits(state, k);
    const meals = F.MEALS.map(([m, name]) => {
      const list = es.filter(e => e.meal === m && e.kind !== 'water'), mt = F.totals(list);
      const prev = !list.length && F.previousMeal(state, k, m);
      return `<section class="fmeal"><div class="fmeal-h"><h3>${name}</h3><span class="small">${list.length ? kc(mt.n.kcal) + ' kcal · P ' + gr(mt.n.protein) + ' g' : ''}</span>
        ${list.length ? `<button type="button" class="icon-btn" data-action="f-mealmenu" data-v="${m}" aria-label="${name} options">${ICON.more}</button>` : ''}
        <button type="button" class="pill addp" data-action="f-add" data-v="${m}">${ICON.plus}Add</button></div>
        ${list.map(entryLine).join('')}
        ${prev ? `<button type="button" class="linkish" data-action="f-repeat" data-v="${m}" data-k="${prev.k}">Repeat ${prev.k === F.addDaysKey(k, -1) ? (k === today ? "yesterday's" : 'the day before\'s') : esc(new Date(F.keyToTime(prev.k)).toLocaleDateString('en-GB', { weekday: 'long' })) + "'s"} ${name.toLowerCase()} (${prev.entries.length} item${prev.entries.length === 1 ? '' : 's'}, ${kc(F.totals(prev.entries).n.kcal)} kcal)</button>` : ''}
      </section>`;
    }).join('');
    const waterL = t.water / 1000, tgL = tg.waterMl / 1000;
    const lastWater = es.filter(e => e.kind === 'water').slice(-1)[0];
    view.innerHTML = `
      <div class="dayhead"><button type="button" class="icon-btn" data-action="f-day" data-v="-1" aria-label="Previous day">‹</button>
        <button type="button" class="dayname" data-action="f-pickday"><b>${dayTitle(k)}</b><span>${new Date(F.keyToTime(k)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: k.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric' })}</span></button>
        <button type="button" class="icon-btn" data-action="f-day" data-v="1" aria-label="Next day" ${k >= today ? 'disabled' : ''}>›</button></div>
      <section class="panel frings">
        <div class="rings">${ring(t.n.kcal, tg.kcal, 'Calories', 'kcal', 'cap')}${ring(t.n.protein, tg.protein, 'Protein', 'g', 'min')}${ring(t.n.carbs, tg.carbs, 'Carbs', 'g', 'cap')}${ring(t.n.fat, tg.fat, 'Fat', 'g', 'cap')}</div>
        <p class="small fleft">${t.n.kcal <= tg.kcal ? `${kc(tg.kcal - t.n.kcal)} kcal left` : `${kc(t.n.kcal - tg.kcal)} kcal over`}${t.n.protein < tg.protein ? ` · ${gr(tg.protein - t.n.protein)} g protein to go` : ' · protein target met'}</p>
        ${bar('Saturated fat', t.n.sat, tg.sat, 'cap', 'g')}${bar('Fibre', t.n.fibre, tg.fibre, 'min', 'g')}${bar('Sugars', t.n.sugars, tg.sugars, 'cap', 'g')}${bar('Salt', t.n.salt, tg.salt, 'cap', 'g')}
        ${t.missing ? '<p class="small" style="margin:8px 0 0">Some entries are missing values, so these totals may be low.</p>' : ''}
        ${k === F.dayKey(Date.now()) ? '<button type="button" class="btn block" data-action="ai-suggest" style="margin-top:12px">What should I eat?</button>' : ''}
      </section>
      <section class="panel fwater">
        ${bar('Water', waterL, tgL, 'min', 'L')}
        <div class="row" style="margin-top:8px"><button type="button" class="btn sm grow" data-action="f-water" data-v="250">+250 ml</button><button type="button" class="btn sm grow" data-action="f-water" data-v="500">+500 ml</button><button type="button" class="btn sm grow" data-action="f-water" data-v="custom">Other</button>${lastWater ? `<button type="button" class="btn sm" data-action="f-water-undo" data-id="${lastWater.id}" aria-label="Undo last water">Undo</button>` : ''}</div>
        <div style="margin-top:12px">${bar('Alcohol this week', wk, tg.unitsWeek, 'cap', 'units')}</div>
        <p class="small" style="margin:4px 0 0">${t.units ? F.fmtNum(t.units) + ' units on this day. ' : ''}The UK guideline is no more than 14 units a week, spread over three or more days.</p>
      </section>
      ${meals}
      ${foodTrends(k, now)}
      <p class="small" style="margin:14px 2px">Targets are estimates, not medical advice. Change them in <button type="button" class="linkish" data-tab="setup" style="padding:0">Setup</button>.</p>`;
  }
  function foodTrends(k, now) {
    const tg = F.targets(state), s = F.series(state, k, 14), a7 = F.averages(state, k, 7);
    if (!s.some(d => d.logged)) return '';
    const W = chartW(), Ht = 150, m = { l: 34, r: 8, t: 10, b: 22 }, n = s.length, band = (W - m.l - m.r) / n;
    const max = Math.max(tg.kcal * 1.2, ...s.map(d => d.n.kcal)), Y = v => Ht - m.b - v / max * (Ht - m.t - m.b);
    charts.fkcal = { cols: s.map((d, i) => ({ d, x: m.l + band * i + band / 2, y: Y(d.n.kcal) })), band, m };
    const svg = `<div class="chart" data-chart="fkcal"><svg viewBox="0 0 ${W} ${Ht}" role="img" aria-label="Calories, last 14 days">
      ${[0, tg.kcal].map(v => `<text x="${m.l - 5}" y="${Y(v) + 4}" text-anchor="end" font-size="10" fill="var(--muted)">${v ? compact(v) : 0}</text>`).join('')}
      <line x1="${m.l}" x2="${W - m.r}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--axis)"/>
      ${s.map((d, i) => d.logged ? `<rect x="${(m.l + band * i + band * 0.18).toFixed(1)}" y="${Y(d.n.kcal).toFixed(1)}" width="${(band * 0.64).toFixed(1)}" height="${(Y(0) - Y(d.n.kcal)).toFixed(1)}" rx="3" fill="${d.k === k ? 'var(--accent)' : 'var(--series-2)'}" opacity="${d.k === k ? 1 : .75}"/>` : '').join('')}
      <line x1="${m.l}" x2="${W - m.r}" y1="${Y(tg.kcal)}" y2="${Y(tg.kcal)}" stroke="var(--ink)" stroke-dasharray="4 3" opacity=".6"/>
      <text x="${m.l}" y="${Ht - 5}" font-size="10" fill="var(--muted)">${dShort(s[0].t)}</text><text x="${W - m.r}" y="${Ht - 5}" font-size="10" fill="var(--muted)" text-anchor="end">${dShort(s[n - 1].t)}</text>
    </svg><div class="tip"></div></div>`;
    const row = (lab, v, t2, unit, kind) => `<tr><td>${lab}</td><td class="n"><b>${unit === 'kcal' ? kc(v) : gr(v)}</b></td><td class="n small">${kind === 'cap' ? '≤ ' : kind === 'min' ? '≥ ' : ''}${kc(t2)}${unit === 'kcal' ? '' : ' ' + unit}</td></tr>`;
    return `<h4>Last 14 days</h4><section class="panel">${svg}<p class="small" style="margin:6px 0 10px">Calories each day; the dashed line is your target.</p>
      ${a7 ? `<p class="lbl">Daily average over the last 7 days (${a7.days} day${a7.days === 1 ? '' : 's'} logged)</p><table class="data"><tr><th></th><th class="n">Average</th><th class="n">Target</th></tr>
        ${row('Calories', a7.n.kcal, tg.kcal, 'kcal')}${row('Protein', a7.n.protein, tg.protein, 'g', 'min')}${row('Carbs', a7.n.carbs, tg.carbs, 'g')}${row('Fat', a7.n.fat, tg.fat, 'g')}${row('Saturated fat', a7.n.sat, tg.sat, 'g', 'cap')}${row('Fibre', a7.n.fibre, tg.fibre, 'g', 'min')}${row('Sugars', a7.n.sugars, tg.sugars, 'g', 'cap')}${row('Salt', a7.n.salt, tg.salt, 'g', 'cap')}
        <tr><td>Water</td><td class="n"><b>${F.fmtNum(a7.water / 1000)}</b></td><td class="n small">${F.fmtNum(tg.waterMl / 1000)} L</td></tr></table>` : ''}
      <div class="row" style="margin-top:10px"><button type="button" class="btn sm grow" data-action="f-csv">Food diary as CSV</button></div></section>`;
  }

  /* food: adding */
  function foodRow(fd) {
    const p = fd.per100 || {}, sv = fd.serving;
    const per = sv ? `${kc((p.kcal || 0) * sv.size / 100)} kcal per ${esc(sv.label || 'serving')} (${F.fmtNum(sv.size)} ${fd.liquid ? 'ml' : 'g'})` : `${kc(p.kcal)} kcal per 100 ${fd.liquid ? 'ml' : 'g'}`;
    return `<div class="frow"><button type="button" class="frow-main" data-action="f-pick" data-id="${fd.id}"><b>${esc(fd.name)}</b><span>${fd.brand ? esc(fd.brand) + ' · ' : ''}${per}</span></button>
      <button type="button" class="star" data-action="f-fav" data-id="${fd.id}" aria-pressed="${!!fd.fav}" aria-label="${fd.fav ? 'Remove from favourites' : 'Add to favourites'}">${fd.fav ? '★' : '☆'}</button></div>`;
  }
  function addSheetResults(q) {
    const el = $('#f-results'); if (!el) return;
    const k = fDay();
    if (q.trim()) {
      const hits = F.search(state, q, 40), meals = state.food.meals.filter(m => F.norm(m.name).includes(F.norm(q)));
      el.innerHTML = (meals.length ? `<p class="lbl">Saved meals</p>${meals.map(mealRow).join('')}` : '') +
        (hits.length ? `<p class="lbl">Your foods</p>${hits.map(foodRow).join('')}` : `<p class="sub" style="margin:12px 0 4px">None of your foods match “${esc(q)}”.</p>`) +
        `<button type="button" class="btn block" data-action="f-offsearch" style="margin-top:10px">Search Open Food Facts for “${esc(q.trim())}”</button>`;
      return;
    }
    const favs = state.food.foods.filter(fd => fd.fav && !fd.hidden).sort((a, b) => F.norm(a.name) < F.norm(b.name) ? -1 : 1);
    const recent = F.recentEntries(state, k, 15).map(e => state.food.foods.find(fd => fd.id === e.foodId)).filter(fd => fd && !fd.fav && !fd.hidden);
    const often = F.search(state, '', 30).filter(fd => !fd.fav && !recent.includes(fd)).slice(0, 10);
    el.innerHTML = (state.food.meals.length ? `<p class="lbl">Saved meals</p>${state.food.meals.map(mealRow).join('')}` : '') +
      (favs.length ? `<p class="lbl">Favourites</p>${favs.map(foodRow).join('')}` : '') +
      (recent.length ? `<p class="lbl">Recent</p>${recent.map(foodRow).join('')}` : '') +
      (often.length ? `<p class="lbl">Your other foods</p>${often.map(foodRow).join('')}` : '') +
      (!state.food.foods.length ? '<p class="sub" style="margin:12px 0">Foods you add are saved here, so next time it is one tap. Scan a barcode, search by name above (then Open Food Facts), add a New food from the label, or Quick add if you only know the calories.</p>' : '');
  }
  function mealRow(m) {
    const n = F.mealNutrients(state, m);
    return `<div class="frow"><button type="button" class="frow-main" data-action="f-logmeal" data-id="${m.id}"><b>${esc(m.name)}</b><span>${m.items.length} item${m.items.length === 1 ? '' : 's'} · ${kc(n.kcal)} kcal · P ${gr(n.protein)} g</span></button>
      <button type="button" class="star" data-action="f-delmeal" data-id="${m.id}" aria-label="Delete saved meal ${esc(m.name)}">×</button></div>`;
  }
  function mealChips(cur) {
    return `<div class="chips" role="group" aria-label="Meal">${F.MEALS.map(([m, n]) => `<button type="button" class="chip" data-action="f-meal" data-v="${m}" aria-pressed="${m === cur}">${n}</button>`).join('')}</div>`;
  }
  const pickedMeal = () => { const b = document.querySelector('#sheetbody [data-action="f-meal"][aria-pressed="true"]'); return b ? b.dataset.v : ui.fmeal; };
  function addSheet(meal) {
    ui.fmeal = meal || F.guessMeal(Date.now());
    openSheet(`<h3>Add food</h3>${mealChips(ui.fmeal)}
      <div class="fsearch"><input type="search" id="f-q" placeholder="Search foods" autocomplete="off" enterkeyhint="search"><button type="button" class="btn primary" data-action="f-scan">${ICON.scan}Scan</button></div>
      <div class="fquick"><button type="button" class="pill" data-action="f-new">New food</button><button type="button" class="pill" data-action="f-quick">Quick add</button><button type="button" class="pill" data-action="f-drink">Alcohol</button><button type="button" class="pill" data-action="ai-photo">${ICON.camera}Photo</button></div>
      <div id="f-results"></div><div id="f-off"></div>
      <div style="height:10px"></div><button type="button" class="btn block" data-action="close-sheet">Done</button>`);
    addSheetResults('');
    const q = $('#f-q');
    q.addEventListener('input', () => { addSheetResults(q.value); $('#f-off').innerHTML = ''; ui.offTok = (ui.offTok || 0) + 1; });
    q.addEventListener('keydown', e => { if (e.key === 'Enter' && q.value.trim()) { e.preventDefault(); q.blur(); offSearch(q.value.trim(), false); } });
  }
  function amountSheet(id, entryId) {
    const fd = state.food.foods.find(x => x.id === id); if (!fd) return;
    const editing = entryId ? F.findEntry(state, entryId) : null;
    const unit = fd.liquid ? 'ml' : 'g', sv = fd.serving;
    const start = editing ? editing.e.amount : sv ? sv.size : 100;
    openSheet(`<h3>${esc(fd.name)}</h3><p class="small">${fd.brand ? esc(fd.brand) + ' · ' : ''}${kc((fd.per100 || {}).kcal)} kcal per 100 ${unit}</p>
      ${editing ? '' : mealChips(ui.fmeal)}
      <div class="amt"><label class="field grow" style="margin:0"><span>Amount</span><input type="text" inputmode="decimal" id="f-amt" value="${F.fmtNum(start)}"></label><span class="amt-u">${unit}</span></div>
      ${sv ? `<div class="chips" style="margin-top:8px">${[0.5, 1, 1.5, 2, 3].map(c => `<button type="button" class="chip" data-action="f-serv" data-v="${c * sv.size}">${c === 0.5 ? '½' : c === 1.5 ? '1½' : c} × ${esc(sv.label || 'serving')}</button>`).join('')}</div>`
        : `<div class="chips" style="margin-top:8px">${[50, 100, 150, 200, 250].map(v => `<button type="button" class="chip" data-action="f-serv" data-v="${v}">${v} ${unit}</button>`).join('')}</div>`}
      <div id="f-prev" class="fprev"></div>
      ${F.oddCalories(fd.per100) != null ? `<p class="banner warn">The calories don't match the protein, carbs and fat, which add up to about ${kc(F.oddCalories(fd.per100))} kcal per 100 ${unit}. Check the pack and use Edit food to fix it.</p>` : ''}
      ${fd.source === 'off' ? `<p class="small" style="margin-top:8px">Values from Open Food Facts, which volunteers enter. Worth a glance against the pack; Edit food to correct them.</p>` : ''}
      ${!F.complete(fd.per100) ? `<p class="banner warn">This food is missing some values, so they count as zero. <button type="button" class="linkish" data-action="f-editfood" data-id="${fd.id}" style="padding:0">Fill them in</button></p>` : ''}
      <button type="button" class="btn primary block" data-action="${editing ? 'f-saveentry' : 'f-log'}" data-id="${editing ? entryId : fd.id}">${editing ? 'Save' : 'Add to diary'}</button>
      <div class="row" style="margin-top:8px"><button type="button" class="btn grow" data-action="f-fav" data-id="${fd.id}">${fd.fav ? '★ Favourite' : '☆ Favourite'}</button><button type="button" class="btn grow" data-action="f-editfood" data-id="${fd.id}">Edit food</button></div>
      ${editing ? entryFooter(editing) : `<button type="button" class="btn ghost block" data-action="f-add" data-v="${ui.fmeal}">Back</button>`}`);
    const known = k2 => fd.per100 && fd.per100[k2] != null;
    const a = $('#f-amt'), upd = () => {
      const amt = +String(a.value).replace(',', '.') || 0, n = F.forAmount(fd, amt);
      $('#f-prev').innerHTML = `<div><b class="num">${kc(n.kcal)}</b><span>kcal</span></div><div><b class="num">${gr(n.protein)}</b><span>protein</span></div><div><b class="num">${gr(n.carbs)}</b><span>carbs</span></div><div><b class="num">${gr(n.fat)}</b><span>fat</span></div>
        <p class="small" style="grid-column:1/-1;margin:6px 0 0">Saturated fat ${known('sat') ? gr(n.sat) + ' g' : 'not known'} · fibre ${known('fibre') ? gr(n.fibre) + ' g' : 'not known'} · sugars ${known('sugars') ? gr(n.sugars) + ' g' : 'not known'} · salt ${known('salt') ? F.fmtNum(Math.round(n.salt * 100) / 100) + ' g' : 'not known'}${sv ? ` · ${F.fmtNum(amt / sv.size)} × ${esc(sv.label || 'serving')}` : ''}</p>`;
    };
    a.addEventListener('input', upd); upd();
  }
  function entryFooter(hit) {
    const e = hit.e, today = F.dayKey(Date.now());
    return `${mealChips(e.meal)}
      <label class="field"><span>When</span><input type="datetime-local" id="f-t" value="${localInput(e.t)}"></label>
      <div class="row">${hit.k !== today ? `<button type="button" class="btn grow" data-action="f-again" data-id="${e.id}">Add again today</button>` : ''}<button type="button" class="btn ghost danger grow" data-action="f-delentry" data-id="${e.id}">Delete</button></div>`;
  }
  function entrySheet(id) {
    const hit = F.findEntry(state, id); if (!hit) return;
    const e = hit.e;
    if (e.kind === 'food' && state.food.foods.some(x => x.id === e.foodId)) return amountSheet(e.foodId, id);
    if (e.kind === 'quick') return quickSheet(id);
    openSheet(`<h3>${esc(e.name)}</h3><p class="small">${e.kind === 'alcohol' ? `${kc(e.ml)} ml at ${F.fmtNum(e.abv)}%, ${F.fmtNum(e.units)} units, ` : ''}${kc(e.n.kcal)} kcal</p>
      ${entryFooter(hit)}<div style="height:8px"></div><button type="button" class="btn primary block" data-action="f-saveentry" data-id="${id}">Save</button>`);
  }
  const numField = (id, label, v, ph) => `<label class="field"><span>${label}</span><input type="text" inputmode="decimal" id="${id}" value="${v == null ? '' : F.fmtNum(v)}" placeholder="${ph || ''}"></label>`;
  function nutrientFields(n, basisLabel) {
    n = n || {};
    return `<div class="nutgrid">${F.KEYS.map(k => numField('fn-' + k, F.LABEL[k] + (k === 'kcal' ? ' (kcal)' : ' (g)'), n[k], k === 'kcal' || k === 'protein' || k === 'carbs' || k === 'fat' ? '' : 'unknown')).join('')}</div>
      <p class="small">${basisLabel}. Leave a box blank if the label doesn't give it.</p>`;
  }
  const readNutrients = () => { const o = {}; F.KEYS.forEach(k => { o[k] = ($('#fn-' + k) || {}).value; }); return o; };
  function foodForm(id, prefill, note) {
    const fd = id ? state.food.foods.find(x => x.id === id) : null, p = prefill || {};
    const src = fd || p;
    const basis = ui.fbasis = src.serving && !fd ? 'serving' : 'per100';
    openSheet(`<h3>${fd ? 'Edit food' : 'New food'}</h3>${note ? `<p class="banner">${esc(note)}</p>` : ''}
      <label class="field"><span>Name</span><input type="text" id="ff-name" value="${esc(src.name || '')}" placeholder="e.g. 0% Greek yogurt"></label>
      <label class="field"><span>Brand (optional)</span><input type="text" id="ff-brand" value="${esc(src.brand || '')}" placeholder="e.g. Fage"></label>
      <label class="check"><input type="checkbox" id="ff-liquid" ${src.liquid ? 'checked' : ''}><span class="grow">It's a drink (measured in ml)</span></label>
      <div class="duo2"><label class="field"><span>Serving size (optional)</span><input type="text" inputmode="decimal" id="ff-ssize" value="${src.serving ? F.fmtNum(src.serving.size) : ''}" placeholder="g or ml"></label>
        <label class="field"><span>Serving name</span><input type="text" id="ff-slabel" value="${esc(src.serving ? src.serving.label : '')}" placeholder="e.g. pot, slice"></label></div>
      <label class="field"><span>Barcode (optional, so scanning finds it)</span><input type="text" inputmode="numeric" id="ff-code" value="${esc(src.barcode || '')}" placeholder="the numbers under the bars"></label>
      <p class="lbl" style="margin-top:8px">Values on the label are</p>
      <div class="seg" role="group"><button type="button" data-action="ff-basis" data-v="per100" aria-pressed="${basis === 'per100'}">Per 100 g or ml</button><button type="button" data-action="ff-basis" data-v="serving" aria-pressed="${basis === 'serving'}">Per serving</button></div>
      ${nutrientFields(fd ? fd.per100 : p.per100, 'Calories in kcal, the rest in grams')}
      ${fd ? '' : `<div class="rule"></div>${mealChips(ui.fmeal)}${numField('ff-amt', 'Amount eaten now (g or ml; blank to save without logging)', src.serving ? src.serving.size : 100)}`}
      <button type="button" class="btn primary block" data-action="ff-save" data-id="${fd ? fd.id : ''}">${fd ? 'Save food' : 'Save and add to diary'}</button>
      ${fd ? `<div class="row" style="margin-top:8px"><button type="button" class="btn ghost danger grow" data-action="ff-del" data-id="${fd.id}">Remove from my foods</button><button type="button" class="btn grow" data-action="close-sheet">Cancel</button></div>` : `<button type="button" class="btn ghost block" data-action="f-add" data-v="${ui.fmeal}">Back</button>`}`);
  }
  function foodFormSave(id) {
    const name = $('#ff-name').value.trim();
    if (!name) { toast('Give the food a name.'); $('#ff-name').focus(); return; }
    const size = +String($('#ff-ssize').value).replace(',', '.') || 0;
    let n = F.cleanNutrients(readNutrients());
    if (ui.fbasis === 'serving') {
      if (!size) { toast('Enter the serving size to use per-serving values.'); $('#ff-ssize').focus(); return; }
      n = F.scale(n, 100 / size);
    }
    if (n.kcal == null) { toast('Enter the calories, at least.'); $('#fn-kcal').focus(); return; }
    const codeIn = $('#ff-code').value.trim(), code = codeIn ? F.checkBarcode(codeIn) : '';
    if (code === null) { toast('That barcode doesn\'t add up. Check the numbers, or leave it blank.'); $('#ff-code').focus(); return; }
    const now = Date.now();
    const fd = F.upsertFood(state, { id: id || null, name, brand: $('#ff-brand').value, liquid: $('#ff-liquid').checked, per100: n, serving: size ? { size, label: $('#ff-slabel').value || 'serving' } : null, barcode: code, source: 'manual' }, now);
    delete fd.hidden;
    if (id) {
      // Entries logged today from this food pick up corrected values.
      F.entriesOn(state, F.dayKey(now)).filter(e => e.foodId === id).forEach(e => F.updateEntry(state, e.id, { amount: e.amount }, now));
      save(true); closeSheet(); render(); toast('Food saved.'); return;
    }
    const amt = +String(($('#ff-amt') || {}).value || '').replace(',', '.');
    if (amt > 0) { F.logFood(state, fd, amt, pickedMeal(), F.entryTime(fDay(), now), now); toast(`Added to ${F.MEAL_NAME[pickedMeal()].toLowerCase()}.`); }
    else toast('Saved to your foods.');
    save(true); closeSheet(); render();
  }
  function quickSheet(entryId) {
    const hit = entryId ? F.findEntry(state, entryId) : null, e = hit && hit.e;
    openSheet(`<h3>Quick add</h3><p class="small">For when you only know the numbers, e.g. from a menu.</p>
      ${hit ? '' : mealChips(ui.fmeal)}
      <label class="field"><span>Name (optional)</span><input type="text" id="fq-name" value="${esc(e ? e.name : '')}" placeholder="e.g. Nando's chicken wrap"></label>
      ${nutrientFields(e ? e.n : null, 'For the whole amount eaten')}
      <button type="button" class="btn primary block" data-action="fq-save" data-id="${entryId || ''}">${hit ? 'Save' : 'Add to diary'}</button>
      ${hit ? entryFooter(hit) : `<button type="button" class="btn ghost block" data-action="f-add" data-v="${ui.fmeal}">Back</button>`}`);
  }
  function drinkSheet() {
    openSheet(`<h3>Alcohol</h3><p class="small">Units are worked out the NHS way: strength (% ABV) × ml ÷ 1,000. Calories are NHS figures for the drink, without mixers.</p>
      ${mealChips(ui.fmeal)}
      <div class="row" style="margin:8px 0"><span class="lbl grow" style="margin:0">How many</span><div class="stepper" style="width:150px"><button type="button" data-action="fd-count" data-v="-1">−</button><input type="text" inputmode="decimal" id="fd-n" value="1"><button type="button" data-action="fd-count" data-v="1">+</button></div></div>
      ${F.DRINKS.map(d => `<button type="button" class="opt" data-action="fd-log" data-v="${d.id}"><b>${esc(d.name)}</b><span>${d.ml} ml at ${d.abv}% · ${F.fmtNum(F.unitsOf(d.ml, d.abv))} units · ${d.kcal} kcal</span></button>`).join('')}
      <p class="lbl" style="margin-top:14px">Something else</p>
      <div class="nutgrid">${numField('fd-ml', 'Volume (ml)', null)}${numField('fd-abv', 'Strength (% ABV)', null)}${numField('fd-kcal', 'Calories (optional)', null, 'estimate')}</div>
      <label class="field"><span>Name (optional)</span><input type="text" id="fd-name" placeholder="e.g. Gin and slimline tonic"></label>
      <button type="button" class="btn primary block" data-action="fd-custom">Add drink</button>
      <button type="button" class="btn ghost block" data-action="f-add" data-v="${ui.fmeal}">Back</button>`);
  }
  function saveMealSheet(meal) {
    const es = F.entriesOn(state, fDay()).filter(e => e.meal === meal && e.kind !== 'water');
    openSheet(`<h3>Save ${F.MEAL_NAME[meal].toLowerCase()} as a meal</h3><p class="small">Then add all ${es.length} item${es.length === 1 ? '' : 's'} in one tap from Add food.</p>
      <label class="field"><span>Meal name</span><input type="text" id="fm-name" placeholder="e.g. Usual breakfast"></label>
      <div class="panel tight">${es.map(e => `<p class="small" style="margin:2px 0">${esc(e.name)}${e.amount ? ', ' + gr(e.amount) + ' ' + (e.unit || '') : ''}</p>`).join('')}</div>
      <button type="button" class="btn primary block" data-action="fm-save" data-v="${meal}">Save meal</button>
      <button type="button" class="btn ghost block" data-action="close-sheet">Cancel</button>`);
  }
  function mealMenu(meal) {
    const k = fDay(), today = F.dayKey(Date.now()), es = F.entriesOn(state, k).filter(e => e.meal === meal && e.kind !== 'water');
    openSheet(`<h3>${F.MEAL_NAME[meal]}</h3><p class="small">${es.length} item${es.length === 1 ? '' : 's'}, ${kc(F.totals(es).n.kcal)} kcal</p>
      <button type="button" class="opt" data-action="f-savemeal" data-v="${meal}"><b>Save as a meal</b><span>Log the same foods again in one tap</span></button>
      ${k !== today ? `<button type="button" class="opt" data-action="f-copytoday" data-v="${meal}"><b>Copy to today</b><span>Adds these items to today's ${F.MEAL_NAME[meal].toLowerCase()}</span></button>` : ''}
      <button type="button" class="opt" data-action="f-clearmeal" data-v="${meal}"><b style="color:var(--bad)">Delete these entries</b><span>Removes all ${es.length} from this day</span></button>
      <div style="height:10px"></div><button type="button" class="btn block" data-action="close-sheet">Close</button>`);
  }

  /* food: Open Food Facts and the barcode scanner */
  // Products come from Open Food Facts (openfoodfacts.org), a free database of food labels. Only the barcode or
  // search words are sent. Products already looked up are kept on this device so they work offline.
  const OFF_KEY = 'rebuild.off';
  const offCache = {
    all() { try { return JSON.parse(localStorage.getItem(OFF_KEY)) || {}; } catch (e) { return {}; } },
    get(code) { const a = this.all(), k = Object.keys(a).find(c => F.sameBarcode(c, code)); return k ? a[k].f : null; },
    put(fd) {
      if (!fd || !fd.barcode) return;
      const a = this.all(); a[fd.barcode] = { f: fd, t: Date.now() };
      const keys = Object.keys(a).sort((x, y) => a[y].t - a[x].t);
      keys.slice(300).forEach(k => delete a[k]);
      try { localStorage.setItem(OFF_KEY, JSON.stringify(a)); } catch (e) { /* full: skip the cache */ }
    }
  };
  async function offFetch(url) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 15000);
    try {
      const r = await fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json' } });
      if (r.status === 404) return { notFound: true };
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } finally { clearTimeout(timer); }
  }
  async function offProduct(code) {
    const j = await offFetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${F.OFF_FIELDS}`);
    return { food: j && j.status === 1 && j.product ? F.fromOFF(Object.assign({ code }, j.product, { code: j.product.code || code })) : null };
  }
  // Puts a product in the library (hidden until first logged) and asks how much.
  function adoptOFF(off) {
    offCache.put(off);
    let fd = state.food.foods.find(x => x.barcode && F.sameBarcode(x.barcode, off.barcode));
    if (!fd) { fd = F.upsertFood(state, Object.assign({ hidden: true }, off), Date.now()); save(); }
    amountSheet(fd.id);
  }
  function offRow(fd, i) {
    const p = fd.per100, u = fd.liquid ? 'ml' : 'g';
    const odd = F.oddCalories(p) != null;
    return `<button type="button" class="opt" data-action="f-offpick" data-v="${i}"><b>${esc(fd.name)}</b><span>${[fd.brand, fd.quantity].filter(Boolean).map(esc).join(' · ')}${fd.brand || fd.quantity ? '<br>' : ''}${odd ? '<em class="oddv">Values look wrong</em> · ' : ''}${kc(p.kcal)} kcal per 100 ${u}${p.protein != null ? ` · P ${gr(p.protein)} g` : ''}${p.carbs != null ? ` · C ${gr(p.carbs)} g` : ''}${p.fat != null ? ` · F ${gr(p.fat)} g` : ''}</span></button>`;
  }
  async function offSearch(q, all, fellBack) {
    const box = $('#f-off'); if (!box || !q) return;
    if (navigator.onLine === false) { box.innerHTML = '<p class="banner warn">You\'re offline, so Open Food Facts can\'t be searched. Scan or add a New food instead; it will be saved for next time.</p>'; return; }
    const tok = ui.offTok = (ui.offTok || 0) + 1;
    box.innerHTML = `<p class="sub" style="margin:12px 0">Searching Open Food Facts${all ? '' : ' for UK products'}…</p>`;
    const r = $('#f-results'); if (r) { const b = r.querySelector('[data-action="f-offsearch"]'); if (b) b.remove(); }
    try {
      const url = 'https://search.openfoodfacts.org/search?' + new URLSearchParams({ q: all ? q : `${q} countries:"en:united-kingdom"`, page_size: '30', fields: F.OFF_FIELDS, langs: 'en' });
      const j = await offFetch(url);
      if (tok !== ui.offTok || !$('#f-off')) return;
      // Products whose calories don't add up go to the end.
      const foods = ((j && j.hits) || []).map(F.fromOFF).filter(x => x && x.hasNutrition)
        .map((x, i) => ({ x, k: i + (F.oddCalories(x.per100) != null ? 1000 : 0) })).sort((a, b) => a.k - b.k).map(o => o.x);
      if (!foods.length && !all) return offSearch(q, true, true);
      ui.offResults = foods; ui.offQ = q;
      box.innerHTML = `<p class="lbl">Open Food Facts${all ? (fellBack ? ', all countries (none found in the UK)' : ', all countries') : ', UK'}</p>` +
        (foods.length ? foods.map(offRow).join('') : `<p class="sub" style="margin:8px 0">Nothing found for “${esc(q)}”. Try fewer or different words, scan the barcode, or add a New food from the label.</p>`) +
        (!all && foods.length ? `<button type="button" class="btn ghost block" data-action="f-offall">Include other countries</button>` : '') +
        `<p class="small" style="margin-top:8px">Search results come from Open Food Facts. Values are entered by volunteers, so check them against the pack.</p>`;
    } catch (e) {
      if (tok !== ui.offTok || !$('#f-off')) return;
      box.innerHTML = `<p class="banner warn">Open Food Facts didn't answer${e.name === 'AbortError' ? ' in time' : ''}. Try again in a moment.</p>`;
    }
  }
  async function lookupBarcode(code) {
    const mine = state.food.foods.find(x => x.barcode && F.sameBarcode(x.barcode, code));
    if (mine) { amountSheet(mine.id); if (!mine.hidden) toast('Found in your foods.'); return; }
    const cached = offCache.get(code);
    if (cached) { adoptOFF(cached); return; }
    openSheet(`<h3>Barcode ${esc(code)}</h3><p class="sub" id="lk-${code}">Looking it up on Open Food Facts…</p>
      <div style="height:10px"></div><button type="button" class="btn ghost block" data-action="f-add" data-v="${ui.fmeal}">Cancel</button>`);
    let res;
    try { res = await offProduct(code); } catch (e) { res = { error: e }; }
    if (!document.getElementById('lk-' + code)) return;   // cancelled meanwhile
    const off = res.food;
    if (off && off.hasNutrition) { adoptOFF(off); return; }
    const why = res.error ? (navigator.onLine === false ? 'You\'re offline, so this barcode can\'t be looked up.' : 'Open Food Facts didn\'t answer.')
      : off ? `Open Food Facts knows this product${off.name !== 'Unnamed product' ? ` (${off.name})` : ''} but not its nutrition.` : 'This barcode isn\'t on Open Food Facts yet.';
    foodForm(null, { name: off && off.name !== 'Unnamed product' ? off.name : '', brand: off ? off.brand : '', liquid: off ? off.liquid : false, serving: off ? off.serving : null, barcode: code },
      why + ' Add it from the label and scanning will find it next time.');
  }

  function scanSheet() {
    openSheet(`<h3>Scan a barcode</h3>
      <div class="scanbox"><video id="sc-v" playsinline muted autoplay></video><div class="scanframe"></div><p id="sc-msg">Starting the camera…</p></div>
      <p class="small">Hold the barcode flat, level with the line and filling most of the box. Good light helps.</p>
      <div class="row" style="margin-top:10px"><input type="text" inputmode="numeric" id="sc-code" placeholder="Or type the numbers" autocomplete="off" class="grow"><button type="button" class="btn" data-action="sc-type">Look up</button></div>
      <label class="btn block" style="margin-top:8px">Read a photo instead<input type="file" accept="image/*" id="sc-file" hidden></label>
      <button type="button" class="btn ghost block" data-action="f-add" data-v="${ui.fmeal}">Back</button>`);
    $('#sc-file').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (f) readPhoto(f); });
    $('#sc-code').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('[data-action="sc-type"]').click(); } });
    startScan();
  }
  function scanMsg(t, warn) { const m = $('#sc-msg'); if (m) { m.textContent = t; m.classList.toggle('warn', !!warn); } }
  function stopScan() {
    if (!scan) return;
    scan.stopped = true; clearTimeout(scan.timer);
    if (scan.stream) scan.stream.getTracks().forEach(t => t.stop());
    const v = $('#sc-v'); if (v) v.srcObject = null;
    scan = null;
  }
  async function startScan() {
    const v = $('#sc-v'); if (!v) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { scanMsg('The camera isn\'t available here. Type the numbers or read a photo.', true); return; }
    const my = scan = { stream: null, timer: 0, last: null, stopped: false };
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
      if (my.stopped) { stream.getTracks().forEach(t => t.stop()); return; }
      my.stream = stream; v.srcObject = stream; await v.play();
    } catch (e) {
      if (my.stopped) return;
      scan = null;
      scanMsg(e && e.name === 'NotAllowedError' ? 'Camera access is off for Rebuild. Allow it in Settings › Safari › Camera (or when asked), or type the numbers.' : 'Couldn\'t start the camera. Type the numbers or read a photo.', true);
      return;
    }
    scanMsg('Looking for a barcode…');
    let det = null;
    try { if ('BarcodeDetector' in window) det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] }); } catch (e) { det = null; }
    const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
    const tick = async () => {
      if (my.stopped) return;
      let code = null;
      try { if (v.readyState >= 2 && v.videoWidth) code = await readFrame(v, cv, cx, det, my); } catch (e) { code = null; }
      if (my.stopped) return;
      if (code) { stopScan(); if (navigator.vibrate) navigator.vibrate(60); lookupBarcode(code); return; }
      my.timer = setTimeout(tick, 90);
    };
    tick();
  }
  // Reads the part of the video inside the box (with some margin), scaled to at most 1,000 pixels wide.
  async function readFrame(v, cv, cx, det, my) {
    const vw = v.videoWidth, vh = v.videoHeight, bw = v.clientWidth || vw, bh = v.clientHeight || vh;
    const k = Math.max(bw / vw, bh / vh), seenW = bw / k, seenH = bh / k;   // object-fit: cover
    const sw = seenW * 0.96, sh = seenH * 0.6, sx = (vw - sw) / 2, sy = (vh - sh) / 2;
    const f = Math.min(1, 1000 / sw), w = Math.round(sw * f), h = Math.round(sh * f);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    cx.drawImage(v, sx, sy, sw, sh, 0, 0, w, h);
    if (det) {
      const found = await det.detect(cv);
      const hit = found.find(b => /^\d{8,14}$/.test(b.rawValue));
      if (hit) return hit.rawValue;
    }
    const r = window.Barcode.decodeImage(cx.getImageData(0, 0, w, h).data, w, h, { lines: 13 });
    if (!r) { my.last = null; return null; }
    // One line on its own could be a fluke: take it when two lines agree, or the last frame saw it too.
    if (r.votes >= 2 || my.last === r.code) return r.code;
    my.last = r.code; return null;
  }
  async function readPhoto(file) {
    scanMsg('Reading the photo…');
    try {
      const url = URL.createObjectURL(file), img = new Image();
      await new Promise((ok, bad) => { img.onload = ok; img.onerror = bad; img.src = url; });
      const f = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.round(img.naturalWidth * f), h = Math.round(img.naturalHeight * f);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0, w, h); URL.revokeObjectURL(url);
      const r = window.Barcode.decodeImage(cx.getImageData(0, 0, w, h).data, w, h, { lines: 31, columns: true });
      if (r) { stopScan(); lookupBarcode(r.code); return; }
      scanMsg('No barcode found in that photo. Try closer, flat on, in good light, or type the numbers.', true);
    } catch (e) { scanMsg('Couldn\'t open that photo. Type the numbers instead.', true); }
  }
  // iPhone turns the camera off when Rebuild goes to the background; start again on return.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopScan();
    else if ($('#sc-v') && !scan && $('#sheet').classList.contains('on')) startScan();
  });

  /* food: Claude (plate photos and meal ideas) */
  // The API key stays in this phone's storage under its own name, so cloud saving and backups never include it.
  const A = window.AI, AI_KEY = 'rebuild.claudeKey';
  const aiKey = () => { try { return localStorage.getItem(AI_KEY) || ''; } catch (e) { return ''; } };
  function aiPanel() {
    const key = aiKey();
    return `<div class="panel">
      <p class="small" style="margin-top:0">Estimate a plate from a photo, and get meal ideas that fit what's left of your day. Both use Claude with your own API key from console.anthropic.com (API keys). Each request costs a few pence on your Claude account; set a monthly limit there to be safe.</p>
      ${key ? `<div class="row"><span class="grow">Key saved: <span class="num">sk-ant-…${esc(key.slice(-4))}</span></span><button type="button" class="btn sm" data-action="ai-forget">Remove</button></div>`
        : `<div class="row"><input type="password" id="ai-key" class="grow" placeholder="sk-ant-…" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="button" class="btn" data-action="ai-savekey">Save</button></div>`}
      <p class="small">The key is kept on this phone only. It isn't in cloud saving or backups, so add it on each device. Photos and your food log for the day go to Anthropic when you ask; nothing is sent otherwise.</p>
      <label class="field"><span>About you, for meal ideas (optional)</span><textarea id="ai-notes" rows="3" placeholder="e.g. 57, training for strength, keeping blood sugar steady, no mushrooms, cook most evenings">${esc(state.settings.foodNotes || '')}</textarea></label>
    </div>`;
  }
  function needKey(what) {
    openSheet(`<h3>Add a Claude API key first</h3><p class="sub">To ${what}, Rebuild asks Claude using your own API key. Get one at console.anthropic.com (API keys), then paste it in Setup.</p>
      <button type="button" class="btn primary block" data-tab="setup">Go to Setup</button>
      <button type="button" class="btn ghost block" data-action="close-sheet">Not now</button>`);
  }

  // Plate photo: pick or take a photo, shrink it, ask Claude, then show editable rows.
  function photoSheet() {
    if (!aiKey()) return needKey('estimate a plate from a photo');
    openSheet(`<h3>Estimate from a photo</h3><p class="small">Get the whole plate in shot, from a little above. Claude estimates each item; you can change the amounts before adding them.</p>
      ${mealChips(ui.fmeal)}
      <label class="field"><span>Anything the photo can't show? (optional)</span><input type="text" id="ai-note" placeholder="e.g. fried in 1 tbsp olive oil; 180 g chicken"></label>
      <label class="btn primary block">${ICON.camera}Take or choose a photo<input type="file" accept="image/*" id="ai-file" hidden></label>
      <button type="button" class="btn ghost block" data-action="f-add" data-v="${ui.fmeal}">Back</button>`);
    $('#ai-file').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (f) plateRun(f); });
  }
  async function shrinkPhoto(file, maxEdge) {
    const url = URL.createObjectURL(file), img = new Image();
    try {
      await new Promise((ok, bad) => { img.onload = ok; img.onerror = bad; img.src = url; });
      const f = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
      const cv = document.createElement('canvas'); cv.width = Math.round(img.naturalWidth * f); cv.height = Math.round(img.naturalHeight * f);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      return cv.toDataURL('image/jpeg', 0.85);
    } finally { URL.revokeObjectURL(url); }
  }
  async function plateRun(file) {
    const meal = pickedMeal(), note = ($('#ai-note') || {}).value || '';
    let dataUrl;
    try { dataUrl = await shrinkPhoto(file, 1568); } catch (e) { toast('Couldn\'t open that photo.'); return; }
    const ctl = ui.aiCtl = new AbortController();
    openSheet(`<h3>Looking at your plate…</h3><img class="aiimg" src="${dataUrl}" alt="Your photo"><p class="sub" id="ai-wait">Claude is estimating each item. This usually takes 10 to 30 seconds.</p>
      <button type="button" class="btn ghost block" data-action="ai-cancel">Cancel</button>`);
    try {
      const res = A.cleanPlate(await A.ask(aiKey(), A.plateRequest(dataUrl.split(',')[1], note.trim()), window.fetch.bind(window), ctl.signal));
      if (ui.aiCtl !== ctl) return;
      ui.aiCtl = null;
      ui.plate = { items: res.items.map(it => Object.assign({ on: true, g: it.grams }, it)), notes: res.notes, meal, img: dataUrl };
      plateSheet();
    } catch (e) {
      if (ui.aiCtl !== ctl) return;
      ui.aiCtl = null;
      openSheet(`<h3>No estimate this time</h3><p class="banner warn">${esc(e.name === 'AbortError' ? 'Cancelled.' : e.name === 'TypeError' ? 'Couldn\'t reach Claude. Check your signal and try again.' : e.message)}</p>
        <button type="button" class="btn primary block" data-action="ai-again">Try again</button><button type="button" class="btn ghost block" data-action="close-sheet">Close</button>`);
    }
  }
  function plateSheet() {
    const p = ui.plate; if (!p) return;
    openSheet(`<h3>On your plate</h3><img class="aiimg" src="${p.img}" alt="Your photo">
      ${p.items.length ? `<p class="small">Claude's estimates. Change the amounts, untick anything you didn't eat, then add.</p>
      <div id="ai-items">${p.items.map((it, i) => `<div class="airow" data-i="${i}">
        <label class="aion"><input type="checkbox" ${it.on ? 'checked' : ''} data-ai="on"></label>
        <div class="grow"><input type="text" class="ainame" value="${esc(it.name)}" data-ai="name" aria-label="Name">
          <span class="small aimac"></span></div>
        <label class="aig"><input type="text" inputmode="decimal" value="${F.fmtNum(it.g)}" data-ai="g" aria-label="Grams"><span>g</span></label></div>`).join('')}</div>
      <p class="aitot" id="ai-tot"></p>` : '<p class="banner warn">Claude didn\'t find any food in that photo.</p>'}
      ${p.notes ? `<p class="small">${esc(p.notes)}</p>` : ''}
      ${p.items.length ? mealChips(p.meal) + `<button type="button" class="btn primary block" data-action="ai-plate-add">Add to diary</button>` : ''}
      <button type="button" class="btn block" data-action="ai-again">Another photo</button>
      <p class="small" style="margin-top:8px">Photo estimates are rough, often 20 to 30% out either way, mostly from hidden oil and portion size.</p>`);
    const box = $('#ai-items'); if (!box) return;
    const upd = () => {
      let tot = { kcal: 0, protein: 0, carbs: 0, fat: 0 }, n = 0;
      box.querySelectorAll('.airow').forEach(row => {
        const it = p.items[+row.dataset.i];
        it.on = row.querySelector('[data-ai="on"]').checked;
        it.name = row.querySelector('[data-ai="name"]').value;
        it.g = Math.max(0, +String(row.querySelector('[data-ai="g"]').value).replace(',', '.') || 0);
        const v = A.rescale(it, it.g);
        row.querySelector('.aimac').innerHTML = `${kc(v.kcal)} kcal · P ${gr(v.protein)} · C ${gr(v.carbs)} · F ${gr(v.fat)}${it.confidence === 'low' ? ' · <span class="oddv">unsure</span>' : ''}`;
        row.classList.toggle('off', !it.on);
        if (it.on) { n++; Object.keys(tot).forEach(k => { tot[k] += v[k]; }); }
      });
      $('#ai-tot').textContent = n ? `${n} item${n === 1 ? '' : 's'}: ${kc(tot.kcal)} kcal · protein ${gr(tot.protein)} g · carbs ${gr(tot.carbs)} g · fat ${gr(tot.fat)} g` : 'Nothing ticked.';
    };
    box.addEventListener('input', upd); box.addEventListener('change', upd); upd();
  }
  function plateAdd() {
    const p = ui.plate; if (!p) return;
    const on = p.items.filter(it => it.on && it.g > 0);
    if (!on.length) { toast('Tick at least one item.'); return; }
    const now = Date.now(), meal = pickedMeal(), t = F.entryTime(fDay(), now);
    on.forEach(it => {
      const e = F.logQuick(state, Object.assign({ name: it.name.trim() || 'Food' }, A.rescale(it, it.g)), meal, t, now);
      e.amount = it.g; e.unit = 'g'; e.brand = 'Photo estimate';
    });
    ui.plate = null; save(true); closeSheet(); render();
    toast(`${on.length} item${on.length === 1 ? '' : 's'} added to ${F.MEAL_NAME[meal].toLowerCase()}.`);
  }

  // What should I eat?
  function suggestSheet() {
    if (!aiKey()) return needKey('suggest what to eat');
    const meal = F.guessMeal(Date.now());
    ui.fmeal = meal;
    openSheet(`<h3>What should I eat?</h3><p class="small">Claude looks at what's left of today's targets, what you've eaten and the foods you usually have.</p>
      ${mealChips(meal)}
      <label class="field"><span>Anything in mind? (optional)</span><input type="text" id="ai-ask" placeholder="e.g. quick, no cooking; I have eggs, spinach and feta"></label>
      <button type="button" class="btn primary block" data-action="ai-suggest-go">Suggest 3 ideas</button>
      <div id="ai-ideas"></div>
      <button type="button" class="btn ghost block" data-action="close-sheet">Close</button>`);
  }
  async function suggestRun() {
    const box = $('#ai-ideas'); if (!box) return;
    const now = Date.now(), meal = pickedMeal(), k = F.dayKey(now), ask = ($('#ai-ask') || {}).value || '';
    const btn = $('[data-action="ai-suggest-go"]'); if (btn) btn.disabled = true;
    box.innerHTML = '<p class="sub" style="margin:14px 0">Thinking about your day… usually 10 to 30 seconds.</p>';
    const tok = ui.aiTok = (ui.aiTok || 0) + 1;
    try {
      const res = A.cleanIdeas(await A.ask(aiKey(), A.suggestRequest(F.aiContext(state, k, meal, now), ask.trim()), window.fetch.bind(window)));
      if (tok !== ui.aiTok || !$('#ai-ideas')) return;
      ui.ideas = { list: res.ideas, meal };
      box.innerHTML = (res.note ? `<p class="banner">${esc(res.note)}</p>` : '') + res.ideas.map((x, i) => `<div class="idea">
        <b>${esc(x.name)}</b>
        <p class="small" style="margin:4px 0 6px">${esc(x.why)}</p>
        ${x.items.length ? `<ul>${x.items.map(it => `<li>${esc(it)}</li>`).join('')}</ul>` : ''}
        <div class="row"><span class="small grow">${kc(x.kcal)} kcal · P ${gr(x.protein)} · C ${gr(x.carbs)} · F ${gr(x.fat)}</span><button type="button" class="btn sm" data-action="ai-logidea" data-v="${i}">I ate this</button></div></div>`).join('') +
        '<p class="small">Ideas, not medical advice. Values are Claude\'s estimates.</p>';
    } catch (e) {
      if (tok !== ui.aiTok || !$('#ai-ideas')) return;
      box.innerHTML = `<p class="banner warn">${esc(e.name === 'TypeError' ? 'Couldn\'t reach Claude. Check your signal and try again.' : e.message)}</p>`;
    } finally { const b2 = $('[data-action="ai-suggest-go"]'); if (b2) { b2.disabled = false; b2.textContent = 'Suggest 3 more'; } }
  }
  function ideaLog(i) {
    const x = ui.ideas && ui.ideas.list[i]; if (!x) return;
    const now = Date.now(), meal = pickedMeal();
    const e = F.logQuick(state, { name: x.name, kcal: x.kcal, protein: x.protein, carbs: x.carbs, fat: x.fat }, meal, F.entryTime(F.dayKey(now), now), now);
    e.brand = 'Claude idea';
    save(true); render(); toast(`Added to ${F.MEAL_NAME[meal].toLowerCase()}. Tap it in the diary to adjust.`);
  }

  /* food: targets and calculator (Setup) */
  function targetsPanel() {
    const tg = F.targets(state);
    const f2 = (k, label, unit) => `<label class="field tgt"><span>${label}</span><span class="row"><input type="text" inputmode="decimal" data-target="${k}" value="${k === 'waterMl' ? F.fmtNum(tg[k] / 1000) : F.fmtNum(tg[k])}"><span class="small" style="width:44px">${unit}</span></span></label>`;
    return `<div class="panel"><div class="tgtgrid">${f2('kcal', 'Calories', 'kcal')}${f2('protein', 'Protein (at least)', 'g')}${f2('carbs', 'Carbs', 'g')}${f2('fat', 'Fat', 'g')}${f2('sat', 'Saturated fat (at most)', 'g')}${f2('fibre', 'Fibre (at least)', 'g')}${f2('sugars', 'Sugars (at most)', 'g')}${f2('salt', 'Salt (at most)', 'g')}${f2('waterMl', 'Water', 'L')}${f2('unitsWeek', 'Alcohol a week (at most)', 'units')}</div>
      <button type="button" class="btn block" data-action="calc-open" style="margin-top:8px">Work out my targets</button>
      <p class="small" style="margin-top:8px">Started from your glucose-aware split: ${F.DEFAULT_TARGETS.kcal.toLocaleString('en-GB')} kcal, ${F.DEFAULT_TARGETS.protein} g protein, ${F.DEFAULT_TARGETS.carbs} g carbs, ${F.DEFAULT_TARGETS.fat} g fat. Estimates, not medical advice.</p></div>`;
  }
  function calcSheet(result) {
    const c = Object.assign({ sex: 'male', age: '', height: '', weight: '', bodyFat: '', activity: 'moderate', goal: 'build', preset: 'glucose', method: 'msj', surplus: 250, deficit: 400 }, state.settings.calc || {});
    const seg = (act, cur, opts) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button type="button" data-action="${act}" data-v="${v}" aria-pressed="${cur === v}">${l}</button>`).join('')}</div>`;
    const r = result;
    openSheet(`<h3>Work out my targets</h3>
      <p class="lbl">Sex</p>${seg('calc-sex', c.sex, [['male', 'Male'], ['female', 'Female']])}
      <div class="nutgrid">${numField('cc-age', 'Age', c.age)}${numField('cc-height', 'Height (cm)', c.height)}${numField('cc-weight', 'Weight (kg)', c.weight)}${numField('cc-bf', 'Body fat % (optional)', c.bodyFat, 'optional')}</div>
      <label class="field"><span>Activity</span><select id="cc-act">${F.ACTIVITY.map(a => `<option value="${a.id}" ${a.id === c.activity ? 'selected' : ''}>${a.name}: ${a.note}</option>`).join('')}</select></label>
      <p class="lbl">Goal</p>${seg('calc-goal', c.goal, [['build', 'Build muscle'], ['maintain', 'Maintain'], ['lose', 'Lose fat']])}
      <p class="lbl" style="margin-top:10px">Split</p>${seg('calc-preset', c.preset, [['glucose', 'Glucose-aware'], ['standard', 'Standard']])}
      <p class="small" style="margin-top:4px">${F.PRESETS[c.preset].note}</p>
      <label class="field"><span>Resting energy formula</span><select id="cc-method"><option value="msj" ${c.method === 'msj' ? 'selected' : ''}>Mifflin-St Jeor</option><option value="katch" ${c.method === 'katch' ? 'selected' : ''}>Katch-McArdle (needs body fat %)</option><option value="average" ${c.method === 'average' ? 'selected' : ''}>Average of both</option></select></label>
      ${numField('cc-adj', c.goal === 'lose' ? 'Daily deficit (kcal, 300–500)' : 'Daily surplus for building muscle (kcal)', c.goal === 'lose' ? c.deficit : c.surplus)}
      <button type="button" class="btn primary block" data-action="calc-run">Work it out</button>
      ${r ? `<div class="panel tight" style="margin-top:12px"><p class="lbl">Result</p>
        <div class="statline"><div><b>${kc(r.kcal)}</b><span>kcal</span></div><div><b>${r.protein}</b><span>protein g</span></div><div><b>${r.carbs}</b><span>carbs g</span></div><div><b>${r.fat}</b><span>fat g</span></div></div>
        <p class="small">Resting ${kc(r.resting)} kcal (${r.method === 'msj' ? 'Mifflin-St Jeor' : r.method === 'katch' ? 'Katch-McArdle' : 'average of both'}${r.katch != null && r.method === 'msj' ? `; Katch-McArdle gives ${kc(r.katch)}` : ''}) × ${r.factor} activity = ${kc(r.maintenance)} to maintain, ${r.adj >= 0 ? '+' : '−'}${kc(Math.abs(r.adj))} for your goal.</p>
        ${r.warnings.map(w => `<p class="banner warn">${esc(w)}</p>`).join('')}
        <button type="button" class="btn primary block" data-action="calc-apply">Use these targets</button>
        <p class="small" style="margin-top:6px">Replaces calories, protein, carbs and fat. Saturated fat, fibre, sugars, salt, water and alcohol stay as they are.</p></div>` : ''}
      <button type="button" class="btn ghost block" data-action="close-sheet">Close</button>`);
    ui.calcResult = r || null;
  }
  function calcRead() {
    const c = Object.assign({}, state.settings.calc || {});
    const num = id => { const v = +String(($('#' + id) || {}).value || '').replace(',', '.'); return isNaN(v) ? '' : v; };
    c.sex = (document.querySelector('[data-action="calc-sex"][aria-pressed="true"]') || {}).dataset.v || 'male';
    c.goal = (document.querySelector('[data-action="calc-goal"][aria-pressed="true"]') || {}).dataset.v || 'build';
    c.preset = (document.querySelector('[data-action="calc-preset"][aria-pressed="true"]') || {}).dataset.v || 'glucose';
    c.age = num('cc-age'); c.height = num('cc-height'); c.weight = num('cc-weight'); c.bodyFat = $('#cc-bf').value.trim() === '' ? '' : num('cc-bf');
    c.activity = $('#cc-act').value; c.method = $('#cc-method').value;
    const adj = num('cc-adj'); if (adj !== '') { if (c.goal === 'lose') c.deficit = adj; else c.surplus = adj; }
    state.settings.calc = c; save();
    return c;
  }

  /* ------------------------------------------------------------ progress */
  const charts = {};
  function chartW() { return Math.max(260, Math.min(560, document.documentElement.clientWidth) - 64); }
  function nice(lo, hi, n) {
    if (lo === hi) { lo = lo * 0.9; hi = hi * 1.1 || 1; }
    const step0 = (hi - lo) / n, mag = Math.pow(10, Math.floor(Math.log10(step0))), err = step0 / mag;
    const step = (err >= 7.5 ? 10 : err >= 3.5 ? 5 : err >= 1.5 ? 2 : 1) * mag;
    const a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step, t = [];
    for (let v = a; v <= b + 1e-9; v += step) t.push(+v.toFixed(6));
    return t;
  }
  const compact = v => v >= 1000 ? (Math.round(v / 100) / 10).toString().replace(/\.0$/, '') + 'K' : f(v);

  function lineChart(id, pts, unit) {
    const W = chartW(), H = 210, m = { l: 40, r: 50, t: 14, b: 28 };
    if (!pts.length) return '<p class="small">No sessions logged for this exercise yet.</p>';
    let x0 = pts[0].t, x1 = pts[pts.length - 1].t; if (x1 === x0) { x0 -= 3 * DAY; x1 += 3 * DAY; }
    const vs = pts.map(p => p.v), ticks = nice(Math.min.apply(null, vs), Math.max.apply(null, vs), 4);
    const y0 = ticks[0], y1 = ticks[ticks.length - 1];
    const X = t => m.l + (t - x0) / (x1 - x0) * (W - m.l - m.r), Y = v => H - m.b - (v - y0) / ((y1 - y0) || 1) * (H - m.t - m.b);
    const P = pts.map(p => Object.assign({ x: X(p.t), y: Y(p.v) }, p));
    charts[id] = { pts: P, unit, W, H, m };
    const line = P.map((p, i) => (i ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1)).join(' ');
    const area = line + ` L${P[P.length - 1].x.toFixed(1)} ${H - m.b} L${P[0].x.toFixed(1)} ${H - m.b} Z`;
    const last = P[P.length - 1];
    return `<div class="chart" data-chart="${id}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Line chart, ${pts.length} sessions">
      ${ticks.map(v => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--grid)" stroke-width="1"/><text x="${m.l - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="var(--muted)">${compact(v)}</text>`).join('')}
      <line x1="${m.l}" x2="${W - m.r}" y1="${H - m.b}" y2="${H - m.b}" stroke="var(--axis)" stroke-width="1"/>
      <text x="${m.l}" y="${H - 8}" font-size="11" fill="var(--muted)">${dShort(pts[0].t)}</text>
      ${pts.length > 1 ? `<text x="${W - m.r}" y="${H - 8}" font-size="11" fill="var(--muted)" text-anchor="end">${dShort(pts[pts.length - 1].t)}</text>` : ''}
      <path d="${area}" fill="var(--series-wash)"/>
      <path d="${line}" fill="none" stroke="var(--series)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
      <line class="xh" x1="0" x2="0" y1="${m.t}" y2="${H - m.b}" stroke="var(--ink-3)" stroke-width="1" visibility="hidden"/>
      ${P.map(p => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="${p.deload ? 'var(--surface)' : 'var(--series)'}" stroke="${p.deload ? 'var(--series)' : 'var(--surface)'}" stroke-width="2"/>`).join('')}
      <text x="${last.x + 9}" y="${last.y + 4}" font-size="13" font-weight="600" fill="var(--ink)">${f(last.v)}${unit ? ' ' + unit : ''}</text>
    </svg><div class="tip"></div></div>`;
  }

  function muscleBars(ms) {
    const W = chartW(), rowH = 28, lab = 86, H = ms.length * rowH + 6, valW = 58;
    const max = Math.max.apply(null, ms.map(m => Math.max(m.weekSets, m.target * 1.25)));
    const X = v => lab + Math.min(v, max) / max * (W - lab - valW - 8);
    const rows = ms.map((m, i) => {
      const y = 4 + i * rowH, h = 14, w = Math.max(0, X(m.weekSets) - lab);
      const bar = w > 0 ? `<path d="M${lab} ${y} h${Math.max(0, w - 4)} a4 4 0 0 1 4 4 v${h - 8} a4 4 0 0 1 -4 4 h${-Math.max(0, w - 4)} z" fill="var(--series)"/>` : '';
      return `<g><title>${m.name}: ${m.weekSets} sets in the last 7 days, target about ${m.target}</title>
        <text x="0" y="${y + 11}" font-size="13" fill="var(--ink-2)">${m.name}</text>
        ${bar}
        <line x1="${X(m.target)}" x2="${X(m.target)}" y1="${y - 3}" y2="${y + h + 3}" stroke="var(--ink)" stroke-width="2"/>
        <text x="${W}" y="${y + 11}" font-size="13" text-anchor="end" fill="var(--ink)"><tspan font-weight="600">${f(m.weekSets)}</tspan><tspan fill="var(--ink-3)"> of ${m.target}</tspan></text></g>`;
    }).join('');
    return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Sets per muscle group in the last seven days">${rows}</svg></div>
      <div class="legend"><span><i style="background:var(--series)"></i>Sets done (secondary muscles count half)</span><span><i style="background:none;border-left:2px solid var(--ink);border-radius:0;width:2px"></i>Weekly target</span></div>`;
  }

  function heatmap() {
    const W = chartW(), weeks = 12, now = Date.now();
    const map = E.dailySets(state, weeks * 7, now);
    const startWeek = E.shiftWeek(E.weekKey(now), -(weeks - 1));
    const gap = 3, left = 22, cell = Math.min(24, Math.floor((W - left) / weeks) - gap);
    const H = 7 * (cell + gap) + 18;
    const step = v => v <= 0 ? 0 : v < 10 ? 1 : v < 16 ? 2 : v < 21 ? 3 : 4;
    let cells = '';
    const dayNames = ['M', '', 'W', '', 'F', '', 'S'];
    for (let r = 0; r < 7; r++) cells += `<text x="0" y="${r * (cell + gap) + cell * 0.72}" font-size="11" fill="var(--muted)">${dayNames[r]}</text>`;
    const cd = [];
    for (let c = 0; c < weeks; c++) for (let r = 0; r < 7; r++) {
      const d = new Date(startWeek); d.setDate(d.getDate() + c * 7 + r); d.setHours(0, 0, 0, 0);
      const t = d.getTime(); if (t > now) continue;
      const v = map[t] || 0, x = left + c * (cell + gap), y = r * (cell + gap);
      cd.push({ x: x + cell / 2, y, t, v });
      cells += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="4" fill="var(--heat-${step(v)})"><title>${dShort(t)}: ${v} sets</title></rect>`;
    }
    charts.heat = { cells: cd, cell };
    const firstLab = dShort(startWeek);
    cells += `<text x="${left}" y="${H - 2}" font-size="11" fill="var(--muted)">w/c ${firstLab}</text>`;
    return `<div class="chart" data-chart="heat"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Training days over twelve weeks">${cells}</svg><div class="tip"></div></div>
      <div class="legend"><span>Sets that day:</span>${['None', '1–9', '10–15', '16–20', '21+'].map((l, i) => `<span><i style="background:var(--heat-${i})"></i>${l}</span>`).join('')}</div>`;
  }

  function volumeColumns() {
    const W = chartW(), H = 170, m = { l: 36, r: 8, t: 18, b: 24 }, weeks = 12;
    const data = E.weeklyVolume(state, weeks, Date.now());
    const max = Math.max.apply(null, data.map(d => d.volume).concat([1]));
    const ticks = nice(0, max, 3), top = ticks[ticks.length - 1];
    const band = (W - m.l - m.r) / weeks, bw = Math.min(24, band * 0.6);
    const Y = v => H - m.b - v / top * (H - m.t - m.b);
    const cols = data.map((d, i) => {
      const x = m.l + i * band + (band - bw) / 2, y = Y(d.volume), h = H - m.b - y;
      return { x: x + bw / 2, y, d, svg: h > 0 ? `<path d="M${x} ${H - m.b} v${-Math.max(0, h - 4)} a4 4 0 0 1 4 -4 h${bw - 8} a4 4 0 0 1 4 4 v${Math.max(0, h - 4)} z" fill="var(--series)"/>` : '' };
    });
    charts.vol = { cols, band, m };
    const last = cols[cols.length - 1];
    return `<div class="chart" data-chart="vol"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Weekly kilograms lifted, twelve weeks">
      ${ticks.map(v => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v === 0 ? 'var(--axis)' : 'var(--grid)'}"/><text x="${m.l - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="var(--muted)">${compact(v)}</text>`).join('')}
      ${cols.map(c => c.svg).join('')}
      ${last.d.volume ? `<text x="${last.x}" y="${last.y - 6}" text-anchor="middle" font-size="12" font-weight="600" fill="var(--ink)">${compact(last.d.volume)}</text>` : ''}
      <text x="${m.l}" y="${H - 6}" font-size="11" fill="var(--muted)">w/c ${dShort(data[0].week)}</text>
      <text x="${W - m.r}" y="${H - 6}" font-size="11" fill="var(--muted)" text-anchor="end">this week</text>
    </svg><div class="tip"></div></div>`;
  }

  function renderProgress() {
    const done = state.sessions.filter(s => s.end);
    const now = Date.now();
    if (!done.length) { view.innerHTML = `<h2>Progress</h2>${hipSection(now)}<div class="empty"><p>Training charts appear after your first session.</p><p class="sub">You'll see estimated strength for each exercise, sets per muscle group, training days and weekly volume.</p></div>`; bindCharts(); return; }
    const recent = done.filter(s => now - s.end < 28 * DAY);
    const sets28 = recent.reduce((t, s) => t + (s.totals || E.sessionTotals(state, s)).sets, 0);
    const mins = recent.map(s => (s.totals || E.sessionTotals(state, s)).minutes).filter(x => x != null);
    const trained = E.trainedExercises(state);
    if (!ui.progressEx || !trained.some(t => t.id === ui.progressEx)) ui.progressEx = trained.length ? trained[0].id : null;
    const ser = ui.progressEx ? E.progressSeries(state, ui.progressEx) : { points: [] };
    const seenPr = new Set();
    const prs = [].concat.apply([], done.map(s => (s.prs || []).map(p => Object.assign({ t: s.end }, p)))).sort((a, b) => b.t - a.t)
      .filter(p => !seenPr.has(p.exId) && seenPr.add(p.exId)).slice(0, 8);
    const ms = E.muscleStatus(state, now);
    view.innerHTML = `<h2>Progress</h2>
      <p class="sub">Last four weeks</p>
      <div class="statline"><div><b>${recent.length}</b><span>sessions</span></div><div><b>${sets28}</b><span>sets</span></div><div><b>${mins.length ? Math.round(mins.reduce((a, b) => a + b, 0) / mins.length) : '—'}</b><span>average minutes</span></div></div>

      ${hipSection(now)}

      <section class="panel"><h4 style="margin-top:0">Strength by exercise</h4>
        <select data-action="progress-ex" aria-label="Exercise">${trained.map(t => `<option value="${t.id}" ${t.id === ui.progressEx ? 'selected' : ''}>${esc(t.ex.name)} (${t.count})</option>`).join('')}</select>
        <p class="small" style="margin:8px 0 4px">${esc(ser.metric || '')}${ser.points.some(p => p.deload) ? '. Hollow points are deload sessions.' : ''}</p>
        ${lineChart('ex', ser.points, ser.unit)}
        <button type="button" class="linkish" data-action="toggle-table" data-v="ex">${ui.tables.ex ? 'Hide table' : 'Show as table'}</button>
        ${ui.tables.ex ? `<table class="data"><tr><th>Date</th><th>Best set</th><th class="n">${esc(ser.metric || '')}</th></tr>${ser.points.slice().reverse().map(p => `<tr><td>${dShort(p.t)}</td><td>${esc(p.label)}</td><td class="n">${f(p.v)}</td></tr>`).join('')}</table>` : ''}
      </section>

      <section class="panel"><h4 style="margin-top:0">Sets per muscle group, last 7 days</h4>${muscleBars(ms)}</section>

      <section class="panel"><h4 style="margin-top:0">Training days, last 12 weeks</h4>${heatmap()}</section>

      <section class="panel"><h4 style="margin-top:0">Weekly volume</h4><p class="small">Kilograms lifted on plate-loaded, barbell and dumbbell work.</p>${volumeColumns()}
        <button type="button" class="linkish" data-action="toggle-table" data-v="vol">${ui.tables.vol ? 'Hide table' : 'Show as table'}</button>
        ${ui.tables.vol ? `<table class="data"><tr><th>Week of</th><th class="n">Sessions</th><th class="n">Sets</th><th class="n">kg</th></tr>${E.weeklyVolume(state, 12, now).slice().reverse().map(w => `<tr><td>${dShort(w.week)}</td><td class="n">${w.sessions}</td><td class="n">${w.sets}</td><td class="n">${kg(w.volume)}</td></tr>`).join('')}</table>` : ''}
      </section>

      <section class="panel"><h4 style="margin-top:0">Recent bests</h4>
        ${prs.length ? prs.map(p => `<div class="pr"><span>${esc(ex(p.exId) ? ex(p.exId).name : p.exId)}<br><span class="small">${dShort(p.t)}</span></span><span class="num">${p.kind === 'e1rm' ? f(p.value) + ' kg' : p.value + ' reps'}</span></div>`).join('') : '<p class="sub">Bests appear once you beat an earlier performance.</p>'}
        <p class="small" style="margin-top:8px">Estimated maxima use the Epley formula adjusted for how many reps you had left.</p>
      </section>`;
    bindCharts();
  }

  function bindCharts() {
    document.querySelectorAll('.chart[data-chart]').forEach(el => {
      const id = el.dataset.chart, svg = el.querySelector('svg'), tip = el.querySelector('.tip');
      if (!svg || !tip) return;
      const scale = () => svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
      const show = ev => {
        const r = svg.getBoundingClientRect(), k = scale();
        const px = (ev.clientX - r.left) / k, py = (ev.clientY - r.top) / k;
        let html = null, x = 0, y = 0;
        if (id === 'ex') {
          const c = charts.ex; if (!c) return;
          const p = c.pts.reduce((a, b) => Math.abs(b.x - px) < Math.abs(a.x - px) ? b : a);
          html = `<b>${f(p.v)}${c.unit ? ' ' + c.unit : ''}</b><br>${esc(p.label)}, ${dShort(p.t)}${p.deload ? ' (deload)' : ''}`; x = p.x; y = p.y;
          const xh = svg.querySelector('.xh'); xh.setAttribute('x1', p.x); xh.setAttribute('x2', p.x); xh.setAttribute('visibility', 'visible');
        } else if (id === 'vol') {
          const c = charts.vol; const i = Math.max(0, Math.min(c.cols.length - 1, Math.floor((px - c.m.l) / c.band)));
          const col = c.cols[i]; html = `<b>${kg(col.d.volume)} kg</b><br>w/c ${dShort(col.d.week)}, ${col.d.sessions} session${col.d.sessions === 1 ? '' : 's'}`; x = col.x; y = col.y;
        } else if (id === 'fkcal') {
          const c = charts.fkcal; if (!c) return; const i = Math.max(0, Math.min(c.cols.length - 1, Math.floor((px - c.m.l) / c.band))), col = c.cols[i];
          html = col.d.logged ? `<b>${kc(col.d.n.kcal)} kcal</b><br>${dShort(col.d.t)}, protein ${gr(col.d.n.protein)} g` : `${dShort(col.d.t)}<br>Nothing logged`; x = col.x; y = col.y;
        } else if (id === 'hip') {
          const c = charts.hip; if (!c || !c.pts.length) return;
          const p = c.pts.reduce((a, b) => Math.abs(b.x - px) < Math.abs(a.x - px) ? b : a);
          html = `<b>${p.r.score}</b> ${dShort(p.r.t)}<br>${p.r.trained === true ? 'Trained the day before' : p.r.trained === false ? 'Rest day before' : ''}`; x = p.x; y = p.y;
        } else if (id === 'heat') {
          const c = charts.heat; const p = c.cells.reduce((a, b) => (Math.hypot(b.x - px, b.y + c.cell / 2 - py) < Math.hypot(a.x - px, a.y + c.cell / 2 - py) ? b : a));
          html = `<b>${p.v} sets</b><br>${dShort(p.t)}`; x = p.x; y = p.y;
        }
        if (!html) return;
        tip.innerHTML = html; tip.style.display = 'block'; tip.style.left = (x * k) + 'px'; tip.style.top = (y * k) + 'px';
      };
      const hide = () => { tip.style.display = 'none'; const xh = svg.querySelector('.xh'); if (xh) xh.setAttribute('visibility', 'hidden'); };
      svg.addEventListener('pointermove', show); svg.addEventListener('pointerdown', show); svg.addEventListener('pointerleave', hide);
    });
  }
  let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (ui.tab === 'progress') renderProgress(); }, 200); });

  /* ------------------------------------------------------------ setup */
  function renderSetup() {
    const st = state.settings, now = Date.now();
    const standalone = window.navigator.standalone || window.matchMedia('(display-mode: standalone)').matches;
    const excluded = Object.keys(state.prefs.excluded).filter(k => state.prefs.excluded[k]);
    const stEx = Object.keys(state.prefs.stretchExcluded || {}).filter(k => state.prefs.stretchExcluded[k]);
    const seg = (action, cur, opts) => `<div class="seg">${opts.map(([v, l]) => `<button type="button" data-action="${action}" data-v="${v}" aria-pressed="${String(cur) === String(v)}">${l}</button>`).join('')}</div>`;
    view.innerHTML = `<h2>Setup</h2>
      ${standalone ? '' : `<section class="panel"><h4 style="margin-top:0">Add Rebuild to your home screen</h4>
        <ol class="steps"><li>Open this page in Safari.</li><li>Tap the three-dot button next to the address bar, then Share.</li><li>Tap Add to Home Screen, keep Open as Web App switched on, then tap Add.</li></ol>
        <p class="small">It then opens full screen, works without signal, and keeps its data on this iPhone.</p></section>`}

      <h4>Equipment at your gym</h4>
      <p class="small">The planner only picks exercises you have the kit for. Tap a group to tick or untick items.</p>
      ${E.EQUIPMENT_GROUPS.map(g => {
        const on = g.items.filter(i => st.equipment[i.id]).length;
        return `<details class="group"><summary>${esc(g.name)}<span class="small">${on} of ${g.items.length} ticked</span></summary>
          <p class="small" style="margin:10px 0 4px">${esc(g.note)}</p>
          <div class="row" style="margin:6px 0"><button type="button" class="btn" style="min-height:38px" data-action="eq-all" data-g="${g.id}" data-v="1">Tick all</button><button type="button" class="btn" style="min-height:38px" data-action="eq-all" data-g="${g.id}" data-v="0">Untick all</button></div>
          ${g.items.map(i => `<label class="check"><input type="checkbox" data-eq="${i.id}" ${st.equipment[i.id] ? 'checked' : ''}><span class="grow">${esc(i.name)}${i.used ? '' : ' <span class="small">(not used by the planner)</span>'}</span></label>`).join('')}
        </details>`;
      }).join('')}

      <h4>Training</h4>
      <div class="panel stack-gap">
        <div><p class="lbl">Sessions you aim for each week</p>${seg('set-goal', st.weeklyGoal, [[2, '2'], [3, '3'], [4, '4'], [5, '5']])}
          <p class="small" style="margin-top:6px">With 3 a week the planner leans on full-body sessions; with 4 it alternates upper and lower body, so every muscle is trained twice a week.</p></div>
        <div><p class="lbl">Rep ranges</p>${seg('set-repfocus', st.repFocus, [['balanced', 'Balanced'], ['strength', 'Strength'], ['muscle', 'Size']])}
          <p class="small" style="margin-top:6px">${{ balanced: 'Main lifts 6–10 reps, accessories 10–15.', strength: 'Main lifts 4–8 reps, accessories 8–12.', muscle: 'Main lifts 8–12 reps, accessories 12–15.' }[st.repFocus]}</p></div>
        <div><p class="lbl">Rest on main lifts</p>${seg('set-restc', st.restCompound, [[90, '90 s'], [120, '2 min'], [150, '2½ min'], [180, '3 min']])}</div>
        <div><p class="lbl">Rest on accessories</p>${seg('set-resti', st.restIsolation, [[45, '45 s'], [60, '60 s'], [75, '75 s'], [90, '90 s']])}</div>
        <div><p class="lbl">Dumbbell steps</p>${seg('set-db', st.dbStep, [[1, '1 kg'], [2, '2 kg'], [2.5, '2.5 kg']])}</div>
        <div><p class="lbl">Barbell weight</p>${seg('set-bar', st.barWeight, [[15, '15 kg'], [20, '20 kg']])}</div>
        <div><p class="lbl">Plates available</p><div class="row wrap">${[25, 20, 15, 10, 5, 2.5, 1.25].map(p => `<button type="button" class="chip" data-action="toggle-plate" data-v="${p}" aria-pressed="${st.plates.includes(p)}">${f(p)} kg</button>`).join('')}</div></div>
        <label class="check"><input type="checkbox" data-setting="beep" ${st.beep ? 'checked' : ''}><span class="grow">Beep for rest and stretch timers</span></label>
        <label class="check"><input type="checkbox" data-setting="keepAwake" ${st.keepAwake ? 'checked' : ''}><span class="grow">Keep the screen on during a session</span></label>
        <label class="check"><input type="checkbox" data-setting="hipCheck" ${st.hipCheck !== false ? 'checked' : ''}><span class="grow">Ask about hip and lower back stiffness each morning</span></label>
      </div>

      <h4>Food targets</h4>
      ${targetsPanel()}

      <h4 id="ai-setup">Claude: plate photos and meal ideas</h4>
      ${aiPanel()}

      <h4>Your exercises</h4>
      <div class="panel">
        ${excluded.length ? `<p class="lbl">Never suggested</p>${excluded.map(id => `<div class="check"><span class="grow">${esc(ex(id) ? ex(id).name : id)}</span><button type="button" class="btn" style="min-height:38px" data-action="unexclude" data-ex="${id}">Bring back</button></div>`).join('')}<div class="rule"></div>` : ''}
        ${stEx.length ? `<p class="lbl">Stretches never suggested</p>${stEx.map(id => `<div class="check"><span class="grow">${esc(S.get(id) ? S.get(id).name : id)}</span><button type="button" class="btn" style="min-height:38px" data-action="st-unexclude" data-ex="${id}">Bring back</button></div>`).join('')}<div class="rule"></div>` : ''}
        ${state.custom.length ? `<p class="lbl">Added by you</p>${state.custom.map(c => `<div class="check"><span class="grow">${esc(c.name)} <span class="small">${esc(SLOT_NAMES[c.slots[0]] || '')}</span></span><button type="button" class="btn danger" style="min-height:38px" data-action="del-custom" data-ex="${c.id}">Delete</button></div>`).join('')}<div class="rule"></div>` : ''}
        <p class="lbl">Add a machine or exercise</p>
        <label class="field"><span>Name</span><input type="text" id="c-name" placeholder="e.g. Iso-lateral high row"></label>
        <label class="field"><span>Machine (optional)</span><input type="text" id="c-machine" placeholder="e.g. Hammer Strength"></label>
        <label class="field"><span>Its job in a session</span><select id="c-slot">${Object.keys(SLOT_NAMES).map(k => `<option value="${k}">${SLOT_NAMES[k]}</option>`).join('')}</select></label>
        <label class="field"><span>Main muscle group</span><select id="c-muscle">${E.MUSCLES.map(m => `<option value="${m.id}">${m.name}</option>`).join('')}</select></label>
        <label class="field"><span>Type</span><select id="c-kind"><option value="compound">Compound (several joints)</option><option value="isolation">Isolation (one joint)</option></select></label>
        <label class="field"><span>How it's loaded</span><select id="c-load"><option value="plates">Plates (log total kg)</option><option value="stack">Pin-loaded stack</option><option value="barbell">Barbell</option><option value="dumbbell">Dumbbells (kg each)</option><option value="bodyweight">Bodyweight</option></select></label>
        <button type="button" class="btn primary block" data-action="add-custom">Add exercise</button>
      </div>

      <h4>Cloud saving</h4>
      <div class="panel" id="cloudpanel">${cloudPanel()}</div>

      <h4>Your data</h4>
      <div class="panel">
        <p class="sub">${Cloud && Cloud.signedIn() ? 'Your data is kept on this phone and copied to your Google cloud.' : 'Your data is kept on this phone only. Back up now and then, or set up cloud saving above.'}</p>
        <div class="stack-gap" style="margin-top:12px">
          <button type="button" class="btn block" data-action="backup">Back up to a file</button>
          <label class="btn block" style="cursor:pointer">Restore from a backup<input type="file" accept="application/json,.json" data-action="restore" hidden></label>
          <button type="button" class="btn block" data-action="copy-claude">Copy the last 14 days for Claude</button>
          <button type="button" class="btn block danger" data-action="erase">Erase all data</button>
        </div>
      </div>
      <p class="small" style="margin:18px 0">Rebuild 1.8. Session and stretch plans are general training guidance, not medical advice.</p>`;
  }

  async function backup() {
    const json = JSON.stringify(state, null, 1);
    const name = `rebuild-backup-${new Date().toISOString().slice(0, 10)}.json`;
    try {
      const file = new File([json], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Rebuild backup' }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); toast('Copied. Paste it into a chat with Claude.'); }
    catch (e) {
      openSheet(`<h3>Copy this text</h3><p class="small">Your browser blocked automatic copying. Select all and copy.</p><textarea readonly style="height:50vh">${esc(text)}</textarea><div style="height:10px"></div><button type="button" class="btn block" data-action="close-sheet">Close</button>`);
    }
  }

  /* ------------------------------------------------------------ events */
  document.addEventListener('click', ev => {
    const tabBtn = ev.target.closest('[data-tab]');
    if (tabBtn && document.body.classList.contains('reporting')) { document.body.classList.remove('reporting'); const rp = document.getElementById('report'); if (rp) rp.remove(); }
    if (tabBtn) { if (tabBtn.dataset.tab === 'train' && ui.tab === 'train') ui.dash = !state.active ? false : !ui.dash; if (tabBtn.dataset.tab === 'stretch' && ui.tab === 'stretch') ui.sSummary = null; ui.tab = tabBtn.dataset.tab; closeSheet(); save(); render(); window.scrollTo(0, 0); return; }
    const el = ev.target.closest('[data-action]');
    if (!el || el.tagName === 'SELECT' || el.tagName === 'INPUT') return;
    const a = el.dataset.action, i = el.dataset.i != null ? +el.dataset.i : null, v = el.dataset.v;
    const s = state.active;
    switch (a) {
      case 'minutes': ui.minutes = +v; save(); renderTrain(); break;
      case 'focus': ui.focus = v; save(); renderTrain(); break;
      case 'readiness': ui.readiness = v; save(); renderTrain(); break;
      case 'start-next': {
        const p = previewSession();
        if (!p.items.length) { toast('No exercises match your equipment. Check Setup.'); break; }
        state.active = p; ui.preview = null; ui.dash = false;
        save(true); render(); window.scrollTo(0, 0); break;
      }
      case 'resume': ui.dash = false; render(); window.scrollTo(0, 0); break;
      case 'to-dash': ui.dash = true; render(); window.scrollTo(0, 0); break;
      case 'howto': howSheet(el.dataset.ex, el.dataset.back != null ? +el.dataset.back : null); break;
      case 'swap-more': swapSheet(i, true); break;
      case 'discard':
        if (confirm('Discard this session? Nothing from it will be saved.')) { state.active = null; ui.dash = false; rest = null; tickRest(); releaseWake(); save(true); render(); window.scrollTo(0, 0); }
        break;
      case 'finish': finish(); break;
      case 'tick': { const row = el.closest('.set'); onTick(+row.dataset.i, +row.dataset.k); break; }
      case 'w-': case 'w+': case 'r-': case 'r+': {
        const row = el.closest('.set'), ii = +row.dataset.i, k = +row.dataset.k, it = s.items[ii], x = it.log[k], e = ex(it.exId);
        if (a[0] === 'w') {
          const cur = x.w != null ? x.w : (it.weight != null ? it.weight : 0);
          x.w = Math.max(0, Math.round((cur + (a === 'w+' ? 1 : -1) * stepFor(e)) * 100) / 100);
          row.querySelector('[data-field="w"]').value = f(x.w);
        } else {
          const cur = x.r != null ? x.r : (it.target[k] != null ? it.target[k] : it.lo);
          x.r = Math.max(0, cur + (a === 'r+' ? 1 : -1));
          row.querySelector('[data-field="r"]').value = x.r;
        }
        save(); break;
      }
      case 'effort': s.items[i].effort = v; save(); rerenderItem(i); break;
      case 'add-set': { const it = s.items[i]; const lastW = it.log.length ? it.log[it.log.length - 1].w : it.weight; it.log.push({ w: lastW, r: null, done: false }); it.target.push(it.target[it.target.length - 1] || it.lo); it.sets = it.log.length; save(); rerenderItem(i); break; }
      case 'del-set': { const it = s.items[i]; if (it.log.length > 1) { it.log.pop(); it.target.pop(); it.sets = it.log.length; } save(); rerenderItem(i); break; }
      case 'swap': swapSheet(i); break;
      case 'swap-to': E.swapItem(state, s, i, el.dataset.ex, Date.now()); save(); closeSheet(); renderSession(); break;
      case 'not-at-gym': {
        const e = ex(s.items[i].exId); machineIds(e).forEach(id => { state.settings.equipment[id] = false; });
        const rep = bestReplacement(i);
        if (rep) { E.swapItem(state, s, i, rep.id, Date.now()); toast(`Unticked. Swapped to ${rep.name}.`); }
        else { s.items.splice(i, 1); toast('Unticked and removed.'); }
        save(); closeSheet(); renderSession(); break;
      }
      case 'exclude': {
        const e = ex(s.items[i].exId); state.prefs.excluded[e.id] = true;
        const rep = bestReplacement(i);
        if (rep) E.swapItem(state, s, i, rep.id, Date.now()); else s.items.splice(i, 1);
        save(); closeSheet(); renderSession(); toast(`${e.name} won't be suggested again.`); break;
      }
      case 'remove-item': s.items.splice(i, 1); if (s.items[i] && s.items[i].superset) s.items[i].superset = null; if (s.items[i - 1] && s.items[i - 1].superset === 'a') s.items[i - 1].superset = null; s.estMinutes = E.estimateMinutes(state, s); save(); closeSheet(); renderSession(); break;
      case 'add-ex': addSheet(); break;
      case 'add-muscle': addSheet(v); break;
      case 'add-to': E.addExercise(state, s, el.dataset.ex, Date.now()); save(); closeSheet(); renderSession(); setTimeout(() => { const last = document.getElementById('ex-' + (s.items.length - 1)); if (last) last.scrollIntoView({ block: 'center' }); }, 50); break;
      case 'close-sheet': closeSheet(); break;
      case 'rest-add': if (rest) { rest.end = Math.max(rest.end, Date.now()) + 30000; rest.total += 30000; rest.beeped = false; tickRest(); } break;
      case 'rest-skip': rest = null; tickRest(); break;
      case 'summary-done': ui.summary = null; render(); break;
      case 'hist-open': histSheet(el.dataset.id, false); break;
      case 'hist-edit': histSheet(el.dataset.id, true); break;
      case 'hist-save': {
        const ses = state.sessions.find(x => x.id === el.dataset.id);
        document.querySelectorAll('[data-hfield]').forEach(inp => {
          const x = ses.items[+inp.dataset.i].log[+inp.dataset.k];
          const val = inp.dataset.hfield === 'w' ? parseFloat(inp.value.replace(',', '.')) : parseInt(inp.value, 10);
          if (!isNaN(val)) x[inp.dataset.hfield] = val;
        });
        ses.totals = E.sessionTotals(state, ses); ses.updatedAt = Date.now(); save(true); histSheet(ses.id, false); renderHistory(); toast('Changes saved.'); break;
      }
      case 'hist-del':
        if (confirm('Delete this session for good?')) { state.sessions = state.sessions.filter(x => x.id !== el.dataset.id); state.deleted = (state.deleted || []).concat([{ id: el.dataset.id, t: Date.now() }]); save(true); closeSheet(); renderHistory(); }
        break;
      case 'toggle-table': ui.tables[v] = !ui.tables[v]; renderProgress(); break;
      case 'eq-all': { const g = E.EQUIPMENT_GROUPS.find(x => x.id === el.dataset.g); g.items.forEach(it => { state.settings.equipment[it.id] = v === '1'; }); save(); renderSetupKeepOpen(g.id); break; }
      case 'set-goal': state.settings.weeklyGoal = +v; save(); renderSetup(); break;
      case 'set-repfocus': state.settings.repFocus = v; save(); renderSetup(); break;
      case 'set-restc': state.settings.restCompound = +v; save(); renderSetup(); break;
      case 'set-resti': state.settings.restIsolation = +v; save(); renderSetup(); break;
      case 'set-db': state.settings.dbStep = +v; save(); renderSetup(); break;
      case 'set-bar': state.settings.barWeight = +v; save(); renderSetup(); break;
      case 'toggle-plate': {
        const p = +v, pl = state.settings.plates;
        if (pl.includes(p)) { if (pl.length > 1) state.settings.plates = pl.filter(x => x !== p); } else state.settings.plates = pl.concat([p]).sort((a, b) => b - a);
        save(); renderSetup(); break;
      }
      case 'unexclude': delete state.prefs.excluded[el.dataset.ex]; save(); renderSetup(); break;
      case 'del-custom': if (confirm('Delete this exercise? Its logged sets stay in your history but will no longer show a name.')) { state.custom = state.custom.filter(c => c.id !== el.dataset.ex); save(); renderSetup(); } break;
      case 'add-custom': {
        const name = $('#c-name').value.trim();
        if (!name) { toast('Give the exercise a name.'); $('#c-name').focus(); break; }
        const slot = $('#c-slot').value;
        state.custom.push({ id: 'c_' + Date.now().toString(36), name, machine: $('#c-machine').value.trim(), primary: $('#c-muscle').value, secondary: [], slots: [slot], kind: $('#c-kind').value, load: $('#c-load').value, custom: true });
        save(true); renderSetup(); toast(`${name} added. The planner can now use it for ${SLOT_NAMES[slot].toLowerCase()}.`); break;
      }
      case 'hip-rate': hipSheet(null, v === '1' ? true : v === '0' ? false : null); break;
      case 'hip-skip': H.skipToday(state, Date.now()); save(true); render(); toast('No check today.'); break;
      case 'hip-edit': hipSheet(el.dataset.id); break;
      case 'hip-tr': {
        el.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
        const yes = v === '1', f2 = $('#hip-act-f'), rc = $('#hip-recent');
        if (f2) f2.hidden = !yes; if (rc) rc.hidden = !yes;
        break;
      }
      case 'hip-act': { const inp = $('#hip-act'); if (inp) inp.value = v; break; }
      case 'hip-save': hipSaveFromSheet(el.dataset.id); break;
      case 'hip-del': if (confirm('Delete this hip check?')) { H.remove(state, el.dataset.id, Date.now()); save(true); closeSheet(); render(); } break;
      case 'hip-list': hipListSheet(); break;
      case 'hip-days': ui.hipDays = v === 'all' ? 'all' : +v; renderProgress(); break;
      case 'hip-csv': hipCSV(); break;
      case 'hip-report': hipReport(); break;
      case 'report-days': hipReport(v === 'all' ? 'all' : +v); break;
      case 'report-print': window.print(); break;
      case 'report-close': closeReport(); break;
      case 'f-day': { const nk = F.addDaysKey(fDay(), +v), today = F.dayKey(Date.now()); ui.fday = nk >= today ? null : nk; renderFood(); renderTop(); window.scrollTo(0, 0); break; }
      case 'f-pickday': openSheet(`<h3>Go to a day</h3><input type="date" id="f-date" value="${fDay()}" max="${F.dayKey(Date.now())}"><div style="height:12px"></div><button type="button" class="btn primary block" data-action="f-goday">Go</button><button type="button" class="btn ghost block" data-action="f-goday" data-v="today">Today</button>`); break;
      case 'f-goday': { const val = v === 'today' ? '' : ($('#f-date') || {}).value; ui.fday = val && val < F.dayKey(Date.now()) ? val : null; closeSheet(); renderFood(); renderTop(); window.scrollTo(0, 0); break; }
      case 'f-add': addSheet(v); break;
      case 'f-meal': el.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === el))); ui.fmeal = v; break;
      case 'f-pick': amountSheet(el.dataset.id); break;
      case 'f-fav': {
        const fd = state.food.foods.find(x => x.id === el.dataset.id); if (!fd) break;
        fd.fav = !fd.fav; fd.updatedAt = Date.now(); save();
        if ($('#f-results')) addSheetResults($('#f-q').value); else el.textContent = fd.fav ? '★ Favourite' : '☆ Favourite';
        break;
      }
      case 'f-serv': { const a2 = $('#f-amt'); a2.value = F.fmtNum(+v); a2.dispatchEvent(new Event('input')); break; }
      case 'f-log': {
        const fd = state.food.foods.find(x => x.id === el.dataset.id), amt = +String($('#f-amt').value).replace(',', '.');
        if (!fd || !(amt > 0)) { toast('Enter how much you had.'); break; }
        const now = Date.now(), meal = pickedMeal();
        F.logFood(state, fd, amt, meal, F.entryTime(fDay(), now), now); save(true); render();
        addSheet(meal); toast(`${fd.name} added to ${F.MEAL_NAME[meal].toLowerCase()}.`); break;
      }
      case 'f-entry': entrySheet(el.dataset.id); break;
      case 'f-saveentry': {
        const ch = { meal: pickedMeal() }, ta = $('#f-amt'), tt = $('#f-t');
        if (ta) { const amt = +String(ta.value).replace(',', '.'); if (!(amt >= 0)) { toast('Enter how much you had.'); break; } ch.amount = amt; }
        if (tt && tt.value) { const t2 = new Date(tt.value).getTime(); if (!isNaN(t2)) ch.t = t2; }
        F.updateEntry(state, el.dataset.id, ch, Date.now()); save(true); closeSheet(); render(); break;
      }
      case 'f-delentry': F.removeEntry(state, el.dataset.id, Date.now()); save(true); closeSheet(); render(); toast('Entry deleted.'); break;
      case 'f-again': { const hit = F.findEntry(state, el.dataset.id); if (hit) { const now = Date.now(); F.copyEntries(state, [hit.e], F.dayKey(now), hit.e.meal, now); save(true); closeSheet(); render(); toast('Added to today.'); } break; }
      case 'f-new': foodForm(null); break;
      case 'f-scan': scanSheet(); break;
      case 'ai-photo': photoSheet(); break;
      case 'ai-cancel': if (ui.aiCtl) ui.aiCtl.abort(); ui.aiCtl = null; photoSheet(); break;
      case 'ai-again': photoSheet(); break;
      case 'ai-plate-add': plateAdd(); break;
      case 'ai-suggest': suggestSheet(); break;
      case 'ai-suggest-go': suggestRun(); break;
      case 'ai-logidea': ideaLog(+v); break;
      case 'ai-savekey': {
        const k2 = ($('#ai-key') || {}).value.trim();
        if (!/^sk-ant-[\w-]{20,}$/.test(k2)) { toast('That doesn\'t look like a Claude API key. It starts with sk-ant-.'); break; }
        localStorage.setItem(AI_KEY, k2); render(); toast('Key saved on this phone.'); break;
      }
      case 'ai-forget': if (confirm('Remove the Claude API key from this phone?')) { localStorage.removeItem(AI_KEY); render(); toast('Key removed.'); } break;
      case 'sc-type': {
        const c = F.checkBarcode($('#sc-code').value);
        if (!c) { toast('Type all the numbers under the bars (8, 12 or 13 digits).'); $('#sc-code').focus(); break; }
        lookupBarcode(c); break;
      }
      case 'sc-retry': scanSheet(); break;
      case 'f-offsearch': { const q = ($('#f-q') || {}).value || ''; if (q.trim()) offSearch(q.trim(), false); break; }
      case 'f-offall': offSearch(ui.offQ, true); break;
      case 'f-offpick': { const fd = (ui.offResults || [])[+v]; if (fd) adoptOFF(fd); break; }
      case 'f-editfood': foodForm(el.dataset.id); break;
      case 'ff-basis': el.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === el))); ui.fbasis = v; break;
      case 'ff-save': foodFormSave(el.dataset.id || null); break;
      case 'ff-del': {
        const fd = state.food.foods.find(x => x.id === el.dataset.id);
        if (fd && confirm(`Remove ${fd.name} from your foods? Diary entries stay.`)) { fd.hidden = true; fd.fav = false; fd.updatedAt = Date.now(); save(true); closeSheet(); render(); }
        break;
      }
      case 'f-quick': quickSheet(null); break;
      case 'fq-save': {
        const n = readNutrients(); if (F.cleanNutrients(n).kcal == null) { toast('Enter the calories, at least.'); $('#fn-kcal').focus(); break; }
        const now = Date.now(), id = el.dataset.id;
        if (id) { const ch = { n, name: $('#fq-name').value, meal: pickedMeal() }, tt = $('#f-t'); if (tt && tt.value) ch.t = new Date(tt.value).getTime(); F.updateEntry(state, id, ch, now); }
        else F.logQuick(state, Object.assign({ name: $('#fq-name').value }, n), pickedMeal(), F.entryTime(fDay(), now), now);
        save(true); closeSheet(); render(); toast(id ? 'Saved.' : 'Added.'); break;
      }
      case 'f-drink': drinkSheet(); break;
      case 'fd-count': { const inp = $('#fd-n'); inp.value = F.fmtNum(Math.max(1, (+String(inp.value).replace(',', '.') || 1) + +v)); break; }
      case 'fd-log': case 'fd-custom': {
        const cnt = +String($('#fd-n').value).replace(',', '.') || 1, now = Date.now();
        let d;
        if (a === 'fd-log') d = F.DRINKS.find(x => x.id === v);
        else {
          const num = id => { const x = String($('#' + id).value).trim().replace(',', '.'); return x === '' ? null : +x; };
          const ml = num('fd-ml'), abv = num('fd-abv'), kcal = num('fd-kcal');
          if (!(ml > 0) || !(abv >= 0 && abv < 100)) { toast('Enter the volume and strength.'); break; }
          d = { name: $('#fd-name').value.trim() || `${ml} ml at ${abv}%`, ml, abv, kcal: kcal != null && kcal >= 0 ? kcal : null };
        }
        if (!d) break;
        const e = F.logDrink(state, d, cnt, pickedMeal(), F.entryTime(fDay(), now), now); save(true); closeSheet(); render();
        toast(`Added: ${F.fmtNum(e.units)} units, ${kc(e.n.kcal)} kcal.`); break;
      }
      case 'f-water': {
        let ml = +v;
        if (v === 'custom') { const r2 = prompt('How much water, in ml?', '330'); if (r2 == null) break; ml = +String(r2).replace(',', '.'); }
        if (!(ml > 0) || ml > 5000) { toast('Enter an amount in ml.'); break; }
        const now = Date.now(); F.logWater(state, ml, F.entryTime(fDay(), now), now); save(true); renderFood(); break;
      }
      case 'f-water-undo': F.removeEntry(state, el.dataset.id, Date.now()); save(true); renderFood(); break;
      case 'f-repeat': {
        const prev = F.previousMeal(state, fDay(), v); if (!prev) break;
        const n = F.copyEntries(state, prev.entries, fDay(), v, Date.now()); save(true); render(); toast(`Added ${n} item${n === 1 ? '' : 's'}.`); break;
      }
      case 'f-mealmenu': mealMenu(v); break;
      case 'f-savemeal': saveMealSheet(v); break;
      case 'fm-save': {
        const name = $('#fm-name').value.trim(); if (!name) { toast('Give the meal a name.'); $('#fm-name').focus(); break; }
        F.saveMeal(state, name, F.entriesOn(state, fDay()).filter(e => e.meal === v && e.kind !== 'water'), Date.now()); save(true); closeSheet(); render(); toast(`Saved “${name}”.`); break;
      }
      case 'f-copytoday': { const now = Date.now(), n = F.copyEntries(state, F.entriesOn(state, fDay()).filter(e => e.meal === v && e.kind !== 'water'), F.dayKey(now), v, now); save(true); closeSheet(); render(); toast(`Copied ${n} item${n === 1 ? '' : 's'} to today.`); break; }
      case 'f-clearmeal': {
        const es = F.entriesOn(state, fDay()).filter(e => e.meal === v && e.kind !== 'water');
        if (confirm(`Delete all ${es.length} entries from ${F.MEAL_NAME[v].toLowerCase()}?`)) { const now = Date.now(); es.forEach(e => F.removeEntry(state, e.id, now)); save(true); closeSheet(); render(); }
        break;
      }
      case 'f-logmeal': {
        const m = state.food.meals.find(x => x.id === el.dataset.id); if (!m) break;
        const now = Date.now(), meal = pickedMeal(), n = F.logMeal(state, m, meal, F.entryTime(fDay(), now), now); save(true); closeSheet(); render();
        toast(`Added ${m.name} (${n} item${n === 1 ? '' : 's'}) to ${F.MEAL_NAME[meal].toLowerCase()}.`); break;
      }
      case 'f-delmeal': {
        const m = state.food.meals.find(x => x.id === el.dataset.id);
        if (m && confirm(`Delete the saved meal “${m.name}”? Diary entries stay.`)) { state.food.meals = state.food.meals.filter(x => x !== m); state.deleted = (state.deleted || []).concat([{ id: m.id, t: Date.now() }]); save(true); addSheetResults($('#f-q').value); }
        break;
      }
      case 'f-csv': shareFile(F.csv(state), `food-diary-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv', 'Food diary'); break;
      case 'calc-open': calcSheet(null); break;
      case 'calc-sex': case 'calc-goal': case 'calc-preset': el.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === el))); calcRead(); calcSheet(ui.calcResult); break;
      case 'calc-run': {
        const c = calcRead();
        if (!(c.age >= 16 && c.age <= 100) || !(c.height >= 120 && c.height <= 230) || !(c.weight >= 35 && c.weight <= 300)) { toast('Enter your age, height in cm and weight in kg.'); break; }
        const pr = F.PRESETS[c.preset] || F.PRESETS.glucose;
        calcSheet(F.calculate({ sex: c.sex, age: c.age, height: c.height, weight: c.weight, bodyFat: c.bodyFat, activity: c.activity, goal: c.goal, method: c.method, surplus: c.surplus, deficit: c.deficit, proteinPerKg: pr.proteinPerKg, fatPercent: pr.fatPercent }));
        const sb = $('#sheet'); if (sb) sb.scrollTop = sb.scrollHeight; break;
      }
      case 'calc-apply': {
        const r2 = ui.calcResult; if (!r2) break;
        state.settings.targets = Object.assign(F.targets(state), { kcal: r2.kcal, protein: r2.protein, carbs: r2.carbs, fat: r2.fat });
        save(true); closeSheet(); render(); toast('Targets updated.'); break;
      }
      case 'backup': backup(); break;
      case 'copy-claude': copyText(E.exportSummary(state, 14, Date.now()) + stretchSummaryText(14) + H.summaryText(state, 14, Date.now()) + F.summaryText(state, 14, Date.now())); break;
      case 'erase': {
        const inCloud = Cloud && Cloud.signedIn();
        const msg = inCloud ? 'Erase every session, setting and exercise on this phone AND in your cloud copy? This cannot be undone.'
          : 'Erase every session, setting and exercise on this phone? This cannot be undone.' + (Cloud && Cloud.isConfigured() ? ' Your cloud copy is not affected while you are signed out.' : '');
        if (confirm(msg) && confirm('Are you sure? Consider backing up first.')) {
          const now = Date.now();
          const gone = state.sessions.map(x => ({ id: x.id, t: now })).concat((state.mobility || []).map(x => ({ id: x.id, t: now }))).concat((state.hips || []).map(x => ({ id: x.id, t: now }))).concat(state.deleted || []);
          player = null; tickStretch();
          try { localStorage.removeItem(AI_KEY); } catch (e) { /* ignore */ }
          state = E.newState();
          if (inCloud) { state.deleted = gone; state.profileUpdatedAt = now; state.activeUpdatedAt = now; }
          save(true); render(); toast(inCloud ? 'All data erased here and in the cloud.' : 'All data erased.');
        }
        break;
      }
      case 'st-minutes': ui.sMinutes = +v; ui.sPreview = null; save(); renderStretch(); break;
      case 'st-newmix': ui.sSalt++; ui.sPreview = null; renderStretch(); break;
      case 'st-all': { const plan = sPlan(); const j = nextUndone(plan, 0); if (j < 0) { toast('Everything is done. Tap Finish and save.'); break; } startPlayer(j, 'all'); break; }
      case 'st-play': if (player && player.i === i) { player = null; releaseWakeIfIdle(); tickStretch(); renderStretch(); } else startPlayer(i, 'one'); break;
      case 'st-pause': if (player) { if (player.paused) { player.end = Date.now() + player.left; player.paused = false; } else { player.left = Math.max(0, player.end - Date.now()); player.paused = true; } tickStretch(); } break;
      case 'st-skip': if (player) { if (player.paused) player.paused = false; player.end = Date.now(); tickStretch(); } break;
      case 'st-stop': player = null; releaseWakeIfIdle(); tickStretch(); renderStretch(); break;
      case 'st-tick': {
        const plan = ensureStretch(); const it = plan.items[i]; if (!it) break;
        it.done = !it.done; if (player && player.i === i) { player = null; releaseWakeIfIdle(); tickStretch(); }
        save(true); renderStretch(); break;
      }
      case 'st-how': stHowSheet(el.dataset.ex || sPlan().items[i].exId, el.dataset.back != null ? +el.dataset.back : null); break;
      case 'st-swap': stSwapSheet(i); break;
      case 'st-swap-to': {
        const plan = sPlan(); const cur = player ? plan.items[player.i] : null;
        if (player && player.i === i) { player = null; tickStretch(); }
        S.swap(plan, i, el.dataset.ex); if (player) player.i = plan.items.indexOf(cur);
        if (state.stretchActive) save(true); closeSheet(); renderStretch(); break;
      }
      case 'st-exclude': {
        const plan = sPlan(); const x = S.get(plan.items[i].exId);
        state.prefs.stretchExcluded = Object.assign({}, state.prefs.stretchExcluded, { [x.id]: true });
        const alt = S.alternatives(state, plan, i, Date.now())[0];
        const cur = player ? plan.items[player.i] : null;
        if (player && player.i === i) { player = null; tickStretch(); }
        if (alt) S.swap(plan, i, alt.id); else { plan.items.splice(i, 1); S.finish(plan); }
        if (player) player.i = plan.items.indexOf(cur);
        save(true); closeSheet(); renderStretch(); toast(`${x.name} won't be suggested again.`); break;
      }
      case 'st-remove': {
        const plan = sPlan(); const cur = player ? plan.items[player.i] : null;
        if (player && player.i === i) { player = null; tickStretch(); }
        plan.items.splice(i, 1); S.finish(plan); if (player) player.i = plan.items.indexOf(cur);
        if (state.stretchActive) save(true); closeSheet(); renderStretch(); break;
      }
      case 'st-finish': finishStretch(); break;
      case 'st-discard':
        if (confirm('Discard this stretch session? Nothing from it will be saved.')) { state.stretchActive = null; player = null; ui.sPreview = null; releaseWakeIfIdle(); tickStretch(); save(true); render(); window.scrollTo(0, 0); }
        break;
      case 'st-summary-done': ui.sSummary = null; renderStretch(); window.scrollTo(0, 0); break;
      case 'st-hist': stHistSheet(el.dataset.id); break;
      case 'st-hist-del':
        if (confirm('Delete this stretch session for good?')) { state.mobility = (state.mobility || []).filter(x => x.id !== el.dataset.id); state.deleted = (state.deleted || []).concat([{ id: el.dataset.id, t: Date.now() }]); ui.sPreview = null; save(true); closeSheet(); renderHistory(); }
        break;
      case 'st-unexclude': { const ex2 = Object.assign({}, state.prefs.stretchExcluded); delete ex2[el.dataset.ex]; state.prefs.stretchExcluded = ex2; ui.sPreview = null; save(); renderSetup(); break; }
      case 'cloud-signin': cloudSignIn(); break;
      case 'cloud-reset': cloudReset(); break;
      case 'cloud-signout':
        if (confirm('Sign out? Your data stays on this phone; changes will not upload until you sign in again.')) Cloud.signOut().then(renderCloudPanel);
        break;
      case 'cloud-sync': Cloud.sync({ full: true }); break;
      case 'cloud-config': {
        const ok = Cloud && Cloud.saveConfig($('#cloud-cfg').value);
        if (!ok) { toast('That doesn\'t look like a Firebase config block. Copy the whole firebaseConfig section.'); break; }
        toast('Settings saved. Restarting…'); setTimeout(() => location.reload(), 600); break;
      }
    }
  });
  function renderSetupKeepOpen(gid) {
    const idx = E.EQUIPMENT_GROUPS.findIndex(g => g.id === gid);
    renderSetup();
    const d = document.querySelectorAll('details.group')[idx]; if (d) d.open = true;
  }

  document.addEventListener('input', ev => {
    const t = ev.target;
    if (t.dataset.field && state.active) {
      const row = t.closest('.set'); const it = state.active.items[+row.dataset.i]; const x = it.log[+row.dataset.k];
      if (t.dataset.field === 'w') { const v = parseFloat(t.value.replace(',', '.')); x.w = isNaN(v) ? null : v; }
      else { const v = parseInt(t.value, 10); x.r = isNaN(v) ? null : v; }
      save();
    }
  });
  document.addEventListener('change', ev => {
    const t = ev.target;
    if (t.dataset.eq) {
      state.settings.equipment[t.dataset.eq] = t.checked; save();
      const d = t.closest('details'); const sm = d && d.querySelector('summary .small');
      if (sm) { const g = E.EQUIPMENT_GROUPS.find(x => x.items.some(i => i.id === t.dataset.eq)); sm.textContent = `${g.items.filter(i => state.settings.equipment[i.id]).length} of ${g.items.length} ticked`; }
    } else if (t.dataset.setting) { state.settings[t.dataset.setting] = t.checked; save(); }
    else if (t.dataset.target) {
      const key = t.dataset.target, val = +String(t.value).replace(',', '.');
      if (!(val >= 0) || String(t.value).trim() === '') { toast('Enter a number.'); t.value = F.fmtNum(key === 'waterMl' ? F.targets(state)[key] / 1000 : F.targets(state)[key]); return; }
      state.settings.targets = Object.assign(F.targets(state), { [key]: key === 'waterMl' ? Math.round(val * 1000) : val }); save();
    }
    else if (t.id === 'ai-notes') { state.settings.foodNotes = t.value.trim(); state.profileUpdatedAt = Date.now(); save(); toast('Saved.'); }
    else if (t.dataset.action === 'progress-ex') { ui.progressEx = t.value; save(); renderProgress(); }
    else if (t.dataset.action === 'restore' && t.files && t.files[0]) {
      const r = new FileReader();
      r.onload = () => {
        try {
          const data = JSON.parse(r.result);
          if (!data || !Array.isArray(data.sessions)) throw new Error('not a backup');
          if (!confirm(`Replace everything on this device with the backup (${data.sessions.length} sessions)?`)) return;
          player = null; tickStretch();
          state = E.normalise(data); state.profileUpdatedAt = Date.now(); state.activeUpdatedAt = Date.now(); state._profileSig = null; state._activeSig = null;
          save(true); render(); toast('Backup restored.');
        } catch (e) { toast('That file is not a Rebuild backup.'); }
      };
      r.readAsText(t.files[0]); t.value = '';
    }
  });
  document.addEventListener('focusin', ev => { if (ev.target.dataset && ev.target.dataset.field) ev.target.select && setTimeout(() => ev.target.select(), 0); });

  /* ------------------------------------------------------------ offline */
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
    let had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').catch(() => { /* offline support unavailable */ });
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) toast('Rebuild has been updated.'); had = true; });
  }

  /* ------------------------------------------------------------ cloud saving */
  function hhmm(t) { return new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); }
  function cloudLine() {
    if (!Cloud) return '<span class="dot off"></span>Saved on this phone only.';
    const st = Cloud.status;
    switch (st.state) {
      case 'unconfigured': return '<span class="dot off"></span>Saved on this phone only. Set up cloud saving in Setup.';
      case 'signed-out': return '<span class="dot off"></span>Saved on this phone. Sign in on the Setup tab to save to the cloud.';
      case 'syncing': return '<span class="dot busy"></span>Saving to the cloud…';
      case 'synced': return `<span class="dot ok"></span>Saved to the cloud at ${hhmm(st.at)}`;
      case 'offline': return '<span class="dot wait"></span>No signal: saved on this phone, will upload automatically.';
      default: return `<span class="dot bad"></span>${esc(st.message || 'Cloud problem.')}`;
    }
  }
  function cloudPanel() {
    if (!Cloud) return '<p class="sub">Cloud saving could not load on this device. Your data is still saved on this phone.</p>';
    const st = Cloud.status;
    if (st.state === 'unconfigured') return `
      <p class="sub">Not set up yet. Follow the cloud steps in the setup guide, then either update <b>cloud-config.js</b> in GitHub or paste the <b>firebaseConfig</b> block from Firebase here.</p>
      <label class="field"><span>Firebase config</span><textarea id="cloud-cfg" spellcheck="false" autocapitalize="off" placeholder="const firebaseConfig = { apiKey: &quot;…&quot;, … };"></textarea></label>
      <button type="button" class="btn block" data-action="cloud-config">Save settings</button>`;
    if (!Cloud.signedIn()) return `
      <p class="sub">Sign in with the email and password you added in Firebase. Your data on this phone is combined with your cloud copy.</p>
      <label class="field"><span>Email</span><input type="email" id="cloud-email" autocomplete="username" autocapitalize="off" inputmode="email"></label>
      <label class="field"><span>Password</span><input type="password" id="cloud-pass" autocomplete="current-password"></label>
      <p class="small" id="cloud-msg" role="alert">${st.state === 'error' ? esc(st.message) : ''}</p>
      <button type="button" class="btn primary block" data-action="cloud-signin">Sign in</button>
      <div class="row" style="justify-content:center"><button type="button" class="linkish" data-action="cloud-reset">Forgotten password</button></div>`;
    return `
      <p class="sub">Signed in as <b>${esc(st.email || '')}</b>.</p>
      <p class="cloudline" style="margin:8px 0 12px">${cloudLine()}</p>
      <div class="row"><button type="button" class="btn grow" data-action="cloud-sync">Sync now</button><button type="button" class="btn grow" data-action="cloud-signout">Sign out</button></div>`;
  }
  function renderCloudPanel() {
    const p = document.getElementById('cloudpanel');
    if (p && !(p.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName))) p.innerHTML = cloudPanel();
    const l = document.getElementById('cloudline'); if (l) l.innerHTML = cloudLine();
  }
  async function cloudSignIn() {
    const email = ($('#cloud-email') || {}).value || '', pass = ($('#cloud-pass') || {}).value || '';
    const msg = $('#cloud-msg');
    if (!email || !pass) { if (msg) msg.textContent = 'Enter your email and password.'; return; }
    const btn = document.querySelector('[data-action="cloud-signin"]'); if (btn) { btn.disabled = true; btn.textContent = 'Signing in…'; }
    try { await Cloud.signIn(email, pass); if (document.activeElement) document.activeElement.blur(); renderCloudPanel(); toast('Signed in. Your data is being saved to the cloud.'); }
    catch (e) { if (msg) msg.textContent = e.message; if (btn) { btn.disabled = false; btn.textContent = 'Sign in'; } }
  }
  async function cloudReset() {
    const email = ($('#cloud-email') || {}).value || '';
    const msg = $('#cloud-msg');
    if (!email) { if (msg) msg.textContent = 'Enter your email first, then tap Forgotten password.'; return; }
    try { await Cloud.resetPassword(email); if (msg) msg.textContent = 'If that address has an account, a reset email is on its way.'; }
    catch (e) { if (msg) msg.textContent = e.message; }
  }
  let pendingRender = false;
  function busyTyping() { const a = document.activeElement; return a && /INPUT|TEXTAREA|SELECT/.test(a.tagName); }
  document.addEventListener('focusout', () => { if (pendingRender) setTimeout(() => { if (!busyTyping() && pendingRender) { pendingRender = false; render(); } }, 50); });

  render();
  requestWake();
  if (Cloud) Cloud.start({
    get: () => state,
    set: merged => {
      state = E.normalise(merged);
      ui.preview = null;
      write(true);
      if (busyTyping()) pendingRender = true; else render();
    },
    persist: () => write(true),
    onStatus: renderCloudPanel
  });
})();
