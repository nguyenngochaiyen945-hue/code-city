// Hiển thị & trả lời 12 dạng câu hỏi CODE CITY (dùng cho điện thoại học sinh, xem trước của giáo viên, màn chiếu và chế độ dự phòng)
import { esc, rich } from './common.js';

export const L = (i) => String.fromCharCode(65 + i);
// tô màu cú pháp Python đơn giản (chỉ hiển thị, không bao giờ chạy mã)
const KW = /\b(def|return|if|elif|else|for|while|in|and|or|not|import|from|as|True|False|None|print|input|int|float|str|bool|len|range)\b/g;
export function hl(code) {
  return String(code ?? '').split('\n').map(line => {
    let out = ''; let i = 0; const s = line;
    while (i < s.length) {
      const c = s[i];
      if (c === '#') { out += `<span class="c-cm">${esc(s.slice(i))}</span>`; break; }
      if (c === '"' || c === "'") { let j = i + 1; while (j < s.length && s[j] !== c) j++; out += `<span class="c-str">${esc(s.slice(i, j + 1))}</span>`; i = j + 1; continue; }
      let j = i; while (j < s.length && !['#', '"', "'"].includes(s[j])) j++;
      out += esc(s.slice(i, j)).replace(KW, (m) => (['print', 'input', 'int', 'float', 'str', 'bool', 'len', 'range'].includes(m) ? `<span class="c-fn">${m}</span>` : `<span class="c-kw">${m}</span>`)).replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="c-num">$1</span>');
      i = j;
    }
    return out;
  }).join('\n');
}
export function codeBlock(code, { numbers = true, mark = [] } = {}) {
  if (!code) return '';
  const lines = hl(code).split('\n');
  return `<pre class="code">${lines.map((l, i) => `<span class="ln${mark.includes(i) ? ' mark' : ''}">${numbers ? `<b>${i + 1}</b>` : ''}${l || ' '}</span>`).join('')}</pre>`;
}
export function stem(q, { big = false } = {}) {
  return `<div class="q-stem ${big ? 'big' : ''}"><div class="rich">${rich(q.text)}</div>${q.scenario ? `<div class="scenario">${rich(q.scenario)}</div>` : ''}${q.media && q.media.url ? `<div class="qmedia">${q.media.type === 'video' ? `<video controls playsinline src="${esc(q.media.url)}"></video>` : `<img src="${esc(q.media.url)}" alt="Hình minh họa câu hỏi">`}</div>` : ''}${q.type !== 'fixbug' && q.code ? codeBlock(q.code) : ''}</div>`;
}

