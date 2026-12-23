/* In-site editor — fix wording and nudge elements by hand.
   Open it with  Ctrl+Shift+E  (Mac: ⌘+Shift+E)  or by adding  ?edit  to the address.
   Edits are kept in this browser as a draft and can be exported as a file.
   Saved edits (edits.js) are applied on every visit; nothing changes for visitors otherwise. */
(() => {
'use strict';

const BAKED = window.SITE_EDITS || {};
const KEY = 'portfolio-edits-draft';
const MOBILE = 760;               // moves are made and shown on desktop-width screens only
const $ = (s, r = document) => r.querySelector(s);

/* ───────── data ───────── */
const empty = () => ({ text: { he: {}, en: {} }, move: {} });
const clone = o => JSON.parse(JSON.stringify(o));
let draft = empty();
try { draft = Object.assign(empty(), JSON.parse(localStorage.getItem(KEY) || 'null') || {}); } catch (_) {}
draft.text = Object.assign({ he: {}, en: {} }, draft.text);
// drop draft entries that are already saved in edits.js
['he', 'en'].forEach(l => Object.keys(draft.text[l]).forEach(k => {
  if (BAKED.text && BAKED.text[l] && BAKED.text[l][k] === draft.text[l][k]) delete draft.text[l][k];
}));
Object.keys(draft.move).forEach(k => {
  if (BAKED.move && JSON.stringify(BAKED.move[k]) === JSON.stringify(draft.move[k])) delete draft.move[k];
});
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(draft)); } catch (_) {} count(); };

const merged = () => ({
  text: {
    he: { ...((BAKED.text || {}).he || {}), ...draft.text.he },
    en: { ...((BAKED.text || {}).en || {}), ...draft.text.en },
  },
  move: { ...(BAKED.move || {}), ...draft.move },
});

/* ───────── addressing: page + element position ───────── */
let route = 'home';
const lang = () => (document.documentElement.lang === 'en' ? 'en' : 'he');
const rtl = () => document.documentElement.dir === 'rtl';
const ROOTS = { app: () => $('#app'), hdr: () => $('#hdr') };

function rootOf(el) {
  if (el.closest('#hdr')) return ['hdr', $('#hdr')];
  if (el.closest('#app')) return ['app', $('#app')];
  return [null, null];
}
function keyOf(el) {
  const [name, root] = rootOf(el);
  if (!root || el === root) return null;
  const parts = [];
  for (let n = el; n && n !== root; n = n.parentElement) {
    const tag = n.tagName.toLowerCase();
    let i = 0;
    for (let s = n.previousElementSibling; s; s = s.previousElementSibling) if (s.tagName === n.tagName) i++;
    parts.unshift(tag + ':' + i);
  }
  return (name === 'hdr' ? 'hdr' : route) + '|' + parts.join('/');
}
function find(key) {
  const [scope, path] = key.split('|');
  const root = scope === 'hdr' ? ROOTS.hdr() : ROOTS.app();
  if (!root || !path || (scope !== 'hdr' && scope !== route)) return null;
  let n = root;
  for (const part of path.split('/')) {
    const m = part.match(/^([a-z0-9-]+):(\d+)$/);
    if (!m) return null;
    const kids = [...n.children].filter(c => c.tagName.toLowerCase() === m[1]);
    n = kids[+m[2]];
    if (!n) return null;
  }
  return n;
}

/* ───────── applying edits ───────── */
const orig = new WeakMap();          // element → its original wording
function placeMove(el, m) {
  if (!m || innerWidth < MOBILE) { el.style.removeProperty('translate'); el.style.removeProperty('scale'); return; }
  const x = (rtl() ? -1 : 1) * (m.x || 0);   // stored along the reading direction, so English mirrors
  el.style.translate = `${x}vw ${m.y || 0}vw`;
  if (m.s && m.s !== 1) el.style.scale = m.s; else el.style.removeProperty('scale');
}
function applyAll() {
  const all = merged(), l = lang();
  Object.entries(all.text[l] || {}).forEach(([k, html]) => {
    const el = find(k); if (!el) return;
    if (!orig.has(el)) orig.set(el, el.innerHTML);
    if (el.innerHTML !== html) el.innerHTML = html;
  });
  Object.entries(all.move).forEach(([k, m]) => { const el = find(k); if (el) placeMove(el, m); });
}
document.addEventListener('portfolio:mount', e => {
  route = e.detail.type === 'case' ? 'work/' + e.detail.slug : 'home';
  sel = null;
  applyAll();
  // header/intro text can be re-set a moment later; apply once more
  requestAnimationFrame(applyAll);
});
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(applyAll, 200); });

