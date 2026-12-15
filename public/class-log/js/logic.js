// Sổ tay lớp học / Class Log: phần THUẦN (không DOM, không localStorage) để unit test bằng node --test.
// Dữ liệu chỉ nằm trên máy giáo viên (localStorage), xuất CSV/JSON khi cần. Không backend.

export const VERSION = 1;

// Trạng thái điểm danh. Chạm vào ô học sinh: lần lượt P -> L -> E -> U -> P.
export const ATT = ['P', 'L', 'E', 'U'];   // Có mặt, Đi muộn, Vắng có phép, Vắng không phép
export const isPresent = (a) => a === 'P' || a === 'L';
export function nextAtt(a) {
  const i = ATT.indexOf(a);
  return ATT[(i < 0 ? 0 : i + 1) % ATT.length];
}

// Nhãn tương tác. sign: +1 tích cực, -1 cần nhắc. called: tính là "đã được gọi / đã lên tiếng" trong buổi.
// Nhóm theo khảo sát ESL/TESOL: tham gia (WTC), dùng tiếng Anh, cần nhắc.
export const TAGS = [
  { id: 'vol', group: 'part', sign: 1, called: true },    // Xung phong trả lời
  { id: 'ans', group: 'part', sign: 1, called: true },    // Trả lời khi được gọi
  { id: 'ask', group: 'part', sign: 1, called: true },    // Hỏi lại / đặt câu hỏi
  { id: 'help', group: 'part', sign: 1, called: false },  // Giúp bạn, làm nhóm tốt
  { id: 'full', group: 'eng', sign: 1, called: true },    // Nói cả câu tiếng Anh
  { id: 'vocab', group: 'eng', sign: 1, called: true },   // Dùng từ mới của bài
  { id: 'self', group: 'eng', sign: 1, called: true },    // Tự sửa lỗi
  { id: 'l1', group: 'remind', sign: -1, called: false }, // Nói tiếng Việt khi cần nói tiếng Anh
  { id: 'off', group: 'remind', sign: -1, called: false },// Mất tập trung
  { id: 'hw', group: 'remind', sign: -1, called: false }, // Chưa làm bài
];
export const TAG_IDS = TAGS.map((t) => t.id);
export const tagById = (id) => TAGS.find((t) => t.id === id) || null;
export const CRITERIA = ['part', 'eng', 'acc'];          // Tham gia, Dùng tiếng Anh, Chính xác & trôi chảy
export const SCALE = [1, 2, 3, 4];                       // Mới bắt đầu, Đang tiến bộ, Đạt, Vượt mong đợi

// ---------- ngày, mã ----------
export function today(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
let seq = 0;
export function uid(prefix = 'x') {
  seq = (seq + 1) % 1e6;
  return prefix + Date.now().toString(36) + seq.toString(36) + Math.floor(Math.random() * 1296).toString(36);
}

// ---------- danh sách lớp ----------
// Dán từ Excel / Zalo / Word: mỗi dòng 1 em; bỏ số thứ tự đầu dòng, cột thừa sau dấu Tab, dòng trống, tên trùng.
export function parseRoster(text) {
  const out = [];
  const seen = new Set();
  String(text || '').split(/\r?\n/).forEach((line) => {
    let s = line.split('\t').map((c) => c.trim()).filter(Boolean);
    if (!s.length) return;
    // cột đầu là số thứ tự (1, 1., 01) thì lấy cột sau
    if (s.length > 1 && /^\d{1,3}[.)]?$/.test(s[0])) s = s.slice(1);
    let name = s[0].replace(/^\d{1,3}\s*[.)\-]\s*/, '').replace(/\s+/g, ' ').trim();
    if (!name || /^(stt|no\.?|họ (và )?tên|ho ten|name|full name)$/i.test(name)) return;
    name = name.slice(0, 60);
    const key = name.toLocaleLowerCase('vi');
    if (seen.has(key)) return;
    seen.add(key);
    out.push(name);
  });
  return out;
}

