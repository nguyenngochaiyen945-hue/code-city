// CODE CITY – module dùng chung cho máy chủ và trình duyệt:
// mức độ, 12 dạng câu hỏi, chuẩn hóa – chấm điểm (chỉ theo độ chính xác, không theo tốc độ), dạng hiển thị không chứa đáp án,
// bộ 12 câu mặc định Tin học 10 – Bài 18, nhóm kiến thức, lỗi sai phổ biến, robot, công trình, chặng, mốc khôi phục, danh hiệu.

export const LEVELS = {
  1: { name: 'Nhận biết', points: 100, color: '#22c55e' },
  2: { name: 'Thông hiểu', points: 200, color: '#3b82f6' },
  3: { name: 'Vận dụng', points: 300, color: '#f59e0b' },
  4: { name: 'Vận dụng cao', points: 400, color: '#a855f7' },
};

export const TYPES = {
  single: { name: 'Trắc nghiệm một đáp án', short: 'Một đáp án' },
  multiple: { name: 'Trắc nghiệm nhiều đáp án', short: 'Nhiều đáp án' },
  truefalse: { name: 'Đúng/Sai nhiều nhận định', short: 'Đúng/Sai' },
  fill: { name: 'Điền khuyết', short: 'Điền khuyết' },
  short: { name: 'Nhập câu trả lời ngắn', short: 'Trả lời ngắn' },
  match: { name: 'Ghép nối', short: 'Ghép nối' },
  order: { name: 'Sắp xếp', short: 'Sắp xếp' },
  predict: { name: 'Dự đoán kết quả chương trình', short: 'Dự đoán kết quả' },
  fixbug: { name: 'Tìm và sửa lỗi', short: 'Sửa lỗi' },
  image: { name: 'Câu hỏi hình ảnh', short: 'Hình ảnh' },
  situation: { name: 'Câu hỏi tình huống', short: 'Tình huống' },
  classify: { name: 'Phân loại nội dung', short: 'Phân loại' },
};
export const TYPE_KEYS = Object.keys(TYPES);
const OPTION_TYPES = ['single', 'image', 'situation'];

export const GROUPS = {
  input: 'Lệnh vào dữ liệu',
  output: 'Lệnh ra dữ liệu',
  types: 'Kiểu dữ liệu',
  convert: 'Chuyển đổi kiểu dữ liệu',
  analyze: 'Phân tích kết quả chương trình',
  debug: 'Phát hiện và sửa lỗi',
  apply: 'Vận dụng giải quyết vấn đề',
};

// ---------------- Robot đại diện (12 mẫu – quyền lợi như nhau, chỉ khác ngoại hình) ----------------
export const ROBOTS = {
  vimach: { name: 'Vi Mạch', color: '#2f9bff', accent: '#9be7ff', head: 'round', ant: 'ball', eye: 'dot' },
  tiachop: { name: 'Tia Chớp', color: '#ffb020', accent: '#fff3a8', head: 'square', ant: 'bolt', eye: 'visor' },
  saomoi: { name: 'Sao Mới', color: '#a66bff', accent: '#e4ccff', head: 'dome', ant: 'star', eye: 'dot' },
  bit: { name: 'Bít', color: '#18c29c', accent: '#b6fff0', head: 'tv', ant: 'twin', eye: 'pixel' },
  banhrang: { name: 'Bánh Răng', color: '#ff6b4a', accent: '#ffd2c4', head: 'square', ant: 'gear', eye: 'ring' },
  tiengvong: { name: 'Tiếng Vọng', color: '#ff5fa8', accent: '#ffd0e6', head: 'capsule', ant: 'dish', eye: 'visor' },
  trangbac: { name: 'Trăng Bạc', color: '#8fa3c7', accent: '#eef3ff', head: 'round', ant: 'moon', eye: 'ring' },
  samset: { name: 'Sấm Sét', color: '#4f6bff', accent: '#c9d3ff', head: 'visor', ant: 'bolt', eye: 'visor' },
  neon: { name: 'Đèn Neon', color: '#22d3ee', accent: '#d5fbff', head: 'capsule', ant: 'ball', eye: 'pixel' },
  quydao: { name: 'Quỹ Đạo', color: '#7ccf3a', accent: '#e2ffc4', head: 'dome', ant: 'ring', eye: 'dot' },
  tocdo: { name: 'Tốc Độ', color: '#ef4444', accent: '#ffd1d1', head: 'visor', ant: 'fin', eye: 'visor' },
  phatsang: { name: 'Phát Sáng', color: '#f5c542', accent: '#fff6cf', head: 'tv', ant: 'dish', eye: 'ring' },
};
export const ROBOT_KEYS = Object.keys(ROBOTS);
export const HOME_STYLES = { modern: 'Hiện đại', eco: 'Sinh thái', glass: 'Kính xanh', dome: 'Mái vòm' };