/* ───────── editor UI (only when opened) ───────── */
let on = false, mode = 'text', sel = null, editing = null, undo = [], bar = null, hoverEl = null;

const CSS = `
.ed-bar{position:fixed;inset-inline:0;bottom:16px;margin:auto;width:max-content;max-width:calc(100vw - 24px);z-index:100000;display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:8px;background:#111;color:#fff;font:500 13px/1.2 Heebo,Arial,sans-serif;direction:rtl;box-shadow:0 10px 40px rgba(0,0,0,.35)}
.ed-bar *{font:inherit}
.ed-bar b{padding:0 8px 0 4px;font-weight:800;letter-spacing:.02em}
.ed-bar button{all:unset;cursor:pointer;padding:7px 11px;background:#2a2a2a;color:#fff;white-space:nowrap}
.ed-bar button:hover{background:#3a3a3a}
.ed-bar button.on{background:#fff;color:#111}
.ed-bar button:disabled{opacity:.35;cursor:default}
.ed-bar .ed-sep{width:1px;align-self:stretch;background:#444;margin:0 2px}
.ed-bar .ed-n{opacity:.7;padding:0 6px}
.ed-tip{position:fixed;inset-inline:0;bottom:70px;margin:auto;width:max-content;max-width:calc(100vw - 24px);z-index:100000;background:#111;color:#fff;font:400 13px/1.4 Heebo,Arial,sans-serif;padding:6px 12px;direction:rtl;opacity:.92;pointer-events:none}
html.ed-on .cursor{display:none!important}
html.ed-on, html.ed-on *{cursor:auto}
html.ed-text #app *,html.ed-text #hdr *{cursor:text!important}
html.ed-move #app *,html.ed-move #hdr *{cursor:move!important}
html.ed-move body{touch-action:none}
.ed-hover{outline:1px dashed rgba(17,17,17,.55)!important;outline-offset:2px}
.ed-sel{outline:2px solid #1f4bff!important;outline-offset:2px}
[contenteditable="true"].ed-editing{outline:2px solid #1f4bff!important;outline-offset:3px;background:rgba(31,75,255,.06)}
.ed-panel{position:fixed;inset:0;z-index:100001;background:rgba(0,0,0,.45);display:grid;place-items:center;direction:rtl;font:400 14px/1.5 Heebo,Arial,sans-serif}
.ed-panel > div{background:#fff;color:#111;width:min(640px,92vw);padding:22px;display:grid;gap:12px}
.ed-panel h3{margin:0;font:800 18px/1.2 Heebo,Arial,sans-serif}
.ed-panel textarea{width:100%;height:220px;direction:ltr;font:12px/1.4 ui-monospace,Menlo,monospace;border:1px solid #ccc;padding:8px;box-sizing:border-box}
.ed-panel .row{display:flex;gap:8px;flex-wrap:wrap}
.ed-panel button{all:unset;cursor:pointer;padding:9px 14px;background:#111;color:#fff}
.ed-panel button.ghost{background:#eee;color:#111}
`;

function count() {
  if (!bar) return;
  const n = Object.keys(draft.text.he).length + Object.keys(draft.text.en).length + Object.keys(draft.move).length;
  bar.querySelector('.ed-n').textContent = n ? `${n} שינויים` : 'אין שינויים';
  bar.querySelector('[data-a="undo"]').disabled = !undo.length;
  const has = !!sel;
  ['up', 'smaller', 'bigger', 'reset'].forEach(a => { const b = bar.querySelector(`[data-a="${a}"]`); if (b) b.disabled = !has; });
}
function snapshot() { undo.push(clone(draft)); if (undo.length > 80) undo.shift(); }

function tip(text) {
  let t = $('.ed-tip');
  if (!t) { t = document.createElement('div'); t.className = 'ed-tip'; document.body.appendChild(t); }
  t.textContent = text;
}
const TIPS = {
  browse: 'גלישה רגילה — אפשר לעבור בין עמודים ושפות. בחרי "טקסט" או "הזזה" כדי לערוך.',
  text: 'לחצי על טקסט כדי לשנות אותו. Enter = שורה חדשה, Esc או לחיצה בחוץ = סיום.',
  move: 'לחצי על אלמנט וגררי אותו. חיצים = הזזה עדינה (Shift = יותר). "בחר מכיל" בוחר את הבלוק שמסביב.',
};

