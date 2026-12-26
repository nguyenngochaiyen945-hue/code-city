// Kiểm thử toàn bộ CODE CITY: tự khởi động máy chủ trên thư mục dữ liệu tạm rồi kiểm tra tài khoản, ngân hàng 12 dạng,
// nhập/xuất Excel-CSV-JSON, phòng có QR, phân quyền, một lượt hội thi 12 câu với học sinh KIỂM THỬ (chỉ có trong kiểm thử),
// chống lộ đáp án, chống cộng điểm trùng, kết nối lại, đồng hạng, câu luyện tập tương tự, chế độ luyện tập, diễn tập, báo cáo và tệp xuất.
// Cách dùng: npm test
'use strict';
const { spawn } = require('node:child_process');
const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
const { io } = require('socket.io-client');
const XLSX = require('xlsx');
const C = require('../public/js/shared/city.mjs');

const ROOT = path.join(__dirname, '..');
const PORT = 3700 + Math.floor(Math.random() * 200); const BASE = `http://localhost:${PORT}`;
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'codecity-test-'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let pass = 0; const fails = [];
const ok = (cond, msg) => { if (cond) pass++; else { fails.push(msg); console.log('  ✗ ' + msg); } };
const jar = { t: '', s: '' };
async function http(p, o = {}, who = 't') {
  const r = await fetch(BASE + p, { method: o.method || 'GET', headers: { ...(o.form ? {} : { 'Content-Type': 'application/json' }), cookie: jar[who] }, body: o.form || (o.body ? JSON.stringify(o.body) : undefined) });
  const sc = r.headers.get('set-cookie'); if (sc) jar[who] = sc.split(';')[0];
  const ct = r.headers.get('content-type') || '';
  return { status: r.status, data: ct.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer()), type: ct };
}
const connect = async (extra = {}) => { const s = io(BASE, { transports: ['websocket'], forceNew: true, ...extra }); await new Promise(r => s.on('connect', r)); return s; };
const emit = (s, ev, arg) => new Promise(res => { const t = setTimeout(() => res({ error: 'timeout' }), 8000); s.emit(ev, arg, (r) => { clearTimeout(t); res(r || {}); }); });
const waitFor = async (fn, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { if (fn()) return true; await sleep(40); } return false; };

// câu trả lời đúng theo đáp án gốc (dùng chỉ số gốc như máy chủ)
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
}
const leaks = (obj) => { const s = JSON.stringify(obj || {}); return /"(correct|accepted|answer|bugs|fixedCode|trace|wrong)"\s*:/.test(s.replace(/"answer":null/g, '')); };

