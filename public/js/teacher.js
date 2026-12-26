// Trang giáo viên CODE CITY: tài khoản, ngân hàng câu hỏi 12 dạng (thêm/sửa/xóa/sao chép/sắp xếp/bật-tắt/xem trước),
// nhập-xuất Excel/CSV/JSON, khôi phục 12 câu mặc định, tạo phòng (hội thi / luyện tập / diễn tập, CHẾ ĐỘ HỘI THI),
// lịch sử và báo cáo học tập (bản đồ tri thức, ngưỡng điều chỉnh được, xuất Excel/CSV).
import { $, $$, esc, api, toast, modal, confirmBox, icon, fmtTime } from './common.js';
import { TYPES, LEVELS, GROUPS, ROBOT_KEYS, estimateSec, normalizeQuestion } from './shared/city.mjs';
import { openEditor, pickType, preview } from './qeditor.js';
import { robotSVG } from './robots.js';

const app = $('#app'); let me = null; let meta = null;
const fmtS = (s) => `${Math.floor(s / 60)} phút ${String(Math.round(s % 60)).padStart(2, '0')} giây`;
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

async function boot() {
  meta = await api('/api/meta');
  try { me = await api('/api/auth/me'); } catch { me = null; }
  window.addEventListener('hashchange', route); route();
}
function setNav(k) { $$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === k)); }
function route() {
  document.querySelectorAll('.modal-back').forEach(m => m.remove());
  if (!me) return renderAuth();
  $('#topbar').classList.remove('hidden'); $('#who').textContent = me.name;
  const h = location.hash.slice(1) || 'bo-cau-hoi'; const [page, id] = h.split('/');
  loadActive();
  if (page === 'bo' && id) { setNav('bo'); return renderSet(+id); }
  if (page === 'lich-su') { setNav('lich'); return renderHistory(); }
  if (page.startsWith('bao-cao-')) { setNav('lich'); return renderReport(+page.slice(8)); }
  if (page === 'bao-cao' && id) { setNav('lich'); return renderReport(+id); }
  if (page === 'tai-khoan') { setNav('tai'); return renderAccount(); }
  setNav('bo'); renderSets(page === 'luyen-tap' ? 'practice' : null);
}
$('#logout').onclick = async () => { await api('/api/auth/logout', { method: 'POST' }); location.hash = ''; location.reload(); };
async function loadActive() {
  try {
    const list = await api('/api/rooms/active');
    $('#activeRooms').innerHTML = list.length ? `<div class="active-banner"><div class="panel"><b>Phòng đang mở:</b>${list.map(r => `<span class="row" style="gap:4px"><span class="tag ${r.kind === 'rehearsal' ? 'rh' : 'ok'}">${r.kind === 'rehearsal' ? 'Diễn tập' : r.kind === 'practice' ? 'Luyện tập' : 'Hội thi'} ${r.code}</span>${esc(r.title)} (${r.players} HS)<a class="btn sm green" href="/trinh-chieu?code=${r.code}" target="_blank">Màn chiếu</a><a class="btn sm" href="/dieu-khien?code=${r.code}" target="_blank">Điều khiển</a></span>`).join('')}</div></div>` : '';
  } catch { /* bỏ qua */ }
}

