// CODE CITY – máy chủ chính: REST API + Socket.IO + phục vụ giao diện
'use strict';
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const express = require('express');
const cookieParser = require('cookie-parser');
const multer = require('multer');
const QRCode = require('qrcode');
const bcrypt = require('bcryptjs');
const { Server } = require('socket.io');
const { db, tx, DATA_DIR } = require('./db');
const C = require('../public/js/shared/city.mjs');
const { parseWorkbook, parseJson, toWorkbook, toCsv, templateWorkbook } = require('./importer');
const { CityRoom } = require('./game/cityroom');
const reports = require('./reports');

const PORT = process.env.PORT || 3000;
const ROOT = path.join(__dirname, '..');
const app = express();
app.set('trust proxy', true);
app.disable('x-powered-by');
const server = http.createServer(app);
const io = new Server(server, { pingInterval: 10000, pingTimeout: 20000, maxHttpBufferSize: 1e6, cors: { origin: false } });

const rooms = new Map();
const now = () => Date.now();

app.use(express.json({ limit: '5mb' }));
app.use(cookieParser());
app.use((req, res, next) => { res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'same-origin'); next(); });

// ---------------- Xác thực giáo viên ----------------
const COOKIE = 'cc_token';
function teacherFromToken(token) {
  if (!token) return null;
  const row = db.prepare('SELECT t.id, t.email, t.name, t.school, a.expires_at FROM auth_tokens a JOIN teachers t ON t.id=a.teacher_id WHERE a.token=?').get(token);
  if (!row || row.expires_at < now()) return null;
  return { id: row.id, email: row.email, name: row.name, school: row.school };
}
function auth(req, res, next) {
  const t = teacherFromToken(req.cookies[COOKIE]);
  if (!t) return res.status(401).json({ error: 'Vui lòng đăng nhập.' });
  req.teacher = t; next();
}
function issueToken(res, teacherId, req) {
  const token = crypto.randomBytes(32).toString('base64url'); const ttl = 30 * 24 * 3600 * 1000;
  db.prepare('INSERT INTO auth_tokens (token, teacher_id, expires_at) VALUES (?,?,?)').run(token, teacherId, now() + ttl);
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: req.secure, maxAge: ttl });
}
const loginAttempts = new Map();
function limited(key) { const e = loginAttempts.get(key) || { n: 0, t: now() }; if (now() - e.t > 15 * 60000) { e.n = 0; e.t = now(); } e.n++; loginAttempts.set(key, e); return e.n > 20; }
const wrap = (fn) => (req, res) => { try { const r = fn(req, res); if (r && r.catch) r.catch(e => fail(res, e)); } catch (e) { fail(res, e); } };
function fail(res, e) { if (!/không|Không|Vui lòng|Chưa|Cần|Email|Mật khẩu|Dạng|Tệp|Bộ|Chỉ|Nội dung/.test(e.message || '')) console.error(e); if (!res.headersSent) res.status(400).json({ error: e.message || 'Có lỗi xảy ra.' }); }