// ---------------- Khu vực trả lời tương tác ----------------
export function mountAnswer(el, q, { onChange = () => {}, initial = null } = {}) {
  let ans = initial ? JSON.parse(JSON.stringify(initial)) : {};
  const fire = () => onChange(api.complete());
  const api = { get: () => JSON.parse(JSON.stringify(ans)), complete: () => complete(q, ans), lock() { el.classList.add('locked'); el.querySelectorAll('button,input,textarea').forEach(b => { b.disabled = true; }); } };
  const T = q.type;
  if (['single', 'image', 'situation'].includes(T)) {
    el.innerHTML = `<div class="opts">${q.options.map((o, k) => `<button type="button" class="opt" data-i="${o.i}"><span class="key">${L(k)}</span><span class="rich">${rich(o.text, { inline: true })}</span></button>`).join('')}</div>`;
    const paint = () => el.querySelectorAll('.opt').forEach(b => b.classList.toggle('sel', +b.dataset.i === ans.choice));
    el.querySelectorAll('.opt').forEach(b => b.onclick = () => { ans = { choice: +b.dataset.i }; paint(); fire(); }); paint();
  } else if (T === 'multiple') {
    ans.choices = ans.choices || [];
    el.innerHTML = `<p class="hint-line">Chọn tất cả phương án đúng rồi bấm xác nhận.</p><div class="opts">${q.options.map((o, k) => `<button type="button" class="opt check" data-i="${o.i}"><span class="key box"></span><span class="key">${L(k)}</span><span class="rich">${rich(o.text, { inline: true })}</span></button>`).join('')}</div>`;
    const paint = () => el.querySelectorAll('.opt').forEach(b => b.classList.toggle('sel', ans.choices.includes(+b.dataset.i)));
    el.querySelectorAll('.opt').forEach(b => b.onclick = () => { const i = +b.dataset.i; ans.choices = ans.choices.includes(i) ? ans.choices.filter(x => x !== i) : [...ans.choices, i]; paint(); fire(); }); paint();
  } else if (T === 'truefalse') {
    ans.values = ans.values || q.statements.map(() => null);
    el.innerHTML = q.statements.map((s, k) => `<div class="stmt-card" data-k="${k}"><div class="t"><b>${String.fromCharCode(97 + k)})</b> ${rich(s.text, { inline: true })}</div><div class="tf2"><button type="button" class="tfb t" data-v="1">ĐÚNG</button><button type="button" class="tfb f" data-v="0">SAI</button></div></div>`).join('');
    const paint = () => el.querySelectorAll('.stmt-card').forEach(c => { const v = ans.values[+c.dataset.k]; c.querySelectorAll('.tfb').forEach(b => b.classList.toggle('on', v === (b.dataset.v === '1'))); c.classList.toggle('done', v !== null && v !== undefined); });
    el.querySelectorAll('.tfb').forEach(b => b.onclick = () => { const k = +b.closest('.stmt-card').dataset.k; ans.values[k] = b.dataset.v === '1'; paint(); fire(); }); paint();
  } else if (T === 'fill') {
    ans.values = ans.values || q.blanks.map(() => '');
    el.innerHTML = q.blanks.map((b, k) => `<label class="fill-row"><span class="lbl">${esc(b.label)}</span><span class="fill-in"><input class="input mono" data-k="${k}" autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="${b.kind === 'number' ? 'decimal' : 'text'}" value="${esc(ans.values[k] || '')}" placeholder="Nhập câu trả lời">${b.unit ? `<span class="unit">${esc(b.unit)}</span>` : ''}</span></label>`).join('');
    el.querySelectorAll('input').forEach(i => i.oninput = () => { ans.values[+i.dataset.k] = i.value.normalize('NFC'); fire(); });
  } else if (T === 'short' || T === 'predict') {
    el.innerHTML = `<div class="shell"><div class="shell-bar"><i></i><i></i><i></i><span>Python Shell</span></div>${T === 'predict' && q.inputs ? `<div class="shell-line muted"># Dữ liệu nhập: ${esc(q.inputs)}</div>` : ''}<div class="shell-line muted">${T === 'predict' ? '# Kết quả hiển thị trên màn hình:' : '# Nhập câu trả lời của em:'}</div><label class="shell-in"><span class="pr">&gt;&gt;&gt;</span><textarea rows="2" class="mono" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="gõ kết quả tại đây">${esc(ans.text || '')}</textarea></label></div>`;
    const ta = el.querySelector('textarea'); ta.oninput = () => { ans = { text: ta.value.normalize('NFC') }; fire(); };
  } else if (T === 'match') mountMatch(el, q, ans, fire, (a) => { ans = a; });
  else if (T === 'order') mountOrder(el, q, ans, fire, (a) => { ans = a; });
  else if (T === 'fixbug') mountFix(el, q, ans, fire, (a) => { ans = a; });
  else if (T === 'classify') {
    ans.map = ans.map || {};
    el.innerHTML = `<p class="hint-line">Chạm vào nhóm phù hợp cho từng mục.</p>${q.items.map(it => `<div class="cls-row" data-i="${it.i}"><div class="t">${rich(it.text, { inline: true })}</div><div class="cls-btns">${q.categories.map(c => `<button type="button" class="chipbtn" data-c="${c.i}">${esc(c.text)}</button>`).join('')}</div></div>`).join('')}`;
    const paint = () => el.querySelectorAll('.cls-row').forEach(r => r.querySelectorAll('.chipbtn').forEach(b => b.classList.toggle('on', ans.map[r.dataset.i] === +b.dataset.c)));
    el.querySelectorAll('.chipbtn').forEach(b => b.onclick = () => { ans.map[b.closest('.cls-row').dataset.i] = +b.dataset.c; paint(); fire(); }); paint();
  }
  return api;
}
export function complete(q, a) {
  switch (q.type) {
    case 'single': case 'image': case 'situation': return Number.isInteger(a.choice);
    case 'multiple': return (a.choices || []).length > 0;
    case 'truefalse': return (a.values || []).every(v => v === true || v === false);
    case 'fill': return (a.values || []).every(v => String(v || '').trim());
    case 'short': case 'predict': return !!String(a.text || '').trim();
    case 'match': return Object.keys(a.map || {}).length === q.left.length;
    case 'order': return (a.order || []).length === q.items.length;
    case 'fixbug': return Object.keys(a.edits || {}).length >= 1;
    case 'classify': return Object.keys(a.map || {}).length === q.items.length;
  }
  return false;
}
// mạch ghép nối: chạm cổng trái rồi cổng phải (hoặc kéo dây), có hoàn tác và làm lại
function mountMatch(el, q, ans, fire, setAns) {
  ans.map = ans.map || {}; const hist = []; let active = null;
  el.innerHTML = `<p class="hint-line">Chạm một lệnh bên trái rồi chạm chức năng bên phải để nối dây (hoặc kéo dây).</p><div class="circuit"><svg class="wires"></svg><div class="col l">${q.left.map(o => `<button type="button" class="node l" data-i="${o.i}"><span class="rich">${rich(o.text, { inline: true })}</span><i class="port"></i></button>`).join('')}</div><div class="col r">${q.right.map(o => `<button type="button" class="node r" data-i="${o.i}"><i class="port"></i><span class="rich">${rich(o.text, { inline: true })}</span></button>`).join('')}</div></div><div class="row center-row"><button type="button" class="btn sm ghost" data-a="undo">Hoàn tác</button><button type="button" class="btn sm ghost" data-a="reset">Làm lại</button></div>`;
  const svg = el.querySelector('.wires'), box = el.querySelector('.circuit'); const COLORS = ['#3de6ff', '#ffd23f', '#ff5fa8', '#7cf8d0', '#b9a8ff', '#ff9f43', '#4fb6ff', '#38e08a'];
  const link = (l, r) => { hist.push(JSON.stringify(ans.map)); for (const k of Object.keys(ans.map)) if (ans.map[k] === r) delete ans.map[k]; ans.map[l] = r; setAns(ans); paint(); fire(); };
  function paint() {
    const B = box.getBoundingClientRect(); let s = '';
    const lefts = [...el.querySelectorAll('.node.l')], rights = [...el.querySelectorAll('.node.r')];
    lefts.forEach((n, k) => { const li = +n.dataset.i; const r = ans.map[li]; n.classList.toggle('active', active === li); n.style.setProperty('--wc', r !== undefined ? COLORS[k % COLORS.length] : '');
      n.classList.toggle('linked', r !== undefined);
      if (r !== undefined) { const rn = rights.find(x => +x.dataset.i === r); if (!rn) return; rn.style.setProperty('--wc', COLORS[k % COLORS.length]); const a = n.querySelector('.port').getBoundingClientRect(), b = rn.querySelector('.port').getBoundingClientRect(); const x1 = a.left + a.width / 2 - B.left, y1 = a.top + a.height / 2 - B.top, x2 = b.left + b.width / 2 - B.left, y2 = b.top + b.height / 2 - B.top; const mx = (x1 + x2) / 2;
        s += `<path d="M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}" stroke="${COLORS[k % COLORS.length]}" stroke-width="4" fill="none" stroke-linecap="round" class="wire"/>`; } });
    rights.forEach(rn => { const used = Object.values(ans.map).includes(+rn.dataset.i); rn.classList.toggle('linked', used); if (!used) rn.style.removeProperty('--wc'); });
    if (drag) s += `<path d="M${drag.x1} ${drag.y1} L${drag.x2} ${drag.y2}" stroke="#fff" stroke-dasharray="6 5" stroke-width="3" fill="none"/>`;
    svg.setAttribute('width', B.width); svg.setAttribute('height', B.height); svg.innerHTML = s;
  }
  let drag = null;
  el.querySelectorAll('.node.l').forEach(n => {
    n.onclick = () => { const i = +n.dataset.i; active = active === i ? null : i; paint(); };
    n.onpointerdown = (e) => { const B = box.getBoundingClientRect(); const p = n.querySelector('.port').getBoundingClientRect(); drag = { i: +n.dataset.i, x1: p.left + p.width / 2 - B.left, y1: p.top + p.height / 2 - B.top, x2: e.clientX - B.left, y2: e.clientY - B.top, moved: false, sx: e.clientX, sy: e.clientY }; n.setPointerCapture(e.pointerId); };
    n.onpointermove = (e) => { if (!drag) return; const B = box.getBoundingClientRect(); drag.x2 = e.clientX - B.left; drag.y2 = e.clientY - B.top; if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 12) drag.moved = true; if (drag.moved) paint(); };
    n.onpointerup = (e) => { if (!drag) return; const d = drag; drag = null; if (d.moved) { const t = document.elementFromPoint(e.clientX, e.clientY); const r = t && t.closest('.node.r'); if (r) { active = null; link(d.i, +r.dataset.i); } else paint(); n.onclick = (ev) => { ev.preventDefault(); n.onclick = () => { const i = +n.dataset.i; active = active === i ? null : i; paint(); }; }; } };
  });
  el.querySelectorAll('.node.r').forEach(n => n.onclick = () => { if (active === null) return; const l = active; active = null; link(l, +n.dataset.i); });
  el.querySelector('[data-a=undo]').onclick = () => { if (!hist.length) return; ans.map = JSON.parse(hist.pop()); setAns(ans); paint(); fire(); };
  el.querySelector('[data-a=reset]').onclick = () => { hist.push(JSON.stringify(ans.map)); ans.map = {}; active = null; setAns(ans); paint(); fire(); };
  requestAnimationFrame(paint); addEventListener('resize', paint);
}
// sắp xếp khối lệnh: kéo thả hoặc nút lên/xuống
function mountOrder(el, q, ans, fire, setAns) {
  ans.order = ans.order && ans.order.length === q.items.length ? ans.order : q.items.map(it => it.i); setAns(ans);
  const text = Object.fromEntries(q.items.map(it => [it.i, it.text]));
  el.innerHTML = `<p class="hint-line">Kéo khối lệnh hoặc dùng nút mũi tên để sắp xếp thành chương trình đúng.</p><ol class="blocks"></ol>`;
  const ol = el.querySelector('.blocks');
  const paint = () => { ol.innerHTML = ans.order.map((i, k) => `<li class="blk" data-i="${i}"><span class="num">${k + 1}</span><code class="mono">${hl(text[i])}</code><span class="mv"><button type="button" class="icon-btn" data-d="-1" aria-label="Lên">&#9650;</button><button type="button" class="icon-btn" data-d="1" aria-label="Xuống">&#9660;</button></span></li>`).join('');
    ol.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { const li = b.closest('.blk'); const k = ans.order.indexOf(+li.dataset.i); const j = k + +b.dataset.d; if (j < 0 || j >= ans.order.length) return; [ans.order[k], ans.order[j]] = [ans.order[j], ans.order[k]]; setAns(ans); paint(); fire(); });
    ol.querySelectorAll('.blk').forEach(li => { li.onpointerdown = (e) => { if (e.target.closest('button')) return; start(e, li); }; }); };
  let dragEl = null;
  function start(e, li) {
    dragEl = li; li.classList.add('dragging'); li.setPointerCapture(e.pointerId); const y0 = e.clientY;
    li.onpointermove = (ev) => { li.style.transform = `translateY(${ev.clientY - y0}px)`; const others = [...ol.children].filter(x => x !== li); for (const o of others) { const r = o.getBoundingClientRect(); if (ev.clientY > r.top && ev.clientY < r.bottom) o.classList.add('over'); else o.classList.remove('over'); } };
    li.onpointerup = (ev) => { li.onpointermove = null; li.onpointerup = null; li.classList.remove('dragging'); li.style.transform = ''; const tgt = [...ol.children].find(o => o !== li && (() => { const r = o.getBoundingClientRect(); return ev.clientY > r.top && ev.clientY < r.bottom; })()); [...ol.children].forEach(o => o.classList.remove('over'));
      if (tgt) { const a = ans.order.indexOf(+li.dataset.i), b = ans.order.indexOf(+tgt.dataset.i); const [x] = ans.order.splice(a, 1); ans.order.splice(b, 0, x); setAns(ans); fire(); } paint(); dragEl = null; };
  }
  paint(); fire();
}
// trình sửa mã: chọn dòng có lỗi rồi sửa trực tiếp (máy chủ chỉ so sánh văn bản, không chạy mã)
function mountFix(el, q, ans, fire, setAns) {
  ans.edits = ans.edits || {};
  el.innerHTML = `<p class="hint-line">Chạm vào <b>${q.need}</b> dòng có lỗi rồi sửa lại trực tiếp. Chạm "Hoàn tác" để trả dòng về như cũ.</p><div class="editor"><div class="ed-bar"><i></i><i></i><i></i><span>sua_loi.py</span><span class="cnt"></span></div><div class="ed-lines"></div></div>`;
  const box = el.querySelector('.ed-lines'); const cnt = el.querySelector('.cnt');
  const paint = () => {
    box.innerHTML = q.lines.map((l, i) => { const ed = i in ans.edits; return `<div class="ed-line ${ed ? 'edited' : ''}" data-i="${i}"><b>${i + 1}</b>${ed ? `<input class="mono" value="${esc(ans.edits[i])}" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="button" class="icon-btn undo">Hoàn tác</button>` : `<code class="mono">${hl(l) || ' '}</code>`}</div>`; }).join('');
    cnt.textContent = `Đã chọn ${Object.keys(ans.edits).length}/${q.need} dòng`;
    box.querySelectorAll('.ed-line').forEach(row => { const i = +row.dataset.i;
      if (i in ans.edits) { const inp = row.querySelector('input'); inp.oninput = () => { ans.edits[i] = inp.value.normalize('NFC'); setAns(ans); fire(); }; row.querySelector('.undo').onclick = () => { delete ans.edits[i]; setAns(ans); paint(); fire(); }; }
      else row.onclick = () => { if (Object.keys(ans.edits).length >= Math.max(q.need, 1) + 1) return; ans.edits[i] = q.lines[i]; setAns(ans); paint(); fire(); const inp = box.querySelector(`.ed-line[data-i="${i}"] input`); if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); } };
    });
  };
  paint();
}