// Tên gọi trên ô: tiếng Việt gọi bằng chữ cuối (Nguyễn Văn An -> An); trùng chữ cuối thì thêm chữ trước (Văn An).
export function shortNames(names) {
  const words = names.map((n) => n.trim().split(/\s+/));
  const res = words.map((w) => w[w.length - 1] || '');
  for (let take = 2; take <= 4; take++) {
    const count = new Map();
    res.forEach((r) => count.set(r.toLocaleLowerCase('vi'), (count.get(r.toLocaleLowerCase('vi')) || 0) + 1));
    let changed = false;
    res.forEach((r, i) => {
      if (count.get(r.toLocaleLowerCase('vi')) > 1 && words[i].length >= take) {
        res[i] = words[i].slice(-take).join(' ');
        changed = true;
      }
    });
    if (!changed) break;
  }
  return res;
}

// ---------- dữ liệu ----------
export function emptyDb() { return { v: VERSION, classes: [], sessions: [], cur: { classId: null, sessionId: null } }; }

export function makeClass(name, studentNames) {
  return {
    id: uid('c'), name: String(name || '').trim().slice(0, 60) || 'Lớp',
    students: studentNames.map((n) => ({ id: uid('s'), name: n })),
  };
}

// Cập nhật danh sách: giữ mã em cũ (khớp theo tên) để lịch sử không mất; em bị bỏ thì đánh dấu gone.
export function updateRoster(cls, names) {
  const byName = new Map(cls.students.map((s) => [s.name.toLocaleLowerCase('vi'), s]));
  const next = [];
  const keep = new Set();
  names.forEach((n) => {
    const old = byName.get(n.toLocaleLowerCase('vi'));
    if (old) { next.push({ ...old, name: n, gone: false }); keep.add(old.id); } else next.push({ id: uid('s'), name: n });
  });
  cls.students.forEach((s) => { if (!keep.has(s.id)) next.push({ ...s, gone: true }); });
  cls.students = next;
  return cls;
}
export const activeStudents = (cls) => (cls ? cls.students.filter((s) => !s.gone) : []);

export function makeSession(cls, date = today()) {
  const att = {};
  activeStudents(cls).forEach((s) => { att[s.id] = 'P'; });
  return { id: uid('b'), classId: cls.id, date, att, events: [], ratings: {}, notes: {}, picked: {} };
}

// Buổi của lớp trong ngày (nếu đã có) hoặc null.
export function sessionFor(db, classId, date) {
  const list = db.sessions.filter((b) => b.classId === classId && b.date === date);
  return list.length ? list[list.length - 1] : null;
}
export const sessionsOf = (db, classId) =>
  db.sessions.filter((b) => b.classId === classId).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

// ---------- điểm danh ----------
export function attOf(sess, sid) { return (sess.att && sess.att[sid]) || 'P'; }
export function cycleAtt(sess, sid) { sess.att[sid] = nextAtt(attOf(sess, sid)); return sess.att[sid]; }
export function allPresent(sess, cls) { activeStudents(cls).forEach((s) => { sess.att[s.id] = 'P'; }); }
export function attCounts(sess, cls) {
  const c = { P: 0, L: 0, E: 0, U: 0 };
  activeStudents(cls).forEach((s) => { c[attOf(sess, s.id)]++; });
  return c;
}

// ---------- ghi tương tác ----------
export function logTag(sess, sid, tag, t = Date.now()) {
  if (!tagById(tag)) throw new Error('nhãn lạ: ' + tag);
  const ev = { id: uid('e'), sid, tag, t };
  sess.events.push(ev);
  return ev;
}
export function undoEvent(sess, evId) {
  const i = sess.events.findIndex((e) => e.id === evId);
  if (i < 0) return false;
  sess.events.splice(i, 1);
  return true;
}
export function tallies(sess, sid) {
  const c = {};
  TAG_IDS.forEach((id) => { c[id] = 0; });
  sess.events.forEach((e) => { if (e.sid === sid && c[e.tag] != null) c[e.tag]++; });
  return c;
}
export function plusMinus(sess, sid) {
  let plus = 0, minus = 0;
  sess.events.forEach((e) => {
    if (e.sid !== sid) return;
    const t = tagById(e.tag);
    if (!t) return;
    if (t.sign > 0) plus++; else minus++;
  });
  return { plus, minus };
}
// Đã lên tiếng / đã được gọi trong buổi: có nhãn "called" hoặc đã bị bốc tên.
export function wasCalled(sess, sid) {
  if (sess.picked && sess.picked[sid]) return true;
  return sess.events.some((e) => e.sid === sid && tagById(e.tag) && tagById(e.tag).called);
}

