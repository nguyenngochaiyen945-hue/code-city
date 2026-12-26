// Báo cáo học tập CODE CITY: theo câu, theo học sinh, theo mức độ, theo nhóm kiến thức, bản đồ tri thức của lớp
'use strict';
const XLSX = require('xlsx');
const C = require('../public/js/shared/city.mjs');
const { db } = require('./db');

const pct = (a, b) => (b ? Math.round(a / b * 1000) / 10 : 0);
const r1 = (x) => Math.round(x * 10) / 10;

function buildReport(sessionId, teacherId, opts = {}) {
  const s = db.prepare('SELECT * FROM game_sessions WHERE id=? AND teacher_id=?').get(sessionId, teacherId);
  if (!s) return null;
  const settings = JSON.parse(s.settings || '{}');
  const snap = JSON.parse(s.questions_snapshot || '{}');
  const qs = snap.contest || [];
  const info = (() => { try { return JSON.parse(s.case_info || '{}'); } catch { return {}; } })();
  const skipped = new Set(info.skipped || []);
  const th = { master: +opts.master || (settings.thresholds && settings.thresholds.master) || 80, ok: +opts.ok || (settings.thresholds && settings.thresholds.ok) || 50 };
  const players = db.prepare('SELECT * FROM session_players WHERE session_id=? ORDER BY id').all(sessionId);
  const ans = db.prepare('SELECT * FROM answers WHERE session_id=?').all(sessionId);
  const main = new Map(); const prac = new Map(); const retry = new Map();
  for (const a of ans) { const m = a.round === 'practice' ? prac : a.round === 'retry' ? retry : main; m.set(a.player_id + ':' + a.q_index, a); }
  const opened = new Set([...ans.filter(a => a.round === 'main').map(a => a.q_index), ...(Array.isArray(info.opened) ? info.opened : [])]);
  // câu được tính: đã mở (có ít nhất 1 câu trả lời) hoặc buổi luyện tập; câu bị bỏ qua không tính
  const valid = qs.map((q, i) => i).filter(i => !skipped.has(i) && (s.kind === 'practice' || opened.has(i)));
  const maxTotal = valid.reduce((a, i) => a + qs[i].points, 0);
  const meta = (a) => { try { return JSON.parse(a.teacher_comment || '{}'); } catch { return {}; } };

  const questions = qs.map((q, i) => {
    const list = players.map(p => main.get(p.id + ':' + i)).filter(Boolean);
    const dist = {}; const hints = {};
    let correct = 0, partial = 0, sum = 0;
    for (const a of list) { const m = meta(a); dist[m.key || ''] = (dist[m.key || ''] || 0) + 1; for (const h of m.wrong || []) hints[h] = (hints[h] || 0) + 1; if (a.is_correct) correct++; else if (a.ratio > 0) partial++; sum += a.points; }
    const n = players.length;
    return { n: i + 1, id: q.id, type: q.type, typeName: (C.TYPES[q.type] || {}).name, level: q.level, levelName: C.LEVELS[q.level].name, points: q.points, groups: (q.data.groups || []).map(g => C.GROUPS[g]),
      text: q.data.text, skipped: skipped.has(i), counted: valid.includes(i), answered: list.length, missing: n - list.length, correct, partial, wrong: list.length - correct - partial,
      correctPct: pct(correct, list.length), avg: n ? r1(sum / n) : 0, avgPct: pct(sum, n * q.points),
      dist: Object.entries(dist).map(([k, v]) => ({ label: C.keyLabel(q, k), n: v })).sort((a, b) => b.n - a.n).slice(0, 8),
      common: Object.entries(hints).map(([h, v]) => ({ hint: h, n: v })).sort((a, b) => b.n - a.n).slice(0, 4),
      answer: C.answerView(q).text || '', explanation: q.data.explanation || '' };
  });

  const byLevelMax = {}; const byGroupMax = {};
  for (const i of valid) { const q = qs[i]; byLevelMax[q.level] = (byLevelMax[q.level] || 0) + q.points; for (const g of q.data.groups || []) byGroupMax[g] = (byGroupMax[g] || 0) + q.points; }
  const students = players.map(p => {
    const per = qs.map((q, i) => { const a = main.get(p.id + ':' + i); return a ? r1(a.points) : null; });
    let total = 0, correct = 0, wrong = 0, unanswered = 0; const lv = {}; const gr = {};
    for (const i of valid) {
      const a = main.get(p.id + ':' + i); const v = a ? a.points : 0; total += v;
      if (!a) unanswered++; else if (a.is_correct) correct++; else wrong++;
      lv[qs[i].level] = (lv[qs[i].level] || 0) + v; for (const g of qs[i].data.groups || []) gr[g] = (gr[g] || 0) + v;
    }
    const practiceOk = qs.map((q, i) => prac.get(p.id + ':' + i)).filter(Boolean);
    const detail = (() => { try { return JSON.parse(p.race_detail || '{}'); } catch { return {}; } })();
    return { id: p.id, name: p.name, sid: p.student_code, robot: p.hero, sim: !!detail.sim, badges: detail.badges || [], per, total: r1(total), pct: pct(total, maxTotal), correct, wrong, unanswered,
      levels: Object.fromEntries(Object.keys(byLevelMax).map(l => [l, r1(lv[l] || 0)])), groups: Object.fromEntries(Object.keys(byGroupMax).map(g => [g, r1(gr[g] || 0)])),
      practice: practiceOk.length, practiceCorrect: practiceOk.filter(a => a.is_correct).length, retried: qs.filter((q, i) => retry.has(p.id + ':' + i)).length, retryFixed: qs.filter((q, i) => { const a = retry.get(p.id + ':' + i); return a && a.is_correct; }).length };
  });
  // xếp hạng – đồng hạng khi bằng điểm
  const sorted = [...students].sort((a, b) => b.total - a.total);
  let rank = 0, last = null; sorted.forEach((x, i) => { if (x.total !== last) { rank = i + 1; last = x.total; } x.rank = rank; });

  const n = students.length; const totals = students.map(x => x.total);
  const level = Object.keys(byLevelMax).map(l => { const got = students.reduce((a, x) => a + (x.levels[l] || 0), 0); return { level: +l, name: C.LEVELS[l].name, max: byLevelMax[l], avg: n ? r1(got / n) : 0, pct: pct(got, n * byLevelMax[l]) }; });
  const status = (p) => (p >= th.master ? 'Nắm vững' : p >= th.ok ? 'Đạt yêu cầu' : 'Cần củng cố');
  const groups = Object.keys(C.GROUPS).filter(g => byGroupMax[g]).map(g => { const got = students.reduce((a, x) => a + (x.groups[g] || 0), 0); const p = pct(got, n * byGroupMax[g]); return { key: g, name: C.GROUPS[g], max: byGroupMax[g], avg: n ? r1(got / n) : 0, pct: p, status: status(p), questions: valid.filter(i => (qs[i].data.groups || []).includes(g)).map(i => i + 1) }; });
  const bins = [0, 0, 0, 0, 0]; for (const x of students) bins[Math.min(4, Math.floor(x.pct / 20))]++;
  const reinforce = [];
  for (const g of groups.filter(g => g.status === 'Cần củng cố')) reinforce.push(`Nhóm "${g.name}" mới đạt ${g.pct}% (các câu ${g.questions.join(', ')}).`);
  for (const q of questions.filter(q => q.counted && q.answered && q.correctPct < th.ok)) reinforce.push(`Câu ${q.n} (${q.typeName}): ${q.correctPct}% làm đúng${q.common[0] ? ` – lỗi thường gặp: ${q.common[0].hint}` : ''}.`);
  // id trong danh hiệu là số thứ tự vào phòng (1, 2, 3…), trùng thứ tự các dòng session_players
  const byOrder = players.map(p => p.name);
  const titles = (info.titles || []).map(t => ({ key: t.key, name: (C.TITLES[t.key] || {}).name || t.key, players: t.players.map(id => byOrder[id - 1]).filter(Boolean) }));

  return {
    session: { id: s.id, code: s.code, title: s.set_title, kind: s.kind || 'contest', status: s.status, created_at: s.created_at, started_at: s.started_at, ended_at: s.ended_at, className: settings.className || '', rehearsal: s.kind === 'rehearsal' },
    thresholds: th,
    overview: { students: n, questions: valid.length, maxTotal, avg: n ? r1(totals.reduce((a, b) => a + b, 0) / n) : 0, top: n ? Math.max(...totals) : 0, low: n ? Math.min(...totals) : 0, completion: pct(students.reduce((a, x) => a + x.correct + x.wrong, 0), n * valid.length), avgPct: pct(totals.reduce((a, b) => a + b, 0), n * maxTotal), energy: info.energy ?? null, distribution: bins.map((v, i) => ({ label: `${i * 20}–${i === 4 ? 100 : i * 20 + 19}%`, n: v })) },
    questions, students: sorted, levels: level, groups, reinforce, titles,
  };
}

