// Nhập / xuất ngân hàng câu hỏi: Excel (.xlsx/.xls/.ods), CSV, JSON.
// Mỗi câu một dòng; các mục nhiều phần ghi mỗi mục một dòng trong ô (Alt+Enter trong Excel), phương án tương đương ngăn bằng " | ".
'use strict';
const XLSX = require('xlsx');
const C = require('../public/js/shared/city.mjs');

const COLS = ['STT', 'Dạng', 'Mức độ', 'Điểm', 'Thời gian (giây)', 'Nội dung', 'Đoạn mã', 'Phương án / Mục', 'Đáp án', 'Giải thích', 'Nhóm kiến thức', 'Lỗi sai phổ biến', 'Cách chấm', 'Đảo phương án', 'Mô phỏng từng dòng', 'Bật', 'Vai trò', 'Luyện tập cho câu', 'Hình ảnh (URL)'];
const TYPE_BY_NAME = {}; for (const [k, v] of Object.entries(C.TYPES)) { TYPE_BY_NAME[C.stripMarks(v.name)] = k; TYPE_BY_NAME[C.stripMarks(v.short)] = k; TYPE_BY_NAME[k] = k; }
const LEVEL_BY_NAME = {}; for (const [k, v] of Object.entries(C.LEVELS)) { LEVEL_BY_NAME[C.stripMarks(v.name)] = +k; LEVEL_BY_NAME[k] = +k; }
LEVEL_BY_NAME[C.stripMarks('Vận dụng nâng cao')] = 4;
const GROUP_BY_NAME = {}; for (const [k, v] of Object.entries(C.GROUPS)) { GROUP_BY_NAME[C.stripMarks(v)] = k; GROUP_BY_NAME[k] = k; }

const lines = (s) => String(s ?? '').replace(/\r/g, '').split('\n').map(x => x.trim()).filter(Boolean);
const alts = (s) => String(s ?? '').split(' | ').map(x => x.trim()).filter(Boolean);
const letterIdx = (s) => { const t = String(s).trim().toUpperCase().replace(/[.)]/g, ''); if (/^[A-Z]$/.test(t)) return t.charCodeAt(0) - 65; const n = parseInt(t, 10); return Number.isFinite(n) ? n - 1 : -1; };
const SEP = /\s*(?:=>|→)\s*/;