// Gọi tên công bằng: bốc ngẫu nhiên trong các em có mặt mà chưa được gọi; hết thì bốc trong cả lớp có mặt.
export function pickStudent(sess, cls, rand = Math.random, exclude = null) {
  const present = activeStudents(cls).filter((s) => isPresent(attOf(sess, s.id)));
  if (!present.length) return null;
  let pool = present.filter((s) => !wasCalled(sess, s.id) && s.id !== exclude);
  if (!pool.length) pool = present.filter((s) => s.id !== exclude);
  if (!pool.length) pool = present;
  return pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))];
}
export function markPicked(sess, sid) { if (!sess.picked) sess.picked = {}; sess.picked[sid] = true; }

// ---------- ước lượng cuối buổi (thang 1–4) ----------
// Gợi ý từ nhãn đã ghi; không đủ bằng chứng thì null (giáo viên tự chấm). Giáo viên luôn là người quyết định.
const band = (x, cuts) => (x >= cuts[2] ? 4 : x >= cuts[1] ? 3 : x >= cuts[0] ? 2 : 1);
export function suggest(sess, sid) {
  const c = tallies(sess, sid);
  const out = { part: null, eng: null, acc: null };
  const partEv = c.vol + c.ans + c.ask + c.help + c.off;
  if (partEv) out.part = band(c.vol + c.ask + c.help + 0.5 * c.ans - c.off, [0.5, 2, 4]);
  const engEv = c.full + c.vocab + c.self + c.l1;
  if (engEv) out.eng = band(c.full + c.vocab + c.self - c.l1, [0, 1, 3]);
  if (c.full + c.self) out.acc = band(c.full + c.self, [0, 1, 3]);
  // vắng thì không gợi ý
  if (!isPresent(attOf(sess, sid))) return { part: null, eng: null, acc: null };
  return out;
}
export function ratingOf(sess, sid) { return (sess.ratings && sess.ratings[sid]) || {}; }
export function setRating(sess, sid, crit, val) {
  if (!CRITERIA.includes(crit)) throw new Error('tiêu chí lạ: ' + crit);
  if (!sess.ratings[sid]) sess.ratings[sid] = {};
  if (val == null) delete sess.ratings[sid][crit]; else sess.ratings[sid][crit] = Math.max(1, Math.min(4, Math.round(val)));
}
// Điểm hiển thị: giáo viên đã chấm thì lấy điểm đó, chưa thì lấy gợi ý (đánh dấu isSuggest).
export function effectiveRating(sess, sid, crit) {
  const r = ratingOf(sess, sid);
  if (r[crit] != null) return { val: r[crit], isSuggest: false };
  const s = suggest(sess, sid)[crit];
  return { val: s, isSuggest: s != null };
}
export function acceptSuggestions(sess, cls) {
  let n = 0;
  activeStudents(cls).forEach((s) => {
    const sg = suggest(sess, s.id);
    CRITERIA.forEach((k) => {
      if (sg[k] != null && ratingOf(sess, s.id)[k] == null) { setRating(sess, s.id, k, sg[k]); n++; }
    });
  });
  return n;
}