// ---------- đăng nhập / đăng ký ----------
function renderAuth(tab = 'login') {
  $('#topbar').classList.add('hidden'); $('#activeRooms').innerHTML = '';
  app.innerHTML = `<div class="auth-wrap">
    <div class="auth-hero"><div class="cc-logo">CODE CITY</div><div class="cc-sub">KIẾN TẠO THÀNH PHỐ TƯƠNG LAI</div>
      <div class="row" style="justify-content:center;margin:16px 0">${ROBOT_KEYS.slice(0, 6).map(k => robotSVG(k, { size: 64, mood: 'happy' })).join('')}</div>
      <p class="muted">Mỗi câu trả lời đúng – Một công trình được thắp sáng. Mỗi học sinh – Một nhà kiến tạo tương lai! Trò chơi ôn tập 8 phút cho cả lớp: 12 nhiệm vụ về lệnh vào ra đơn giản, 4 chặng khôi phục thành phố, không loại ai, không trừ điểm, không tính tốc độ.</p></div>
    <div class="panel fancy"><div class="tabs"><button data-t="login" class="${tab === 'login' ? 'on' : ''}">Đăng nhập</button><button data-t="reg" class="${tab === 'reg' ? 'on' : ''}">Đăng ký giáo viên</button></div>
      <form id="authForm" class="stack">
        ${tab === 'reg' ? '<div><label class="f">Họ và tên</label><input class="input" name="name" required maxlength="80"></div><div><label class="f">Trường (không bắt buộc)</label><input class="input" name="school" maxlength="120"></div>' : ''}
        <div><label class="f">Email</label><input class="input" name="email" type="email" required autocomplete="email" autocapitalize="off" spellcheck="false"></div>
        <div><label class="f">Mật khẩu</label><div class="pw-wrap"><input class="input" name="password" id="pwIn" type="password" required minlength="6" autocomplete="${tab === 'reg' ? 'new-password' : 'current-password'}" autocapitalize="off" autocorrect="off" spellcheck="false"><button type="button" class="pw-eye" id="pwEye">Hiện</button></div><small class="muted" id="pwWarn"></small></div>
        <button class="btn lg" style="width:100%">${tab === 'reg' ? 'Tạo tài khoản' : 'Đăng nhập'}</button>
        <p class="muted small center">Học sinh không cần tài khoản – chỉ cần mã phòng. <a href="/play">Vào trang học sinh</a></p>
      </form></div></div>`;
  $$('.tabs button').forEach(b => b.onclick = () => renderAuth(b.dataset.t));
  $('#pwEye').onclick = () => { const i = $('#pwIn'); const show = i.type === 'password'; i.type = show ? 'text' : 'password'; $('#pwEye').textContent = show ? 'Ẩn' : 'Hiện'; };
  $('#pwIn').oninput = () => { $('#pwWarn').textContent = /[^\x20-\x7e]/.test($('#pwIn').value) ? 'Mật khẩu đang có chữ có dấu – kiểm tra bộ gõ tiếng Việt nếu không cố ý.' : ''; };
  $('#authForm').onsubmit = async (e) => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    try { await api(tab === 'reg' ? '/api/auth/register' : '/api/auth/login', { method: 'POST', body: f }); me = await api('/api/auth/me'); toast(tab === 'reg' ? 'Chào mừng thầy cô! Bộ 12 câu mặc định đã được tạo sẵn.' : 'Đăng nhập thành công', 'ok'); route(); }
    catch (err) { toast(err.message, 'err'); }
  };
}

// ---------- danh sách bộ câu hỏi ----------
const sumTags = (s) => `<span class="badge">${s.contest} câu thi</span><span class="badge gold">${s.points} điểm</span><span class="badge">${fmtS(s.seconds)} trả lời</span>${s.practice ? `<span class="badge">${s.practice} câu luyện tập</span>` : ''}${s.disabled ? `<span class="badge">${s.disabled} câu đang tắt</span>` : ''}`;
async function renderSets(preferKind) {
  const sets = await api('/api/sets');
  app.innerHTML = `<div class="row between"><h1>Ngân hàng câu hỏi</h1><div class="row"><a class="btn ghost" href="/api/import/template">${icon('download')} Tệp Excel mẫu</a><button class="btn ghost" id="defSet">${icon('refresh')} Tạo bộ 12 câu mặc định</button><button class="btn" id="newSet">${icon('plus')} Bộ câu hỏi mới</button></div></div>
    <div class="sets-grid">${sets.map(s => `<div class="panel set-card"><h3>${esc(s.title)}</h3><div class="tags">${s.subject ? `<span class="badge">${esc(s.subject)}</span>` : ''}${s.grade ? `<span class="badge">${esc(s.grade)}</span>` : ''}${s.lesson ? `<span class="badge">${esc(s.lesson)}</span>` : ''}</div>
      <div class="tags">${sumTags(s.summary)}</div><div class="muted small">Cập nhật ${fmtTime(s.updated_at)}</div>
      <div class="acts"><button class="btn sm contest-btn" data-contest="${s.id}" ${s.summary.contest ? '' : 'disabled'}>CHẾ ĐỘ HỘI THI</button><button class="btn sm green" data-play="${s.id}" ${s.summary.contest ? '' : 'disabled'}>${icon('play')} Tạo phòng</button><a class="btn sm" href="#bo/${s.id}">${icon('edit')} Soạn</a><button class="icon-btn" data-dup="${s.id}" title="Sao chép">${icon('dup')}</button><button class="icon-btn danger" data-del="${s.id}" title="Xóa">${icon('trash')}</button></div></div>`).join('') || '<div class="empty panel">Chưa có bộ câu hỏi. Bấm "Tạo bộ 12 câu mặc định" để bắt đầu.</div>'}</div>`;
  $('#newSet').onclick = () => editSetMeta(null, (id) => { location.hash = '#bo/' + id; });
  $('#defSet').onclick = async () => { const r = await api('/api/sets/default', { method: 'POST' }); toast('Đã tạo bộ 12 câu mặc định', 'ok'); location.hash = '#bo/' + r.id; };
  $$('[data-play]').forEach(b => b.onclick = () => roomSetup(+b.dataset.play, { kind: preferKind || 'contest' }));
  $$('[data-contest]').forEach(b => b.onclick = () => roomSetup(+b.dataset.contest, { contest: true }));
  $$('[data-dup]').forEach(b => b.onclick = async () => { await api(`/api/sets/${b.dataset.dup}/duplicate`, { method: 'POST' }); toast('Đã sao chép', 'ok'); renderSets(); });
  $$('[data-del]').forEach(b => b.onclick = async () => { if (await confirmBox('Xóa bộ câu hỏi này? Lịch sử các buổi chơi vẫn được giữ.')) { await api('/api/sets/' + b.dataset.del, { method: 'DELETE' }); renderSets(); } });
}
function editSetMeta(set, done) {
  const s = set || {};
  const m = modal(`<header><h2>${set ? 'Thông tin bộ câu hỏi' : 'Bộ câu hỏi mới'}</h2><button class="icon-btn" data-close>Đóng</button></header><form class="stack" id="sf">
    <div><label class="f">Tên bộ câu hỏi</label><input class="input" name="title" required maxlength="160" value="${esc(s.title || '')}"></div>
    <div class="grid3"><div><label class="f">Môn học</label><input class="input" name="subject" value="${esc(s.subject || 'Tin học')}"></div><div><label class="f">Khối lớp</label><input class="input" name="grade" value="${esc(s.grade || '10')}"></div><div><label class="f">Bài học</label><input class="input" name="lesson" value="${esc(s.lesson || '')}"></div></div>
    <div><label class="f">Chủ đề</label><input class="input" name="topic" value="${esc(s.topic || '')}"></div><div><label class="f">Mô tả</label><textarea class="input" name="description" rows="2">${esc(s.description || '')}</textarea></div>
    <button class="btn">Lưu</button></form>`);
  m.el.querySelector('#sf').onsubmit = async (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); try { const r = set ? await api('/api/sets/' + set.id, { method: 'PUT', body: f }) : await api('/api/sets', { method: 'POST', body: f }); m.close(); done(set ? set.id : r.id); } catch (err) { toast(err.message, 'err'); } };
}