app.post('/api/auth/register', wrap((req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const name = String(req.body.name || '').trim().slice(0, 80);
  const pw = String(req.body.password || '').normalize('NFC');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Email không hợp lệ.');
  if (!name) throw new Error('Vui lòng nhập họ tên.');
  if (pw.length < 6) throw new Error('Mật khẩu cần ít nhất 6 ký tự.');
  if (db.prepare('SELECT 1 FROM teachers WHERE email=?').get(email)) throw new Error('Email này đã được đăng ký.');
  const info = db.prepare('INSERT INTO teachers (email, name, school, pass_hash, created_at) VALUES (?,?,?,?,?)').run(email, name, String(req.body.school || '').slice(0, 120), bcrypt.hashSync(pw, 10), now());
  const id = Number(info.lastInsertRowid);
  createDefaultSet(id);
  issueToken(res, id, req); res.json({ ok: true });
}));
const pwVariants = (p) => [...new Set([p, p.normalize('NFC'), p.normalize('NFD'), p.trim(), p.trim().normalize('NFC'), p.trim().normalize('NFD')])];
const pwOk = (p, hash) => pwVariants(String(p || '')).some(v => bcrypt.compareSync(v, hash));
app.post('/api/auth/login', wrap((req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (limited(req.ip + email)) throw new Error('Bạn đăng nhập sai quá nhiều lần. Vui lòng thử lại sau 15 phút.');
  const t = db.prepare('SELECT * FROM teachers WHERE email=?').get(email);
  if (!t || !pwOk(req.body.password, t.pass_hash)) throw new Error('Email hoặc mật khẩu không đúng.');
  issueToken(res, t.id, req); res.json({ ok: true });
}));
app.post('/api/auth/logout', (req, res) => { if (req.cookies[COOKIE]) db.prepare('DELETE FROM auth_tokens WHERE token=?').run(req.cookies[COOKIE]); res.clearCookie(COOKIE); res.json({ ok: true }); });
app.get('/api/auth/me', auth, (req, res) => res.json(req.teacher));
app.put('/api/auth/me', auth, wrap((req, res) => {
  const { name, school, password, newPassword } = req.body;
  if (name) db.prepare('UPDATE teachers SET name=?, school=? WHERE id=?').run(String(name).slice(0, 80), String(school || '').slice(0, 120), req.teacher.id);
  if (newPassword) {
    const t = db.prepare('SELECT pass_hash FROM teachers WHERE id=?').get(req.teacher.id);
    if (!pwOk(password, t.pass_hash)) throw new Error('Mật khẩu hiện tại không đúng.');
    if (String(newPassword).length < 6) throw new Error('Mật khẩu mới cần ít nhất 6 ký tự.');
    db.prepare('UPDATE teachers SET pass_hash=? WHERE id=?').run(bcrypt.hashSync(String(newPassword).normalize('NFC'), 10), req.teacher.id);
  }
  res.json({ ok: true });
}));

// ---------------- Ngân hàng câu hỏi ----------------
const qRow = (r) => ({ id: r.id, set_id: r.set_id, position: r.position, type: r.type, level: r.level, points: r.points, time_limit: r.time_limit, data: JSON.parse(r.data) });
function ownSet(req, id) { const s = db.prepare('SELECT * FROM question_sets WHERE id=? AND teacher_id=?').get(id, req.teacher.id); if (!s) throw new Error('Không tìm thấy bộ câu hỏi.'); return s; }
function ownQuestion(req, qid) { const q = db.prepare('SELECT q.* FROM questions q JOIN question_sets s ON s.id=q.set_id WHERE q.id=? AND s.teacher_id=?').get(qid, req.teacher.id); if (!q) throw new Error('Không tìm thấy câu hỏi.'); return q; }
const touch = (setId) => db.prepare('UPDATE question_sets SET updated_at=? WHERE id=?').run(now(), setId);
const meta = (b) => ({ title: String(b.title || '').trim().slice(0, 200), subject: String(b.subject || '').slice(0, 80), grade: String(b.grade || '').slice(0, 40), topic: String(b.topic || '').slice(0, 200), lesson: String(b.lesson || '').slice(0, 200), description: String(b.description || '').slice(0, 2000) });
const setQuestions = (id) => db.prepare('SELECT * FROM questions WHERE set_id=? ORDER BY position, id').all(id).map(qRow);
function summary(qs) {
  const contest = qs.filter(q => q.data.role !== 'practice' && q.data.enabled !== false);
  const levels = { 1: 0, 2: 0, 3: 0, 4: 0 }; contest.forEach(q => { levels[q.level]++; });
  const est = C.estimateSec(contest);
  return { contest: contest.length, practice: qs.filter(q => q.data.role === 'practice').length, disabled: qs.filter(q => q.data.enabled === false).length, points: contest.reduce((a, q) => a + q.points, 0), seconds: est.answer, estimate: est, levels, types: new Set(contest.map(q => q.type)).size };
}