function rowToQuestion(r) {
  const get = (name) => { for (const k of Object.keys(r)) if (C.stripMarks(k).startsWith(C.stripMarks(name))) return r[k]; return ''; };
  const type = TYPE_BY_NAME[C.stripMarks(get('Dạng'))];
  if (!type) throw new Error(`Dạng câu hỏi "${get('Dạng')}" không hợp lệ`);
  const level = LEVEL_BY_NAME[C.stripMarks(get('Mức độ'))] || 1;
  const items = lines(get('Phương án'));
  const ansRaw = String(get('Đáp án') ?? '');
  const d = { text: String(get('Nội dung') || '').trim(), code: String(get('Đoạn mã') || '').replace(/\r/g, '').replace(/\s+$/, ''), explanation: String(get('Giải thích') || '').trim() };
  d.groups = String(get('Nhóm kiến thức') || '').split(/[,;\n]/).map(x => GROUP_BY_NAME[C.stripMarks(x)]).filter(Boolean);
  const sc = C.stripMarks(get('Cách chấm')); if (sc) d.scoring = /toan bo|tat ca|all/.test(sc) ? 'all' : /vi tri|position/.test(sc) ? 'position' : 'partial';
  const on = C.stripMarks(get('Bật')); if (on && /^(khong|tat|0|no|false)/.test(on)) d.enabled = false;
  if (/luyen/.test(C.stripMarks(get('Vai trò')))) { d.role = 'practice'; d.similarTo = +get('Luyện tập cho câu') || null; }
  const img = String(get('Hình ảnh') || '').trim(); if (img) d.media = { type: 'image', url: img };
  const wl = lines(get('Lỗi sai')).map(l => { const [a, ...h] = l.split(/\s*=>\s*/); return { key: a.trim(), hint: h.join(' => ').trim() }; }).filter(w => w.key && w.hint);
  const W = { opt: {}, st: {}, blank: {}, line: {}, gen: [], common: null };
  for (const w of wl) {
    let m;
    if (/^chung$/i.test(w.key)) W.common = w.hint;
    else if ((m = w.key.match(/^Phương án ([A-Z])$/i))) W.opt[m[1].toUpperCase().charCodeAt(0) - 65] = w.hint;
    else if ((m = w.key.match(/^Nhận định ([a-z])$/i))) W.st[m[1].toLowerCase().charCodeAt(0) - 97] = w.hint;
    else if ((m = w.key.match(/^Ô (\d+):\s*(.+)$/))) (W.blank[+m[1] - 1] = W.blank[+m[1] - 1] || []).push({ answer: m[2], hint: w.hint });
    else if ((m = w.key.match(/^Dòng (\d+)$/i))) W.line[+m[1] - 1] = w.hint;
    else W.gen.push({ answer: w.key, hint: w.hint });
  }
  if (W.gen.length) d.wrong = W.gen;
  if (W.common) d.hint = W.common;
  if (/^(khong|0|no|false)/.test(C.stripMarks(get('Đảo phương án')))) d.shuffle = false;
  const tr = lines(get('Mô phỏng')); if (tr.length) d.trace = tr;
  const ansLines = lines(ansRaw);
  switch (type) {
    case 'single': case 'image': case 'situation': d.options = items.map((t, i) => ({ text: t.replace(/^[A-Z][.)]\s+/, ''), ...(W.opt[i] ? { hint: W.opt[i] } : {}) })); d.correct = letterIdx(ansRaw); break;
    case 'multiple': d.options = items.map((t, i) => ({ text: t.replace(/^[A-Z][.)]\s+/, ''), ...(W.opt[i] ? { hint: W.opt[i] } : {}) })); d.correct = ansRaw.split(/[,;\s]+/).filter(Boolean).map(letterIdx); break;
    case 'truefalse': { const v = ansRaw.split(/[,;\s]+/).filter(Boolean).map(x => /^(đ|d|true|1|dung|đúng)/i.test(C.stripMarks(x))); d.statements = items.map((t, i) => ({ text: t.replace(/^[a-z][.)]\s+/, ''), correct: !!v[i], ...(W.st[i] ? { hint: W.st[i] } : {}) })); break; }
    case 'fill': d.blanks = items.map((t, i) => { const m = t.match(/^(.*?)\s*\[(.+)\]\s*$/); const acc = alts(ansLines[i]); return { label: m ? m[1] : t, unit: m ? m[2] : '', accepted: acc, kind: acc.every(a => C.toNum(a) != null) ? 'number' : /[=()+*/-]/.test(acc.join('')) ? 'code' : 'text', ...(W.blank[i] ? { wrong: W.blank[i] } : {}) }; }); break;
    case 'short': case 'predict': d.accepted = type === 'predict' && ansRaw.includes('\n') && !ansRaw.includes(' | ') ? [ansRaw.replace(/\r/g, '').trim()] : alts(ansRaw.replace(/\n/g, ' | ')); break;
    case 'match': { const pairs = items.map(l => l.split(SEP)); d.left = pairs.map(p => p[0]); d.right = pairs.map(p => p.slice(1).join(' ')); d.answer = d.left.map((_, i) => i); break; }
    case 'order': d.items = items; break;
    case 'fixbug': d.bugs = ansLines.map(l => { const m = l.match(/^(?:dòng|dong|line)?\s*(\d+)\s*[:.)-]\s*(.+)$/i); return m ? { line: +m[1] - 1, accepted: alts(m[2]), hint: W.line[+m[1] - 1] || '' } : null; }).filter(Boolean); break;
    case 'classify': { const pairs = items.map(l => l.split(SEP)); const cats = [...new Set(pairs.map(p => (p[1] || '').trim()).filter(Boolean))]; d.categories = cats; d.items = pairs.map(p => ({ text: p[0], cat: cats.indexOf((p[1] || '').trim()) })); break; }
  }
  return C.normalizeQuestion({ type, level, points: get('Điểm') === '' ? undefined : +get('Điểm'), time_limit: +get('Thời gian') || undefined, data: d });
}

