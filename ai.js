/* Rebuild — asking Claude about food
 * Two jobs: estimate what is on a plate from a photo, and suggest what to eat with what is left of the day's targets.
 * Rebuild has no server, so the phone calls the Claude API directly with the user's own API key, which is kept in
 * this phone's storage only (never in cloud saving). Replies are JSON that matches a schema, so they can be shown
 * as editable rows. Request building and reply checking are pure functions, so they can be tested.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AI = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MODEL = 'claude-opus-5-5';
  const URL = 'https://api.anthropic.com/v1/messages';
  const NUM = { type: 'number' };
  const NUTRIENTS = ['kcal', 'protein', 'carbs', 'fat', 'sat', 'fibre', 'sugars', 'salt'];
  const obj = (props, req) => ({ type: 'object', properties: props, required: req || Object.keys(props), additionalProperties: false });

  /* ------------------------------------------------------------ plate photo */
  const PLATE_SCHEMA = obj({
    items: { type: 'array', items: obj(Object.assign({ name: { type: 'string' }, grams: NUM }, Object.fromEntries(NUTRIENTS.map(k => [k, NUM])), {
      confidence: { type: 'string', enum: ['low', 'medium', 'high'] } })) },
    notes: { type: 'string' }
  });
  function plateRequest(base64, note) {
    const text = `Estimate the food in this photo for a UK food diary.
List each separate food or drink you can see as its own item, with a short plain name (for example "Roast chicken thigh, skin on", "Basmati rice, cooked"), your best estimate of the weight eaten in grams (ml for drinks), and the nutrients for that amount: kcal, protein, carbs, fat, saturated fat (sat), fibre, sugars and salt, all in grams except kcal. Use typical UK values (for example McCance and Widdowson or common UK packs). Include oil, butter or sauce you can reasonably infer, as separate items.
Use the plate, cutlery and anything else in shot to judge portion size. Set confidence to how sure you are of each item's weight.
In notes, say in one or two short sentences what would most change the estimate (for example hidden oil, the size of the plate). If the photo shows no food, return no items and say so in notes.${note ? `\n\nWhat the person says about it: ${note}` : ''}`;
    return {
      model: MODEL, max_tokens: 6000,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: PLATE_SCHEMA } },
      messages: [{ role: 'user', content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: base64 } },
        { type: 'text', text }
      ] }]
    };
  }

  /* ------------------------------------------------------------ suggestions */
  const SUGGEST_SCHEMA = obj({
    ideas: { type: 'array', items: obj(Object.assign({ name: { type: 'string' }, why: { type: 'string' }, items: { type: 'array', items: { type: 'string' } } },
      Object.fromEntries(['kcal', 'protein', 'carbs', 'fat'].map(k => [k, NUM])))) },
    note: { type: 'string' }
  });
  // context: plain text describing targets, what has been eaten and usual foods (see Food.aiContext).
  function suggestRequest(context, ask) {
    const text = `${context}

Suggest 3 different ideas for what this person could eat next. Each should fit what is left of today's targets (above all protein and calories, and keep saturated fat, sugars and salt within limits), suit the meal and time of day, be realistic for someone in the UK, and use foods they already eat where that works. For each idea give a short name, the foods with rough amounts in grams or household measures (items), its total kcal, protein, carbs and fat in grams, and one sentence on why it fits (why). In note, add one short sentence only if something stands out about the day so far (otherwise leave it empty).${ask ? `\n\nWhat they asked for: ${ask}` : ''}`;
    return {
      model: MODEL, max_tokens: 6000,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SUGGEST_SCHEMA } },
      messages: [{ role: 'user', content: [{ type: 'text', text }] }]
    };
  }

  /* ------------------------------------------------------------ calling */
  function headers(key, fallback) {
    const h = {
      'content-type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2026-10-21',
      // Rebuild has no server, so the browser calls the API itself with the user's own key.
      'anthropic-dangerous-direct-browser-access': 'true'
    };
    if (fallback) h['anthropic-beta'] = 'server-side-fallback-2026-07-01';
    return h;
  }
  // Turns a reply into the parsed JSON, or throws an Error with a message fit to show.
  function readReply(j) {
    if (!j || j.type !== 'message') throw new Error('Claude sent back something unexpected.');
    if (j.stop_reason === 'refusal') throw new Error('Claude declined this one. Try a different photo or wording.');
    if (j.stop_reason === 'max_tokens') throw new Error('Claude ran out of room to answer. Try again, or ask for less.');
    const block = (j.content || []).find(b => b.type === 'text');
    if (!block) throw new Error('Claude sent back no answer. Try again.');
    try { return JSON.parse(block.text); } catch (e) { throw new Error('Claude\'s answer couldn\'t be read. Try again.'); }
  }
  function errorText(status, body) {
    const msg = body && body.error && body.error.message ? body.error.message : '';
    if (status === 401) return 'Claude didn\'t accept the API key. Check it in Setup › Claude.';
    if (status === 403) return 'This API key isn\'t allowed to do that. Check it in the Claude Console.';
    if (status === 402 || /credit|billing/i.test(msg)) return 'The Claude account has run out of credit. Top it up in the Claude Console.';
    if (status === 429) return 'Too many requests just now. Wait a minute and try again.';
    if (status === 529 || status >= 500) return 'Claude is busy. Try again in a moment.';
    if (status === 413) return 'The photo is too big to send.';
    return 'Claude couldn\'t answer (' + status + (msg ? ': ' + msg : '') + ').';
  }
  // Calls the API. Uses the server-side fallback for refusals; if the account can't use it, tries once without.
  async function ask(key, body, fetchFn, signal) {
    const go = async fallback => {
      const b = fallback ? Object.assign({ fallbacks: 'default' }, body) : body;
      const r = await fetchFn(URL, { method: 'POST', headers: headers(key, fallback), body: JSON.stringify(b), signal });
      let j = null; try { j = await r.json(); } catch (e) { j = null; }
      return { r, j };
    };
    let { r, j } = await go(true);
    if (r.status === 400 && /fallback/i.test(JSON.stringify(j || ''))) ({ r, j } = await go(false));
    if (!r.ok) throw new Error(errorText(r.status, j));
    return readReply(j);
  }

  /* ------------------------------------------------------------ tidying replies */
  const n0 = v => (typeof v === 'number' && isFinite(v) && v > 0 ? v : 0);
  function cleanPlate(p) {
    const items = ((p && p.items) || []).map(it => {
      const o = { name: String(it.name || 'Food').slice(0, 80), grams: n0(it.grams), confidence: ['low', 'medium', 'high'].includes(it.confidence) ? it.confidence : 'medium' };
      NUTRIENTS.forEach(k => { o[k] = n0(it[k]); });
      return o;
    }).filter(it => it.kcal > 0 || it.grams > 0);
    return { items, notes: String((p && p.notes) || '') };
  }
  // Nutrients for an item at a new weight, in proportion.
  function rescale(it, grams) {
    const f = it.grams > 0 ? grams / it.grams : 1, o = {};
    NUTRIENTS.forEach(k => { o[k] = it[k] * f; });
    return o;
  }
  function cleanIdeas(p) {
    return { ideas: ((p && p.ideas) || []).slice(0, 5).map(x => ({ name: String(x.name || 'Idea'), why: String(x.why || ''), items: (x.items || []).map(String).slice(0, 12),
      kcal: n0(x.kcal), protein: n0(x.protein), carbs: n0(x.carbs), fat: n0(x.fat) })), note: String((p && p.note) || '') };
  }

  return { MODEL, URL, NUTRIENTS, PLATE_SCHEMA, SUGGEST_SCHEMA, plateRequest, suggestRequest, headers, readReply, errorText, ask, cleanPlate, rescale, cleanIdeas };
});