app.get('/api/sets', auth, (req, res) => {
  const rows = db.prepare('SELECT * FROM question_sets WHERE teacher_id=? ORDER BY updated_at DESC').all(req.teacher.id);
  res.json(rows.map(s => ({ ...s, summary: summary(setQuestions(s.id)) })));
});
app.post('/api/sets', auth, wrap((req, res) => {
  const m = meta(req.body); if (!m.title) throw new Error('Vui lòng nhập tên bộ câu hỏi.');
  const info = db.prepare('INSERT INTO question_sets (teacher_id,title,subject,grade,topic,lesson,description,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)').run(req.teacher.id, m.title, m.subject, m.grade, m.topic, m.lesson, m.description, now(), now());
  res.json({ id: Number(info.lastInsertRowid) });
}));
app.get('/api/sets/:id', auth, wrap((req, res) => { const s = ownSet(req, req.params.id); s.questions = setQuestions(s.id); s.summary = summary(s.questions); res.json(s); }));
app.put('/api/sets/:id', auth, wrap((req, res) => {
  ownSet(req, req.params.id); const m = meta(req.body); if (!m.title) throw new Error('Vui lòng nhập tên bộ câu hỏi.');
  db.prepare('UPDATE question_sets SET title=?, subject=?, grade=?, topic=?, lesson=?, description=?, updated_at=? WHERE id=?').run(m.title, m.subject, m.grade, m.topic, m.lesson, m.description, now(), req.params.id);
  res.json({ ok: true });
}));
app.delete('/api/sets/:id', auth, wrap((req, res) => { ownSet(req, req.params.id); db.prepare('DELETE FROM question_sets WHERE id=?').run(req.params.id); res.json({ ok: true }); }));
app.post('/api/sets/:id/duplicate', auth, wrap((req, res) => {
  const s = ownSet(req, req.params.id);
  const id = tx(() => {
    const info = db.prepare('INSERT INTO question_sets (teacher_id,title,subject,grade,topic,lesson,description,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)').run(req.teacher.id, s.title + ' (bản sao)', s.subject, s.grade, s.topic, s.lesson, s.description, now(), now());
    const nid = Number(info.lastInsertRowid);
    db.prepare('INSERT INTO questions (set_id,position,type,level,points,time_limit,data,created_at,updated_at) SELECT ?,position,type,level,points,time_limit,data,?,? FROM questions WHERE set_id=?').run(nid, now(), now(), s.id);
    return nid;
  });
  res.json({ id });
}));
function insertQuestion(setId, nq, position) {
  const pos = position ?? ((db.prepare('SELECT MAX(position) m FROM questions WHERE set_id=?').get(setId).m ?? -1) + 1);
  return Number(db.prepare('INSERT INTO questions (set_id,position,type,level,points,time_limit,data,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)').run(setId, pos, nq.type, nq.level, nq.points, nq.time_limit, JSON.stringify(nq.data), now(), now()).lastInsertRowid);
}
app.post('/api/sets/:id/questions', auth, wrap((req, res) => {
  ownSet(req, req.params.id); const nq = C.normalizeQuestion(req.body);
  const id = insertQuestion(+req.params.id, nq); touch(req.params.id);
  res.json(qRow(db.prepare('SELECT * FROM questions WHERE id=?').get(id)));
}));
app.post('/api/sets/:id/questions/bulk', auth, wrap((req, res) => {
  ownSet(req, req.params.id);
  const list = (req.body.questions || []).slice(0, 500).map(q => C.normalizeQuestion(q));
  tx(() => { if (req.body.replace) db.prepare('DELETE FROM questions WHERE set_id=?').run(req.params.id); list.forEach(nq => insertQuestion(+req.params.id, nq)); });
  touch(req.params.id); res.json({ added: list.length });
}));
// khôi phục bộ 12 câu mặc định (kèm câu luyện tập tương tự)
app.post('/api/sets/:id/restore-default', auth, wrap((req, res) => {
  ownSet(req, req.params.id);
  tx(() => { db.prepare('DELETE FROM questions WHERE set_id=?').run(req.params.id); [...C.defaultQuestions(), ...C.defaultPractice()].forEach((q, i) => insertQuestion(+req.params.id, C.normalizeQuestion(q), i)); });
  touch(req.params.id); res.json({ ok: true });
}));
app.post('/api/sets/default', auth, wrap((req, res) => res.json({ id: createDefaultSet(req.teacher.id) })));
app.put('/api/questions/:qid', auth, wrap((req, res) => {
  const q = ownQuestion(req, req.params.qid); const nq = C.normalizeQuestion(req.body);
  db.prepare('UPDATE questions SET type=?, level=?, points=?, time_limit=?, data=?, updated_at=? WHERE id=?').run(nq.type, nq.level, nq.points, nq.time_limit, JSON.stringify(nq.data), now(), q.id);
  touch(q.set_id); res.json(qRow(db.prepare('SELECT * FROM questions WHERE id=?').get(q.id)));
}));
app.patch('/api/questions/:qid/enabled', auth, wrap((req, res) => {
  const q = ownQuestion(req, req.params.qid); const d = JSON.parse(q.data); d.enabled = !!req.body.enabled;
  db.prepare('UPDATE questions SET data=?, updated_at=? WHERE id=?').run(JSON.stringify(d), now(), q.id); touch(q.set_id); res.json({ ok: true });
}));
app.delete('/api/questions/:qid', auth, wrap((req, res) => { const q = ownQuestion(req, req.params.qid); db.prepare('DELETE FROM questions WHERE id=?').run(q.id); touch(q.set_id); res.json({ ok: true }); }));
app.post('/api/questions/:qid/duplicate', auth, wrap((req, res) => {
  const q = ownQuestion(req, req.params.qid);
  const id = tx(() => { db.prepare('UPDATE questions SET position=position+1 WHERE set_id=? AND position>?').run(q.set_id, q.position); return insertQuestion(q.set_id, { type: q.type, level: q.level, points: q.points, time_limit: q.time_limit, data: JSON.parse(q.data) }, q.position + 1); });
  touch(q.set_id); res.json({ id });
}));
app.put('/api/sets/:id/order', auth, wrap((req, res) => {
  ownSet(req, req.params.id); const up = db.prepare('UPDATE questions SET position=? WHERE id=? AND set_id=?');
  tx(() => (req.body.ids || []).forEach((qid, i) => up.run(i, qid, req.params.id))); touch(req.params.id); res.json({ ok: true });
}));
app.post('/api/check-question', auth, wrap((req, res) => { try { res.json({ ok: true, question: C.normalizeQuestion(req.body) }); } catch (e) { res.json({ ok: false, error: e.message }); } }));

