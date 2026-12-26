// Phòng chơi CODE CITY. Máy chủ giữ thời gian, chấm điểm và lưu tiến trình; trình duyệt chỉ hiển thị.
// Chế độ: contest (hội thi – giáo viên điều khiển), practice (luyện tập theo tiến độ riêng), rehearsal (diễn tập – có thể thêm robot mô phỏng, dữ liệu đánh dấu riêng).
'use strict';
const crypto = require('crypto');
const C = require('../../public/js/shared/city.mjs');
const { db } = require('../db');

const now = () => Date.now();
const stmt = {
  addPlayer: db.prepare('INSERT INTO session_players (session_id, player_key, name, student_code, hero, joined_at) VALUES (?,?,?,?,?,?)'),
  updPlayer: db.prepare('UPDATE session_players SET name=?, hero=?, knowledge=?, correct=?, wrong=?, answered=?, race_detail=? WHERE id=?'),
  addAnswer: db.prepare('INSERT OR IGNORE INTO answers (session_id, player_id, q_index, question_id, round, answer, ratio, is_correct, points, time_ms, teacher_comment, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)'),
  delAnswers: db.prepare('DELETE FROM answers WHERE session_id=? AND q_index=? AND round=?'),
  sessStart: db.prepare("UPDATE game_sessions SET status='playing', started_at=? WHERE id=?"),
  sessStatus: db.prepare('UPDATE game_sessions SET status=?, ended_at=?, case_info=? WHERE id=?'),
  sessInfo: db.prepare('UPDATE game_sessions SET case_info=? WHERE id=?'),
};

class CityRoom {
  constructor({ io, code, sessionId, teacherId, setId, setTitle, questions, practice, settings, kind }) {
    Object.assign(this, { io, code, sessionId, teacherId, setId, setTitle, settings, kind });
    this.questions = questions;           // các câu thi (đã lọc câu bật, theo thứ tự) – bản chụp, không đổi khi đang chơi
    this.practice = practice || [];       // câu luyện tập tương tự
    this.stages = C.stagePlan(questions.length);
    this.players = new Map(); this.byKey = new Map(); this.seq = 0;
    this.phase = 'lobby'; this.qi = -1; this.stage = -1; this.locked = false; this.paused = false; this.fallback = false;
    this.endsAt = 0; this.left = 0; this.timer = null; this.timerFn = null;
    this.qstate = questions.map(() => ({ skipped: false, eligible: new Set(), revealed: false, openedAt: 0, opened: false }));
    this.pq = null;                       // câu luyện tập tương tự đang mở
    this.createdAt = now(); this.startedAt = 0; this.lastActivity = now();
    this.boardVisible = false; this.results = null; this.secretIdx = -1;
    this.hostRoom = `h:${code}`; this.ctlRoom = `c:${code}`;
    this.dirty = false; this.tick = setInterval(() => this.flush(), 400);
  }