// ---------------- Thành phố: 12 công trình, 4 chặng, mốc khôi phục ----------------
export const BUILDINGS = {
  solar: { name: 'Trạm năng lượng mặt trời', x: 2, y: 1 },
  wind: { name: 'Trạm điện gió', x: 0, y: 2 },
  home: { name: 'Khu nhà thông minh', x: 4, y: 1 },
  school: { name: 'Trường học thông minh', x: 5, y: 3 },
  hospital: { name: 'Bệnh viện thông minh', x: 1, y: 4 },
  factory: { name: 'Nhà máy robot', x: 0, y: 0 },
  data: { name: 'Trung tâm dữ liệu', x: 4, y: 5 },
  lab: { name: 'Khu nghiên cứu khoa học', x: 2, y: 5 },
  control: { name: 'Trung tâm điều hành', x: 2, y: 3 },
  tower: { name: 'Tháp truyền thông', x: 5, y: 0 },
  park: { name: 'Công viên công nghệ', x: 0, y: 5 },
  transit: { name: 'Hệ thống giao thông tự động', x: 4, y: 3 },
};
export const STAGES = [
  { name: 'Khởi động nguồn năng lượng', goal: 'Trạm năng lượng hoạt động, đèn đường bật sáng', buildings: ['solar', 'wind', 'park'] },
  { name: 'Đánh thức ngôi nhà thông minh', goal: 'Nhà thông minh mở cửa, đèn sáng, thiết bị hoạt động', buildings: ['home', 'school', 'hospital'] },
  { name: 'Kiến tạo trung tâm công nghệ', goal: 'Nhà máy robot và trung tâm dữ liệu được kích hoạt', buildings: ['factory', 'data', 'lab'] },
  { name: 'Giải cứu thành phố', goal: 'Trung tâm điều hành khôi phục, cả thành phố hoạt động', buildings: ['control', 'tower', 'transit'] },
];
export const MILESTONES = [
  { at: 25, name: 'Khởi động hệ thống điện' },
  { at: 50, name: 'Kích hoạt khu nhà thông minh' },
  { at: 75, name: 'Khôi phục trung tâm công nghệ' },
  { at: 100, name: 'Thành phố hoạt động tối đa' },
];
// công trình cá nhân mở khóa theo % điểm tối đa (không liên quan thứ hạng)
export const TIERS = [
  { at: 0, name: 'Nền móng' }, { at: 10, name: 'Ngôi nhà' }, { at: 30, name: 'Pin mặt trời' },
  { at: 50, name: 'Vườn trên mái' }, { at: 70, name: 'Robot trợ lý' }, { at: 90, name: 'Tháp ăng-ten' },
];
export const tierOf = (pct) => TIERS.reduce((a, t, i) => (pct >= t.at ? i : a), 0);

// chia các câu thi thành tối đa 4 chặng gần đều nhau
export function stagePlan(n) {
  const k = Math.min(4, Math.max(1, n));
  const base = Math.floor(n / k), extra = n % k; const out = []; let s = 0;
  for (let i = 0; i < k; i++) { const len = base + (i < extra ? 1 : 0); out.push({ from: s, to: s + len - 1 }); s += len; }
  return out;
}

export const TITLES = {
  top: { name: 'Kỹ sư công nghệ xuất sắc', desc: 'Đạt tổng điểm cao nhất' },
  coder: { name: 'Nhà lập trình tài năng', desc: 'Kết quả tốt nhất ở các nhiệm vụ lập trình' },
  debug: { name: 'Chuyên gia sửa lỗi', desc: 'Hoàn thành tốt nhiệm vụ sửa lỗi chương trình' },
  persist: { name: 'Chiến binh kiên trì', desc: 'Hoàn thành đầy đủ các nhiệm vụ' },
  progress: { name: 'Ngôi sao tiến bộ', desc: 'Sửa được lỗi sai qua câu luyện tập tương tự' },
};

export const DEFAULTS = { joinSec: 60, introSec: 16, stageSec: 5, revealSec: 12, finaleSec: 18, awardSec: 40, secretSec: 15 };
// Thời lượng hoạt cảnh (giây) – đủ để CODE nói hết câu và học sinh đọc kịp.
// Hội thi: mở đầu 16 + 4 chặng × (giới thiệu 5 + hoàn thành 6) = 60 s, đúng 60 s chuyển cảnh của kế hoạch 8 phút.
export const CUT_SEC = { normal: { intro: 18, stage: 6, stageDone: 7, board: 10 }, contest: { intro: 16, stage: 5, stageDone: 6, board: 8 } };
export const MAX_QUESTIONS = 40;

// nhiệm vụ bí mật giữa các chặng – chỉ thưởng huy hiệu trang trí, KHÔNG cộng điểm kiến thức
export const SECRETS = [
  { text: 'Cửa kho năng lượng in ra mật mã. Lệnh print("CODE" + "CITY") in ra gì?', options: ['CODECITY', 'CODE CITY', 'CODE + CITY'], correct: 0, badge: 'Chìa khóa năng lượng' },
  { text: 'Robot cần nhận số người trong nhà. Lệnh nào đúng?', options: ['n = print(input())', 'n = int(input())', 'n = input(int())'], correct: 1, badge: 'Thẻ ra vào nhà thông minh' },
  { text: 'print(3 * "ab") hiển thị gì?', options: ['ab3', '3ab', 'ababab'], correct: 2, badge: 'Huy hiệu trung tâm dữ liệu' },
];

// ---------------- Chuẩn hóa câu trả lời ----------------
export const nfc = (s) => String(s ?? '').normalize('NFC');
export const normText = (s) => nfc(s).toLowerCase().replace(/[\u201c\u201d]/g, '"').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
export const stripMarks = (s) => normText(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
// mã nguồn: bỏ khoảng trắng ngoài chuỗi, thống nhất dấu nháy, bỏ chú thích cuối dòng
export function normCode(s) {
  let t = nfc(s).replace(/[\u201c\u201d]/g, '"').replace(/[\u2018\u2019]/g, "'").replace(/\r/g, '').trim();
  let out = '', q = null;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === q) { out += '"'; q = null; } else out += c; continue; }
    if (c === '"' || c === "'") { q = c; out += '"'; continue; }
    if (c === '#') break;
    if (/\s/.test(c)) continue;
    out += c;
  }
  return out;
}
export function toNum(s) {
  const t = nfc(s).trim().replace(/\s+/g, '').replace(/kwh$/i, '').replace(',', '.');
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) return null;
  return parseFloat(t);
}
// đầu ra chương trình: so từng dòng, bỏ khoảng trắng thừa
export const normOutput = (s) => nfc(s).replace(/\r/g, '').split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(l => l !== '').join('\n');

function matchAccepted(ans, accepted, kind) {
  if (ans == null || String(ans).trim() === '') return false;
  for (const a of accepted || []) {
    if (kind === 'number') { const x = toNum(ans), y = toNum(a); if (x != null && y != null && Math.abs(x - y) < 1e-9) return true; continue; }
    if (kind === 'code') { if (normCode(ans) === normCode(a)) return true; continue; }
    if (kind === 'output') { if (normOutput(ans) === normOutput(a)) return true; continue; }
    if (normText(ans) === normText(a) || stripMarks(ans) === stripMarks(a)) return true;
  }
  return false;
}
export const testAnswer = matchAccepted;

