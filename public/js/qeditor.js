// Trình soạn câu hỏi 12 dạng của CODE CITY + xem trước giao diện học sinh (chấm thử ngay trên máy, không chạy mã)
import { $, $$, esc, api, toast, modal } from './common.js';
import { TYPES, TYPE_KEYS, LEVELS, GROUPS, normalizeQuestion, publicView, answerView, grade, ruleText } from './shared/city.mjs';
import { mountAnswer, stem, correctHtml, answerText, traceSim } from './qview.js';

const lines = (s) => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
const alts = (s) => String(s || '').split('|').map(x => x.trim()).filter(Boolean);
const TYPE_HINT = {
  single: 'Một đáp án đúng duy nhất.', multiple: 'Có thể có nhiều đáp án đúng; chấm từng phần hoặc chấm cả câu.', truefalse: 'Nhiều nhận định, mỗi nhận định Đúng/Sai.',
  fill: 'Một hoặc nhiều ô điền, chấp nhận đáp án tương đương.', short: 'Học sinh gõ câu trả lời ngắn.', match: 'Nối lệnh với chức năng (dạng mạch điện).',
  order: 'Sắp xếp khối lệnh thành chương trình đúng.', predict: 'Dự đoán kết quả hiển thị của đoạn chương trình.', fixbug: 'Chọn dòng lỗi và sửa trực tiếp.',
  image: 'Câu hỏi có hình ảnh minh họa.', situation: 'Tình huống thực tế trong thành phố thông minh.', classify: 'Xếp các mục vào đúng nhóm.',
};
export { TYPE_HINT };

// hộp thoại chọn dạng câu hỏi
export function pickType(onPick) {
  const m = modal(`<header><h2>Chọn dạng câu hỏi</h2><button class="icon-btn" data-close>Đóng</button></header><div class="type-grid">${TYPE_KEYS.map(k => `<button data-t="${k}">${esc(TYPES[k].name)}<small>${esc(TYPE_HINT[k])}</small></button>`).join('')}</div>`);
  m.el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { m.close(); onPick(b.dataset.t); });
}
function blank(type) {
  const base = { type, level: 1, points: 100, time_limit: 20, data: { text: '', code: '', explanation: '', groups: [], enabled: true, role: 'contest' } };
  const d = base.data;
  if (['single', 'image', 'situation'].includes(type)) { d.options = [{ text: '' }, { text: '' }, { text: '' }, { text: '' }]; d.correct = 0; }
  if (type === 'multiple') { d.options = [{ text: '' }, { text: '' }, { text: '' }, { text: '' }]; d.correct = []; d.scoring = 'partial'; }
  if (type === 'truefalse') { d.statements = [{ text: '', correct: true }, { text: '', correct: false }]; d.scoring = 'partial'; }
  if (type === 'fill') d.blanks = [{ label: 'Ô 1', accepted: [], kind: 'text', unit: '' }];
  if (type === 'short' || type === 'predict') d.accepted = [];
  if (type === 'match') { d.left = ['', '']; d.right = ['', '']; d.answer = [0, 1]; }
  if (type === 'order') d.items = ['', ''];
  if (type === 'fixbug') d.bugs = [];
  if (type === 'classify') { d.categories = ['', '']; d.items = [{ text: '', cat: 0 }]; }
  return base;
}

