// Boots index.html's inline script under a minimal DOM shim and asserts the
// app initialises: deck lists populated, unit dropdowns filled.
//
// Exists because a temporal-dead-zone ReferenceError once shipped to
// production: the script aborted on load and every deck list sat at
// "Loading...". Nothing in the suite executed the app, so nothing caught it.
//
//   node test_app_boot.mjs

import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync('./index.html', 'utf8');
const script = html.match(/<script(?![^>]*application\/json)[^>]*>([\s\S]*?)<\/script>/)[1];

let fail = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fail++; };

const audioInstances = [];   // every Audio the app has constructed
const evictedAudio = [];     // every URL the app deleted from the audio cache

class El {
  constructor(tag, attrs) {
    attrs = attrs || {};
    this.tagName = String(tag || 'div').toUpperCase();
    this.children = []; this.style = {}; this.dataset = attrs.dataset || {};
    this._cls = new Set(String(attrs.className || '').split(/\s+/).filter(Boolean));
    this.id = attrs.id || ''; this.type = attrs.type || ''; this.name = attrs.name || '';
    this.value = attrs.value || ''; this.checked = !!attrs.checked; this.disabled = false;
    this._text = ''; this._html = ''; this.parent = null;
    if (this.tagName === 'SELECT') this.options = this.children;
  }
  // Like the DOM, setting the text replaces any child elements.
  get textContent() { return this._text; }
  set textContent(v) { this._text = String(v); this.children.length = 0; }
  get classList() {
    const s = this._cls;
    return { add: (...c) => c.forEach(x => s.add(x)),
             remove: (...c) => c.forEach(x => s.delete(x)),
             contains: (c) => s.has(c),
             toggle: (c, f) => (f === undefined ? (s.has(c) ? s.delete(c) : s.add(c)) : (f ? s.add(c) : s.delete(c))) };
  }
  get className() { return [...this._cls].join(' '); }
  set className(v) { this._cls = new Set(String(v).split(' ').filter(Boolean)); }
  get innerHTML() { return this._html; }
  set innerHTML(v) { this._html = String(v); this.children.length = 0; }
  appendChild(c) { c.parent = this; this.children.push(c); return c; }
  append(...cs) { cs.forEach(c => this.appendChild(c)); }
  addEventListener(type, fn) { (this._on || (this._on = {}))[type] = ((this._on[type]) || []).concat(fn); }
  removeEventListener() {} scrollIntoView() {}
  focus() { focused = this; }
  click() { fire(this, 'click', {}); }
  setAttribute(k, v) { if (k === 'id') this.id = v; this['attr_' + k] = v; }
  getAttribute(k) { return this['attr_' + k]; }
  closest(sel) { let n = this; while (n) { if (matches(n, sel)) return n; n = n.parent; } return null; }
  querySelector(sel) { return query(descendants(this), sel)[0] || null; }
  querySelectorAll(sel) { return query(descendants(this), sel); }
}
const descendants = (el) => el.children.flatMap(c => [c, ...descendants(c)]);

// Focus tracking + a dispatcher good enough for delegated document handlers.
let focused = null;
const docListeners = {};
function fire(target, type, props) {
  const ev = Object.assign({ type, target, defaultPrevented: false,
    preventDefault() { this.defaultPrevented = true; },
    stopPropagation() {} }, props || {});
  for (const fn of docListeners[type] || []) fn(ev);
  let n = target;
  while (n) { for (const fn of ((n._on || {})[type] || [])) fn(ev); n = n.parent; }
  return ev;
}

