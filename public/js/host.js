// Màn chiếu CODE CITY (16:9): thành phố isometric phía sau, câu hỏi chữ lớn, không bao giờ hiện đáp án trước khi công bố
import { io } from '/socket.io/socket.io.esm.min.js';
import { $, esc, api, toast, icon, renderMath } from './common.js';
import { STAGES, BUILDINGS, MILESTONES, TITLES } from './shared/city.mjs';
import { createCity } from './cityview.js';
import { robotSVG, codeSVG } from './robots.js';
import { projectHtml, correctHtml, traceSim, L } from './qview.js';
import { ensureAudio, audioSettings, setMuted, setVolume, playMusic, sfx, speak, stopSpeak } from './audio.js';

const code = new URLSearchParams(location.search).get('code') || '';
const city = createCity($('#city'));
let ph = null, live = null, info = null, offset = 0, viewKey = '', stopTrace = null, lastPhase = '', view = { zoomQ: false, zoomQR: false }, discTimer = null, report = null;
const main = $('#main');
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ---------- công cụ nhỏ (ẩn mờ, hiện khi rê chuột) ----------
function tools() {
  $('#tools').innerHTML = `<button class="icon-btn" id="tSnd" title="Âm thanh">${icon(audioSettings.muted ? 'mute' : 'sound')}</button>
  <button class="icon-btn" id="tVol" title="Âm lượng">${icon('settings')}</button><button class="icon-btn" id="tFull" title="Toàn màn hình (F)">${icon('full')}</button>
  <a class="icon-btn" href="/dieu-khien?code=${esc(code)}" target="_blank" title="Mở trung tâm điều khiển">${icon('gear')} Điều khiển</a>`;
  $('#tSnd').onclick = () => { ensureAudio(); setMuted(!audioSettings.muted); tools(); };
  $('#tFull').onclick = full;
  $('#tVol').onclick = () => { const m = document.createElement('div'); m.className = 'modal-back'; m.innerHTML = `<div class="modal panel fancy" style="width:420px"><h3>Âm lượng</h3>${['music', 'sfx', 'voice'].map(k => `<label class="f">${{ music: 'Nhạc nền', sfx: 'Hiệu ứng', voice: 'Giọng CODE' }[k]}</label><input type="range" min="0" max="1" step=".05" value="${audioSettings[k]}" data-k="${k}" style="width:100%">`).join('')}<div class="row" style="margin-top:12px;justify-content:flex-end"><button class="btn sm" id="vx">Đóng</button></div></div>`; document.body.appendChild(m); m.querySelectorAll('input').forEach(i => i.oninput = () => { ensureAudio(); setVolume(i.dataset.k, i.value); }); m.querySelector('#vx').onclick = () => m.remove(); };
}
const full = () => { ensureAudio(); if (!document.fullscreenElement) document.documentElement.requestFullscreen?.(); else document.exitFullscreen?.(); };
tools();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
document.addEventListener('keydown', (e) => {
  if (e.target.closest('input,textarea')) return;
  if (e.key === 'f' || e.key === 'F') full();
  if (e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); ensureAudio(); send('host:next'); }
  if (e.key === 's' || e.key === 'S') send('host:skipCut');
});
document.addEventListener('pointerdown', () => ensureAudio(), { once: true });

// ---------- kết nối ----------
const sock = io({ transports: ['websocket', 'polling'], reconnectionDelay: 500 });
const send = (ev, arg) => new Promise(res => sock.emit(ev, arg, (r) => { if (r && r.error) toast(r.error, 'err'); res(r || {}); }));
sock.on('connect', async () => {
  clearTimeout(discTimer); $('#fbBanner').classList.toggle('hidden', !(ph && ph.fallback)); document.querySelector('.offline-card')?.remove();
  const r = await send('host:join', { code, role: 'projector' });
  if (r.error) { main.innerHTML = `<div class="h-panel" style="margin:auto;text-align:center"><h2>${esc(r.error)}</h2><a class="btn" href="/giao-vien">Về trang giáo viên</a></div>`; return; }
  try { info = await api(`/api/rooms/${code}/info`); cacheFallback(); viewKey = ''; if (ph) render(); } catch (e) { toast(e.message, 'err'); }
  document.body.classList.toggle('contest-mode', !!(info && info.settings.contest));
  $('#roomChip').textContent = `Phòng ${code}`;
});
sock.on('disconnect', () => { discTimer = setTimeout(offlineCard, 4000); });
sock.on('phase', (p) => { offset = p.serverNow - Date.now(); ph = p; if (p.counts) live = { ...(live || {}), counts: p.counts }; if (p.energy) applyEnergy(p.energy); render(); });
sock.on('live', (l) => { live = l; applyEnergy(l.energy); robots(); counts(); });
sock.on('view', (v) => { const again = v.read && v.read !== (view && view.read); view = v; if (again) readQuestion(true); document.body.classList.toggle('zoomq', !!v.zoomQ); document.body.classList.toggle('zoomqr', !!v.zoomQR); city.setCalm(!!v.calm); document.body.classList.toggle('reduce', !!v.calm); if (v.music === false) playMusic(null); else musicFor(); });

