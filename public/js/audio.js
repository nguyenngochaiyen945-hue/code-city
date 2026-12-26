// Âm thanh CODE CITY – tổng hợp hoàn toàn bằng Web Audio API (nhạc và hiệu ứng viết riêng cho trò chơi, không dùng tệp nhạc có bản quyền).
// Ba mức âm lượng riêng: nhạc nền, hiệu ứng, giọng nói. Mặc định: máy giáo viên có nhạc, điện thoại học sinh tắt tiếng.
// Không có âm thanh chế giễu khi trả lời sai.
const LS = 'cc_audio';
const saved = JSON.parse(localStorage.getItem(LS) || '{}');
export const audioSettings = { music: saved.music ?? 0.5, sfx: saved.sfx ?? 0.8, voice: saved.voice ?? 0.9, muted: saved.muted ?? false };
let ctx = null, master, musicBus, sfxBus, noiseBuf, duck = 1;
const save = () => localStorage.setItem(LS, JSON.stringify(audioSettings));
export function initAudio({ mutedDefault = false } = {}) { if (saved.muted === undefined) audioSettings.muted = mutedDefault; }
export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  ctx = new AC({ latencyHint: 'interactive' });
  master = ctx.createGain(); const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(master); master.connect(ctx.destination);
  musicBus = ctx.createGain(); sfxBus = ctx.createGain(); musicBus.connect(comp); sfxBus.connect(comp);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  apply(); if (pending !== undefined) { const m = pending; pending = undefined; playMusic(m); }
  return ctx;
}
function apply() { if (!ctx) return; master.gain.value = audioSettings.muted ? 0 : 1; musicBus.gain.setTargetAtTime(audioSettings.music * .45 * duck, ctx.currentTime, .15); sfxBus.gain.value = audioSettings.sfx; }
export function setVolume(kind, v) { audioSettings[kind] = +v; apply(); save(); if (kind === 'voice' && +v === 0) stopSpeak(); }
export function setMuted(m) { audioSettings.muted = !!m; apply(); save(); if (m) stopSpeak(); }
export function setDuck(on) { duck = on ? .3 : 1; apply(); }

const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
function tone(t, midi, dur, { type = 'triangle', vol = .2, bus = musicBus, att = .01, rel = .12, slide = 0, detune = 0 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(hz(midi), t); o.detune.value = detune; if (slide) o.frequency.exponentialRampToValueAtTime(hz(midi + slide), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.setValueAtTime(vol, t + Math.max(att, dur - rel)); g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + .05);
}
function noise(t, dur, { vol = .2, f = 3000, q = 1, type = 'bandpass', bus = musicBus, fEnd } = {}) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; const bf = ctx.createBiquadFilter(); bf.type = type; bf.frequency.setValueAtTime(f, t); bf.Q.value = q; if (fEnd) bf.frequency.exponentialRampToValueAtTime(fEnd, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(bf); bf.connect(g); g.connect(bus); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
}
const kick = (t, v = .45, bus = musicBus) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + .12); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .22); o.connect(g); g.connect(bus); o.start(t); o.stop(t + .24); };
const hat = (t, v = .05) => noise(t, .04, { vol: v, f: 8500, type: 'highpass' });
const clap = (t, v = .1) => noise(t, .1, { vol: v, f: 1800, q: .8 });

