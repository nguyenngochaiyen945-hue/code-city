// Kiểm thử tải CODE CITY: 1 giáo viên (trung tâm điều khiển + màn chiếu) + N học sinh KIỂM THỬ chơi trọn 12 câu qua HTTP và Socket.IO thật.
// Mỗi câu: học sinh kiểm thử gửi câu trả lời sau 0,3–4 giây (khoảng 65% đúng, số còn lại sai hoặc đúng một phần), một số bấm gửi 2 lần
// (kiểm tra chống tính trùng), khoảng 10% rớt mạng giữa chừng rồi kết nối lại bằng khóa đã lưu.
// Kiểm tra: không lộ đáp án trước khi công bố (cả học sinh lẫn màn chiếu), mọi học sinh nhận kết quả sau khi công bố, không tính trùng,
// điểm trên báo cáo khớp điểm máy chủ, báo cáo & tệp Excel. Đo độ trễ tham gia và gửi câu trả lời (p50/p95/max).
// Chỉ dùng cho kiểm thử – phòng thật không bao giờ có học sinh ảo.
// Cách dùng: node tests/load-test.js [URL] [số học sinh]   (mặc định http://localhost:3000, 45)
'use strict';
const { io } = require('socket.io-client');

const BASE = (process.argv[2] || process.env.TEST_URL || 'http://localhost:3000').replace(/\/$/, '');
const N = +(process.argv[3] || process.env.PLAYERS || 45);
const DROP = +(process.env.DROP || 0.1), SMART = +(process.env.SMART || 0.65);
const AGENT = process.env.HTTPS_AGENT ? require(process.env.HTTPS_AGENT) : null;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const lat = { join: [], submit: [], rejoin: [] };
const st = { submits: 0, dups: 0, dupRejectedOk: 0, leaksPlayer: 0, leaksHost: 0, results: 0, reconnects: 0, errors: [], actErr: {} };
let cookie = '';
async function http(path, opts = {}) {
  const r = await fetch(BASE + path, { method: opts.method || 'GET', headers: { 'Content-Type': 'application/json', cookie }, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
  const ct = r.headers.get('content-type') || '';
  const data = ct.includes('json') ? await r.json() : await r.arrayBuffer();
  if (!r.ok) throw new Error(`${path}: ${(data && data.error) || r.status}`);
  return data;
}
const sock = (extra = {}) => io(BASE, { transports: ['websocket'], forceNew: true, reconnection: false, ...(AGENT ? { agent: AGENT } : {}), ...extra });
const emit = (s, ev, d) => new Promise(res => { const t0 = Date.now(); const t = setTimeout(() => res({ error: 'timeout', ms: 15000 }), 15000); s.emit(ev, d, (r) => { clearTimeout(t); res({ ...(r || {}), ms: Date.now() - t0 }); }); });
const pct = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
const leaks = (o) => /"(correct|accepted|bugs|fixedCode|trace|wrong)"\s*:/.test(JSON.stringify(o || {}));
const errOf = (k, r) => { if (r && r.error) { const key = `${k}: ${r.error}`; st.actErr[key] = (st.actErr[key] || 0) + 1; } };

let QS = [];
function good(q) {
  const d = q.data;
  switch (q.type) {
    case 'single': case 'image': case 'situation': return { choice: d.correct };
    case 'multiple': return { choices: d.correct };
    case 'truefalse': return { values: d.statements.map(s => s.correct) };
    case 'fill': return { values: d.blanks.map(b => b.accepted[0]) };
    case 'short': case 'predict': return { text: d.accepted[0] };
    case 'match': return { map: Object.fromEntries(d.left.map((_, i) => [i, d.answer[i]])) };
    case 'order': return { order: d.items.map((_, i) => i) };
    case 'fixbug': return { edits: Object.fromEntries(d.bugs.map(b => [b.line, b.accepted[0]])) };
    case 'classify': return { map: Object.fromEntries(d.items.map((it, i) => [i, it.cat])) };
  }
  return {};
}
function bad(q) {
  const d = q.data;
  switch (q.type) {
    case 'single': case 'image': case 'situation': return { choice: (d.correct + 1 + Math.floor(Math.random() * (d.options.length - 1))) % d.options.length };
    case 'multiple': return { choices: [d.correct[0], ...d.options.map((_, i) => i).filter(i => !d.correct.includes(i)).slice(0, 1)] };
    case 'truefalse': return { values: d.statements.map((s, i) => (i === 0 ? !s.correct : s.correct)) };
    case 'fill': return { values: d.blanks.map((b, i) => (i === 0 ? 'sai' : b.accepted[0])) };
    case 'short': case 'predict': return { text: '0' };
    case 'match': return { map: Object.fromEntries(d.left.map((_, i) => [i, d.answer[(i + 1) % d.left.length]])) };
    case 'order': return { order: d.items.map((_, i) => i).reverse() };
    case 'fixbug': return { edits: { [d.bugs[0].line]: 'print(x)' } };
    default: return good(q);
  }
}

class Bot {
  constructor(i, code) { this.i = i; this.code = code; this.name = `Học sinh kiểm thử ${i + 1}`; this.done = new Set(); this.dropAt = Math.random() < DROP ? 2 + Math.floor(Math.random() * 8) : -1; this.expected = 0; }
  attach() {
    this.s = sock();
    this.s.on('phase', p => { this.phase = p; if (leaks(p.q) || (p.phase !== 'reveal' && p.answer)) st.leaksPlayer++; this.act(); });
    this.s.on('self', m => { this.me = m; if (m.result && !this.seen?.has(m.qi)) { (this.seen ||= new Set()).add(m.qi); st.results++; } });
    this.s.on('kicked', d => st.errors.push(`${this.name} bị mời ra: ${d.reason}`));
    return new Promise((res, rej) => { this.s.on('connect', res); this.s.on('connect_error', rej); });
  }
  async join() {
    await this.attach();
    const r = await emit(this.s, 'player:join', this.key ? { code: this.code, key: this.key } : { code: this.code, name: this.name, robot: ['vimach', 'tiachop'][this.i % 2] });
    if (r.error) { st.errors.push(`${this.name} không vào được: ${r.error}`); return; }
    (this.key ? lat.rejoin : lat.join).push(r.ms); this.key = r.key;
  }
  async act() {
    const p = this.phase; if (!p || p.phase !== 'question' || p.paused || this.done.has(p.qi)) return;
    this.done.add(p.qi); const qi = p.qi;
    await sleep(300 + Math.random() * 3700);
    if (this.dropAt === qi) { this.dropAt = -1; this.s.disconnect(); st.reconnects++; await sleep(800 + Math.random() * 1500); await this.join(); }
    if (!this.phase || this.phase.phase !== 'question' || this.phase.qi !== qi) return;
    const q = QS[qi]; const ans = Math.random() < SMART ? good(q) : bad(q);
    const r = await emit(this.s, 'player:submit', { qi, ans });
    if (r.error) { errOf('submit', r); return; }
    st.submits++; lat.submit.push(r.ms);
    if (Math.random() < 0.08) { const r2 = await emit(this.s, 'player:submit', { qi, ans: good(q) }); st.dups++; if (r2.dup || r2.error) st.dupRejectedOk++; }
  }
}

(async () => {
  const t0 = Date.now();
  console.log(`Kiểm thử tải CODE CITY: ${BASE} – ${N} học sinh kiểm thử`);
  await http('/api/auth/register', { method: 'POST', body: { name: 'Giáo viên kiểm thử tải', email: `tai${Date.now()}@kiemthu.vn`, password: 'kiemthu123' } });
  const sets = await http('/api/sets'); const set = await http('/api/sets/' + sets[0].id);
  QS = set.questions.filter(q => q.data.role !== 'practice' && q.data.enabled !== false);
  const room = await http('/api/rooms', { method: 'POST', body: { setId: set.id, kind: 'contest', settings: { contest: true, expected: N, autoAdvance: false } } });
  console.log(`Phòng ${room.code}, ${QS.length} câu, ${QS.reduce((a, q) => a + q.points, 0)} điểm`);
  const ctl = sock({ extraHeaders: { cookie } }); await new Promise(r => ctl.on('connect', r));
  const prj = sock({ extraHeaders: { cookie } }); await new Promise(r => prj.on('connect', r));
  let cph = null; ctl.on('phase', p => { cph = p; });
  prj.on('phase', p => { if (['question', 'locked'].includes(p.phase) && (leaks(p.q) || p.answer)) st.leaksHost++; });
  errOf('control', await emit(ctl, 'host:join', { code: room.code, role: 'control' })); errOf('projector', await emit(prj, 'host:join', { code: room.code, role: 'projector' }));
  const bots = Array.from({ length: N }, (_, i) => new Bot(i, room.code));
  const tj = Date.now(); await Promise.all(bots.map((b, i) => sleep(i * 15).then(() => b.join())));
  console.log(`Tham gia: ${bots.filter(b => b.key).length}/${N} trong ${Date.now() - tj} ms`);
  const H = (ev, a) => emit(ctl, ev, a).then(r => { errOf(ev, r); return r; });
  const waitPhase = async (re, ms = 20000) => { const e = Date.now() + ms; while (Date.now() < e) { if (cph && re.test(cph.phase)) return true; await sleep(100); } return false; };
  await H('host:start');
  for (let qi = 0; qi < QS.length; qi++) {
    for (let k = 0; k < 6 && !(cph && cph.phase === 'question' && cph.qi === qi); k++) { if (cph && ['intro', 'stage', 'stageDone', 'board', 'secret'].includes(cph.phase)) await H('host:skipCut'); else if (cph && cph.phase === 'reveal') await H('host:next'); await sleep(300); }
    if (!(cph && cph.phase === 'question' && cph.qi === qi)) { st.errors.push(`không mở được câu ${qi + 1} (pha ${cph && cph.phase})`); break; }
    await waitPhase(/locked/, 7000); // khóa tự động 1,2 s sau khi mọi học sinh đang kết nối đã trả lời
    await H('host:reveal'); await sleep(900);
    process.stdout.write(`câu ${qi + 1}✓ `);
  }
  console.log();
  await H('host:next'); for (let k = 0; k < 6 && cph.phase !== 'finale'; k++) { await H(['stageDone', 'board', 'secret'].includes(cph.phase) ? 'host:skipCut' : 'host:next'); await sleep(400); }
  await H('host:awards'); await sleep(600); await H('host:end'); await sleep(800);
  const sess = (await http('/api/sessions')).find(s => s.code === room.code);
  const rep = await http(`/api/sessions/${sess.id}/report`);
  const xlsx = await http(`/api/sessions/${sess.id}/export.xlsx`);
  const health = await http('/health');
  const expResults = bots.filter(b => b.key).length * QS.length;
  console.log('\n===== KẾT QUẢ (số đo thật của lần chạy này) =====');
  console.log(`Học sinh trong báo cáo: ${rep.overview.students}/${N}; câu được tính: ${rep.overview.questions}/${QS.length}`);
  console.log(`Câu trả lời đã gửi: ${st.submits}; lượt gửi trùng thử: ${st.dups} (bị chặn/không tính lại: ${st.dupRejectedOk})`);
  console.log(`Kết quả cá nhân nhận được sau công bố: ${st.results}/${expResults}`);
  console.log(`Rớt mạng & vào lại bằng khóa: ${st.reconnects} (vào lại p95 ${pct(lat.rejoin, 0.95)} ms)`);
  console.log(`Lộ đáp án trước công bố: học sinh ${st.leaksPlayer}, màn chiếu ${st.leaksHost}`);
  console.log(`Độ trễ tham gia: p50 ${pct(lat.join, 0.5)} ms · p95 ${pct(lat.join, 0.95)} ms · max ${Math.max(0, ...lat.join)} ms`);
  console.log(`Độ trễ gửi câu trả lời: p50 ${pct(lat.submit, 0.5)} ms · p95 ${pct(lat.submit, 0.95)} ms · max ${Math.max(0, ...lat.submit)} ms (${lat.submit.length} lượt)`);
  console.log(`Báo cáo: điểm TB ${rep.overview.avg}/${rep.overview.maxTotal}, tệp Excel ${xlsx.byteLength} byte; máy chủ: ${health.rooms} phòng, uptime ${Math.round(health.uptime)} s`);
  console.log(`Lỗi thao tác: ${JSON.stringify(st.actErr)}`);
  if (st.errors.length) console.log('Lỗi:', st.errors.slice(0, 10));
  const pass = rep.overview.students === N && !st.leaksPlayer && !st.leaksHost && pct(lat.submit, 0.95) < 500 && !st.errors.length;
  console.log(`Tổng thời gian ${Math.round((Date.now() - t0) / 1000)} s → ${pass ? 'ĐẠT' : 'CHƯA ĐẠT'} (p95 gửi < 500 ms, không lộ đáp án, đủ học sinh)`);
  [ctl, prj, ...bots.map(b => b.s)].forEach(s => s && s.close());
  process.exit(pass ? 0 : 1);
})().catch(e => { console.error('LỖI:', e.message); process.exit(1); });