function setMode(m) {
  finishEditing();
  mode = m; select(null);
  const root = document.documentElement;
  root.classList.toggle('ed-text', on && m === 'text');
  root.classList.toggle('ed-move', on && m === 'move');
  if (bar) bar.querySelectorAll('[data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === m));
  tip(TIPS[m]);
  count();
}

function open() {
  if (on) return;
  on = true;
  const f = $('.ed-fab'); if (f) f.style.display = 'none';
  document.documentElement.classList.add('ed-on');
  if (!$('#ed-css')) { const st = document.createElement('style'); st.id = 'ed-css'; st.textContent = CSS; document.head.appendChild(st); }
  bar = document.createElement('div');
  bar.className = 'ed-bar';
  bar.innerHTML = `
    <b>מצב עריכה</b>
    <button data-m="browse">גלישה</button><button data-m="text">טקסט</button><button data-m="move">הזזה</button>
    <span class="ed-sep"></span>
    <button data-a="up" title="בחירת הבלוק שמכיל את האלמנט">בחר מכיל</button>
    <button data-a="smaller" title="הקטנה">−</button><button data-a="bigger" title="הגדלה">+</button>
    <button data-a="reset" title="החזרת האלמנט הנבחר למקור">איפוס אלמנט</button>
    <button data-a="undo">ביטול פעולה</button>
    <span class="ed-sep"></span>
    <span class="ed-n"></span>
    <button data-a="export">שמירה / ייצוא</button>
    <button data-a="close">יציאה</button>`;
  document.body.appendChild(bar);
  bar.addEventListener('click', onBar);
  setMode(mode === 'browse' ? 'text' : mode);
}
function close() {
  if (!on) return;
  finishEditing(); select(null);
  on = false;
  document.documentElement.classList.remove('ed-on', 'ed-text', 'ed-move');
  bar && bar.remove(); bar = null;
  const t = $('.ed-tip'); t && t.remove();
  hover(null);
  const f = $('.ed-fab'); if (f) f.style.display = '';
}

function onBar(e) {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (b.dataset.m) return setMode(b.dataset.m);
  const a = b.dataset.a;
  if (a === 'close') return close();
  if (a === 'undo') {
    finishEditing();
    if (!undo.length) return;
    draft = undo.pop(); save(); refreshAll();
    return;
  }
  if (a === 'export') return exportPanel();
  if (!sel) return;
  if (a === 'up') {
    const p = sel.parentElement;
    if (p && p !== $('#app') && p !== $('#hdr') && rootOf(p)[0]) select(p);
    return;
  }
  if (a === 'smaller' || a === 'bigger') {
    const k = keyOf(sel); if (!k) return;
    snapshot();
    const m = getMove(k);
    m.s = Math.round(Math.max(0.3, Math.min(3, (m.s || 1) * (a === 'bigger' ? 1.05 : 1 / 1.05))) * 1000) / 1000;
    setMove(k, m); return;
  }
  if (a === 'reset') resetEl(sel);
}

// after undo: restore originals, then re-apply what is left
function refreshAll() {
  ['app', 'hdr'].forEach(r => {
    const root = ROOTS[r](); if (!root) return;
    root.querySelectorAll('*').forEach(el => {
      if (orig.has(el)) el.innerHTML = orig.get(el);
      if (el.style.translate || el.style.scale) { el.style.removeProperty('translate'); el.style.removeProperty('scale'); }
    });
  });
  applyAll(); count();
}

function resetEl(el) {
  const k = keyOf(el); if (!k) return;
  snapshot();
  const l = lang();
  delete draft.text[l][k]; delete draft.move[k];
  // a saved (baked) edit is undone by storing the original back
  if (BAKED.text && BAKED.text[l] && k in BAKED.text[l] && orig.has(el)) draft.text[l][k] = orig.get(el);
  if (BAKED.move && k in BAKED.move) draft.move[k] = { x: 0, y: 0, s: 1 };
  if (orig.has(el)) el.innerHTML = orig.get(el);
  save(); applyAll();
  if (!draft.move[k] && !(BAKED.move || {})[k]) placeMove(el, null);
}

/* ───────── selecting ───────── */
function select(el) {
  if (sel) sel.classList.remove('ed-sel');
  sel = el;
  if (sel) sel.classList.add('ed-sel');
  count();
}
function hover(el) {
  if (hoverEl) hoverEl.classList.remove('ed-hover');
  hoverEl = el;
  if (hoverEl) hoverEl.classList.add('ed-hover');
}
const inBar = el => el.closest('.ed-bar, .ed-panel, .ed-tip');
const editable = el => el && !inBar(el) && rootOf(el)[0] && el !== $('#app') && el !== $('#hdr');
function textTarget(t) {
  for (let n = t; n && editable(n); n = n.parentElement) {
    if ([...n.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())) return n;
  }
  return null;
}
function moveTarget(t) {
  if (!editable(t)) return null;
  const svg = t.closest && t.closest('svg');
  if (svg) t = svg.parentElement || t;
  return editable(t) ? t : null;
}

/* ───────── text editing ───────── */
function startEditing(el) {
  if (editing === el) return;
  finishEditing();
  editing = el;
  if (!orig.has(el)) orig.set(el, el.innerHTML);
  el.dataset.edBefore = el.innerHTML;
  el.setAttribute('contenteditable', 'true');
  el.setAttribute('spellcheck', 'false');
  el.classList.add('ed-editing');
  el.focus();
}
function finishEditing() {
  const el = editing; if (!el) return;
  editing = null;
  el.removeAttribute('contenteditable'); el.removeAttribute('spellcheck');
  el.classList.remove('ed-editing');
  const before = el.dataset.edBefore; delete el.dataset.edBefore;
  const html = el.innerHTML.replace(/<div>/g, '<br>').replace(/<\/div>/g, '').replace(/&nbsp;/g, ' ');
  if (html !== el.innerHTML) el.innerHTML = html;
  if (html === before) return;
  const k = keyOf(el); if (!k) return;
  snapshot();
  const l = lang();
  if (html === orig.get(el) && !(BAKED.text && BAKED.text[l] && k in BAKED.text[l])) delete draft.text[l][k];
  else draft.text[l][k] = html;
  save();
}

/* ───────── moving ───────── */
function getMove(k) { return { x: 0, y: 0, s: 1, ...(merged().move[k] || {}) }; }
function setMove(k, m) {
  m = { x: Math.round(m.x * 1000) / 1000, y: Math.round(m.y * 1000) / 1000, s: m.s || 1 };
  if (!m.x && !m.y && m.s === 1 && !(BAKED.move || {})[k]) delete draft.move[k]; else draft.move[k] = m;
  save();
  const el = find(k); if (el) placeMove(el, draft.move[k] || (BAKED.move || {})[k] || null);
}
let drag = null;
function vw(px) { return (px / innerWidth) * 100; }

/* ───────── events (capture: the editor goes first) ───────── */
addEventListener('pointerover', e => {
  if (!on || mode === 'browse' || drag) return;
  const t = mode === 'text' ? textTarget(e.target) : moveTarget(e.target);
  hover(t && t !== sel ? t : null);
}, true);

addEventListener('pointerdown', e => {
  if (!on || mode !== 'move' || inBar(e.target) || e.button !== 0) return;
  const t = moveTarget(e.target);
  if (!t) return;
  e.preventDefault(); e.stopPropagation();
  if (!sel || !(sel === t || sel.contains(t))) select(t);
  if (innerWidth < MOBILE) { tip('הזזה עובדת במסך רחב (מחשב). במסך צר אפשר לערוך טקסט.'); return; }
  const k = keyOf(sel); if (!k) return;
  const m = getMove(k);
  drag = { k, x0: e.clientX, y0: e.clientY, m, moved: false, el: sel };
  try { sel.setPointerCapture(e.pointerId); } catch (_) {}
}, true);
addEventListener('pointermove', e => {
  if (!drag) return;
  const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
  if (!drag.moved && Math.hypot(dx, dy) < 3) return;
  if (!drag.moved) { drag.moved = true; snapshot(); }
  const lx = rtl() ? -dx : dx;
  const m = { ...drag.m, x: drag.m.x + vw(lx), y: drag.m.y + vw(dy) };
  placeMove(drag.el, m);
  drag.cur = m;
}, true);
addEventListener('pointerup', () => {
  if (!drag) return;
  const d = drag; drag = null;
  if (d.moved && d.cur) setMove(d.k, d.cur);
}, true);

['click', 'auxclick', 'dblclick'].forEach(type => addEventListener(type, e => {
  if (!on || mode === 'browse' || inBar(e.target)) return;
  if (!rootOf(e.target)[0]) return;
  // inside the page: no navigation, no lightbox while editing
  if (mode === 'text') {
    let t = textTarget(e.target);
    if (!t) {   // clicked between words: take the text right under the pointer
      const r = document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY)
        : (document.caretPositionFromPoint && (p => p && { startContainer: p.offsetNode })(document.caretPositionFromPoint(e.clientX, e.clientY)));
      const n = r && r.startContainer;
      if (n) t = textTarget(n.nodeType === 3 ? n.parentElement : n);
    }
    if (editing && editing.contains(e.target)) { e.preventDefault(); e.stopPropagation(); return; }
    e.preventDefault(); e.stopPropagation();
    if (t && type === 'click') startEditing(t); else finishEditing();
    return;
  }
  e.preventDefault(); e.stopPropagation();
}, true));
addEventListener('dragstart', e => { if (on && mode !== 'browse') e.preventDefault(); }, true);