// ---------- Nhạc nền: mỗi kiểu là vòng 4 ô nhịp × 16 phách con ----------
const MOODS = {
  // phòng chờ: điện tử lung linh, nhịp chậm
  lobby: { bpm: 96, ch: [[57, 60, 64, 67], [53, 57, 60, 64], [60, 64, 67, 71], [55, 59, 62, 65]], bass: [33, 29, 36, 31], mel: [76, null, 79, null, 76, 74, null, 72, null, null, 74, null, 76, null, null, null] },
  // chủ đề chính CODE CITY: arpeggio dữ liệu, bass nảy, giai điệu hướng lên
  main: { bpm: 118, ch: [[60, 64, 67], [57, 60, 64], [65, 69, 72], [67, 71, 74]], bass: [36, 33, 41, 43], mel: [72, null, 76, 79, null, 84, null, 83, 79, null, 76, null, 74, null, 76, null] },
  // khi trả lời: rất nhẹ để học sinh tập trung
  quiz: { bpm: 100, ch: [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]], bass: [33, 29, 31, 28] },
  // nhiệm vụ cuối: hồi hộp, giọng thứ
  suspense: { bpm: 124, ch: [[57, 60, 64], [53, 57, 60], [52, 56, 59], [57, 60, 64]], bass: [33, 29, 28, 33] },
  // chiến thắng / trao giải
  victory: { bpm: 126, ch: [[60, 64, 67], [65, 69, 72], [55, 59, 62], [60, 64, 67]], bass: [36, 41, 31, 36], mel: [72, null, 72, 74, 76, null, 79, null, 76, null, 72, null, 74, null, 79, null] },
};
let mood = null, pending, timer = null, nextT = 0, step = 0;
export function playMusic(m) {
  if (!ctx) { pending = m; return; }
  if (m === mood) return; mood = m; step = 0; nextT = ctx.currentTime + .1; clearInterval(timer); if (m) timer = setInterval(tick, 25);
}
export const stopMusic = () => playMusic(null);
function tick() { const M = MOODS[mood]; if (!M) return; const spb = 60 / M.bpm / 4; while (nextT < ctx.currentTime + .15) { playStep(nextT, step, spb, M); nextT += spb; step++; } }
function playStep(t, s, spb, M) {
  const bar = Math.floor(s / 16) % 4, i = s % 16, ch = M.ch[bar];
  if (mood === 'quiz') {
    if (i === 0) ch.forEach(n => tone(t, n, spb * 15, { type: 'sine', vol: .03, att: .5, rel: .6 }));
    if (i % 8 === 0) tone(t, M.bass[bar], spb * 7, { type: 'sine', vol: .08 });
    if (i % 4 === 2) tone(t, ch[(s >> 2) % ch.length] + 24, spb * .8, { type: 'sine', vol: .018 });
    return;
  }
  if (mood === 'suspense') {
    if (i % 4 === 0) kick(t, .3); if (i % 2 === 1) hat(t, .03);
    noise(t, spb * .9, { vol: .03 + (s % 64) / 64 * .05, f: 1600, q: .7 });
    if (i % 8 === 0) tone(t, M.bass[bar], spb * 8, { type: 'sawtooth', vol: .05, att: .2 });
    if (i % 4 === 0) tone(t, ch[2] + 12 + (i % 8 ? 1 : 0), spb * 2, { type: 'triangle', vol: .025 });
    return;
  }
  if (mood === 'lobby') {
    if (i % 8 === 0) kick(t, .18); if (i === 12) clap(t, .04); if (i % 4 === 2) hat(t, .025);
    if (i === 0) ch.forEach(n => tone(t, n, spb * 15, { type: 'sawtooth', vol: .01, att: .6, rel: .8 }));
    if (i % 4 === 0) tone(t, M.bass[bar], spb * 3.5, { type: 'triangle', vol: .14 });
    tone(t, ch[i % ch.length] + 12, spb * .6, { type: 'sine', vol: .022, att: .003, rel: .05 });
    const n = M.mel[i]; if (n && bar % 2 === 0) tone(t, n, spb * 2, { type: 'sine', vol: .045 });
    return;
  }
  // main + victory
  const v = mood === 'victory';
  if (i % 4 === 0) kick(t, v ? .4 : .32); if (i === 4 || i === 12) clap(t, v ? .12 : .08); if (i % 2 === 1) hat(t, .04);
  if (i % 4 === 2 || (v && i % 2 === 0)) tone(t, M.bass[bar] + (i % 8 === 6 ? 12 : 0), spb * 1.4, { type: 'sawtooth', vol: .05 });
  tone(t, ch[i % 3] + 12 + (i % 6 >= 3 ? 12 : 0), spb * .55, { type: 'square', vol: .016, att: .002, rel: .04 });
  if (i === 0) ch.forEach(n => tone(t, n, spb * 15, { type: 'sawtooth', vol: .011, att: .3, rel: .5 }));
  const n = M.mel[i]; if (n && (v || bar >= 2)) { tone(t, n + (bar === 3 ? 2 : 0), spb * 1.3, { type: 'sine', vol: .06 }); tone(t, n + 12, spb, { type: 'triangle', vol: .02 }); }
  if (s % 64 === 56) noise(t, spb * 8, { vol: .04, f: 600, q: .8, fEnd: 6000 });
}