// lưu bộ câu hỏi (kèm đáp án – chỉ trên máy giáo viên) để trình chiếu dự phòng khi mất mạng
async function cacheFallback() {
  if (!info || !info.setId) return;
  try { const s = await api('/api/sets/' + info.setId); const qs = s.questions.filter(q => q.data.role !== 'practice' && q.data.enabled !== false); localStorage.setItem('cc_fallback', JSON.stringify({ title: s.title, code, savedAt: Date.now(), questions: qs })); } catch { /* bỏ qua */ }
}
function offlineCard() {
  if (document.querySelector('.offline-card')) return;
  const d = document.createElement('div'); d.className = 'h-center offline-card'; d.innerHTML = `<div class="h-panel" style="text-align:center;max-width:60vw"><h2>Mất kết nối máy chủ</h2><p style="font-size:1.3vw">Dữ liệu của học sinh đã tham gia vẫn được máy chủ giữ nguyên. Trang sẽ tự kết nối lại.</p><p style="font-size:1.2vw" class="muted">Nếu mạng chưa có lại, thầy cô có thể trình chiếu câu hỏi để học sinh trả lời trực tiếp.</p><a class="btn gold lg" href="/du-phong?q=${ph ? ph.qi + 1 : 1}" target="_blank">Trình chiếu dự phòng</a></div>`;
  document.body.appendChild(d);
}

// ---------- năng lượng & thành phố (theo kết quả thật) ----------
function applyEnergy(e) {
  if (!e) return; city.setBuildings(e.buildings); city.setEnergy(e.pct);
  $('#enBar').style.width = Math.min(100, e.pct) + '%'; $('#enLbl').textContent = `${Math.round(e.pct)}%`;
  $('#enMs').innerHTML = (e.milestones || []).map((m, i) => `<span title="${esc((MILESTONES[i] || {}).name || '')}" style="left:${m}%;color:${e.pct >= m ? '#7cf8d0' : ''}">${m}%</span>`).join('');
}
function robots() { if (!live || !live.robots) return; city.setRobots(live.robots, { plaza: ph && ['lobby', 'intro'].includes(ph.phase) }); }
function counts() {
  if (!live || !ph) return; const c = live.counts;
  const g = $('#gathered'); if (g) g.textContent = `ĐÃ TẬP HỢP ${c.connected}/${ph.expected || c.joined} KỸ SƯ CÔNG NGHỆ`;
  const d = $('#doneCount'); if (d && c.eligible !== undefined) d.innerHTML = `<b>${c.answered}/${c.eligible}</b>KỸ SƯ ĐÃ HOÀN THÀNH NHIỆM VỤ`;
  const r = $('#readyCount'); if (r) r.textContent = `${c.ready} kỹ sư sẵn sàng`;
}
function say(msg, { mood = 'talk', big = false, voice = true } = {}) {
  $('#codeHost').className = 'code-host' + (big ? ' big' : ''); $('#codeHost').innerHTML = msg ? `${codeSVG({ size: 160, mood })}<div class="bubble">${esc(msg)}</div>` : '';
  if (msg && voice && ph && ph.voice) speak(msg); else stopSpeak();
}
function musicFor() {
  if (!ph || view.music === false) return; const P = ph.phase;
  const finalMission = ph.qi === ph.nq - 1 && ['question', 'locked'].includes(P);
  playMusic(P === 'lobby' ? 'lobby' : ['question', 'practiceQ', 'locked'].includes(P) ? (finalMission ? 'suspense' : 'quiz') : ['awards', 'finale'].includes(P) ? 'victory' : P === 'ended' ? null : 'main');
}
const remaining = () => { if (!ph || !ph.endsAt) return 0; return ph.paused ? ph.left / 1000 : Math.max(0, (ph.endsAt - (Date.now() + offset)) / 1000); };
let lastTick = -1;
setInterval(() => {
  const ring = $('#ring'); if (ring && ph) { const total = (ph.q && ph.q.time) || 1; const s = remaining(); const f = Math.max(0, Math.min(1, s / total)); ring.querySelector('circle.fg').style.strokeDashoffset = 314 * (1 - f); ring.querySelector('b').textContent = ph.paused ? 'II' : Math.ceil(s); const si = Math.ceil(s); if (!ph.paused && si <= 5 && si > 0 && si !== lastTick) { lastTick = si; sfx.countdown(si === 1); } }
  const clk = $('#clock'); if (ph && ph.contest && ph.startedAt && ph.phase !== 'ended') { const plan = ph.plan || {}; const tot = (plan.join || 0) + (plan.answers || (info && info.answersSec) || 0) + (plan.trans || 0) + (plan.awards || 0); const el = (Date.now() + offset - ph.createdAt) / 1000; clk.classList.remove('hidden'); clk.textContent = `Tổng thời gian ${fmt(el)} / ${fmt(tot)}`; } else clk.classList.add('hidden');
}, 200);