addEventListener('paste', e => {
  if (!editing || !editing.contains(e.target)) return;
  e.preventDefault();
  const txt = (e.clipboardData || window.clipboardData).getData('text/plain');
  document.execCommand('insertText', false, txt);
}, true);

addEventListener('keydown', e => {
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.shiftKey && (e.key === 'E' || e.key === 'e' || e.code === 'KeyE')) {
    e.preventDefault(); on ? close() : open(); return;
  }
  if (!on) return;
  if (editing) {
    e.stopPropagation();                          // typing must not trigger site shortcuts
    if (e.key === 'Escape') { e.preventDefault(); finishEditing(); }
    else if (e.key === 'Enter') { e.preventDefault(); document.execCommand('insertLineBreak'); }
    return;
  }
  if (mod && (e.key === 'z' || e.key === 'Z') && !e.shiftKey) { e.preventDefault(); bar.querySelector('[data-a="undo"]').click(); return; }
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (sel) select(null); else close(); return; }
  if (mode === 'move' && sel && /^Arrow/.test(e.key) && innerWidth >= MOBILE) {
    e.preventDefault(); e.stopPropagation();
    const k = keyOf(sel); if (!k) return;
    const step = vw(e.shiftKey ? 10 : 1);
    const m = getMove(k);
    const right = e.key === 'ArrowRight', left = e.key === 'ArrowLeft';
    if (right || left) m.x += (right ? 1 : -1) * (rtl() ? -step : step);
    if (e.key === 'ArrowUp') m.y -= step;
    if (e.key === 'ArrowDown') m.y += step;
    snapshot(); setMove(k, m);
  }
}, true);