  // ---------------- người chơi ----------------
  join(socket, data) {
    const key = String(data.key || '');
    let p = key && this.byKey.get(key);
    if (p) { // kết nối lại bằng phiên cũ: không tạo người chơi trùng
      if (p.socketId && p.socketId !== socket.id) { const old = this.io.sockets.sockets.get(p.socketId); if (old) { old.emit('kicked', { reason: 'Em vừa mở trò chơi trên một thiết bị hoặc thẻ khác.' }); old.data.playerId = null; old.disconnect(true); } }
    } else {
      if (this.locked) return { error: 'Phòng đã khóa. Hãy nhờ thầy cô mở khóa.' };
      if (this.phase === 'ended') return { error: 'Trò chơi đã kết thúc.' };
      if (this.players.size >= 200) return { error: 'Phòng đã đủ người.' };
      const name = C.nfc(data.name).replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 30);
      const sid = C.nfc(data.sid).replace(/[<>]/g, '').trim().slice(0, 20);
      if (!name) return { error: 'Em hãy nhập họ tên hoặc mã số.' };
      if (C.hasBadWords(name)) return { error: 'Tên có từ ngữ không phù hợp, em đặt tên khác nhé.' };
      if (C.hasPersonalInfo(name)) return { error: 'Không ghi số điện thoại, email hay đường link trong tên.' };
      if (this.settings.requireStudentCode && !sid) return { error: 'Thầy cô yêu cầu nhập mã học sinh.' };
      if ([...this.players.values()].some(x => !x.sim && x.name.toLowerCase() === name.toLowerCase() && x.sid === sid)) return { error: 'Tên này đã có trong phòng. Nếu là em, hãy mở lại trên thiết bị cũ hoặc thêm mã số.' };
      p = this.newPlayer({ name, sid, robot: data.robot });
    }
    p.socketId = socket.id; p.connected = true; socket.data.room = this.code; socket.data.playerId = p.id;
    if (data.robot && C.ROBOTS[data.robot] && this.phase === 'lobby') p.robot = data.robot;
    socket.join(`p:${this.code}`);
    this.lastActivity = now(); this.dirty = true;
    return { ok: true, key: p.key, playerId: p.id };
  }
  newPlayer({ name, sid = '', robot, sim = false }) {
    const id = ++this.seq; const key = crypto.randomBytes(12).toString('base64url');
    const p = { id, key, name, sid, robot: C.ROBOTS[robot] ? robot : C.ROBOT_KEYS[(id - 1) % C.ROBOT_KEYS.length], style: 'modern', ready: false, sim,
      socketId: null, connected: sim, joinedAt: now(), answers: new Map(), practice: new Map(), selfRes: new Map(), selfIdx: 0, retry: new Map(), badges: [], secret: new Map(), total: 0, dbId: null };
    // học sinh vào khi câu hỏi đang mở vẫn được trả lời câu đó (tính vào số người hợp lệ)
    if (this.phase === 'question' && this.qi >= 0) this.qstate[this.qi].eligible.add(id);
    this.players.set(id, p); this.byKey.set(key, p);
    try { p.dbId = Number(stmt.addPlayer.run(this.sessionId, key, name, sid, p.robot, now()).lastInsertRowid); } catch (e) { console.error(e); }
    return p;
  }
  leave(socket) {
    const p = this.players.get(socket.data.playerId);
    if (p && p.socketId === socket.id) { p.connected = false; p.socketId = null; this.dirty = true; this.checkAllAnswered(); }
  }
  setLook(p, look) {
    if (look && C.ROBOTS[look.robot] && ['lobby', 'ended'].includes(this.phase) === true) p.robot = look.robot;
    if (look && C.HOME_STYLES[look.style]) p.style = look.style; // trang trí – không ảnh hưởng điểm
    this.dirty = true; this.sendSelf(p); this.savePlayer(p); return { ok: true };
  }
  setReady(p, v) { p.ready = v !== false; this.dirty = true; return { ok: true }; }
  kick(id) {
    const p = this.players.get(+id); if (!p) return { error: 'Không tìm thấy học sinh.' };
    const s = p.socketId && this.io.sockets.sockets.get(p.socketId);
    if (s) { s.emit('kicked', { reason: 'Thầy cô đã mời em ra khỏi phòng.' }); s.data.playerId = null; s.disconnect(true); }
    this.players.delete(p.id); this.byKey.delete(p.key); this.dirty = true; return { ok: true };
  }

  // ---------------- thời gian ----------------
  go(phase, ms, fn) {
    clearTimeout(this.timer); this.timer = null; this.timerFn = null;
    this.phase = phase; this.paused = false;
    if (ms > 0) { this.endsAt = now() + ms; this.timerFn = fn; this.timer = setTimeout(() => { this.timer = null; const f = this.timerFn; this.timerFn = null; f && f(); }, ms); } else this.endsAt = 0;
    this.broadcastPhase();
    for (const p of this.players.values()) this.sendSelf(p); // trạng thái cá nhân luôn khớp với câu hỏi mới
  }
  pause() {
    if (this.paused || ['lobby', 'ended'].includes(this.phase)) return { error: 'Không thể tạm dừng lúc này.' };
    this.paused = true; if (this.timer) { clearTimeout(this.timer); this.timer = null; this.left = Math.max(0, this.endsAt - now()); } else this.left = 0;
    this.broadcastPhase(); return { ok: true };
  }
  resume() {
    if (!this.paused) return { error: 'Trò chơi không tạm dừng.' };
    this.paused = false;
    if (this.timerFn && this.left > 0) { this.endsAt = now() + this.left; this.timer = setTimeout(() => { this.timer = null; const f = this.timerFn; this.timerFn = null; f && f(); }, this.left); }
    this.broadcastPhase(); return { ok: true };
  }
  extend(sec) {
    sec = Math.max(5, Math.min(120, +sec || 15));
    if (!['question', 'practiceQ'].includes(this.phase)) return { error: 'Chỉ gia hạn được khi học sinh đang trả lời.' };
    if (this.paused) this.left += sec * 1000;
    else if (this.timer) { clearTimeout(this.timer); const left = this.endsAt - now() + sec * 1000; this.endsAt = now() + left; this.timer = setTimeout(() => { this.timer = null; const f = this.timerFn; this.timerFn = null; f && f(); }, left); }
    this.broadcastPhase(); return { ok: true };
  }
  cut(name) { return Math.round(C.CUT_SEC[this.settings.contest ? 'contest' : 'normal'][name] * 1000); }

  // ---------------- tiến trình hội thi ----------------
  start() {
    if (this.phase !== 'lobby') return { error: 'Trò chơi đã bắt đầu.' };
    if (this.kind === 'practice') { this.startedAt = now(); try { stmt.sessStart.run(now(), this.sessionId); } catch { } this.go('self', 0); return { ok: true }; }
    if (![...this.players.values()].length) return { error: 'Chưa có học sinh nào trong phòng.' };
    this.startedAt = now(); try { stmt.sessStart.run(now(), this.sessionId); } catch { }
    this.go('intro', this.cut('intro'), () => this.openStage(0));
    return { ok: true };
  }
  openStage(s) {
    this.stage = s;
    this.go('stage', this.cut('stage'), () => this.openQuestion(this.stages[s].from));
  }
  openQuestion(i) {
    this.qi = i; const st = this.qstate[i];
    if (!st.opened) { st.opened = true; st.openedAt = now(); for (const p of this.players.values()) st.eligible.add(p.id); }
    const q = this.questions[i];
    this.go('question', q.time_limit * 1000, () => this.lockQuestion());
    this.simSchedule(i);
    this.checkAllAnswered();
  }
  checkAllAnswered() {
    if (this.phase !== 'question' || this.paused) return;
    const st = this.qstate[this.qi]; const active = [...st.eligible].map(id => this.players.get(id)).filter(p => p && p.connected);
    if (active.length && active.every(p => p.answers.has(this.qi))) { clearTimeout(this.lockSoon); this.lockSoon = setTimeout(() => { if (this.phase === 'question' && !this.paused) this.lockQuestion(); }, 1200); }
  }
  lockQuestion() {
    if (this.phase !== 'question') return { error: 'Không có câu hỏi đang mở.' };
    clearTimeout(this.lockSoon);
    this.go('locked', this.settings.autoAdvance ? 2000 : 0, () => this.reveal());
    return { ok: true };
  }
  reveal() {
    if (this.phase === 'question') { clearTimeout(this.lockSoon); }
    if (!['locked', 'question'].includes(this.phase)) return { error: 'Chưa thể công bố đáp án.' };
    this.qstate[this.qi].revealed = true; this.qstate[this.qi].revealAt = Date.now(); this.saveInfo();
    this.go('reveal', this.settings.autoAdvance ? (this.settings.revealSec || C.DEFAULTS.revealSec) * 1000 : 0, () => this.next());
    for (const p of this.players.values()) this.sendSelf(p);
    return { ok: true };
  }
  // chuyển bước tiếp theo theo ngữ cảnh
  next() {
    const ph = this.phase;
    if (ph === 'lobby') return this.start();
    if (ph === 'intro') { this.openStage(0); return { ok: true }; }
    if (ph === 'stage') { this.openQuestion(this.stages[this.stage].from); return { ok: true }; }
    if (ph === 'question') return this.lockQuestion();
    if (ph === 'locked') return this.reveal();
    if (ph === 'practiceQ') return this.lockPractice();
    if (ph === 'reveal' || ph === 'practiceReveal') return this.afterQuestion();
    if (ph === 'stageDone') return this.afterStage();
    if (ph === 'board') return this.afterBoard();
    if (ph === 'secret') { this.finishSecret(); return { ok: true }; }
    if (ph === 'finale') return this.awards();
    if (ph === 'awards') return this.end();
    return { error: 'Không có bước tiếp theo.' };
  }
  afterQuestion() {
    const s = this.stages[this.stage];
    if (this.qi < s.to) { this.openQuestion(this.qi + 1); return { ok: true }; }
    this.go('stageDone', this.cut('stageDone'), () => this.afterStage());
    return { ok: true };
  }
  afterStage() {
    if (this.stage >= this.stages.length - 1) return this.finale();
    if (this.settings.board === 'stage') { this.boardVisible = true; this.go('board', this.cut('board'), () => this.afterBoard()); return { ok: true }; }
    return this.afterBoard();
  }
  afterBoard() {
    if (this.settings.secret && this.stage < this.stages.length - 1) { this.openSecret(); return { ok: true }; }
    this.openStage(this.stage + 1); return { ok: true };
  }
  skip() {
    if (!['question', 'locked'].includes(this.phase)) return { error: 'Chỉ bỏ qua được câu đang mở.' };
    const st = this.qstate[this.qi]; st.skipped = true;
    for (const p of this.players.values()) { if (p.answers.delete(this.qi)) this.recalc(p); }
    try { stmt.delAnswers.run(this.sessionId, this.qi, 'main'); } catch { }
    this.afterQuestion(); return { ok: true };
  }
  // tổ chức lại câu hỏi cho cả lớp khi có sự cố kỹ thuật nghiêm trọng (xóa câu trả lời của câu này)
  retryQuestion() {
    if (!['question', 'locked', 'reveal'].includes(this.phase)) return { error: 'Không có câu hỏi để tổ chức lại.' };
    const st = this.qstate[this.qi]; st.revealed = false; st.skipped = false;
    for (const p of this.players.values()) { if (p.answers.delete(this.qi)) this.recalc(p); }
    try { stmt.delAnswers.run(this.sessionId, this.qi, 'main'); } catch { }
    this.openQuestion(this.qi); for (const p of this.players.values()) this.sendSelf(p); return { ok: true };
  }
  finale() { this.boardVisible = true; this.results = this.buildResults(); this.persistAll(); this.go('finale', 0); for (const p of this.players.values()) this.sendSelf(p); return { ok: true }; }
  awards() { if (!this.results) this.results = this.buildResults(); this.go('awards', 0); for (const p of this.players.values()) this.sendSelf(p); return { ok: true }; }
  // kết thúc sớm: lưu kết quả các câu đã làm
  finish() {
    if (this.phase === 'lobby') return this.end();
    if (['finale', 'awards', 'ended'].includes(this.phase)) return { ok: true };
    if (this.kind === 'practice') return this.end();
    return this.finale();
  }
  infoJson() { return JSON.stringify({ kind: this.kind, skipped: this.qstate.map((s, i) => (s.skipped ? i : -1)).filter(i => i >= 0), opened: this.qstate.map((s, i) => (s.opened && !s.skipped ? i : -1)).filter(i => i >= 0), titles: this.results ? this.results.titles.map(t => ({ key: t.key, players: t.players.map(x => x.id) })) : [], energy: this.energy().pct }); }
  saveInfo() { try { stmt.sessInfo.run(this.infoJson(), this.sessionId); } catch (e) { console.error(e); } }
  end() {
    clearTimeout(this.timer); this.timer = null;
    if (!this.results && this.phase !== 'lobby') this.results = this.buildResults();
    this.phase = 'ended'; this.endsAt = 0; this.persistAll();
    try { stmt.sessStatus.run('ended', now(), this.infoJson(), this.sessionId); } catch (e) { console.error(e); }
    this.broadcastPhase(); for (const p of this.players.values()) this.sendSelf(p);
    return { ok: true };
  }

  // ---------------- câu luyện tập tương tự (không tính vào kết quả thi đua) ----------------
  similarFor(i) { return this.practice.find(q => q.data.similarTo === i + 1) || null; }
  openPractice() {
    if (this.phase !== 'reveal') return { error: 'Mở câu luyện tập sau khi công bố đáp án.' };
    const q = this.similarFor(this.qi); if (!q) return { error: 'Câu này chưa có câu luyện tập tương tự trong ngân hàng.' };
    this.pq = { q, forQi: this.qi, eligible: new Set([...this.players.keys()]) }; this.pqOpened = now();
    this.go('practiceQ', q.time_limit * 1000, () => this.lockPractice()); this.simSchedule(-1);
    return { ok: true };
  }
  lockPractice() {
    if (this.phase !== 'practiceQ') return { error: 'Không có câu luyện tập đang mở.' };
    this.go('practiceReveal', 0); for (const p of this.players.values()) this.sendSelf(p); return { ok: true };
  }

  // ---------------- nhiệm vụ bí mật giữa các chặng (chỉ huy hiệu) ----------------
  openSecret() { this.secretIdx = this.stage % C.SECRETS.length; this.go('secret', C.DEFAULTS.secretSec * 1000, () => this.finishSecret()); }
  finishSecret() { this.openStage(this.stage + 1); }
  secretAnswer(p, choice) {
    if (this.phase !== 'secret') return { error: 'Nhiệm vụ bí mật đã đóng.' };
    if (p.secret.has(this.secretIdx)) return { ok: true, dup: true };
    const sc = C.SECRETS[this.secretIdx]; const ok = +choice === sc.correct; p.secret.set(this.secretIdx, ok);
    if (ok && !p.badges.includes(sc.badge)) p.badges.push(sc.badge);
    this.savePlayer(p); this.sendSelf(p); return { ok: true, correct: ok, badge: ok ? sc.badge : null };
  }

  // ---------------- nhận câu trả lời ----------------
  submit(p, data, sim = false) {
    const t0 = now();
    if (this.paused) return { error: 'Thầy cô đang tạm dừng, em chờ một chút nhé.' };
    if (this.phase === 'practiceQ' && this.pq) {
      if (p.practice.has(this.pq.forQi)) return { ok: true, dup: true };
      const g = C.grade(this.pq.q, data.ans);
      p.practice.set(this.pq.forQi, { g, ans: data.ans, at: t0 });
      this.saveAnswer(p, this.pq.forQi, this.pq.q, 'practice', data.ans, g, t0 - (this.pqOpened || t0));
      this.dirty = true; this.sendSelf(p); return { ok: true, recorded: true };
    }
    if (this.phase !== 'question') return { error: 'Đã hết thời gian trả lời câu này.' };
    if (+data.qi !== this.qi) return { error: 'Câu hỏi đã thay đổi, em xem câu hiện tại nhé.' };
    if (!this.qstate[this.qi].eligible.has(p.id)) this.qstate[this.qi].eligible.add(p.id);
    if (p.answers.has(this.qi)) return { ok: true, dup: true, recorded: true }; // không cộng điểm nhiều lần
    const q = this.questions[this.qi];
    const ans = sanitizeAnswer(q, data.ans);
    const g = C.grade(q, ans);
    const ms = t0 - this.qstate[this.qi].openedAt;
    p.answers.set(this.qi, { g, ans, at: t0, ms });
    this.recalc(p);
    this.saveAnswer(p, this.qi, q, 'main', ans, g, ms);
    this.dirty = true; if (!sim) this.sendSelf(p);
    this.checkAllAnswered();
    return { ok: true, recorded: true };
  }
  recalc(p) { let t = 0; for (const [i, a] of p.answers) if (!this.qstate[i].skipped) t += a.g.points; p.total = Math.round(t * 100) / 100; }
  saveAnswer(p, qi, q, round, ans, g, ms) {
    if (!p.dbId) return;
    try { stmt.addAnswer.run(this.sessionId, p.dbId, qi, q.id || null, round, JSON.stringify(ans ?? null).slice(0, 4000), g.ratio, g.correct ? 1 : 0, g.points, Math.max(0, ms | 0), JSON.stringify({ key: g.key, wrong: g.wrong }).slice(0, 1500), now()); } catch (e) { console.error(e); }
    this.savePlayer(p);
  }
  savePlayer(p) {
    if (!p.dbId) return;
    let correct = 0, wrong = 0, answered = 0;
    for (const [i, a] of p.answers) { if (this.qstate[i].skipped) continue; answered++; if (a.g.correct) correct++; else wrong++; }
    if (this.kind === 'practice') for (const [, r] of p.selfRes) { answered++; if (r.g.correct) correct++; else wrong++; }
    const total = this.kind === 'practice' ? [...p.selfRes.values()].reduce((a, r) => a + r.g.points, 0) : p.total;
    try { stmt.updPlayer.run(p.name, p.robot, total, correct, wrong, answered, JSON.stringify({ badges: p.badges, style: p.style, sim: p.sim }), p.dbId); } catch (e) { console.error(e); }
  }
  persistAll() { for (const p of this.players.values()) this.savePlayer(p); }

  // ---------------- luyện tập cá nhân (tiến độ riêng) ----------------
  selfSubmit(p, data) {
    if (this.kind !== 'practice' || this.phase !== 'self') return { error: 'Không ở chế độ luyện tập.' };
    const i = p.selfIdx; const q = this.questions[i]; if (!q) return { error: 'Em đã hoàn thành tất cả câu hỏi.' };
    const ans = sanitizeAnswer(q, data.ans); const g = C.grade(q, ans);
    if (data.retry) {
      if (!p.retry.has(i) || p.retry.get(i) !== 'open') return { error: 'Em đã dùng lượt làm lại.' };
      p.retry.set(i, g.correct ? 'fixed' : 'used'); this.saveAnswer(p, i, q, 'retry', ans, g, 0);
    } else {
      if (p.selfRes.has(i)) return { ok: true, dup: true };
      p.selfRes.set(i, { g, ans }); if (!g.correct) p.retry.set(i, 'open');
      this.saveAnswer(p, i, q, 'main', ans, g, 0);
    }
    this.dirty = true; this.sendSelf(p);
    return { ok: true, result: { points: g.points, max: q.points, correct: g.correct, ratio: g.ratio, wrong: g.wrong }, answer: C.answerView(q), canRetry: p.retry.get(i) === 'open', similar: this.similarFor(i) ? C.publicView(this.similarFor(i), p.id * 31 + i) : null };
  }
  selfNext(p) { if (this.kind !== 'practice') return { error: 'Không ở chế độ luyện tập.' }; if (!p.selfRes.has(p.selfIdx)) return { error: 'Em hãy trả lời câu này trước.' }; p.selfIdx++; this.savePlayer(p); this.sendSelf(p); this.dirty = true; return { ok: true }; }

  // ---------------- diễn tập: robot mô phỏng (chỉ trong phòng diễn tập) ----------------
  simAdd(n) {
    if (this.kind !== 'rehearsal') return { error: 'Chỉ thêm học sinh mô phỏng trong phòng diễn tập.' };
    n = Math.max(1, Math.min(100, +n || 45)); const have = [...this.players.values()].filter(p => p.sim).length;
    for (let k = 0; k < n; k++) this.newPlayer({ name: `Mô phỏng ${String(have + k + 1).padStart(2, '0')}`, sim: true, robot: C.ROBOT_KEYS[(have + k) % 12] }).ready = true;
    this.dirty = true; return { ok: true, added: n };
  }
  simClear() { for (const p of [...this.players.values()]) if (p.sim) { this.players.delete(p.id); this.byKey.delete(p.key); } this.dirty = true; return { ok: true }; }
  simSchedule(qi) {
    if (this.kind !== 'rehearsal') return;
    const q = qi >= 0 ? this.questions[qi] : this.pq && this.pq.q; if (!q) return;
    const phase = this.phase;
    for (const p of this.players.values()) {
      if (!p.sim) continue;
      const delay = 1500 + Math.random() * q.time_limit * 700;
      setTimeout(() => { if (this.phase !== phase || this.qi !== (qi >= 0 ? qi : this.qi) || this.paused) return; this.submit(p, { qi: this.qi, ans: simAnswer(q, Math.random() < 0.62) }, true); }, delay);
    }
  }

  // ---------------- năng lượng tập thể & khôi phục thành phố (từ kết quả thật) ----------------
  energy() {
    let pts = 0, max = 0; const stage = this.stages.map(() => ({ pts: 0, max: 0, done: false }));
    this.questions.forEach((q, i) => {
      const st = this.qstate[i]; if (st.skipped || !st.revealed) return;
      const si = this.stages.findIndex(s => i >= s.from && i <= s.to);
      for (const id of st.eligible) { const p = this.players.get(id); if (!p) continue; const a = p.answers.get(i); const v = a ? a.g.points : 0; pts += v; max += q.points; stage[si].pts += v; stage[si].max += q.points; }
    });
    this.stages.forEach((s, si) => { stage[si].done = this.qstate.slice(s.from, s.to + 1).every(x => x.revealed || x.skipped) && this.qstate.slice(s.from, s.to + 1).some(x => x.revealed); });
    const pct = max ? Math.round(pts / max * 1000) / 10 : 0;
    const ms = (this.settings.milestones || C.MILESTONES.map(m => m.at));
    const buildings = {};
    C.STAGES.forEach((s, si) => { const v = stage[si] && stage[si].max ? stage[si].pts / stage[si].max : 0; s.buildings.forEach(b => { buildings[b] = Math.round(v * 100) / 100; }); });
    return { pct, pts: Math.round(pts), max, stage: stage.map(s => ({ pct: s.max ? Math.round(s.pts / s.max * 100) : 0, done: s.done })), buildings, reached: ms.filter(m => pct >= m).length, milestones: ms };
  }
  personalMax(p) { let m = 0; this.questions.forEach((q, i) => { const st = this.qstate[i]; if (!st.skipped && st.revealed && st.eligible.has(p.id)) m += q.points; }); return m; }

  // ---------------- thống kê một câu (sau khi công bố) ----------------
  stats(i, round = 'main') {
    const q = round === 'practice' ? this.pq && this.pq.q : this.questions[i]; if (!q) return null;
    const elig = round === 'practice' ? (this.pq ? this.pq.eligible : new Set()) : this.qstate[i].eligible;
    let answered = 0, correct = 0, partial = 0, wrong = 0, sum = 0; const dist = {}; const hints = {};
    for (const id of elig) {
      const p = this.players.get(id); if (!p) continue;
      const a = round === 'practice' ? p.practice.get(i) : p.answers.get(i); if (!a) continue;
      answered++; sum += a.g.points;
      if (a.g.correct) correct++; else if (a.g.ratio > 0) partial++; else wrong++;
      dist[a.g.key] = (dist[a.g.key] || 0) + 1;
      for (const h of a.g.wrong) hints[h] = (hints[h] || 0) + 1;
    }
    const total = [...elig].filter(id => this.players.has(id)).length;
    const distList = Object.entries(dist).map(([k, n]) => ({ key: k, label: C.keyLabel(q, k), n })).sort((a, b) => b.n - a.n);
    if (['single', 'image', 'situation'].includes(q.type)) q.data.options.forEach((o, oi) => { if (!dist[String(oi)]) distList.push({ key: String(oi), label: C.keyLabel(q, String(oi)), n: 0 }); });
    const common = Object.entries(hints).map(([hint, n]) => ({ hint, n })).sort((a, b) => b.n - a.n).slice(0, 4);
    const thr = Math.max(2, Math.ceil(answered * 0.2));
    const suggest = common.filter(c => c.n >= thr).map(c => `Giáo viên nên củng cố lại kiến thức: ${c.hint} (${c.n} học sinh)`);
    return { total, answered, missing: total - answered, correct, partial, wrong, correctPct: answered ? Math.round(correct / answered * 100) : 0, wrongPct: answered ? Math.round((partial + wrong) / answered * 100) : 0, avg: total ? Math.round(sum / total) : 0, max: q.points, dist: distList, common, suggest };
  }

  // ---------------- bảng xếp hạng (đồng hạng khi bằng điểm, không xét tốc độ) ----------------
  board(limit = 10) {
    const list = [...this.players.values()].map(p => ({ id: p.id, name: p.name, robot: p.robot, total: Math.round(p.total), sim: p.sim })).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'vi'));
    let rank = 0, last = null; list.forEach((x, i) => { if (x.total !== last) { rank = i + 1; last = x.total; } x.rank = rank; });
    return limit ? list.filter(x => x.rank <= limit && x.total > 0).slice(0, Math.max(limit, list.filter(x => x.rank <= limit && x.total > 0).length)) : list;
  }

  // ---------------- danh hiệu (chỉ trao khi có dữ liệu phù hợp) ----------------
  buildResults() {
    const ps = [...this.players.values()];
    const valid = this.questions.map((q, i) => i).filter(i => !this.qstate[i].skipped && this.qstate[i].opened);
    const sumOf = (p, pred) => valid.filter(i => pred(this.questions[i])).reduce((a, i) => a + (p.answers.get(i) ? p.answers.get(i).g.points : 0), 0);
    const maxOf = (pred) => valid.filter(i => pred(this.questions[i])).reduce((a, i) => a + this.questions[i].points, 0);
    const best = (score, minRatio, max) => { if (!max) return []; const sc = ps.map(p => ({ p, v: score(p) })); const top = Math.max(0, ...sc.map(x => x.v)); if (top <= 0 || top / max < minRatio) return []; return sc.filter(x => x.v === top).map(x => x.p); };
    const isCode = (q) => ['fill', 'order', 'predict', 'fixbug'].includes(q.type) || (q.data.groups || []).some(g => ['analyze', 'debug', 'apply'].includes(g)) && !!q.data.code;
    const isDebug = (q) => q.type === 'fixbug' || (q.data.groups || []).includes('debug');
    const titles = [];
    const push = (key, players) => { if (players.length) titles.push({ key, name: C.TITLES[key].name, desc: C.TITLES[key].desc, players: players.map(p => ({ id: p.id, name: p.name, robot: p.robot })) }); };
    push('top', best(p => p.total, 0.01, maxOf(() => true)));
    push('coder', best(p => sumOf(p, isCode), 0.5, maxOf(isCode)));
    push('debug', best(p => sumOf(p, isDebug), 0.5, maxOf(isDebug)));
    push('persist', valid.length ? ps.filter(p => valid.every(i => p.answers.has(i))) : []);
    // tiến bộ: sai ở câu thi nhưng làm đúng câu luyện tập tương tự do giáo viên mở
    const prog = ps.filter(p => [...p.practice.entries()].some(([qi, r]) => r.g.correct && p.answers.get(qi) && !p.answers.get(qi).g.correct));
    push('progress', prog);
    const e = this.energy();
    return { titles, energy: e, board: this.board(10), questions: valid.length };
  }

  // ---------------- gửi dữ liệu ----------------
  timing() { return { endsAt: this.endsAt, serverNow: now(), paused: this.paused, left: this.paused ? this.left : Math.max(0, this.endsAt - now()) }; }
  basePayload() {
    const st = this.stage >= 0 ? this.stages[this.stage] : null;
    return { phase: this.phase, kind: this.kind, code: this.code, title: this.setTitle, qi: this.qi, nq: this.questions.length, stage: this.stage, nStages: this.stages.length,
      stageInfo: this.stage >= 0 ? { ...C.STAGES[this.stage], from: st.from, to: st.to } : null, fallback: this.fallback, contest: !!this.settings.contest, board: this.settings.board,
      ...this.timing(), startedAt: this.startedAt, createdAt: this.createdAt, finaleMsg: this.settings.finaleMsg, openQuestion: this.settings.openQuestion, voice: this.settings.voice, expected: this.settings.expected || 0, plan: this.settings.plan, sessionId: this.sessionId, locked: this.locked };
  }
  questionPayload(seed) {
    const out = {};
    if (['question', 'locked', 'reveal'].includes(this.phase) && this.qi >= 0) {
      const q = this.questions[this.qi]; out.q = C.publicView(q, seed); out.q.n = this.qi + 1;
      if (this.phase === 'reveal') { out.answer = C.answerView(q); out.stats = this.stats(this.qi); out.hasSimilar = !!this.similarFor(this.qi); }
    }
    if (['practiceQ', 'practiceReveal'].includes(this.phase) && this.pq) {
      out.q = C.publicView(this.pq.q, seed); out.q.practice = true; out.q.forN = this.pq.forQi + 1;
      if (this.phase === 'practiceReveal') { out.answer = C.answerView(this.pq.q); out.stats = this.stats(this.pq.forQi, 'practice'); }
    }
    if (this.phase === 'secret' && this.secretIdx >= 0) { const s = C.SECRETS[this.secretIdx]; out.secret = { text: s.text, options: s.options, badge: s.badge }; }
    return out;
  }
  // ---------------- lời khen sau mỗi câu (chỉ khen tên – không bao giờ nêu tên bạn làm sai) ----------------
  streakOf(p, upto) {
    let n = 0;
    for (let j = upto; j >= 0; j--) { if (!this.qstate[j] || !this.qstate[j].revealed) continue; const a = p.answers.get(j); if (a && a.g.correct) n++; else break; }
    return n;
  }
  prevRevealed(i) { for (let j = i - 1; j >= 0; j--) if (this.qstate[j] && this.qstate[j].revealed) return j; return -1; }
  praise(i) {
    const st = this.qstate[i]; if (!st || !st.revealed) return null;
    const good = [], streaks = [], comeback = [], prev = this.prevRevealed(i);
    for (const id of st.eligible) {
      const p = this.players.get(id); if (!p) continue; const a = p.answers.get(i); if (!a || !a.g.correct) continue;
      good.push(p.name); const n = this.streakOf(p, i); if (n >= 3) streaks.push({ name: p.name, n });
      if (prev >= 0) { const b = p.answers.get(prev); if (b && !b.g.correct) comeback.push(p.name); }
    }
    for (let k = good.length - 1; k > 0; k--) { const r = Math.floor(Math.random() * (k + 1)); [good[k], good[r]] = [good[r], good[k]]; }
    streaks.sort((a, b) => b.n - a.n);
    return { nCorrect: good.length, names: good.slice(0, 14), streaks: streaks.slice(0, 6), comeback: comeback.slice(0, 6) };
  }
  hostPayload() {
    const p = { ...this.basePayload(), ...this.questionPayload(0), energy: this.energy(), counts: this.counts() };
    if (['board', 'finale', 'awards', 'ended'].includes(this.phase) || this.boardVisible && this.settings.board !== 'off' && ['stageDone'].includes(this.phase)) p.leaderboard = this.settings.board === 'off' && this.phase !== 'awards' ? null : this.board(10);
    if (this.results && ['finale', 'awards', 'ended'].includes(this.phase)) p.results = this.results;
    if (this.phase === 'reveal' && this.qi >= 0) { if (!this.praiseCache || this.praiseCache.qi !== this.qi || this.praiseCache.at !== this.qstate[this.qi].revealAt) this.praiseCache = { qi: this.qi, at: this.qstate[this.qi].revealAt, v: this.praise(this.qi) }; p.praise = this.praiseCache.v; }
    return p;
  }
  broadcastPhase() {
    this.lastActivity = now();
    const hp = this.hostPayload();
    this.io.to(this.hostRoom).emit('phase', hp);
    for (const p of this.players.values()) if (p.socketId) this.io.to(p.socketId).emit('phase', { ...this.basePayload(), ...this.questionPayload(seedOf(p, this.qi)) });
    this.sendKey();
  }
  // đáp án & phân bố trực tiếp – CHỈ gửi cho trung tâm điều khiển của giáo viên
  sendKey() {
    if (this.qi < 0 && !this.pq) return;
    const q = ['practiceQ', 'practiceReveal'].includes(this.phase) && this.pq ? this.pq.q : this.questions[this.qi]; if (!q) return;
    const i = ['practiceQ', 'practiceReveal'].includes(this.phase) ? this.pq.forQi : this.qi;
    this.io.to(this.ctlRoom).emit('key', { qi: this.qi, answer: C.answerView(q), stats: this.stats(i, ['practiceQ', 'practiceReveal'].includes(this.phase) ? 'practice' : 'main'), similar: this.qi >= 0 && !!this.similarFor(this.qi), type: q.type, title: (q.data.text || '').slice(0, 120) });
  }
  counts() {
    const ps = [...this.players.values()];
    const c = { joined: ps.length, connected: ps.filter(p => p.connected).length, ready: ps.filter(p => p.ready).length, sim: ps.filter(p => p.sim).length };
    if (this.qi >= 0 && ['question', 'locked', 'reveal'].includes(this.phase)) { const st = this.qstate[this.qi]; c.eligible = [...st.eligible].filter(id => this.players.has(id)).length; c.answered = ps.filter(p => p.answers.has(this.qi)).length; }
    if (this.pq && ['practiceQ', 'practiceReveal'].includes(this.phase)) { c.eligible = this.pq.eligible.size; c.answered = ps.filter(p => p.practice.has(this.pq.forQi)).length; }
    return c;
  }
  roster() {
    return [...this.players.values()].map(p => ({ id: p.id, name: p.name, sid: p.sid, robot: p.robot, style: p.style, connected: p.connected, ready: p.ready, sim: p.sim, total: Math.round(p.total),
      answered: this.qi >= 0 ? p.answers.has(this.qi) : false, n: p.answers.size, self: this.kind === 'practice' ? { idx: p.selfIdx, done: p.selfRes.size, pts: Math.round([...p.selfRes.values()].reduce((a, r) => a + r.g.points, 0)) } : null }));
  }
  flush() {
    if (!this.dirty) return; this.dirty = false;
    const counts = this.counts(); const e = this.energy();
    // màn chiếu: robot học sinh (tên + hình) cho phòng chờ & thành phố; KHÔNG có đáp án
    this.io.to(this.hostRoom).emit('live', { counts, energy: e, robots: [...this.players.values()].slice(0, 120).map(p => ({ id: p.id, name: p.name, robot: p.robot, style: p.style, c: p.connected, r: p.ready, a: this.qi >= 0 && p.answers.has(this.qi), t: C.tierOf(this.personalMax(p) ? p.total / this.personalMax(p) * 100 : 0) })) });
    this.io.to(this.ctlRoom).emit('roster', this.roster());
    this.sendKey();
  }
  sendSelf(p) {
    if (!p.socketId) return;
    const max = this.personalMax(p); const pct = max ? p.total / max * 100 : 0;
    const me = { qi: this.qi, phase: this.phase, id: p.id, name: p.name, sid: p.sid, robot: p.robot, style: p.style, ready: p.ready, total: Math.round(p.total), max, pct: Math.round(pct), tier: C.tierOf(pct), badges: p.badges, kind: this.kind };
    if (this.qi >= 0) { const a = p.answers.get(this.qi); me.answered = !!a; if (a && this.qstate[this.qi].revealed) me.result = { points: a.g.points, ratio: a.g.ratio, correct: a.g.correct, ans: a.ans, streak: a.g.correct ? this.streakOf(p, this.qi) : 0, comeback: a.g.correct && (() => { const j = this.prevRevealed(this.qi); const b = j >= 0 && p.answers.get(j); return !!(b && !b.g.correct); })() }; if (a && !this.qstate[this.qi].revealed) me.myAns = a.ans; }
    if (this.pq) { const a = p.practice.get(this.pq.forQi); me.pAnswered = !!a; if (a && this.phase === 'practiceReveal') me.pResult = { points: a.g.points, correct: a.g.correct, ans: a.ans }; }
    if (this.phase === 'secret') me.secretDone = p.secret.has(this.secretIdx);
    if (this.kind === 'practice') {
      const i = p.selfIdx; const q = this.questions[i];
      me.self = { idx: i, n: this.questions.length, done: p.selfRes.size, pts: Math.round([...p.selfRes.values()].reduce((a, r) => a + r.g.points, 0)), max: this.questions.reduce((a, x) => a + x.points, 0), q: q ? { ...C.publicView(q, seedOf(p, i)), n: i + 1 } : null };
      if (q && p.selfRes.has(i)) { const r = p.selfRes.get(i); me.self.res = { result: { points: r.g.points, max: q.points, correct: r.g.correct, wrong: r.g.wrong }, answer: C.answerView(q), canRetry: p.retry.get(i) === 'open', ans: r.ans }; }
    }
    if (this.results && ['finale', 'awards', 'ended'].includes(this.phase)) { me.titles = this.results.titles.filter(t => t.players.some(x => x.id === p.id)).map(t => t.name); me.rank = (this.board(0).find(x => x.id === p.id) || {}).rank; me.energy = this.results.energy.pct; }
    if (this.boardVisible && this.settings.board !== 'off' && ['board', 'finale', 'awards', 'ended'].includes(this.phase)) me.board = this.board(5);
    this.io.to(p.socketId).emit('self', me);
  }
  setFallback(v) { this.fallback = !!v; this.broadcastPhase(); return { ok: true }; }
  setLock(v) { this.locked = !!v; this.dirty = true; this.broadcastPhase(); return { ok: true, locked: this.locked }; }
  setOption(k, v) {
    if (k === 'autoAdvance') this.settings.autoAdvance = !!v;
    else if (k === 'board' && ['end', 'stage', 'off'].includes(v)) this.settings.board = v;
    else if (k === 'secret') this.settings.secret = !!v;
    else if (k === 'voice') this.settings.voice = !!v;
    else return { error: 'Tùy chọn không hợp lệ.' };
    this.broadcastPhase(); return { ok: true };
  }
  destroy() { clearTimeout(this.timer); clearTimeout(this.lockSoon); clearInterval(this.tick); }
}

