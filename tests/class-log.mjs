// Kiểm thử giao diện Sổ tay lớp học (public/class-log) + thẻ thứ 3 ở màn chọn.
// Chạy khi đã có Vite dev: PORT=5211 node tests/class-log.mjs   Ảnh: screenshots/class-log/
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = `http://localhost:${process.env.PORT || 5211}/`;
const SHOT = process.env.SHOT_DIR || path.join(ROOT, 'screenshots', 'class-log');
mkdirSync(SHOT, { recursive: true });
const ROSTER = ['STT\tHọ và tên', '1\tNguyễn Văn An', '2\tTrần Thị Bình', '3\tLê Minh Châu', '4\tPhạm Gia Dũng', '5\tHoàng Ngọc Hà',
  '6\tVũ Đức Khang', '7\tĐặng Thu Linh', '8\tBùi Quang Minh', '9\tĐỗ Bảo Ngọc', '10\tNgô Thanh Phúc', '11\tLý Hải Quân', '12\tTrần Minh An'].join('\n');

const res = [];
const ok = (c, m) => { res.push([m, !!c]); console.log((c ? 'ĐẠT  ' : 'TRƯỢT') + ' ' + m); };
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));

async function ctx(w, h) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, acceptDownloads: true });
  const p = await c.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return { c, p, errors };
}
const shot = (p, name) => p.screenshot({ path: path.join(SHOT, name + '.png') });

