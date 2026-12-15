// Unit test phần thuần của Sổ tay lớp học (public/class-log/js/logic.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../public/class-log/js/logic.js';

test('parseRoster: bỏ STT, cột thừa, tiêu đề, dòng trống, tên trùng', () => {
  const txt = 'STT\tHọ và tên\tNgày sinh\n1\tNguyễn Văn An\t2015\n2. Trần Thị Bình\n\n  03 - Lê  Minh   Châu \nnguyễn văn an\n';
  assert.deepEqual(L.parseRoster(txt), ['Nguyễn Văn An', 'Trần Thị Bình', 'Lê Minh Châu']);
});

test('shortNames: chữ cuối, trùng thì thêm chữ trước', () => {
  assert.deepEqual(L.shortNames(['Nguyễn Văn An', 'Trần Minh An', 'Lê Bình']), ['Văn An', 'Minh An', 'Bình']);
});

test('điểm danh: mặc định có mặt, chạm lần lượt P L E U P', () => {
  const c = L.makeClass('4A', ['An', 'Bình']);
  const b = L.makeSession(c, '2026-12-15');
  const sid = c.students[0].id;
  assert.equal(L.attOf(b, sid), 'P');
  assert.deepEqual(['L', 'E', 'U', 'P'].map(() => L.cycleAtt(b, sid)), ['L', 'E', 'U', 'P']);
  L.cycleAtt(b, sid); L.cycleAtt(b, sid);
  assert.deepEqual(L.attCounts(b, c), { P: 1, L: 0, E: 1, U: 0 });
  L.allPresent(b, c);
  assert.equal(L.attCounts(b, c).P, 2);
});

test('ghi nhãn, hoàn tác, đếm + và −', () => {
  const c = L.makeClass('4A', ['An']);
  const b = L.makeSession(c);
  const sid = c.students[0].id;
  L.logTag(b, sid, 'vol'); const e = L.logTag(b, sid, 'l1');
  assert.deepEqual(L.plusMinus(b, sid), { plus: 1, minus: 1 });
  assert.ok(L.undoEvent(b, e.id));
  assert.deepEqual(L.plusMinus(b, sid), { plus: 1, minus: 0 });
  assert.throws(() => L.logTag(b, sid, 'zzz'));
});

test('gọi tên công bằng: ưu tiên em có mặt chưa được gọi', () => {
  const c = L.makeClass('4A', ['An', 'Bình', 'Châu']);
  const b = L.makeSession(c);
  const [a, bi, ch] = c.students.map((s) => s.id);
  b.att[ch] = 'U';                  // vắng: không bao giờ bị gọi
  L.logTag(b, a, 'ans');            // An đã được gọi
  for (let i = 0; i < 20; i++) assert.equal(L.pickStudent(b, c, () => i / 20).id, bi);
  L.markPicked(b, bi);              // hết người chưa gọi -> bốc trong cả lớp có mặt
  const ids = new Set(Array.from({ length: 20 }, (_, i) => L.pickStudent(b, c, () => i / 20).id));
  assert.deepEqual([...ids].sort(), [a, bi].sort());
});

test('gợi ý thang 1–4 và điểm giáo viên chấm đè gợi ý', () => {
  const c = L.makeClass('4A', ['An', 'Bình']);
  const b = L.makeSession(c);
  const [a, bi] = c.students.map((s) => s.id);
  ['vol', 'vol', 'ask', 'ans', 'full', 'full', 'vocab', 'self'].forEach((t) => L.logTag(b, a, t));
  assert.deepEqual(L.suggest(b, a), { part: 3, eng: 4, acc: 4 });
  assert.deepEqual(L.suggest(b, bi), { part: null, eng: null, acc: null });
  L.logTag(b, bi, 'l1'); L.logTag(b, bi, 'off');
  assert.deepEqual(L.suggest(b, bi), { part: 1, eng: 1, acc: null });
  L.setRating(b, a, 'part', 4);
  assert.deepEqual(L.effectiveRating(b, a, 'part'), { val: 4, isSuggest: false });
  assert.deepEqual(L.effectiveRating(b, a, 'eng'), { val: 4, isSuggest: true });
  assert.equal(L.acceptSuggestions(b, c), 4);   // An: eng, acc; Bình: part, eng
  b.att[bi] = 'E';
  assert.deepEqual(L.suggest(b, bi), { part: null, eng: null, acc: null });
});

test('cập nhật danh sách giữ mã cũ, em bị bỏ thành gone', () => {
  const c = L.makeClass('4A', ['An', 'Bình']);
  const idA = c.students[0].id;
  L.updateRoster(c, ['an', 'Châu']);
  assert.equal(c.students[0].id, idA);
  assert.deepEqual(L.activeStudents(c).map((s) => s.name), ['an', 'Châu']);
  assert.equal(c.students.filter((s) => s.gone).length, 1);
});

test('tổng hợp nhiều buổi + CSV có BOM, chặn công thức', () => {
  const db = L.emptyDb();
  const c = L.makeClass('4A', ['An']); db.classes.push(c);
  const sid = c.students[0].id;
  const b1 = L.makeSession(c, '2026-12-14'); L.setRating(b1, sid, 'part', 2); L.logTag(b1, sid, 'vol');
  const b2 = L.makeSession(c, '2026-12-15'); L.setRating(b2, sid, 'part', 4); b2.att[sid] = 'L';
  db.sessions.push(b1, b2);
  const [r] = L.summary(db, c);
  assert.equal(r.sessions, 2); assert.equal(r.att.L, 1); assert.equal(r.avg.part, 3); assert.equal(r.tags.vol, 1);
  const csv = L.toCsv([['=1+1', 'a,b', 'x"y']]);
  assert.ok(csv.startsWith('﻿'));
  assert.equal(csv.slice(1), `'=1+1,"a,b","x""y"\r\n`);
});

test('validateDb: bỏ dữ liệu hỏng, giữ dữ liệu đúng', () => {
  const c = L.makeClass('4A', ['An']);
  const b = L.makeSession(c, '2026-12-15'); L.logTag(b, c.students[0].id, 'vol');
  const raw = JSON.parse(JSON.stringify({ classes: [c, null], sessions: [b, { id: 'x', classId: 'nope', date: '2026-01-01' }], cur: { classId: c.id } }));
  raw.sessions[0].events.push({ sid: 'q', tag: 'bad' });
  const db = L.validateDb(raw);
  assert.equal(db.classes.length, 1); assert.equal(db.sessions.length, 1);
  assert.equal(db.sessions[0].events.length, 1); assert.equal(db.cur.classId, c.id);
  assert.equal(L.validateDb({}), null);
});