(async () => {
  const srv = spawn(process.execPath, ['--no-warnings', 'server/index.js'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT), DATA_DIR: DATA, DATABASE_URL: '', PUBLIC_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; srv.stdout.on('data', d => { log += d; }); srv.stderr.on('data', d => { log += d; });
  const socks = [];
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(BASE + '/health')).ok) break; } catch { /* chờ */ } await sleep(150); }
    console.log('1. Trang & tài khoản');
    for (const p of ['/', '/play', '/giao-vien', '/trinh-chieu', '/dieu-khien', '/du-phong', '/js/shared/city.mjs', '/health']) ok((await fetch(BASE + p)).ok, `tải ${p}`);
    ok((await http('/api/sets')).status === 401, 'API giáo viên yêu cầu đăng nhập');
    ok((await http('/api/auth/register', { method: 'POST', body: { email: 'gv@test.vn', name: 'Cô Kiểm Thử', password: 'matkhau1' } })).status === 200, 'đăng ký giáo viên');
    ok((await http('/api/auth/register', { method: 'POST', body: { email: 'gv2@test.vn', name: 'Thầy Khác', password: 'matkhau2' } }, 's')).status === 200, 'đăng ký giáo viên thứ hai');
    ok((await http('/api/auth/login', { method: 'POST', body: { email: 'gv@test.vn', password: 'sai' } }, 'x')).status === 400, 'từ chối sai mật khẩu');
    const meta = (await http('/api/meta')).data;
    ok(Object.keys(meta.types).length >= 12, 'có ít nhất 12 dạng câu hỏi');
    ok(Object.keys(meta.robots).length >= 12, 'có ít nhất 12 robot');

    console.log('2. Bộ 12 câu mặc định');
    const sets = (await http('/api/sets')).data; ok(sets.length === 1, 'giáo viên mới có sẵn bộ CODE CITY');
    const sid = sets[0].id; let set = (await http(`/api/sets/${sid}`)).data;
    ok(set.summary.contest === 12 && set.summary.points === 3000 && set.summary.seconds === 315, `12 câu – 3000 điểm – 315 giây (${set.summary.contest}/${set.summary.points}/${set.summary.seconds})`);
    ok(JSON.stringify(set.summary.levels) === JSON.stringify({ 1: 2, 2: 5, 3: 2, 4: 3 }), 'phân bố mức độ 2/5/2/3');
    ok(set.summary.practice >= 5, 'có câu luyện tập tương tự');
    const contestQs = set.questions.filter(q => q.data.role !== 'practice');
    ok(contestQs.map(q => q.type).join(',') === 'single,single,single,single,multiple,truefalse,fill,match,order,predict,single,fixbug', 'đúng thứ tự dạng 12 câu');
    for (const q of contestQs) { const g = C.grade(q, good(q)); ok(g.correct && g.points === q.points, `câu ${q.position + 1} chấm đúng đáp án chuẩn`); }

    console.log('3. Ngân hàng: thêm, sửa, nhân bản, tắt, sắp xếp, phân quyền');
    const mine = (await http('/api/sets', { method: 'POST', body: { title: 'Bộ kiểm thử' } })).data; const s2 = mine.id;
    const samples = {
      single: { type: 'single', level: 1, data: { text: 'Hàm nhập?', options: [{ text: 'input()' }, { text: 'print()' }], correct: 0 } },
      multiple: { type: 'multiple', level: 2, data: { text: 'Hàm chuyển kiểu?', options: [{ text: 'int()' }, { text: 'float()' }, { text: 'print()' }], correct: [0, 1] } },
      truefalse: { type: 'truefalse', data: { text: 'Nhận định', statements: [{ text: 'print() in ra', correct: true }, { text: 'input() trả về số', correct: false }] } },
      fill: { type: 'fill', data: { text: 'Điền', blanks: [{ label: 'Hàm', accepted: ['input'] }] } },
      short: { type: 'short', data: { text: 'Tên hàm in?', accepted: ['print', 'print()'] } },
      match: { type: 'match', data: { text: 'Ghép', left: ['input()', 'print()'], right: ['Nhập', 'In'], answer: [0, 1] } },
      order: { type: 'order', data: { text: 'Sắp xếp', items: ['a = input()', 'b = int(a)', 'print(b)'] } },
      predict: { type: 'predict', data: { text: 'Kết quả?', code: 'print(2 + 3)', accepted: ['5'] } },
      fixbug: { type: 'fixbug', data: { text: 'Sửa lỗi', code: 'x = input()\nprint(x + 1)', bugs: [{ line: 0, accepted: ['x = int(input())'] }] } },
      image: { type: 'image', data: { text: 'Hình gì?', media: { type: 'image', url: '/img/logo.svg' }, options: [{ text: 'Logo' }, { text: 'Khác' }], correct: 0 } },
      situation: { type: 'situation', data: { text: 'Tình huống', scenario: 'Robot cần nhập tuổi', options: [{ text: 'int(input())' }, { text: 'input()' }], correct: 0 } },
      classify: { type: 'classify', data: { text: 'Phân loại', categories: ['Vào', 'Ra'], items: [{ text: 'input()', cat: 0 }, { text: 'print()', cat: 1 }] } },
    };
    const ids = {};
    for (const [k, q] of Object.entries(samples)) { const r = await http(`/api/sets/${s2}/questions`, { method: 'POST', body: q }); ok(r.status === 200, `tạo câu dạng ${k} ${r.data.error || ''}`); ids[k] = r.data.id; if (r.status === 200) ok(C.grade(r.data, good(r.data)).correct, `chấm đúng dạng ${k}`); }
    ok((await http(`/api/sets/${s2}/questions`, { method: 'POST', body: { type: 'single', data: { text: '', options: [] } } })).status === 400, 'từ chối câu hỏi thiếu nội dung');
    const ed = await http(`/api/questions/${ids.single}`, { method: 'PUT', body: { ...samples.single, points: 250, time_limit: 40, data: { ...samples.single.data, text: 'Hàm nhập dữ liệu?' } } });
    ok(ed.status === 200 && ed.data.points === 250 && ed.data.time_limit === 40, 'sửa điểm và thời gian');
    ok((await http(`/api/questions/${ids.single}/duplicate`, { method: 'POST' })).status === 200, 'nhân bản câu hỏi');
    ok((await http(`/api/questions/${ids.short}/enabled`, { method: 'PATCH', body: { enabled: false } })).status === 200, 'tắt câu hỏi');
    let s2d = (await http(`/api/sets/${s2}`)).data;
    ok(s2d.summary.contest === 12 && s2d.summary.disabled === 1, 'tổng số câu tự tính lại khi tắt/nhân bản');
    const rev = s2d.questions.map(q => q.id).reverse();
    ok((await http(`/api/sets/${s2}/order`, { method: 'PUT', body: { ids: rev } })).status === 200, 'sắp xếp lại');
    s2d = (await http(`/api/sets/${s2}`)).data; ok(s2d.questions[0].id === rev[0], 'thứ tự mới được lưu');
    ok((await http(`/api/sets/${s2}`, {}, 's')).status === 400, 'giáo viên khác không xem được bộ câu hỏi');
    ok((await http(`/api/questions/${ids.single}`, { method: 'DELETE' }, 's')).status === 400, 'giáo viên khác không xóa được câu hỏi');
    ok((await http(`/api/questions/${ids.classify}`, { method: 'DELETE' })).status === 200, 'xóa câu hỏi');

    console.log('4. Nhập / xuất');
    for (const fmt of ['xlsx', 'csv', 'json']) {
      const ex = await http(`/api/sets/${sid}/export.${fmt}`); if (fmt === 'json') ex.data = Buffer.from(JSON.stringify(ex.data)); ok(ex.status === 200 && ex.data.length > 500, `xuất ${fmt}`);
      const form = new FormData(); form.append('file', new Blob([ex.data]), `bo.${fmt}`);
      const pr = await http('/api/import/parse', { method: 'POST', form });
      ok(pr.status === 200 && pr.data.questions && pr.data.questions.length === set.questions.length && !pr.data.errors.length, `nhập lại ${fmt}: ${pr.data.questions ? pr.data.questions.length : pr.data.error}`);
      if (pr.data.questions) { const back = pr.data.questions.filter(q => q.data.role !== 'practice'); ok(back.every((q, i) => C.answerView(q).text === C.answerView(contestQs[i]).text && C.grade(q, good(q)).points === contestQs[i].points), `đáp án sau khi nhập lại ${fmt} vẫn đúng`); }
    }
    const tpl = await http('/api/import/template'); ok(tpl.status === 200 && XLSX.read(tpl.data).SheetNames.length >= 2, 'tải tệp mẫu Excel');
    const bad = new FormData(); bad.append('file', new Blob(['xin chao']), 'a.txt'); ok((await http('/api/import/parse', { method: 'POST', form: bad })).status === 400, 'từ chối tệp không hỗ trợ');
    const csvBad = 'STT,Dạng,Mức độ,Nội dung,Phương án / Mục,Đáp án\n1,Một lựa chọn,1,Câu thiếu đáp án,"A. x\nB. y",\n';
    const fb = new FormData(); fb.append('file', new Blob([csvBad]), 'a.csv'); const pb = await http('/api/import/parse', { method: 'POST', form: fb });
    ok(pb.status === 200 && pb.data.errors.length === 1, 'báo lỗi dòng thiếu đáp án khi nhập');
    ok((await http(`/api/sets/${s2}/restore-default`, { method: 'POST' })).status === 200, 'khôi phục bộ 12 câu mặc định');
    s2d = (await http(`/api/sets/${s2}`)).data; ok(s2d.summary.contest === 12 && s2d.summary.points === 3000, 'sau khôi phục có đúng 12 câu – 3000 điểm');

    console.log('5. Tạo phòng hội thi, QR, phân quyền');
    const room = (await http('/api/rooms', { method: 'POST', body: { setId: sid, kind: 'contest', settings: { contest: true, board: 'stage', secret: true } } })).data;
    ok(/^\d{6}$/.test(room.code), 'mã phòng 6 chữ số');
    const info = (await http(`/api/rooms/${room.code}/info`)).data; ok(info.qr && info.qr.startsWith('data:image/png') && info.url.includes('/play?code=' + room.code), 'có QR và đường link');
    ok((await http(`/api/rooms/${room.code}/info`, {}, 's')).status === 400, 'giáo viên khác không lấy được thông tin phòng');
    ok((await http(`/api/public/room/${room.code}`, {}, 'x')).data.exists === true, 'học sinh kiểm tra được mã phòng');
    const anon = await connect(); socks.push(anon); ok((await emit(anon, 'host:join', { code: room.code })).error, 'không đăng nhập thì không điều khiển được');
    const other = await connect({ extraHeaders: { cookie: jar.s } }); socks.push(other); ok((await emit(other, 'host:join', { code: room.code, role: 'control' })).error, 'giáo viên khác không điều khiển được');
    const prj = await connect({ extraHeaders: { cookie: jar.t } }); socks.push(prj);
    const ctl = await connect({ extraHeaders: { cookie: jar.t } }); socks.push(ctl);
    const prjLog = []; prj.on('phase', p => prjLog.push(p)); prj.on('key', k => prjLog.push({ KEY: k }));
    let lastKey = null; let roster = []; let ctlPhase = null; ctl.on('key', k => { lastKey = k; }); ctl.on('roster', r => { roster = r; }); ctl.on('phase', p => { ctlPhase = p; });
    ok((await emit(prj, 'host:join', { code: room.code, role: 'projector' })).ok, 'màn chiếu vào phòng');
    ok((await emit(ctl, 'host:join', { code: room.code, role: 'control' })).ok, 'trung tâm điều khiển vào phòng');

    console.log('6. Học sinh tham gia');
    const N = 6; const pl = [];
    for (let i = 0; i < N; i++) {
      const s = await connect(); socks.push(s); const st = { s, phase: null, self: null, log: [] };
      s.on('phase', p => { st.phase = p; st.log.push(p); }); s.on('self', m => { st.self = m; }); s.on('key', k => st.log.push({ KEY: k }));
      const r = await emit(s, 'player:join', { code: room.code, name: `HS Kiểm Thử ${i + 1}`, robot: C.ROBOT_KEYS[i] }); ok(r.ok, `học sinh ${i + 1} vào phòng ${r.error || ''}`); st.key = r.key; pl.push(st);
    }
    const dupName = await connect(); socks.push(dupName); ok((await emit(dupName, 'player:join', { code: room.code, name: 'HS Kiểm Thử 1' })).error, 'chặn trùng tên');
    ok((await emit(dupName, 'player:join', { code: room.code, name: 'đồ ngu' })).error, 'chặn tên không phù hợp');
    ok((await emit(dupName, 'player:join', { code: '000000', name: 'A' })).error, 'báo mã phòng sai');
    await emit(pl[0].s, 'player:ready', { ready: true });
    ok(await waitFor(() => roster.length === N && roster.some(r => r.ready)), 'điều khiển thấy danh sách và trạng thái sẵn sàng');
    ok((await emit(pl[0].s, 'host:start')).error, 'học sinh không bắt đầu được trò chơi');

    console.log('7. Hội thi 12 câu');
    ok((await emit(ctl, 'host:start')).ok, 'bắt đầu');
    await emit(ctl, 'host:skipCut'); // giới thiệu → chặng 1
    ok(await waitFor(() => ctlPhase && ctlPhase.phase === 'stage'), 'vào hoạt cảnh chặng');
    await emit(ctl, 'host:skipCut');
    const timings = [];
    for (let qi = 0; qi < 12; qi++) {
      ok(await waitFor(() => ctlPhase && ctlPhase.phase === 'question' && ctlPhase.qi === qi), `mở câu ${qi + 1}`);
      const q = contestQs[qi];
      await waitFor(() => pl.every(p => p.phase && p.phase.phase === 'question' && p.phase.qi === qi));
      ok(pl.every(p => !leaks(p.phase.q)) && !leaks(ctlPhase.q), `câu ${qi + 1}: học sinh và màn chiếu không nhận đáp án trước khi công bố`);
      ok(lastKey && lastKey.qi === qi && lastKey.answer, `câu ${qi + 1}: trung tâm điều khiển có đáp án`);
      if (qi === 0) {
        // nộp sai câu trả lời kiểu dữ liệu & vượt độ dài → máy chủ làm sạch
        const r = await emit(pl[5].s, 'player:submit', { qi, ans: { choice: 'abc', junk: 'x'.repeat(5000) } }); ok(r.ok, 'nhận câu trả lời rác mà không lỗi');
        await sleep(200); const r2 = await emit(pl[5].s, 'player:submit', { qi, ans: good(q) }); ok(r2.dup, 'nộp lại không được tính lần hai');
      }
      for (let i = 0; i < N; i++) {
        if (i === 5) continue; if (i === 4 && qi % 2 === 1) continue; // học sinh 5 bỏ một số câu
        let ans = good(q);
        if (i === 3) ans = qi < 6 ? good(q) : {}; // đúng nửa đầu, bỏ trống nửa sau (vẫn nộp)
        if (i === 2 && qi === 2) ans = { choice: q.data.options.findIndex(o => o.text === 'int') }; // sai có lỗi thường gặp
        if (i === 2 && qi === 9) ans = { text: '30' };
        const t0 = Date.now(); const r = await emit(pl[i].s, 'player:submit', { qi, ans }); timings.push(Date.now() - t0);
        ok(r.ok && r.recorded, `câu ${qi + 1}: HS ${i + 1} được ghi nhận ${r.error || ''}`);
        if (i === 0 && qi === 0) { await sleep(200); const d = await emit(pl[0].s, 'player:submit', { qi, ans }); ok(d.dup, 'chống cộng điểm trùng'); }
      }
      if (qi === 1) {
        // kết nối lại giữa chừng bằng mã phiên cũ
        pl[1].s.disconnect(); const s = await connect(); socks.push(s); const st = pl[1]; st.s = s; s.on('phase', p => { st.phase = p; }); s.on('self', m => { st.self = m; });
        const r = await emit(s, 'player:join', { code: room.code, key: st.key }); ok(r.ok && r.key === st.key, 'kết nối lại giữ nguyên người chơi');
        ok(await waitFor(() => st.self && st.self.answered === true), 'kết nối lại thấy câu trả lời đã ghi nhận');
      }
      if (qi === 4) { ok((await emit(ctl, 'host:pause')).ok, 'tạm dừng'); ok((await emit(pl[5].s, 'player:submit', { qi, ans: good(q) })).error, 'tạm dừng thì không nộp được'); ok((await emit(ctl, 'host:extend', 20)).ok, 'gia hạn khi tạm dừng'); ok((await emit(ctl, 'host:resume')).ok, 'tiếp tục'); }
      ok(await waitFor(() => roster.filter(r => r.answered).length >= (qi === 0 ? 6 : 4)), `câu ${qi + 1}: điều khiển thấy số học sinh đã trả lời`);
      if (qi === 0) ok(prjLog.every(x => !x.KEY), 'màn chiếu không bao giờ nhận gói đáp án của điều khiển');
      const lr = await emit(ctl, 'host:lockAnswers'); ok(lr.ok || /Không có câu/.test(lr.error || ''), 'khóa câu trả lời');
      ok((await emit(pl[5].s, 'player:submit', { qi, ans: good(q) })).error, 'hết giờ thì không nộp được');
      ok((await emit(ctl, 'host:reveal')).ok, `công bố câu ${qi + 1}`);
      ok(await waitFor(() => ctlPhase.phase === 'reveal' && ctlPhase.answer && ctlPhase.stats), 'màn chiếu có đáp án + thống kê sau khi công bố');
      const st = ctlPhase.stats;
      if (qi === 2) { ok(st.common.length && /kiểu str/i.test(st.common[0].hint), 'gợi ý lỗi thường gặp đúng với sai lầm đã định nghĩa'); }
      if (qi === 0) { ok(st.answered === 6 && st.correct === 5, `thống kê câu 1: ${st.answered}/${st.correct}`); }
      ok(await waitFor(() => pl[0].self && pl[0].self.result && pl[0].self.result.points === q.points), `câu ${qi + 1}: học sinh thấy điểm của mình sau công bố`);
      if (qi === 2) {
        ok(ctlPhase.hasSimilar, 'câu 3 có câu luyện tập tương tự');
        ok((await emit(ctl, 'host:practice')).ok, 'mở câu luyện tập tương tự');
        await waitFor(() => pl[2].phase.phase === 'practiceQ'); const pq = pl[2].phase.q; ok(pq && pq.practice && !leaks(pq), 'học sinh nhận câu luyện tập không kèm đáp án');
        const practiceQ = set.questions.find(x => x.data.role === 'practice' && x.data.similarTo === 3);
        ok((await emit(pl[2].s, 'player:submit', { ans: good(practiceQ) })).recorded, 'nộp câu luyện tập');
        const before = pl[2].self.total;
        await emit(ctl, 'host:next'); await sleep(150); ok(pl[2].self.total === before, 'câu luyện tập không đổi điểm thi đua');
      }
      if (qi === 5) {
        // tổ chức lại câu hỏi
        ok((await emit(ctl, 'host:retry')).ok, 'tổ chức lại câu hỏi (sự cố kỹ thuật)');
        ok(await waitFor(() => ctlPhase.phase === 'question' && pl[0].self.answered === false && !pl[0].self.result), 'câu trả lời cũ của câu đó được xóa');
        for (let i = 0; i < 5; i++) { if (i === 4) continue; await emit(pl[i].s, 'player:submit', { qi, ans: good(q) }); }
        await emit(ctl, 'host:lockAnswers'); await emit(ctl, 'host:reveal'); await waitFor(() => ctlPhase.phase === 'reveal');
      }
      await emit(ctl, 'host:next');
      if ((qi + 1) % 3 === 0) {
        ok(await waitFor(() => ctlPhase.phase === 'stageDone'), `hoàn thành chặng ${(qi + 1) / 3}`);
        ok(ctlPhase.energy && ctlPhase.energy.stage[(qi + 1) / 3 - 1].done, 'thành phố khôi phục theo kết quả chặng');
        if (qi < 11) {
          await emit(ctl, 'host:next'); ok(await waitFor(() => ctlPhase.phase === 'board'), 'bảng xếp hạng sau chặng (khi giáo viên chọn)');
          ok(ctlPhase.leaderboard && ctlPhase.leaderboard.every(x => !('sid' in x)), 'bảng xếp hạng không hiện mã học sinh');
          await emit(ctl, 'host:next'); ok(await waitFor(() => ctlPhase.phase === 'secret'), 'nhiệm vụ bí mật giữa chặng');
          ok(!leaks(ctlPhase.secret), 'nhiệm vụ bí mật không lộ đáp án');
          const sc = C.SECRETS[ctlPhase.stage % 3]; const rr = await emit(pl[0].s, 'player:secret', { choice: sc.correct }); ok(rr.ok && rr.badge, 'nhận huy hiệu từ nhiệm vụ bí mật');
          const before = pl[0].self.total; await emit(ctl, 'host:next'); await sleep(100); ok(pl[0].self.total === before, 'huy hiệu không cộng điểm');
          await waitFor(() => ctlPhase.phase === 'stage'); await emit(ctl, 'host:skipCut');
        } else await emit(ctl, 'host:next');
      }
    }
    ok(await waitFor(() => ctlPhase.phase === 'finale'), 'màn tổng kết');
    const res = ctlPhase.results; ok(res && res.titles.length, 'có danh hiệu');
    const top = res.titles.find(t => t.key === 'top'); ok(top && top.players.length === 2, `đồng hạng nhất được trao cùng danh hiệu (${top && top.players.map(p => p.name)})`);
    ok(!res.titles.find(t => t.key === 'progress') || res.titles.find(t => t.key === 'progress').players.every(p => p.name === 'HS Kiểm Thử 3'), 'Ngôi sao tiến bộ chỉ trao khi có dữ liệu luyện tập');
    ok(res.titles.find(t => t.key === 'progress'), 'HS sai câu 3 rồi đúng câu luyện tập → Ngôi sao tiến bộ');
    const persist = res.titles.find(t => t.key === 'persist'); ok(persist && persist.players.length >= 4, 'Chiến binh kiên trì cho học sinh làm đủ nhiệm vụ');
    const lb = ctlPhase.leaderboard; ok(lb[0].rank === 1 && lb[1].rank === 1, 'đồng hạng khi bằng điểm');
    ok(ctlPhase.energy.pct > 0 && ctlPhase.energy.pct < 100, `năng lượng thành phố theo kết quả thật (${ctlPhase.energy.pct}%)`);
    ok(await waitFor(() => pl[0].self.titles && pl[0].self.titles.length), 'học sinh thấy danh hiệu của mình');
    ok((await emit(ctl, 'host:awards')).ok, 'trao giải'); ok((await emit(ctl, 'host:end')).ok, 'kết thúc');
    const p95 = timings.sort((a, b) => a - b)[Math.floor(timings.length * 0.95)]; ok(p95 < 500, `p95 nộp bài ${p95} ms < 500 ms`);

    console.log('8. Báo cáo & xuất tệp');
    const sess = (await http('/api/sessions')).data; const ss = sess.find(x => x.code === room.code); ok(ss && ss.kind === 'contest', 'lịch sử buổi chơi');
    const rep = (await http(`/api/sessions/${ss.id}/report`)).data;
    ok(rep.overview.students === N && rep.overview.questions === 12, 'báo cáo đủ học sinh và câu hỏi');
    ok(rep.students[0].total === 3000 && rep.students[0].rank === 1, 'học sinh làm đúng tất cả được 3000');
    ok(rep.students.find(x => x.name === 'HS Kiểm Thử 6').unanswered >= 10, 'học sinh không trả lời được thống kê chưa trả lời');
    ok(rep.groups.length >= 6 && rep.groups.every(g => ['Nắm vững', 'Đạt yêu cầu', 'Cần củng cố'].includes(g.status)), 'bản đồ tri thức theo nhóm kiến thức');
    ok(rep.levels.length === 4, 'thống kê theo 4 mức độ');
    ok(rep.questions[2].common.length > 0, 'lỗi thường gặp theo câu');
    const rep2 = (await http(`/api/sessions/${ss.id}/report?master=99&ok=98`)).data; ok(rep2.groups.some(g => g.status === 'Cần củng cố'), 'thay đổi ngưỡng đánh giá');
    ok(rep.titles.length > 0 && rep.titles[0].players.length, 'báo cáo có danh hiệu');
    const xl = await http(`/api/sessions/${ss.id}/export.xlsx`); const wb = XLSX.read(xl.data); ok(wb.SheetNames.length === 4, 'xuất Excel 4 trang');
    const rows = XLSX.utils.sheet_to_json(wb.Sheets['Theo hoc sinh'], { header: 1 }); ok(rows.length === N + 1 && rows[0].includes('Tổng điểm'), 'Excel có điểm từng câu và tổng');
    const csv = await http(`/api/sessions/${ss.id}/export.csv`); ok(csv.status === 200 && csv.data.toString('utf8').includes('HS Kiểm Thử 1'), 'xuất CSV');
    ok((await http(`/api/sessions/${ss.id}/report`, {}, 's')).status === 400, 'giáo viên khác không xem được báo cáo');

    console.log('9. Chế độ luyện tập cá nhân');
    const pr = (await http('/api/rooms', { method: 'POST', body: { setId: sid, kind: 'practice' } })).data;
    const c2 = await connect({ extraHeaders: { cookie: jar.t } }); socks.push(c2); await emit(c2, 'host:join', { code: pr.code, role: 'control' });
    const ps = await connect(); socks.push(ps); let pself = null; ps.on('self', m => { pself = m; });
    await emit(ps, 'player:join', { code: pr.code, name: 'HS Luyện Tập' }); await emit(c2, 'host:start');
    ok(await waitFor(() => pself && pself.self && pself.self.q), 'học sinh nhận câu luyện tập đầu tiên');
    ok(!leaks(pself.self.q), 'câu luyện tập không lộ đáp án');
    const r1 = await emit(ps, 'player:self', { ans: { choice: (contestQs[0].data.correct + 1) % 4 } }); ok(r1.ok && r1.result.correct === false && r1.answer && r1.canRetry, 'sai → xem giải thích và được làm lại');
    const r2 = await emit(ps, 'player:self', { ans: good(contestQs[0]), retry: true }); ok(r2.ok, 'làm lại câu sai');
    ok((await emit(ps, 'player:self', { ans: good(contestQs[0]), retry: true })).error, 'chỉ làm lại một lần');
    ok((await emit(ps, 'player:selfNext')).ok, 'sang câu tiếp');
    await emit(c2, 'host:end');
    const pss = (await http('/api/sessions')).data.find(x => x.code === pr.code); ok(pss.kind === 'practice', 'buổi luyện tập được lưu riêng');

    console.log('10. Diễn tập');
    ok((await http('/api/rooms', { method: 'POST', body: { setId: sid, kind: 'contest' } })).status === 200, 'tạo phòng thường');
    const realRoom = (await http('/api/rooms/active')).data.find(r => r.kind === 'contest' && r.phase === 'lobby');
    const c3 = await connect({ extraHeaders: { cookie: jar.t } }); socks.push(c3); await emit(c3, 'host:join', { code: realRoom.code, role: 'control' });
    ok((await emit(c3, 'host:simAdd', 45)).error, 'KHÔNG thêm được học sinh mô phỏng vào phòng thật');
    const rh = (await http('/api/rooms', { method: 'POST', body: { setId: sid, kind: 'rehearsal' } })).data;
    const c4 = await connect({ extraHeaders: { cookie: jar.t } }); socks.push(c4); let rPhase = null; let rLive = null; c4.on('phase', p => { rPhase = p; }); c4.on('live', l => { rLive = l; });
    await emit(c4, 'host:join', { code: rh.code, role: 'control' });
    ok((await emit(c4, 'host:simAdd', 45)).added === 45, 'thêm 45 học sinh mô phỏng trong phòng diễn tập');
    await emit(c4, 'host:start'); await emit(c4, 'host:skipCut'); await waitFor(() => rPhase && rPhase.phase === 'stage'); await emit(c4, 'host:skipCut');
    ok(await waitFor(() => rPhase.phase === 'question' && rLive && rLive.counts.answered >= 40, 30000), `robot mô phỏng trả lời (${rLive && rLive.counts.answered}/45)`);
    await emit(c4, 'host:lockAnswers'); await emit(c4, 'host:reveal'); await waitFor(() => rPhase.phase === 'reveal');
    ok(rPhase.kind === 'rehearsal' && rPhase.stats.answered >= 40, 'thống kê diễn tập hiển thị (đánh dấu diễn tập)');
    await emit(c4, 'host:finish'); await emit(c4, 'host:end');
    const rs = (await http('/api/sessions')).data.find(x => x.code === rh.code); const rr = (await http(`/api/sessions/${rs.id}/report`)).data;
    ok(rr.session.rehearsal === true && rr.students.every(s => s.sim), 'báo cáo diễn tập được đánh dấu, không trộn với kết quả thật');

    console.log('11. Dự phòng & khóa phòng & xóa dữ liệu');
    ok((await emit(c3, 'host:fallback', true)).ok, 'bật chế độ dự phòng trên màn chiếu');
    ok((await emit(c3, 'host:lock', true)).ok, 'khóa phòng'); const late = await connect(); socks.push(late); ok((await emit(late, 'player:join', { code: realRoom.code, name: 'Đến muộn' })).error, 'phòng khóa thì không vào được');
    ok((await http(`/api/sessions/${pss.id}`, { method: 'DELETE' })).status === 200, 'xóa dữ liệu buổi chơi');
    ok((await http(`/api/sessions/${pss.id}/report`)).status === 400, 'dữ liệu đã xóa');
    ok(!/TypeError|ReferenceError|SyntaxError|RangeError|SQLITE_ERROR|is not a function|Cannot read/.test(log), 'máy chủ không lỗi: ' + (log.match(/.*(TypeError|ReferenceError|Error).*/) || [''])[0]);
  } catch (e) { fails.push('ngoại lệ: ' + e.stack); console.log(e); }
  socks.forEach(s => s.close()); srv.kill(); fs.rmSync(DATA, { recursive: true, force: true });
  console.log(`\nĐạt ${pass} kiểm tra, lỗi ${fails.length}`); if (fails.length) { console.log(fails.join('\n')); process.exit(1); }
})();
