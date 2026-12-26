// 12 robot kỹ sư và trợ lý CODE – vẽ bằng SVG (nguyên bản, không dùng emoji, không dùng ảnh có bản quyền)
import { ROBOTS } from './shared/city.mjs';

let uid = 0;
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; const f = (c) => Math.max(0, Math.min(255, Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k))); return '#' + ((1 << 24) + (f(r) << 16) + (f(g) << 8) + f(b)).toString(16).slice(1); };

function head(shape, id) {
  const f = `url(#hg${id})`;
  switch (shape) {
    case 'square': return `<rect x="22" y="14" width="56" height="44" rx="10" fill="${f}"/>`;
    case 'dome': return `<path d="M20 56 V40 a30 26 0 0 1 60 0 V56 z" fill="${f}"/>`;
    case 'tv': return `<rect x="18" y="16" width="64" height="42" rx="14" fill="${f}"/><rect x="16" y="30" width="6" height="14" rx="3" fill="${f}"/><rect x="78" y="30" width="6" height="14" rx="3" fill="${f}"/>`;
    case 'capsule': return `<rect x="24" y="10" width="52" height="50" rx="26" fill="${f}"/>`;
    case 'visor': return `<path d="M22 58 V30 q0 -16 28 -16 q28 0 28 16 V58 z" fill="${f}"/>`;
    default: return `<circle cx="50" cy="36" r="27" fill="${f}"/>`;
  }
}
function antenna(kind, c, a) {
  switch (kind) {
    case 'bolt': return `<path d="M52 2 L44 14 H51 L47 22 L58 9 H51 Z" fill="${a}" stroke="${c}" stroke-width="1"/>`;
    case 'star': return `<line x1="50" y1="14" x2="50" y2="7" stroke="${c}" stroke-width="3"/><path d="M50 -1 l2.4 5 5.4 .6 -4 3.7 1.1 5.3 -4.9 -2.7 -4.9 2.7 1.1 -5.3 -4 -3.7 5.4 -.6z" fill="${a}"/>`;
    case 'twin': return `<line x1="38" y1="16" x2="32" y2="4" stroke="${c}" stroke-width="3"/><line x1="62" y1="16" x2="68" y2="4" stroke="${c}" stroke-width="3"/><circle cx="32" cy="4" r="3.5" fill="${a}"/><circle cx="68" cy="4" r="3.5" fill="${a}"/>`;
    case 'gear': return `<line x1="50" y1="14" x2="50" y2="8" stroke="${c}" stroke-width="3"/><circle cx="50" cy="5" r="5" fill="none" stroke="${a}" stroke-width="3" stroke-dasharray="3 2"/>`;
    case 'dish': return `<line x1="60" y1="16" x2="66" y2="8" stroke="${c}" stroke-width="3"/><path d="M58 4 a9 9 0 0 0 16 6 z" fill="${a}"/>`;
    case 'moon': return `<line x1="50" y1="14" x2="50" y2="8" stroke="${c}" stroke-width="3"/><path d="M53 0 a6 6 0 1 0 2 10 a5 5 0 1 1 -2 -10z" fill="${a}"/>`;
    case 'ring': return `<line x1="50" y1="14" x2="50" y2="9" stroke="${c}" stroke-width="3"/><ellipse cx="50" cy="6" rx="9" ry="3.5" fill="none" stroke="${a}" stroke-width="2.5"/><circle cx="50" cy="6" r="2.5" fill="${a}"/>`;
    case 'fin': return `<path d="M40 16 Q50 -2 64 4 Q56 8 58 16 z" fill="${c}"/>`;
    default: return `<line x1="50" y1="14" x2="50" y2="6" stroke="${c}" stroke-width="3"/><circle cx="50" cy="5" r="4.5" fill="${a}" class="rb-led"/>`;
  }
}
function eyes(kind, a, mood) {
  const happy = mood === 'happy' || mood === 'cheer';
  const blink = '<animate attributeName="ry" values="6;6;0.6;6" keyTimes="0;.92;.96;1" dur="4s" repeatCount="indefinite"/>';
  const screen = `<rect x="29" y="25" width="42" height="22" rx="10" fill="#071427"/>`;
  if (happy) return screen + `<path d="M35 39 q5 -8 10 0 M55 39 q5 -8 10 0" stroke="${a}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
  if (mood === 'think') return screen + `<rect x="35" y="34" width="10" height="4" rx="2" fill="${a}"/><circle cx="60" cy="34" r="5" fill="${a}"/>`;
  switch (kind) {
    case 'visor': return `<rect x="27" y="27" width="46" height="16" rx="8" fill="#071427"/><rect x="31" y="31" width="38" height="8" rx="4" fill="${a}" opacity=".9"><animate attributeName="x" values="31;35;31;27;31" dur="5s" repeatCount="indefinite"/></rect>`;
    case 'pixel': return screen + `<rect x="35" y="30" width="9" height="11" fill="${a}"/><rect x="56" y="30" width="9" height="11" fill="${a}"/>`;
    case 'ring': return screen + `<circle cx="40" cy="36" r="5.5" fill="none" stroke="${a}" stroke-width="3"/><circle cx="60" cy="36" r="5.5" fill="none" stroke="${a}" stroke-width="3"/>`;
    default: return screen + `<ellipse cx="40" cy="36" rx="5" ry="6" fill="${a}">${blink}</ellipse><ellipse cx="60" cy="36" rx="5" ry="6" fill="${a}">${blink}</ellipse>`;
  }
}

// robot kỹ sư của học sinh
export function robotSVG(key, { size = 96, mood = 'idle', name = '', glow = false } = {}) {
  const R = ROBOTS[key] || ROBOTS.vimach; const id = ++uid; const c = R.color, a = R.accent;
  return `<svg class="robot ${mood}" width="${size}" height="${size * 1.2}" viewBox="0 -4 100 124" role="img" aria-label="Robot ${name || R.name}">
  <defs><linearGradient id="hg${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(c, .35)}"/><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="${shade(c, -.35)}"/></linearGradient>
  <linearGradient id="bg${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${shade(c, .15)}"/><stop offset="1" stop-color="${shade(c, -.45)}"/></linearGradient>
  <radialGradient id="gl${id}"><stop offset="0" stop-color="${a}" stop-opacity=".9"/><stop offset="1" stop-color="${a}" stop-opacity="0"/></radialGradient></defs>
  ${glow ? `<circle cx="50" cy="70" r="48" fill="url(#gl${id})" opacity=".45"/>` : ''}
  <ellipse cx="50" cy="116" rx="26" ry="5" fill="#000" opacity=".3"/>
  <g class="rb-body">
    <rect x="30" y="98" width="14" height="14" rx="5" fill="${shade(c, -.45)}"/><rect x="56" y="98" width="14" height="14" rx="5" fill="${shade(c, -.45)}"/>
    <path d="M26 66 q-10 6 -8 22" stroke="${shade(c, -.25)}" stroke-width="8" fill="none" stroke-linecap="round" class="rb-arm-l"/>
    <path d="M74 66 q10 6 8 22" stroke="${shade(c, -.25)}" stroke-width="8" fill="none" stroke-linecap="round" class="rb-arm-r"/>
    <rect x="26" y="60" width="48" height="42" rx="14" fill="url(#bg${id})"/>
    <rect x="36" y="70" width="28" height="18" rx="6" fill="#071427"/>
    <path d="M40 79 h6 l3 -5 l4 10 l3 -5 h4" stroke="${a}" stroke-width="2" fill="none"><animate attributeName="opacity" values="1;.4;1" dur="1.6s" repeatCount="indefinite"/></path>
    <rect x="44" y="54" width="12" height="8" rx="3" fill="${shade(c, -.5)}"/>
    ${antenna(R.ant, shade(c, -.3), a)}
    ${head(R.head, id)}
    <path d="M30 20 q14 -6 30 -2" stroke="#fff" stroke-opacity=".35" stroke-width="3" fill="none" stroke-linecap="round"/>
    ${eyes(R.eye, a, mood)}
  </g></svg>`;
}

// CODE – trợ lý robot của thành phố: thân trắng ngọc, màn hình mặt biểu cảm, vòng sáng dữ liệu
export function codeSVG({ size = 160, mood = 'idle' } = {}) {
  const id = ++uid; const a = '#3de6ff';
  const face = {
    idle: `<ellipse cx="80" cy="66" rx="8" ry="10" fill="${a}"><animate attributeName="ry" values="10;10;1;10" keyTimes="0;.9;.95;1" dur="3.6s" repeatCount="indefinite"/></ellipse><ellipse cx="120" cy="66" rx="8" ry="10" fill="${a}"><animate attributeName="ry" values="10;10;1;10" keyTimes="0;.9;.95;1" dur="3.6s" repeatCount="indefinite"/></ellipse><path d="M88 88 q12 8 24 0" stroke="${a}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    talk: `<ellipse cx="80" cy="64" rx="8" ry="10" fill="${a}"/><ellipse cx="120" cy="64" rx="8" ry="10" fill="${a}"/><ellipse cx="100" cy="90" rx="10" ry="5" fill="${a}"><animate attributeName="ry" values="2;7;3;6;2" dur=".6s" repeatCount="indefinite"/></ellipse>`,
    happy: `<path d="M70 70 q10 -14 20 0 M110 70 q10 -14 20 0" stroke="${a}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M84 86 q16 14 32 0" stroke="${a}" stroke-width="5" fill="none" stroke-linecap="round"/>`,
    cheer: `<path d="M70 70 q10 -14 20 0 M110 70 q10 -14 20 0" stroke="#ffd23f" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M82 84 q18 20 36 0 z" fill="#ffd23f"/>`,
    think: `<rect x="72" y="62" width="16" height="5" rx="2.5" fill="${a}"/><ellipse cx="120" cy="64" rx="8" ry="10" fill="${a}"/><path d="M90 90 h20" stroke="${a}" stroke-width="4" stroke-linecap="round"/>`,
    alert: `<ellipse cx="80" cy="66" rx="9" ry="11" fill="#ff9f43"/><ellipse cx="120" cy="66" rx="9" ry="11" fill="#ff9f43"/><ellipse cx="100" cy="92" rx="7" ry="6" fill="#ff9f43"/>`,
  }[mood] || '';
  return `<svg class="code-bot ${mood}" width="${size}" height="${size * 1.15}" viewBox="0 0 200 230" role="img" aria-label="Trợ lý robot CODE">
  <defs><linearGradient id="cb${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#d6e6f7"/><stop offset="1" stop-color="#8ea7c6"/></linearGradient>
  <radialGradient id="ch${id}"><stop offset="0" stop-color="${a}" stop-opacity=".55"/><stop offset="1" stop-color="${a}" stop-opacity="0"/></radialGradient></defs>
  <ellipse cx="100" cy="222" rx="46" ry="7" fill="#000" opacity=".35"/>
  <circle cx="100" cy="120" r="95" fill="url(#ch${id})" opacity=".6"/>
  <g class="cb-float">
    <ellipse cx="100" cy="200" rx="34" ry="8" fill="none" stroke="${a}" stroke-width="3" opacity=".8"><animate attributeName="rx" values="30;38;30" dur="2s" repeatCount="indefinite"/></ellipse>
    <path d="M60 130 q-26 10 -24 40" stroke="#a9bfd9" stroke-width="12" fill="none" stroke-linecap="round" class="cb-arm-l"/>
    <path d="M140 130 q26 10 24 40" stroke="#a9bfd9" stroke-width="12" fill="none" stroke-linecap="round" class="cb-arm-r"/>
    <path d="M58 122 h84 q8 0 8 10 l-8 50 q-4 14 -18 14 h-48 q-14 0 -18 -14 l-8 -50 q0 -10 8 -10z" fill="url(#cb${id})"/>
    <circle cx="100" cy="152" r="14" fill="#071427"/><circle cx="100" cy="152" r="8" fill="${a}"><animate attributeName="r" values="6;9;6" dur="1.8s" repeatCount="indefinite"/></circle>
    <rect x="88" y="108" width="24" height="14" rx="5" fill="#8ea7c6"/>
    <line x1="100" y1="22" x2="100" y2="8" stroke="#8ea7c6" stroke-width="5"/><circle cx="100" cy="7" r="7" fill="${a}"><animate attributeName="opacity" values="1;.35;1" dur="1.2s" repeatCount="indefinite"/></circle>
    <rect x="42" y="20" width="116" height="92" rx="40" fill="url(#cb${id})"/>
    <rect x="56" y="36" width="88" height="66" rx="28" fill="#071427"/>
    <path d="M60 32 q30 -12 64 -4" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/>
    ${face}
    <text x="100" y="186" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="800" font-size="15" fill="#1a3560">CODE</text>
  </g></svg>`;
}