function rowsOf(r) {
  const qh = r.questions.map(q => `Câu ${q.n} (${q.points})`);
  const head = ['Hạng', 'Họ tên', 'Mã HS', ...qh, 'Tổng điểm', '% điểm', 'Đúng', 'Sai', 'Chưa trả lời', ...r.levels.map(l => `Mức ${l.name}`), ...r.groups.map(g => g.name)];
  const body = r.students.map(x => [x.rank, x.name, x.sid, ...x.per.map(v => (v == null ? '' : v)), x.total, x.pct, x.correct, x.wrong, x.unanswered, ...r.levels.map(l => x.levels[l.level] ?? 0), ...r.groups.map(g => x.groups[g.key] ?? 0)]);
  return [head, ...body];
}
function toXlsx(r) {
  const wb = XLSX.utils.book_new();
  const info = [['CODE CITY – BÁO CÁO HỌC TẬP' + (r.session.rehearsal ? ' (DIỄN TẬP – không phải kết quả thật)' : '')], ['Bộ câu hỏi', r.session.title], ['Mã phòng', r.session.code], ['Lớp', r.session.className], ['Ngày', new Date(r.session.created_at).toLocaleString('vi-VN')],
    ['Số học sinh', r.overview.students], ['Số câu tính điểm', r.overview.questions], ['Điểm tối đa', r.overview.maxTotal], ['Điểm trung bình', r.overview.avg], ['Điểm cao nhất', r.overview.top], ['Tỉ lệ hoàn thành (%)', r.overview.completion], [],
    ['Danh hiệu'], ...r.titles.map(t => [t.name, t.players.join(', ')]), [], ['Nội dung cần củng cố'], ...r.reinforce.map(x => [x])];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(info), 'Tong quan');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rowsOf(r)), 'Theo hoc sinh');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Câu', 'Dạng', 'Mức độ', 'Điểm', 'Đã trả lời', 'Chưa trả lời', 'Đúng', 'Đúng một phần', 'Sai', '% đúng', 'Điểm TB', 'Đáp án', 'Lỗi thường gặp', 'Bỏ qua'],
    ...r.questions.map(q => [q.n, q.typeName, q.levelName, q.points, q.answered, q.missing, q.correct, q.partial, q.wrong, q.correctPct, q.avg, q.answer, q.common.map(c => `${c.hint} (${c.n})`).join('; '), q.skipped ? 'Có' : ''])]), 'Theo cau hoi');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Mức độ', 'Điểm tối đa', 'Điểm TB', '% đạt'], ...r.levels.map(l => [l.name, l.max, l.avg, l.pct]), [], ['Nhóm kiến thức', 'Điểm tối đa', 'Điểm TB', '% đạt', 'Đánh giá', 'Câu'], ...r.groups.map(g => [g.name, g.max, g.avg, g.pct, g.status, g.questions.join(', ')])]), 'Muc do - Nhom');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}
function toCsv(r) {
  const esc = (v) => { v = String(v ?? ''); return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  return '\ufeff' + rowsOf(r).map(row => row.map(esc).join(',')).join('\r\n');
}
module.exports = { buildReport, toXlsx, toCsv };