// ---------- 1920x1080: luồng đầy đủ ----------
{
  const { c, p, errors } = await ctx(1920, 1080);
  await p.goto(BASE + 'start/index.html');
  await p.waitForSelector('[data-testid=part-classlog]');
  const boxes = await p.$$eval('.part-card', (els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.right, r.bottom]; }));
  ok(boxes.length === 3, 'màn chọn có 3 thẻ');
  ok(boxes.every(([l, r, b]) => l >= 0 && r <= 1920 && b <= 1080), '3 thẻ nằm gọn trong 1920x1080');
  await shot(p, '1920-start');
  // Thẻ đang ở trạng thái "Sắp ra mắt": có nhãn, không có liên kết, bấm không đi đâu.
  ok((await p.textContent('[data-testid=classlog-soon]')) === 'Sắp ra mắt', 'thẻ Sổ tay có nhãn Sắp ra mắt');
  ok((await p.getAttribute('[data-testid=part-classlog]', 'aria-disabled')) === 'true' && !(await p.getAttribute('[data-testid=part-classlog]', 'href')), 'thẻ Sổ tay khoá, không có liên kết');
  await p.click('[data-testid=part-classlog]', { force: true });
  await p.waitForTimeout(300);
  ok(new URL(p.url()).pathname.endsWith('/start/index.html'), 'bấm thẻ Sắp ra mắt: vẫn ở màn chọn');
  await p.goto(BASE + 'class-log/index.html');   // trang vẫn mở được bằng địa chỉ trực tiếp
  await p.waitForSelector('[data-testid=cl-setup-roster]');
  await shot(p, '1920-setup-empty');
  await p.fill('[data-testid=cl-setup-name]', '4A – Unit 5');
  await p.fill('[data-testid=cl-setup-roster]', ROSTER);
  ok((await p.textContent('[data-testid=cl-setup-count]')).includes('12'), 'dán danh sách: nhận 12 em (bỏ dòng tiêu đề)');
  await shot(p, '1920-setup-filled');
  await p.click('[data-testid=cl-setup-save]');
  await p.waitForSelector('[data-testid=cl-grid]');

  // Điểm danh
  const stu = (i) => p.locator('[data-testid=cl-stu]').nth(i);
  ok((await p.locator('[data-testid=cl-stu]').count()) === 12, '12 ô học sinh');
  ok((await stu(0).textContent()).includes('Văn An') && (await stu(11).textContent()).includes('Minh An'), 'tên ngắn: hai em tên An phân biệt được');
  await stu(1).click();
  await stu(2).click(); await stu(2).click();
  await stu(3).click(); await stu(3).click(); await stu(3).click();
  ok((await stu(1).getAttribute('data-att')) === 'L' && (await stu(2).getAttribute('data-att')) === 'E' && (await stu(3).getAttribute('data-att')) === 'U', 'chạm: Đi muộn / Vắng có phép / Vắng không phép');
  ok((await p.textContent('[data-testid=cl-att-summary]')).includes('10/12'), 'tóm tắt 10/12 có mặt (đi muộn tính có mặt)');
  const tile = await stu(0).boundingBox();
  ok(tile.height >= 64 && tile.width >= 64, `ô học sinh đủ lớn để chạm (${Math.round(tile.width)}x${Math.round(tile.height)})`);
  await shot(p, '1920-att');

  // Ghi tương tác
  await p.click('[data-testid=cl-tab-log]');
  ok(await stu(3).isDisabled(), 'em vắng không chạm được ở tab Ghi tương tác');
  ok((await p.textContent('[data-testid=cl-not-called]')).includes('10'), 'chưa lên tiếng: 10');
  await stu(0).click();
  await p.waitForSelector('[data-testid=cl-tag-vol]');
  const tagBox = await p.locator('[data-testid=cl-tag-vol]').boundingBox();
  ok(tagBox.height >= 56, `nút nhãn cao ${Math.round(tagBox.height)}px`);
  await shot(p, '1920-tag-sheet');
  await p.click('[data-testid=cl-tag-vol]');
  ok((await stu(0).locator('[data-testid=cl-plus]').textContent()) === '+1', 'ghi Xung phong: +1');
  await shot(p, '1920-log-toast');
  await p.click('[data-testid=cl-undo]');
  ok((await stu(0).locator('[data-testid=cl-plus]').textContent()) === '+0', 'Hoàn tác: về +0');
  for (const [i, tags] of [[0, ['vol', 'full', 'full', 'vocab']], [4, ['ans', 'l1']], [5, ['ask', 'self', 'full']], [6, ['off', 'l1']]]) {
    for (const tg of tags) { await stu(i).click(); await p.click(`[data-testid=cl-tag-${tg}]`); }
  }
  await p.click('[data-testid=cl-pick]');
  await p.waitForSelector('[data-testid=cl-pick-name]');
  const picked = await p.textContent('[data-testid=cl-pick-name]');
  ok(!['Văn An', 'Hà', 'Khang', 'Linh', 'Bình'].includes(picked) || picked === 'Bình', 'gọi ngẫu nhiên: không bốc em đã lên tiếng');
  ok(!['Châu', 'Dũng'].includes(picked), 'gọi ngẫu nhiên: không bốc em vắng');
  await p.waitForTimeout(450);
  await shot(p, '1920-pick');
  await p.click('[data-testid=cl-tag-ans]');
  await p.click('[data-testid=cl-private]');
  ok((await p.locator('[data-testid=cl-plus]').count()) === 0, 'chế độ kín: ẩn số đếm');
  await shot(p, '1920-log-private');
  await p.click('[data-testid=cl-private]');
  await shot(p, '1920-log');

  // Cuối buổi
  await p.click('[data-testid=cl-tab-rate]');
  const row0 = p.locator('[data-testid=cl-rate-row]').first();
  ok((await row0.locator('.seg-btn.is-suggest').count()) === 3, 'An có 3 điểm gợi ý (nét đứt)');
  await shot(p, '1920-rate-suggest');
  await p.click('[data-testid=cl-accept]');
  ok((await row0.locator('.seg-btn.is-on').count()) === 3, 'Nhận mọi gợi ý: thành điểm chấm');
  await row0.locator('[data-testid=cl-rate-part-4]').click();
  ok((await row0.locator('[data-testid=cl-rate-part-4]').getAttribute('aria-pressed')) === 'true', 'giáo viên chấm lại tiêu chí Tham gia = 4');
  await row0.locator('input.note').fill('Phát âm tốt, cần nói to hơn');
  await row0.locator('input.note').press('Tab');
  await shot(p, '1920-rate');

  // Lịch sử & xuất file
  await p.click('[data-testid=cl-tab-hist]');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-testid=cl-export-session]')]);
  const csv = readFileSync(await dl.path(), 'utf8');
  ok(csv.charCodeAt(0) === 0xfeff && csv.includes('Nguyễn Văn An') && csv.includes('Phát âm tốt'), 'CSV buổi: có BOM, tên tiếng Việt, nhận xét');
  ok(csv.includes('Vắng không phép') && csv.includes('Đi muộn'), 'CSV buổi: có trạng thái điểm danh');
  const [dl2] = await Promise.all([p.waitForEvent('download'), p.click('[data-testid=cl-backup]')]);
  const backup = readFileSync(await dl2.path(), 'utf8');
  ok(JSON.parse(backup).classes.length === 1, 'sao lưu JSON đọc lại được');
  await shot(p, '1920-hist');

  // Tải lại trang: dữ liệu còn
  await p.reload();
  await p.waitForSelector('[data-testid=cl-summary]');
  ok((await p.textContent('[data-testid=cl-summary]')).includes('Nguyễn Văn An'), 'tải lại trang: dữ liệu vẫn còn');

  // English
  await p.click('[data-testid=lang-en]');
  ok((await p.textContent('.name')) === 'Class Log' && (await p.textContent('[data-testid=cl-tab-att]')) === 'Attendance', 'chuyển EN: Class Log / Attendance');
  await p.click('[data-testid=cl-tab-log]');
  await shot(p, '1920-log-en');
  await p.goto(BASE + 'start/index.html?ui=en');
  await p.waitForSelector('[data-testid=part-classlog]');
  ok((await p.textContent('[data-testid=part-classlog] .part-name')) === 'Class Log', 'thẻ ở màn chọn EN: Class Log');
  ok((await p.textContent('[data-testid=classlog-soon]')) === 'Upcoming', 'nhãn EN: Upcoming');
  await shot(p, '1920-start-en');
  await p.evaluate(() => localStorage.setItem('eslhub.ui', 'vi'));
  ok(errors.length === 0, 'không lỗi console (1920): ' + errors.join(' | '));
  await c.close();
}

