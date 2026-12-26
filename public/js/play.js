// Điện thoại học sinh – CODE CITY: giao diện nhẹ, dùng một tay, chữ lớn; đồ họa nặng chỉ có trên màn chiếu
import { io } from '/socket.io/socket.io.esm.min.js';
import { $, esc, toast, icon, renderMath } from './common.js';
import { ROBOTS, ROBOT_KEYS, HOME_STYLES, TIERS, STAGES, LEVELS } from './shared/city.mjs';
import { robotSVG, codeSVG } from './robots.js';
import { mountAnswer, stem, answerText, correctHtml, traceSim, codeBlock } from './qview.js';
import { initAudio, ensureAudio, audioSettings, setMuted, sfx } from './audio.js';

initAudio({ mutedDefault: true }); // điện thoại tắt tiếng mặc định
const app = $('#app');
const params = new URLSearchParams(location.search);
let code = (params.get('code') || '').replace(/\D/g, '').slice(0, 6);
const keyFor = (c) => 'cc_key_' + c;
let sock = null, ph = null, me = null, offset = 0, viewKey = '', ansApi = null, subState = '', timerIv = null, room = null;
let look = JSON.parse(localStorage.getItem('cc_look') || 'null') || { robot: ROBOT_KEYS[Math.floor(Math.random() * ROBOT_KEYS.length)] };

// ---------- âm thanh ----------
const sndIcon = () => { $('#snd').innerHTML = icon(audioSettings.muted ? 'mute' : 'sound'); };
$('#snd').onclick = () => { ensureAudio(); setMuted(!audioSettings.muted); sndIcon(); }; sndIcon();

