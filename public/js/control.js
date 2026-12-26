// Trung tâm điều khiển của giáo viên (tách riêng màn chiếu): đáp án, phân bố câu trả lời trực tiếp, danh sách học sinh, mọi nút điều khiển
import { io } from '/socket.io/socket.io.esm.min.js';
import { $, esc, toast, icon, confirmBox } from './common.js';
import { STAGES, TYPES } from './shared/city.mjs';
import { robotSVG } from './robots.js';

const code = new URLSearchParams(location.search).get('code') || '';
$('#openPrj').href = '/trinh-chieu?code=' + code;
let lastBtns = '';
let ph = null, key = null, roster = [], offset = 0, view = { zoomQ: false, zoomQR: false, calm: false, music: true, readQ: true, read: 0 }, settings = {};
const sock = io({ transports: ['websocket', 'polling'] });
const send = (ev, arg) => new Promise(res => sock.emit(ev, arg, (r) => { if (r && r.error) toast(r.error, 'err'); res(r || {}); }));
sock.on('connect', async () => { const r = await send('host:join', { code, role: 'control' }); if (r.error) { document.body.innerHTML = `<div class="home"><h2>${esc(r.error)}</h2><a class="btn" href="/giao-vien">Về trang giáo viên</a></div>`; return; } settings = r.settings || {}; $('#kind').textContent = r.kind === 'rehearsal' ? 'DIỄN TẬP' : r.kind === 'practice' ? 'Luyện tập' : settings.contest ? 'CHẾ ĐỘ HỘI THI' : 'Hội thi'; $('#kind').className = 'tag ' + (r.kind === 'rehearsal' ? 'rh' : 'ok'); $('#simSec').style.display = r.kind === 'rehearsal' ? '' : 'none'; opts(); });
sock.on('disconnect', () => { $('#phase').textContent = 'Mất kết nối – đang kết nối lại…'; });
sock.on('phase', (p) => { offset = p.serverNow - Date.now(); ph = p; render(); });
sock.on('key', (k) => { key = k; qbox(); });
sock.on('roster', (r) => { roster = r; rosterView(); });
sock.on('live', (l) => { const c = l.counts; $('#done').textContent = c.eligible !== undefined ? `${c.answered}/${c.eligible} KỸ SƯ ĐÃ HOÀN THÀNH NHIỆM VỤ` : `${c.connected}/${ph && ph.expected ? ph.expected : c.joined} kỹ sư đã tập hợp`; });