// ---------------- Nhập / xuất ----------------
const memUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
app.post('/api/import/parse', auth, memUpload.single('file'), wrap((req, res) => {
  if (!req.file) { if (req.body && req.body.json) return res.json(parseJson(req.body.json)); throw new Error('Chưa chọn tệp.'); }
  const name = req.file.originalname.toLowerCase();
  if (/\.(xlsx|xls|csv|ods)$/.test(name)) return res.json(parseWorkbook(req.file.buffer, name));
  if (/\.json$/.test(name)) return res.json(parseJson(req.file.buffer.toString('utf8')));
  throw new Error('Chỉ hỗ trợ tệp .xlsx, .xls, .ods, .csv hoặc .json');
}));
app.get('/api/import/template', (req, res) => {
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="mau-ngan-hang-code-city.xlsx"; filename*=UTF-8''${encodeURIComponent('Mẫu ngân hàng câu hỏi CODE CITY.xlsx')}`);
  res.send(templateWorkbook());
});
app.get('/api/sets/:id/export.:fmt', auth, wrap((req, res) => {
  const s = ownSet(req, req.params.id); const qs = setQuestions(s.id).map(q => ({ type: q.type, level: q.level, points: q.points, time_limit: q.time_limit, data: q.data }));
  const base = 'ngan-hang-' + s.id;
  if (req.params.fmt === 'json') { res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Content-Disposition', `attachment; filename="${base}.json"`); return res.send(JSON.stringify({ app: 'CODE CITY', title: s.title, subject: s.subject, grade: s.grade, lesson: s.lesson, questions: qs }, null, 2)); }
  if (req.params.fmt === 'xlsx') { res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); res.setHeader('Content-Disposition', `attachment; filename="${base}.xlsx"`); return res.send(toWorkbook(qs, s.title)); }
  if (req.params.fmt === 'csv') { res.setHeader('Content-Type', 'text/csv; charset=utf-8'); res.setHeader('Content-Disposition', `attachment; filename="${base}.csv"`); return res.send(toCsv(qs)); }
  throw new Error('Định dạng không hỗ trợ.');
}));
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const diskUpload = multer({
  storage: multer.diskStorage({ destination: UPLOAD_DIR, filename: (req, f, cb) => cb(null, crypto.randomBytes(12).toString('hex') + (path.extname(f.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '') || '')) }),
  limits: { fileSize: 40 * 1024 * 1024 }, fileFilter: (req, f, cb) => cb(null, /^(image|audio|video)\//.test(f.mimetype) && !/svg/.test(f.mimetype)),
});
app.post('/api/upload', auth, diskUpload.single('file'), wrap((req, res) => {
  if (!req.file) throw new Error('Tệp không hợp lệ (chỉ nhận ảnh, âm thanh, video; tối đa 40MB).');
  db.prepare('INSERT INTO media (teacher_id, filename, original_name, mime, size, created_at) VALUES (?,?,?,?,?,?)').run(req.teacher.id, req.file.filename, req.file.originalname, req.file.mimetype, req.file.size, now());
  res.json({ url: '/uploads/' + req.file.filename, type: req.file.mimetype.split('/')[0] });
}));
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d', setHeaders: (res) => res.setHeader('Content-Security-Policy', "default-src 'none'") }));
app.get('/api/meta', (req, res) => res.json({ types: C.TYPES, levels: C.LEVELS, groups: C.GROUPS, robots: C.ROBOTS, styles: C.HOME_STYLES, stages: C.STAGES, buildings: C.BUILDINGS, milestones: C.MILESTONES, titles: C.TITLES, defaults: DEFAULT_SETTINGS }));

// ---------------- Phòng chơi ----------------
const DEFAULT_SETTINGS = { expected: 0, plan: { join: 60, answers: 0, trans: 60, awards: 45 }, contest: false, autoAdvance: false, revealSec: 12, board: 'end', secret: false, voice: true, requireStudentCode: false, milestones: [25, 50, 75, 100], thresholds: { master: 80, ok: 50 }, finaleMsg: 'MỖI HỌC SINH LÀ MỘT NHÀ KIẾN TẠO – MỖI KIẾN THỨC LÀ MỘT VIÊN GẠCH XÂY DỰNG TƯƠNG LAI!', openQuestion: 'Nếu được lập trình thêm một chức năng cho thành phố thông minh, em sẽ lựa chọn chức năng nào và sử dụng các lệnh vào ra như thế nào?', className: '' };
function baseUrl(req) { return process.env.PUBLIC_URL ? process.env.PUBLIC_URL.replace(/\/$/, '') : `${req.protocol}://${req.get('host')}`; }
function newCode() { for (let i = 0; i < 1000; i++) { const c = String(crypto.randomInt(100000, 1000000)); if (!rooms.has(c)) return c; } throw new Error('Không tạo được mã phòng, thử lại.'); }
function sanitizeSettings(src = {}) {
  const st = { ...DEFAULT_SETTINGS };
  const num = (v, a, b, d) => { v = +v; return Number.isFinite(v) ? Math.max(a, Math.min(b, Math.round(v))) : d; };
  for (const k of ['contest', 'autoAdvance', 'secret', 'voice', 'requireStudentCode']) if (src[k] !== undefined) st[k] = !!src[k];
  st.revealSec = num(src.revealSec, 5, 60, st.revealSec);
  if (['end', 'stage', 'off'].includes(src.board)) st.board = src.board;
  if (Array.isArray(src.milestones) && src.milestones.length === 4) { const m = src.milestones.map(x => num(x, 1, 100, 0)).sort((a, b) => a - b); if (m.every(x => x > 0)) st.milestones = m; }
  if (src.thresholds) st.thresholds = { master: num(src.thresholds.master, 1, 100, 80), ok: num(src.thresholds.ok, 0, 99, 50) };
  for (const k of ['finaleMsg', 'openQuestion']) if (typeof src[k] === 'string' && src[k].trim()) st[k] = src[k].replace(/[<>]/g, '').trim().slice(0, 400);
  st.expected = num(src.expected, 0, 200, 0);
  const pl = src.plan || {}; st.plan = { join: num(pl.join, 0, 900, 60), answers: num(pl.answers, 0, 3600, 0), trans: num(pl.trans, 0, 900, 60), awards: num(pl.awards, 0, 900, 45) };
  st.className = String(src.className || '').replace(/[<>]/g, '').trim().slice(0, 30);
  return st;
}
app.post('/api/rooms', auth, wrap(async (req, res) => {
  const s = ownSet(req, req.body.setId);
  const all = setQuestions(s.id);
  let contest = all.filter(q => q.data.role !== 'practice' && q.data.enabled !== false);
  if (Array.isArray(req.body.only) && req.body.only.length) { const only = new Set(req.body.only.map(Number)); contest = contest.filter(q => only.has(q.id)); }
  if (!contest.length) throw new Error('Bộ câu hỏi chưa có câu hỏi nào đang bật.');
  if (contest.length > C.MAX_QUESTIONS) throw new Error(`Mỗi phòng tối đa ${C.MAX_QUESTIONS} câu.`);
  // câu luyện tập: đánh lại số thứ tự theo vị trí trong danh sách câu thi của phòng
  const posOf = new Map(all.filter(q => q.data.role !== 'practice' && q.data.enabled !== false).map((q, i) => [i + 1, q.id]));
  const practice = all.filter(q => q.data.role === 'practice' && q.data.enabled !== false).map(q => { const qid = posOf.get(q.data.similarTo); const ni = contest.findIndex(c => c.id === qid); return ni >= 0 ? { ...q, data: { ...q.data, similarTo: ni + 1 } } : null; }).filter(Boolean);
  const kind = ['contest', 'practice', 'rehearsal'].includes(req.body.kind) ? req.body.kind : 'contest';
  const settings = sanitizeSettings(req.body.settings);
  const code = newCode();
  const info = db.prepare('INSERT INTO game_sessions (teacher_id,set_id,set_title,code,mode,settings,questions_snapshot,status,created_at,kind) VALUES (?,?,?,?,?,?,?,?,?,?)')
    .run(req.teacher.id, s.id, s.title, code, kind, JSON.stringify(settings), JSON.stringify({ contest, practice }), 'lobby', now(), kind);
  const room = new CityRoom({ io, code, sessionId: Number(info.lastInsertRowid), teacherId: req.teacher.id, setId: s.id, setTitle: s.title, questions: contest, practice, settings, kind });
  rooms.set(code, room);
  if (kind === 'practice') room.start(); // luyện tập cá nhân: học sinh vào là làm ngay theo tốc độ riêng
  res.json({ code, sessionId: room.sessionId, kind });
}));
app.get('/api/rooms/active', auth, (req, res) => res.json([...rooms.values()].filter(r => r.teacherId === req.teacher.id && r.phase !== 'ended').map(r => ({ code: r.code, title: r.setTitle, phase: r.phase, kind: r.kind, players: r.players.size, createdAt: r.createdAt }))));
app.get('/api/rooms/:code/info', auth, wrap(async (req, res) => {
  const r = rooms.get(req.params.code);
  if (!r || r.teacherId !== req.teacher.id) throw new Error('Không tìm thấy phòng.');
  const url = `${baseUrl(req)}/play?code=${r.code}`;
  const qr = await QRCode.toDataURL(url, { width: 900, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } });
  res.json({ code: r.code, url, qr, base: baseUrl(req), kind: r.kind, setId: r.setId, sessionId: r.sessionId, answersSec: r.questions.reduce((a, q) => a + q.time_limit, 0), title: r.setTitle, settings: r.settings, local: /localhost|127\.0\.0\.1|0\.0\.0\.0/.test(url) });
}));
app.get('/api/public/room/:code', (req, res) => {
  const r = rooms.get(String(req.params.code));
  if (!r) return res.json({ exists: false });
  res.json({ exists: true, locked: r.locked, phase: r.phase, title: r.setTitle, kind: r.kind, requireStudentCode: r.settings.requireStudentCode });
});

// ---------------- Lịch sử & báo cáo ----------------
app.get('/api/sessions', auth, (req, res) => {
  res.json(db.prepare(`SELECT g.id, g.code, g.set_title, g.kind, g.status, g.created_at, g.started_at, g.ended_at,
    (SELECT COUNT(*) FROM session_players p WHERE p.session_id=g.id) AS players FROM game_sessions g WHERE teacher_id=? ORDER BY created_at DESC LIMIT 300`).all(req.teacher.id)
    .map(s => ({ ...s, live: rooms.has(s.code) && rooms.get(s.code).sessionId === s.id && rooms.get(s.code).phase !== 'ended' })));
});
app.get('/api/sessions/:id/report', auth, wrap((req, res) => { const r = reports.buildReport(+req.params.id, req.teacher.id, req.query); if (!r) throw new Error('Không tìm thấy buổi chơi.'); res.json(r); }));
app.get('/api/sessions/:id/export.:fmt', auth, wrap((req, res) => {
  const r = reports.buildReport(+req.params.id, req.teacher.id, req.query); if (!r) throw new Error('Không tìm thấy buổi chơi.');
  const base = `bao-cao-${r.session.code}-${new Date(r.session.created_at).toISOString().slice(0, 10)}`;
  if (req.params.fmt === 'xlsx') { res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); res.setHeader('Content-Disposition', `attachment; filename="${base}.xlsx"`); return res.send(reports.toXlsx(r)); }
  if (req.params.fmt === 'csv') { res.setHeader('Content-Type', 'text/csv; charset=utf-8'); res.setHeader('Content-Disposition', `attachment; filename="${base}.csv"`); return res.send(reports.toCsv(r)); }
  throw new Error('Định dạng không hỗ trợ.');
}));
// xóa dữ liệu phòng chơi (kết quả, câu trả lời, danh sách học sinh)
app.delete('/api/sessions/:id', auth, wrap((req, res) => {
  const s = db.prepare('SELECT code FROM game_sessions WHERE id=? AND teacher_id=?').get(req.params.id, req.teacher.id); if (!s) throw new Error('Không tìm thấy buổi chơi.');
  const r = rooms.get(s.code); if (r && r.sessionId === +req.params.id) { r.end(); r.destroy(); rooms.delete(s.code); }
  db.prepare('DELETE FROM game_sessions WHERE id=?').run(req.params.id); res.json({ ok: true });
}));