// ---------- tham gia ----------
function houseSVG(tier, style = 'modern', color = '#3de6ff', size = 96) {
  const roof = { modern: `<path d="M18 46 L50 30 L82 46 L50 62 Z" fill="#cfe9ff"/>`, eco: `<path d="M16 46 L50 26 L84 46 L50 62 Z" fill="#38e08a"/>`, glass: `<path d="M18 46 L50 30 L82 46 L50 62 Z" fill="#7fd8ff" opacity=".85"/>`, dome: `<ellipse cx="50" cy="44" rx="30" ry="18" fill="#e6f3ff"/>` }[style] || '';
  const p = [];
  p.push(`<path d="M6 76 L50 54 L94 76 L50 98 Z" fill="#132a5c" stroke="#3de6ff" stroke-opacity=".4"/>`);
  if (tier >= 1) p.push(`<path d="M22 72 V48 L50 62 V86 Z" fill="${color}" opacity=".75"/><path d="M50 86 V62 L78 48 V72 Z" fill="${color}"/>${roof}<rect x="58" y="62" width="6" height="7" fill="#ffe9a8"/><rect x="68" y="57" width="6" height="7" fill="#ffe9a8"/><path d="M32 74 V64 L40 68 V78 Z" fill="#0a1430"/>`);
  if (tier >= 2) p.push(`<path d="M28 44 L44 36 L56 42 L40 50 Z" fill="#2f8cff" stroke="#bfe8ff" stroke-width=".8"/>`);
  if (tier >= 3) p.push(`<circle cx="66" cy="38" r="6" fill="#38e08a"/><circle cx="72" cy="42" r="5" fill="#2fd17a"/>`);
  if (tier >= 4) p.push(`<g transform="translate(80 74)"><rect x="-5" y="-6" width="10" height="9" rx="3" fill="${color}"/><circle cx="0" cy="-10" r="5" fill="${color}"/><rect x="-3" y="-12" width="6" height="2.5" fill="#071427"/></g>`);
  if (tier >= 5) p.push(`<line x1="36" y1="40" x2="36" y2="14" stroke="#ff5fa8" stroke-width="2"/><circle cx="36" cy="12" r="3" fill="#ff5fa8"><animate attributeName="opacity" values="1;.3;1" dur="1.2s" repeatCount="indefinite"/></circle>`);
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="Công trình cá nhân: ${esc(TIERS[tier].name)}">${p.join('')}</svg>`;
}
async function start() {
  if (!code) return askCode();
  let info; try { info = await (await fetch('/api/public/room/' + code)).json(); } catch { return askCode('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.'); }
  if (!info.exists) { localStorage.removeItem(keyFor(code)); return askCode('Mã phòng không tồn tại hoặc trò chơi đã kết thúc.'); }
  room = info;
  if (localStorage.getItem(keyFor(code))) return connect({ key: localStorage.getItem(keyFor(code)) });
  askName();
}
function askCode(err) {
  app.innerHTML = `<div class="brand center" style="margin:6vh 0 3vh"><span class="b1">CODE CITY</span><span class="b2">KIẾN TẠO THÀNH PHỐ TƯƠNG LAI</span></div>
  <form class="panel fancy stack" id="fc"><label class="f" for="ic">Mã phòng (6 chữ số)</label><input class="input" id="ic" inputmode="numeric" maxlength="6" autocomplete="off" style="font:800 2rem var(--title);text-align:center;letter-spacing:8px" value="${esc(code)}">
  ${err ? `<p class="tag bad">${esc(err)}</p>` : ''}<button class="btn lg">Tiếp tục</button></form>`;
  $('#fc').onsubmit = (e) => { e.preventDefault(); code = $('#ic').value.replace(/\D/g, ''); if (code.length !== 6) return toast('Mã phòng gồm 6 chữ số', 'err'); history.replaceState(null, '', '/play?code=' + code); start(); };
}
function askName() {
  app.innerHTML = `<div class="code-say" style="margin:10px 0 14px">${codeSVG({ size: 80, mood: 'talk' })}<div class="bubble">Xin chào kỹ sư tương lai! Mình là CODE. Hãy đăng ký và chọn robot đồng hành để cùng khôi phục thành phố nhé.</div></div>
  <form class="panel fancy stack" id="fn">
    <div class="row between"><b>Phòng ${esc(code)}</b>${room.kind === 'rehearsal' ? '<span class="tag rh">Diễn tập</span>' : room.kind === 'practice' ? '<span class="tag ok">Luyện tập cá nhân</span>' : ''}</div>
    <div><label class="f" for="nm">Họ tên của em</label><input class="input" id="nm" maxlength="30" autocomplete="off" value="${esc(localStorage.getItem('cc_name') || '')}"></div>
    <div><label class="f" for="sd">Mã học sinh ${room.requireStudentCode ? '(bắt buộc)' : '(không bắt buộc)'}</label><input class="input" id="sd" maxlength="20" autocomplete="off" value="${esc(localStorage.getItem('cc_sid') || '')}"></div>
    <div><label class="f">Chọn robot đồng hành (mọi robot đều như nhau)</label><div class="robot-pick" id="rp">${ROBOT_KEYS.map(k => `<button type="button" class="rp" data-k="${k}">${robotSVG(k, { size: 60 })}<span>${esc(ROBOTS[k].name)}</span></button>`).join('')}</div></div>
    <button class="btn lg green">Vào thành phố</button>
    <p class="muted small">Chỉ cần tên hoặc mã số. Không nhập số điện thoại, email hay thông tin cá nhân khác.</p>
  </form>`;
  const paint = () => app.querySelectorAll('.rp').forEach(b => b.classList.toggle('sel', b.dataset.k === look.robot));
  app.querySelectorAll('.rp').forEach(b => b.onclick = () => { look.robot = b.dataset.k; paint(); sfx.select(); }); paint();
  $('#fn').onsubmit = (e) => { e.preventDefault(); ensureAudio(); const name = $('#nm').value.trim(); const sid = $('#sd').value.trim(); if (!name) return toast('Em hãy nhập họ tên', 'err');
    localStorage.setItem('cc_name', name); localStorage.setItem('cc_sid', sid); localStorage.setItem('cc_look', JSON.stringify(look)); connect({ name, sid, robot: look.robot }); };
}
function connect(data) {
  if (sock) sock.close();
  sock = io({ transports: ['websocket', 'polling'], reconnectionDelay: 500, reconnectionDelayMax: 3000 });
  let first = true;
  const join = () => sock.emit('player:join', { code, ...data, key: localStorage.getItem(keyFor(code)) || data.key }, (r) => {
    if (r.error) { if (first && localStorage.getItem(keyFor(code))) { localStorage.removeItem(keyFor(code)); location.reload(); return; } toast(r.error, 'err'); if (first) askName(); return; }
    localStorage.setItem(keyFor(code), r.key); setConn(true);
    if (!first) { toast('Đã kết nối lại – dữ liệu của em vẫn còn nguyên', 'ok'); if (subState === 'failed' || subState === 'sending') submit(); }
    first = false; $('#topbar').classList.remove('hidden');
  });
  sock.on('connect', join);
  sock.on('disconnect', () => setConn(false));
  sock.on('phase', (p) => { offset = p.serverNow - Date.now(); ph = p; $('#ribbon').classList.toggle('hidden', p.kind !== 'rehearsal'); render(); });
  sock.on('self', (m) => { me = m; header(); render(); });
  sock.on('kicked', (d) => { localStorage.removeItem(keyFor(code)); sock.close(); app.innerHTML = `<div class="panel fancy center stack">${codeSVG({ size: 110, mood: 'think' })}<h2>Em đã rời phòng</h2><p>${esc(d.reason || '')}</p><button class="btn" onclick="location.reload()">Tham gia lại</button></div>`; });
}
function setConn(on) { const c = $('#conn'); c.classList.toggle('off', !on); c.querySelector('span').textContent = on ? 'Đã kết nối' : 'Mất kết nối…'; }
function header() {
  if (!me) return; $('#meBot').innerHTML = robotSVG(me.robot, { size: 34 }); $('#meName').textContent = me.name;
  $('#mePts').textContent = me.kind === 'practice' && me.self ? `${me.self.pts} điểm` : `${me.total} điểm`;
}
const left = () => { if (!ph || !ph.endsAt) return null; if (ph.paused) return Math.ceil(ph.left / 1000); return Math.max(0, Math.ceil((ph.endsAt - (Date.now() + offset)) / 1000)); };
function tickTimer() { const el = $('#tm'); if (!el) return; const s = left(); if (s === null) { el.textContent = ''; return; } el.textContent = ph.paused ? 'Tạm dừng' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; el.classList.toggle('low', !ph.paused && s <= 5); }
clearInterval(timerIv); timerIv = setInterval(tickTimer, 250);

function steps() { const n = ph.nq; const st = (ph.stageInfo || {}); let h = ''; for (let i = 0; i < n; i++) h += `<i class="${i < ph.qi ? 'done' : i === ph.qi ? 'cur' : ''}"></i>`; void st; return `<div class="steps" style="--n:${n}">${h}</div>`; }
const draftKey = () => `cc_draft_${code}_${ph.qi}_${ph.phase === 'practiceQ' ? 'p' : 'm'}`;
const codeMsg = (msg, mood = 'talk') => `<div class="code-say">${codeSVG({ size: 80, mood })}<div class="bubble">${msg}</div></div>`;

// ---------- vẽ theo pha ----------
function render() {
  if (!ph || !me) return;
  const P = ph.phase;
  const key = [P, ph.qi, me.qi, ph.stage, P === 'reveal' || P === 'practiceReveal' ? !!(me.result || me.pResult) : '', ['question', 'practiceQ'].includes(P) ? (P === 'question' ? me.answered : me.pAnswered) : '', P === 'secret' ? me.secretDone : '', P === 'self' && me.self ? me.self.idx + ':' + !!me.self.res : '', ['finale', 'awards', 'ended'].includes(P) ? (me.titles || []).join() + (me.board ? 'b' : '') : '', P === 'lobby' ? me.robot + me.style + me.ready : '', ph.fallback].join('|');
  if (key === viewKey && !['lobby'].includes(P)) { tickTimer(); return; }
  viewKey = key; ansApi = null;
  if (P === 'lobby') return lobby();
  if (P === 'intro') return card(codeMsg('Năm 2050, CODE CITY bị mất điện. Mỗi câu trả lời đúng của các kỹ sư sẽ chuyển năng lượng tri thức vào thành phố. Hãy nhìn lên màn chiếu nhé!', 'talk'));
  if (P === 'stage') { const S = STAGES[ph.stage] || {}; sfx.mission(); return card(`<div class="center"><span class="tag">Chặng ${ph.stage + 1}/${ph.nStages}</span><h2 style="margin-top:8px">${esc(S.name || '')}</h2><p class="muted">${esc(S.goal || '')}</p></div>` + codeMsg('Chuẩn bị nhận nhiệm vụ!', 'happy')); }
  if (P === 'question' || P === 'practiceQ') return question();
  if (P === 'locked') return card(`<div class="got-it">${robotSVG(me.robot, { size: 110, mood: 'think' })}<h2>Hết giờ trả lời</h2><p class="muted">${me.answered ? 'Câu trả lời của em đã được ghi nhận. Chờ thầy cô công bố đáp án.' : 'Em chưa gửi câu trả lời cho câu này. Không sao, câu sau cố gắng nhé!'}</p></div>`);
  if (P === 'reveal' || P === 'practiceReveal') return reveal();
  if (P === 'stageDone') { const S = STAGES[ph.stage] || {}; sfx.stage(); return card(`<div class="center">${codeSVG({ size: 110, mood: 'cheer' })}<h2>Hoàn thành chặng ${ph.stage + 1}</h2><p>${esc(S.goal || '')}</p><p class="muted">Xem các công trình được khôi phục trên màn chiếu.</p></div>` + personal()); }
  if (P === 'board') return card(`<h2 class="center">Bảng thành tích</h2>${me.board ? miniBoard(me.board) : '<p class="muted center">Bảng thành tích đang hiển thị trên màn chiếu.</p>'}`);
  if (P === 'secret') return secret();
  if (P === 'self') return selfPractice();
  if (['finale', 'awards', 'ended'].includes(P)) return finale();
}
function card(html) { app.innerHTML = `<div class="panel fancy stack">${html}</div>`; renderMath(app); }
function lobby() {
  app.innerHTML = `<div class="panel fancy stack center">
    <h2>Chào kỹ sư ${esc(me.name)}!</h2>${robotSVG(me.robot, { size: 120, mood: 'happy', glow: true })}
    <p class="muted">Robot của em đã có mặt ở quảng trường thành phố. Hãy nhìn lên màn chiếu và chờ thầy cô bắt đầu.</p>
    <button class="btn lg ${me.ready ? 'green' : ''}" id="rd">${me.ready ? 'Đã sẵn sàng' : 'Em đã sẵn sàng'}</button></div>
    <div class="panel stack"><h3>Đổi robot (trang trí)</h3><div class="robot-pick" id="rp">${ROBOT_KEYS.map(k => `<button type="button" class="rp ${k === me.robot ? 'sel' : ''}" data-k="${k}">${robotSVG(k, { size: 52 })}<span>${esc(ROBOTS[k].name)}</span></button>`).join('')}</div>
    <h3>Kiểu nhà trong khu cá nhân</h3><div class="style-pick">${Object.entries(HOME_STYLES).map(([k, n]) => `<button type="button" class="chipbtn ${k === me.style ? 'on' : ''}" data-s="${k}">${esc(n)}</button>`).join('')}</div>
    <p class="muted small">Robot và kiểu nhà chỉ để trang trí, không ảnh hưởng đến điểm.</p></div>`;
  $('#rd').onclick = () => { ensureAudio(); sock.emit('player:ready', { ready: !me.ready }, () => {}); sfx.click(); };
  app.querySelectorAll('.rp').forEach(b => b.onclick = () => { sock.emit('player:look', { robot: b.dataset.k }, () => {}); localStorage.setItem('cc_look', JSON.stringify({ robot: b.dataset.k })); });
  app.querySelectorAll('[data-s]').forEach(b => b.onclick = () => sock.emit('player:look', { style: b.dataset.s }, () => {}));
}
function question() {
  const q = ph.q; if (!q) return card('<p>Đang tải câu hỏi…</p>');
  const practice = ph.phase === 'practiceQ'; const answered = me.qi === ph.qi && (practice ? me.pAnswered : me.answered);
  if (answered) { subState = 'sent'; localStorage.removeItem(draftKey()); return card(`<div class="got-it">${robotSVG(me.robot, { size: 120, mood: 'happy', glow: true })}<h2>ĐÃ GHI NHẬN CÂU TRẢ LỜI CỦA BẠN!</h2><p class="muted">Máy chủ đã lưu câu trả lời. Chờ các kỹ sư khác hoàn thành nhiệm vụ nhé.</p>${me.myAns ? `<div class="cmp"><div class="box"><h4>Câu trả lời của em</h4>${answerText(q, me.myAns)}</div></div>` : ''}</div>`); }
  subState = '';
  const lv = LEVELS[q.level] || {};
  app.innerHTML = `${practice ? `<div class="tag ok">Câu luyện tập tương tự câu ${q.forN} – không tính vào điểm thi đua</div>` : steps()}
    <div class="q-head"><div><b>${practice ? 'Luyện tập' : `Câu ${q.n}/${ph.nq}`}</b> <span class="tag">${esc(lv.name || '')}</span> <span class="tag">Tối đa ${q.points} điểm</span></div><span class="timer" id="tm"></span></div>
    <div class="rule">${esc(q.rule)}</div>
    <div class="panel stack">${stem(q)}<div id="ans"></div></div>
    <div class="submit-bar"><button class="btn lg green" id="go" disabled>Xác nhận câu trả lời</button></div><div class="sub-status" id="ss"></div>`;
  let draft = null; try { draft = JSON.parse(localStorage.getItem(draftKey()) || 'null'); } catch { /* bỏ qua */ }
  ansApi = mountAnswer($('#ans'), q, { initial: draft, onChange: (ok) => { const g = $('#go'); if (g) g.disabled = !ok; if (ansApi) localStorage.setItem(draftKey(), JSON.stringify(ansApi.get())); } });
  $('#go').disabled = !ansApi.complete();
  $('#go').onclick = () => { ensureAudio(); submit(); };
  renderMath(app); tickTimer();
}
function submit() {
  if (!ansApi || !ph || !['question', 'practiceQ'].includes(ph.phase)) return;
  const ans = ansApi.get(); subState = 'sending'; status('sending', 'Đang gửi câu trả lời…'); $('#go').disabled = true;
  let done = false; const to = setTimeout(() => { if (!done) { subState = 'failed'; status('failed', 'Gửi chưa thành công. Đang thử lại…'); $('#go').disabled = false; } }, 6000);
  sock.emit('player:submit', { qi: ph.qi, ans }, (r) => {
    done = true; clearTimeout(to);
    if (r && (r.ok || r.dup)) { subState = 'sent'; status('sent', 'Máy chủ đã ghi nhận'); sfx.submit(); localStorage.removeItem(draftKey()); return; }
    subState = 'failed'; status('failed', (r && r.error) || 'Gửi thất bại, bấm để thử lại'); const g = $('#go'); if (g) g.disabled = false;
  });
}
function status(cls, txt) { const s = $('#ss'); if (s) { s.className = 'sub-status ' + cls; s.textContent = txt; } }
// Lời khen / động viên cá nhân – không bao giờ chê; pháo giấy khi em làm đúng.
const pickOne = (a) => a[Math.floor(Math.random() * a.length)];
function praiseMe(R) {
  if (!R) return { big: 'Em chưa trả lời câu này', msg: 'Câu sau nhớ bấm Xác nhận nhé – CODE tin em làm được!' };
  if (R.correct) {
    if (R.streak >= 3) return { big: `Chuỗi ${R.streak} câu đúng liên tiếp!`, msg: pickOne(['Em đang bùng nổ năng lượng! Cả thành phố sáng lên nhờ em.', 'Phong độ tuyệt vời! Giữ vững nhé, kỹ sư tài năng!']), badge: `Chuỗi ${R.streak}` };
    if (R.comeback) return { big: 'Ngôi sao tiến bộ!', msg: 'Câu trước chưa đúng nhưng câu này em đã làm chính xác. Quá giỏi!', badge: 'Tiến bộ' };
    return { big: pickOne(['Chính xác!', 'Tuyệt vời!', 'Xuất sắc!', 'Quá giỏi!']), msg: pickOne(['Em là kỹ sư tài năng! Năng lượng tri thức đã chuyển vào thành phố.', 'CODE tự hào về em! Một công trình vừa sáng hơn nhờ em.', 'Câu trả lời hoàn hảo – thành phố cảm ơn em!']) };
  }
  if (R.points > 0) return { big: 'Gần đúng rồi!', msg: pickOne(['Em đã góp năng lượng cho thành phố. Xem lời giải để lần sau trọn vẹn nhé!', 'Đúng một phần – em đang đi đúng hướng đấy!']) };
  return { big: 'Không sao cả!', msg: pickOne(['Mỗi lỗi sai là một bước tiến. Xem lời giải nhé, câu sau em sẽ làm được!', 'Câu này khó đấy. Đọc lời giải cùng CODE, em sẽ nhớ lâu hơn!']) };
}
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div'); box.className = 'confetti'; const C = ['#3de6ff', '#7cf8d0', '#ffd23f', '#ff7ad9', '#a98bff'];
  for (let i = 0; i < 40; i++) { const e = document.createElement('i'); e.style.left = Math.random() * 100 + '%'; e.style.background = C[i % C.length]; e.style.animationDelay = Math.random() * .4 + 's'; e.style.animationDuration = 1.6 + Math.random() * 1.2 + 's'; box.appendChild(e); }
  document.body.appendChild(box); setTimeout(() => box.remove(), 3200);
}
function reveal() {
  const q = ph.q, A = ph.answer; if (!q || !A) return card('<p>Đang công bố đáp án…</p>');
  const practice = ph.phase === 'practiceReveal'; const R = me.qi === ph.qi ? (practice ? me.pResult : me.result) : null;
  if (R) (R.correct ? sfx.correct : sfx.encourage)(); if (R && R.correct) confetti();
  const pts = R ? Math.round(R.points * 10) / 10 : 0; const PR = praiseMe(R);
  app.innerHTML = `${practice ? '<div class="tag ok">Câu luyện tập – không tính điểm thi đua</div>' : steps()}
  <div class="panel fancy stack result-card">${robotSVG(me.robot, { size: 90, mood: R && R.correct ? 'cheer' : 'idle' })}
    <div class="pts">+${pts}</div><div class="praise ${R && R.correct ? 'ok' : ''}"><b>${esc(PR.big)}</b>${PR.badge ? `<span class="praise-badge">${esc(PR.badge)}</span>` : ''}<p>${esc(PR.msg)}</p></div>
    <div class="cmp"><div class="box"><h4>Câu trả lời của em</h4>${R ? answerText(q, R.ans) : '<span class="muted">Chưa trả lời</span>'}</div><div class="box ok"><h4>Đáp án đúng</h4>${correctHtml(q, A)}</div></div>
    ${A.explanation ? `<div class="explain"><b>Giải thích:</b> ${esc(A.explanation)}</div>` : ''}<div id="tr"></div></div>${practice ? '' : personal()}`;
  if (A.trace) traceSim($('#tr'), A.code, A.trace, { speed: 1400 });
  renderMath(app);
}
function personal() {
  if (!me) return ''; const t = me.tier || 0; const next = TIERS[t + 1];
  return `<div class="panel stack"><div class="house-card">${houseSVG(t, me.style, (ROBOTS[me.robot] || {}).color)}<div><b>Khu cá nhân: ${esc(TIERS[t].name)}</b><div class="muted small">Đạt ${me.total}/${me.max} điểm của các câu đã công bố (${Math.round(me.pct)}%)${next ? ` – đạt ${next.at}% để mở "${esc(next.name)}"` : ' – đã mở toàn bộ công trình'}</div>${(me.badges || []).length ? `<div class="small">Huy hiệu: ${me.badges.map(b => `<span class="tag">${esc(b)}</span>`).join(' ')}</div>` : ''}</div></div>
  <div class="energy-line"><span>Tiến độ</span><div class="bar"><i style="width:${Math.min(100, me.pct)}%"></i></div><span>${Math.round(me.pct)}%</span></div></div>`;
}
function miniBoard(list) { return `<div class="stack">${list.map(x => `<div class="row between"><span><b>${x.rank}.</b> ${esc(x.name)}</span><b>${x.total}</b></div>`).join('')}</div>`; }
function secret() {
  const s = ph.secret; if (!s) return card('<p>Nhiệm vụ bí mật…</p>');
  if (me.secretDone) return card(`<div class="got-it">${robotSVG(me.robot, { size: 100, mood: 'happy' })}<h2>Đã gửi mật mã!</h2><p class="muted">Nhiệm vụ bí mật chỉ thưởng huy hiệu trang trí, không cộng điểm.</p></div>`);
  app.innerHTML = `<div class="panel fancy stack"><span class="tag warn">Nhiệm vụ bí mật – chỉ thưởng huy hiệu "${esc(s.badge)}"</span><h3>${esc(s.text)}</h3><div class="opts">${s.options.map((o, i) => `<button class="opt" data-i="${i}"><span class="key">${String.fromCharCode(65 + i)}</span><code>${esc(o)}</code></button>`).join('')}</div></div>`;
  app.querySelectorAll('.opt').forEach(b => b.onclick = () => sock.emit('player:secret', { choice: +b.dataset.i }, (r) => { if (r.error) return toast(r.error, 'err'); toast(r.correct ? `Nhận huy hiệu: ${r.badge}` : 'Chưa đúng – không sao, nhiệm vụ không trừ điểm', r.correct ? 'ok' : ''); }));
}
function selfPractice() {
  const S = me.self; if (!S) return;
  if (!S.q) return card(`<div class="center">${codeSVG({ size: 110, mood: 'cheer' })}<h2>Hoàn thành luyện tập!</h2><p>Em đạt ${S.pts}/${S.max} điểm luyện tập.</p></div>` + personal());
  const q = S.q;
  if (S.res) {
    const R = S.res; app.innerHTML = `<div class="steps" style="--n:${S.n}">${Array.from({ length: S.n }, (_, i) => `<i class="${i < S.idx ? 'done' : i === S.idx ? 'cur' : ''}"></i>`).join('')}</div>
    <div class="panel fancy stack result-card"><div class="pts">+${Math.round(R.result.points)}</div><div>${R.result.correct ? 'Chính xác!' : 'Chưa chính xác'}</div>
    <div class="cmp"><div class="box"><h4>Câu trả lời của em</h4>${answerText(q, R.ans)}</div><div class="box ok"><h4>Đáp án đúng</h4>${correctHtml(q, R.answer)}</div></div>
    ${R.answer.explanation ? `<div class="explain"><b>Giải thích:</b> ${esc(R.answer.explanation)}</div>` : ''}${(R.result.wrong || []).length ? `<div class="explain"><b>Gợi ý:</b> ${R.result.wrong.map(esc).join('<br>')}</div>` : ''}<div id="tr"></div>
    <div class="row" style="justify-content:center">${R.canRetry ? '<button class="btn gold" id="rt">Làm lại câu này</button>' : ''}<button class="btn green" id="nx">Câu tiếp theo</button></div></div>`;
    if (R.answer.trace) traceSim($('#tr'), R.answer.code, R.answer.trace);
    $('#nx').onclick = () => sock.emit('player:selfNext', {}, (r) => r.error && toast(r.error, 'err'));
    if ($('#rt')) $('#rt').onclick = () => selfQuestion(q, true);
    renderMath(app); return;
  }
  selfQuestion(q, false);
}
function selfQuestion(q, retry) {
  const S = me.self;
  app.innerHTML = `<div class="steps" style="--n:${S.n}">${Array.from({ length: S.n }, (_, i) => `<i class="${i < S.idx ? 'done' : i === S.idx ? 'cur' : ''}"></i>`).join('')}</div>
  <div class="q-head"><b>Câu ${q.n}/${S.n}${retry ? ' – làm lại' : ''}</b><span class="tag">Tối đa ${q.points} điểm</span></div><div class="rule">${esc(q.rule)}</div>
  <div class="panel stack">${stem(q)}<div id="ans"></div></div><div class="submit-bar"><button class="btn lg green" id="go" disabled>Xác nhận câu trả lời</button></div><div class="sub-status" id="ss"></div>`;
  const a = mountAnswer($('#ans'), q, { onChange: (ok) => { $('#go').disabled = !ok; } });
  $('#go').onclick = () => { $('#go').disabled = true; status('sending', 'Đang gửi…'); sock.emit('player:self', { ans: a.get(), retry }, (r) => {
    if (r.error) { status('failed', r.error); $('#go').disabled = false; return; }
    if (retry) { status('sent', r.result.correct ? 'Làm lại chính xác!' : 'Vẫn chưa đúng – đọc kỹ lời giải nhé'); (r.result.correct ? sfx.correct : sfx.encourage)(); setTimeout(() => { viewKey = ''; render(); }, 1400); } }); };
  renderMath(app);
}
function finale() {
  const P = ph.phase;
  app.innerHTML = `<div class="panel fancy stack center">${codeSVG({ size: 120, mood: 'cheer' })}
    <h2>${P === 'ended' ? 'Hội thi đã kết thúc' : 'CODE CITY đã được khôi phục!'}</h2>
    ${me.energy !== undefined ? `<p>Thành phố đạt <b>${me.energy}%</b> năng lượng nhờ kết quả của cả lớp.</p>` : ''}
    ${me.titles && me.titles.length ? `<div>${me.titles.map(t => `<div class="tag warn" style="font-size:1rem;margin:4px">${esc(t)}</div>`).join('')}</div>` : ''}
    <p class="muted">Tổng điểm của em: <b>${me.total}</b>${me.rank && me.board ? ` – hạng ${me.rank}` : ''}</p>
    <div class="explain">${esc(ph.openQuestion || '')}</div></div>${personal()}${me.board ? `<div class="panel">${miniBoard(me.board)}</div>` : ''}`;
  if (P === 'finale') sfx.victory();
}
void codeBlock;
start();