// ---------- trình soạn ----------
export function openEditor({ setId, question, onSaved, contestCount = 12 }) {
  const q = JSON.parse(JSON.stringify(question || blank('single')));
  const m = modal(`<header><h2>${question && question.id ? 'Sửa câu hỏi' : 'Thêm câu hỏi'}</h2><button class="icon-btn" data-close>Đóng</button></header><form id="qf" class="stack"></form>`, { wide: true });
  const f = m.el.querySelector('#qf');
  function draw() {
    const d = q.data; const T = q.type;
    f.innerHTML = `<div class="grid3">
      <div><label class="f">Dạng câu hỏi</label><select class="input" name="type">${TYPE_KEYS.map(k => `<option value="${k}" ${k === T ? 'selected' : ''}>${esc(TYPES[k].name)}</option>`).join('')}</select></div>
      <div><label class="f">Mức độ</label><select class="input" name="level">${[1, 2, 3, 4].map(l => `<option value="${l}" ${+q.level === l ? 'selected' : ''}>${LEVELS[l].name} (${LEVELS[l].points})</option>`).join('')}</select></div>
      <div class="grid2"><div><label class="f">Điểm</label><input class="input" name="points" type="number" min="0" max="5000" value="${q.points}"></div><div><label class="f">Thời gian (giây)</label><input class="input" name="time_limit" type="number" min="5" max="600" value="${q.time_limit}"></div></div></div>
    <div><label class="f">Nội dung câu hỏi</label><textarea class="input" name="text" rows="2">${esc(d.text)}</textarea></div>
    ${T === 'situation' ? `<div><label class="f">Tình huống</label><textarea class="input" name="scenario" rows="2">${esc(d.scenario || '')}</textarea></div>` : ''}
    <div><label class="f">Đoạn mã ${T === 'fixbug' ? '(chương trình có lỗi – bắt buộc)' : T === 'predict' ? '(bắt buộc)' : '(không bắt buộc)'}</label><textarea class="input mono" name="code" rows="${d.code ? Math.min(10, d.code.split('\n').length + 1) : 2}" spellcheck="false">${esc(d.code)}</textarea></div>
    <div class="row"><label class="f" style="margin:0">Hình ảnh / video ${T === 'image' ? '(bắt buộc)' : ''}</label>${d.media ? `<span class="tag">${esc(d.media.url)}</span><button type="button" class="icon-btn danger" id="rmMedia">Gỡ</button>` : ''}<input type="file" id="mFile" accept="image/*,video/*"></div>
    <div id="typeBox" class="panel stack"></div>
    <div><label class="f">Giải thích đáp án (hiện sau khi công bố)</label><textarea class="input" name="explanation" rows="2">${esc(d.explanation)}</textarea></div>
    <div><label class="f">Mô phỏng chạy từng dòng (mỗi dòng: "Dòng 3: …"; hiện khi công bố, cần có đoạn mã)</label><textarea class="input mono" name="trace" rows="2">${esc((d.trace || []).join('\n'))}</textarea></div>
    <div><label class="f">Nhóm kiến thức</label><div class="row">${Object.entries(GROUPS).map(([k, n]) => `<label class="check"><input type="checkbox" name="g_${k}" ${d.groups.includes(k) ? 'checked' : ''}> ${esc(n)}</label>`).join('')}</div></div>
    <div class="row"><label class="check"><input type="checkbox" name="enabled" ${d.enabled !== false ? 'checked' : ''}> Bật câu hỏi</label>
      <label class="check"><input type="checkbox" name="shuffle" ${d.shuffle !== false ? 'checked' : ''}> Đảo thứ tự phương án (tắt khi phương án phụ thuộc thứ tự)</label>
      <label class="check">Vai trò <select class="input" name="role" style="width:auto"><option value="contest">Câu thi</option><option value="practice" ${d.role === 'practice' ? 'selected' : ''}>Câu luyện tập tương tự</option></select></label>
      <label class="check ${d.role === 'practice' ? '' : 'hidden'}" id="simLbl">cho câu số <input class="input" name="similarTo" type="number" min="1" max="${contestCount}" value="${d.similarTo || 1}" style="width:80px"></label></div>
    <div class="rule" id="ruleBox"></div>
    <div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost" id="pv">Xem trước giao diện học sinh</button><button class="btn green">Lưu câu hỏi</button></div>`;
    typeFields();
    f.type.onchange = () => { collect(); const nq = blank(f.type.value); nq.level = q.level; nq.points = q.points; nq.time_limit = q.time_limit; nq.data.text = q.data.text; nq.data.code = q.data.code; nq.data.explanation = q.data.explanation; nq.data.groups = q.data.groups; Object.assign(q, nq); draw(); };
    f.level.onchange = () => { f.points.value = LEVELS[f.level.value].points; updRule(); };
    f.role.onchange = () => $('#simLbl').classList.toggle('hidden', f.role.value !== 'practice');
    f.oninput = updRule;
    if ($('#rmMedia')) $('#rmMedia').onclick = () => { collect(); delete q.data.media; draw(); };
    $('#mFile').onchange = async (e) => { const file = e.target.files[0]; if (!file) return; const fd = new FormData(); fd.append('file', file); try { const r = await api('/api/upload', { method: 'POST', body: fd }); collect(); q.data.media = { type: r.type, url: r.url }; draw(); toast('Đã tải lên', 'ok'); } catch (err) { toast(err.message, 'err'); } };
    $('#pv').onclick = () => { try { preview(normalizeQuestion(collect())); } catch (err) { toast(err.message, 'err'); } };
    updRule();
  }
  function updRule() { try { $('#ruleBox').textContent = 'Cách chấm hiển thị cho học sinh: ' + ruleText(normalizeQuestion(collect())); } catch (e) { $('#ruleBox').textContent = 'Chưa đủ thông tin: ' + e.message; } }
  function typeFields() {
    const d = q.data, T = q.type, box = $('#typeBox');
    if (['single', 'image', 'situation', 'multiple'].includes(T)) {
      const multi = T === 'multiple';
      box.innerHTML = `<b>Phương án ${multi ? '(đánh dấu tất cả đáp án đúng)' : '(chọn đáp án đúng)'}</b>${d.options.map((o, i) => `<div class="row"><input type="${multi ? 'checkbox' : 'radio'}" name="cor" value="${i}" ${multi ? (d.correct.includes(i) ? 'checked' : '') : (d.correct === i ? 'checked' : '')}><b>${String.fromCharCode(65 + i)}</b><input class="input grow" data-o="${i}" value="${esc(o.text)}" placeholder="Phương án"><input class="input grow" data-h="${i}" value="${esc(o.hint || '')}" placeholder="Lỗi sai/hiểu nhầm nếu chọn (không bắt buộc)"><button type="button" class="icon-btn danger" data-rm="${i}">Xóa</button></div>`).join('')}
        <div class="row"><button type="button" class="btn sm ghost" id="addO">+ Thêm phương án</button>${multi ? `<label class="check">Cách chấm <select class="input" name="scoring" style="width:auto"><option value="partial">Từng phần</option><option value="all" ${d.scoring === 'all' ? 'selected' : ''}>Đúng đủ mới có điểm</option></select></label>` : ''}</div>`;
      $('#addO').onclick = () => { collect(); d.options.push({ text: '' }); draw(); };
      box.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { collect(); const i = +b.dataset.rm; d.options.splice(i, 1); if (multi) d.correct = d.correct.filter(x => x !== i).map(x => (x > i ? x - 1 : x)); else if (d.correct >= d.options.length) d.correct = 0; draw(); });
    } else if (T === 'truefalse') {
      box.innerHTML = `<b>Các nhận định</b>${d.statements.map((s, i) => `<div class="row"><b>${String.fromCharCode(97 + i)})</b><input class="input grow" data-s="${i}" value="${esc(s.text)}"><select class="input" data-sv="${i}" style="width:auto"><option value="1">Đúng</option><option value="0" ${s.correct ? '' : 'selected'}>Sai</option></select><input class="input" data-sh="${i}" value="${esc(s.hint || '')}" placeholder="Hiểu nhầm thường gặp"><button type="button" class="icon-btn danger" data-rm="${i}">Xóa</button></div>`).join('')}
        <div class="row"><button type="button" class="btn sm ghost" id="addS">+ Thêm nhận định</button><label class="check">Cách chấm <select class="input" name="scoring" style="width:auto"><option value="partial">Mỗi nhận định một phần điểm</option><option value="all" ${d.scoring === 'all' ? 'selected' : ''}>Đúng tất cả mới có điểm</option></select></label></div>`;
      $('#addS').onclick = () => { collect(); d.statements.push({ text: '', correct: true }); draw(); };
      box.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { collect(); d.statements.splice(+b.dataset.rm, 1); draw(); });
    } else if (T === 'fill') {
      box.innerHTML = `<b>Các ô điền</b><p class="muted small">Đáp án tương đương ngăn cách bằng dấu |, ví dụ: <code>3.8 | 3,8</code></p>${d.blanks.map((b, i) => `<div class="row"><input class="input" data-bl="${i}" value="${esc(b.label)}" placeholder="Nhãn ô" style="max-width:200px"><input class="input grow mono" data-ba="${i}" value="${esc((b.accepted || []).join(' | '))}" placeholder="Đáp án chấp nhận"><select class="input" data-bk="${i}" style="width:auto">${[['text', 'Chữ'], ['number', 'Số'], ['code', 'Biểu thức/mã']].map(([v, n]) => `<option value="${v}" ${b.kind === v ? 'selected' : ''}>${n}</option>`).join('')}</select><input class="input" data-bu="${i}" value="${esc(b.unit || '')}" placeholder="Đơn vị" style="width:90px"><button type="button" class="icon-btn danger" data-rm="${i}">Xóa</button></div>`).join('')}
        <div class="row"><button type="button" class="btn sm ghost" id="addB">+ Thêm ô</button><label class="check">Cách chấm <select class="input" name="scoring" style="width:auto"><option value="partial">Mỗi ô một phần điểm</option><option value="all" ${d.scoring === 'all' ? 'selected' : ''}>Đúng tất cả mới có điểm</option></select></label></div>`;
      $('#addB').onclick = () => { collect(); d.blanks.push({ label: `Ô ${d.blanks.length + 1}`, accepted: [], kind: 'text', unit: '' }); draw(); };
      box.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { collect(); d.blanks.splice(+b.dataset.rm, 1); draw(); });
    } else if (T === 'short' || T === 'predict') {
      box.innerHTML = `<div><label class="f">Đáp án được chấp nhận (mỗi dòng một đáp án tương đương)</label><textarea class="input mono" name="accepted" rows="3">${esc((d.accepted || []).join('\n'))}</textarea></div>
        ${T === 'predict' ? `<div><label class="f">Dữ liệu người dùng nhập (nếu có)</label><input class="input mono" name="inputs" value="${esc(d.inputs || '')}"></div>` : `<label class="check">Kiểu so sánh <select class="input" name="kind" style="width:auto"><option value="text">Chữ (không phân biệt hoa thường)</option><option value="number" ${d.kind === 'number' ? 'selected' : ''}>Số (chấp nhận dấu phẩy)</option><option value="code" ${d.kind === 'code' ? 'selected' : ''}>Mã lệnh (bỏ qua khoảng trắng)</option></select></label>`}
        <div><label class="f">Câu trả lời sai thường gặp (mỗi dòng: câu trả lời sai => hiểu nhầm)</label><textarea class="input" name="wrong" rows="2">${esc((d.wrong || []).map(w => `${w.answer} => ${w.hint}`).join('\n'))}</textarea></div>`;
    } else if (T === 'match') {
      box.innerHTML = `<b>Các cặp ghép (bên phải sẽ được đảo thứ tự cho học sinh)</b>${d.left.map((l, i) => `<div class="row"><input class="input grow mono" data-ml="${i}" value="${esc(l)}" placeholder="Lệnh / khái niệm"><span>→</span><input class="input grow" data-mr="${i}" value="${esc(d.right[d.answer[i]] || '')}" placeholder="Chức năng tương ứng"><button type="button" class="icon-btn danger" data-rm="${i}">Xóa</button></div>`).join('')}
        <div class="row"><button type="button" class="btn sm ghost" id="addM">+ Thêm cặp</button><label class="check">Cách chấm <select class="input" name="scoring" style="width:auto"><option value="partial">Mỗi cặp một phần điểm</option><option value="all" ${d.scoring === 'all' ? 'selected' : ''}>Đúng tất cả mới có điểm</option></select></label></div>`;
      $('#addM').onclick = () => { collect(); d.left.push(''); d.right.push(''); d.answer.push(d.right.length - 1); draw(); };
      box.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { collect(); const i = +b.dataset.rm; const pairs = d.left.map((l, k) => [l, d.right[d.answer[k]]]).filter((_, k) => k !== i); d.left = pairs.map(p => p[0]); d.right = pairs.map(p => p[1]); d.answer = pairs.map((_, k) => k); draw(); });
    } else if (T === 'order') {
      box.innerHTML = `<div><label class="f">Các khối lệnh theo ĐÚNG thứ tự (mỗi dòng một khối; học sinh nhận thứ tự đã đảo)</label><textarea class="input mono" name="items" rows="5">${esc(d.items.join('\n'))}</textarea></div>
        <label class="check">Cách chấm <select class="input" name="scoring" style="width:auto"><option value="all">Đúng toàn bộ thứ tự</option><option value="position" ${d.scoring === 'position' ? 'selected' : ''}>Từng vị trí đúng</option></select></label>`;
    } else if (T === 'fixbug') {
      const n = (d.code || '').split('\n');
      box.innerHTML = `<b>Các dòng lỗi và cách sửa</b><p class="muted small">Máy chủ chỉ so sánh văn bản (bỏ qua khoảng trắng, thống nhất dấu nháy), không chạy mã của học sinh. Ghi các cách sửa tương đương cách nhau bằng dấu |.</p>
        ${(d.bugs || []).map((b, i) => `<div class="row"><select class="input" data-fl="${i}" style="width:auto">${n.map((l, k) => `<option value="${k}" ${b.line === k ? 'selected' : ''}>Dòng ${k + 1}: ${esc(l.slice(0, 40))}</option>`).join('')}</select><input class="input grow mono" data-fa="${i}" value="${esc((b.accepted || []).join(' | '))}" placeholder="Dòng đúng"><input class="input" data-fh="${i}" value="${esc(b.hint || '')}" placeholder="Lỗi là gì"><button type="button" class="icon-btn danger" data-rm="${i}">Xóa</button></div>`).join('')}
        <button type="button" class="btn sm ghost" id="addF">+ Thêm dòng lỗi</button>`;
      $('#addF').onclick = () => { collect(); d.bugs.push({ line: 0, accepted: [], hint: '' }); draw(); };
      box.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { collect(); d.bugs.splice(+b.dataset.rm, 1); draw(); });
    } else if (T === 'classify') {
      box.innerHTML = `<div><label class="f">Các nhóm (mỗi dòng một nhóm)</label><textarea class="input" name="categories" rows="2">${esc(d.categories.join('\n'))}</textarea></div><b>Các mục</b>
        ${d.items.map((it, i) => `<div class="row"><input class="input grow" data-it="${i}" value="${esc(it.text)}"><select class="input" data-ic="${i}" style="width:auto">${d.categories.map((c, k) => `<option value="${k}" ${it.cat === k ? 'selected' : ''}>${esc(c || 'Nhóm ' + (k + 1))}</option>`).join('')}</select><button type="button" class="icon-btn danger" data-rm="${i}">Xóa</button></div>`).join('')}
        <div class="row"><button type="button" class="btn sm ghost" id="addI">+ Thêm mục</button><label class="check">Cách chấm <select class="input" name="scoring" style="width:auto"><option value="partial">Mỗi mục một phần điểm</option><option value="all" ${d.scoring === 'all' ? 'selected' : ''}>Đúng tất cả mới có điểm</option></select></label></div>`;
      f.categories.onchange = () => { collect(); draw(); };
      $('#addI').onclick = () => { collect(); d.items.push({ text: '', cat: 0 }); draw(); };
      box.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { collect(); d.items.splice(+b.dataset.rm, 1); draw(); });
    }
  }
  function collect() {
    const d = q.data, T = q.type, v = (n) => (f[n] ? f[n].value : undefined);
    q.level = +v('level'); q.points = +v('points'); q.time_limit = +v('time_limit');
    d.text = v('text'); d.code = v('code'); d.explanation = v('explanation'); if (f.scenario) d.scenario = v('scenario');
    d.trace = lines(v('trace')); d.groups = Object.keys(GROUPS).filter(k => f['g_' + k] && f['g_' + k].checked);
    d.enabled = f.enabled.checked; if (!f.shuffle.checked) d.shuffle = false; else delete d.shuffle;
    d.role = v('role'); d.similarTo = d.role === 'practice' ? +v('similarTo') : null;
    if (f.scoring) d.scoring = v('scoring');
    const box = $('#typeBox');
    if (['single', 'image', 'situation', 'multiple'].includes(T)) {
      d.options = d.options.map((o, i) => ({ text: box.querySelector(`[data-o="${i}"]`).value, ...(box.querySelector(`[data-h="${i}"]`).value.trim() ? { hint: box.querySelector(`[data-h="${i}"]`).value.trim() } : {}) }));
      const cs = $$('[name=cor]', box).filter(x => x.checked).map(x => +x.value); d.correct = T === 'multiple' ? cs : (cs[0] ?? -1);
    }
    if (T === 'truefalse') d.statements = d.statements.map((s, i) => ({ text: box.querySelector(`[data-s="${i}"]`).value, correct: box.querySelector(`[data-sv="${i}"]`).value === '1', ...(box.querySelector(`[data-sh="${i}"]`).value.trim() ? { hint: box.querySelector(`[data-sh="${i}"]`).value.trim() } : {}) }));
    if (T === 'fill') d.blanks = d.blanks.map((b, i) => ({ ...b, label: box.querySelector(`[data-bl="${i}"]`).value, accepted: alts(box.querySelector(`[data-ba="${i}"]`).value), kind: box.querySelector(`[data-bk="${i}"]`).value, unit: box.querySelector(`[data-bu="${i}"]`).value }));
    if (T === 'short' || T === 'predict') { d.accepted = lines(v('accepted')); d.wrong = lines(v('wrong')).map(l => { const [a, ...h] = l.split('=>'); return { answer: a.trim(), hint: h.join('=>').trim() }; }).filter(w => w.answer && w.hint); if (T === 'predict') d.inputs = v('inputs'); else d.kind = v('kind'); }
    if (T === 'match') { const L2 = d.left.map((_, i) => box.querySelector(`[data-ml="${i}"]`).value); const R2 = d.left.map((_, i) => box.querySelector(`[data-mr="${i}"]`).value); d.left = L2; d.right = R2; d.answer = L2.map((_, i) => i); }
    if (T === 'order') d.items = lines(v('items'));
    if (T === 'fixbug') d.bugs = (d.bugs || []).map((b, i) => ({ line: +box.querySelector(`[data-fl="${i}"]`).value, accepted: alts(box.querySelector(`[data-fa="${i}"]`).value), hint: box.querySelector(`[data-fh="${i}"]`).value }));
    if (T === 'classify') { d.categories = lines(v('categories')); d.items = d.items.map((it, i) => ({ text: box.querySelector(`[data-it="${i}"]`).value, cat: +(box.querySelector(`[data-ic="${i}"]`) || { value: 0 }).value })); }
    return q;
  }
  f.onsubmit = async (e) => {
    e.preventDefault();
    let nq; try { nq = normalizeQuestion(collect()); } catch (err) { return toast(err.message, 'err'); }
    try { const saved = question && question.id ? await api(`/api/questions/${question.id}`, { method: 'PUT', body: nq }) : await api(`/api/sets/${setId}/questions`, { method: 'POST', body: nq }); toast('Đã lưu câu hỏi', 'ok'); m.close(); onSaved && onSaved(saved); }
    catch (err) { toast(err.message, 'err'); }
  };
  draw();
}