function questionToRow(q, i) {
  const d = q.data; const L = (k) => String.fromCharCode(65 + k);
  let items = [], ans = '';
  switch (q.type) {
    case 'single': case 'image': case 'situation': items = d.options.map(o => o.text); ans = L(d.correct); break;
    case 'multiple': items = d.options.map(o => o.text); ans = d.correct.map(L).join(', '); break;
    case 'truefalse': items = d.statements.map(s => s.text); ans = d.statements.map(s => (s.correct ? 'Đ' : 'S')).join(', '); break;
    case 'fill': items = d.blanks.map(b => b.label + (b.unit ? ` [${b.unit}]` : '')); ans = d.blanks.map(b => b.accepted.join(' | ')).join('\n'); break;
    case 'short': case 'predict': ans = d.accepted.join(' | '); break;
    case 'match': items = d.left.map((t, k) => `${t} => ${d.right[d.answer[k]]}`); break;
    case 'order': items = d.items; break;
    case 'fixbug': ans = d.bugs.map(b => `Dòng ${b.line + 1}: ${b.accepted.join(' | ')}`).join('\n'); break;
    case 'classify': items = d.items.map(it => `${it.text} => ${d.categories[it.cat]}`); break;
  }
  return {
    'STT': i + 1, 'Dạng': C.TYPES[q.type].name, 'Mức độ': C.LEVELS[q.level].name, 'Điểm': q.points, 'Thời gian (giây)': q.time_limit,
    'Nội dung': d.text, 'Đoạn mã': d.code || '', 'Phương án / Mục': items.join('\n'), 'Đáp án': ans, 'Giải thích': d.explanation || '',
    'Nhóm kiến thức': (d.groups || []).map(g => C.GROUPS[g]).join(', '), 'Lỗi sai phổ biến': wrongLines(q).join('\n'),
    'Đảo phương án': d.shuffle === false ? 'Không' : '', 'Mô phỏng từng dòng': (d.trace || []).join('\n'),
    'Cách chấm': d.scoring === 'all' ? 'Toàn bộ' : d.scoring === 'position' ? 'Theo vị trí' : d.scoring === 'partial' ? 'Điểm thành phần' : '',
    'Bật': d.enabled === false ? 'Không' : 'Có', 'Vai trò': d.role === 'practice' ? 'Luyện tập' : 'Thi', 'Luyện tập cho câu': d.similarTo || '', 'Hình ảnh (URL)': d.media ? d.media.url : '',
  };
}