// ---------------- Giao diện ----------------
app.use('/vendor/katex', express.static(path.join(ROOT, 'node_modules/katex/dist'), { maxAge: '30d' }));
app.use(express.static(path.join(ROOT, 'public'), { extensions: ['html'], maxAge: 0, setHeaders: (res, p) => res.setHeader('Cache-Control', /\.(woff2|png|jpg|svg)$/.test(p) ? 'public, max-age=86400' : 'no-cache') }));
const page = (f) => (req, res) => res.sendFile(path.join(ROOT, 'public', f));
app.get('/giao-vien', page('teacher.html'));
app.get('/trinh-chieu', page('host.html'));
app.get('/dieu-khien', page('control.html'));
app.get('/du-phong', page('fallback.html'));
app.get('/play', page('play.html'));
app.get('/health', (req, res) => res.json({ ok: true, rooms: rooms.size, sockets: io.engine.clientsCount, uptime: process.uptime(), backup: require('./persist').status() }));

// ---------------- Socket.IO ----------------
function parseCookie(str) { const o = {}; String(str || '').split(';').forEach(kv => { const i = kv.indexOf('='); if (i > 0) o[kv.slice(0, i).trim()] = decodeURIComponent(kv.slice(i + 1).trim()); }); return o; }
const safe = (fn) => (...args) => { const cb = typeof args[args.length - 1] === 'function' ? args.pop() : () => {}; try { const r = fn(...args); cb(r || { ok: true }); } catch (e) { console.error(e); cb({ error: 'Có lỗi xảy ra, vui lòng thử lại.' }); } };