// ---------- soạn một bộ câu hỏi ----------
function qSummary(q) {
  const d = q.data;
  return `<div class="txt">${esc(d.text || d.code || '')}</div><div class="tags" style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px"><span class="badge">${esc(TYPES[q.type].name)}</span><span class="badge">${esc(LEVELS[q.level].name)}</span><span class="badge gold">${q.points} điểm</span><span class="badge">${q.time_limit}s</span>${(d.groups || []).map(g => `<span class="badge">${esc(GROUPS[g])}</span>`).join('')}${d.role === 'practice' ? `<span class="badge">Luyện tập cho câu ${d.similarTo}</span>` : ''}${d.trace ? '<span class="badge">Mô phỏng từng dòng</span>' : ''}</div>`;
}
async function renderSet(id) {
  let s; try { s = await api('/api/sets/' + id); } catch (e) { toast(e.message, 'err'); location.hash = ''; return; }
  const contest = s.questions.filter(q => q.data.role !== 'practice'); const practice = s.questions.filter(q => q.data.role === 'practice');
  const sm = s.summary;
  app.innerHTML = `<div class="row between"><div><a href="#bo-cau-hoi" class="muted">← Ngân hàng</a><h1 style="margin:4px 0">${esc(s.title)}</h1><div class="muted">${esc([s.subject, s.grade && 'Lớp ' + s.grade, s.lesson].filter(Boolean).join(' • '))}</div></div>
    <div class="row"><button class="btn sm ghost" id="meta">${icon('edit')} Thông tin</button><button class="btn sm contest-btn" id="contest">CHẾ ĐỘ HỘI THI</button><button class="btn sm green" id="play">${icon('play')} Tạo phòng</button></div></div>
    <div class="panel"><div class="sum-line">${sumTags(sm)}<span class="badge">Mức độ: ${[1, 2, 3, 4].map(l => `${LEVELS[l].name} ${sm.levels[l]}`).join(' · ')}</span><span class="badge">${sm.types} dạng câu hỏi</span></div>
      <div class="row"><button class="btn sm" id="add">${icon('plus')} Thêm câu hỏi</button><label class="btn sm ghost">${icon('upload')} Nhập Excel/CSV/JSON<input type="file" id="imp" accept=".xlsx,.xls,.ods,.csv,.json" hidden></label>
      <a class="btn sm ghost" href="/api/sets/${id}/export.xlsx">${icon('download')} Xuất Excel</a><a class="btn sm ghost" href="/api/sets/${id}/export.csv">CSV</a><a class="btn sm ghost" href="/api/sets/${id}/export.json">JSON</a>
      <button class="btn sm ghost" id="restore">${icon('refresh')} Khôi phục 12 câu mặc định</button></div></div>
    <h2>Câu hỏi thi (${contest.length}) <small class="muted">– kéo thả số thứ tự hoặc dùng mũi tên để sắp xếp</small></h2><div id="qList"></div>
    <h2>Câu luyện tập tương tự (${practice.length}) <small class="muted">– không tính điểm thi đua</small></h2><div id="pList"></div>`;
  const row = (q, i, list) => `<div class="q-row ${q.data.enabled === false ? 'off' : ''}" draggable="true" data-id="${q.id}"><span class="num">${i + 1}</span><div class="body">${qSummary(q)}</div>
    <div class="acts"><label class="switch" title="Bật/tắt"><input type="checkbox" data-en="${q.id}" ${q.data.enabled !== false ? 'checked' : ''}><span></span></label><button class="icon-btn" data-pv="${q.id}" title="Xem trước">${icon('eye')}</button><button class="icon-btn" data-ed="${q.id}" title="Sửa">${icon('edit')}</button><button class="icon-btn" data-du="${q.id}" title="Nhân bản">${icon('dup')}</button>
    <button class="icon-btn" data-up="${q.id}" ${i === 0 ? 'disabled' : ''} title="Lên">${icon('up')}</button><button class="icon-btn" data-dn="${q.id}" ${i === list.length - 1 ? 'disabled' : ''} title="Xuống">${icon('down')}</button><button class="icon-btn danger" data-rm="${q.id}" title="Xóa">${icon('trash')}</button></div></div>`;
  $('#qList').innerHTML = contest.map((q, i) => row(q, i, contest)).join('') || '<div class="empty panel">Chưa có câu hỏi.</div>';
  $('#pList').innerHTML = practice.map((q, i) => row(q, i, practice)).join('') || '<div class="muted">Chưa có câu luyện tập.</div>';
  const byId = (x) => s.questions.find(q => q.id === +x);
  const reload = () => renderSet(id);
  const saveOrder = async (ids) => { await api(`/api/sets/${id}/order`, { method: 'PUT', body: { ids } }); reload(); };
  const orderAll = (listIds) => { const other = s.questions.filter(q => !listIds.includes(q.id)).map(q => q.id); return contest.some(q => listIds.includes(q.id)) ? [...listIds, ...other] : [...other, ...listIds]; };
  $('#meta').onclick = () => editSetMeta(s, reload);
  $('#play').onclick = () => roomSetup(id, {}); $('#contest').onclick = () => roomSetup(id, { contest: true });
  $('#add').onclick = () => pickType((t) => openEditor({ setId: id, question: blankOf(t), onSaved: reload, contestCount: contest.length }));
  $('#restore').onclick = async () => { if (!(await confirmBox('Khôi phục bộ 12 câu mặc định? Mọi câu hỏi hiện có trong bộ này sẽ được thay thế.'))) return; await api(`/api/sets/${id}/restore-default`, { method: 'POST' }); toast('Đã khôi phục 12 câu mặc định', 'ok'); reload(); };
  $('#imp').onchange = (e) => importFile(id, e.target.files[0], reload);
  $$('[data-en]').forEach(b => b.onchange = async () => { await api(`/api/questions/${b.dataset.en}/enabled`, { method: 'PATCH', body: { enabled: b.checked } }); reload(); });
  $$('[data-pv]').forEach(b => b.onclick = () => preview(normalizeQuestion(byId(b.dataset.pv))));
  $$('[data-ed]').forEach(b => b.onclick = () => openEditor({ setId: id, question: byId(b.dataset.ed), onSaved: reload, contestCount: contest.length }));
  $$('[data-du]').forEach(b => b.onclick = async () => { await api(`/api/questions/${b.dataset.du}/duplicate`, { method: 'POST' }); reload(); });
  $$('[data-rm]').forEach(b => b.onclick = async () => { if (await confirmBox('Xóa câu hỏi này?')) { await api('/api/questions/' + b.dataset.rm, { method: 'DELETE' }); reload(); } });
  const move = (qid, dir) => { const list = (contest.some(q => q.id === +qid) ? contest : practice).map(q => q.id); const i = list.indexOf(+qid); const j = i + dir; if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; saveOrder(orderAll(list)); };
  $$('[data-up]').forEach(b => b.onclick = () => move(b.dataset.up, -1)); $$('[data-dn]').forEach(b => b.onclick = () => move(b.dataset.dn, 1));
  let dragId = null;
  $$('.q-row').forEach(r => {
    r.ondragstart = () => { dragId = +r.dataset.id; }; r.ondragover = (e) => { e.preventDefault(); r.classList.add('drag-over'); }; r.ondragleave = () => r.classList.remove('drag-over');
    r.ondrop = (e) => { e.preventDefault(); r.classList.remove('drag-over'); const to = +r.dataset.id; if (!dragId || dragId === to) return; const list = (contest.some(q => q.id === to) ? contest : practice).map(q => q.id); if (!list.includes(dragId)) return; list.splice(list.indexOf(dragId), 1); list.splice(list.indexOf(to), 0, dragId); saveOrder(orderAll(list)); };
  });
}
function blankOf(type) { return { type, level: 1, points: 100, time_limit: 20, data: blankData(type) }; }
function blankData(type) {
  const d = { text: '', code: '', explanation: '', groups: [], enabled: true, role: 'contest' };
  if (['single', 'image', 'situation'].includes(type)) { d.options = [{ text: '' }, { text: '' }, { text: '' }, { text: '' }]; d.correct = 0; }
  if (type === 'multiple') { d.options = [{ text: '' }, { text: '' }, { text: '' }, { text: '' }]; d.correct = []; d.scoring = 'partial'; }
  if (type === 'truefalse') { d.statements = [{ text: '', correct: true }, { text: '', correct: false }]; d.scoring = 'partial'; }
  if (type === 'fill') d.blanks = [{ label: 'Ô 1', accepted: [], kind: 'text', unit: '' }];
  if (type === 'short' || type === 'predict') d.accepted = [];
  if (type === 'match') { d.left = ['', '']; d.right = ['', '']; d.answer = [0, 1]; }
  if (type === 'order') d.items = ['', ''];
  if (type === 'fixbug') d.bugs = [];
  if (type === 'classify') { d.categories = ['', '']; d.items = [{ text: '', cat: 0 }]; }
  return d;
}
async function importFile(setId, file, done) {
  if (!file) return; const fd = new FormData(); fd.append('file', file);
  let r; try { r = await api('/api/import/parse', { method: 'POST', body: fd }); } catch (e) { return toast(e.message, 'err'); }
  const m = modal(`<header><h2>Nhập câu hỏi từ ${esc(file.name)}</h2><button class="icon-btn" data-close>Đóng</button></header>
    <p><b>${r.questions.length}</b> câu hợp lệ${r.errors.length ? `, <b class="bad">${r.errors.length}</b> dòng lỗi` : ''}.</p>
    ${r.errors.length ? `<div class="panel small" style="max-height:160px;overflow:auto">${r.errors.map(e => `<div>Dòng ${e.row}: ${esc(e.error)}</div>`).join('')}</div>` : ''}
    <div style="max-height:300px;overflow:auto">${r.questions.map((q, i) => `<div class="q-row"><span class="num">${i + 1}</span><div class="body">${qSummary(q)}</div></div>`).join('')}</div>
    <div class="row" style="justify-content:flex-end;margin-top:10px"><label class="check"><input type="checkbox" id="rep"> Thay thế toàn bộ câu hỏi hiện có</label><button class="btn" id="go" ${r.questions.length ? '' : 'disabled'}>Nhập ${r.questions.length} câu</button></div>`, { wide: true });
  m.el.querySelector('#go').onclick = async () => { try { const x = await api(`/api/sets/${setId}/questions/bulk`, { method: 'POST', body: { questions: r.questions, replace: m.el.querySelector('#rep').checked } }); toast(`Đã nhập ${x.added} câu`, 'ok'); m.close(); done(); } catch (e) { toast(e.message, 'err'); } };
}