// mỗi học sinh một thứ tự phương án riêng (ổn định khi kết nối lại)
function seedOf(p, qi) { return (p.id * 7919 + (qi + 1) * 104729) >>> 0; }

// chỉ giữ các trường hợp lệ của câu trả lời, giới hạn độ dài
function sanitizeAnswer(q, a) {
  a = a && typeof a === 'object' ? a : {};
  const s = (x, n = 300) => String(x ?? '').slice(0, n);
  switch (q.type) {
    case 'single': case 'image': case 'situation': return Number.isInteger(+a.choice) ? { choice: +a.choice } : {};
    case 'multiple': return { choices: (Array.isArray(a.choices) ? a.choices : []).slice(0, 20).map(Number).filter(Number.isInteger) };
    case 'truefalse': return { values: (Array.isArray(a.values) ? a.values : []).slice(0, 20).map(v => (v === true || v === false ? v : undefined)) };
    case 'fill': return { values: (Array.isArray(a.values) ? a.values : []).slice(0, 10).map(v => s(v, 200)) };
    case 'short': case 'predict': return a.text == null || String(a.text).trim() === '' ? {} : { text: s(a.text, 500) };
    case 'match': case 'classify': { const m = {}; for (const [k, v] of Object.entries(a.map || {}).slice(0, 40)) if (Number.isInteger(+k) && Number.isInteger(+v)) m[+k] = +v; return Object.keys(m).length ? { map: m } : {}; }
    case 'order': return { order: (Array.isArray(a.order) ? a.order : []).slice(0, 30).map(Number) };
    case 'fixbug': { const e = {}; for (const [k, v] of Object.entries(a.edits || {}).slice(0, 10)) if (Number.isInteger(+k)) e[+k] = s(v, 300); return Object.keys(e).length ? { edits: e } : {}; }
  }
  return {};
}