// ---------------- Hiển thị đáp án sau khi công bố ----------------
export function answerText(q, a) {
  if (!a) return '<span class="muted">Chưa trả lời</span>';
  const opt = (i) => { const o = (q.options || []).findIndex(x => x.i === i); return o >= 0 ? `${L(o)}. ${esc(q.options[o].text)}` : '—'; };
  switch (q.type) {
    case 'single': case 'image': case 'situation': return Number.isInteger(a.choice) ? opt(a.choice) : '<span class="muted">Chưa chọn</span>';
    case 'multiple': return (a.choices || []).length ? a.choices.map(opt).join('<br>') : '<span class="muted">Chưa chọn</span>';
    case 'truefalse': return (a.values || []).map((v, i) => `${String.fromCharCode(97 + i)}) ${v === true ? 'Đúng' : v === false ? 'Sai' : '—'}`).join(' · ');
    case 'fill': return (a.values || []).map((v, i) => `${esc(q.blanks[i] ? q.blanks[i].label : '')}: <code>${esc(v || '—')}</code>`).join('<br>');
    case 'short': case 'predict': return a.text ? `<code>${esc(a.text)}</code>` : '<span class="muted">Chưa trả lời</span>';
    case 'match': return q.left.map(l => `${esc(l.text)} → ${esc((q.right.find(r => r.i === (a.map || {})[l.i]) || {}).text || '—')}`).join('<br>');
    case 'order': return (a.order || []).map(i => `<code>${esc((q.items.find(x => x.i === i) || {}).text)}</code>`).join('<br>');
    case 'fixbug': return Object.entries(a.edits || {}).map(([i, v]) => `Dòng ${+i + 1}: <code>${esc(v)}</code>`).join('<br>') || '<span class="muted">Chưa sửa</span>';
    case 'classify': return q.items.map(it => `${esc(it.text)} → ${esc((q.categories.find(c => c.i === (a.map || {})[it.i]) || {}).text || '—')}`).join('<br>');
  }
  return '';
}
export function correctHtml(q, ans) {
  if (q.type === 'fixbug') return `<div class="muted small">Chương trình đã sửa:</div>${codeBlock(ans.fixed, { mark: (ans.bugs || []).map(b => b.line) })}`;
  if (q.type === 'order' && ans.items) return codeBlock(ans.items.join('\n'));
  if (['single', 'image', 'situation'].includes(q.type)) { const k = (q.options || []).findIndex(o => o.i === ans.choice); return `<b>${k >= 0 ? L(k) + '. ' : ''}${esc(ans.text)}</b>`; }
  if (q.type === 'multiple') return ans.choices.map(i => { const k = q.options.findIndex(o => o.i === i); return `<b>${L(k)}. ${esc(q.options[k].text)}</b>`; }).join('<br>');
  return `<b>${esc(ans.text).replace(/ {2}· {2}/g, '<br>').replace(/ {2}→ {2}/g, ' → ')}</b>`;
}
// mô phỏng chạy chương trình từng dòng (chỉ hiển thị kịch bản do giáo viên soạn sẵn)
export function traceSim(el, code, trace, { speed = 1100 } = {}) {
  const lines = String(code || '').split('\n'); let k = -1; let timer = null;
  el.innerHTML = `<div class="trace"><div class="tr-code">${codeBlock(code)}</div><div class="tr-out"><div class="shell-bar"><i></i><i></i><i></i><span>Kết quả chạy</span></div><div class="tr-log"></div></div></div>`;
  const log = el.querySelector('.tr-log'); const lns = el.querySelectorAll('.ln');
  const stepFn = () => { k++; if (k >= trace.length) { clearInterval(timer); return; } const s = trace[k]; const m = String(s).match(/^(?:Dòng\s*)?(\d+)\s*[:.)-]\s*(.*)$/i); lns.forEach(l => l.classList.remove('run')); const li = m ? +m[1] - 1 : k; if (lns[li]) lns[li].classList.add('run'); log.insertAdjacentHTML('beforeend', `<div>${esc(m ? m[2] : s)}</div>`); };
  stepFn(); timer = setInterval(stepFn, speed); void lines; return () => clearInterval(timer);
}