// ---------- tạo phòng chơi ----------
async function roomSetup(setId, { contest = false, kind = 'contest' } = {}) {
  const s = await api('/api/sets/' + setId);
  const qs = s.questions.filter(q => q.data.role !== 'practice' && q.data.enabled !== false);
  const D = meta.defaults;
  const m = modal(`<header><h2>${contest ? 'CHẾ ĐỘ HỘI THI' : 'Tạo phòng chơi'} – ${esc(s.title)}</h2><button class="icon-btn" data-close>Đóng</button></header>
  <form id="rf" class="stack room-setup">
    <div class="mode-cards"><label><input type="radio" name="kind" value="contest" ${kind === 'contest' || contest ? 'checked' : ''}><b>Hội thi</b><small class="muted">Giáo viên điều khiển, cả lớp cùng làm từng câu.</small></label>
      <label><input type="radio" name="kind" value="practice" ${kind === 'practice' && !contest ? 'checked' : ''}><b>Luyện tập cá nhân</b><small class="muted">Học sinh tự làm theo tốc độ riêng, xem lời giải, làm lại 1 lần. Lưu riêng.</small></label>
      <label><input type="radio" name="kind" value="rehearsal" ${kind === 'rehearsal' ? 'checked' : ''}><b>Diễn tập</b><small class="muted">Mô phỏng 45 học sinh để thử hệ thống. Gắn nhãn rõ, không trộn với kết quả thật.</small></label></div>
    <div class="grid3"><div><label class="f">Lớp</label><input class="input" name="className" maxlength="40" placeholder="VD: 10A1"></div><div><label class="f">Số học sinh dự kiến</label><input class="input" name="expected" type="number" min="0" max="200" value="${contest ? 45 : 0}"></div>
      <div><label class="f">Bảng xếp hạng</label><select class="input" name="board"><option value="end">Chỉ cuối trò chơi</option><option value="stage">Sau mỗi chặng</option><option value="off">Không hiển thị</option></select></div></div>
    <details ${contest ? 'open' : ''}><summary><b>Chọn câu hỏi (${qs.length} câu đang bật)</b></summary><div class="stack" style="margin-top:8px">${qs.map((q, i) => `<label class="check"><input type="checkbox" name="only" value="${q.id}" checked> Câu ${i + 1} – ${esc(TYPES[q.type].name)} – ${q.points} điểm – ${q.time_limit}s: ${esc((q.data.text || '').slice(0, 70))}</label>`).join('')}</div></details>
    <div class="panel"><b>Kế hoạch thời gian (giây)</b><div class="plan-row" style="margin-top:8px">
      <div class="tile"><label class="f">Tham gia</label><input class="input" name="pjoin" type="number" min="0" value="${D.plan.join}"></div>
      <div class="tile"><label class="f">Trả lời</label><b id="pAns"></b></div>
      <div class="tile"><label class="f">Chuyển cảnh</label><input class="input" name="ptrans" type="number" min="0" value="${D.plan.trans}"></div>
      <div class="tile"><label class="f">Trao giải</label><input class="input" name="pawards" type="number" min="0" value="${D.plan.awards}"></div>
      <div class="tile"><label class="f">Tổng</label><b id="pTot"></b></div></div><p class="muted small" id="pNote"></p></div>
    <div class="grid2"><label class="check"><input type="checkbox" name="autoAdvance" ${contest ? 'checked' : ''}> Tự động chuyển bước (giáo viên vẫn có thể dừng/bỏ qua)</label>
      <label class="check">Thời gian xem đáp án <input class="input" name="revealSec" type="number" min="5" max="120" value="${contest ? 10 : D.revealSec}" style="width:80px"> giây</label>
      <label class="check"><input type="checkbox" name="secret" ${contest ? '' : ''}> Nhiệm vụ bí mật giữa chặng (chỉ huy hiệu)</label><label class="check"><input type="checkbox" name="voice" checked> Giọng nói CODE trên màn chiếu</label>
      <label class="check"><input type="checkbox" name="requireStudentCode"> Bắt buộc nhập mã học sinh</label></div>
    <details><summary><b>Mốc năng lượng, ngưỡng đánh giá, lời kết</b></summary><div class="stack" style="margin-top:8px">
      <div class="grid2"><div><label class="f">Mốc năng lượng (%)</label><input class="input" name="milestones" value="${D.milestones.join(', ')}"></div><div class="grid2"><div><label class="f">Nắm vững từ (%)</label><input class="input" name="tMaster" type="number" value="${D.thresholds.master}"></div><div><label class="f">Đạt yêu cầu từ (%)</label><input class="input" name="tOk" type="number" value="${D.thresholds.ok}"></div></div></div>
      <div><label class="f">Thông điệp kết thúc</label><input class="input" name="finaleMsg" value="${esc(D.finaleMsg)}"></div><div><label class="f">Câu hỏi mở rộng</label><textarea class="input" name="openQuestion" rows="2">${esc(D.openQuestion)}</textarea></div></div></details>
    <button class="btn lg ${contest ? 'contest-btn' : 'green'}">${contest ? 'Mở phòng hội thi' : 'Tạo phòng'}</button></form>`, { wide: true });
  const f = m.el.querySelector('#rf');
  const calc = () => {
    const sel = $$('[name=only]', f).filter(x => x.checked).map(x => qs.find(q => q.id === +x.value));
    const ans = sel.reduce((a, q) => a + q.time_limit, 0); const tot = +f.pjoin.value + ans + +f.ptrans.value + +f.pawards.value;
    $('#pAns').textContent = mmss(ans); $('#pTot').textContent = mmss(tot);
    $('#pNote').textContent = `${sel.length} câu, ${sel.reduce((a, q) => a + q.points, 0)} điểm. Ước tính toàn bộ hoạt động ${fmtS(tot)}${tot > 480 ? ' – vượt 8 phút, có thể bớt câu hoặc giảm thời gian chuyển cảnh.' : '.'} Thời gian đọc đáp án ${estimateSec(sel).revealSec ? '' : ''}nằm trong phần chuyển cảnh.`;
  };
  f.oninput = calc; calc();
  if (contest) f.board.value = 'end';
  f.onsubmit = async (e) => {
    e.preventDefault(); const v = (n) => f[n].value; const c = (n) => f[n].checked;
    const only = $$('[name=only]', f).filter(x => x.checked).map(x => +x.value); if (!only.length) return toast('Hãy chọn ít nhất 1 câu', 'err');
    const body = { setId, kind: f.kind.value, only: only.length === qs.length ? [] : only, settings: { contest, className: v('className'), expected: +v('expected'), board: v('board'), autoAdvance: c('autoAdvance'), revealSec: +v('revealSec'), secret: c('secret'), voice: c('voice'), requireStudentCode: c('requireStudentCode'),
      plan: { join: +v('pjoin'), answers: 0, trans: +v('ptrans'), awards: +v('pawards') }, milestones: v('milestones').split(/[,\s]+/).map(Number).filter(x => x > 0 && x <= 100), thresholds: { master: +v('tMaster'), ok: +v('tOk') }, finaleMsg: v('finaleMsg'), openQuestion: v('openQuestion') } };
    try {
      const r = await api('/api/rooms', { method: 'POST', body }); m.close(); loadActive();
      const mm = modal(`<header><h2>Đã mở phòng ${r.code}${r.kind === 'rehearsal' ? ' (DIỄN TẬP)' : ''}</h2><button class="icon-btn" data-close>Đóng</button></header>
        <p>Mở <b>màn chiếu</b> trên máy chiếu (16:9) và <b>trung tâm điều khiển</b> trên máy tính/điện thoại của giáo viên. Màn chiếu không bao giờ hiện đáp án trước khi công bố.</p>
        <div class="row"><a class="btn lg green" href="/trinh-chieu?code=${r.code}" target="_blank">${icon('play')} Mở màn chiếu</a><a class="btn lg" href="/dieu-khien?code=${r.code}" target="_blank">${icon('gear')} Mở trung tâm điều khiển</a></div>
        <p class="muted small" style="margin-top:10px">Học sinh vào: <code>${esc(location.origin)}/play?code=${r.code}</code></p>`);
      void mm;
    } catch (err) { toast(err.message, 'err'); }
  };
}