// ---------- Hiệu ứng ----------
const S = (fn) => (...a) => { if (!ctx || audioSettings.muted) return; try { fn(...a); } catch { /* bỏ qua */ } };
const now = () => ctx.currentTime;
const T = (t, n, d, o) => tone(t, n, d, { bus: sfxBus, ...o });
const N = (t, d, o) => noise(t, d, { bus: sfxBus, ...o });
export const sfx = {
  click: S(() => T(now(), 84, .05, { type: 'triangle', vol: .07 })),
  select: S(() => { const t = now(); T(t, 79, .05, { type: 'sine', vol: .07 }); T(t + .04, 86, .06, { type: 'sine', vol: .05 }); }),
  welcome: S(() => { const t = now(); [72, 79, 76, 84].forEach((n, i) => T(t + i * .11, n, .2, { type: 'sine', vol: .1 })); N(t, .6, { vol: .04, f: 3000, q: 3, fEnd: 9000 }); }),
  join: S(() => { const t = now(); T(t, 67, .25, { type: 'sine', vol: .06, slide: 17 }); N(t, .3, { vol: .05, f: 800, q: 2, fEnd: 6000 }); }),
  mission: S(() => { const t = now(); kick(t, .5, sfxBus); [60, 67, 72, 76].forEach((n, i) => T(t + i * .09, n, .5, { type: 'sawtooth', vol: .05 })); N(t, .8, { vol: .07, f: 400, q: .8, fEnd: 5000 }); }),
  tick: S(() => T(now(), 93, .03, { type: 'sine', vol: .05 })),
  countdown: S((last) => T(now(), last ? 84 : 76, last ? .3 : .12, { type: 'square', vol: .06 })),
  submit: S(() => { const t = now(); T(t, 76, .07, { vol: .1 }); T(t + .07, 83, .12, { vol: .1 }); }),
  energy: S(() => { const t = now(); for (let i = 0; i < 8; i++) T(t + i * .05, 72 + i * 2, .08, { type: 'sine', vol: .05 }); N(t, .5, { vol: .05, f: 2000, q: 4, fEnd: 8000 }); }),
  build: S(() => { const t = now(); kick(t, .45, sfxBus); N(t, .1, { vol: .14, f: 1600 }); [67, 74, 79].forEach((n, i) => T(t + .08 + i * .07, n, .25, { type: 'triangle', vol: .08 })); }),
  correct: S(() => { const t = now(); [72, 76, 79, 84].forEach((n, i) => T(t + i * .08, n, .22, { vol: .13 })); }),
  // khuyến khích nhẹ nhàng khi chưa đúng – không chế giễu
  encourage: S(() => { const t = now(); [67, 71, 74].forEach((n, i) => T(t + i * .1, n, .22, { type: 'sine', vol: .08 })); }),
  reveal: S(() => { const t = now(); kick(t, .4, sfxBus); N(t, .5, { vol: .12, f: 6000, type: 'highpass' }); [60, 64, 67, 72].forEach(n => T(t, n, .7, { type: 'sawtooth', vol: .035 })); }),
  stage: S(() => { const t = now(); [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => T(t + i * .07, n, .35, { type: i % 2 ? 'sine' : 'square', vol: .06 })); N(t + .4, .8, { vol: .06, f: 7000, q: .7 }); kick(t, .5, sfxBus); }),
  alarm: S(() => { const t = now(); for (let i = 0; i < 3; i++) { T(t + i * .5, 76, .22, { type: 'sawtooth', vol: .05, slide: 4 }); T(t + i * .5 + .25, 80, .22, { type: 'sawtooth', vol: .05, slide: -4 }); } }),
  victory: S(() => { const t = now(); let x = t; [[72, .15], [72, .15], [72, .15], [76, .45], [74, .15], [76, .15], [79, .9]].forEach(([n, d]) => { T(x, n, d, { type: 'square', vol: .08 }); T(x, n - 12, d, { vol: .09 }); x += d; }); [60, 64, 67, 72].forEach(n => T(x - .9, n, 1.2, { vol: .05 })); }),
  award: S(() => { const t = now(); for (let i = 0; i < 24; i++) N(t + i * .035 + Math.random() * .03, .05, { vol: .05, f: 1500 + Math.random() * 2500, q: .7 }); [79, 84, 88, 91].forEach((n, i) => T(t + i * .12, n, .4, { type: 'sine', vol: .07 })); }),
  whoosh: S(() => N(now(), .5, { vol: .12, f: 400, q: .8, fEnd: 4000 })),
};

// ---------- Giọng CODE (bộ đọc tiếng Việt có sẵn của trình duyệt; không gửi dữ liệu ra ngoài) ----------
let viVoice = null;
function pick() { if (typeof speechSynthesis === 'undefined') return; viVoice = speechSynthesis.getVoices().find(v => /^vi/i.test(v.lang)) || null; }
if (typeof speechSynthesis !== 'undefined') { pick(); speechSynthesis.onvoiceschanged = pick; }
export const hasVoice = () => !!viVoice;
export function speak(text, { onEnd } = {}) {
  const ok = typeof speechSynthesis !== 'undefined' && viVoice && !audioSettings.muted && audioSettings.voice > 0 && text;
  if (!ok) { onEnd && setTimeout(onEnd, Math.min(6000, 900 + String(text || '').length * 50)); return false; }
  speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(String(text).slice(0, 400)); u.voice = viVoice; u.lang = viVoice.lang; u.rate = 1.05; u.pitch = 1.2; u.volume = audioSettings.voice;
  u.onstart = () => setDuck(true); u.onend = u.onerror = () => { setDuck(false); onEnd && onEnd(); }; speechSynthesis.speak(u); return true;
}
export function stopSpeak() { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); setDuck(false); }