// câu trả lời của robot mô phỏng (chỉ phòng diễn tập)
function simAnswer(q, good) {
  const d = q.data; const r = (n) => Math.floor(Math.random() * n);
  switch (q.type) {
    case 'single': case 'image': case 'situation': return { choice: good ? d.correct : (d.correct + 1 + r(d.options.length - 1)) % d.options.length };
    case 'multiple': return { choices: good ? d.correct : d.options.map((_, i) => i).filter(() => Math.random() < 0.5) };
    case 'truefalse': return { values: d.statements.map(s => (good || Math.random() < 0.6 ? s.correct : !s.correct)) };
    case 'fill': return { values: d.blanks.map(b => (good || Math.random() < 0.5 ? b.accepted[0] : 'x')) };
    case 'short': case 'predict': return { text: good ? d.accepted[0] : (d.wrong && d.wrong[0] ? d.wrong[0].answer : '0') };
    case 'match': return { map: Object.fromEntries(d.left.map((_, i) => [i, good || Math.random() < 0.5 ? d.answer[i] : r(d.right.length)])) };
    case 'order': { const o = d.items.map((_, i) => i); if (!good) o.reverse(); return { order: o }; }
    case 'fixbug': return { edits: Object.fromEntries(d.bugs.map(b => [b.line, good || Math.random() < 0.4 ? b.accepted[0] : 'x'])) };
    case 'classify': return { map: Object.fromEntries(d.items.map((it, i) => [i, good || Math.random() < 0.5 ? it.cat : r(d.categories.length)])) };
  }
  return {};
}

module.exports = { CityRoom, sanitizeAnswer, simAnswer };