// ---------------- Quy tắc tính điểm (hiển thị cho học sinh trước khi trả lời) ----------------
export function ruleText(q) {
  const d = q.data || {}; const P = q.points;
  const per = (n) => Math.round(P / Math.max(1, n));
  switch (q.type) {
    case 'multiple': return d.scoring === 'all' ? `Chọn đúng và đủ tất cả đáp án đúng mới được ${P} điểm.` : `Chọn tất cả đáp án đúng rồi bấm Xác nhận. Mỗi đáp án đúng được ${per((d.correct || []).length)} điểm; mỗi lựa chọn sai bị bớt phần tương ứng trong câu này (thấp nhất 0 điểm).`;
    case 'truefalse': return d.scoring === 'all' ? `Đúng cả ${(d.statements || []).length} nhận định mới được ${P} điểm.` : `Mỗi nhận định xác định đúng được ${per((d.statements || []).length)} điểm.`;
    case 'fill': return d.scoring === 'all' ? `Điền đúng tất cả các ô mới được ${P} điểm.` : `Mỗi ô điền đúng được ${per((d.blanks || []).length)} điểm.`;
    case 'match': return d.scoring === 'all' ? `Ghép đúng tất cả các cặp mới được ${P} điểm.` : `Mỗi cặp ghép đúng được ${per((d.left || []).length)} điểm.`;
    case 'order': return d.scoring === 'position' ? `Mỗi dòng đặt đúng vị trí được ${per((d.items || []).length)} điểm.` : `Sắp xếp đúng toàn bộ thứ tự được ${P} điểm.`;
    case 'fixbug': return `Chọn ${(d.bugs || []).length} dòng có lỗi và sửa trực tiếp. Mỗi lỗi sửa đúng hoàn chỉnh được ${per((d.bugs || []).length)} điểm.`;
    case 'classify': return d.scoring === 'all' ? `Phân loại đúng tất cả mới được ${P} điểm.` : `Mỗi mục phân loại đúng được ${per((d.items || []).length)} điểm.`;
    default: return `Trả lời đúng được ${P} điểm. Trả lời sai không bị trừ điểm.`;
  }
}

// ---------------- Chấm điểm (chạy trên máy chủ) ----------------
// trả về { ratio 0..1, points, correct, answered, key (để thống kê phân bố), wrong: [gợi ý lỗi sai], parts }
export function grade(q, ans) {
  const d = q.data || {}; const P = q.points || 0; const wrong = [];
  const out = (ratio, key, parts) => { ratio = Math.max(0, Math.min(1, ratio)); return { ratio, points: Math.round(P * ratio * 100) / 100, correct: ratio >= 0.9999, answered: true, key: String(key ?? ''), wrong, parts }; };
  if (ans == null || ans === '' || (typeof ans === 'object' && !Object.keys(ans).length)) return { ratio: 0, points: 0, correct: false, answered: false, key: '', wrong: [], parts: [] };
  const hint = (h) => { if (h && !wrong.includes(h)) wrong.push(h); };
  switch (q.type) {
    case 'single': case 'image': case 'situation': {
      const c = +ans.choice; const ok = c === d.correct;
      if (!ok && d.options && d.options[c]) hint(d.options[c].hint);
      return out(ok ? 1 : 0, Number.isInteger(c) ? c : '');
    }
    case 'multiple': {
      const sel = [...new Set((ans.choices || []).map(Number).filter(i => i >= 0 && i < (d.options || []).length))].sort((a, b) => a - b);
      const cor = new Set(d.correct || []);
      const good = sel.filter(i => cor.has(i)).length, bad = sel.length - good;
      sel.filter(i => !cor.has(i)).forEach(i => hint(d.options[i] && d.options[i].hint));
      const exact = good === cor.size && bad === 0;
      return out(d.scoring === 'all' ? (exact ? 1 : 0) : (good - bad) / Math.max(1, cor.size), sel.join(','), { good, bad });
    }
    case 'truefalse': {
      const st = d.statements || []; let n = 0; const parts = st.map((s, i) => { const v = ans.values ? ans.values[i] : undefined; const ok = v === s.correct; if (ok) n++; else if (v !== undefined) hint(s.hint); return ok; });
      return out(d.scoring === 'all' ? (n === st.length ? 1 : 0) : n / Math.max(1, st.length), parts.map(x => (x ? 1 : 0)).join(''), parts);
    }
    case 'fill': {
      const bl = d.blanks || []; let n = 0; const vals = ans.values || [];
      const parts = bl.map((b, i) => { const ok = matchAccepted(vals[i], b.accepted, b.kind); if (ok) n++; else if (vals[i]) commonHint(b.wrong, vals[i], b.kind, hint); return ok; });
      return out(d.scoring === 'all' ? (n === bl.length ? 1 : 0) : n / Math.max(1, bl.length), parts.map(x => (x ? 1 : 0)).join(''), parts);
    }
    case 'short': case 'predict': {
      const kind = q.type === 'predict' ? 'output' : (d.kind || 'text');
      const ok = matchAccepted(ans.text, d.accepted, kind) || (kind === 'output' && matchAccepted(ans.text, d.accepted, 'number'));
      if (!ok) commonHint(d.wrong, ans.text, kind, hint);
      return out(ok ? 1 : 0, ok ? 'đúng' : normOutput(ans.text).slice(0, 40));
    }
    case 'match': {
      const left = d.left || []; const m = ans.map || {}; let n = 0;
      const parts = left.map((_, i) => { const ok = +m[i] === d.answer[i] && m[i] !== undefined && m[i] !== null; if (ok) n++; return ok; });
      if (n < left.length) hint(d.hint);
      return out(d.scoring === 'all' ? (n === left.length ? 1 : 0) : n / Math.max(1, left.length), parts.map(x => (x ? 1 : 0)).join(''), parts);
    }
    case 'order': {
      const items = d.items || []; const seq = (ans.order || []).map(Number);
      const valid = seq.length === items.length && new Set(seq).size === items.length && seq.every(i => i >= 0 && i < items.length);
      if (!valid) return out(0, 'chưa đủ');
      const pos = seq.filter((v, i) => v === i).length; const all = pos === items.length;
      if (!all) hint(d.hint);
      return out(d.scoring === 'position' ? pos / items.length : (all ? 1 : 0), seq.join('-'), { pos });
    }
    case 'fixbug': {
      const bugs = d.bugs || []; const edits = ans.edits || {}; let n = 0;
      const parts = bugs.map(b => { const v = edits[b.line]; const ok = v != null && matchAccepted(v, b.accepted, 'code'); if (ok) n++; else hint(b.hint); return ok; });
      return out(n / Math.max(1, bugs.length), parts.map(x => (x ? 1 : 0)).join(''), parts);
    }
    case 'classify': {
      const items = d.items || []; const m = ans.map || {}; let n = 0;
      const parts = items.map((it, i) => { const ok = m[i] !== undefined && +m[i] === it.cat; if (ok) n++; return ok; });
      if (n < items.length) hint(d.hint);
      return out(d.scoring === 'all' ? (n === items.length ? 1 : 0) : n / Math.max(1, items.length), parts.map(x => (x ? 1 : 0)).join(''), parts);
    }
  }
  return out(0, '');
}
function commonHint(list, val, kind, hint) {
  for (const w of list || []) if (matchAccepted(val, [w.answer], kind === 'number' ? 'text' : kind)) hint(w.hint);
}