/* ───────── export ───────── */
function exportPanel() {
  finishEditing();
  const all = merged();
  const json = JSON.stringify(all, null, 1);
  const p = document.createElement('div');
  p.className = 'ed-panel';
  p.innerHTML = `<div>
    <h3>שמירת השינויים</h3>
    <p style="margin:0">השינויים כבר שמורים בדפדפן הזה. כדי שיעלו לאתר, שלחי לClaude את הקובץ (או הדביקי את הטקסט בצ'אט).</p>
    <textarea readonly></textarea>
    <div class="row">
      <button data-x="dl">הורדת קובץ</button>
      <button data-x="cp">העתקה</button>
      <button data-x="clear" class="ghost">מחיקת כל הטיוטה</button>
      <button data-x="close" class="ghost">סגירה</button>
    </div></div>`;
  p.querySelector('textarea').value = json;
  document.body.appendChild(p);
  p.addEventListener('click', e => {
    const x = e.target.dataset && e.target.dataset.x;
    if (e.target === p || x === 'close') return p.remove();
    if (x === 'dl') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['window.SITE_EDITS = ' + json + ';\n'], { type: 'text/javascript' }));
      a.download = 'edits.js'; document.body.appendChild(a); a.click(); a.remove();
    }
    if (x === 'cp') {
      const ta = p.querySelector('textarea'); ta.select();
      try { navigator.clipboard.writeText(json).catch(() => document.execCommand('copy')); } catch (_) { document.execCommand('copy'); }
      e.target.textContent = 'הועתק ✓';
    }
    if (x === 'clear') {
      if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = 'בטוחה? לחצי שוב'; return; }
      snapshot(); draft = empty(); save(); refreshAll(); p.remove();
    }
  });
}

if (/[?&]edit\b/.test(location.search)) addEventListener('load', () => setTimeout(open, 600));

/* preview only: a small always-visible button to open the editor */
const fab = document.createElement('button');
fab.type = 'button'; fab.className = 'ed-fab'; fab.textContent = '✎ עריכה';
fab.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:99999;padding:10px 16px;border:0;background:#111;color:#fff;font:600 14px/1 Heebo,Arial,sans-serif;cursor:pointer;box-shadow:0 6px 24px rgba(0,0,0,.25)';
fab.addEventListener('click', open);
document.body.appendChild(fab);
})();