// ---------- vẽ theo pha ----------
function render() {
  const P = ph.phase;
  $('#fbBanner').classList.toggle('hidden', !ph.fallback); $('#rhBadge').classList.toggle('hidden', ph.kind !== 'rehearsal');
  $('#stageChip').textContent = ph.stage >= 0 && STAGES[ph.stage] ? `Chặng ${ph.stage + 1}/${ph.nStages}: ${STAGES[ph.stage].name}` : (ph.kind === 'rehearsal' ? 'DIỄN TẬP – không tính kết quả' : ph.kind === 'practice' ? 'Luyện tập cá nhân' : P === 'intro' ? 'Mở đầu: Thành phố mất điện' : 'Phòng chờ');
  const key = [P, ph.qi, ph.stage, ph.paused, !!ph.answer, ph.fallback, !!ph.leaderboard, !!ph.results].join('|');
  if (key === viewKey) { counts(); return; }
  viewKey = key; if (stopTrace) { stopTrace(); stopTrace = null; }
  if (P !== lastPhase) { onEnter(P); lastPhase = P; }
  musicFor(); robots();
  city.emergency(ph.qi === ph.nq - 1 && ['question', 'locked'].includes(P));
  document.body.classList.toggle('emergency', ph.qi === ph.nq - 1 && ['question', 'locked'].includes(P));
  const fn = { lobby, intro, stage, question, practiceQ: question, locked: question, reveal, practiceReveal: reveal, stageDone, board, secret, finale, awards, ended, self: selfMode }[P];
  main.innerHTML = ''; document.querySelectorAll('.h-center:not(.offline-card), .skip-btn').forEach(x => x.remove());
  if (fn) fn(); renderMath(document.body); counts();
}
function onEnter(P) {
  if (!['question', 'practiceQ', 'locked'].includes(P)) readKey = '';
  if (P === 'lobby') sfx.welcome();
  if (P === 'stage') { sfx.mission(); }
  if (P === 'question' || P === 'practiceQ') { lastTick = -1; sfx.whoosh(); if (ph.qi === ph.nq - 1) sfx.alarm(); }
  if (P === 'reveal' || P === 'practiceReveal') sfx.reveal();
  if (P === 'stageDone') { sfx.build(); setTimeout(() => sfx.energy(), 600); }
  if (P === 'awards') { sfx.award(); city.celebrate(200); }
  if (P === 'finale') { sfx.victory(); city.celebrate(160); }
}
const center = (html) => { const d = document.createElement('div'); d.className = 'h-center'; d.innerHTML = html; document.body.appendChild(d); return d; };
const skip = () => { if (info && info.settings.contest && false) return; const b = document.createElement('button'); b.className = 'btn ghost skip-btn'; b.innerHTML = `Bỏ qua ${icon('next')}`; b.onclick = () => send('host:skipCut'); document.body.appendChild(b); };