// ---------------- Màn chiếu: hiển thị câu hỏi (không kèm đáp án) ----------------
export function projectHtml(q) {
  const T = q.type; let body = '';
  if (q.options) body = `<div class="p-opts">${q.options.map((o, k) => `<div class="p-opt"><span class="key">${L(k)}</span><span class="rich">${rich(o.text, { inline: true })}</span></div>`).join('')}</div>`;
  if (T === 'truefalse') body = `<div class="p-stmts">${q.statements.map((s, k) => `<div class="p-stmt"><b>${String.fromCharCode(97 + k)})</b> ${rich(s.text, { inline: true })}</div>`).join('')}</div>`;
  if (T === 'fill') body = `<div class="p-blanks">${q.blanks.map(b => `<div class="p-blank"><span>${esc(b.label)}</span><i>…………${b.unit ? ' ' + esc(b.unit) : ''}</i></div>`).join('')}</div>`;
  if (T === 'match') body = `<div class="p-match"><div>${q.left.map(o => `<div class="p-node">${rich(o.text, { inline: true })}</div>`).join('')}</div><div>${q.right.map(o => `<div class="p-node r">${rich(o.text, { inline: true })}</div>`).join('')}</div></div>`;
  if (T === 'order') body = `<div class="p-blocks">${q.items.map(it => `<div class="p-blk"><code>${hl(it.text)}</code></div>`).join('')}</div>`;
  if (T === 'fixbug') body = codeBlock(q.lines.join('\n'));
  if (T === 'classify') body = `<div class="p-cls"><div class="cats">${q.categories.map(c => `<span>${esc(c.text)}</span>`).join('')}</div>${q.items.map(it => `<div class="p-node">${rich(it.text, { inline: true })}</div>`).join('')}</div>`;
  if (T === 'predict' || T === 'short') body = `<div class="p-shell"><span class="pr">&gt;&gt;&gt;</span> <i>Học sinh nhập kết quả trên điện thoại</i></div>`;
  return stem(q, { big: true }) + body;
}
