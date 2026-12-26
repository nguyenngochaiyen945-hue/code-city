// Thành phố CODE CITY – đồ họa isometric 2.5D vẽ bằng Canvas (nguyên bản). Độ sáng từng công trình lấy từ kết quả thật do máy chủ gửi.
// API: createCity(canvas) → { setBuildings, setEnergy, setRobots, focus, tour, celebrate, emergency, highlight, setCalm, quality, destroy }
import { BUILDINGS, ROBOTS, TIERS } from './shared/city.mjs';

const rgb = (h) => { if (h[0] !== '#') return h.match(/\d+/g).slice(0, 3).map(Number); const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (t) => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

// màu chủ đạo của từng công trình khi đã khôi phục
const PAL = {
  solar: '#2f8cff', wind: '#e8f1ff', park: '#2fd17a', home: '#ffb347', school: '#ffd23f', hospital: '#f4f8ff',
  factory: '#ff7a45', data: '#7c5cff', lab: '#3de6ff', control: '#3de6ff', tower: '#ff5fa8', transit: '#7cf8d0',
};
const DARK = '#1a2540';

export function createCity(canvas, opts = {}) {
  const ctx = canvas.getContext('2d');
  const st = {
    b: Object.fromEntries(Object.keys(BUILDINGS).map(k => [k, 0])), shown: Object.fromEntries(Object.keys(BUILDINGS).map(k => [k, 0])),
    energy: 0, shownEnergy: 0, robots: [], cam: { x: 3, y: 3, z: 1 }, camT: { x: 3, y: 3, z: 1 }, tour: null, fx: [], emergency: false, highlight: null,
    calm: !!opts.calm || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches), q: 2, frames: [], labels: true, plots: [],
  };
  let W = 0, H = 0, dpr = 1, raf = 0, t0 = performance.now(), last = t0, dead = false;
  const stars = Array.from({ length: 120 }, (_, i) => ({ x: hash(i), y: hash(i + 99) * 0.55, r: hash(i + 7) * 1.4 + .3, p: hash(i + 3) * 6 }));
  const skyline = Array.from({ length: 34 }, (_, i) => ({ x: i / 34, w: .02 + hash(i + 50) * .03, h: .06 + hash(i + 80) * .16 }));
  const cars = Array.from({ length: 14 }, (_, i) => ({ lane: i % 7, axis: i % 2, p: hash(i + 11) * 8 - 1, v: .35 + hash(i + 5) * .4, c: ['#3de6ff', '#ffd23f', '#ff5fa8', '#7cf8d0'][i % 4] }));
  const drones = Array.from({ length: 6 }, (_, i) => ({ a: hash(i + 31) * 6.28, r: 2 + hash(i + 2) * 2.5, h: 120 + hash(i) * 80, v: .2 + hash(i + 9) * .25 }));

  function resize() {
    const r = canvas.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, st.q >= 2 ? 2 : 1.25);
    W = Math.max(320, r.width); H = Math.max(200, r.height); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null; if (ro) ro.observe(canvas); else addEventListener('resize', resize);
  resize();

  // ---------- phép chiếu ----------
  let TW = 80, ox = 0, oy = 0;
  const P = (gx, gy, z = 0) => [ox + (gx - gy) * TW / 2, oy + (gx + gy) * TW / 4 - z * TW / 80];
  const poly = (pts, fill, stroke) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); } };
  // khối hộp: x0..x1, y0..y1, z0..z1 (z theo đơn vị 1/80 ô)
  function box(x0, y0, x1, y1, z0, z1, top, left, right) {
    poly([P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], left);
    poly([P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)], right);
    poly([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], top);
  }
  const tone = (base, b) => { const lit = clamp(b * 1.15); return { top: mix('#1c2846', mix(base, '#ffffff', .35), lit), left: mix('#0d1530', mix(base, '#0a1430', .42), lit), right: mix('#141e3c', mix(base, '#0a1430', .2), lit) }; };
  // cửa sổ trên hai mặt đứng
  function windows(x0, y0, x1, y1, z0, z1, b, seed, rows = 4, cols = 3, color = '#ffe9a8') {
    const lit = b; const dz = (z1 - z0) / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const on = hash(seed + r * 13 + c * 7) < lit; const col = on ? color : '#0a1020';
      const za = z0 + dz * (r + .28), zb = z0 + dz * (r + .78);
      const xa = lerp(x0, x1, (c + .22) / cols), xb = lerp(x0, x1, (c + .78) / cols);
      poly([P(xa, y1, za), P(xb, y1, za), P(xb, y1, zb), P(xa, y1, zb)], col);
      const ya = lerp(y0, y1, (c + .22) / cols), yb = lerp(y0, y1, (c + .78) / cols);
      poly([P(x1, ya, za), P(x1, yb, za), P(x1, yb, zb), P(x1, ya, zb)], on ? color : '#0a1020');
    }
  }
  function glow(x, y, r, color, a) { if (a <= 0.01) return; const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color.replace('rgb', 'rgba').replace(')', `,${a})`)); g.addColorStop(1, color.replace('rgb', 'rgba').replace(')', ',0)')); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill(); }
  const glowHex = (x, y, r, hex, a) => glow(x, y, r, mix(hex, hex, 0), a);

  // ---------- các công trình ----------
  const DRAW = {
    solar(cx, cy, b, t) {
      const k = tone('#29406e', b); box(cx - .36, cy - .36, cx + .36, cy + .36, 0, 6, k.top, k.left, k.right);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
        const x0 = cx - .32 + i * .22, y0 = cy - .3 + j * .32; const pc = b > 0 ? mix('#123a7a', '#4fb6ff', b) : '#121a30';
        poly([P(x0, y0, 8), P(x0 + .19, y0, 8), P(x0 + .19, y0 + .26, 20), P(x0, y0 + .26, 20)], pc, b > .3 ? 'rgba(160,220,255,.5)' : null);
        if (b > .2) { const s = (Math.sin(t * 1.5 + i + j * 2) + 1) / 2; const [gx, gy] = P(x0 + .1, y0 + .13, 14); glowHex(gx, gy, TW * .12, '#bfe8ff', s * .35 * b); }
      }
    },
    wind(cx, cy, b, t) {
      const k = tone('#2a3858', b); box(cx - .2, cy - .2, cx + .2, cy + .2, 0, 4, k.top, k.left, k.right);
      [[-.15, -.1, 1], [.15, .12, 1.3]].forEach(([dx, dy, sp], n) => {
        const [bx, by] = P(cx + dx, cy + dy, 4); const [tx, ty] = P(cx + dx, cy + dy, 105);
        ctx.strokeStyle = b > 0 ? mix('#5b6b8c', '#f2f7ff', b) : '#3a4766'; ctx.lineWidth = TW * .05; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tx, ty); ctx.stroke();
        const ang = st.angle[n] || 0; ctx.save(); ctx.translate(tx, ty); ctx.fillStyle = b > 0 ? mix('#8090ac', '#ffffff', b) : '#4a5675';
        for (let i = 0; i < 3; i++) { ctx.rotate(2.094); ctx.save(); ctx.rotate(ang * sp); ctx.beginPath(); ctx.ellipse(0, -TW * .17, TW * .028, TW * .17, 0, 0, 6.283); ctx.fill(); ctx.restore(); }
        ctx.fillStyle = b > .2 ? '#3de6ff' : '#55617d'; ctx.beginPath(); ctx.arc(0, 0, TW * .045, 0, 6.283); ctx.fill(); ctx.restore();
        if (b > 0) glowHex(tx, ty, TW * .2, '#3de6ff', .3 * b);
      });
    },
    park(cx, cy, b, t) {
      poly([P(cx - .42, cy - .42, 2), P(cx + .42, cy - .42, 2), P(cx + .42, cy + .42, 2), P(cx - .42, cy + .42, 2)], b > 0 ? mix('#16304a', '#1f9e5c', b) : '#16223a');
      const [fx, fy] = P(cx, cy, 4); ctx.fillStyle = b > 0 ? mix('#203050', '#3de6ff', b) : '#24304c'; ctx.beginPath(); ctx.ellipse(fx, fy, TW * .14, TW * .07, 0, 0, 6.283); ctx.fill();
      if (b > .1) { for (let i = 0; i < 5; i++) { const h = (t * 40 + i * 9) % 30; const [wx, wy] = P(cx, cy, 6 + h); ctx.fillStyle = `rgba(160,240,255,${(1 - h / 30) * b})`; ctx.fillRect(wx - 1.5, wy, 3, 3); } }
      [[-.28, -.25], [.25, -.28], [-.25, .26], [.28, .2], [0, -.34]].forEach(([dx, dy], i) => {
        const [x, y] = P(cx + dx, cy + dy, 4); ctx.fillStyle = '#3b2a1e'; ctx.fillRect(x - 1.5, y - TW * .14, 3, TW * .14);
        ctx.fillStyle = b > 0 ? mix('#1c3a3a', i % 2 ? '#38e08a' : '#6cf0b8', b) : '#1d2c40'; ctx.beginPath(); ctx.arc(x, y - TW * .18, TW * .09, 0, 6.283); ctx.fill();
        if (b > .5) glowHex(x, y - TW * .18, TW * .14, '#7cf8d0', .12 * b);
      });
    },
    home(cx, cy, b, t) {
      [[-.2, -.15, 40], [.18, .15, 54]].forEach(([dx, dy, h], i) => {
        const x0 = cx + dx - .18, y0 = cy + dy - .16, x1 = cx + dx + .18, y1 = cy + dy + .16; const k = tone(PAL.home, b);
        box(x0, y0, x1, y1, 0, h, k.top, k.left, k.right); windows(x0, y0, x1, y1, 4, h - 4, b, 40 + i * 17, 3, 2);
        poly([P(x0, y0, h), P(x1, y0, h), P((x0 + x1) / 2, (y0 + y1) / 2, h + 18)], k.top); poly([P(x1, y0, h), P(x1, y1, h), P((x0 + x1) / 2, (y0 + y1) / 2, h + 18)], k.right);
        poly([P(x0, y1, h), P(x1, y1, h), P((x0 + x1) / 2, (y0 + y1) / 2, h + 18)], k.left);
        if (b > .6) { const [sx, sy] = P(x1 - .02, (y0 + y1) / 2, h + 6); ctx.fillStyle = '#4fb6ff'; ctx.fillRect(sx - 4, sy - 3, 8, 4); }
      });
      // cửa nhà mở khi được đánh thức
      const open = clamp(b * 2); const [dx, dy] = P(cx + .18, cy + .31, 0); ctx.fillStyle = b > 0 ? '#ffe9a8' : '#0a1020'; ctx.fillRect(dx - 4, dy - 14, 8 * open + 1, 14);
    },
    school(cx, cy, b, t) {
      const k = tone(PAL.school, b); box(cx - .38, cy - .26, cx + .38, cy + .26, 0, 46, k.top, k.left, k.right); windows(cx - .38, cy - .26, cx + .38, cy + .26, 4, 42, b, 77, 3, 5);
      box(cx - .1, cy - .1, cx + .1, cy + .1, 46, 70, k.top, k.left, k.right);
      const [px, py] = P(cx, cy, 70); ctx.strokeStyle = '#a7b6d6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - TW * .3); ctx.stroke();
      const wave = Math.sin(t * 3) * 3 * (b > 0 ? 1 : 0); ctx.fillStyle = b > 0 ? '#3de6ff' : '#2a3654'; ctx.beginPath(); ctx.moveTo(px, py - TW * .3); ctx.lineTo(px + TW * .16, py - TW * .26 + wave); ctx.lineTo(px, py - TW * .2); ctx.fill();
      const [cxs, cys] = P(cx, cy + .26, 58); ctx.fillStyle = b > .3 ? '#fff6cf' : '#1a2238'; ctx.beginPath(); ctx.arc(cxs + TW * .05, cys, TW * .05, 0, 6.283); ctx.fill();
    },
    hospital(cx, cy, b, t) {
      const k = tone(PAL.hospital, b); box(cx - .3, cy - .3, cx + .3, cy + .3, 0, 64, k.top, k.left, k.right); windows(cx - .3, cy - .3, cx + .3, cy + .3, 4, 60, b, 91, 4, 3, '#d9f2ff');
      const [x, y] = P(cx + .3, cy, 52); const on = b > .2; const pulse = on ? (Math.sin(t * 2.5) + 1) / 2 : 0;
      ctx.fillStyle = on ? `rgb(${255},${80 + 40 * pulse | 0},${100})` : '#3a2030'; ctx.fillRect(x - 3, y - 12, 6, 24); ctx.fillRect(x - 12, y - 3, 24, 6);
      if (on) glowHex(x, y, TW * .25, '#ff5f7a', .25 * b);
      const [hx, hy] = P(cx, cy, 64); ctx.strokeStyle = on ? '#7cf8d0' : '#2a3654'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(hx, hy, TW * .14, TW * .07, 0, 0, 6.283); ctx.stroke();
    },
    factory(cx, cy, b, t) {
      const k = tone(PAL.factory, b); box(cx - .38, cy - .3, cx + .38, cy + .3, 0, 36, k.top, k.left, k.right); windows(cx - .38, cy - .3, cx + .38, cy + .3, 6, 30, b, 13, 2, 5, '#ffd9a8');
      const kc = tone('#7a8aa8', b); box(cx + .16, cy - .26, cx + .28, cy - .14, 36, 88, kc.top, kc.left, kc.right);
      if (b > .1) for (let i = 0; i < 4; i++) { const p = ((t * .35 + i / 4) % 1); const [sx, sy] = P(cx + .22, cy - .2, 90 + p * 70); ctx.fillStyle = `rgba(200,220,255,${(1 - p) * .25 * b})`; ctx.beginPath(); ctx.arc(sx + p * 10, sy, TW * (.04 + p * .08), 0, 6.283); ctx.fill(); }
      // cánh tay robot lắp ráp
      const ang = b > 0 ? Math.sin(t * 2) * .6 * b : 0; const [ax, ay] = P(cx - .15, cy + .05, 36); ctx.strokeStyle = b > 0 ? '#ffb347' : '#3a4766'; ctx.lineWidth = TW * .045; ctx.lineCap = 'round';
      const ex = ax + Math.cos(-1.2 + ang) * TW * .22, ey = ay + Math.sin(-1.2 + ang) * TW * .22; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ex, ey); ctx.lineTo(ex + Math.cos(.6 - ang) * TW * .16, ey + Math.sin(.6 - ang) * TW * .16); ctx.stroke();
      if (b > .3) glowHex(ex, ey, TW * .1, '#ffd23f', .4 * b);
    },
    data(cx, cy, b, t) {
      for (let i = 0; i < 3; i++) {
        const x0 = cx - .36 + i * .25, y0 = cy - .3, x1 = x0 + .19, y1 = cy + .3; const k = tone('#3a2a7a', b); box(x0, y0, x1, y1, 0, 58, k.top, k.left, k.right);
        for (let r = 0; r < 8; r++) for (let c = 0; c < 3; c++) { const on = hash(i * 50 + r * 7 + c) < b && Math.sin(t * (3 + c) + r + i) > -.3; const [lx, ly] = P(lerp(x0, x1, .2 + c * .3), y1, 6 + r * 6.5); ctx.fillStyle = on ? (c === 1 ? '#7cf8d0' : '#b9a8ff') : '#120c28'; ctx.fillRect(lx - 1.6, ly - 1.6, 3.2, 3.2); }
      }
      if (b > .2) { const [x, y] = P(cx, cy, 70); for (let i = 0; i < 3; i++) { const p = (t * .6 + i / 3) % 1; ctx.strokeStyle = `rgba(160,130,255,${(1 - p) * .6 * b})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, TW * (.1 + p * .35), TW * (.05 + p * .17), 0, 0, 6.283); ctx.stroke(); } }
    },
    lab(cx, cy, b, t) {
      const k = tone('#20456e', b); box(cx - .34, cy - .34, cx + .34, cy + .34, 0, 16, k.top, k.left, k.right);
      const [x, y] = P(cx, cy, 16); const r = TW * .3; const g = ctx.createRadialGradient(x - r * .3, y - r * .6, r * .1, x, y - r * .3, r);
      g.addColorStop(0, b > 0 ? mix('#2a3a5c', '#e6fdff', b) : '#2a3a5c'); g.addColorStop(1, b > 0 ? mix('#16223a', '#1aa6d6', b) : '#16223a'); ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * .5, 0, 0, Math.PI); ctx.ellipse(x, y, r, r * .95, 0, Math.PI, 0); ctx.fill();
      if (b > .2) { ctx.strokeStyle = `rgba(61,230,255,${.6 * b})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y - r * .4, r * 1.1, r * .3, Math.sin(t) * .2, 0, 6.283); ctx.stroke(); glowHex(x, y - r * .5, r * 1.2, '#3de6ff', .18 * b); }
      const [ax, ay] = P(cx, cy, 16); ctx.fillStyle = b > .3 ? '#7cf8d0' : '#22304c'; ctx.beginPath(); ctx.arc(ax, ay - r * .95 - 6, 4, 0, 6.283); ctx.fill();
    },
    control(cx, cy, b, t) {
      const k = tone('#1d5a8a', b); box(cx - .4, cy - .4, cx + .4, cy + .4, 0, 14, k.top, k.left, k.right);
      const k2 = tone('#2a7fb8', b); box(cx - .22, cy - .22, cx + .22, cy + .22, 14, 120, k2.top, k2.left, k2.right); windows(cx - .22, cy - .22, cx + .22, cy + .22, 20, 112, b, 201, 7, 2, '#bff6ff');
      box(cx - .3, cy - .3, cx + .3, cy + .3, 120, 128, k.top, k.left, k.right);
      const [x, y] = P(cx, cy, 140); const on = b > .05;
      for (let i = 0; i < 3; i++) { ctx.strokeStyle = on ? `rgba(61,230,255,${.25 + .5 * b})` : 'rgba(80,100,140,.3)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y - i * 10, TW * (.36 - i * .08), TW * (.12 - i * .025), (st.calm ? 0 : t * .5) + i, 0, 6.283); ctx.stroke(); }
      if (on) { glowHex(x, y - 10, TW * .7, '#3de6ff', .25 * b); ctx.fillStyle = '#e6fdff'; ctx.beginPath(); ctx.arc(x, y - 14, 4 + 2 * Math.sin(t * 3), 0, 6.283); ctx.fill(); }
    },
    tower(cx, cy, b, t) {
      const [bx, by] = P(cx, cy, 0); const [tx, ty] = P(cx, cy, 130); const w = TW * .22;
      ctx.strokeStyle = b > 0 ? mix('#3a4766', '#ffb6d8', b) : '#3a4766'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(bx - w, by); ctx.lineTo(tx, ty); ctx.lineTo(bx + w, by); ctx.stroke();
      for (let i = 1; i < 7; i++) { const f = i / 7; const y = lerp(by, ty, f); const ww = w * (1 - f); ctx.beginPath(); ctx.moveTo(bx - ww, y); ctx.lineTo(bx + ww, lerp(by, ty, f + 1 / 7)); ctx.moveTo(bx + ww, y); ctx.lineTo(bx - ww, lerp(by, ty, f + 1 / 7)); ctx.stroke(); }
      const blink = Math.sin(t * 4) > 0; ctx.fillStyle = b > 0 && blink ? '#ff5fa8' : '#40263a'; ctx.beginPath(); ctx.arc(tx, ty, 4, 0, 6.283); ctx.fill();
      if (b > .1) for (let i = 0; i < 3; i++) { const p = (t * .5 + i / 3) % 1; ctx.strokeStyle = `rgba(255,95,168,${(1 - p) * .7 * b})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(tx, ty, TW * (.08 + p * .6), -2.6, -.5); ctx.stroke(); }
    },
    transit(cx, cy, b, t) {
      const k = tone('#2a4a5a', b); [[-.3, -.3], [.3, -.3], [.3, .3], [-.3, .3]].forEach(([dx, dy]) => box(cx + dx - .04, cy + dy - .04, cx + dx + .04, cy + dy + .04, 0, 30, k.top, k.left, k.right));
      const pts = [[-.34, -.34], [.34, -.34], [.34, .34], [-.34, .34]].map(([dx, dy]) => P(cx + dx, cy + dy, 32));
      ctx.strokeStyle = b > 0 ? mix('#3a4766', '#7cf8d0', b) : '#3a4766'; ctx.lineWidth = TW * .05; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.stroke();
      if (b > 0) { const n = 1 + Math.round(b * 2); for (let i = 0; i < n; i++) { const p = ((st.pod + i / n) % 1) * 4; const a = Math.floor(p), f = p - a; const A = pts[a], B = pts[(a + 1) % 4]; const x = lerp(A[0], B[0], f), y = lerp(A[1], B[1], f); ctx.fillStyle = '#e6fff6'; ctx.beginPath(); ctx.ellipse(x, y - 5, TW * .07, TW * .04, 0, 0, 6.283); ctx.fill(); glowHex(x, y - 5, TW * .12, '#7cf8d0', .5 * b); } }
    },
  };

  // nhà cá nhân của học sinh (khu dân cư quanh thành phố)
  function plot(x, y, tier, color, appear) {
    const s = .17 * appear; if (s <= .01) return;
    poly([P(x - .2, y - .2, 1), P(x + .2, y - .2, 1), P(x + .2, y + .2, 1), P(x - .2, y + .2, 1)], '#132042', 'rgba(61,230,255,.25)');
    if (tier < 1) return;
    const k = tone(color, .9); const h = 18 + tier * 4; box(x - s, y - s * .8, x + s, y + s * .8, 1, h, k.top, k.left, k.right);
    const [wx, wy] = P(x + s, y, h * .5); ctx.fillStyle = '#ffe9a8'; ctx.fillRect(wx - 2, wy - 2, 4, 4);
    if (tier >= 2) poly([P(x - s, y - s * .8, h + 1), P(x + s * .2, y - s * .8, h + 1), P(x + s * .2, y + s * .8, h + 6), P(x - s, y + s * .8, h + 6)], '#2f8cff');
    if (tier >= 3) { const [gx, gy] = P(x + s * .6, y, h + 3); ctx.fillStyle = '#38e08a'; ctx.beginPath(); ctx.arc(gx, gy, TW * .035, 0, 6.283); ctx.fill(); }
    if (tier >= 4) { const [rx, ry] = P(x + .12, y + .22, 2); ctx.fillStyle = color; ctx.beginPath(); ctx.arc(rx, ry - 6, 3.5, 0, 6.283); ctx.fill(); ctx.fillRect(rx - 3, ry - 3, 6, 5); }
    if (tier >= 5) { const [ax, ay] = P(x - s * .5, y, h + 4); ctx.strokeStyle = '#ff5fa8'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax, ay - TW * .14); ctx.stroke(); ctx.fillStyle = '#ff5fa8'; ctx.beginPath(); ctx.arc(ax, ay - TW * .14, 2.5, 0, 6.283); ctx.fill(); }
  }
  // vị trí khu đất cá nhân: vòng quanh lưới 6×6, mỗi ô 4 khu
  const plotSpots = []; for (let ring = 0; ring < 2; ring++) { const lo = -1 - ring, hi = 6 + ring; for (let gx = lo; gx <= hi; gx++) for (let gy = lo; gy <= hi; gy++) { if (gx > lo && gx < hi && gy > lo && gy < hi) continue; for (const [a, c] of [[.27, .27], [.73, .27], [.27, .73], [.73, .73]]) plotSpots.push([gx + a, gy + c]); } }
  plotSpots.sort((A, B) => (Math.hypot(A[0] - 3, A[1] - 3) - Math.hypot(B[0] - 3, B[1] - 3)) || (A[0] + A[1]) - (B[0] + B[1]));

  // ---------- vòng lặp ----------
  st.angle = [0, 0]; st.pod = 0;
  function frame(now) {
    if (dead) return; raf = requestAnimationFrame(frame);
    if (document.hidden) { last = now; return; }
    const dt = Math.min(.1, (now - last) / 1000); last = now; const t = (now - t0) / 1000;
    // tự giảm hiệu ứng trên máy yếu
    st.frames.push(dt); if (st.frames.length > 90) { const avg = st.frames.reduce((a, b) => a + b, 0) / st.frames.length; st.frames = []; if (avg > 1 / 28 && st.q > 0) { st.q--; resize(); } }
    const spd = st.calm ? .15 : 1;
    for (const k in st.b) st.shown[k] += (st.b[k] - st.shown[k]) * Math.min(1, dt * 1.6);
    st.shownEnergy += (st.energy - st.shownEnergy) * Math.min(1, dt * 1.5);
    const windB = (st.shown.wind || 0); st.angle[0] += dt * (0.3 + windB * 3) * spd; st.angle[1] = st.angle[0]; st.pod += dt * .08 * spd * (st.shown.transit > 0 ? 1 : 0);
    // camera
    if (st.tour) { const T = st.tour; T.t += dt; const seg = Math.min(T.path.length - 2, Math.floor(T.t / T.seg)); const f = ease(clamp((T.t - seg * T.seg) / T.seg)); const A = T.path[seg], B = T.path[seg + 1]; st.camT = { x: lerp(A[0], B[0], f), y: lerp(A[1], B[1], f), z: lerp(A[2], B[2], f) }; if (T.t >= T.seg * (T.path.length - 1)) { st.tour = null; st.camT = { x: 3, y: 3, z: 1 }; T.done && T.done(); } }
    const kk = Math.min(1, dt * (st.calm ? 8 : 2.2)); st.cam.x += (st.camT.x - st.cam.x) * kk; st.cam.y += (st.camT.y - st.cam.y) * kk; st.cam.z += (st.camT.z - st.cam.z) * kk;
    draw(t, dt);
  }
  function draw(t, dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const E = clamp(st.shownEnergy / 100);
    // bầu trời: tối khi mất điện, sáng dần theo năng lượng thật
    const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, mix('#02040d', '#0b2a66', E)); sky.addColorStop(.6, mix('#060b1e', '#1d4f9e', E)); sky.addColorStop(1, mix('#0a1022', '#3a7bd5', E * .8));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    for (const s of stars) { const a = (.4 + .6 * Math.sin(t * 1.3 + s.p)) * (1 - E * .7); ctx.fillStyle = `rgba(220,235,255,${a})`; ctx.fillRect(s.x * W, s.y * H, s.r, s.r); }
    if (st.emergency) { const p = (Math.sin(t * 4) + 1) / 2; ctx.fillStyle = `rgba(255,60,60,${.06 + p * .08})`; ctx.fillRect(0, 0, W, H); }
    ctx.fillStyle = mix('#070d22', '#16306a', E); for (const b of skyline) ctx.fillRect(b.x * W, H * (.5 - b.h), b.w * W, H * .5);
    for (const b of skyline) if (hash(b.x * 99) < E) { ctx.fillStyle = 'rgba(255,233,168,.5)'; ctx.fillRect(b.x * W + b.w * W * .3, H * (.5 - b.h * .7), 2, 2); }

    TW = Math.min(W / 9.5, H / 5.4) * st.cam.z;
    ox = W / 2 - (st.cam.x - st.cam.y) * TW / 2; oy = H * .56 - (st.cam.x + st.cam.y) * TW / 4;
    // nền thành phố
    poly([P(-3, -3, 0), P(9, -3, 0), P(9, 9, 0), P(-3, 9, 0)], mix('#081024', '#10224a', E));
    poly([P(0, 0, 0), P(6, 0, 0), P(6, 6, 0), P(0, 6, 0)], mix('#0c1630', '#16305e', E));
    // đường phố + vạch sáng
    ctx.lineWidth = Math.max(1, TW * .08); ctx.strokeStyle = mix('#0a1226', '#0f1d3c', E);
    for (let i = 0; i <= 6; i++) { let [a, b] = [P(i, 0), P(i, 6)]; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); [a, b] = [P(0, i), P(6, i)]; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); }
    ctx.lineWidth = 1; ctx.strokeStyle = `rgba(61,230,255,${.08 + .3 * E})`;
    for (let i = 0; i <= 6; i++) { let [a, b] = [P(i, 0), P(i, 6)]; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); [a, b] = [P(0, i), P(6, i)]; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); }
    // dòng năng lượng (sóng dữ liệu) từ trạm năng lượng tới các công trình đã sáng
    const src = BUILDINGS.solar; const power = Math.max(st.shown.solar, st.shown.wind);
    if (power > .02 && st.q > 0) for (const k in BUILDINGS) { if (k === 'solar' || st.shown[k] < .05) continue; const B = BUILDINGS[k]; const [ax, ay] = P(src.x + .5, src.y + 1); const [bx, by] = P(B.x + .5, B.y + .5); const n = st.q >= 2 ? 3 : 1;
      for (let i = 0; i < n; i++) { const p = (t * .35 + i / n + hash(B.x * 7 + B.y)) % 1; const x = lerp(ax, bx, p), y = lerp(ay, by, p); ctx.fillStyle = `rgba(124,248,208,${.7 * st.shown[k] * Math.sin(p * Math.PI)})`; ctx.beginPath(); ctx.arc(x, y, 2.5, 0, 6.283); ctx.fill(); } }
    // đèn đường (chặng 1)
    const lamp = clamp((st.shown.solar + st.shown.wind + st.shown.park) / 3 * 1.5);
    for (let i = 0; i <= 6; i += 2) for (let j = 0; j <= 6; j += 2) { const [x, y] = P(i, j, 0); ctx.fillStyle = '#2a3654'; ctx.fillRect(x - 1, y - TW * .2, 2, TW * .2); ctx.fillStyle = lamp > .05 ? `rgba(255,233,168,${.4 + .6 * lamp})` : '#1a2238'; ctx.beginPath(); ctx.arc(x, y - TW * .2, 2.6, 0, 6.283); ctx.fill(); if (lamp > .05 && st.q > 0) glowHex(x, y - TW * .18, TW * .22, '#ffe9a8', .18 * lamp); }
    // xe tự hành (khi hệ thống giao thông được khôi phục)
    const traffic = st.shown.transit; const nCars = Math.round(cars.length * clamp(traffic * 1.2 + E * .3));
    for (let i = 0; i < nCars; i++) { const c = cars[i]; c.p += dt * c.v * (st.calm ? .2 : 1); if (c.p > 7) c.p = -1; const gx = c.axis ? c.lane : c.p, gy = c.axis ? c.p : c.lane; if (gx < 0 || gy < 0 || gx > 6 || gy > 6) continue; const [x, y] = P(gx, gy, 3); ctx.fillStyle = c.c; ctx.fillRect(x - 3, y - 2, 6, 3); if (st.q > 0) glowHex(x, y, 8, c.c, .35); }

    // sắp xếp vẽ theo chiều sâu
    const items = [];
    for (const k in BUILDINGS) { const B = BUILDINGS[k]; items.push({ d: B.x + B.y + 1, f: () => { DRAW[k](B.x + .5, B.y + .5, st.shown[k], t); if (st.highlight === k || (st.labels && st.labelSet && st.labelSet.has(k))) label(k, B); } }); }
    st.robots.slice(0, plotSpots.length).forEach((r, i) => { const [x, y] = plotSpots[i]; r.ap = Math.min(1, (r.ap || 0) + dt * 1.5); items.push({ d: x + y, f: () => plot(x, y, r.t || 0, (ROBOTS[r.robot] || ROBOTS.vimach).color, ease(r.ap)) }); });
    items.sort((a, b) => a.d - b.d).forEach(it => it.f());
    // robot kỹ sư trong quảng trường (phòng chờ)
    if (st.plaza) drawPlaza(t, dt);
    for (const d of drones) { if (E < .3) break; d.a += dt * d.v * (st.calm ? .2 : 1); const gx = 3 + Math.cos(d.a) * d.r, gy = 3 + Math.sin(d.a) * d.r; const [x, y] = P(gx, gy, d.h); ctx.fillStyle = '#e6fdff'; ctx.fillRect(x - 4, y - 1, 8, 2); ctx.fillStyle = Math.sin(t * 8 + d.a) > 0 ? '#ff5fa8' : '#3de6ff'; ctx.fillRect(x - 1, y + 1, 2, 2); }
    // pháo hoa / hạt sáng
    st.fx = st.fx.filter(p => (p.life -= dt) > 0); for (const p of st.fx) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; ctx.fillStyle = p.c; ctx.globalAlpha = clamp(p.life / p.max); ctx.fillRect(p.x, p.y, p.s, p.s); } ctx.globalAlpha = 1;
  }
  function label(k, B) {
    const [x0, y0] = P(B.x + .5, B.y + .5, 150); const txt = BUILDINGS[k].name; const pct = Math.round(st.b[k] * 100) + '%';
    ctx.font = `800 ${Math.max(12, TW * .16)}px "Baloo 2", sans-serif`; const w = ctx.measureText(txt + '  ' + pct).width + 20; const h = Math.max(22, TW * .27);
    // giữ nhãn luôn nằm trọn trong màn hình (kể cả lúc máy quay đang lia), không đè thanh trên cùng
    let x = Math.min(W - w / 2 - 8, Math.max(w / 2 + 8, x0)); let y = Math.min(H - 8, Math.max(H * .1 + h, y0));
    ctx.fillStyle = 'rgba(4,12,34,.85)'; ctx.strokeStyle = st.b[k] > 0 ? '#3de6ff' : '#55617d'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h, w, h, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(txt, x - w / 2 + 10, y - h / 2); ctx.fillStyle = st.b[k] > 0 ? '#7cf8d0' : '#8a96b4'; ctx.textAlign = 'right'; ctx.fillText(pct, x + w / 2 - 10, y - h / 2); ctx.textAlign = 'left';
  }
  // quảng trường phòng chờ: robot xuất hiện bằng tia dịch chuyển
  function drawPlaza(t, dt) {
    const list = st.robots; const n = list.length; const show = Math.min(n, 60);
    for (let i = 0; i < show; i++) {
      const r = list[i]; r.pz = Math.min(1, (r.pz || 0) + dt * 1.2);
      const ring = Math.floor(Math.sqrt(i)), ang = i * 2.39996; const rad = .9 + ring * .28; const gx = 3 + Math.cos(ang) * rad * .9, gy = 3 + Math.sin(ang) * rad * .9;
      const [x, y] = P(gx, gy, 0); const R = ROBOTS[r.robot] || ROBOTS.vimach; const s = TW * .09; const bob = st.calm ? 0 : Math.sin(t * 3 + i) * 2;
      if (r.pz < 1) { ctx.fillStyle = `rgba(61,230,255,${(1 - r.pz) * .6})`; ctx.fillRect(x - s * .8, y - TW * 1.2, s * 1.6, TW * 1.2); }
      ctx.globalAlpha = ease(r.pz); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(x, y, s * 1.1, s * .45, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = mix(R.color, '#000000', .25); ctx.beginPath(); ctx.roundRect(x - s * .8, y - s * 2.1 + bob, s * 1.6, s * 1.5, s * .4); ctx.fill();
      ctx.fillStyle = R.color; ctx.beginPath(); ctx.arc(x, y - s * 2.7 + bob, s * .85, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#071427'; ctx.beginPath(); ctx.roundRect(x - s * .6, y - s * 3 + bob, s * 1.2, s * .55, s * .25); ctx.fill();
      ctx.fillStyle = r.r ? '#7cf8d0' : R.accent; ctx.fillRect(x - s * .4, y - s * 2.85 + bob, s * .22, s * .25); ctx.fillRect(x + s * .18, y - s * 2.85 + bob, s * .22, s * .25);
      if (n <= 30 && r.name) { ctx.font = `700 ${Math.max(10, TW * .1)}px Nunito, sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(4,12,34,.7)'; const w = ctx.measureText(r.name).width + 8; ctx.fillRect(x - w / 2, y + 3, w, TW * .14); ctx.fillStyle = '#e6fdff'; ctx.fillText(r.name, x, y + 3 + TW * .1); ctx.textAlign = 'left'; }
      ctx.globalAlpha = 1;
    }
  }

  raf = requestAnimationFrame(frame);
  const api = {
    setBuildings(map) { for (const k in map) if (k in st.b) st.b[k] = clamp(+map[k] || 0); },
    setEnergy(p) { st.energy = clamp(+p || 0, 0, 100); },
    setRobots(list, { plaza = false } = {}) { const old = new Map(st.robots.map(r => [r.id, r])); st.robots = list.map(r => Object.assign(old.get(r.id) || {}, r)); st.plaza = plaza; },
    focus(k, z = 1.7) { if (!k || !BUILDINGS[k]) { st.camT = { x: 3, y: 3, z: 1 }; return; } const B = BUILDINGS[k]; st.camT = { x: B.x + .5, y: B.y + .5, z: st.calm ? 1 : z }; },
    labels(set) { st.labelSet = set ? new Set(set) : null; },
    highlight(k) { st.highlight = k || null; },
    tour(done) { if (st.calm) { done && setTimeout(done, 400); return; } const C = BUILDINGS.control; st.tour = { t: 0, seg: 2.2, done, path: [[C.x + .5, C.y + .5, 2.2], [1, 1, 1.5], [5, 1, 1.4], [5, 5, 1.4], [1, 5, 1.4], [3, 3, .95]] }; },
    celebrate(n = 120) { const m = st.q >= 2 ? n : n / 3; for (let i = 0; i < m; i++) { const x = W * (.15 + Math.random() * .7), y = H * (.1 + Math.random() * .3); const a = Math.random() * 6.28, v = 60 + Math.random() * 160; st.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 1.2 + Math.random(), max: 2, s: 2 + Math.random() * 3, c: ['#3de6ff', '#ffd23f', '#ff5fa8', '#7cf8d0', '#ffffff'][i % 5] }); } },
    emergency(on) { st.emergency = !!on; },
    setCalm(v) { st.calm = !!v; },
    quality: () => st.q,
    destroy() { dead = true; cancelAnimationFrame(raf); if (ro) ro.disconnect(); },
  };
  void TIERS; return api;
}