function lobby() {
  city.focus(null); city.labels(null);
  if (!info) return;
  center(`<div class="h-panel lobby-card"><div class="qr"><img src="${info.qr}" alt="Mã QR tham gia phòng ${esc(code)}"></div>
    <div class="lobby-info"><div class="muted" style="font-size:1.3vw">Quét mã QR hoặc vào</div><div class="join-url">${esc(info.url.replace(/\?code=.*/, ''))}</div><div class="muted" style="font-size:1.3vw;margin-top:1.5vh">Mã phòng</div><div class="room-code">${esc(code)}</div>
    <div class="gathered" id="gathered"></div><div class="muted" id="readyCount" style="font-size:1.1vw"></div>
    ${info.local ? '<p class="tag bad" style="font-size:1vw">Địa chỉ đang là máy cục bộ – học sinh không vào được. Hãy dùng đường link triển khai thật.</p>' : ''}
    ${ph.kind === 'rehearsal' ? '<p class="tag rh" style="font-size:1.1vw">PHÒNG DIỄN TẬP – dữ liệu không tính vào kết quả thật</p>' : ''}</div></div>`);
  say('Chào mừng các kỹ sư tương lai đến với CODE CITY! Hãy quét mã để nhận nhiệm vụ.', { mood: 'happy', voice: false });
}
function intro() {
  city.focus('control', 1.4);
  say('Năm 2050, CODE CITY bị mất điện. Chỉ kiến thức về các lệnh vào ra mới khởi động lại được thành phố. Mỗi câu trả lời đúng sẽ thắp sáng một công trình. Các kỹ sư, sẵn sàng chưa?', { mood: 'talk', big: true });
  skip();
}
function stage() {
  const S = STAGES[ph.stage] || {}; city.focus(S.buildings && S.buildings[0], 1.5); city.labels(null);
  center(`<div class="h-panel cut"><h2>CHẶNG ${ph.stage + 1}</h2><h1>${esc(S.name || '')}</h1><p>${esc(S.goal || '')}</p></div>`);
  say(`Nhiệm vụ chặng ${ph.stage + 1}: ${S.name}.`, { mood: 'happy', voice: true });
  skip();
}
// CODE đọc to câu hỏi trên màn chiếu (giọng tiếng Việt của trình duyệt). Chỉ đọc đề bài – không đọc phương án,
// vì thứ tự phương án trên mỗi điện thoại có thể khác màn chiếu; không bao giờ đọc đáp án.
let readKey = '';
const plain = (s) => String(s || '').replace(/\$\$?([^$]*)\$\$?/g, '$1').replace(/`([^`]*)`/g, '$1').replace(/<[^>]+>/g, ' ').replace(/[*_#>|]/g, ' ').replace(/\s+/g, ' ').trim();
function readQuestion(force) {
  const q = ph && ph.q; if (!q || !['question', 'practiceQ'].includes(ph.phase)) return;
  if (!force && (!ph.voice || (view && view.readQ === false) || ph.paused)) return;
  const head = q.practice ? 'Câu luyện tập.' : `Câu ${ph.qi + 1}.`;
  const tail = q.code ? ' Các em quan sát đoạn mã trên màn hình.' : '';
  speak(`${head} ${plain(q.text)}${q.scenario ? ' ' + plain(q.scenario) : ''}${tail}`);
}
function question() {
  city.labels(null); city.focus(null); say('');
  const q = ph.q; if (!q) return;
  const practice = !!q.practice; const lockedNow = ph.phase === 'locked';
  main.innerHTML = `<div class="h-panel h-q">${practice ? `<div class="tag ok" style="font-size:1.1vw">Câu luyện tập tương tự câu ${q.forN} – không tính điểm thi đua</div>` : `<div class="row" style="gap:1vw"><span class="h-chip big">Câu ${q.n}/${ph.nq}</span><span class="h-chip">Tối đa ${q.points} điểm</span>${ph.qi === ph.nq - 1 ? '<span class="h-chip" style="color:#ff9aa6;border-color:#ff6b7a">NHIỆM VỤ CUỐI – KHẨN CẤP</span>' : ''}</div>`}
    <div style="margin-top:1.4vh">${projectHtml(q)}</div></div>
    <div class="h-side"><div class="h-panel"><div class="ring" id="ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" stroke="rgba(255,255,255,.1)" stroke-width="10" fill="none"/><circle class="fg" cx="60" cy="60" r="50" stroke="#3de6ff" stroke-width="10" fill="none" stroke-linecap="round" stroke-dasharray="314" style="transition:stroke-dashoffset .25s linear"/></svg><b></b></div>
    <div class="donecount" id="doneCount" style="margin-top:1.4vh"></div>${lockedNow ? '<div class="tag warn" style="font-size:1.1vw;margin-top:1vh;justify-content:center;width:100%">HẾT GIỜ – CHỜ CÔNG BỐ</div>' : ''}${ph.paused ? '<div class="tag warn" style="font-size:1.1vw;margin-top:1vh;justify-content:center;width:100%">TẠM DỪNG</div>' : ''}</div>
    <div class="h-panel" style="font-size:1vw"><b>Cách chấm</b><p style="margin:.5vh 0 0">${esc(q.rule)}</p></div></div>`;
  if (ph.fallback) main.querySelector('.h-q').insertAdjacentHTML('beforeend', '<p class="tag warn" style="font-size:1.2vw;margin-top:1vh">Học sinh giơ tay hoặc ghi đáp án ra giấy – giáo viên ghi nhận trực tiếp.</p>');
  const rk = `${ph.qi}|${practice ? 1 : 0}`; if (ph.phase !== 'locked' && readKey !== rk) { readKey = rk; setTimeout(() => readQuestion(false), 900); }
}
// Lời khen của CODE sau mỗi câu – theo kết quả thật của cả lớp; luôn tích cực, không chê ai.
const pick = (a) => a[Math.floor(Math.random() * a.length)];
function praiseLine(pct, P) {
  let s = pct >= 90 ? pick(['Xuất sắc! Gần như cả lớp đã làm đúng. Các kỹ sư thật tuyệt vời!', 'Quá đỉnh! Cả thành phố đang rực sáng nhờ các bạn!'])
    : pct >= 70 ? pick(['Tuyệt vời! Phần lớn các kỹ sư đã tìm ra đáp án đúng.', 'Làm rất tốt! Năng lượng tri thức đang tràn vào thành phố!'])
    : pct >= 50 ? pick(['Làm tốt lắm! Hơn một nửa lớp đã đúng. Cùng xem lời giải để cả lớp cùng tiến bộ nhé.', 'Rất đáng khen! Cùng xem lời giải để thắp sáng thêm nhiều công trình nữa.'])
    : pct >= 25 ? pick(['Câu này khá thử thách! Cảm ơn các kỹ sư đã dũng cảm thử sức. Cùng xem lời giải nào.', 'Một câu khó! Các bạn đã rất cố gắng. Cùng tìm hiểu lời giải nhé.'])
    : pick(['Đây là câu thử thách nhất! Không sao cả, mỗi lỗi sai là một bước tiến. Cùng xem lời giải nhé.', 'Câu này khó thật đấy! Cùng nhau xem lời giải để lần sau cả lớp cùng làm đúng.']);
  if (P && P.streaks && P.streaks.length) s += ` Đặc biệt khen ngợi ${P.streaks[0].name} với ${P.streaks[0].n} câu đúng liên tiếp!`;
  else if (P && P.comeback && P.comeback.length) s += ' Chúc mừng các bạn đã tiến bộ so với câu trước!';
  return s;
}
function goldBoard(P, line, compact) {
  if (!P) return '';
  const names = P.names.slice(0, compact ? 8 : 14), streaks = P.streaks.slice(0, compact ? 3 : 6), comeback = P.comeback.slice(0, compact ? 3 : 6);
  P = { ...P, names, streaks, comeback }; const more = P.nCorrect - names.length;
  return `<div class="h-panel gold-board"><div class="gb-h">${icon('trophy')} ${P.nCorrect ? 'BẢNG VÀNG' : 'LỜI NHẮN CỦA CODE'}</div><p class="gb-line">${esc(line)}</p>
    ${P.streaks.length ? `<div class="gb-sub">Chuỗi đúng liên tiếp</div><div class="gb-chips">${P.streaks.map(x => `<span class="gb-chip hot">${esc(x.name)} · ${x.n} câu</span>`).join('')}</div>` : ''}
    ${P.comeback.length ? `<div class="gb-sub">Ngôi sao tiến bộ</div><div class="gb-chips">${P.comeback.map(n => `<span class="gb-chip up">${esc(n)}</span>`).join('')}</div>` : ''}
    ${P.names.length ? `<div class="gb-sub">Kỹ sư trả lời chính xác (${P.nCorrect})</div><div class="gb-chips">${P.names.map(n => `<span class="gb-chip">${esc(n)}</span>`).join('')}${more > 0 ? `<span class="gb-chip more">và ${more} bạn khác</span>` : ''}</div>` : ''}</div>`;
}
function hostConfetti(n = 70) {
  if (document.body.classList.contains('reduce') || (view && view.calm) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div'); box.className = 'confetti'; const C = ['#3de6ff', '#7cf8d0', '#ffd23f', '#ff7ad9', '#a98bff', '#fff'];
  for (let i = 0; i < n; i++) { const e = document.createElement('i'); e.style.left = Math.random() * 100 + '%'; e.style.background = C[i % C.length]; e.style.animationDelay = Math.random() * .6 + 's'; e.style.animationDuration = 2 + Math.random() * 1.5 + 's'; e.style.transform = `rotate(${Math.random() * 360}deg)`; box.appendChild(e); }
  document.body.appendChild(box); setTimeout(() => box.remove(), 4200);
}
function reveal() {
  say(''); const q = ph.q, A = ph.answer, S = ph.stats; if (!q || !A) return;
  const classPct = ph.praise && S.total ? Math.round(ph.praise.nCorrect / S.total * 100) : 0; // tỉ lệ đúng trên cả lớp (kể cả bạn chưa trả lời)
  const line = ph.phase === 'reveal' && ph.praise ? praiseLine(classPct, ph.praise) : '';
  const opts = q.options ? `<div class="p-opts">${q.options.map((o, k) => { const ok = q.type === 'multiple' ? A.choices.includes(o.i) : A.choice === o.i; const n = (S.dist.find(d => d.key === String(o.i)) || {}).n || 0; return `<div class="p-opt ${ok ? 'right' : 'dim'}"><span class="key">${L(k)}</span><span class="rich">${esc(o.text)}</span>${q.type !== 'multiple' ? `<span class="cnt">${n}</span>` : ''}</div>`; }).join('')}</div>` : `<div class="answer-box"><h3>ĐÁP ÁN ĐÚNG</h3>${correctHtml(q, A)}</div>`;
  const maxN = Math.max(1, ...S.dist.map(d => d.n));
  main.innerHTML = `<div class="h-panel h-q"><div class="row" style="gap:1vw"><span class="h-chip big">${q.practice ? 'Câu luyện tập' : `Câu ${q.n}/${ph.nq}`}</span><span class="h-chip" style="color:#7cf8d0">ĐÁP ÁN</span></div>
    <div class="q-stem big" style="margin-top:1vh"><div class="rich">${esc(q.text)}</div></div>${opts}
    ${A.explanation ? `<div class="explain explain-h"><b>Giải thích:</b> ${esc(A.explanation)}</div>` : ''}<div id="tr" style="margin-top:1vh"></div>${line ? goldBoard(ph.praise, line, !!A.trace) : ''}</div>
    <div class="h-side"><div class="h-panel"><div class="statline"><div class="stat"><b>${S.answered}/${S.total}</b><span>đã trả lời</span></div><div class="stat"><b>${S.correctPct}%</b><span>đúng hoàn toàn</span></div><div class="stat"><b>${S.avg}</b><span>điểm TB / ${S.max}</span></div></div></div>
    ${q.options || !S.dist.length ? '' : `<div class="h-panel"><b style="font-size:1vw">Các câu trả lời phổ biến</b><div class="dist" style="margin-top:1vh">${S.dist.slice(0, 5).map(d => `<div class="row1"><span class="lb">${esc(d.label)}</span><div class="bar"><i style="width:${d.n / maxN * 100}%"></i></div><b>${d.n}</b></div>`).join('')}</div></div>`}
    ${S.common.length ? `<div class="h-panel" style="font-size:1vw"><b>Lỗi thường gặp</b>${S.common.slice(0, 3).map(c => `<p style="margin:.6vh 0 0">${esc(c.hint)} <span class="tag">${c.n}</span></p>`).join('')}</div>` : ''}</div>`;
  if (A.trace) stopTrace = traceSim($('#tr'), A.code, A.trace, { speed: 1500 });
  if (line) { if (classPct >= 70) { hostConfetti(); sfx.victory(); } setTimeout(() => { if (ph && ph.phase === 'reveal' && ph.voice) speak(line); }, 700); }
}
function stageDone() {
  const S = STAGES[ph.stage] || {}; const e = ph.energy; const sp = e && e.stage[ph.stage] ? e.stage[ph.stage].pct : 0;
  city.labels(null); city.focus(S.buildings && S.buildings[1], 1.25);
  center(`<div class="h-panel cut done-cut" style="max-width:58vw"><h2>HOÀN THÀNH CHẶNG ${ph.stage + 1}</h2><h1>${esc(S.name || '')}</h1><p>Mức khôi phục của chặng theo kết quả thật của cả lớp: <b style="color:#7cf8d0">${sp}%</b></p>
    <div class="statline" style="margin-top:2vh">${(S.buildings || []).map(b => `<div class="stat"><b>${Math.round((e.buildings[b] || 0) * 100)}%</b><span>${esc(BUILDINGS[b].name)}</span></div>`).join('')}</div></div>`).style.alignItems = 'center';
  say(sp >= 75 ? 'Tuyệt vời! Khu vực này đã sáng rực trở lại.' : sp >= 40 ? 'Các công trình đã có điện. Cùng cố gắng để sáng hơn nữa!' : 'Thành phố đã có những tia sáng đầu tiên. Mỗi câu trả lời đúng đều có giá trị!', { mood: sp >= 75 ? 'cheer' : 'happy' });
  skip();
}
function boardList(list) { return `<div class="board">${list.map(x => `<div class="br"><span class="rk">${x.rank}</span>${robotSVG(x.robot, { size: 40 })}<span>${esc(x.name)}</span><span class="pt">${x.total}</span></div>`).join('')}</div>`; }
function board() {
  const lb = ph.leaderboard || []; city.labels(null);
  center(`<div class="h-panel" style="width:52vw;max-height:80vh;overflow:auto"><h2 style="text-align:center;font-size:2.2vw">BẢNG THÀNH TÍCH</h2><p class="muted center" style="font-size:1vw">Bằng điểm thì đồng hạng – không xét tốc độ</p>${boardList(lb)}</div>`);
  skip();
}
function secret() {
  const s = ph.secret; if (!s) return;
  center(`<div class="h-panel cut" style="max-width:60vw"><h2>NHIỆM VỤ BÍ MẬT</h2><h1 style="font-size:2.4vw">${esc(s.text)}</h1><div class="p-opts">${s.options.map((o, i) => `<div class="p-opt"><span class="key">${L(i)}</span><code>${esc(o)}</code></div>`).join('')}</div><p>Phần thưởng: huy hiệu "${esc(s.badge)}" – không cộng điểm.</p></div>`);
  say('Nhiệm vụ bí mật! Ai giải được sẽ nhận huy hiệu trang trí cho khu nhà của mình.', { mood: 'think' });
}
const FINALE_SAY = 'Chúc mừng các kỹ sư tương lai! Nhờ kiến thức, sự sáng tạo và nỗ lực của các bạn, CODE CITY đã được khôi phục. Mỗi dòng lệnh hôm nay chính là nền móng cho những công nghệ thông minh của ngày mai!';
function finale() {
  city.labels(null); city.tour();
  const e = ph.energy;
  center(`<div class="h-panel" style="max-width:74vw;text-align:center;align-self:start;margin-top:11vh"><div class="finale-msg">${esc(ph.finaleMsg)}</div><p style="font-size:1.4vw">CODE CITY đạt <b style="color:#7cf8d0">${e ? Math.round(e.pct) : 0}%</b> năng lượng theo kết quả thật của cả lớp.</p><div class="finale-q">${esc(ph.openQuestion)}</div>
    <div class="fin-btns"><button class="btn gold lg" data-a="awards">Tổng kết và trao giải</button><a class="btn cy" href="/giao-vien#bao-cao-${ph.sessionId}" target="_blank">Xem báo cáo học tập</a><a class="btn cy" href="/giao-vien#luyen-tap" target="_blank">Tiếp tục luyện tập</a><button class="btn violet" data-a="next">Chuyển sang nội dung tiếp theo</button><button class="btn ghost" data-a="end">Kết thúc</button></div></div>`);
  document.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { const a = b.dataset.a; if (a === 'awards') send('host:awards'); if (a === 'end') send('host:end'); if (a === 'next') send('host:end').then(() => { location.href = '/giao-vien'; }); });
  say(FINALE_SAY, { mood: 'cheer' });
}
const CUP = `<svg class="cup" viewBox="0 0 100 110"><defs><linearGradient id="cupg" x1="0" x2="1"><stop offset="0" stop-color="#b87a00"/><stop offset=".45" stop-color="#ffe9a8"/><stop offset="1" stop-color="#c98a00"/></linearGradient></defs><path d="M22 8 h56 v18 a28 28 0 0 1 -56 0z" fill="url(#cupg)"/><path d="M22 14 h-12 a12 12 0 0 0 14 18 M78 14 h12 a12 12 0 0 1 -14 18" stroke="url(#cupg)" stroke-width="6" fill="none"/><rect x="44" y="52" width="12" height="20" fill="url(#cupg)"/><path d="M28 72 h44 l6 14 h-56z" fill="url(#cupg)"/><rect x="20" y="86" width="60" height="12" rx="3" fill="#3a2a00"/><path d="M50 18 l3 7 7 .6 -5.4 4.6 1.8 7 -6.4 -3.8 -6.4 3.8 1.8 -7 -5.4 -4.6 7 -.6z" fill="#fff6cf"/></svg>`;
function awards() {
  city.focus(null); say('');
  const r = ph.results; const lb = (ph.leaderboard || []).filter(x => x.total > 0);
  const tiers = [1, 2, 3].map(rk => lb.filter(x => x.rank === [...new Set(lb.map(y => y.rank))][rk - 1]));
  const pod = (list, n) => list.length ? `<div class="pod p${n}">${list.slice(0, 3).map(x => robotSVG(x.robot, { size: 70, mood: 'cheer' })).join('')}<div class="who">${list.map(x => esc(x.name)).join(', ')}<small>${list[0].total} điểm</small></div><div class="stand">${n}</div></div>` : '';
  center(`<div style="width:90vw;text-align:center;margin-top:8vh"><h1 style="font-size:3vw;text-shadow:0 0 30px rgba(255,210,63,.6)">LỄ TRAO GIẢI CODE CITY</h1>${CUP}
    <div class="podium">${pod(tiers[1], 2)}${pod(tiers[0], 1)}${pod(tiers[2], 3)}</div>
    <div class="titles-grid">${(r ? r.titles : []).map(t => `<div class="title-card"><h3>${esc(t.name)}</h3><p>${t.players.map(p => esc(p.name)).join(', ')}</p><small class="muted">${esc((TITLES[t.key] || {}).desc || '')}</small></div>`).join('')}</div></div>`);
}
async function ended() {
  city.focus(null); say(''); playMusic(null);
  const box = center(`<div class="h-panel" style="width:70vw;text-align:center"><h2 style="font-size:2.4vw">TỔNG KẾT HỘI THI</h2><div id="rep" class="muted">Đang tổng hợp báo cáo…</div></div>`);
  try { report = await api(`/api/sessions/${ph.sessionId}/report`); } catch { box.querySelector('#rep').textContent = 'Báo cáo chi tiết có trong trang giáo viên.'; return; }
  const o = report.overview;
  box.querySelector('#rep').innerHTML = `<div class="statline"><div class="stat"><b>${o.students}</b><span>kỹ sư tham gia</span></div><div class="stat"><b>${o.avg}</b><span>điểm trung bình / ${o.maxTotal}</span></div><div class="stat"><b>${o.top}</b><span>điểm cao nhất</span></div><div class="stat"><b>${o.completion}%</b><span>hoàn thành nhiệm vụ</span></div></div>
    <h3 style="margin-top:2vh;font-size:1.4vw;text-align:left">Bản đồ tri thức của lớp</h3><div class="dist">${report.groups.map(g => `<div class="row1"><span class="lb" style="width:18vw">${esc(g.name)}</span><div class="bar"><i style="width:${g.pct}%;background:${g.status === 'Nắm vững' ? '#38e08a' : g.status === 'Đạt yêu cầu' ? '#3de6ff' : '#ff9f43'}"></i></div><b style="width:10vw">${esc(g.status)}</b></div>`).join('')}</div>`;
}
function selfMode() { center(`<div class="h-panel cut"><h1>Luyện tập cá nhân</h1><p>Mỗi học sinh làm bài theo tốc độ riêng trên điện thoại.</p><div class="gathered" id="gathered"></div></div>`); }