// ---------- tổng hợp nhiều buổi ----------
export function summary(db, cls) {
  const list = sessionsOf(db, cls.id);
  return activeStudents(cls).map((s) => {
    const att = { P: 0, L: 0, E: 0, U: 0 };
    const tags = {};
    TAG_IDS.forEach((id) => { tags[id] = 0; });
    const sum = { part: [0, 0], eng: [0, 0], acc: [0, 0] };
    list.forEach((b) => {
      if (!(s.id in b.att)) return;   // em vào lớp sau buổi này
      att[attOf(b, s.id)]++;
      const t = tallies(b, s.id);
      TAG_IDS.forEach((id) => { tags[id] += t[id]; });
      const r = ratingOf(b, s.id);
      CRITERIA.forEach((k) => { if (r[k] != null) { sum[k][0] += r[k]; sum[k][1]++; } });
    });
    const avg = {};
    CRITERIA.forEach((k) => { avg[k] = sum[k][1] ? Math.round((sum[k][0] / sum[k][1]) * 10) / 10 : null; });
    return { id: s.id, name: s.name, sessions: att.P + att.L + att.E + att.U, att, tags, avg };
  });
}

// ---------- xuất CSV (Excel đọc được tiếng Việt nhờ BOM) ----------
export function csvCell(v) {
  if (v == null) return '';
  let s = String(v);
  if (/^[=+\-@]/.test(s)) s = "'" + s;   // chặn công thức khi mở bằng Excel
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
export function toCsv(rows) { return '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'; }

// labels: { att: {P,L,E,U}, tags: {id: text}, crit: {part,eng,acc}, head: {...} } do giao diện truyền vào (theo ngôn ngữ).
export function sessionRows(sess, cls, L) {
  const head = [L.head.no, L.head.name, L.head.att, ...TAG_IDS.map((id) => L.tags[id]), ...CRITERIA.map((k) => L.crit[k]), L.head.note];
  const rows = [head];
  activeStudents(cls).forEach((s, i) => {
    if (!(s.id in sess.att)) return;
    const t = tallies(sess, s.id);
    const r = ratingOf(sess, s.id);
    rows.push([i + 1, s.name, L.att[attOf(sess, s.id)], ...TAG_IDS.map((id) => t[id] || ''), ...CRITERIA.map((k) => r[k] ?? ''), (sess.notes && sess.notes[s.id]) || '']);
  });
  return rows;
}
export function summaryRows(db, cls, L) {
  const head = [L.head.no, L.head.name, L.head.sessions, L.att.P, L.att.L, L.att.E, L.att.U, ...TAG_IDS.map((id) => L.tags[id]), ...CRITERIA.map((k) => L.head.avg + ' ' + L.crit[k])];
  return [head, ...summary(db, cls).map((r, i) => [i + 1, r.name, r.sessions, r.att.P, r.att.L, r.att.E, r.att.U, ...TAG_IDS.map((id) => r.tags[id] || ''), ...CRITERIA.map((k) => r.avg[k] ?? '')])];
}

// ---------- sao lưu / khôi phục ----------
export function validateDb(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.classes) || !Array.isArray(o.sessions)) return null;
  const db = emptyDb();
  o.classes.forEach((c) => {
    if (!c || typeof c.id !== 'string' || !Array.isArray(c.students)) return;
    db.classes.push({
      id: c.id, name: String(c.name || 'Lớp').slice(0, 60),
      students: c.students.filter((s) => s && typeof s.id === 'string').map((s) => ({ id: s.id, name: String(s.name || '').slice(0, 60), ...(s.gone ? { gone: true } : {}) })),
    });
  });
  const ids = new Set(db.classes.map((c) => c.id));
  o.sessions.forEach((b) => {
    if (!b || typeof b.id !== 'string' || !ids.has(b.classId) || !/^\d{4}-\d{2}-\d{2}$/.test(b.date)) return;
    db.sessions.push({
      id: b.id, classId: b.classId, date: b.date,
      att: Object.fromEntries(Object.entries(b.att || {}).filter(([, v]) => ATT.includes(v))),
      events: (Array.isArray(b.events) ? b.events : []).filter((e) => e && tagById(e.tag) && typeof e.sid === 'string'),
      ratings: b.ratings && typeof b.ratings === 'object' ? b.ratings : {},
      notes: b.notes && typeof b.notes === 'object' ? b.notes : {},
      picked: b.picked && typeof b.picked === 'object' ? b.picked : {},
    });
  });
  if (o.cur && ids.has(o.cur.classId)) db.cur = { classId: o.cur.classId, sessionId: o.cur.sessionId || null };
  return db;
}
