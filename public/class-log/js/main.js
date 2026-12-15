// Sổ tay lớp học / Class Log: giao diện. Logic thuần ở ./logic.js. Lưu localStorage, không gửi dữ liệu đi đâu.
import * as L from './logic.js';

const I = window.I18N;
const t = (k, p) => I.t(k, p);
const KEY = 'eslhub.classlog.v1';
const UI_KEY = 'eslhub.classlog.ui';

// ---------- lưu trữ ----------
let storeOk = true;
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return (raw && L.validateDb(JSON.parse(raw))) || L.emptyDb();
  } catch (e) { storeOk = false; return L.emptyDb(); }
}
let db = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); storeOk = true; } catch (e) { storeOk = false; }
}
const ui = (() => { try { return { tab: 'att', priv: false, ...JSON.parse(localStorage.getItem(UI_KEY) || '{}') }; } catch (e) { return { tab: 'att', priv: false }; } })();
function saveUi() { try { localStorage.setItem(UI_KEY, JSON.stringify({ tab: ui.tab, priv: ui.priv })); } catch (e) { /* bỏ qua */ } }

// ---------- DOM nhỏ ----------
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
  return el;
}
// Icon nét (theo bộ Lucide, ISC), viewBox 24.
const IC = {
  check: '<path d="M20 6 9 17l-5-5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  note: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M9 14l2 2 4-4"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  shuffle: '<path d="M2 18h1.4a4 4 0 0 0 3.3-1.7l6.6-9.6A4 4 0 0 1 16.6 5H22"/><path d="m18 2 4 3-4 3M2 6h1.9a4 4 0 0 1 3.4 1.9M22 19h-5.4a4 4 0 0 1-3.3-1.7l-.6-.9"/><path d="m18 16 4 3-4 3"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.2 3.1M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M14.1 14.1a3 3 0 1 1-4.2-4.2M2 2l20 20"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  pencil: '<path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  sparkle: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
};
const icon = (n) => h('span', { class: 'ic', 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24">${IC[n]}</svg>` });
const tr = (key, params, tag = 'span', attrs = {}) => I.bind(h(tag, attrs), key, params);

// ---------- trạng thái hiện tại ----------
const curClass = () => db.classes.find((c) => c.id === db.cur.classId) || db.classes[0] || null;
function curSession() {
  const c = curClass();
  if (!c) return null;
  let b = db.sessions.find((x) => x.id === db.cur.sessionId && x.classId === c.id);
  if (!b) b = L.sessionFor(db, c.id, L.today());
  if (!b) { b = L.makeSession(c); db.sessions.push(b); }
  // em mới thêm vào lớp sau khi mở buổi: coi như có mặt
  L.activeStudents(c).forEach((s) => { if (!(s.id in b.att)) b.att[s.id] = 'P'; });
  db.cur = { classId: c.id, sessionId: b.id };
  return b;
}
let mode = null;   // null | 'new' | 'edit'  (màn tạo / sửa lớp)

// ---------- toast + modal ----------
let toastTimer = 0;
function toast(text, undo) {
  const el = document.getElementById('toast');
  el.replaceChildren(h('span', { text }));
  if (undo) el.append(h('button', { type: 'button', class: 'btn btn-ghost', 'data-testid': 'cl-undo', onclick: () => { undo(); el.hidden = true; } }, t('cl.log.undo')));
  el.hidden = false;
  el.classList.toggle('over-modal', !document.getElementById('modal').hidden);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, undo ? 5000 : 2600);
}
function openModal(content, cls = '') {
  const m = document.getElementById('modal');
  const card = h('div', { class: 'modal-card ' + cls, role: 'dialog', 'aria-modal': 'true' }, content);
  m.replaceChildren(card);
  m.hidden = false;
  document.getElementById('toast').classList.add('over-modal');
  m.onclick = (e) => { if (e.target === m) closeModal(); };
  const f = card.querySelector('[data-autofocus]') || card.querySelector('button');
  if (f) f.focus({ preventScroll: true });
}
function closeModal() { const m = document.getElementById('modal'); m.hidden = true; m.replaceChildren(); }
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
function confirmBox(text, onYes, danger = true) {
  openModal([
    h('p', { class: 'confirm-text', text }),
    h('div', { class: 'row-end' },
      h('button', { type: 'button', class: 'btn btn-ghost', onclick: closeModal, 'data-autofocus': true }, t('common.cancel')),
      h('button', { type: 'button', class: 'btn ' + (danger ? 'btn-danger' : 'btn-primary'), 'data-testid': 'cl-confirm-yes', onclick: () => { closeModal(); onYes(); } }, t('cl.ok'))),
  ], 'modal-small');
}

// ---------- khung: chọn lớp + tab ----------
const TABS = ['att', 'log', 'rate', 'hist'];
function renderChrome() {
  const pick = document.getElementById('class-pick');
  const tabs = document.getElementById('tabs');
  const c = curClass();
  pick.replaceChildren();
  tabs.replaceChildren();
  if (!c || mode) return;
  const sel = h('select', { class: 'select', 'data-testid': 'cl-class', 'aria-label': t('cl.class'), onchange: (e) => {
    if (e.target.value === '__new') { mode = 'new'; render(); return; }
    db.cur = { classId: e.target.value, sessionId: null }; save(); render();
  } });
  db.classes.forEach((x) => sel.append(h('option', { value: x.id, selected: x.id === c.id }, x.name)));
  sel.append(h('option', { value: '__new' }, '+ ' + t('cl.newClass')));
  pick.append(sel, h('button', { type: 'button', class: 'btn btn-icon', title: t('cl.editClass'), 'aria-label': t('cl.editClass'), 'data-testid': 'cl-edit-class', onclick: () => { mode = 'edit'; render(); } }, icon('pencil')));
  TABS.forEach((id) => {
    tabs.append(h('button', {
      type: 'button', role: 'tab', class: 'tab' + (ui.tab === id ? ' is-on' : ''), 'aria-selected': ui.tab === id ? 'true' : 'false',
      'data-testid': 'cl-tab-' + id, onclick: () => { ui.tab = id; saveUi(); render(); },
    }, t('cl.tab.' + id)));
  });
  const b = curSession();
  const dateTxt = fmtDate(b.date);
  const past = b.date !== L.today();
  tabs.append(h('span', { class: 'lesson-chip' + (past ? ' is-past' : ''), 'data-testid': 'cl-lesson' }, icon('clock'), past ? t('cl.hist.past', { date: dateTxt }) : dateTxt));
}
function fmtDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  try { return new Date(y, m - 1, d).toLocaleDateString(I.lang() === 'en' ? 'en-GB' : 'vi-VN', { weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric' }); } catch (e) { return iso; }
}

// ---------- màn tạo / sửa lớp ----------
function viewSetup() {
  const editing = mode === 'edit' ? curClass() : null;
  const name = h('input', { class: 'input', id: 'cl-name', 'data-testid': 'cl-setup-name', placeholder: t('cl.setup.classPh'), value: editing ? editing.name : '', maxlength: 60, 'data-autofocus': true });
  const roster = h('textarea', { class: 'input area', id: 'cl-roster', 'data-testid': 'cl-setup-roster', placeholder: t('cl.setup.rosterPh'), rows: 10, spellcheck: 'false' });
  if (editing) roster.value = L.activeStudents(editing).map((s) => s.name).join('\n');
  const count = h('div', { class: 'count', 'data-testid': 'cl-setup-count' });
  const upd = () => { I.bind(count, 'cl.setup.count', { n: L.parseRoster(roster.value).length }); };
  roster.addEventListener('input', upd); upd();
  const err = h('div', { class: 'err', role: 'alert' });
  const saveBtn = h('button', { type: 'button', class: 'btn btn-primary btn-lg', 'data-testid': 'cl-setup-save', onclick: () => {
    const names = L.parseRoster(roster.value);
    if (!names.length) { err.textContent = t('cl.setup.need'); roster.focus(); return; }
    if (editing) {
      L.updateRoster(editing, names);
      if (name.value.trim()) editing.name = name.value.trim().slice(0, 60);
    } else {
      const c = L.makeClass(name.value || t('cl.class') + ' ' + (db.classes.length + 1), names);
      db.classes.push(c);
      db.cur = { classId: c.id, sessionId: null };
      ui.tab = 'att'; saveUi();
    }
    save(); mode = null; render();
  } }, icon('check'), t('cl.setup.save'));
  const actions = [saveBtn];
  if (db.classes.length) actions.unshift(h('button', { type: 'button', class: 'btn btn-ghost btn-lg', onclick: () => { mode = null; render(); } }, t('common.cancel')));
  const extra = [];
  if (editing) {
    extra.push(h('button', { type: 'button', class: 'btn btn-danger-ghost', 'data-testid': 'cl-delete-class', onclick: () => {
      const n = db.sessions.filter((b) => b.classId === editing.id).length;
      confirmBox(t('cl.setup.deleteAsk', { name: editing.name, n }), () => {
        db.sessions = db.sessions.filter((b) => b.classId !== editing.id);
        db.classes = db.classes.filter((c) => c.id !== editing.id);
        db.cur = { classId: db.classes[0] ? db.classes[0].id : null, sessionId: null };
        save(); mode = null; render();
      });
    } }, icon('trash'), t('cl.setup.delete')));
  } else if (!db.classes.length) {
    extra.push(restoreButton('btn btn-ghost', 'cl.setup.restore'));
  }
  return h('section', { class: 'setup panel' },
    h('div', { class: 'setup-art', 'aria-hidden': 'true', html: bookArt() }),
    h('div', { class: 'setup-form' },
      h('h1', { text: t(editing ? 'cl.setup.edit' : 'cl.setup.title') }),
      h('p', { class: 'lead', text: t(editing ? 'cl.setup.editLead' : 'cl.setup.lead') }),
      h('label', { class: 'lbl', for: 'cl-name' }, t('cl.setup.className')), name,
      h('label', { class: 'lbl', for: 'cl-roster' }, t('cl.setup.roster')), roster,
      h('div', { class: 'row-between' }, count, err),
      h('div', { class: 'row-end' }, actions),
      extra.length ? h('div', { class: 'row-start extra' }, extra) : null));
}
function bookArt() {
  return '<svg viewBox="0 0 160 120"><rect x="34" y="14" width="92" height="92" rx="10" fill="#fff" stroke="#04bc09" stroke-width="4"/>' +
    '<rect x="34" y="14" width="16" height="92" rx="6" fill="#04bc09"/>' +
    '<path d="M62 40h48M62 56h48M62 72h30" stroke="#def0de" stroke-width="6" stroke-linecap="round"/>' +
    '<path d="M64 39l4 4 8-8" stroke="#04bc09" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<circle cx="114" cy="86" r="16" fill="#ffea00" stroke="#c9a800" stroke-width="2"/><path d="M107 86l5 5 9-10" stroke="#1c1f25" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}

// ---------- ô học sinh ----------
function studentGrid(c, b, render1) {
  const shorts = L.shortNames(L.activeStudents(c).map((s) => s.name));
  return h('div', { class: 'grid', 'data-testid': 'cl-grid' }, L.activeStudents(c).map((s, i) => render1(s, shorts[i], b)));
}

// ---------- Điểm danh ----------
const ATT_IC = { P: 'check', L: 'clock', E: 'note', U: 'x' };
function viewAtt(c, b) {
  const cnt = L.attCounts(b, c);
  const n = L.activeStudents(c).length;
  const bar = h('div', { class: 'toolbar' },
    h('p', { class: 'hint', text: t('cl.att.hint') }),
    h('div', { class: 'counts' }, L.ATT.map((a) => h('span', { class: 'cnt cnt-' + a, 'data-testid': 'cl-cnt-' + a }, h('b', { text: String(cnt[a]) }), ' ', t('cl.att.' + a)))),
    h('button', { type: 'button', class: 'btn btn-ghost', 'data-testid': 'cl-all-present', onclick: () => { L.allPresent(b, c); save(); render(); } }, icon('users'), t('cl.att.allIn')));
  const grid = studentGrid(c, b, (s, short) => {
    const a = L.attOf(b, s.id);
    return h('button', {
      type: 'button', class: 'stu att-' + a, 'data-testid': 'cl-stu', 'data-sid': s.id, 'data-att': a,
      'aria-label': `${s.name}: ${t('cl.att.' + a)}`,
      onclick: (e) => { L.cycleAtt(b, s.id); save(); const btn = e.currentTarget; const y = window.scrollY; render(); window.scrollTo(0, y); focusStu(btn.dataset.sid); },
    },
    h('span', { class: 'stu-short', text: short }),
    h('span', { class: 'stu-full', text: s.name }),
    h('span', { class: 'stu-att' }, icon(ATT_IC[a]), t('cl.att.' + a)));
  });
  return [h('div', { class: 'sumline', 'data-testid': 'cl-att-summary', text: t('cl.att.summary', { p: cnt.P + cnt.L, n }) }), bar, grid];
}
function focusStu(sid) { const el = document.querySelector(`.stu[data-sid="${sid}"]`); if (el) el.focus({ preventScroll: true }); }

// ---------- Ghi tương tác ----------
function viewLog(c, b) {
  const present = L.activeStudents(c).filter((s) => L.isPresent(L.attOf(b, s.id)));
  const notCalled = present.filter((s) => !L.wasCalled(b, s.id)).length;
  const bar = h('div', { class: 'toolbar' },
    h('p', { class: 'hint', text: t('cl.log.hint') }),
    h('span', { class: 'cnt cnt-wait', 'data-testid': 'cl-not-called' }, t('cl.log.notCalled', { n: notCalled })),
    h('button', { type: 'button', class: 'btn btn-ghost' + (ui.priv ? ' is-on' : ''), 'aria-pressed': ui.priv ? 'true' : 'false', title: t('cl.log.privateHint'), 'data-testid': 'cl-private',
      onclick: () => { ui.priv = !ui.priv; saveUi(); render(); } }, icon(ui.priv ? 'eyeOff' : 'eye'), t('cl.log.private')),
    h('button', { type: 'button', class: 'btn btn-primary', 'data-testid': 'cl-pick', onclick: () => doPick(c, b, null) }, icon('shuffle'), t('cl.log.pick')));
  const grid = studentGrid(c, b, (s, short) => {
    const a = L.attOf(b, s.id);
    const here = L.isPresent(a);
    const pm = L.plusMinus(b, s.id);
    const called = L.wasCalled(b, s.id);
    return h('button', {
      type: 'button', class: 'stu log' + (here ? '' : ' is-absent') + (here && !called ? ' not-called' : ''), disabled: !here,
      'data-testid': 'cl-stu', 'data-sid': s.id, 'aria-label': s.name, onclick: () => openTagSheet(c, b, s, short, false),
    },
    h('span', { class: 'stu-short', text: short }),
    h('span', { class: 'stu-full', text: s.name }),
    here ? (ui.priv ? h('span', { class: 'stu-pm quiet', 'aria-hidden': 'true' }, '•')
      : h('span', { class: 'stu-pm' }, h('b', { class: 'plus', 'data-testid': 'cl-plus', text: '+' + pm.plus }), pm.minus ? h('b', { class: 'minus', 'data-testid': 'cl-minus', text: '−' + pm.minus }) : null))
      : h('span', { class: 'stu-att' }, t('cl.log.absent')));
  });
  return [bar, grid];
}
function doPick(c, b, exclude) {
  const s = L.pickStudent(b, c, Math.random, exclude);
  if (!s) { toast(t('cl.pick.none')); return; }
  L.markPicked(b, s.id); save();
  const short = L.shortNames(L.activeStudents(c).map((x) => x.name))[L.activeStudents(c).findIndex((x) => x.id === s.id)];
  openTagSheet(c, b, s, short, true);
  render(true);
}
function openTagSheet(c, b, s, short, picked) {
  const head = picked
    ? h('div', { class: 'pick-head' }, h('div', { class: 'pick-turn', lang: 'en', text: t('cl.pick.turn') }), h('div', { class: 'pick-name', 'data-testid': 'cl-pick-name', text: short }), h('div', { class: 'pick-full', text: s.name }))
    : h('div', { class: 'sheet-head' }, h('div', { class: 'sheet-name', text: s.name }));
  const groups = ['part', 'eng', 'remind'].map((g) => h('div', { class: 'tag-group g-' + g },
    h('div', { class: 'tag-group-name', text: t('cl.grp.' + g) }),
    h('div', { class: 'tags' }, L.TAGS.filter((x) => x.group === g).map((x) => h('button', {
      type: 'button', class: 'tag ' + (x.sign > 0 ? 'tag-plus' : 'tag-minus'), 'data-testid': 'cl-tag-' + x.id,
      onclick: () => {
        const ev = L.logTag(b, s.id, x.id); save(); closeModal(); render(true);
        toast(ui.priv && x.sign < 0 ? t('cl.log.loggedQuiet', { name: short }) : t('cl.log.logged', { tag: t('cl.tag.' + x.id), name: short }),
          () => { L.undoEvent(b, ev.id); save(); render(true); });
      },
    }, t('cl.tag.' + x.id))))));
  const evs = b.events.filter((e) => e.sid === s.id);
  const list = h('div', { class: 'today' }, h('div', { class: 'tag-group-name', text: t('cl.log.today') }),
    evs.length ? h('div', { class: 'today-list' }, evs.map((e) => h('span', { class: 'ev ' + (L.tagById(e.tag).sign > 0 ? 'ev-plus' : 'ev-minus') }, t('cl.tag.' + e.tag),
      h('button', { type: 'button', class: 'ev-x', 'aria-label': t('cl.log.undo'), onclick: () => { L.undoEvent(b, e.id); save(); render(true); openTagSheet(c, b, s, short, false); } }, icon('x')))))
      : h('div', { class: 'muted', text: t('cl.log.none') }));
  const foot = h('div', { class: 'row-end' },
    picked ? h('button', { type: 'button', class: 'btn btn-ghost', 'data-testid': 'cl-pick-again', onclick: () => doPick(c, b, s.id) }, icon('shuffle'), t('cl.pick.again')) : null,
    h('button', { type: 'button', class: 'btn btn-ghost', 'data-testid': 'cl-sheet-close', onclick: closeModal, 'data-autofocus': true }, t('common.close')));
  openModal([head, groups, list, foot], 'sheet' + (picked ? ' is-pick' : ''));
}

// ---------- Cuối buổi ----------
function viewRate(c, b) {
  const bar = h('div', { class: 'toolbar' },
    h('p', { class: 'hint', text: t('cl.rate.hint') }),
    h('div', { class: 'legend' }, L.SCALE.map((v) => h('span', { class: 'leg' }, h('b', { class: 'dot r' + v, text: String(v) }), t('cl.scale.' + v)))),
    h('button', { type: 'button', class: 'btn btn-primary', 'data-testid': 'cl-accept', onclick: () => { const n = L.acceptSuggestions(b, c); save(); render(); toast(t('cl.rate.accepted', { n })); } }, icon('sparkle'), t('cl.rate.accept')));
  const rows = L.activeStudents(c).filter((s) => L.isPresent(L.attOf(b, s.id))).map((s) => {
    const pm = L.plusMinus(b, s.id);
    const crit = L.CRITERIA.map((k) => {
      const eff = L.effectiveRating(b, s.id, k);
      return h('div', { class: 'crit', role: 'group', 'aria-label': t('cl.crit.' + k) },
        h('span', { class: 'crit-name', text: t('cl.crit.' + k) }),
        h('div', { class: 'seg' }, L.SCALE.map((v) => h('button', {
          type: 'button', class: 'seg-btn r' + v + (eff.val === v ? (eff.isSuggest ? ' is-suggest' : ' is-on') : ''),
          'aria-pressed': eff.val === v && !eff.isSuggest ? 'true' : 'false', title: t('cl.scale.' + v),
          'data-testid': `cl-rate-${k}-${v}`,
          onclick: () => { const r = L.ratingOf(b, s.id)[k]; L.setRating(b, s.id, k, r === v ? null : v); save(); const y = window.scrollY; render(); window.scrollTo(0, y); },
        }, String(v)))));
    });
    const note = h('input', { class: 'input note', placeholder: t('cl.rate.notePh'), 'aria-label': t('cl.rate.note') + ' – ' + s.name, value: (b.notes && b.notes[s.id]) || '', maxlength: 200,
      onchange: (e) => { if (!b.notes) b.notes = {}; const v = e.target.value.trim(); if (v) b.notes[s.id] = v; else delete b.notes[s.id]; save(); } });
    return h('div', { class: 'rate-row', 'data-testid': 'cl-rate-row', 'data-sid': s.id },
      h('div', { class: 'rate-who' }, h('b', { text: s.name }), h('span', { class: 'ev-sum' }, h('span', { class: 'plus', text: '+' + pm.plus }), ' ', h('span', { class: 'minus', text: '−' + pm.minus }))),
      h('div', { class: 'rate-crit' }, crit), note);
  });
  return [bar, h('div', { class: 'rate-list' }, rows)];
}

// ---------- Lịch sử & xuất file ----------
function labels() {
  const o = { att: {}, tags: {}, crit: {}, head: {} };
  L.ATT.forEach((a) => { o.att[a] = t('cl.att.' + a); });
  L.TAG_IDS.forEach((id) => { o.tags[id] = t('cl.tag.' + id); });
  L.CRITERIA.forEach((k) => { o.crit[k] = t('cl.crit.' + k); });
  ['no', 'name', 'att', 'note', 'sessions', 'avg'].forEach((k) => { o.head[k] = t('cl.head.' + k); });
  return o;
}
const safeName = (s) => String(s).replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '_').slice(0, 40);
function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
function restoreButton(cls, key) {
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, 'data-testid': 'cl-restore-file', onchange: (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    f.text().then((txt) => {
      let next = null;
      try { next = L.validateDb(JSON.parse(txt)); } catch (err) { next = null; }
      if (!next) { toast(t('cl.hist.restoreBad')); return; }
      const apply = () => { db = next; save(); mode = null; render(); toast(t('cl.hist.restored', { c: db.classes.length, b: db.sessions.length })); };
      if (db.classes.length) confirmBox(t('cl.hist.restoreAsk'), apply); else apply();
    });
    e.target.value = '';
  } });
  return h('span', null, file, h('button', { type: 'button', class: cls, 'data-testid': 'cl-restore', onclick: () => file.click() }, icon('upload'), t(key)));
}
function viewHist(c, b) {
  const L10 = labels();
  const exportBar = h('div', { class: 'panel actions' },
    h('div', { class: 'panel-title', text: t('cl.hist.this') + ': ' + fmtDate(b.date) }),
    h('div', { class: 'row-start' },
      h('button', { type: 'button', class: 'btn btn-primary', 'data-testid': 'cl-export-session', onclick: () => download(`so-tay_${safeName(c.name)}_${b.date}.csv`, L.toCsv(L.sessionRows(b, c, L10)), 'text/csv;charset=utf-8') }, icon('download'), t('cl.hist.exportSession')),
      h('button', { type: 'button', class: 'btn btn-ghost', 'data-testid': 'cl-export-summary', onclick: () => download(`so-tay_${safeName(c.name)}_tong-hop.csv`, L.toCsv(L.summaryRows(db, c, L10)), 'text/csv;charset=utf-8') }, icon('download'), t('cl.hist.exportSummary')),
      h('button', { type: 'button', class: 'btn btn-ghost', 'data-testid': 'cl-backup', onclick: () => download(`so-tay-lop-hoc_sao-luu_${L.today()}.json`, JSON.stringify(db), 'application/json') }, icon('download'), t('cl.hist.backup')),
      restoreButton('btn btn-ghost', 'cl.hist.restore')),
    h('p', { class: 'muted small', text: t('cl.hist.storeNote') }));
  const list = L.sessionsOf(db, c.id);
  const todayB = L.sessionFor(db, c.id, L.today());
  const sess = h('div', { class: 'panel' },
    h('div', { class: 'panel-title row-between' }, h('span', { text: t('cl.hist.sessions') }),
      !todayB || todayB.id !== b.id ? h('button', { type: 'button', class: 'btn btn-ghost', 'data-testid': 'cl-today', onclick: () => { db.cur.sessionId = null; db.cur.sessionId = (L.sessionFor(db, c.id, L.today()) || {}).id || null; save(); ui.tab = 'att'; saveUi(); render(); } }, icon('plus'), t('cl.hist.newSession')) : null),
    h('ul', { class: 'sess-list', 'data-testid': 'cl-sessions' }, list.map((x) => {
      const cnt = L.attCounts(x, c);
      const n = Object.keys(x.att).length;
      return h('li', { class: 'sess' + (x.id === b.id ? ' is-cur' : '') },
        h('b', { text: fmtDate(x.date) }),
        h('span', { class: 'muted', text: t('cl.hist.row', { p: cnt.P + cnt.L, n, e: x.events.length }) }),
        h('span', { class: 'grow' }),
        x.id === b.id ? null : h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: () => { db.cur.sessionId = x.id; save(); ui.tab = 'rate'; saveUi(); render(); } }, t('cl.hist.open')),
        h('button', { type: 'button', class: 'btn btn-danger-ghost btn-sm', 'aria-label': t('cl.hist.del') + ' ' + x.date, onclick: () => confirmBox(t('cl.hist.delAsk', { date: fmtDate(x.date) }), () => {
          db.sessions = db.sessions.filter((y) => y.id !== x.id);
          if (db.cur.sessionId === x.id) db.cur.sessionId = null;
          save(); render();
        }) }, icon('trash')));
    })));
  const sum = L.summary(db, c);
  const table = h('div', { class: 'panel' }, h('div', { class: 'panel-title', text: t('cl.hist.summary') }),
    h('div', { class: 'table-wrap' }, h('table', { class: 'sum', 'data-testid': 'cl-summary' },
      h('thead', null, h('tr', null, h('th', { text: L10.head.name }), h('th', { text: L10.head.sessions }), h('th', { text: L10.att.P }), h('th', { text: L10.att.L }),
        h('th', { text: L10.att.E }), h('th', { text: L10.att.U }), h('th', { text: '+' }), h('th', { text: '−' }), L.CRITERIA.map((k) => h('th', { text: L10.head.avg + ' ' + L10.crit[k] })))),
      h('tbody', null, sum.map((r) => {
        let plus = 0, minus = 0;
        L.TAGS.forEach((x) => { if (x.sign > 0) plus += r.tags[x.id]; else minus += r.tags[x.id]; });
        return h('tr', null, h('td', { text: r.name }), h('td', { text: String(r.sessions) }), L.ATT.map((a) => h('td', { text: String(r.att[a]) })),
          h('td', { class: 'plus', text: String(plus) }), h('td', { class: 'minus', text: String(minus) }), L.CRITERIA.map((k) => h('td', { text: r.avg[k] == null ? '–' : String(r.avg[k]) })));
      })))));
  return [exportBar, sess, table];
}

