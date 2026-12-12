// 12 個月份主題：上方插畫（SVG，本機繪製，不載入外部圖片或字型）
const W = 400, H = 230;
const grain = id => `<filter id="g${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .07 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>`;
const paper = (id, c) => `<rect width="${W}" height="${H}" fill="${c}"/><rect width="${W}" height="${H}" fill="${c}" filter="url(#g${id})"/>`;
const wrap = (id, inner, defs = '') => `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" role="img"><defs>${grain(id)}${defs}</defs>${inner}</svg>`;
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647);

function fuji(t) { // 1 月 富士新春
  return wrap('1', `${paper('1', t.paper)}
  <circle cx="300" cy="78" r="38" fill="${t.accent}"/>
  <g fill="none" stroke="${t.ink}" stroke-opacity=".18" stroke-width="1.2">${range(5, i => `<path d="M${20 + i * 6} ${60 + i * 9} q40 -14 80 0 t80 0"/>`)}</g>
  <path d="M40 200 L168 86 Q200 64 232 86 L360 200 Z" fill="${t.ink}"/>
  <path d="M168 86 Q200 64 232 86 L250 102 L236 96 L224 108 L210 96 L198 110 L186 96 L172 106 L150 102 Z" fill="${t.paper}"/>
  <path d="M0 196 Q100 178 200 192 T400 186 V230 H0Z" fill="${t.accent2}"/>
  <path d="M0 210 Q120 198 230 210 T400 206 V230 H0Z" fill="${t.ink}" opacity=".9"/>
  <g stroke="${t.ink}" stroke-width="3" fill="none" stroke-linecap="round"><path d="M18 40 Q60 52 92 92"/><path d="M60 56 l-6 -22"/></g>
  <g stroke="${t.accent2}" stroke-width="1.6" stroke-linecap="round">${[[34,44],[52,52],[70,64],[84,80],[58,36]].map(([x,y]) => range(9, k => { const a = -Math.PI * .95 + k * Math.PI / 9; return `<line x1="${x}" y1="${y}" x2="${(x + Math.cos(a) * 15).toFixed(1)}" y2="${(y + Math.sin(a) * 15).toFixed(1)}"/>`; })).join('')}</g>
  <g fill="${t.accent}"><circle cx="96" cy="96" r="3.5"/><circle cx="88" cy="100" r="3"/></g>`);
}
function lantern(t) { // 2 月 府城燈會
  const r = rnd(11); let L = '';
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) {
    const x = 18 + i * 46 + row * 14, y = 34 + row * 44 + Math.sin(i * 1.3) * 6, s = .8 + r() * .5;
    L += `<g transform="translate(${x} ${y}) scale(${s})"><line x1="0" y1="-24" x2="0" y2="-12" stroke="${t.muted}" stroke-width="1"/><ellipse cx="0" cy="0" rx="12" ry="14" fill="${t.accent}"/><ellipse cx="0" cy="0" rx="12" ry="14" fill="none" stroke="${t.accent2}" stroke-opacity=".55" stroke-width=".8"/><path d="M-4 -13 Q0 0 -4 13 M4 -13 Q0 0 4 13" stroke="${t.accent2}" stroke-opacity=".45" fill="none" stroke-width=".8"/><rect x="-6" y="-15" width="12" height="3" fill="${t.accent2}"/><rect x="-6" y="12" width="12" height="3" fill="${t.accent2}"/><line x1="0" y1="15" x2="0" y2="22" stroke="${t.accent2}" stroke-width="1.4"/></g>`;
  }
  return wrap('2', `${paper('2', t.paper)}
  <g stroke="${t.muted}" stroke-width=".8" fill="none" opacity=".7">${range(3, k => `<path d="M0 ${14 + k * 44} Q200 ${34 + k * 44} 400 ${10 + k * 44}"/>`)}</g>${L}
  <path d="M60 230 V196 H340 V230Z" fill="${t.ink}"/>
  <path d="M40 198 Q120 186 200 176 Q280 186 360 198 L352 204 Q200 190 48 204Z" fill="${t.ink}"/>
  <path d="M182 176 Q200 160 218 176" fill="none" stroke="${t.ink}" stroke-width="4"/>
  <path d="M30 186 q8 -16 18 -2 M352 186 q-8 -16 -18 -2" stroke="${t.ink}" stroke-width="4" fill="none"/>
  <g fill="${t.accent}" opacity=".85"><rect x="186" y="206" width="28" height="24"/></g>`);
}
function seoulSpring(t) { // 3 月 首爾春日
  const r = rnd(3); let P = '';
  for (let i = 0; i < 70; i++) { const x = r() * 400, y = r() * 120, s = 2 + r() * 3.5; P += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${s.toFixed(1)}" fill="${t.accent}" opacity="${(.35 + r() * .5).toFixed(2)}"/>`; }
  let F = ''; for (let i = 0; i < 18; i++) { const x = r() * 400, y = 120 + r() * 100; F += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="3" ry="1.6" fill="${t.accent}" transform="rotate(${(r() * 180).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`; }
  return wrap('3', `${paper('3', t.paper)}
  <path d="M0 150 Q100 120 200 138 T400 126 V230 H0Z" fill="${t.accent2}" opacity=".35"/>
  <g transform="translate(200 150)">
    <path d="M-150 0 Q-120 -8 -100 -30 L100 -30 Q120 -8 150 0 Q130 -4 112 -2 L-112 -2 Q-130 -4 -150 0Z" fill="${t.ink}"/>
    <path d="M-104 -30 Q-80 -44 -60 -60 L60 -60 Q80 -44 104 -30Z" fill="${t.ink}" opacity=".92"/>
    <rect x="-100" y="-2" width="200" height="48" fill="${t.paperDark}"/>
    <g fill="${t.accent3}">${range(9, i => `<rect x="${-92 + i * 21}" y="4" width="6" height="42"/>`)}</g>
    <rect x="-100" y="-2" width="200" height="7" fill="${t.accent3}" opacity=".7"/>
    <rect x="-120" y="46" width="240" height="10" fill="${t.ink}" opacity=".85"/>
  </g>
  <path d="M0 40 Q40 52 70 90 Q92 120 120 126" stroke="${t.ink}" stroke-width="5" fill="none" stroke-linecap="round"/>
  <path d="M400 30 Q350 60 330 98" stroke="${t.ink}" stroke-width="4" fill="none" stroke-linecap="round"/>
  ${P}${F}`);
}
function alishan(t) { // 4 月 阿里山晨光
  return wrap('4', `<defs><linearGradient id="sky4" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.paperDark}"/><stop offset="1" stop-color="${t.paper}"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#sky4)"/><rect width="${W}" height="${H}" fill="${t.paper}" opacity=".2" filter="url(#g4)"/>
  <g stroke="${t.accent}" stroke-opacity=".3">${range(9, i => `<line x1="210" y1="96" x2="${210 + Math.cos(Math.PI + i * Math.PI / 8) * 140}" y2="${96 + Math.sin(Math.PI + i * Math.PI / 8) * 110}" stroke-width="1"/>`)}</g>
  <circle cx="210" cy="96" r="28" fill="${t.accent}"/>
  <path d="M0 122 L60 90 L110 112 L170 80 L240 118 L300 86 L400 120 V230 H0Z" fill="#b9a99a"/>
  <path d="M0 132 L80 108 L150 128 L230 104 L320 130 L400 112 V230 H0Z" fill="#9c8f86"/>
  <path d="M0 140 Q60 122 120 134 T240 128 T400 134 V230 H0Z" fill="#fff" opacity=".92"/>
  <path d="M0 152 Q80 140 160 150 T320 146 T400 150 V230 H0Z" fill="#fff"/>
  <g fill="${t.ink}">${range(7, i => { const x = 8 + i * 13, h = 50 + (i % 3) * 12; return `<path d="M${x} ${230} L${x} ${230 - h} M${x - 9} ${230 - h + 30} L${x} ${230 - h} L${x + 9} ${230 - h + 30}Z"/><path d="M${x - 11} ${230 - h + 46} L${x} ${230 - h + 14} L${x + 11} ${230 - h + 46}Z"/><rect x="${x - 1.5}" y="${230 - h}" width="3" height="${h}"/>`; })}</g>
  <path d="M120 206 H400" stroke="${t.ink}" stroke-width="2"/>
  <g transform="translate(250 186)"><rect x="0" y="0" width="54" height="18" rx="3" fill="${t.accent2}"/><rect x="58" y="0" width="54" height="18" rx="3" fill="${t.accent2}"/><g fill="${t.paper}">${range(4, i => `<rect x="${6 + i * 12}" y="4" width="8" height="6" rx="1"/><rect x="${64 + i * 12}" y="4" width="8" height="6" rx="1"/>`)}</g><rect x="0" y="13" width="112" height="2" fill="${t.paper}" opacity=".8"/></g>`);
}
function tram(t) { // 5 月 海岸電車
  return wrap('5', `${paper('5', t.paper)}
  <rect y="96" width="400" height="70" fill="${t.accent2}"/>
  <g stroke="#fff" stroke-opacity=".5">${range(8, i => `<line x1="${20 + i * 50}" y1="${108 + (i % 3) * 14}" x2="${44 + i * 50}" y2="${108 + (i % 3) * 14}"/>`)}</g>
  <path d="M290 96 Q320 70 352 82 Q372 68 400 80 V96Z" fill="${t.ink}" opacity=".45"/>
  <circle cx="80" cy="54" r="20" fill="${t.accent}" opacity=".9"/>
  <path d="M0 166 H400 V230 H0Z" fill="${t.paperDark}"/>
  <g stroke="${t.ink}" stroke-width="2"><line x1="0" y1="200" x2="400" y2="200"/><line x1="0" y1="208" x2="400" y2="208"/></g>
  <g stroke="${t.ink}" stroke-width="1.5">${range(20, i => `<line x1="${i * 20}" y1="198" x2="${i * 20 + 6}" y2="210"/>`)}</g>
  <g stroke="${t.ink}" stroke-width="2.5"><line x1="40" y1="200" x2="40" y2="60"/><line x1="340" y1="200" x2="340" y2="60"/><line x1="28" y1="70" x2="52" y2="70"/><line x1="328" y1="70" x2="352" y2="70"/></g>
  <path d="M40 66 Q190 80 340 66" stroke="${t.ink}" stroke-width="1" fill="none"/>
  <g transform="translate(108 140)">
    <path d="M0 58 V14 Q0 0 14 0 H170 Q184 0 184 14 V58Z" fill="${t.accent3}"/>
    <path d="M0 40 H184 V58 H0Z" fill="${t.ink}" opacity=".85"/>
    <g fill="${t.paper}">${range(6, i => `<rect x="${12 + i * 27}" y="10" width="20" height="20" rx="3"/>`)}</g>
    <line x1="92" y1="0" x2="92" y2="-46" stroke="${t.ink}" stroke-width="2"/><path d="M76 -44 L108 -44" stroke="${t.ink}" stroke-width="2"/>
    <circle cx="30" cy="60" r="5" fill="${t.ink}"/><circle cx="154" cy="60" r="5" fill="${t.ink}"/>
  </g>
  <g>${range(6, i => `<circle cx="${8 + i * 9}" cy="${180 - (i % 2) * 6}" r="7" fill="${i % 2 ? t.accent : t.muted}"/>`)}</g>`);
}
function rainy(t) { // 6 月 梅雨與繡球花
  const r = rnd(5); let RN = '';
  for (let i = 0; i < 60; i++) { const x = r() * 420 - 10, y = r() * 200; RN += `<line x1="${x.toFixed(0)}" y1="${y.toFixed(0)}" x2="${(x - 5).toFixed(0)}" y2="${(y + 16).toFixed(0)}"/>`; }
  const hyd = (cx, cy, c1, c2, n) => { let s = ''; for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d = r() * 22; const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * .8; s += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(r() * 90).toFixed(0)})"><rect x="-4" y="-4" width="8" height="8" rx="3" fill="${r() > .5 ? c1 : c2}"/></g>`; } return s; };
  return wrap('6', `${paper('6', t.paper)}
  <g stroke="${t.muted}" stroke-width="1" opacity=".6">${RN}</g>
  <path d="M0 176 H400 V230 H0Z" fill="${t.paperDark}"/>
  <g fill="${t.accent2}" opacity=".9"><path d="M30 190 q20 -30 46 -10 q-20 4 -46 10Z"/><path d="M84 196 q10 -26 40 -16 q-22 6 -40 16Z"/><path d="M300 190 q24 -30 50 -8 q-24 2 -50 8Z"/></g>
  ${hyd(60, 160, t.accent, t.accent3, 46)}${hyd(120, 172, t.accent3, t.accent, 34)}${hyd(330, 162, t.accent, t.accent3, 44)}
  <g transform="translate(212 118)" fill="${t.ink}">
    <path d="M0 62 Q-4 28 10 16 Q8 2 14 -6 L20 4 Q26 2 32 4 L38 -6 Q44 2 42 16 Q56 28 52 62Z"/>
    <path d="M50 60 Q74 60 70 40" stroke="${t.ink}" stroke-width="5" fill="none" stroke-linecap="round"/>
    <circle cx="18" cy="16" r="1.6" fill="${t.paper}"/><circle cx="34" cy="16" r="1.6" fill="${t.paper}"/>
  </g>
  <g transform="translate(244 72)"><path d="M-48 20 Q0 -30 48 20 Q36 12 24 20 Q12 12 0 20 Q-12 12 -24 20 Q-36 12 -48 20Z" fill="${t.accent}"/><line x1="0" y1="18" x2="0" y2="60" stroke="${t.ink}" stroke-width="2"/></g>`);
}
function coastCar(t) { // 7 月 海岸公路老爺車
  return wrap('7', `${paper('7', t.paper)}
  <circle cx="320" cy="58" r="26" fill="${t.accent}"/>
  <rect y="110" width="400" height="60" fill="${t.accent2}"/>
  <g stroke="#fff" stroke-opacity=".55">${range(7, i => `<line x1="${30 + i * 56}" y1="${122 + (i % 3) * 12}" x2="${58 + i * 56}" y2="${122 + (i % 3) * 12}"/>`)}</g>
  <path d="M0 110 L40 60 L80 72 L130 40 L170 80 L200 110Z" fill="${t.ink}" opacity=".7"/>
  <path d="M0 110 L30 86 L70 96 L110 76 L150 110Z" fill="${t.ink}"/>
  <path d="M0 168 Q200 150 400 168 V230 H0Z" fill="${t.paperDark}"/>
  <path d="M0 186 Q200 168 400 186" stroke="${t.paper}" stroke-width="2" stroke-dasharray="14 10" fill="none"/>
  <g transform="translate(150 140)">
    <path d="M0 40 Q0 26 14 24 L34 22 Q44 4 64 2 H92 Q106 4 116 22 L130 24 Q142 26 142 40 V46 H0Z" fill="${t.accent3}"/>
    <path d="M44 22 Q50 9 64 8 H76 V22Z M82 8 H92 Q102 10 108 22 H82Z" fill="${t.paper}" opacity=".9"/>
    <rect x="0" y="38" width="142" height="5" fill="${t.ink}" opacity=".3"/>
    <circle cx="30" cy="46" r="11" fill="${t.ink}"/><circle cx="30" cy="46" r="4.5" fill="${t.paper}"/>
    <circle cx="112" cy="46" r="11" fill="${t.ink}"/><circle cx="112" cy="46" r="4.5" fill="${t.paper}"/>
    <circle cx="138" cy="32" r="3" fill="${t.accent}"/>
  </g>
  <g fill="${t.ink}" transform="translate(360 168)"><rect x="-2" y="-70" width="4" height="70"/>${range(6, i => `<path d="M0 -70 Q${Math.cos(i) * 34} ${-84 + Math.sin(i) * 12} ${Math.cos(i * 1.05) * 42} ${-60 + Math.sin(i * 1.7) * 10}" stroke="${t.ink}" stroke-width="3" fill="none"/>`)}</g>`);
}
function fireworks(t) { // 8 月 夏夜花火（深色）
  const burst = (cx, cy, rr, c, n) => range(n, i => { const a = i * 2 * Math.PI / n; return `<line x1="${cx + Math.cos(a) * rr * .25}" y1="${cy + Math.sin(a) * rr * .25}" x2="${(cx + Math.cos(a) * rr).toFixed(1)}" y2="${(cy + Math.sin(a) * rr).toFixed(1)}" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/><circle cx="${(cx + Math.cos(a) * rr * 1.08).toFixed(1)}" cy="${(cy + Math.sin(a) * rr * 1.08).toFixed(1)}" r="1.4" fill="${c}"/>`; });
  const r = rnd(9); let S = ''; for (let i = 0; i < 40; i++) S += `<circle cx="${(r() * 400).toFixed(0)}" cy="${(r() * 120).toFixed(0)}" r="${(r() * .9 + .3).toFixed(1)}" fill="${t.ink}" opacity=".6"/>`;
  return wrap('8', `<rect width="${W}" height="${H}" fill="${t.paper}"/>${S}
  ${burst(110, 70, 44, t.accent, 28)}${burst(270, 56, 52, t.accent2, 32)}${burst(330, 112, 26, t.accent3, 20)}${burst(170, 118, 22, t.accent2, 18)}
  <rect y="160" width="400" height="70" fill="${t.paperDark}"/>
  <g opacity=".35">${range(10, i => `<line x1="${90 + (i % 2) * 8}" y1="${168 + i * 6}" x2="${130 - (i % 2) * 6}" y2="${168 + i * 6}" stroke="${t.accent}" stroke-width="2"/><line x1="${250 + (i % 3) * 6}" y1="${168 + i * 6}" x2="${292 - (i % 2) * 6}" y2="${168 + i * 6}" stroke="${t.accent2}" stroke-width="2"/>`)}</g>
  <path d="M0 160 Q200 128 400 160 V166 Q200 136 0 166Z" fill="#000" opacity=".85"/>
  <g stroke="#000" stroke-width="2.5" opacity=".85">${range(9, i => `<line x1="${40 + i * 40}" y1="${160 - Math.sin((i + 1) / 10 * Math.PI) * 30}" x2="${40 + i * 40}" y2="180"/>`)}</g>
  <path d="M0 150 Q200 118 400 150" stroke="#000" stroke-width="2" fill="none" opacity=".85"/>`);
}
function moonRabbit(t) { // 9 月 中秋月兔（深色）
  const r = rnd(4); let S = ''; for (let i = 0; i < 36; i++) S += `<circle cx="${(r() * 400).toFixed(0)}" cy="${(r() * 150).toFixed(0)}" r="${(r() * .9 + .3).toFixed(1)}" fill="${t.ink}" opacity=".55"/>`;
  let O = ''; for (let i = 0; i < 26; i++) { const x = 300 + r() * 90, y = 20 + r() * 80; O += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="2.4" fill="${t.accent}"/>`; }
  return wrap('9', `<rect width="${W}" height="${H}" fill="${t.paper}"/>${S}
  <circle cx="160" cy="98" r="64" fill="${t.accent2}"/>
  <circle cx="160" cy="98" r="64" fill="${t.paper}" opacity=".06" filter="url(#g9)"/>
  <g fill="${t.paperDark}" opacity=".18"><circle cx="138" cy="80" r="12"/><circle cx="182" cy="118" r="9"/><circle cx="176" cy="70" r="6"/></g>
  <path d="M0 120 Q60 112 110 122 Q150 116 200 128" stroke="${t.muted}" stroke-width="10" stroke-linecap="round" fill="none" opacity=".55"/>
  <path d="M220 150 Q280 140 330 152" stroke="${t.muted}" stroke-width="8" stroke-linecap="round" fill="none" opacity=".45"/>
  <path d="M400 10 Q340 40 300 110" stroke="${t.ink}" stroke-opacity=".5" stroke-width="3" fill="none"/>
  <g fill="${t.accent3}" opacity=".6">${range(10, i => `<ellipse cx="${390 - i * 9}" cy="${16 + i * 9}" rx="9" ry="3.5" transform="rotate(${30 + i * 6} ${390 - i * 9} ${16 + i * 9})"/>`)}</g>${O}
  <path d="M0 196 Q120 176 240 192 T400 186 V230 H0Z" fill="${t.paperDark}"/>
  <g transform="translate(250 166)" fill="${t.accent2}">
    <ellipse cx="20" cy="24" rx="22" ry="15"/><circle cx="40" cy="10" r="10"/>
    <ellipse cx="38" cy="-8" rx="3.5" ry="13" transform="rotate(-12 38 -8)"/><ellipse cx="45" cy="-7" rx="3.5" ry="12" transform="rotate(14 45 -7)"/>
    <circle cx="-2" cy="22" r="5"/><circle cx="44" cy="9" r="1.4" fill="${t.paperDark}"/>
  </g>`);
}
function namsan(t) { // 10 月 首爾南山秋色
  const r = rnd(8); let T = '';
  const tree = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-2" y="0" width="4" height="22" fill="${t.ink}"/><circle cx="0" cy="-6" r="16" fill="${c}"/><circle cx="-12" cy="4" r="11" fill="${c}"/><circle cx="12" cy="4" r="11" fill="${c}"/></g>`;
  const cols = [t.accent, t.accent2, t.accent3];
  for (let i = 0; i < 16; i++) T += tree(10 + i * 26 + r() * 8, 176 + r() * 18, .8 + r() * .5, cols[i % 3]);
  return wrap('10', `${paper('10', t.paper)}
  <path d="M0 170 Q90 150 150 112 Q200 88 250 112 Q320 150 400 160 V230 H0Z" fill="${t.muted}"/>
  <g transform="translate(200 98)">
    <rect x="-3" y="-60" width="6" height="60" fill="${t.ink}"/>
    <rect x="-9" y="-42" width="18" height="14" rx="3" fill="${t.ink}"/>
    <rect x="-1" y="-82" width="2" height="22" fill="${t.ink}"/>
    <path d="M-14 0 H14 L10 -8 H-10Z" fill="${t.ink}"/>
  </g>
  ${T}
  <g fill="${t.accent}" opacity=".85">${range(12, i => `<path transform="translate(${24 + i * 33} ${26 + (i * 37 % 70)}) rotate(${i * 47}) scale(1.1)" d="M0 -8 L2 -3 L7 -5 L4 0 L8 3 L2 3 L1 8 L0 4 L-1 8 L-2 3 L-8 3 L-4 0 L-7 -5 L-2 -3Z"/>`)}</g>`);
}
function ginkgo(t) { // 11 月 東京銀杏
  const r = rnd(2); let L = '';
  for (let i = 0; i < 46; i++) { const x = r() * 400, y = 150 + r() * 80; L += `<path d="M0 0 Q-6 -8 -1 -10 Q0 -8 1 -10 Q6 -8 0 0Z" fill="${t.accent}" transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) rotate(${(r() * 360).toFixed(0)}) scale(1.3)"/>`; }
  const row = side => range(5, i => { const k = i / 4, x = side < 0 ? 30 + k * 150 : 370 - k * 150, s = 1.25 - k * .7, y = 160 - k * 60; return `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-3" y="-10" width="6" height="${60}" fill="${t.ink}"/><path d="M0 -90 Q36 -40 30 -6 Q0 4 -30 -6 Q-36 -40 0 -90Z" fill="${i % 2 ? t.accent : t.accent2}"/></g>`; });
  return wrap('11', `${paper('11', t.paper)}
  <path d="M160 100 L240 100 L400 230 H0Z" fill="${t.paperDark}"/>
  <path d="M200 100 V230" stroke="${t.paper}" stroke-width="2" stroke-dasharray="10 10" opacity=".7"/>
  ${row(-1)}${row(1)}${L}`);
}
function kyoto(t) { // 12 月 京都明信片（八坂塔、遠山、朱紅與藍染）
  const tier = (y, w) => `<path d="M${-w} ${y} Q${-w * .6} ${y - 4} ${-w * .55} ${y - 10} H${w * .55} Q${w * .6} ${y - 4} ${w} ${y} Q${w * .9} ${y - 2} ${w * .8} ${y - 1} H${-w * .8} Q${-w * .9} ${y - 2} ${-w} ${y}Z" fill="${t.ink}"/><rect x="${-w * .42}" y="${y - 1}" width="${w * .84}" height="16" fill="${t.accent}"/>`;
  return wrap('12', `${paper('12', t.paper)}
  <circle cx="86" cy="62" r="22" fill="${t.accent}" opacity=".9"/>
  <path d="M0 140 Q60 96 120 118 Q170 84 230 110 Q300 76 400 112 V230 H0Z" fill="${t.accent2}" opacity=".3"/>
  <path d="M0 160 Q80 124 150 146 Q230 116 300 140 Q350 126 400 138 V230 H0Z" fill="${t.accent2}" opacity=".55"/>
  <g transform="translate(262 196)">
    <rect x="-1.5" y="-170" width="3" height="40" fill="${t.ink}"/>
    ${range(9, i => `<circle cx="0" cy="${-168 + i * 4.2}" r="${2.4}" fill="${t.ink}"/>`)}
    ${tier(-122, 22)}${tier(-98, 26)}${tier(-74, 30)}${tier(-50, 34)}${tier(-26, 38)}
    <rect x="-24" y="-10" width="48" height="12" fill="${t.ink}"/>
  </g>
  <path d="M0 200 Q100 186 200 196 T400 192 V230 H0Z" fill="${t.ink}"/>
  <g fill="${t.paperDark}">${range(14, i => `<path d="M${i * 30} 214 l10 -8 l10 8z"/>`)}</g>
  <g stroke="${t.paper}" stroke-width="1.2" fill="none" opacity=".55">${range(3, i => `<path d="M${-10 + i * 140} 222 q12 -8 24 0 t24 0"/>`)}</g>`);
}

export const THEMES = {
  fuji: { name: '富士新春', paper: '#f4ede0', paperDark: '#e6dccb', ink: '#1f2a44', accent: '#c23a2b', accent2: '#3d5a4c', accent3: '#c8a25a', muted: '#8a8478', title: '一月', sub: '富士新春', art: fuji },
  lantern: { name: '府城燈會', paper: '#1d2433', paperDark: '#151a26', ink: '#0d1018', accent: '#d2402e', accent2: '#e8b85c', accent3: '#e8b85c', muted: '#6e7488', title: '二月', sub: '府城燈會', art: lantern, dark: true },
  seoul: { name: '首爾春日', paper: '#f6efea', paperDark: '#efe4dc', ink: '#33373f', accent: '#e59aa7', accent2: '#8fb39f', accent3: '#3f7f73', muted: '#9a9089', title: '三月', sub: '首爾春日', art: seoulSpring },
  alishan: { name: '阿里山晨光', paper: '#f3e7d3', paperDark: '#e8c9a0', ink: '#2c3b38', accent: '#e8913f', accent2: '#a8382c', accent3: '#a8382c', muted: '#7a7f78', title: '四月', sub: '阿里山晨光', art: alishan },
  tram: { name: '海岸電車', paper: '#eef0ea', paperDark: '#dcd8cb', ink: '#26333a', accent: '#d96b4b', accent2: '#4f8fa8', accent3: '#3f6e56', muted: '#c9a7c6', title: '五月', sub: '海岸電車', art: tram },
  rainy: { name: '梅雨繡球花', paper: '#ebeef2', paperDark: '#d9dee4', ink: '#2b3040', accent: '#7c8fd0', accent2: '#5b7f63', accent3: '#b59ad6', muted: '#9aa3b4', title: '六月', sub: '梅雨與貓', art: rainy },
  coast: { name: '海岸公路', paper: '#f5ecdc', paperDark: '#d9c7a8', ink: '#2a3a3f', accent: '#ef8a3c', accent2: '#2f8aa0', accent3: '#c7473a', muted: '#8a8a7c', title: '七月', sub: '海岸公路', art: coastCar },
  fireworks: { name: '夏夜花火', paper: '#141a2e', paperDark: '#0f1424', ink: '#e9e2cf', accent: '#f1a54a', accent2: '#e85d75', accent3: '#7fc7d9', muted: '#5e6782', title: '八月', sub: '夏夜花火', art: fireworks, dark: true },
  moon: { name: '中秋月兔', paper: '#1c2238', paperDark: '#141a2c', ink: '#ece3cc', accent: '#e0b44c', accent2: '#f2e6c4', accent3: '#d9a441', muted: '#59607c', title: '九月', sub: '中秋月兔', art: moonRabbit, dark: true },
  namsan: { name: '南山秋色', paper: '#f4ebdf', paperDark: '#e6d5bf', ink: '#2f2a2a', accent: '#c8502f', accent2: '#d99a2b', accent3: '#8f3a2c', muted: '#b9a990', title: '十月', sub: '南山秋色', art: namsan },
  ginkgo: { name: '東京銀杏', paper: '#f6f0de', paperDark: '#e4d9bd', ink: '#2c2a26', accent: '#e2b52f', accent2: '#cf9a1f', accent3: '#8a6a1a', muted: '#a39a83', title: '十一月', sub: '東京銀杏', art: ginkgo },
  kyoto: { name: '京都明信片', paper: '#f3ecdc', paperDark: '#e6dcc6', ink: '#24324a', accent: '#c4472f', accent2: '#2e4a6e', accent3: '#c4472f', muted: '#8c8576', title: '十二月', sub: '京都', art: kyoto },
};
export const DEFAULT_THEME_BY_MONTH = ['fuji', 'lantern', 'seoul', 'alishan', 'tram', 'rainy', 'coast', 'fireworks', 'moon', 'namsan', 'ginkgo', 'kyoto'];
export const MONTH_TITLES = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