io.on('connection', (socket) => {
  const teacher = teacherFromToken(parseCookie(socket.handshake.headers.cookie)[COOKIE]);
  let win = 0, cnt = 0; // tối đa 12 thao tác/giây cho mỗi kết nối (chống spam; nộp trùng đã được chặn riêng)
  const throttle = () => { const t = now(); if (t - win > 1000) { win = t; cnt = 0; } return ++cnt > 12; };
  const me = () => { const r = rooms.get(socket.data.room); const p = r && r.players.get(socket.data.playerId); return p ? [r, p] : [null, null]; };

  socket.on('player:join', safe((data) => {
    const r = rooms.get(String(data?.code || ''));
    if (!r) return { error: 'Mã phòng không tồn tại hoặc trò chơi đã kết thúc.' };
    const res = r.join(socket, data || {});
    if (res.ok) { const p = r.players.get(res.playerId); setTimeout(() => { socket.emit('phase', { ...r.basePayload(), ...r.questionPayload((p.id * 7919 + (r.qi + 1) * 104729) >>> 0) }); r.sendSelf(p); }, 20); }
    return res;
  }));
  const P = (name, fn, thr) => socket.on(name, safe((arg) => { if (thr && throttle()) return { error: 'Thao tác quá nhanh, em thử lại nhé.' }; const [r, p] = me(); if (!r) return { error: 'Mất kết nối phòng.' }; r.lastActivity = now(); return fn(r, p, arg || {}); }));
  P('player:look', (r, p, look) => r.setLook(p, look));
  P('player:ready', (r, p, v) => r.setReady(p, v.ready));
  P('player:submit', (r, p, d) => r.submit(p, d), true);
  P('player:secret', (r, p, d) => r.secretAnswer(p, d.choice), true);
  P('player:self', (r, p, d) => r.selfSubmit(p, d), true);
  P('player:selfNext', (r, p) => r.selfNext(p));

  // ---- giáo viên: màn chiếu (projector) hoặc trung tâm điều khiển (control)
  const hostRoom = () => { const r = rooms.get(socket.data.hostOf); return r && teacher && r.teacherId === teacher.id ? r : null; };
  socket.on('host:join', safe((arg) => {
    if (!teacher) return { error: 'Vui lòng đăng nhập tài khoản giáo viên.' };
    const code = typeof arg === 'object' ? arg.code : arg; const role = typeof arg === 'object' && arg.role === 'control' ? 'control' : 'projector';
    const r = rooms.get(String(code));
    if (!r || r.teacherId !== teacher.id) return { error: 'Không tìm thấy phòng của bạn.' };
    socket.data.hostOf = r.code; socket.join(r.hostRoom); if (role === 'control') socket.join(r.ctlRoom);
    setTimeout(() => { socket.emit('phase', r.hostPayload()); r.dirty = true; r.flush(); if (role === 'control') { socket.emit('roster', r.roster()); r.sendKey(); } }, 20);
    return { ok: true, kind: r.kind, settings: r.settings };
  }));
  const H = (name, fn) => socket.on(name, safe((arg) => { const r = hostRoom(); if (!r) return { error: 'Không có quyền điều khiển.' }; r.lastActivity = now(); return fn(r, arg); }));
  H('host:start', (r) => r.start());
  H('host:next', (r) => r.next());
  H('host:skipCut', (r) => (['intro', 'stage', 'stageDone', 'board'].includes(r.phase) ? r.next() : { error: 'Không có hoạt cảnh để bỏ qua.' }));
  H('host:pause', (r) => r.pause());
  H('host:resume', (r) => r.resume());
  H('host:extend', (r, s) => r.extend(s));
  H('host:lockAnswers', (r) => r.lockQuestion());
  H('host:reveal', (r) => r.reveal());
  H('host:skip', (r) => r.skip());
  H('host:retry', (r) => r.retryQuestion());
  H('host:practice', (r) => r.openPractice());
  H('host:board', (r, v) => { r.boardVisible = !!v; r.broadcastPhase(); for (const p of r.players.values()) r.sendSelf(p); return { ok: true }; });
  H('host:lock', (r, v) => r.setLock(v));
  H('host:kick', (r, id) => r.kick(id));
  H('host:finish', (r) => r.finish());
  H('host:awards', (r) => r.awards());
  H('host:end', (r) => r.end());
  H('host:fallback', (r, v) => r.setFallback(v));
  H('host:option', (r, o) => r.setOption(o && o.key, o && o.value));
  H('host:view', (r, v) => { const o = v && typeof v === 'object' ? { zoomQ: !!v.zoomQ, zoomQR: !!v.zoomQR, calm: !!v.calm, music: v.music !== false, readQ: v.readQ !== false, read: Math.max(0, Math.floor(Number(v.read) || 0)) } : {}; io.to(r.hostRoom).emit('view', o); return { ok: true }; });
  H('host:simAdd', (r, n) => r.simAdd(n));
  H('host:simClear', (r) => r.simClear());
  socket.on('disconnect', () => { const r = rooms.get(socket.data.room); if (r && socket.data.playerId) r.leave(socket); });
});

setInterval(() => {
  for (const [code, r] of rooms) { const idle = now() - r.lastActivity; if ((r.phase === 'ended' && idle > 2 * 3600e3) || idle > 8 * 3600e3) { r.persistAll(); r.destroy(); rooms.delete(code); } }
  db.prepare('DELETE FROM auth_tokens WHERE expires_at<?').run(now());
}, 10 * 60e3).unref();

function createDefaultSet(teacherId) {
  const m = C.DEFAULT_SET;
  const sid = Number(db.prepare('INSERT INTO question_sets (teacher_id,title,subject,grade,topic,lesson,description,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)').run(teacherId, m.title, m.subject, m.grade, m.topic, m.lesson, m.description, now(), now()).lastInsertRowid);
  tx(() => [...C.defaultQuestions(), ...C.defaultPractice()].forEach((q, i) => insertQuestion(sid, C.normalizeQuestion(q), i)));
  return sid;
}

server.listen(PORT, () => console.log(`CODE CITY đang chạy tại http://localhost:${PORT}`));
module.exports = { app, server, rooms };