// ---------------- Dạng hiển thị KHÔNG chứa đáp án (gửi cho học sinh & màn chiếu) ----------------
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
export function shuffled(n, seed, avoidIdentity = false) {
  const r = rng(seed); const a = [...Array(n).keys()];
  for (let k = 0; k < 6; k++) {
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    if (!avoidIdentity || n < 2 || a.some((v, i) => v !== i)) break;
  }
  if (avoidIdentity && n > 1 && a.every((v, i) => v === i)) a.reverse();
  return a;
}
export function publicView(q, seed = 1) {
  const d = q.data || {};
  const v = { type: q.type, level: q.level, points: q.points, time: q.time_limit, text: d.text || '', code: d.code || '', media: d.media || null, rule: ruleText(q), groups: d.groups || [] };
  const shuf = d.shuffle !== false;
  if (OPTION_TYPES.includes(q.type) || q.type === 'multiple') {
    const order = shuf ? shuffled(d.options.length, seed) : [...d.options.keys()];
    v.options = order.map(i => ({ i, text: d.options[i].text }));
    if (q.type === 'situation') v.scenario = d.scenario || '';
  }
  if (q.type === 'truefalse') v.statements = d.statements.map((s, i) => ({ i, text: s.text }));
  if (q.type === 'fill') v.blanks = d.blanks.map((b, i) => ({ i, label: b.label || `Ô ${i + 1}`, unit: b.unit || '', kind: b.kind || 'text' }));
  if (q.type === 'short') v.kind = d.kind || 'text';
  if (q.type === 'predict') v.inputs = d.inputs || '';
  if (q.type === 'match') { v.left = d.left.map((t, i) => ({ i, text: t })); const o = shuf ? shuffled(d.right.length, seed + 7) : [...d.right.keys()]; v.right = o.map(i => ({ i, text: d.right[i] })); }
  if (q.type === 'order') { const o = shuffled(d.items.length, seed + 3, true); v.items = o.map(i => ({ i, text: d.items[i] })); }
  if (q.type === 'fixbug') { v.lines = String(d.code || '').split('\n'); v.need = (d.bugs || []).length; v.code = ''; }
  if (q.type === 'classify') { v.categories = d.categories.map((t, i) => ({ i, text: t })); const o = shuf ? shuffled(d.items.length, seed + 5) : [...d.items.keys()]; v.items = o.map(i => ({ i, text: d.items[i].text })); }
  return v;
}
// đáp án đúng (chỉ gửi SAU khi công bố)
export function answerView(q) {
  const d = q.data || {}; const L = (i) => String.fromCharCode(65 + i);
  const r = { explanation: d.explanation || '' };
  switch (q.type) {
    case 'single': case 'image': case 'situation': r.choice = d.correct; r.text = d.options[d.correct] ? d.options[d.correct].text : ''; break;
    case 'multiple': r.choices = d.correct; r.text = d.correct.map(i => d.options[i].text).join('; '); break;
    case 'truefalse': r.values = d.statements.map(s => s.correct); r.text = d.statements.map((s, i) => `${String.fromCharCode(97 + i)}) ${s.correct ? 'Đúng' : 'Sai'}`).join('  '); break;
    case 'fill': r.values = d.blanks.map(b => b.accepted[0]); r.text = d.blanks.map(b => `${b.label || ''}: ${b.accepted[0]}${b.unit ? ' ' + b.unit : ''}`).join('  ·  '); break;
    case 'short': case 'predict': r.text = d.accepted[0]; break;
    case 'match': r.map = d.answer; r.text = d.left.map((t, i) => `${t} → ${d.right[d.answer[i]]}`).join('  ·  '); break;
    case 'order': r.order = d.items.map((_, i) => i); r.text = d.items.join('  →  '); r.items = d.items; break;
    case 'fixbug': r.fixed = d.fixedCode || ''; r.bugs = d.bugs.map(b => ({ line: b.line, fix: b.accepted[0], hint: b.hint || '' })); r.text = d.bugs.map(b => `Dòng ${b.line + 1}: ${b.accepted[0]}`).join('  ·  '); break;
    case 'classify': r.map = d.items.map(it => it.cat); r.text = d.categories.map((c, ci) => `${c}: ${d.items.filter(it => it.cat === ci).map(it => it.text).join(', ')}`).join('  ·  '); break;
  }
  if (d.trace && d.trace.length) { r.trace = d.trace; r.code = d.code || ''; }
  void L; return r;
}
// nhãn hiển thị cho một khóa phân bố đáp án
export function keyLabel(q, key) {
  const d = q.data || {};
  if (OPTION_TYPES.includes(q.type)) return key === '' ? '—' : `${String.fromCharCode(65 + +key)}. ${d.options[+key] ? d.options[+key].text : ''}`;
  if (q.type === 'multiple') return key === '' ? 'Không chọn' : key.split(',').map(i => String.fromCharCode(65 + +i)).join(', ');
  if (['truefalse', 'fill', 'match', 'fixbug', 'classify'].includes(q.type)) return `${[...key].filter(c => c === '1').length}/${key.length} ý đúng`;
  return key;
}
// nhãn chữ cái theo vị trí GỐC (để giáo viên đối chiếu)
export const letter = (i) => String.fromCharCode(65 + i);

