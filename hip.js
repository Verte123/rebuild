/* Rebuild — hip and lower back check
 * A morning stiffness score (1 = none, 10 = severe) linked to the training the day before.
 * Pure functions over the plain state object, so the same code runs in the browser and under Node.
 *
 * state.hips:      [{ id, t, score, notes, trained, workout, sessionIds, updatedAt }]
 *                  trained: true / false, or null when not known
 *                  workout: what was done the day before, e.g. "Lower body A, 52 min" or "Rugby training"
 * state.hipSkips:  ['2026-12-17', ...]  days the card was dismissed (kept for two weeks)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Hip = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const pad = n => String(n).padStart(2, '0');
  function dayKey(t) { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function startOfDay(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  // Calendar days, so a clock change doesn't shift the result.
  function addDays(t, n) { const d = new Date(startOfDay(t)); d.setDate(d.getDate() + n); return d.getTime(); }

  function list(state) { return (state.hips || []).slice().sort((a, b) => a.t - b.t); }
  function checkOn(state, t) { const k = dayKey(t); return (state.hips || []).find(h => dayKey(h.t) === k) || null; }

  // Gym sessions finished on the calendar day before `t`.
  function trainingDayBefore(state, t, sessionName) {
    const to = startOfDay(t), from = addDays(t, -1);
    return (state.sessions || []).filter(s => s.end && s.end >= from && s.end < to).sort((a, b) => a.end - b.end).map(s => {
      const mins = s.start ? Math.round((s.end - s.start) / 60000) : (s.totals && s.totals.minutes);
      return { id: s.id, text: (sessionName ? sessionName(s) : 'Gym session') + (mins ? `, ${mins} min` : '') };
    });
  }

  function enabled(state) { return !(state.settings && state.settings.hipCheck === false); }

  // What the Home screen card should ask today, or null.
  function card(state, now, sessionName) {
    if (!enabled(state)) return null;
    if (checkOn(state, now)) return null;
    if ((state.hipSkips || []).includes(dayKey(now))) return null;
    const done = trainingDayBefore(state, now, sessionName);
    return done.length ? { kind: 'rate', workout: done.map(d => d.text).join(' and '), sessionIds: done.map(d => d.id) } : { kind: 'ask' };
  }

  function skipToday(state, now) {
    const cutoff = dayKey(addDays(now, -14)), today = dayKey(now);
    state.hipSkips = (state.hipSkips || []).filter(k => k >= cutoff && k !== today).concat([today]);
  }

  // Add or update a check. `input`: { id?, t, score, notes, trained, activity }.
  function save(state, input, now, sessionName) {
    const score = Math.max(1, Math.min(10, Math.round(+input.score || 1)));
    const done = trainingDayBefore(state, input.t, sessionName);
    let trained = input.trained == null ? null : !!input.trained;
    if (done.length) trained = true;
    const activity = String(input.activity || '').trim();
    const rec = {
      id: input.id || 'h_' + now.toString(36) + Math.random().toString(36).slice(2, 6),
      t: input.t, score, notes: String(input.notes || '').trim(), trained,
      workout: done.length ? done.map(d => d.text).join(' and ') + (activity ? '; ' + activity : '') : (trained ? activity : ''),
      sessionIds: done.map(d => d.id), updatedAt: now
    };
    // One check per day: a new check on a day that has one replaces it.
    const k = dayKey(rec.t);
    const clash = (state.hips || []).filter(h => h.id !== rec.id && dayKey(h.t) === k).map(h => h.id);
    state.hips = (state.hips || []).filter(h => h.id !== rec.id && !clash.includes(h.id)).concat([rec]).sort((a, b) => a.t - b.t);
    if (clash.length) state.deleted = (state.deleted || []).concat(clash.map(id => ({ id, t: now })));
    return rec;
  }

  function remove(state, id, now) {
    state.hips = (state.hips || []).filter(h => h.id !== id);
    state.deleted = (state.deleted || []).concat([{ id, t: now }]);
  }

  function avg(rows) { return rows.length ? rows.reduce((a, r) => a + r.score, 0) / rows.length : null; }
  function stats(rows) {
    return { count: rows.length, average: avg(rows), afterTraining: avg(rows.filter(r => r.trained === true)), afterRest: avg(rows.filter(r => r.trained !== true)) };
  }
  function inRange(state, days, now) {
    const all = list(state);
    if (!days) return all;
    const from = addDays(now, -(days - 1));
    return all.filter(h => h.t >= from);
  }

  const dGB = t => new Date(t).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const tGB = t => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  function quote(s) { s = String(s == null ? '' : s); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function trainedText(r) { return r.trained === true ? 'Yes' : r.trained === false ? 'No' : ''; }

  // Oldest first, UK dates, RFC 4180 quoting.
  function csv(rows) {
    const head = ['Date', 'Time', 'Stiffness (1-10)', 'Trained day before', 'Training', 'Notes'];
    return [head].concat(rows.slice().sort((a, b) => a.t - b.t).map(r => [dGB(r.t), tGB(r.t), r.score, trainedText(r), r.workout || '', r.notes || '']))
      .map(f => f.map(quote).join(',')).join('\r\n') + '\r\n';
  }

  function summaryText(state, days, now) {
    const rows = inRange(state, days, now);
    if (!rows.length) return '';
    const s = stats(rows), one = v => v == null ? '–' : (Math.round(v * 10) / 10).toString();
    return `\n\nHip and lower back stiffness, mornings (1 = none, 10 = severe), last ${days} days. Average ${one(s.average)}; after training ${one(s.afterTraining)}; after rest ${one(s.afterRest)}.\n` +
      rows.map(r => `${new Date(r.t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}: ${r.score}${r.trained === true ? ' (trained day before' + (r.workout ? ': ' + r.workout : '') + ')' : r.trained === false ? ' (rest day before)' : ''}${r.notes ? '. ' + r.notes : ''}`).join('\n');
  }

  return { dayKey, startOfDay, addDays, list, checkOn, trainingDayBefore, enabled, card, skipToday, save, remove, stats, inRange, csv, summaryText, trainedText };
});