// Supports exactly the selector shapes index.html uses.
function matches(el, sel) {
  const parts = String(sel).trim().match(/^([a-z]+)?((?:[.#][\w-]+)*)((?:\[[^\]]+\])*)(:checked)?$/i);
  if (!parts) return false;
  const tag = parts[1], cls = parts[2] || '', attrs = parts[3] || '', checked = parts[4];
  if (tag && el.tagName !== tag.toUpperCase()) return false;
  for (const c of cls.match(/[.#][\w-]+/g) || []) {
    if (c[0] === '.' && !el._cls.has(c.slice(1))) return false;
    if (c[0] === '#' && el.id !== c.slice(1)) return false;
  }
  for (const a of attrs.match(/\[[^\]]+\]/g) || []) {
    const m = a.slice(1, -1).match(/^([\w-]+)\s*=\s*"?([^"\]]*)"?$/);
    if (!m) return false;
    const key = m[1], want = m[2];
    const got = key.startsWith('data-')
      ? el.dataset[key.slice(5).replace(/-(\w)/g, (x, c) => c.toUpperCase())]
      : el[key];
    if (String(got) !== want) return false;
  }
  if (checked && !el.checked) return false;
  return true;
}
function query(pool, sel) {
  const out = [];
  for (const part of String(sel).split(',')) {
    const chunks = part.trim().split(/\s+/);
    if (chunks.length === 1) {
      for (const e of pool) if (matches(e, chunks[0])) out.push(e);
    } else {
      for (const rootEl of pool.filter(e => matches(e, chunks[0])))
        for (const d of descendants(rootEl)) if (matches(d, chunks[1])) out.push(d);
    }
  }
  return [...new Set(out)];
}

const root = new El('body');
const byId = new Map();
function make(tag, attrs) {
  const e = new El(tag, attrs); root.appendChild(e);
  if (e.id) byId.set(e.id, e);
  return e;
}

// Build stubs from the real markup so ids, radios and tabs match the app.
for (const m of html.matchAll(/id="([\w-]+)"/g)) if (!byId.has(m[1])) make('div', { id: m[1] });
for (const m of html.matchAll(/<input[^>]*type="(?:radio|checkbox)"[^>]*>/g)) {
  const tag = m[0];
  const g = (k) => { const r = tag.match(new RegExp(k + '="([^"]*)"')); return r ? r[1] : ''; };
  const el = make('input', { type: g('type'), name: g('name'), value: g('value'),
                             id: g('id'), checked: /\schecked/.test(tag) });
  if (el.id) byId.set(el.id, el);
}
for (const m of html.matchAll(/<button[^>]*class="tab-btn[^"]*"[^>]*data-tab="(\w+)"[^>]*>/g))
  make('button', { className: 'tab-btn' + (m[1] === 'vocab' ? ' active' : ''), dataset: { tab: m[1] } });
for (const m of html.matchAll(/class="tab-panel[^"]*"\s+data-panel="(\w+)"/g))
  make('div', { className: 'tab-panel', dataset: { panel: m[1] } });
// The bundled-deck payload the app parses on load.
const bStart = html.indexOf('>', html.indexOf('id="bundled-tsvs"')) + 1;
const bEnd = html.indexOf('</' + 'script>', bStart);
const bundleJson = html.slice(bStart, bEnd);
(byId.get('bundled-tsvs') || make('script', { id: 'bundled-tsvs' })).textContent = bundleJson;

const hint = byId.get('hint') || make('div', { id: 'hint' });
for (const cls of ['hint-desktop', 'hint-mobile']) {
  const sp = new El('span', { className: cls }); sp.parent = hint; hint.children.push(sp);
}

const document = {
  getElementById: (id) => byId.get(id) || make('div', { id }),
  querySelector: (s) => query(descendants(root), s)[0] || null,
  querySelectorAll: (s) => query(descendants(root), s),
  createElement: (t) => new El(t),
  addEventListener: (t, fn) => { (docListeners[t] || (docListeners[t] = [])).push(fn); },
  body: root, documentElement: new El('html'),
  get activeElement() { return focused; },
};
const store = new Map();
const ctx = {
  document, console,
  localStorage: {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  },
  navigator: { language: 'en-US' },
  location: { protocol: 'file:' },          // skips service-worker registration
  speechSynthesis: { getVoices: () => [], speak() {}, cancel() {}, addEventListener() {} },
  setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
  fetch: () => Promise.reject(new Error('no network in test')),
  // Fake media element. Records every instance so a test can assert the app
  // reuses one player instead of leaking one per card, and lets a test fire a
  // decode error with a chosen MediaError code.
  Audio: function () {
    const el = {
      _on: {},
      src: '', preload: '', duration: 1, error: null,
      play: () => Promise.resolve(),
      pause() {},
      load() { this.loaded = (this.loaded || 0) + 1; },
      removeAttribute(k) { if (k === 'src') this.src = ''; },
      addEventListener(t, fn) { (this._on[t] = this._on[t] || []).push(fn); },
      emit(t) { (this._on[t] || []).forEach(fn => fn()); },
      fail(code) { this.error = { code }; this.emit('error'); },
    };
    audioInstances.push(el);
    return el;
  },
  // Cache Storage stub: records which audio URLs the app evicted.
  caches: {
    open: () => Promise.resolve({
      delete: (u) => { evictedAudio.push(u); return Promise.resolve(true); },
    }),
  },
};
const winListeners = {};
ctx.window = Object.assign({
  addEventListener: (t, fn) => { (winListeners[t] || (winListeners[t] = [])).push(fn); },
  matchMedia: () => ({ matches: false, addEventListener() {} }),
}, ctx);
ctx.globalThis = ctx;

// Corrupt saved progress (a crash mid-write, a hand-edited value) must not
// stop the app from booting. setup-v1 is left unset on purpose: the shim's
// stub selects have no .options for restoreSetup to walk.
const HIDDEN_KEY = 'contrasena-flashcards:hidden-v1';
const STATS_KEY = 'contrasena-flashcards:stats-v1';
store.set(HIDDEN_KEY, '{not json');
store.set(STATS_KEY, '[1, 2');

console.log('=== boot index.html ===');
try {
  vm.createContext(ctx);
  new vm.Script(script, { filename: 'index.html' }).runInContext(ctx);
  ok(true, 'inline script evaluated without throwing');
} catch (e) {
  ok(false, 'script threw on load -> ' + e.constructor.name + ': ' + e.message);
  console.log('\nThe app would sit on "Loading..." forever.');
  console.log(String(e.stack).split('\n').slice(0, 5).join('\n'));
  process.exit(1);
}

console.log('\n=== deck library populated ===');
const lists = [['libVocab', 'vocabulary'], ['libGrammar', 'grammar'], ['libConj', 'conjugation']];
for (const pair of lists) {
  const el = byId.get(pair[0]);
  const n = el ? el.children.length : 0;
  ok(n > 0, pair[1] + ' tab lists ' + n + ' deck(s)');
  ok(!(el && /Loading/.test(el.innerHTML)), pair[1] + ' tab is not stuck on "Loading..."');
}
const sels = [['unitVocab', 'vocabulary'], ['unitGrammar', 'grammar'], ['unitConj', 'conjugation']];
for (const pair of sels) {
  const el = byId.get(pair[0]);
  const n = el ? el.children.length : 0;
  ok(n > 1, pair[1] + ' unit dropdown has ' + n + ' options');
}

console.log('\n=== first run, hiding, progress ===');
{
  ok(true, 'booted with corrupt hidden/stats data in storage');
  const overlay = byId.get('helpOverlay');
  ok(overlay && !overlay.classList.contains('field-hidden'), 'a brand-new device opens the how-to guide');
  fire(root, 'keydown', { key: 'Escape', code: 'Escape' });
  ok(overlay.classList.contains('field-hidden'), 'Escape closes the guide');
  ok(store.get('contrasena-flashcards:help-seen-v1') === '1', 'closing it remembers the guide was seen');
  ok(((byId.get('helpBtn')._on || {}).click || []).length > 0, 'the How to use button reopens it');
  ok(((byId.get('shareBtn')._on || {}).click || []).length > 0, 'the Share app button is wired');

  ok(((byId.get('knowBtn')._on || {}).click || []).length > 0, 'the Know it button has a click handler');
  fire(root, 'keydown', { key: 'k', code: 'KeyK' });
  ok(store.get(HIDDEN_KEY) === '{not json', 'K on the setup screen hides nothing');
  ok(/hidden/.test(byId.get('progressSummary').textContent) || /Nothing/.test(byId.get('progressSummary').textContent),
     'the Options tab shows a progress summary  ("' + byId.get('progressSummary').textContent + '")');
  for (const id of ['exportProgressBtn', 'resetProgressBtn'])
    ok(((byId.get(id)._on || {}).click || []).length > 0, id + ' is wired');
  ok(((byId.get('importProgressFile')._on || {}).change || []).length > 0, 'importProgressFile is wired');
}

console.log('\n=== install button ===');
{
  const btn = byId.get('installBtn');
  ok(btn.classList.contains('field-hidden'), 'Install app stays hidden until the browser offers an install');
  let prompted = 0;
  (winListeners.beforeinstallprompt || []).forEach((fn) => fn({ prompt() { prompted++; } }));
  ok(!btn.classList.contains('field-hidden'), 'beforeinstallprompt shows Install app');
  btn.click();
  ok(prompted === 1, 'clicking it opens the browser\'s install prompt');
  ok(btn.classList.contains('field-hidden'), 'a used prompt hides the button again');
}


console.log('\n=== accent input ===');
{
  const field = byId.get('typingInput');
  field.selectionStart = field.selectionEnd = 0;
  const type = (props) => {
    const ev = fire(field, 'keydown', Object.assign({ code: '', key: '', altKey: false,
      ctrlKey: false, metaKey: false, shiftKey: false }, props));
    field.selectionStart = field.selectionEnd = String(field.value).length;
    return ev;
  };
  const reset = () => { field.value = ''; field.selectionStart = field.selectionEnd = 0; };

  reset(); type({ code: 'KeyE', altKey: true });
  ok(field.value === '\u00e9', 'Alt+E inserts e-acute  (got "' + field.value + '")');

  reset(); type({ code: 'KeyN', altKey: true });
  ok(field.value === '\u00f1', 'Alt+N inserts n-tilde  (got "' + field.value + '")');

  reset(); type({ code: 'KeyD', altKey: true });
  ok(field.value === '\u00fc', 'Alt+D inserts u-diaeresis  (got "' + field.value + '")');

  reset(); type({ code: 'Slash', altKey: true });
  ok(field.value === '\u00bf', 'Alt+/ inserts inverted question mark  (got "' + field.value + '")');

  reset(); type({ code: 'Digit1', altKey: true });
  ok(field.value === '\u00a1', 'Alt+1 inserts inverted exclamation  (got "' + field.value + '")');

  reset(); type({ code: 'KeyO', altKey: true, shiftKey: true });
  ok(field.value === '\u00d3', 'Shift+Alt+O inserts capital O-acute  (got "' + field.value + '")');

  // dead key: ; then the letter
  reset();
  const semi = type({ code: 'Semicolon' });
  ok(semi.defaultPrevented && field.value === '', 'semicolon arms the dead key and types nothing');
  type({ code: 'KeyA' });
  ok(field.value === '\u00e1', 'then A gives a-acute  (got "' + field.value + '")');

  // a second semicolon yields a literal one
  reset(); type({ code: 'Semicolon' }); type({ code: 'Semicolon' });
  ok(field.value === ';', 'two semicolons give a literal semicolon  (got "' + field.value + '")');

  // an unmapped key just cancels, and is typed normally by the browser
  reset(); type({ code: 'Semicolon' });
  const after = type({ code: 'KeyZ' });
  ok(!after.defaultPrevented && field.value === '', 'dead key + unmapped letter cancels cleanly');

  // insertion respects the caret rather than always appending
  field.value = 'hxbl'; field.selectionStart = field.selectionEnd = 1;
  type({ code: 'KeyA', altKey: true });
  ok(field.value === 'h\u00e1xbl', 'inserts at the caret  (got "' + field.value + '")');

  // keys outside an answer field are left alone
  const other = byId.get('libVocab');
  const ev = fire(other, 'keydown', { code: 'Semicolon', altKey: false, ctrlKey: false, metaKey: false, shiftKey: false });
  ok(!ev.defaultPrevented, 'keys outside an answer field are untouched');
}

console.log('\n=== accent bar ===');
{
  // render() hides the strip in flashcard mode by class; with no rule for the
  // class it stayed on screen under every flashcard.
  ok(/#accentBar\.hidden\s*\{[^}]*display:\s*none/.test(html), 'flashcard mode actually hides the accent buttons');
  const bar = byId.get('accentBar');
  ok(bar.children.length === 9, 'accent bar offers ' + bar.children.length + ' buttons');
  const field = byId.get('typingInput');
  field.value = ''; field.selectionStart = field.selectionEnd = 0;
  fire(bar.children[0], 'click', {});
  ok(field.value === '\u00e1', 'clicking the first button inserts a-acute  (got "' + field.value + '")');
}


console.log('\n=== verb meaning switch ===');
ok(!!byId.get('showGloss'), 'Options has a "show verb meaning" checkbox');
ok(!!byId.get('verbGloss'), 'the card has a slot for the meaning');
// The meaning used to be a <div> driven only by the setup checkbox, so there
// was no way to ask for it from inside the drill.
ok(/<button[^>]*id="verbGloss"/.test(html), 'the meaning is a button you can press');
// This sheet has no global .hidden rule, so a block-level button carrying the
// class still lays out a full-width strip — and being a <button> it is skipped
// by both the swipe handler and the card click handler. That shipped once as an
// invisible band inside every card that swallowed gestures.
ok(/#verbGloss\.hidden\s*\{[^}]*display:\s*none/.test(html),
   'hiding the meaning actually removes it from layout (no gesture dead zone)');
// Card changes must not pay for a decoder teardown: calling the full
// releasePlayer() from render() stalled every swipe until the clip that was
// playing had been torn down, which read as "the app waits for the audio".
{
  const src = String(ctx.render);
  ok(/stopPlayback\(\)/.test(src) && !/releasePlayer\(\)/.test(src),
     'a card change only stops playback, it never calls releasePlayer/load()');
}
ok(typeof ctx.toggleGloss === 'function', 'pressing it has something to call (toggleGloss)');
ok((byId.get('verbGloss')._on || {}).click, 'the meaning button has a click handler bound');
{
  // renderGloss is the whole of what the card shows. Unrevealed it must offer
  // the prompt, never the answer — the drill would be pointless otherwise.
  const g = byId.get('verbGloss');
  ctx.renderGloss({ lemma: 'hablar' });
  ok(g.textContent === 'meaning?' && !g.classList.contains('hidden'),
     'a glossed verb offers the prompt, not the meaning  (got "' + g.textContent + '")');
  ok(g.classList.contains('ask'), 'the prompt is styled as unrevealed');
  // "Common ending" in grammar_10_2 is a summary group, not a verb.
  ctx.renderGloss({ lemma: 'common ending' });
  ok(g.classList.contains('hidden'), 'a non-verb shows no meaning control at all');
  // Non-drill modes pass null.
  ctx.renderGloss(null);
  ok(g.classList.contains('hidden'), 'flashcard and typing modes show no meaning control');

  // Revealed state. Ticking the option is the other way to set the same flag
  // the tap sets, so this exercises the branch the button reaches.
  const box = byId.get('showGloss');
  box.checked = true;
  fire(box, 'change', {});
  ctx.renderGloss({ lemma: 'hablar' });
  ok(g.textContent === 'to speak, to talk',
     'revealed, it shows the English meaning  (got "' + g.textContent + '")');
  ok(!g.classList.contains('ask'), 'revealed, it drops the prompt styling');
  box.checked = false;
  fire(box, 'change', {});
  ctx.renderGloss({ lemma: 'hablar' });
  ok(g.textContent === 'meaning?', 'unticking hides it again');
}

console.log('\n=== drill scrolling vs. set swipes ===');
{
  // The conjugation grid is taller than a phone screen with the keyboard up.
  // Scrolling it must not be read as "next set" — that discarded typed answers.
  ok(typeof ctx.swipeCanChangeSet === 'function', 'set swipes go through a guard');
  ok(ctx.swipeCanChangeSet() === false,
     'the guard refuses when no flashcard session is running');
  const swipeSrc = html.slice(html.indexOf('cardareaEl.addEventListener(\'touchend\''));
  const upward = swipeSrc.slice(swipeSrc.indexOf('Upward swipe'), swipeSrc.indexOf('Downward swipe'));
  const downward = swipeSrc.slice(swipeSrc.indexOf('Downward swipe'), swipeSrc.indexOf('Downward swipe') + 600);
  ok(/swipeCanChangeSet\(\)/.test(upward), 'the upward (next set) swipe checks the guard');
  ok(/swipeCanChangeSet\(\)/.test(downward), 'the downward (prev set) swipe checks the guard');
  // A touch starting in the grid should not arm a swipe at all, same as typing.
  ok(/closest\('button, input, #typingWrap, #conjWrap'\)/.test(html),
     'a touch starting inside the drill grid never arms a swipe');
  // touch-action on an ancestor vetoes panning, so #cardarea has to relax it.
  ok(/#cardarea\.allow-scroll\s*\{[^}]*touch-action:\s*pan-y/.test(html),
     'the browser is allowed to pan the card when the drill is on screen');
  ok(/allow-scroll'?,\s*isConj\)/.test(String(ctx.render)),
     'render turns panning on for the drill and off everywhere else');
}

console.log('\n=== audio player ===');
{
  const URL_A = 'https://s3.us-east-2.amazonaws.com/contrasena/audio/u1/a.mp3';
  const URL_B = 'https://s3.us-east-2.amazonaws.com/contrasena/audio/u1/b.mp3';
  // The retry path defers through setTimeout; the shim's is a no-op, so run
  // callbacks inline for this section only.
  const realTimeout = ctx.setTimeout;
  ctx.setTimeout = (fn) => { fn(); return 0; };

  ok(/<button[^>]*id="audioResetBtn"/.test(html), 'the study screen has a Reset audio button');
  ok(typeof ctx.resetAudioEngine === 'function', 'Reset audio has something to call');

  // The bug: a new Audio() per play leaked a media resource every card until
  // Android ran out of decoders and every later card failed with code 3.
  audioInstances.length = 0;
  for (let i = 0; i < 12; i++) ctx.playMp3(i % 2 ? URL_A : URL_B);
  ok(audioInstances.length === 1,
     '12 plays build 1 player, not 12  (built ' + audioInstances.length + ')');

  // Escalation: a decode error is far more often a wedged player than a bad
  // file, so the cheap fix comes first and the cached MP3 is left alone.
  ctx.resetAudioEngine(true);          // drop the player from the previous case
  audioInstances.length = 0; evictedAudio.length = 0;
  ctx.playMp3(URL_A);
  audioInstances[0].fail(3);
  ok(evictedAudio.length === 0, 'first code-3 does not throw away the cached file');
  ok(audioInstances.length === 2, 'first code-3 rebuilds the player and retries');

  // Only once that has not helped do we suspect the data itself.
  audioInstances[audioInstances.length - 1].fail(3);
  await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  ok(evictedAudio.length === 1 && evictedAudio[0] === URL_A,
     'second code-3 evicts the cached file and retries');

  // A fresh URL starts the escalation over rather than inheriting the failures.
  evictedAudio.length = 0;
  ctx.playMp3(URL_B);
  audioInstances[audioInstances.length - 1].fail(3);
  ok(evictedAudio.length === 0, 'a different card starts from a clean slate');
  ctx.resetAudioEngine(true);

  // After a reset the next play must work again from a fresh player — that is
  // what the button promises, without the page reload that reshuffles the deck.
  ctx.resetAudioEngine();
  audioInstances.length = 0;
  ctx.playMp3(URL_A);
  ok(audioInstances.length === 1, 'after Reset audio the next play builds a fresh player');

  // Releasing a player (every card advance does this) makes real browsers fire
  // an error event. That must not read as a playback failure, or advancing
  // through a deck would start evicting cached audio on its own.
  evictedAudio.length = 0;
  const abandoned = audioInstances[audioInstances.length - 1];
  ctx.resetAudioEngine(true);
  abandoned.fail(4);
  await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  ok(evictedAudio.length === 0, 'a torn-down player firing error is ignored');
  ok(!/error/i.test(byId.get('audioStatus').textContent),
     'tearing down a player shows no error to the user  (status: "' +
     byId.get('audioStatus').textContent + '")');

  ctx.setTimeout = realTimeout;
}

console.log('\n=== verb charts walk ===');
{
  const run = (code) => vm.runInContext(code, ctx);
  const spoken = [];
  ctx.SpeechSynthesisUtterance = function (text) { this.text = text; };
  ctx.speechSynthesis.speak = (u) => spoken.push(u.text);
  // The section dropdown is a stub <div>; give it the <select>'s options list.
  const sel = byId.get('previewSection');
  sel.options = sel.children;

  ok(['chartSubj', 'chartCommands', 'chartParticiples'].every(id => byId.get(id) && byId.get(id).checked),
     'Options has the three Verb Charts switches, all on by default');
  const lib = byId.get('libConj');
  ok(/Verb Charts/.test(lib.children[0].innerHTML), 'Verb Charts is first in the Conjugation list');

  for (const r of document.querySelectorAll('input[name=mode]')) r.checked = r.value === 'conjugation';
  byId.get('shuffle').checked = false;
  fire(lib.children[0], 'click', {});
  ok(/^35 verbs/.test(byId.get('previewMeta').textContent), 'the preview counts verbs  ("' + byId.get('previewMeta').textContent + '")');
  ok(sel.children[0].value === '__ALL__' && sel.children.length === 36, 'the dropdown offers All verbs plus each of the 35');
  sel.value = '__ALL__';
  fire(byId.get('confirmStudy'), 'click', {});

  const grid = byId.get('conjGrid'), face = byId.get('face');
  const inputs = () => grid.querySelectorAll('.conj-input');
  const tagText = () => (face.children.find(c => c.className === 'face-tag') || {}).textContent;
  const chips = () => (face.children.find(c => c.className === 'chart-steps') || { children: [] }).children;
  const enter = () => fire(inputs()[0], 'keydown', { key: 'Enter', code: 'Enter' });
  ok(run('state.queue.length') === 35 && face.textContent === 'hablar', 'the session starts on hablar with 35 verbs queued');
  ok(tagText() === 'present · 1 of 11' && chips().length === 11 && chips()[0].className === 'chart-chip current',
     'it shows the tense, the step count and a chip per tense  ("' + tagText() + '")');

  ['hablo', 'hablas', 'habla', 'hablamos', 'habláis', 'hablan'].forEach((f, i) => { inputs()[i].value = f; });
  enter();
  ok(run('state.conj.submitted') && byId.get('conjCheckBtn').textContent === 'Next tense →', 'Enter grades the present; the button offers the next tense');
  enter();
  ok(run('state.cardIndex') === 0 && face.textContent === 'hablar' && tagText() === 'imperfect · 2 of 11',
     'the next Enter stays on hablar and moves to the imperfect');
  ok(chips()[0].className === 'chart-chip ok' && chips()[1].className === 'chart-chip current', 'the present chip is ticked');

  // Check grades (or, once graded, moves on); Enter on a blank only hops to the next blank.
  const check = () => fire(byId.get('conjCheckBtn'), 'click', {});
  const reveal = () => fire(byId.get('conjRevealBtn'), 'click', {});
  check(); check();                                   // imperfect left blank: graded wrong
  reveal();                                           // reveal the preterite
  const stats = JSON.parse(store.get(STATS_KEY));
  ok(stats['verb_charts\thablar_preterite'] && stats['verb_charts\thablar_imperfect'] && !stats['verb_charts\thablar_present'],
     'misses are stored per tense (imperfect, preterite), not for the right present');
  for (let i = 0; i < 4; i++) { check(); reveal(); }  // future, conditional, both subjunctives
  check();
  ok(tagText() === 'commands · 8 of 11' && inputs().length === 7, 'commands has 7 rows');
  const persons = grid.querySelectorAll('.conj-person').map(p => p.textContent);
  ok(persons.join('|') === "affirm. tú|neg. tú|Ud.|let's (nosotros)|affirm. vosotros|neg. vosotros|Uds.",
     'command rows keep their own labels and order  (' + persons.join(', ') + ')');
  inputs()[1].value = 'hables';
  fire(grid.querySelectorAll('.conj-play')[1], 'click', {});
  ok(spoken[spoken.length - 1] === 'no hables', 'a row\'s 🔊 speaks that row of the current tense  ("' + spoken[spoken.length - 1] + '")');
  check();
  ok(run('state.conj.results[1]') === 'correct', '"hables" answers the neg. tú row');
  for (let i = 0; i < 3; i++) { check(); reveal(); }  // participles, present perfect, past perfect
  ok(tagText() === 'past perfect · 11 of 11', 'the walk ends on the past perfect');
  const summary = byId.get('conjSummary').textContent;
  ok(byId.get('conjCheckBtn').textContent === 'Next verb →' && /hablar: 7 \/ 63 · missed: imperfect, preterite/.test(summary),
     'after the last tense: Next verb, and a summary of the whole verb  ("' + summary + '")');
  check();
  ok(face.textContent === 'comer' && tagText() === 'present · 1 of 11' && chips()[0].className === 'chart-chip current',
     'Next verb starts comer at the present');

  fire(root, 'keydown', { key: 'k', code: 'KeyK' });
  ok(JSON.parse(store.get(HIDDEN_KEY)).includes('verb_charts\tverb:comer') && face.textContent === 'vivir'
     && run('state.queue.length') === 34, 'K hides the whole verb and moves on to vivir');

  fire(root, 'keydown', { key: 'Escape', code: 'Escape' });
  const box = byId.get('chartCommands');
  box.checked = false;
  fire(box, 'change', {});
  ok(JSON.parse(store.get('contrasena-flashcards:setup-v1')).chartCommands === false, 'unticking Commands is saved');
  ok(/^34 verbs|^35 verbs/.test(byId.get('previewMeta').textContent) && /1 hidden/.test(byId.get('previewMeta').textContent),
     'the preview counts the hidden verb  ("' + byId.get('previewMeta').textContent + '")');
  ok(sel.children.some(o => o.value === '__MISSED__'), 'hablar\'s misses offer a missed-verbs list');
  sel.value = '__ALL__';
  fire(byId.get('confirmStudy'), 'click', {});
  ok(run('state.queue[0].steps.length') === 10 && run('state.queue.length') === 34,
     'without Commands hablar has 10 tenses, and comer stays hidden');
  fire(root, 'keydown', { key: 'Escape', code: 'Escape' });
  sel.value = '__MISSED__';
  fire(byId.get('confirmStudy'), 'click', {});
  ok(run('state.queue.length') === 1 && run('state.queue[0].steps.map(chartStepOf).join()') ===
     'imperfect,preterite,future,conditional,present_subjunctive,imperfect_subjunctive,participles,present_perfect,past_perfect',
     'the missed list walks only hablar\'s missed tenses (commands now off)');
  fire(root, 'keydown', { key: 'Escape', code: 'Escape' });
  box.checked = true;
  fire(box, 'change', {});
}

console.log(fail ? '\n' + fail + ' check(s) FAILED.' : '\nAll accent checks passed.');
process.exit(fail ? 1 : 0);