export function estimateSec(questions, { revealSec = DEFAULTS.revealSec, joinSec = DEFAULTS.joinSec, awardSec = 45 } = {}) {
  const answer = questions.reduce((a, q) => a + (+q.time_limit || 0), 0);
  return { answer, transitions: questions.length * 5, join: joinSec, award: awardSec, total: joinSec + answer + questions.length * 5 + awardSec, revealSec };
}

// ---------------- Kiểm tra / chuẩn hóa câu hỏi (máy chủ & trang giáo viên) ----------------
const clip = (s, n = 2000) => nfc(s).slice(0, n);
const arr = (a) => (Array.isArray(a) ? a : []);
const strs = (a, n = 300) => arr(a).map(x => clip(x, n).trim()).filter(Boolean);
export function normalizeQuestion(input) {
  const q = input || {}; const type = TYPES[q.type] ? q.type : null;
  if (!type) throw new Error('Dạng câu hỏi không hợp lệ.');
  const level = [1, 2, 3, 4].includes(+q.level) ? +q.level : 1;
  const points = Number.isFinite(+q.points) && q.points !== '' && q.points != null ? Math.max(0, Math.min(5000, Math.round(+q.points))) : LEVELS[level].points;
  const time_limit = Number.isFinite(+q.time_limit) && +q.time_limit > 0 ? Math.max(5, Math.min(600, Math.round(+q.time_limit))) : 30;
  const s = q.data || {};
  const d = { text: clip(s.text, 3000).trim(), code: clip(s.code, 4000).replace(/\s+$/, ''), explanation: clip(s.explanation, 3000).trim(), groups: arr(s.groups).filter(g => GROUPS[g]),
    enabled: s.enabled !== false, role: s.role === 'practice' ? 'practice' : 'contest', similarTo: s.role === 'practice' && +s.similarTo > 0 ? Math.round(+s.similarTo) : null };
  if (s.media && s.media.url && /^(\/uploads\/|\/mau\/|\/img\/|https:\/\/)/.test(String(s.media.url))) d.media = { type: ['image', 'video', 'audio'].includes(s.media.type) ? s.media.type : 'image', url: clip(s.media.url, 500) };
  if (s.shuffle === false) d.shuffle = false;
  if (d.code && s.trace) { const tr = arr(s.trace).map(t => clip(t, 300)).filter(Boolean).slice(0, 20); if (tr.length) d.trace = tr; }
  if (s.scoring) d.scoring = clip(s.scoring, 20);
  if (s.hint) d.hint = clip(s.hint, 400).trim();
  if (s.wrong) d.wrong = arr(s.wrong).map(w => ({ answer: clip(w.answer, 200), hint: clip(w.hint, 400) })).filter(w => w.answer && w.hint);
  const needText = () => { if (!d.text && !d.code) throw new Error('Nội dung câu hỏi không được để trống.'); };
  const opts = () => arr(s.options).map(o => (typeof o === 'string' ? { text: o } : o)).map(o => ({ text: clip(o.text, 600).trim(), ...(o.hint ? { hint: clip(o.hint, 400).trim() } : {}) })).filter(o => o.text);
  switch (type) {
    case 'single': case 'image': case 'situation': {
      needText(); d.options = opts(); if (d.options.length < 2) throw new Error('Cần ít nhất 2 phương án.');
      d.correct = Math.round(+s.correct); if (!(d.correct >= 0 && d.correct < d.options.length)) throw new Error('Chưa chọn đáp án đúng.');
      if (type === 'image' && !d.media) throw new Error('Câu hỏi hình ảnh cần có hình ảnh.');
      if (type === 'situation') d.scenario = clip(s.scenario, 2000).trim();
      break;
    }
    case 'multiple': {
      needText(); d.options = opts(); if (d.options.length < 2) throw new Error('Cần ít nhất 2 phương án.');
      d.correct = [...new Set(arr(s.correct).map(Number).filter(i => i >= 0 && i < d.options.length))].sort((a, b) => a - b);
      if (!d.correct.length) throw new Error('Chưa chọn đáp án đúng.');
      d.scoring = d.scoring === 'all' ? 'all' : 'partial'; break;
    }
    case 'truefalse': {
      d.statements = arr(s.statements).map(x => ({ text: clip(x.text, 600).trim(), correct: x.correct === true || x.correct === 'true' || x.correct === 1 || x.correct === 'Đúng', ...(x.hint ? { hint: clip(x.hint, 400) } : {}) })).filter(x => x.text);
      if (!d.statements.length) throw new Error('Cần ít nhất 1 nhận định.');
      d.scoring = d.scoring === 'all' ? 'all' : 'partial'; break;
    }
    case 'fill': {
      needText();
      d.blanks = arr(s.blanks).map(b => ({ label: clip(b.label, 100).trim(), accepted: strs(b.accepted), kind: ['text', 'number', 'code'].includes(b.kind) ? b.kind : 'text', unit: clip(b.unit, 20).trim(),
        ...(b.wrong ? { wrong: arr(b.wrong).map(w => ({ answer: clip(w.answer, 200), hint: clip(w.hint, 400) })).filter(w => w.answer && w.hint) } : {}) })).filter(b => b.accepted.length);
      if (!d.blanks.length) throw new Error('Cần ít nhất 1 ô điền có đáp án.');
      d.scoring = d.scoring === 'all' ? 'all' : 'partial'; break;
    }
    case 'short': case 'predict': {
      needText(); d.accepted = strs(s.accepted, 1000); if (!d.accepted.length) throw new Error('Cần ít nhất 1 đáp án được chấp nhận.');
      if (type === 'short') d.kind = ['text', 'number', 'code'].includes(s.kind) ? s.kind : 'text';
      if (type === 'predict') { if (!d.code) throw new Error('Câu dự đoán kết quả cần có đoạn chương trình.'); if (s.inputs) d.inputs = clip(s.inputs, 300); }
      break;
    }
    case 'match': {
      needText(); d.left = strs(s.left); d.right = strs(s.right);
      d.answer = arr(s.answer).map(Number);
      if (d.left.length < 2 || d.right.length < d.left.length) throw new Error('Ghép nối cần ít nhất 2 cặp.');
      if (d.answer.length !== d.left.length || d.answer.some(a => !(a >= 0 && a < d.right.length))) throw new Error('Chưa đặt đáp án cho mọi cặp ghép.');
      d.scoring = d.scoring === 'all' ? 'all' : 'partial'; break;
    }
    case 'order': {
      needText(); d.items = strs(s.items, 600); if (d.items.length < 2) throw new Error('Cần ít nhất 2 mục để sắp xếp.');
      d.scoring = d.scoring === 'position' ? 'position' : 'all'; break;
    }
    case 'fixbug': {
      needText(); if (!d.code) throw new Error('Cần đoạn chương trình có lỗi.');
      const nLines = d.code.split('\n').length;
      d.bugs = arr(s.bugs).map(b => ({ line: Math.round(+b.line), accepted: strs(b.accepted, 600), hint: clip(b.hint, 400).trim() })).filter(b => b.line >= 0 && b.line < nLines && b.accepted.length);
      if (!d.bugs.length) throw new Error('Cần chỉ ra ít nhất 1 dòng lỗi và cách sửa.');
      d.fixedCode = clip(s.fixedCode, 4000) || d.code.split('\n').map((l, i) => { const b = d.bugs.find(x => x.line === i); return b ? b.accepted[0] : l; }).join('\n'); break;
    }
    case 'classify': {
      needText(); d.categories = strs(s.categories, 200); if (d.categories.length < 2) throw new Error('Cần ít nhất 2 nhóm phân loại.');
      d.items = arr(s.items).map(it => ({ text: clip(it.text, 300).trim(), cat: Math.round(+it.cat) })).filter(it => it.text && it.cat >= 0 && it.cat < d.categories.length);
      if (d.items.length < 2) throw new Error('Cần ít nhất 2 mục để phân loại.');
      d.scoring = d.scoring === 'all' ? 'all' : 'partial'; break;
    }
  }
  return { type, level, points, time_limit, data: d };
}