const PH = { lobby: 'Phòng chờ', intro: 'Giới thiệu', stage: 'Hoạt cảnh chặng', question: 'Đang trả lời', locked: 'Đã khóa – chờ công bố', reveal: 'Đã công bố đáp án', practiceQ: 'Câu luyện tập', practiceReveal: 'Đáp án câu luyện tập', stageDone: 'Hoàn thành chặng', board: 'Bảng thành tích', secret: 'Nhiệm vụ bí mật', finale: 'Tổng kết', awards: 'Trao giải', ended: 'Đã kết thúc', self: 'Luyện tập cá nhân' };
setInterval(() => { if (!ph) return; const el = $('#tm'); if (!ph.endsAt) { el.textContent = ph.paused ? 'Tạm dừng' : ''; return; } const s = ph.paused ? ph.left / 1000 : Math.max(0, (ph.endsAt - Date.now() - offset) / 1000); el.textContent = (ph.paused ? 'Tạm dừng ' : '') + `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; }, 250);

function render() {
  const P = ph.phase; $('#phase').textContent = `${PH[P] || P}${ph.qi >= 0 && ['question', 'locked', 'reveal'].includes(P) ? ` – Câu ${ph.qi + 1}/${ph.nq}` : ''}${ph.stage >= 0 && STAGES[ph.stage] ? ` · Chặng ${ph.stage + 1}` : ''}`;
  const B = [];
  const b = (label, ev, cls = '', arg, cond = true) => { if (cond) B.push(`<button class="btn ${cls}" data-ev="${ev}" ${arg !== undefined ? `data-arg='${JSON.stringify(arg)}'` : ''}>${label}</button>`); };
  b(`${icon('play')} Bắt đầu`, 'host:start', 'green', undefined, P === 'lobby');
  b(`${icon('next')} Bỏ qua hoạt cảnh`, 'host:skipCut', 'cy', undefined, ['intro', 'stage', 'stageDone', 'board'].includes(P));
  b(`${icon('pause')} Tạm dừng`, 'host:pause', 'gold', undefined, !ph.paused && !['lobby', 'ended'].includes(P));
  b(`${icon('play')} Tiếp tục`, 'host:resume', 'green', undefined, !!ph.paused);
  b(`+15 giây`, 'host:extend', 'cy', 15, ['question', 'practiceQ'].includes(P)); b(`+30 giây`, 'host:extend', 'cy', 30, ['question', 'practiceQ'].includes(P));
  b(`${icon('lock')} Kết thúc lượt`, 'host:lockAnswers', 'gold', undefined, P === 'question');
  b(`${icon('eye')} Công bố đáp án`, 'host:reveal', 'green', undefined, ['question', 'locked'].includes(P));
  b(`${icon('book')} Mở câu luyện tập tương tự`, 'host:practice', 'violet', undefined, P === 'reveal' && key && key.similar);
  b(`${icon('next')} Tiếp theo`, 'host:next', '', undefined, !['lobby', 'ended', 'self'].includes(P));
  b(`Bỏ qua câu hỏi`, 'host:skip', 'red', undefined, ['question', 'locked'].includes(P));
  b(`${icon('refresh')} Tổ chức lại câu này`, 'host:retry', 'red', undefined, ['question', 'locked', 'reveal'].includes(P));
  b(`${icon('trophy')} ${ph.board === 'off' ? 'Bảng xếp hạng: tắt' : 'Hiện bảng xếp hạng'}`, 'host:board', 'ghost', true, ['stageDone', 'finale', 'awards'].includes(P));
  b(`${icon('trophy')} Trao giải`, 'host:awards', 'gold', undefined, P === 'finale');
  b(`${icon('stop')} Kết thúc sớm`, 'host:finish', 'red', undefined, !['lobby', 'finale', 'awards', 'ended'].includes(P));
  b(`${icon('stop')} Kết thúc`, 'host:end', 'ghost', undefined, ['lobby', 'finale', 'awards'].includes(P));
  if (['question', 'practiceQ'].includes(P)) B.push(`<button class="btn ghost" id="readNow">${icon('sound')} Đọc lại câu hỏi</button>`);
  B.push(`<button class="btn ghost" data-view="zoomQ">${icon('scan')} ${view.zoomQ ? 'Thu nhỏ câu hỏi' : 'Phóng to câu hỏi'}</button>`);
  B.push(`<button class="btn ghost" data-view="zoomQR">${icon('qr')} ${view.zoomQR ? 'Thu nhỏ QR' : 'Phóng to QR'}</button>`);
  B.push(`<button class="btn ghost" data-view="music">${icon(view.music ? 'sound' : 'mute')} ${view.music ? 'Tắt nhạc màn chiếu' : 'Bật nhạc màn chiếu'}</button>`);
  B.push(`<button class="btn ghost" data-ev="host:lock" data-arg='${!ph.locked}'>${icon(ph.locked ? 'unlock' : 'lock')} ${ph.locked ? 'Mở khóa phòng' : 'Khóa phòng'}</button>`);
  B.push(`<button class="btn ghost" data-ev="host:fallback" data-arg='${!ph.fallback}'>${ph.fallback ? 'Tắt chế độ dự phòng' : 'Chế độ dự phòng (trả lời trực tiếp)'}</button>`);
  B.push(`<a class="btn ghost" href="/giao-vien#bao-cao-${ph.sessionId}" target="_blank">${icon('report')} Xuất báo cáo</a>`);
  const html = B.join(''); if (html === lastBtns) { qbox(); return; } lastBtns = html;
  $('#btns').innerHTML = html;
  $('#btns').querySelectorAll('[data-ev]').forEach(x => x.onclick = async () => {
    const ev = x.dataset.ev; const arg = x.dataset.arg !== undefined ? JSON.parse(x.dataset.arg) : undefined;
    if (['host:skip', 'host:retry', 'host:finish', 'host:end'].includes(ev) && !(await confirmBox({ 'host:skip': 'Bỏ qua câu này? Câu trả lời của câu này sẽ không được tính.', 'host:retry': 'Tổ chức lại câu này cho cả lớp? Câu trả lời đã nộp của câu này sẽ bị xóa để làm lại.', 'host:finish': 'Kết thúc sớm? Kết quả các câu đã làm vẫn được lưu.', 'host:end': 'Kết thúc phòng chơi?' }[ev]))) return;
    send(ev, arg);
  });
  const rn = $('#readNow'); if (rn) rn.onclick = () => { view.read = Date.now(); send('host:view', view); };
  $('#btns').querySelectorAll('[data-view]').forEach(x => x.onclick = () => { const k = x.dataset.view; view[k] = !view[k]; send('host:view', view); lastBtns = ''; render(); });
  qbox();
}
function qbox() {
  if (!key || !ph || !['question', 'locked', 'reveal', 'practiceQ', 'practiceReveal'].includes(ph.phase)) { $('#qBox').innerHTML = '<span class="muted">Chưa có câu hỏi đang mở.</span>'; return; }
  const s = key.stats || { dist: [], answered: 0, total: 0, common: [], suggest: [] }; const max = Math.max(1, ...s.dist.map(d => d.n));
  $('#qBox').innerHTML = `<div class="row between"><b>${esc(TYPES[key.type] ? TYPES[key.type].name : key.type)}</b><span class="tag">${s.answered}/${s.total} đã trả lời</span></div>
    <p>${esc(key.title)}</p><div class="key-box"><b>Đáp án:</b> ${esc(key.answer.text || '')}${key.answer.explanation ? `<div class="small muted" style="margin-top:6px">${esc(key.answer.explanation)}</div>` : ''}</div>
    <div class="row" style="margin:10px 0"><span class="tag ok">Đúng ${s.correct || 0}</span><span class="tag warn">Một phần ${s.partial || 0}</span><span class="tag bad">Chưa đúng ${s.wrong || 0}</span><span class="tag">Chưa trả lời ${s.missing || 0}</span><span class="tag">Điểm TB ${s.avg || 0}/${s.max || 0}</span></div>
    <div class="dist">${s.dist.slice(0, 8).map(d => `<div class="row" style="gap:8px;font-size:.88rem"><span style="width:38%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(d.label)}</span><div class="bar" style="flex:1"><i style="width:${d.n / max * 100}%"></i></div><b>${d.n}</b></div>`).join('')}</div>
    ${s.common.length ? `<h4 style="margin-top:10px">Lỗi thường gặp</h4>${s.common.map(c => `<div class="small">${esc(c.hint)} – <b>${c.n}</b> học sinh</div>`).join('')}` : ''}
    ${s.suggest.length ? `<div class="explain small" style="margin-top:8px">${s.suggest.map(esc).join('<br>')}</div>` : ''}`;
}
function rosterView() {
  const on = roster.filter(r => r.connected).length; $('#cOn').textContent = `${on} đang kết nối`; $('#cOff').textContent = `${roster.length - on} mất kết nối`; $('#cReady').textContent = `${roster.filter(r => r.ready).length} sẵn sàng`;
  $('#rosterTitle').textContent = `Học sinh (${roster.length})`;
  const list = [...roster].sort((a, b) => (a.connected - b.connected) || a.name.localeCompare(b.name, 'vi'));
  $('#roster').innerHTML = list.map(r => `<div class="rs ${r.connected ? '' : 'off'} ${r.answered ? 'ans' : ''}" title="${esc(r.name)}${r.sid ? ' – ' + esc(r.sid) : ''}">${robotSVG(r.robot, { size: 20 })}<span class="d"></span><span class="n">${r.sim ? '[Diễn tập] ' : ''}${esc(r.name)}</span>${r.self ? `<small>${r.self.done}c</small>` : `<small>${r.total}</small>`}${r.answered ? icon('check') : ''}<button class="icon-btn danger" data-kick="${r.id}" title="Mời ra khỏi phòng">${icon('x')}</button></div>`).join('') || '<span class="muted">Chưa có học sinh.</span>';
  $('#roster').querySelectorAll('[data-kick]').forEach(b => b.onclick = async () => { if (await confirmBox('Mời học sinh này ra khỏi phòng?')) send('host:kick', +b.dataset.kick); });
}
function opts() {
  $('#opts').innerHTML = `<label class="check"><input type="checkbox" id="oAuto" ${settings.autoAdvance ? 'checked' : ''}> Tự chuyển bước</label>
    <label class="check">Bảng xếp hạng <select class="input" id="oBoard" style="width:auto;padding:4px 8px"><option value="end">Chỉ cuối trò chơi</option><option value="stage">Sau mỗi chặng</option><option value="off">Không hiển thị</option></select></label>
    <label class="check"><input type="checkbox" id="oSecret" ${settings.secret ? 'checked' : ''}> Nhiệm vụ bí mật giữa chặng</label>
    <label class="check"><input type="checkbox" id="oVoice" ${settings.voice ? 'checked' : ''}> Giọng nói CODE</label>
    <label class="check"><input type="checkbox" id="oReadQ" ${view.readQ !== false ? 'checked' : ''}> CODE tự đọc câu hỏi</label>
    <label class="check"><input type="checkbox" id="oCalm"> Giảm hiệu ứng chuyển động</label>`;
  $('#oBoard').value = settings.board || 'end';
  $('#oAuto').onchange = (e) => send('host:option', { key: 'autoAdvance', value: e.target.checked });
  $('#oBoard').onchange = (e) => send('host:option', { key: 'board', value: e.target.value });
  $('#oSecret').onchange = (e) => send('host:option', { key: 'secret', value: e.target.checked });
  $('#oVoice').onchange = (e) => send('host:option', { key: 'voice', value: e.target.checked });
  $('#oReadQ').onchange = (e) => { view.readQ = e.target.checked; send('host:view', view); };
  $('#oCalm').onchange = (e) => { view.calm = e.target.checked; send('host:view', view); };
}
document.querySelectorAll('[data-sim]').forEach(b => b.onclick = () => (b.dataset.sim === 'clear' ? send('host:simClear') : send('host:simAdd', 45).then(r => r.added && toast(`Đã thêm ${r.added} học sinh mô phỏng`, 'ok'))));