// ---------- vẽ ----------
let lastTab = null;
function render(keepScroll) {
  const view = document.getElementById('view');
  const y = window.scrollY;
  if (!db.classes.length && !mode) mode = 'new';
  renderChrome();
  view.replaceChildren();
  if (mode) { view.append(viewSetup()); } else {
    const c = curClass(); const b = curSession(); save();
    const body = { att: viewAtt, log: viewLog, rate: viewRate, hist: viewHist }[ui.tab] || viewAtt;
    view.append(...[].concat(body(c, b)));
    view.dataset.tab = ui.tab;
  }
  if (!storeOk) view.prepend(h('div', { class: 'warn', role: 'alert', text: t('cl.hist.storeNote') }));
  if (keepScroll || lastTab === ui.tab) window.scrollTo(0, y);
  lastTab = mode ? null : ui.tab;
  I.apply();
  const on = document.querySelector('.tab.is-on');   // điện thoại: tab đang chọn luôn nằm trong khung
  if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const f = view.querySelector('[data-autofocus]');
  if (mode && f) f.focus({ preventScroll: true });
}

// ---------- khởi động ----------
const back = document.getElementById('back');
const slot = document.getElementById('lang-slot');
if (slot) I.mountSwitch(slot);
I.onLang(() => { back.setAttribute('href', I.withUi('../start/index.html')); render(true); });
back.setAttribute('href', I.withUi('../start/index.html'));
render();
document.documentElement.className = document.documentElement.className.replace(/\s*i18n-wait/, '');
window.__classLog = { get db() { return db; }, L };