// ---------- lịch sử & báo cáo ----------
async function renderHistory() {
  const list = await api('/api/sessions');
  app.innerHTML = `<h1>Lịch sử & báo cáo</h1><div class="panel tbl-wrap"><table class="tbl"><thead><tr><th>Thời gian</th><th>Bộ câu hỏi</th><th>Loại</th><th>Mã</th><th>Học sinh</th><th>Trạng thái</th><th></th></tr></thead><tbody>
    ${list.map(s => `<tr><td>${fmtTime(s.created_at)}</td><td>${esc(s.set_title)}</td><td>${s.kind === 'rehearsal' ? '<span class="tag rh">Diễn tập</span>' : s.kind === 'practice' ? 'Luyện tập' : 'Hội thi'}</td><td>${s.code}</td><td>${s.players}</td><td>${s.live ? '<span class="tag ok">Đang mở</span>' : esc(s.status)}</td>
    <td class="row"><a class="btn sm" href="#bao-cao/${s.id}">${icon('report')} Báo cáo</a><button class="icon-btn danger" data-del="${s.id}" title="Xóa dữ liệu buổi chơi">${icon('trash')}</button></td></tr>`).join('') || '<tr><td colspan="7" class="muted">Chưa có buổi chơi nào.</td></tr>'}</tbody></table></div>`;
  $$('[data-del]').forEach(b => b.onclick = async () => { if (await confirmBox('Xóa toàn bộ dữ liệu của buổi chơi này (tên học sinh, câu trả lời)? Không thể hoàn tác.')) { await api('/api/sessions/' + b.dataset.del, { method: 'DELETE' }); toast('Đã xóa dữ liệu buổi chơi', 'ok'); renderHistory(); } });
}
async function renderReport(id, th) {
  const q = th ? `?master=${th.master}&ok=${th.ok}` : '';
  let r; try { r = await api(`/api/sessions/${id}/report${q}`); } catch (e) { app.innerHTML = `<p>${esc(e.message)}</p>`; return; }
  const o = r.overview; const T = r.thresholds;
  const km = (st) => (st === 'Nắm vững' ? 'm' : st === 'Đạt yêu cầu' ? 'o' : 'c');
  const maxD = Math.max(1, ...o.distribution.map(d => d.n));
  app.innerHTML = `<div class="row between"><div><a href="#lich-su" class="muted">← Lịch sử</a><h1 style="margin:4px 0">Báo cáo học tập – ${esc(r.session.title)}</h1><div class="muted">Mã ${r.session.code}${r.session.className ? ' • Lớp ' + esc(r.session.className) : ''} • ${fmtTime(r.session.created_at)}</div></div>
    <div class="row"><a class="btn" href="/api/sessions/${id}/export.xlsx">${icon('download')} Xuất Excel</a><a class="btn ghost" href="/api/sessions/${id}/export.csv">Xuất CSV</a><button class="btn ghost" onclick="print()">In</button></div></div>
    ${r.session.rehearsal ? '<div class="rh-flag">DỮ LIỆU DIỄN TẬP – học sinh mô phỏng, không phải kết quả thật của lớp.</div>' : ''}
    <div class="tiles"><div class="panel tile"><b>${o.students}</b>học sinh</div><div class="panel tile"><b>${o.completion}%</b>hoàn thành</div><div class="panel tile"><b>${o.avg}</b>điểm TB / ${o.maxTotal}</div><div class="panel tile"><b>${o.top}</b>điểm cao nhất</div><div class="panel tile"><b>${o.avgPct}%</b>tỉ lệ điểm TB</div>${o.energy != null ? `<div class="panel tile"><b>${o.energy}%</b>năng lượng thành phố</div>` : ''}</div>
    <div class="grid2"><div class="panel"><h3>Phân bố điểm (theo % điểm tối đa)</h3><div class="chart-bars">${o.distribution.map(d => `<div class="c"><b>${d.n}</b><i style="height:${d.n / maxD * 100}%"></i><span>${d.label}</span></div>`).join('')}</div></div>
      <div class="panel"><h3>Theo mức độ</h3>${r.levels.map(l => `<div class="hbar"><span class="l">${esc(l.name)}</span><div class="b"><i style="width:${l.pct}%;background:var(--cyan)"></i></div><b>${l.pct}%</b></div>`).join('')}</div></div>
    <div class="panel"><div class="row between"><h3>Bản đồ tri thức</h3><form class="row" id="thf"><label class="check">Nắm vững từ <input class="input" name="master" type="number" min="1" max="100" value="${T.master}" style="width:70px">%</label><label class="check">Đạt yêu cầu từ <input class="input" name="ok" type="number" min="0" max="100" value="${T.ok}" style="width:70px">%</label><button class="btn sm">Áp dụng</button></form></div>
      <div class="km">${r.groups.map(g => `<div class="k ${km(g.status)}"><small>${esc(g.name)}</small><b>${g.pct}%</b>${esc(g.status)}<div class="muted small">Câu ${g.questions.join(', ')}</div></div>`).join('')}</div>
      ${r.reinforce.length ? `<h4>Nội dung cần củng cố</h4><ul>${r.reinforce.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="muted">Không có nội dung dưới ngưỡng cần củng cố.</p>'}</div>
    ${r.titles.length ? `<div class="panel"><h3>Danh hiệu</h3>${r.titles.map(t => `<div><b>${esc(t.name)}:</b> ${t.players.map(esc).join(', ')}</div>`).join('')}</div>` : ''}
    <div class="panel tbl-wrap"><h3>Theo câu hỏi</h3><table class="tbl"><thead><tr><th>Câu</th><th>Dạng</th><th>Mức</th><th>Đã TL</th><th>Đúng</th><th>Một phần</th><th>Sai</th><th>% đúng</th><th>Điểm TB</th><th>Đáp án</th><th>Lỗi thường gặp</th></tr></thead><tbody>
      ${r.questions.map(x => `<tr ${x.skipped ? 'style="opacity:.5"' : ''}><td>${x.n}${x.skipped ? ' (bỏ qua)' : ''}</td><td>${esc(x.typeName)}</td><td>${esc(x.levelName)}</td><td>${x.answered}</td><td>${x.correct}</td><td>${x.partial}</td><td>${x.wrong}</td><td>${x.correctPct}%</td><td>${x.avg}/${x.points}</td><td class="small">${esc(x.answer)}</td><td class="small">${x.common.map(c => `${esc(c.hint)} (${c.n})`).join('<br>')}</td></tr>`).join('')}</tbody></table></div>
    <div class="panel tbl-wrap"><h3>Theo học sinh (chỉ giáo viên xem)</h3><table class="tbl"><thead><tr><th>Hạng</th><th>Họ tên</th><th>Mã HS</th>${r.questions.map(x => `<th>C${x.n}</th>`).join('')}<th>Tổng</th><th>%</th><th>Đúng</th><th>Chưa TL</th></tr></thead><tbody>
      ${r.students.map(x => `<tr><td>${x.rank}</td><td>${esc(x.name)}${x.sim ? ' <span class="tag rh">mô phỏng</span>' : ''}</td><td>${esc(x.sid || '')}</td>${x.per.map(v => `<td>${v == null ? '–' : v}</td>`).join('')}<td><b>${x.total}</b></td><td>${x.pct}%</td><td>${x.correct}</td><td>${x.unanswered}</td></tr>`).join('') || '<tr><td colspan="20" class="muted">Chưa có học sinh.</td></tr>'}</tbody></table></div>`;
  $('#thf').onsubmit = (e) => { e.preventDefault(); renderReport(id, { master: +e.target.master.value, ok: +e.target.ok.value }); };
}
function renderAccount() {
  app.innerHTML = `<h1>Tài khoản</h1><form class="panel stack" id="af" style="max-width:520px"><div><label class="f">Họ và tên</label><input class="input" name="name" value="${esc(me.name)}"></div><div><label class="f">Trường</label><input class="input" name="school" value="${esc(me.school || '')}"></div>
    <div><label class="f">Mật khẩu hiện tại (khi đổi mật khẩu)</label><input class="input" name="password" type="password" autocomplete="current-password"></div><div><label class="f">Mật khẩu mới</label><input class="input" name="newPassword" type="password" autocomplete="new-password" minlength="6"></div><button class="btn">Lưu</button></form>`;
  $('#af').onsubmit = async (e) => { e.preventDefault(); try { await api('/api/auth/me', { method: 'PUT', body: Object.fromEntries(new FormData(e.target)) }); me = await api('/api/auth/me'); toast('Đã lưu', 'ok'); } catch (err) { toast(err.message, 'err'); } };
}
boot();
