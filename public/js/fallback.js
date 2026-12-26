// Trình chiếu dự phòng: dùng bộ câu hỏi đã lưu trên máy giáo viên khi mở màn chiếu (không cần mạng).
// Học sinh trả lời trực tiếp; dữ liệu của học sinh đã tham gia vẫn nằm nguyên trên máy chủ khi mạng có lại.
import { $, esc } from './common.js';
import { publicView, answerView } from './shared/city.mjs';
import { projectHtml, correctHtml, traceSim } from './qview.js';
const data = JSON.parse(localStorage.getItem('cc_fallback') || 'null');
let i = Math.max(0, (+new URLSearchParams(location.search).get('q') || 1) - 1), shown = false, stop = null;
function render() {
  if (stop) { stop(); stop = null; }
  if (!data || !data.questions.length) { $('#main').innerHTML = '<div class="h-panel" style="margin:auto;text-align:center"><h2>Chưa có bộ câu hỏi dự phòng trên máy này</h2><p>Hãy mở màn chiếu của một phòng chơi khi còn mạng – bộ câu hỏi sẽ được lưu sẵn để dùng khi mất mạng.</p></div>'; return; }
  $('#ttl').textContent = data.title; i = Math.min(i, data.questions.length - 1);
  const Q = data.questions[i]; const v = publicView(Q, 0); const A = answerView(Q);
  $('#num').textContent = `Câu ${i + 1}/${data.questions.length} · ${Q.points} điểm`;
  $('#main').innerHTML = `<div class="h-panel h-q">${projectHtml(v)}${shown ? `<div class="answer-box" style="margin-top:2vh"><h3>ĐÁP ÁN ĐÚNG</h3>${correctHtml(v, A)}</div>${A.explanation ? `<div class="explain explain-h"><b>Giải thích:</b> ${esc(A.explanation)}</div>` : ''}<div id="tr"></div>` : ''}</div>`;
  if (shown && A.trace) stop = traceSim($('#tr'), A.code, A.trace, { speed: 1500 });
  $('#show').textContent = shown ? 'Ẩn đáp án' : 'Hiện đáp án';
}
$('#prev').onclick = () => { i = Math.max(0, i - 1); shown = false; render(); };
$('#next').onclick = () => { i++; shown = false; render(); };
$('#show').onclick = () => { shown = !shown; render(); };
$('#full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
document.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') $('#next').click(); if (e.key === 'ArrowLeft') $('#prev').click(); if (e.key === ' ') { e.preventDefault(); $('#show').click(); } });
render();