function wrongLines(q) {
  const d = q.data; const out = [];
  (d.options || []).forEach((o, i) => { if (o.hint) out.push(`Phương án ${String.fromCharCode(65 + i)} => ${o.hint}`); });
  (d.statements || []).forEach((st, i) => { if (st.hint) out.push(`Nhận định ${String.fromCharCode(97 + i)} => ${st.hint}`); });
  (d.blanks || []).forEach((b, i) => (b.wrong || []).forEach(w => out.push(`Ô ${i + 1}: ${w.answer} => ${w.hint}`)));
  (d.bugs || []).forEach(b => { if (b.hint) out.push(`Dòng ${b.line + 1} => ${b.hint}`); });
  (d.wrong || []).forEach(w => out.push(`${w.answer} => ${w.hint}`));
  if (d.hint) out.push(`Chung => ${d.hint}`);
  return out;
}
function parseRows(rows) {
  const questions = [], errors = [];
  rows.forEach((r, i) => {
    if (!Object.values(r).some(v => String(v ?? '').trim())) return;
    try { questions.push(rowToQuestion(r)); } catch (e) { errors.push(`Dòng ${i + 2}: ${e.message}`); }
  });
  return { questions, errors };
}
function parseWorkbook(buf, name = '') {
  const wb = /\.csv$/i.test(name) ? XLSX.read(buf.toString('utf8').replace(/^\uFEFF/, ''), { type: 'string', raw: true }) : XLSX.read(buf, { type: 'buffer' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  return parseRows(XLSX.utils.sheet_to_json(ws, { defval: '', raw: false }));
}
function parseJson(text) {
  let data; try { data = JSON.parse(String(text).replace(/^\uFEFF/, '')); } catch { throw new Error('Tệp JSON không đúng định dạng.'); }
  const list = Array.isArray(data) ? data : Array.isArray(data.questions) ? data.questions : [];
  const questions = [], errors = [];
  list.forEach((q, i) => { try { questions.push(C.normalizeQuestion(q)); } catch (e) { errors.push(`Câu ${i + 1}: ${e.message}`); } });
  return { questions, errors, meta: data.title ? { title: data.title } : null };
}
function toWorkbook(questions, title = 'Ngân hàng câu hỏi') {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(questions.map(questionToRow), { header: COLS });
  ws['!cols'] = COLS.map(c => ({ wch: /Nội dung|Đoạn mã|Phương án|Đáp án|Giải thích|Lỗi sai/.test(c) ? 44 : 14 }));
  XLSX.utils.book_append_sheet(wb, ws, 'Cau hoi');
  const guide = [['Hướng dẫn nhập ngân hàng câu hỏi CODE CITY'], [''],
    ['Dạng', 'Phương án / Mục (mỗi mục một dòng)', 'Đáp án'],
    ['Trắc nghiệm một đáp án / Hình ảnh / Tình huống', 'Các phương án', 'Một chữ cái, ví dụ B'],
    ['Trắc nghiệm nhiều đáp án', 'Các phương án', 'Các chữ cái, ví dụ A, B, D'],
    ['Đúng/Sai nhiều nhận định', 'Các nhận định', 'Đ hoặc S theo thứ tự, ví dụ Đ, S, Đ, S'],
    ['Điền khuyết', 'Nhãn từng ô, đơn vị trong ngoặc vuông: Kết quả [kWh]', 'Mỗi ô một dòng; cách viết tương đương ngăn bằng " | "'],
    ['Nhập câu trả lời ngắn / Dự đoán kết quả', '(để trống)', 'Các đáp án được chấp nhận, ngăn bằng " | "'],
    ['Ghép nối', 'Vế trái => vế phải (viết đúng cặp, hệ thống tự xáo trộn)', '(để trống)'],
    ['Sắp xếp', 'Các mục theo ĐÚNG thứ tự (hệ thống tự xáo trộn)', '(để trống)'],
    ['Tìm và sửa lỗi', '(để trống; chương trình lỗi ghi ở cột Đoạn mã)', 'Dòng 1: cách sửa | cách sửa khác'],
    ['Phân loại nội dung', 'Mục => Tên nhóm', '(để trống)'],
    [''], ['Mức độ: Nhận biết, Thông hiểu, Vận dụng, Vận dụng cao. Điểm mặc định 100 / 200 / 300 / 400.'],
    ['Nhóm kiến thức: ' + Object.values(C.GROUPS).join(', ')],
    ['Lỗi sai phổ biến (gợi ý cho giáo viên khi nhiều em sai), mỗi dòng một mục: "Phương án A => …", "Nhận định b => …", "Ô 2: câu sai => …", "Dòng 1 => …", "câu trả lời sai => …", "Chung => …".'],
    ['Cũng có thể nhập/xuất toàn bộ ngân hàng bằng tệp JSON.']];
  const g = XLSX.utils.aoa_to_sheet(guide); g['!cols'] = [{ wch: 44 }, { wch: 60 }, { wch: 50 }];
  XLSX.utils.book_append_sheet(wb, g, 'Huong dan');
  void title; return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}
function toCsv(questions) {
  const ws = XLSX.utils.json_to_sheet(questions.map(questionToRow), { header: COLS });
  return '\uFEFF' + XLSX.utils.sheet_to_csv(ws);
}
const templateWorkbook = () => toWorkbook([...C.defaultQuestions(), ...C.defaultPractice()].map(q => C.normalizeQuestion(q)));

module.exports = { parseWorkbook, parseJson, toWorkbook, toCsv, templateWorkbook, rowToQuestion, questionToRow };