// ---------------- Bộ 12 câu mặc định: Tin học 10 – KNTT – Bài 18: Các lệnh vào ra đơn giản ----------------
export const DEFAULT_SET = { title: 'Tin học 10 – Bài 18: Các lệnh vào ra đơn giản', subject: 'Tin học', grade: '10', topic: 'Kết nối tri thức với cuộc sống', lesson: 'Bài 18. Các lệnh vào ra đơn giản', description: 'Bộ 12 câu mặc định của CODE CITY: 4 chặng, 3.000 điểm, 315 giây trả lời.' };
export function defaultQuestions() {
  const Q = (type, level, time, data) => ({ type, level, points: LEVELS[level].points, time_limit: time, data });
  return [
    Q('single', 1, 10, { text: 'Trong Python, lệnh nào dùng để đưa thông tin ra màn hình?', options: [{ text: 'input()', hint: 'Nhầm hàm nhập dữ liệu với hàm đưa dữ liệu ra.' }, { text: 'print()' }, { text: 'int()', hint: 'Nhầm hàm chuyển đổi kiểu với lệnh ra.' }, { text: 'float()', hint: 'Nhầm hàm chuyển đổi kiểu với lệnh ra.' }], correct: 1, groups: ['output'], explanation: 'Hàm print() được sử dụng để hiển thị thông tin ra màn hình.' }),
    Q('single', 1, 10, { text: 'Lệnh input() trong Python có chức năng gì?', options: [{ text: 'Hiển thị dữ liệu ra màn hình.', hint: 'Nhầm chức năng của input() với print().' }, { text: 'Thực hiện phép tính.' }, { text: 'Nhập dữ liệu từ bàn phím.' }, { text: 'Xóa dữ liệu trong chương trình.' }], correct: 2, groups: ['input'], explanation: 'Hàm input() cho phép người dùng nhập dữ liệu từ bàn phím.' }),
    Q('single', 2, 20, { text: 'Khi thực hiện lệnh dưới đây, người dùng nhập 18. Biến a có kiểu dữ liệu gì?', code: 'a = input("Nhập tuổi: ")', options: [{ text: 'int', hint: 'Dữ liệu nhận từ hàm input() mặc định thuộc kiểu str, kể cả khi người dùng nhập số.' }, { text: 'float', hint: 'Dữ liệu nhận từ hàm input() mặc định thuộc kiểu str, kể cả khi người dùng nhập số.' }, { text: 'bool' }, { text: 'str' }], correct: 3, shuffle: false, groups: ['input', 'types'], explanation: 'Dữ liệu nhận được từ input() mặc định có kiểu xâu kí tự (str), kể cả khi người dùng nhập số.' }),
    Q('single', 3, 30, { text: 'Để nhập chiều cao theo mét, chẳng hạn 1.65, câu lệnh nào phù hợp nhất?', options: [{ text: 'h = int(input("Nhập chiều cao: "))', hint: 'int() chỉ chuyển được số nguyên; cần float() cho số thực như 1.65.' }, { text: 'h = float(input("Nhập chiều cao: "))' }, { text: 'h = print("Nhập chiều cao: ")', hint: 'print() không nhận dữ liệu từ bàn phím.' }, { text: 'h = input(int("Nhập chiều cao: "))', hint: 'Đặt sai thứ tự lồng hàm: phải chuyển đổi kết quả của input().' }], correct: 1, shuffle: false, groups: ['input', 'convert', 'apply'], explanation: 'Hàm float() chuyển dữ liệu nhập từ bàn phím thành số thực.' }),
    Q('multiple', 2, 20, { text: 'Những câu lệnh nào hiển thị đúng dòng kết quả 10?', options: [{ text: 'print(10)' }, { text: 'print(5 + 5)' }, { text: 'input("Nhập số 10: ")', hint: 'input() dùng để nhập dữ liệu, không hiển thị kết quả 10.' }, { text: 'print("10")' }], correct: [0, 1, 3], scoring: 'partial', shuffle: false, groups: ['output'], explanation: 'Ba câu lệnh print() đều hiển thị kết quả 10. Hàm input() dùng để nhập dữ liệu.' }),
    Q('truefalse', 2, 20, { text: 'Người dùng lần lượt nhập 5 và 3. Xác định tính đúng hoặc sai của các nhận định:', code: 'a = input("Nhập a: ")\nb = input("Nhập b: ")\nprint(a + b)', statements: [{ text: 'Biến a có kiểu xâu kí tự.', correct: true, hint: 'Dữ liệu nhận từ input() mặc định thuộc kiểu str.' }, { text: 'Biến b có kiểu số nguyên.', correct: false, hint: 'Nhiều học sinh nghĩ input() trả về số nguyên khi nhập số.' }, { text: 'Kết quả hiển thị là 53.', correct: true, hint: 'Phép cộng hai xâu là nối xâu: "5" + "3" = "53".' }, { text: 'Chương trình cộng hai số nguyên.', correct: false, hint: 'Phép + giữa hai xâu là nối xâu, không phải cộng số.' }], scoring: 'partial', groups: ['types', 'analyze'], explanation: 'Hai biến đều có kiểu xâu kí tự. Phép cộng giữa hai xâu thực hiện nối xâu nên kết quả là 53.' }),
    Q('fill', 4, 45, { text: 'Hệ thống nhà thông minh tính tổng điện năng tiêu thụ của hai thiết bị. Điền biểu thức còn thiếu và dự đoán kết quả khi người dùng nhập lần lượt 1.5 và 2.3 kWh.', code: 'a = float(input("Điện năng thiết bị 1: "))\nb = float(input("Điện năng thiết bị 2: "))\nprint("Tổng điện năng:", ____)', blanks: [{ label: 'Biểu thức còn thiếu', accepted: ['a + b', 'b + a', '(a + b)', '(b + a)'], kind: 'code', wrong: [{ answer: '"a + b"', hint: 'Đặt biểu thức trong dấu nháy sẽ in ra xâu chứ không tính tổng.' }] }, { label: 'Kết quả tính được', accepted: ['3.8'], kind: 'number', unit: 'kWh', wrong: [{ answer: '1.52.3', hint: 'Đã dùng float() nên a + b là phép cộng số, không phải nối xâu.' }] }], scoring: 'partial', groups: ['analyze', 'apply'], explanation: 'Biểu thức cần điền là a + b. Vì a và b đã được chuyển sang số thực bằng float() nên kết quả là 1.5 + 2.3 = 3.8 kWh.' }),
    Q('match', 2, 20, { text: 'Ghép mỗi hàm ở cột A với chức năng tương ứng ở cột B.', left: ['print()', 'input()', 'int()', 'float()', 'str()'], right: ['Chuyển đổi sang số thực.', 'Chuyển đổi sang xâu kí tự.', 'Hiển thị thông tin.', 'Nhập dữ liệu từ bàn phím.', 'Chuyển đổi sang số nguyên.'], answer: [2, 3, 4, 0, 1], scoring: 'partial', groups: ['input', 'output', 'convert'], hint: 'Nhầm lẫn giữa các hàm chuyển đổi kiểu int(), float(), str().', explanation: 'print() hiển thị thông tin; input() nhập dữ liệu từ bàn phím; int() chuyển sang số nguyên; float() chuyển sang số thực; str() chuyển sang xâu kí tự.' }),
    Q('order', 3, 30, { text: 'Sắp xếp các lệnh để nhập chiều dài trước chiều rộng và tính diện tích hình chữ nhật.', items: ['a = float(input("Chiều dài: "))', 'b = float(input("Chiều rộng: "))', 's = a * b', 'print("Diện tích:", s)'], scoring: 'all', groups: ['apply'], hint: 'Chưa nắm trình tự: nhập dữ liệu → xử lý → đưa kết quả ra.', explanation: 'Cần nhập chiều dài, nhập chiều rộng, tính diện tích rồi mới hiển thị kết quả.' }),
    Q('predict', 2, 20, { text: 'Đoạn chương trình sau hiển thị kết quả gì?', code: 'a = "10"\nb = "20"\nprint(a + b)', accepted: ['1020'], wrong: [{ answer: '30', hint: 'Hai biến là xâu kí tự nên phép + là nối xâu, không phải cộng số.' }, { answer: '10 20', hint: 'Phép nối xâu không tự thêm dấu cách.' }], trace: ['a = "10"  → a là xâu', 'b = "20"  → b là xâu', 'print(a + b)  → nối xâu → 1020'], groups: ['types', 'analyze'], explanation: 'Hai biến a và b đều là xâu kí tự nên phép cộng thực hiện nối xâu: "10" + "20" = "1020".' }),
    Q('single', 4, 45, { text: 'Người dùng lần lượt nhập 2 và 3. Xác định ba dòng kết quả theo thứ tự.', code: 'a = input()\nb = input()\nprint(a + b)\nprint(int(a) + int(b))\nprint(int(a + b) * 2)', options: [{ text: '5 – 5 – 10', hint: 'Coi a + b là cộng số trong khi a, b là xâu.' }, { text: '23 – 5 – 46' }, { text: '23 – 23 – 46', hint: 'Chưa thấy int(a) + int(b) là phép cộng số nguyên.' }, { text: '5 – 23 – 46', hint: 'Nhầm thứ tự giữa nối xâu và cộng số.' }], correct: 1, shuffle: false, trace: ['Dòng 1: a = input() → người dùng nhập 2, a = "2" (xâu)', 'Dòng 2: b = input() → người dùng nhập 3, b = "3" (xâu)', 'Dòng 3: a + b là nối xâu → hiển thị 23', 'Dòng 4: int(a) + int(b) = 2 + 3 → hiển thị 5', 'Dòng 5: a + b = "23", int("23") * 2 → hiển thị 46'], groups: ['convert', 'analyze'], explanation: 'Dòng đầu nối hai xâu thành 23. Dòng thứ hai chuyển sang số nguyên rồi cộng, được 5. Dòng thứ ba chuyển xâu "23" thành số nguyên rồi nhân 2, được 46.' }),
    Q('fixbug', 4, 45, { text: 'Một cửa hàng giảm giá 10% cho khách hàng. Hãy tìm và sửa hai lỗi trong chương trình sau.', code: 'gia = input("Đơn giá: ")\nsl = int(input("Số lượng: "))\ntong = gia * sl\nthanhtoan = tong * 0.1\nprint("Thanh toán:", thanhtoan)', bugs: [{ line: 0, accepted: ['gia = float(input("Đơn giá: "))', 'gia = int(input("Đơn giá: "))'], hint: 'Chưa chuyển dữ liệu đơn giá từ xâu sang kiểu số.' }, { line: 3, accepted: ['thanhtoan = tong * 0.9', 'thanhtoan = tong - tong * 0.1', 'thanhtoan = tong * (1 - 0.1)', 'thanhtoan = 0.9 * tong', 'thanhtoan = tong - 0.1 * tong'], hint: 'Số tiền thanh toán sau giảm 10% bằng 90% tổng tiền, không phải 10%.' }], fixedCode: 'gia = float(input("Đơn giá: "))\nsl = int(input("Số lượng: "))\ntong = gia * sl\nthanhtoan = tong * 0.9\nprint("Thanh toán:", thanhtoan)', groups: ['debug', 'convert', 'apply'], explanation: 'Lỗi 1: input() trả về xâu, cần chuyển đơn giá sang số bằng float(). Lỗi 2: giảm 10% thì khách trả 90% tổng tiền: thanhtoan = tong * 0.9.' }),
  ];
}
// câu luyện tập tương tự (không tính vào kết quả thi đua) – mở sau khi công bố đáp án để sửa lỗi nhận thức
export function defaultPractice() {
  const P = (similarTo, type, level, time, data) => ({ type, level, points: LEVELS[level].points, time_limit: time, data: { ...data, role: 'practice', similarTo } });
  return [
    P(3, 'single', 2, 20, { text: 'Người dùng nhập 3.5 cho lệnh dưới đây. Biến x có kiểu dữ liệu gì?', code: 'x = input("Nhập x: ")', options: [{ text: 'float' }, { text: 'str' }, { text: 'int' }], correct: 1, shuffle: false, groups: ['input', 'types'], explanation: 'input() luôn trả về xâu kí tự (str).' }),
    P(6, 'predict', 2, 20, { text: 'Người dùng lần lượt nhập 4 và 7. Chương trình hiển thị gì?', code: 'x = input()\ny = input()\nprint(x + y)', accepted: ['47'], groups: ['types', 'analyze'], explanation: 'x và y là xâu nên x + y là nối xâu: "4" + "7" = "47".' }),
    P(10, 'predict', 2, 20, { text: 'Đoạn chương trình sau hiển thị kết quả gì?', code: 'a = "7"\nb = 3\nprint(a * b)', accepted: ['777'], groups: ['types', 'analyze'], explanation: 'Nhân một xâu với số nguyên n sẽ lặp lại xâu n lần: "7" * 3 = "777".' }),
    P(11, 'single', 3, 30, { text: 'Người dùng lần lượt nhập 1 và 4. Chương trình hiển thị gì?', code: 'a = input()\nb = input()\nprint(int(a + b) + 1)', options: [{ text: '6' }, { text: '15' }, { text: '141' }], correct: 1, shuffle: false, groups: ['convert', 'analyze'], explanation: 'a + b = "14", int("14") + 1 = 15.' }),
    P(12, 'fixbug', 3, 40, { text: 'Chương trình tính tiền điện cần nhân số điện với đơn giá. Hãy sửa một lỗi.', code: 'so_dien = input("Số kWh: ")\ndon_gia = 2500\nprint("Tiền điện:", so_dien * don_gia)', bugs: [{ line: 0, accepted: ['so_dien = float(input("Số kWh: "))', 'so_dien = int(input("Số kWh: "))'], hint: 'Chưa chuyển dữ liệu nhập sang kiểu số.' }], groups: ['debug', 'convert'], explanation: 'input() trả về xâu nên cần float() hoặc int() trước khi nhân.' }),
  ];
}

// ---------------- Lọc từ ngữ & thông tin cá nhân trong tên ----------------
const BAD = ['đm', 'đéo', 'địt', 'lồn', 'cặc', 'buồi', 'súc vật', 'óc chó', 'thằng ngu', 'con chó', 'đồ ngu', 'fuck', 'shit', 'bitch', 'khốn nạn'];
export function hasBadWords(s) {
  const t = ' ' + normText(s).replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ') + ' ';
  return BAD.some(w => t.includes(' ' + w + ' '));
}
export const hasPersonalInfo = (s) => /(\d[\s.-]?){9,}|@\w|https?:\/\/|www\./i.test(String(s || ''));