// ---------- xem trước giao diện học sinh (chấm thử trên máy) ----------
export function preview(q) {
  const v = { ...publicView(q, Math.floor(Math.random() * 1e6)), n: 1 };
  const m = modal(`<header><h2>Xem trước – giao diện học sinh</h2><button class="icon-btn" data-close>Đóng</button></header>
    <div style="max-width:520px;margin:0 auto" class="player"><div class="q-head"><b>Câu 1</b><span class="tag">Tối đa ${q.points} điểm</span><span class="timer">${q.time_limit}s</span></div><div class="rule">${esc(v.rule)}</div>
    <div class="panel stack">${stem(v)}<div id="pvAns"></div></div><div class="row" style="justify-content:center;margin-top:10px"><button class="btn green" id="pvGo">Xác nhận câu trả lời (chấm thử)</button></div><div id="pvRes"></div></div>`, { wide: true });
  const a = mountAnswer(m.el.querySelector('#pvAns'), v, {});
  m.el.querySelector('#pvGo').onclick = () => {
    const g = grade(q, a.get()); const A = answerView(q);
    m.el.querySelector('#pvRes').innerHTML = `<div class="panel stack result-card" style="margin-top:10px"><div class="pts">+${Math.round(g.points * 10) / 10}</div><div class="cmp"><div class="box"><h4>Câu trả lời</h4>${answerText(v, a.get())}</div><div class="box ok"><h4>Đáp án đúng</h4>${correctHtml(v, A)}</div></div>${A.explanation ? `<div class="explain">${esc(A.explanation)}</div>` : ''}${g.wrong.length ? `<div class="explain"><b>Gợi ý lỗi sai:</b> ${g.wrong.map(esc).join('<br>')}</div>` : ''}<div id="pvTr"></div></div>`;
    if (A.trace) traceSim(m.el.querySelector('#pvTr'), A.code, A.trace);
  };
}