// ---------- 1366x768 và 390x844: dùng lại dữ liệu mẫu ----------
for (const [w, hgt] of [[1366, 768], [390, 844]]) {
  const { c, p, errors } = await ctx(w, hgt);
  await p.goto(BASE + 'start/index.html');
  await p.waitForSelector('[data-testid=part-classlog]');
  const over = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  ok(!over, `màn chọn ${w}: không tràn ngang`);
  await shot(p, `${w}-start`);
  await p.goto(BASE + 'class-log/index.html');
  await p.fill('[data-testid=cl-setup-name]', '4A');
  await p.fill('[data-testid=cl-setup-roster]', ROSTER);
  await p.click('[data-testid=cl-setup-save]');
  await p.waitForSelector('[data-testid=cl-grid]');
  await p.locator('[data-testid=cl-stu]').nth(1).click();
  ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `Sổ tay ${w}: không tràn ngang`);
  await shot(p, `${w}-att`);
  await p.click('[data-testid=cl-tab-log]');
  await p.locator('[data-testid=cl-stu]').first().click();
  await p.waitForSelector('[data-testid=cl-tag-vol]');
  await shot(p, `${w}-tag-sheet`);
  await p.click('[data-testid=cl-tag-vol]');
  await p.click('[data-testid=cl-tab-rate]');
  ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `Cuối buổi ${w}: không tràn ngang`);
  await shot(p, `${w}-rate`);
  await p.click('[data-testid=cl-tab-hist]');
  await shot(p, `${w}-hist`);
  ok(errors.length === 0, `không lỗi console (${w}): ` + errors.join(' | '));
  await c.close();
}

await browser.close();
const pass = res.filter((r) => r[1]).length;
console.log(`\n${pass}/${res.length} đạt`);
process.exit(pass === res.length ? 0 : 1);
