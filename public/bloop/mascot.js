/* ==========================================================================
   Mascot — squishy SVG blob with googly eyes. No images, no dependencies.

   Usage:
     <div class="mascot" data-mascot="hero"></div>            ← magnetic, settings gear, follows saved prefs
     <div class="mascot" data-mascot="deco"
          data-colour="pink" data-shape="splat"
          data-phrases="hi!|boop"></div>                       ← fixed look, leans on hover

   Options (data-*): colour (blue|pink|lime|orange), shape (splat|round|square),
   bubble (black|pink|blue), phrases ("a|b|c"), magnetic ("true"/"false"),
   mood (happy|love|surprised|sleepy|sad|angry|shy|dizzy|curious) = resting face,
        or a busy state (thinking|writing|working|searching|loading|talking).

   API: Mascot.mood(name, ms?, el?)   face; ms = revert after; null = back to normal
        Mascot.act(name, el?)         one-shot gesture (jump, nod, shake, spin, dance,
                                      melt, puff, shiver, wink, look, idea)
        Mascot.say(text, el?)         speech bubble; a mouth appears and moves while it talks
   ========================================================================== */
/*
 * IR Plus: คัดลอกจาก plan/handoff/bloop/mascot.js แล้วแก้สำหรับ Next.js (SPA)
 * - Mascot.destroy(el): ถอด mascot ออกจากลูปและลบ DOM ที่ engine สร้าง ใช้ตอน React unmount
 * - ตัวจับเวลา (กะพริบตา หน้าบึ้ง คุยเอง) หยุดเมื่อถูก destroy
 * - คำพูดในตัวเป็นภาษาไทย
 * - ไม่ใส่ role/aria-label ให้ตัวที่มี aria-hidden และชื่อเริ่มต้นไม่ใช้คำว่า Bloop (ชื่อที่ลูกค้าเห็นอยู่ใน src/features/mascot/name.ts)
 * - placeBubble วัดความกว้างกล่องคำพูดด้วย offsetWidth เพื่อพลิกไปทางซ้ายได้ถูกเมื่อชิดขอบขวาจอ
 * ใช้ผ่าน src/features/mascot/bloop.tsx เท่านั้น
 */
(() => {
  'use strict';

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = matchMedia('(hover: hover)').matches;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const f2 = n => n.toFixed(2);

  /* ---------------- look ---------------- */
  const COLOURS = {
    blue:   { base: '#2450ff', light: '#8ea2ff', dark: '#0d2bbf', shadow: '#025ec8', so: .2, blush: '#ff8fd0' },
    pink:   { base: '#ff6ac1', light: '#ffb8e0', dark: '#d93593', shadow: '#ff6ac1', so: .42, blush: '#ff2f87' },
    lime:   { base: '#9dff00', light: '#ddff8f', dark: '#5fb800', shadow: '#6fc400', so: .42, blush: '#ff8a5c' },
    orange: { base: '#ff7a1a', light: '#ffbb85', dark: '#d95200', shadow: '#ff7a1a', so: .36, blush: '#ff3d6e' },
  };
  const BUBBLES = { black: ['#111', '#fff'], pink: ['#ff6ac1', '#111'], blue: ['#2450ff', '#fff'] };
  const PHRASES = {
    hero: ['สวัสดี!', 'ให้ช่วยไหม?', 'บีบเล่นได้นะ', 'สู้ๆ!'],
    deco: ['สวัสดี!', 'ปุ๊!', 'แหะๆ'],
  };
  const HOVER = { scale: 1.08, rot: 16.84, lift: 14 };
  const TAU = Math.PI * 2;
  const ease = p => p < .5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;

  /* ---------------- moods: resting faces (eyes stay; lids, brows, blush, effects go on top) ----------------
     move(t) → body offsets {x, y, rot, s, sq}; pupil = fixed gaze [x, y]; look = how much the eyes follow */
  const MOODS = {
    happy:     { move: t => ({ y: -5 * Math.abs(Math.sin(t * 5)) }) },
    love:      { move: t => ({ s: 1 + .025 * Math.sin(t * 7), rot: 4 * Math.sin(t * 2) }), look: .35 },
    surprised: { enter: m => { m.sqV += 3.2; m.kick(.8); } },
    sleepy:    { move: t => ({ y: 4, s: 1 + .018 * Math.sin(t * 1.6) }), pupil: [0, 7], slow: true },
    sad:       { move: () => ({ y: 5, sq: -.04 }), pupil: [0, 6] },
    angry:     { move: t => ({ rot: 2 * Math.sin(t * 22), sq: -.03 }) },
    shy:       { move: t => ({ s: .94, rot: 3 * Math.sin(t * 1.8) }), pupil: [-9, 6] },
    dizzy:     { move: t => ({ rot: 9 * Math.sin(t * 2.6), x: 5 * Math.sin(t * 1.3) }), pupil: [0, 0] },
    curious:   { move: () => ({ rot: 9 }) },
    wink:      { move: () => ({ rot: -6 }) },
    eureka:    { enter: m => { m.sqV += 3; m.kick(1); } },

    /* busy states: loop until cleared. pupil may be a function of time; draw(m, t) moves props */
    thinking:  { move: t => ({ rot: 3 * Math.sin(t * 1.2), y: -2 * Math.sin(t * .8) }),
                 pupil: t => (Math.floor(t / 1.9) % 3 === 2 ? [-7, -9] : [8, -8]) },
    writing:   { move: (t, m) => ({ y: m.wr ? m.wr.bob : 0, rot: -3 }), pupil: (t, m) => (m.wr ? m.wr.look : [4, 9]), draw: (m, t) => drawWriting(m, t) },
    working:   { move: (t, m) => ({ y: m.wk ? m.wk.bob : 0 }), pupil: (t, m) => (m.wk ? m.wk.look : [0, 9]), draw: (m, t) => drawWorking(m, t) },
    searching: { move: t => ({ rot: 4 * Math.sin(t * 1.3) }), pupil: t => [9 * Math.sin(t * 1.3), 3 * Math.sin(t * 2.6)], draw: (m, t) => drawSearch(m, t) },
    loading:   { move: t => ({ s: 1 + .015 * Math.sin(t * 4) }), pupil: [0, -9] },
    talking:   { move: t => ({ rot: 2.5 * Math.sin(t * 1.7) }) },
  };
  const HIDDEN_MOODS = ['wink', 'eureka'];
  const STATES = ['thinking', 'writing', 'working', 'searching', 'loading', 'talking'];

  // writing: four lines get written one after another, then the page clears
  const WR_LINES = [[16, 12, 46], [28, 12, 38], [40, 12, 44], [52, 12, 30]];
  function drawWriting(m, t) {
    if (!m.wrEls) return;
    const T = 4.6, c = (t % T) / T, [lines, pencil, page] = m.wrEls;
    let px, py, bob = 0, cur = 4, q = 1, fade = 1;
    if (c < .8) {
      const f = c / .8 * 4; cur = Math.floor(f); q = f - cur;
      const [y, x0, x1] = WR_LINES[cur];
      px = x0 + (x1 - x0) * q; py = y - 1 + Math.sin(t * 38) * 1.2; bob = 1.2 * Math.abs(Math.sin(t * 9));
    } else {
      const [y, , x1] = WR_LINES[3]; px = x1 + 4; py = y - 9; fade = 1 - (c - .8) / .2;
    }
    lines.forEach((l, i) => l.setAttribute('stroke-dashoffset', (i < cur ? 0 : i === cur ? 1 - q : 1).toFixed(3)));
    page.setAttribute('opacity', fade.toFixed(2));
    pencil.setAttribute('transform', `translate(${px.toFixed(1)} ${py.toFixed(1)})`);
    m.wr = { bob, look: [1 + (px - 10) / 40 * 8, 9] };
  }
  // working: code types itself into a little window, line by line, with a cursor
  const WK_LINES = [[25, 10, 46], [35, 18, 62], [45, 18, 40], [55, 10, 30]];
  function drawWorking(m, t) {
    if (!m.wkEls) return;
    const T = 4.2, c = (t % T) / T, [lines, cursor, code] = m.wkEls;
    let cur = 4, q = 1, fade = 1, typing = c < .82;
    if (typing) { const f = c / .82 * 4; cur = Math.floor(f); q = f - cur; }
    else fade = 1 - (c - .82) / .18;
    lines.forEach((l, i) => l.setAttribute('stroke-dashoffset', (i < cur ? 0 : i === cur ? 1 - q : 1).toFixed(3)));
    code.setAttribute('opacity', fade.toFixed(2));
    const [y, x0, x1] = WK_LINES[Math.min(cur, 3)], cx = x0 + (x1 - x0) * q + 4;
    cursor.setAttribute('x', cx.toFixed(1)); cursor.setAttribute('y', (y - 5).toFixed(1));
    cursor.setAttribute('opacity', typing || Math.sin(t * 12) > 0 ? fade.toFixed(2) : 0);
    m.wk = { bob: typing ? 1.1 * Math.abs(Math.sin(t * 15)) : 0, look: [((78 + cx) - 124) / 45 * 8, 9] };
  }

  // searching: a magnifying glass sweeps across the face
  function drawSearch(m, t) {
    m.lens?.setAttribute('transform', `translate(${(124 + 34 * Math.sin(t * 1.3)).toFixed(1)} ${(104 + 12 * Math.sin(t * 2.6)).toFixed(1)})`);
  }
  const gear = (r, n) => {
    const ri = r * .76, h = r * .32, P = [];
    for (let k = 0; k < n; k++) { const a = k / n * TAU, w = TAU / n; P.push([ri, a], [r, a + w * .18], [r, a + w * .42], [ri, a + w * .6]); }
    return P.map(([rr, a], i) => (i ? 'L' : 'M') + (rr * Math.cos(a)).toFixed(2) + ' ' + (rr * Math.sin(a)).toFixed(2)).join('') +
      `ZM${h} 0A${h} ${h} 0 1 0 ${-h} 0A${h} ${h} 0 1 0 ${h} 0Z`;
  };

  /* ---------------- gestures: one-shot moves. f(p) with p 0→1 → {x, y, rot, sx, sy} ---------------- */
  const ACTS = {
    jump: { dur: .95, face: 'happy', say: 'ฮึบ!', hits: [[.78, m => m.kick(1)]], f: p => {
      if (p < .2) { const c = Math.sin(p / .2 * Math.PI / 2); return { sy: 1 - .2 * c, sx: 1 + .15 * c }; }
      if (p < .78) { const q = (p - .2) / .58, st = Math.abs(Math.cos(q * Math.PI)); return { y: -80 * Math.sin(q * Math.PI), sy: 1 + .1 * st, sx: 1 - .07 * st }; }
      const c = Math.sin((p - .78) / .22 * Math.PI); return { sy: 1 - .18 * c, sx: 1 + .14 * c };
    } },
    nod: { dur: 1, pupil: [0, 8], say: 'อืมๆ!', f: p => { const w = (1 - Math.cos(p * Math.PI * 4)) / 2; return { y: 7 * w, sy: 1 - .05 * w }; } },
    shake: { dur: 1, say: 'ไม่เอา~', f: p => { const d = 1 - p, w = Math.sin(p * Math.PI * 6) * d; return { rot: 13 * w, x: 7 * w }; } },
    spin: { dur: 1.05, say: 'วี้ด!', after: ['dizzy', 1800], f: p => { const s = Math.sin(p * Math.PI); return { rot: 360 * ease(p), y: -18 * s, sy: 1 - .1 * s, sx: 1 + .06 * s }; } },
    dance: { dur: 2.6, face: 'happy', say: '♪ ♫', f: p => {
      const env = Math.min(1, p * 8, (1 - p) * 8), b = p * TAU * 4;
      return { rot: 11 * Math.sin(b / 2) * env, y: -9 * Math.abs(Math.sin(b / 2)) * env, x: 8 * Math.sin(b / 4) * env, sy: 1 - .05 * Math.abs(Math.cos(b / 2)) * env };
    } },
    melt: { dur: 2.4, face: 'sleepy', say: 'สบายจัง…', hits: [[.75, m => m.kick(1.2)], [.98, m => { m.sqV += 3; }]], f: p => {
      const k = p < .3 ? ease(p / .3) : p < .75 ? 1 : 1 - ease((p - .75) / .25);
      return { sy: 1 - .52 * k, sx: 1 + .42 * k };
    } },
    puff: { dur: 1.4, face: 'surprised', say: 'ฟู่…', after: ['happy', 700], hits: [[.7, m => m.kick(1.3)]], f: p => {
      const k = p < .3 ? ease(p / .3) : p < .7 ? 1 : 1 - ease((p - .7) / .3), w = p < .7 ? .03 * Math.sin(p * 40) * k : 0;
      return { sx: 1 + .26 * k + w, sy: 1 + .26 * k - w, y: -6 * k };
    } },
    shiver: { dur: 1.5, face: 'sad', say: 'บรื๋อ', f: p => { const env = Math.min(1, p * 6, (1 - p) * 6); return { x: 2.6 * Math.sin(p * 95) * env, rot: 1.6 * Math.sin(p * 71) * env, sy: 1 - .04 * env }; } },
    wink: { dur: .8, face: 'wink', say: 'แหะๆ', f: p => { const s = Math.sin(p * Math.PI); return { rot: -7 * s, y: -5 * s }; } },
    look: { dur: 2.4, face: 'curious', say: 'หืม?', pupil: p => [-11 * Math.sin(p * TAU), -2], f: p => ({ rot: -6 * Math.sin(p * TAU) }) },
    idea: { dur: 1.6, face: 'eureka', say: 'อ๋อ!', hits: [[.42, m => m.kick(1)]], f: p => {
      if (p < .15) { const c = Math.sin(p / .15 * Math.PI / 2); return { sy: 1 - .12 * c, sx: 1 + .08 * c }; }
      if (p < .42) { const q = (p - .15) / .27; return { y: -34 * Math.sin(q * Math.PI), sy: 1 + .08 * Math.cos(q * Math.PI / 2) }; }
      const c = Math.sin(Math.min(1, (p - .42) / .2) * Math.PI); return { sy: 1 - .1 * c, sx: 1 + .08 * c };
    } },
  };
  const CLICK_ACTS = ['jump', 'spin', 'puff', 'dance', 'wink', 'nod'];
  const SLEEP_AFTER = 30000;   // hero dozes off when nobody has moved the pointer for this long

  const HEART = 'M12 21C5 15.5 1.5 12 1.5 7.8 1.5 4.6 4 2.5 6.8 2.5c2 0 3.8 1.1 5.2 3 1.4-1.9 3.2-3 5.2-3 2.8 0 5.3 2.1 5.3 5.3C22.5 12 19 15.5 12 21z';
  const SPIRAL = (() => { let d = ''; for (let a = 0; a <= Math.PI * 5; a += .25) { const r = a * .68; d += (d ? 'L' : 'M') + (r * Math.cos(a)).toFixed(2) + ' ' + (r * Math.sin(a)).toFixed(2); } return d; })();
  const STAR = 'M0-8L2-2 8 0 2 2 0 8-2 2-8 0-2-2Z';

  /* ---------------- geometry (240×240 rig space) ---------------- */
  // eye centres — same placement as the reference face
  const EYES = [{ cx: 101.55, cy: 98.05 }, { cx: 146.45, cy: 93.25 }];
  const MAX_PUPIL = 11;        // pupils may slide past the rim; the eye white clips them into crescents


  const superR = (th, a, b, n) =>
    Math.pow(Math.pow(Math.abs(Math.cos(th)) / a, n) + Math.pow(Math.abs(Math.sin(th)) / b, n), -1 / n);

  // each shape is a radius function around (120, cy); bottoms land on the shadow (~y 229)
  const SHAPES = {
    splat:  { name: 'Splat', cy: 127, r: th => 96 + 11 * Math.sin(5 * th + .9) + 3.5 * Math.sin(3 * th + 2.1) + 2 * Math.sin(7 * th + .3) },
    round:  { name: 'Gummy', cy: 130, r: th => 99 + 3 * Math.sin(3 * th + 1.2) + 1.5 * Math.sin(2 * th) },
    square: { name: 'Tofu',  cy: 132, r: th => superR(th, 104, 97, 4.5) },
  };
  const N = 48;
  const THETA = Array.from({ length: N }, (_, i) => i / N * Math.PI * 2 - Math.PI / 2);
  const COS = THETA.map(Math.cos), SIN = THETA.map(Math.sin);
  const shapePts = key => {
    const s = SHAPES[key] || SHAPES.splat;
    return THETA.map((th, i) => { const r = s.r(th); return { x: 120 + r * COS[i], y: s.cy + r * SIN[i] }; });
  };
  // closed Catmull-Rom → cubic Béziers
  const pathD = P => {
    const n = P.length;
    let d = `M${P[0].x.toFixed(1)} ${P[0].y.toFixed(1)}`;
    for (let i = 0; i < n; i++) {
      const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
      d += `C${(p1.x + (p2.x - p0.x) / 6).toFixed(1)} ${(p1.y + (p2.y - p0.y) / 6).toFixed(1)} ` +
           `${(p2.x - (p3.x - p1.x) / 6).toFixed(1)} ${(p2.y - (p3.y - p1.y) / 6).toFixed(1)} ` +
           `${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }
    return d + 'Z';
  };

  // fine grain, generated once
  let NOISE = '';
  const noiseURL = () => {
    if (NOISE) return NOISE;
    const c = document.createElement('canvas'); c.width = c.height = 96;
    const x = c.getContext('2d'), img = x.createImageData(96, 96);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255 | 0;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    return (NOISE = c.toDataURL());
  };

  const PUPIL_FX = `<svg class="m-pp m-pp--heart" viewBox="0 0 24 24"><path d="${HEART}" fill="#ff3d6e"/></svg>` +
    `<svg class="m-pp m-pp--spiral" viewBox="-12 -12 24 24"><path d="${SPIRAL}" fill="none" stroke="#111" stroke-width="2.4" stroke-linecap="round"/></svg>`;
  const rise = (x, y, k, inner) => `<g transform="translate(${x} ${y}) scale(${k})"><g class="fx-rise">${inner}</g></g>`;
  // everything a mood draws on top of the eyes, in rig space
  const fxHTML = id => `
<svg class="m-fx" viewBox="0 0 240 240" aria-hidden="true">
  <defs><filter id="${id}bl" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="3.2"/></filter>
    <filter id="${id}ds" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="1" stdDeviation="1" flood-color="#201f27" flood-opacity=".25"/></filter></defs>
  <g class="fx fx-blush" filter="url(#${id}bl)"><ellipse cx="72" cy="131" rx="14" ry="7.5"/><ellipse cx="176" cy="125" rx="14" ry="7.5"/></g>
  <g fill="none" stroke="#111" stroke-width="7" stroke-linecap="round">
    <path class="fx fx-arc-l" d="M82 104Q101.5 82 121 104"/><path class="fx fx-arc-r" d="M127 99Q146.5 77 166 99"/>
  </g>
  <g fill="none" stroke="#111" stroke-width="5.5" stroke-linecap="round">
    <g class="fx fx-b fx-brows-up"><path d="M82 64Q101 51 120 61"/><path d="M128 57Q147 44 166 54"/></g>
    <g class="fx fx-b fx-brows-curious"><path d="M128 52Q147 38 166 49"/></g>
  </g>
  <g class="fx fx-tear"><path class="fx-drop" d="M0-9C3-4 6 0 6 3.5a6 6 0 0 1-12 0C-6 0-3-4 0-9z" fill="#8fdcff" stroke="#fff" stroke-width="1.5"/></g>
  <g class="fx fx-sweat"><path class="fx-bob" d="M190 34C193 39 196 43 196 46.5a6 6 0 0 1-12 0C184 43 187 39 190 34z" fill="#8fdcff" stroke="#fff" stroke-width="1.5"/></g>
  <g class="fx fx-zzz" fill="#111" font-weight="800" font-family="Bricolage Grotesque, Inter, system-ui, sans-serif">
    ${rise(178, 58, 1, '<text font-size="15">z</text>')}${rise(192, 40, 1, '<text font-size="19">z</text>')}${rise(208, 20, 1, '<text font-size="24">Z</text>')}
  </g>
  <g class="fx fx-hearts" fill="#ff3d6e">
    ${rise(196, 52, .6, `<path d="${HEART}" transform="translate(-12 -12)"/>`)}${rise(214, 30, .8, `<path d="${HEART}" transform="translate(-12 -12)"/>`)}${rise(40, 44, .55, `<path d="${HEART}" transform="translate(-12 -12)"/>`)}
  </g>
  <g class="fx fx-stars">${`<path class="fx-star" d="${STAR}" fill="#ffd23f" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/>`.repeat(3)}</g>
  <g font-weight="800" font-family="Bricolage Grotesque, Inter, system-ui, sans-serif" fill="#111">
    <text class="fx fx-ex" x="192" y="44" font-size="34">!</text>
    <text class="fx fx-q" x="190" y="44" font-size="32">?</text>
  </g>
  <g class="fx fx-note" transform="translate(150 142) rotate(-7)">
    <rect width="58" height="66" rx="11" fill="#fff" filter="url(#${id}ds)"/>
    <g class="fx-page" fill="none" stroke="#111" stroke-width="4.5" stroke-linecap="round">
      ${WR_LINES.map(([y, x0, x1]) => `<path class="fx-wl" d="M${x0} ${y}H${x1}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>`).join('')}
    </g>
    <g class="fx-pencil"><g transform="rotate(-50)">
      <path d="M0 0L9-4H40A4 4 0 0 1 40 4H9Z" fill="#111"/>
      <path d="M14-1.5H36" stroke="#fff" stroke-opacity=".3" stroke-width="1.6" stroke-linecap="round"/>
    </g></g>
  </g>
  <g class="fx fx-screen" transform="translate(78 150)">
    <rect width="86" height="62" rx="11" fill="#fff" filter="url(#${id}ds)"/>
    <path d="M11 0H75A11 11 0 0 1 86 11V14H0V11A11 11 0 0 1 11 0Z" fill="#111"/>
    <circle cx="10" cy="7" r="2.2" fill="#fff"/><circle cx="17.5" cy="7" r="2.2" fill="#fff" opacity=".7"/><circle cx="25" cy="7" r="2.2" fill="#fff" opacity=".45"/>
    <g class="fx-code" fill="none" stroke="#111" stroke-width="4" stroke-linecap="round">
      ${WK_LINES.map(([y, x0, x1]) => `<path class="fx-cl" d="M${x0} ${y}H${x1}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>`).join('')}
    </g>
    <rect class="fx-cursor" width="3" height="10" rx="1.5" fill="#111"/>
  </g>
  <g class="fx fx-search"><g class="fx-lens" transform="translate(124 104)"><g filter="url(#${id}ds)">
    <path d="M17 17L33 33" stroke="#111" stroke-width="10" stroke-linecap="round"/>
    <circle r="21" fill="#fff" fill-opacity=".28" stroke="#111" stroke-width="6"/>
    <path d="M-12-6A13 13 0 0 1-6-12" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>
  </g></g></g>
  <g class="fx fx-gears" fill="#111" fill-rule="evenodd" filter="url(#${id}ds)">
    <g transform="translate(106 22)"><path class="fx-g1" d="${gear(17, 9)}"/></g>
    <g transform="translate(134 8)"><path class="fx-g2" d="${gear(12, 7)}"/></g>
  </g>
  <g class="fx fx-bulb"><g transform="translate(120 -2)"><g class="fx-bulb-in">
    <g stroke="#ffb800" stroke-width="3.5" stroke-linecap="round"><path d="M0-30V-38M22-20L28-26M-22-20L-28-26M28 0H36M-28 0H-36"/></g>
    <path d="M-14 4A16 16 0 1 1 14 4C10 8 8 11 8 16H-8C-8 11-10 8-14 4Z" fill="#ffe25a" stroke="#111" stroke-width="2.5"/>
    <path d="M-6-8A8 8 0 0 1 2-14" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
    <rect x="-8" y="16" width="16" height="9" rx="2" fill="#c9ccd1" stroke="#111" stroke-width="2.5"/>
  </g></g></g>
  <g class="fx fx-waves" transform="translate(184 116)" fill="none" stroke="#111" stroke-width="3.5" stroke-linecap="round">
    <path class="fx-wave" d="M0-7A9 9 0 0 1 0 7"/><path class="fx-wave" d="M7-13A16 16 0 0 1 7 13"/><path class="fx-wave" d="M14-19A23 23 0 0 1 14 19"/>
  </g>
  <clipPath id="${id}mc"><path class="fx-mouth-c"/></clipPath>
  <g class="fx-mouth-g" opacity="0">
    <path class="fx-mouth" fill="#111"/>
    <g clip-path="url(#${id}mc)"><ellipse class="fx-tongue" cx="124" rx="8" ry="4" fill="#ff7aa8"/></g>
  </g>
</svg>`;

  const rigHTML = id => `
<div class="m-rig">
  <div class="m-shadow"></div>
  <div class="m-float">
    <div class="m-body">
      <svg class="m-svg" viewBox="0 0 240 240" aria-hidden="true">
        <defs>
          <path id="${id}p"/>
          <radialGradient id="${id}g" cx="36%" cy="28%" r="82%">
            <stop offset="0" style="stop-color:var(--m-light)"/>
            <stop offset=".5" style="stop-color:var(--m-base)"/>
            <stop offset="1" style="stop-color:var(--m-dark)"/>
          </radialGradient>
          <radialGradient id="${id}h">
            <stop offset="0" stop-color="#fff" stop-opacity=".75"/>
            <stop offset="1" stop-color="#fff" stop-opacity="0"/>
          </radialGradient>
          <pattern id="${id}n" width="96" height="96" patternUnits="userSpaceOnUse">
            <image href="${noiseURL()}" width="96" height="96"/>
          </pattern>
          <clipPath id="${id}c"><use href="#${id}p"/></clipPath>
        </defs>
        <use href="#${id}p" class="m-hit" fill="url(#${id}g)"/>
        <g clip-path="url(#${id}c)" pointer-events="none">
          <use href="#${id}p" fill="none" style="stroke:var(--m-dark)" stroke-width="16" opacity=".3"/>
          <rect width="240" height="240" fill="url(#${id}n)" opacity=".18" style="mix-blend-mode:soft-light"/>
          <ellipse cx="86" cy="54" rx="40" ry="17" transform="rotate(-18 86 54)" fill="url(#${id}h)"/>
        </g>
      </svg>
      <div class="m-face">
        <div class="m-eyes">
          <div class="m-ew m-ew--l"><div class="m-eye"><i class="m-pupil">${PUPIL_FX}</i></div><i class="m-lidline"></i></div>
          <div class="m-ew m-ew--r"><div class="m-eye"><i class="m-pupil">${PUPIL_FX}</i></div><i class="m-lidline"></i></div>
        </div>
        ${fxHTML(id)}
      </div>
    </div>
    <div class="m-bubble-pos m-think-pos"><div class="m-think" aria-hidden="true">
      <svg class="m-bubble__tail" viewBox="0 0 12 11"><path d="M0 0h11.5C8.7 3.6 5.1 7 1.5 9.6.8 10.1 0 9.6 0 8.8z" fill="currentColor"/></svg>
      <div class="m-think__box"><i></i><i></i><i></i></div>
    </div></div>
    <div class="m-bubble-pos"><div class="m-bubble" aria-hidden="true">
      <svg class="m-bubble__tail" viewBox="0 0 12 11"><path d="M0 0h11.5C8.7 3.6 5.1 7 1.5 9.6.8 10.1 0 9.6 0 8.8z" fill="currentColor"/></svg>
      <div class="m-bubble__box"></div>
    </div></div>
  </div>
</div>`;

  /* ---------------- saved prefs (hero mascots) ---------------- */
  const KEY = 'mascot-prefs';
  const DEFAULTS = { colour: 'blue', shape: 'splat', bubble: 'black' };
  const prefs = (() => {
    let p = {};
    try { p = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* private mode */ }
    return {
      colour: COLOURS[p.colour] ? p.colour : DEFAULTS.colour,
      shape: SHAPES[p.shape] ? p.shape : DEFAULTS.shape,
      bubble: BUBBLES[p.bubble] ? p.bubble : DEFAULTS.bubble,
    };
  })();
  const mascots = [];
  const setPref = (k, v) => {
    prefs[k] = v;
    try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) { /* ignore */ }
    mascots.forEach(m => { if (m.hero) m.applyPrefs(true); m.tool?.render(); });
  };

  /* ---------------- shared pointer + drag layer ---------------- */
  const pointer = { x: innerWidth / 2, y: innerHeight / 3, last: 0, mouse: false };
  const track = e => {
    pointer.x = e.clientX; pointer.y = e.clientY;
    pointer.last = performance.now(); pointer.mouse = e.pointerType === 'mouse';
  };
  addEventListener('pointermove', track, { passive: true });
  addEventListener('pointerdown', track, { passive: true });
  const drag = { active: null };
  // keep the page from scrolling while a blob hangs from a finger
  addEventListener('touchmove', e => { if (drag.active) e.preventDefault(); }, { passive: false });
  let layer = null;
  const getLayer = () => {
    if (!layer) { layer = document.createElement('div'); layer.className = 'mascot-layer'; document.body.appendChild(layer); }
    return layer;
  };

  /* ======================================================================= */
  class Mascot {
    constructor(el, i) {
      this.el = el;
      this.id = 'mascot' + i + '-';
      this.hero = (el.dataset.mascot || 'hero') === 'hero';
      this.magnetic = el.dataset.magnetic ? el.dataset.magnetic !== 'false' : this.hero;
      this.phrases = el.dataset.phrases ? el.dataset.phrases.split('|') : PHRASES[this.hero ? 'hero' : 'deco'];
      this.phraseI = 0;

      el.insertAdjacentHTML('afterbegin', rigHTML(this.id));
      this.rig = el.querySelector('.m-rig');
      this.shadow = el.querySelector('.m-shadow');
      this.float = el.querySelector('.m-float');
      this.body = el.querySelector('.m-body');
      this.path = el.querySelector(`#${this.id}p`);
      this.hit = el.querySelector('.m-hit');
      this.pupils = [...el.querySelectorAll('.m-pupil')];
      this.bubblePos = el.querySelector('.m-bubble-pos:not(.m-think-pos)');
      this.box = el.querySelector('.m-bubble__box');

      // motion state
      this.phase = i * 1.7;
      this.hv = this.hvT = this.hvV = 0;                 // hover spring
      this.mx = this.my = this.mvx = this.mvy = 0;       // magnet offset (rig units)
      this.tilt = this.tvt = 0;                          // lean toward cursor
      this.sq = this.sqV = 0;                            // squash (−) / stretch (+)
      this.droop = 0;                                    // belly sag while hanging
      this.E = 0;                                        // jelly energy
      this.ph = Math.random() * 10;                      // jelly phase
      this.p = [{ x: 0, y: 0 }, { x: 0, y: 0 }];         // pupil offsets
      this.drag = null;
      this.hovering = false;
      this.mood = null;                                  // current face (see MOODS)
      this.cur = null;                                   // running gesture (see ACTS)
      this.mth = { o: 0, v: 0, vis: 0 };                 // mouth: openness, velocity, visibility
      this.mo = { x: 0, y: 0, rot: 0, s: 1, sq: 0 };     // smoothed body offsets from the mood
      this.fph = this.phase;                             // float phase (slows down when sleepy)
      this.baseMood = MOODS[el.dataset.mood] ? el.dataset.mood : null;
      el.mascot = this;

      // look
      const shape = this.hero ? prefs.shape : (SHAPES[el.dataset.shape] ? el.dataset.shape : 'round');
      this.shapeKey = shape;
      this.from = this.to = shapePts(shape);
      this.m = 1; this.mv = 0;
      if (this.hero) this.applyPrefs(false);
      else {
        this.applyColour(COLOURS[el.dataset.colour] ? el.dataset.colour : 'lime');
        this.applyBubble(BUBBLES[el.dataset.bubble] ? el.dataset.bubble : 'black');
      }
      this.drawBody(0);
      this.stars = [...el.querySelectorAll('.fx-star')];
      this.wrEls = [[...el.querySelectorAll('.fx-wl')], el.querySelector('.fx-pencil'), el.querySelector('.fx-page')];
      this.lens = el.querySelector('.fx-lens');
      this.wkEls = [[...el.querySelectorAll('.fx-cl')], el.querySelector('.fx-cursor'), el.querySelector('.fx-code')];
      this.mouthG = el.querySelector('.fx-mouth-g');
      this.mouthEl = el.querySelector('.fx-mouth');
      this.mouthC = el.querySelector('.fx-mouth-c');
      this.tongue = el.querySelector('.fx-tongue');
      this.setMood(this.baseMood);

      // ตัวที่ซ่อนจากโปรแกรมอ่านหน้าจอ (aria-hidden) ไม่ต้องใส่ชื่อ
      if (!el.hasAttribute('aria-label') && !el.hasAttribute('aria-hidden')) {
        el.setAttribute('role', 'img');
        el.setAttribute('aria-label', 'มาสคอตของ IR Plus');
      }

      this.bind();
      this.fit();
      this.ro = new ResizeObserver(() => this.fit());
      this.ro.observe(el);
      if (this.hero) new Tool(this);

      this.scheduleBlink(true);
      if (!reduce) {
        this.scheduleGrump();
        if (this.hero) this.scheduleChat();
      }
      if (this.hero && !reduce) {
        el.classList.add('m-intro');
        setTimeout(() => { this.sqV = -3.2; this.kick(1); }, 620);         // landing squish
        setTimeout(() => el.classList.remove('m-intro'), 1000);
      }
    }

    /* ---- look ---- */
    applyColour(name) {
      const c = COLOURS[name], s = this.rig.style;
      s.setProperty('--m-base', c.base); s.setProperty('--m-light', c.light);
      s.setProperty('--m-dark', c.dark); s.setProperty('--m-shadow', c.shadow);
      s.setProperty('--m-shadow-o', c.so); s.setProperty('--m-blush', c.blush);
      this.colour = name;
    }
    applyBubble(name) {
      const [bg, fg] = BUBBLES[name], s = this.rig.style;
      s.setProperty('--bub-bg', bg); s.setProperty('--bub-fg', fg);
    }
    applyPrefs(animate) {
      if (this.colour && this.colour !== prefs.colour) this.kick(.8);
      this.applyColour(prefs.colour);
      this.applyBubble(prefs.bubble);
      if (prefs.shape !== this.shapeKey) this.setShape(prefs.shape, animate);
    }
    // morph: blend from whatever the body looks like now into the new outline, with overshoot
    setShape(key, animate) {
      const now = this.from.map((p, i) => ({ x: lerp(p.x, this.to[i].x, this.m), y: lerp(p.y, this.to[i].y, this.m) }));
      this.shapeKey = key;
      this.from = now;
      this.to = shapePts(key);
      if (animate && !reduce) { this.m = 0; this.mv = 0; this.kick(1.2); this.sqV -= 2.5; }
      else { this.m = 1; this.mv = 0; this.drawBody(0); }
    }
    drawBody(t) {
      const amp = reduce ? 0 : 1.1 + this.E * 7;
      const ph = this.ph, m = this.m, droop = this.droop;
      const P = new Array(N);
      for (let i = 0; i < N; i++) {
        const a = this.from[i], b = this.to[i], th = THETA[i];
        let w = amp * (.6 * Math.sin(3 * th + ph) + .4 * Math.sin(5 * th - 1.3 * ph + 1));
        if (droop > .001) { const s = Math.max(0, SIN[i]); w += droop * 7 * s * s; }
        P[i] = { x: lerp(a.x, b.x, m) + COS[i] * w, y: lerp(a.y, b.y, m) + SIN[i] * w };
      }
      const d = pathD(P);
      if (d !== this._d) { this._d = d; this.path.setAttribute('d', d); }
    }
    kick(a) { if (!reduce) this.E = Math.min(1.6, this.E + a); }

    fit() {
      this.size = this.el.clientWidth || 240;
      this.k = this.size / 240;
      this.rig.style.setProperty('--bk', (1 / this.k).toFixed(4));
      if (!this.drag) this.rig.style.transform = `scale(${this.k.toFixed(4)})`;
    }

    /* ---- moods + gestures ---- */
    setMood(name, ms) {
      clearTimeout(this.moodT);
      name = MOODS[name] ? name : null;
      if (name !== 'sleepy') this.sleeping = false;
      if (name !== this.mood) {
        if (this.mood) this.rig.classList.remove('mood-' + this.mood);
        this.mood = name;
        if (name) {
          this.rig.classList.add('mood-' + name);
          this.grumpy = false; this.rig.classList.remove('grumpy');
          if (!reduce) MOODS[name].enter?.(this);
        }
      }
      if (name && ms) this.moodT = setTimeout(() => this.setMood(this.baseMood), ms);
    }
    act(name) {
      const A = ACTS[name];
      if (!A || this.drag) return;
      if (this.cur) this.endAct();
      this.sleeping = false;
      this.cur = { name, t0: performance.now(), p: 0, hit: [] };
      if (A.face) this.setMood(A.face);
      this.kick(.6);
    }
    endAct() {
      const A = ACTS[this.cur.name];
      this.cur = null;
      if (A.after) this.setMood(A.after[0], A.after[1]);
      else this.setMood(this.baseMood);
    }

    /* ---- input ---- */
    bind() {
      const el = this.el;
      el.addEventListener('pointerover', e => {
        if (e.pointerType === 'mouse' && !this.drag && !drag.active) this.setHover(true);
      });
      el.addEventListener('pointerout', e => {
        if (e.pointerType !== 'mouse' || this.drag || el.contains(e.relatedTarget) || this.tool?.isOpen) return;
        this.setHover(false);
      });
      this.hit.addEventListener('pointerdown', e => this.press(e));
      this.hit.addEventListener('click', () => this.onClick());
      el.addEventListener('contextmenu', e => { if (this.holdT || this.drag) e.preventDefault(); });
    }
    onClick() {
      if (this.justDragged) { this.justDragged = false; return; }
      this.kick(1); this.sqV -= 2.6;
      if (canHover) {
        const pick = CLICK_ACTS[Math.random() * CLICK_ACTS.length | 0];
        if (!reduce && Math.random() < .7) { this.act(pick); this.say(ACTS[pick].say); }
        else this.say(this.hero ? 'จั๊กจี้นะ!' : 'ปุ๊!');
        return;
      }
      // touch: a tap is the hover
      this.setHover(true);
      clearTimeout(this.tapT);
      this.tapT = setTimeout(() => { if (!this.tool?.isOpen) this.setHover(false); }, 2600);
    }
    setHover(on) {
      if (on === this.hovering) return;
      this.hovering = on;
      this.el.classList.toggle('is-hover', on);
      this.hvT = on ? 1 : 0;
      if (on) {
        this.grumpy = false; this.rig.classList.remove('grumpy');
        this.kick(.45);
        this.talk();
      } else this.hush();
    }

    /* ---- talking ---- */
    nextPhrase() { const w = this.phrases[this.phraseI % this.phrases.length]; this.phraseI++; return w; }
    talk() {
      if (this.rig.classList.contains('talking')) { clearTimeout(this.hideT); this.hushAfter = false; this.autoHide = false; return; }
      this.say(this.nextPhrase());
    }
    say(word, auto) {
      clearTimeout(this.hideT); clearInterval(this.typeT);
      this.autoHide = !!auto; this.hushAfter = false;
      this.placeBubble(word);
      this.rig.classList.add('talking');
      this.typing = true;
      const chars = [...word];
      let n = 0;
      const render = (s, caret) => {
        this.box.textContent = s;
        if (caret) { const c = document.createElement('span'); c.className = 'm-caret'; this.box.appendChild(c); }
      };
      render('', true);
      this.typeT = setInterval(() => {
        n++;
        render(chars.slice(0, n).join(''), n < chars.length);
        if (/[^\s.,!?…·♪♫~]/.test(chars[n - 1] || '')) this.syl();
        if (n < chars.length) return;
        clearInterval(this.typeT);
        this.typing = false;
        if (this.autoHide || this.hushAfter || !this.hovering)
          this.hideT = setTimeout(() => this.hush(true), this.autoHide ? Math.min(8000, 1800 + chars.length * 45) : 800);   // longer text stays up longer
      }, reduce ? 1 : 55);
    }
    // one syllable: the mouth pops open and springs shut, the body gives a tiny pulse
    syl() {
      const now = performance.now();
      if (reduce || now - (this.sylAt || 0) < 105) return;
      this.sylAt = now;
      this.mth.v += 6 + Math.random() * 3;
      this.sqV -= .35; this.kick(.06);
    }
    hush(force) {
      if (this.typing && !force) { this.hushAfter = true; return; }   // a phrase always finishes
      clearTimeout(this.hideT); clearInterval(this.typeT);
      this.typing = false;
      this.rig.classList.remove('talking');
    }
    // open the bubble to the left when the right side of the screen is too tight
    placeBubble(word) {
      this.box.textContent = word;
      // offsetWidth: ความกว้างจริงตอนพูด (getBoundingClientRect ได้ค่าตอนกล่องยังย่อ .6 อยู่ จึงไม่พลิกทั้งที่ล้นจอ)
      const w = this.box.offsetWidth;
      const r = this.rig.getBoundingClientRect();
      this.bubblePos.classList.toggle('flip', r.left + 214 * this.k + w + 16 > innerWidth);
    }

    /* ---- idle life ---- */
    scheduleBlink(first) {
      // the first blink is staggered so several mascots on one page don't blink in unison
      const delay = first ? 600 + Math.random() * 3000 : (this.drag ? 2000 : 3500) + (Math.random() - .5) * 300;
      setTimeout(() => {
        if (this.dead) return;
        this.rig.classList.remove('blink');
        void this.rig.offsetWidth;                // restart the animation
        this.rig.classList.add('blink');
        setTimeout(() => this.rig.classList.remove('blink'), 300);
        this.scheduleBlink();
      }, delay);
    }
    visible() { const r = this.el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && !document.hidden; }
    scheduleGrump() {
      setTimeout(() => {
        if (this.dead) return;
        if (!this.drag && !this.hovering && !this.mood && !this.cur && !this.tool?.isOpen && this.visible()) {
          this.grumpy = true; this.rig.classList.add('grumpy');
          setTimeout(() => { this.grumpy = false; this.rig.classList.remove('grumpy'); }, 1800 + Math.random() * 1200);
        }
        this.scheduleGrump();
      }, 9000 + Math.random() * 12000);
    }
    scheduleChat() {
      setTimeout(() => {
        if (this.dead) return;
        if (!this.drag && !this.hovering && !this.tool?.isOpen && !this.rig.classList.contains('talking') && this.visible())
          this.say(this.nextPhrase(), true);
        this.scheduleChat();
      }, 14000 + Math.random() * 12000);
    }

    /* ---- click + hold to pick up ---- */
    press(e) {
      if (e.button !== 0 || reduce) return;
      const touch = e.pointerType !== 'mouse';
      if (!touch) e.preventDefault();
      const x0 = e.clientX, y0 = e.clientY, id = e.pointerId;
      const cancel = () => {
        clearTimeout(this.holdT); this.holdT = 0;
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', cancel);
        removeEventListener('pointercancel', cancel);
      };
      const move = ev => {
        if (ev.pointerId !== id) return;
        const d = Math.hypot(ev.clientX - x0, ev.clientY - y0);
        if (!touch && d > 5) { cancel(); this.pickUp(x0, y0, id); }
        else if (touch && d > 10) cancel();       // that's a scroll, not a hold
      };
      addEventListener('pointermove', move);
      addEventListener('pointerup', cancel);
      addEventListener('pointercancel', cancel);
      this.holdT = setTimeout(() => { cancel(); this.pickUp(x0, y0, id); }, touch ? 380 : 200);
    }
    pickUp(px, py, id) {
      const r = this.el.getBoundingClientRect();
      this.tool?.hide();
      this.setHover(false); this.hush(true);
      this.drag = { ox: px - r.left, oy: py - r.top, x: r.left, y: r.top, vx: 0, vy: 0, rot: 0, vr: 0, s: 1, vs: 0, mode: 'drag', t: 0 };
      this.mx = this.my = this.mvx = this.mvy = 0; this.tilt = this.tvt = 0;
      pointer.x = px; pointer.y = py; drag.active = this;
      getLayer().appendChild(this.rig);
      this.rig.classList.add('is-drag');
      this.rig.classList.remove('grumpy');
      this.cur = null; this.sleeping = false; this.setMood(null);
      document.documentElement.classList.add('m-grabbing');
      this.kick(.8);
      if (navigator.vibrate && !canHover) navigator.vibrate(8);
      const end = ev => {
        if (ev.pointerId !== id) return;
        removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
        this.drop();
      };
      addEventListener('pointerup', end);
      addEventListener('pointercancel', end);
    }
    drop() {
      const g = this.drag;
      if (!g || g.mode !== 'drag') return;
      // home is off screen? vanish here and pop back in at home instead of flying across the page
      const hr = this.el.getBoundingClientRect();
      const vis = Math.min(hr.bottom, innerHeight) - Math.max(hr.top, 0);
      g.mode = vis < hr.height * .3 ? 'pop' : 'home'; g.t = 0;
      this.justDragged = true; setTimeout(() => { this.justDragged = false; }, 400);
      document.documentElement.classList.remove('m-grabbing');
      drag.active = null;
      this.kick(1); this.sqV -= 2;
    }
    settle(landed) {
      this.el.insertBefore(this.rig, this.el.firstChild);
      this.rig.classList.remove('is-drag');
      this.drag = null;
      this.fit();
      if (landed) { this.sqV = -3; this.kick(1); }
      this.setMood(this.baseMood);
      if (canHover && this.el.matches(':hover')) this.setHover(true);
    }
    dragTick(dt, r) {
      const g = this.drag;
      let tx, ty;
      if (g.mode === 'drag') { tx = pointer.x - g.ox; ty = pointer.y - g.oy; }
      else if (g.mode === 'pop') { tx = g.x; ty = g.y; g.t += dt; }
      else { tx = r.left; ty = r.top; g.t += dt; }
      // follows with a soft lag and swings from the grab point like it's hanging
      const ks = g.mode === 'drag' ? 320 : 150, kd = g.mode === 'drag' ? 26 : 19;
      g.vx += (ks * (tx - g.x) - kd * g.vx) * dt; g.x += g.vx * dt;
      g.vy += (ks * (ty - g.y) - kd * g.vy) * dt; g.y += g.vy * dt;
      const swing = g.mode === 'drag' ? clamp(g.vx * .035, -28, 28) : 0;
      g.vr += (90 * (swing - g.rot) - 9 * g.vr) * dt; g.rot += g.vr * dt;
      if (g.mode === 'pop') {                    // swell a touch, then shrink to nothing
        const q = g.t / .34;
        g.s = q < .3 ? 1.06 + .1 * Math.sin(q / .3 * Math.PI / 2) : Math.max(0, 1.16 * (1 - Math.pow((q - .3) / .7, 2)));
      } else {
        const sT = g.mode === 'drag' ? 1.06 : 1;
        g.vs += (260 * (sT - g.s) - 20 * g.vs) * dt; g.s += g.vs * dt;
      }
      // wobble harder the faster it's swung around
      if (g.mode === 'drag') this.E = Math.max(this.E, Math.min(1.2, Math.hypot(g.vx, g.vy) / 2200));

      const k = this.k * g.s;
      const c = g.mode === 'pop' ? 120 * (this.k - k) : 0;          // shrink around the centre
      this.rig.style.transform =
        `translate3d(${f2(g.x + c)}px,${f2(g.y + c)}px,0) translate(${g.ox}px,${g.oy}px) rotate(${f2(g.rot)}deg) translate(${-g.ox}px,${-g.oy}px) scale(${k.toFixed(4)})`;

      if (g.mode === 'pop' && g.t >= .34) {
        this.settle(false);
        if (r.bottom > 0 && r.top < innerHeight)
          this.el.animate([{ scale: 0 }, { scale: 1.08, offset: .6 }, { scale: 1 }], { duration: 520, easing: 'cubic-bezier(.34,1.4,.64,1)' });
        return { left: r.left, top: r.top, k: this.k, rot: 0 };
      }
      if (g.mode === 'home' && ((Math.hypot(tx - g.x, ty - g.y) < .6 && Math.hypot(g.vx, g.vy) < 20 && Math.abs(g.rot) < .4) || g.t > 1.6)) {
        this.settle(true);
        return { left: r.left, top: r.top, k: this.k, rot: 0 };
      }
      return { left: g.x, top: g.y, k, rot: g.rot };
    }

    /* ---- per frame ---- */
    tick(t, dt) {
      const r = this._pre || this.el.getBoundingClientRect();
      this._pre = null;
      if (!this.drag && (r.bottom < -100 || r.top > innerHeight + 100)) return;

      // hover spring (slightly bouncy, interruptible)
      this.hvV += (170 * (this.hvT - this.hv) - 18 * this.hvV) * dt; this.hv += this.hvV * dt;
      const hv = this.hv;

      const ts = t / 1000;
      const md = this.mood ? MOODS[this.mood] : null;

      // falls asleep when nobody is around; wakes with a start when the pointer moves
      if (this.hero && !reduce) {
        const idle = t - pointer.last;
        if (!this.sleeping && idle > SLEEP_AFTER && !this.mood && !this.cur && !this.drag && !this.hovering && !this.tool?.isOpen) {
          this.setMood('sleepy'); this.sleeping = true;
        } else if (this.sleeping && idle < 150) {
          this.sleeping = false; this.setMood('surprised', 1000); this.say('!', true);
        }
      }

      // gesture: a short keyframed move on top of everything else
      let ao = null;
      if (this.cur) {
        const A = ACTS[this.cur.name], c = this.cur;
        c.p = Math.min(1, (t - c.t0) / (A.dur * 1000));
        A.hits?.forEach((h, i) => { if (c.p >= h[0] && !c.hit[i]) { c.hit[i] = 1; h[1](this); } });
        if (!reduce) ao = A.f(c.p);
        if (c.p >= 1) { this.endAct(); ao = null; }
      }
      const ax = ao?.x || 0, ay = ao?.y || 0, ar = ao?.rot || 0, asx = ao?.sx || 1, asy = ao?.sy || 1;

      // mood: a gentle body attitude, eased in and out
      const mm = (!reduce && md?.move) ? md.move(ts, this) : {};
      const mk = Math.min(1, dt * 10), mo = this.mo;
      mo.x = lerp(mo.x, mm.x || 0, mk); mo.y = lerp(mo.y, mm.y || 0, mk); mo.rot = lerp(mo.rot, mm.rot || 0, mk);
      mo.s = lerp(mo.s, mm.s || 1, mk); mo.sq = lerp(mo.sq, mm.sq || 0, mk);
      md?.draw?.(this, reduce ? 1 : ts);

      // idle float: slow sine, 12px (slower and smaller while asleep)
      this.fph += dt * (Math.PI * 2 / 3.4) * (md?.slow ? .55 : 1);
      const lift01 = reduce ? 0 : (Math.sin(this.fph) + 1) / 2 * (md?.slow ? .5 : 1);
      const y = -lift01 * 12 - HOVER.lift * hv;
      const scale = 1 + (HOVER.scale - 1) * hv;

      // elastic magnet: pulled toward the cursor inside a small field, springs back with overshoot
      if (this.magnetic) {
        let gx = 0, gy = 0;
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const dx = pointer.x - cx, dy = pointer.y - cy, d = Math.hypot(dx, dy), R = this.size * .6;
        const free = !reduce && pointer.mouse && !this.drag && !drag.active && !this.tool?.isOpen;
        if (free && d < R) {
          const fk = .3 * (1 - (d / R) ** 2 * .35), cap = this.size * .18;
          gx = clamp(dx * fk, -cap, cap) / this.k; gy = clamp(dy * fk, -cap, cap) / this.k;
        }
        this.mvx += (24 * (gx - this.mx) - 3.6 * this.mvx) * dt; this.mx += this.mvx * dt;
        this.mvy += (24 * (gy - this.my) - 3.6 * this.mvy) * dt; this.my += this.mvy * dt;
        const near = free && Math.abs(dx) < this.size * .7 && Math.abs(dy) < this.size * .6;
        const tt = near ? clamp(dx / this.size * 14, -7, 7) : 0;
        this.tvt += (30 * (tt - this.tilt) - 5 * this.tvt) * dt; this.tilt += this.tvt * dt;
      }
      const rot = reduce ? 0 : (this.magnetic ? 0 : HOVER.rot * hv) + this.tilt;

      // squash & stretch spring: stretches while hanging, squishes on clicks and landings
      const hanging = this.drag && this.drag.mode === 'drag';
      this.sqV += (220 * ((hanging ? .045 : 0) + mo.sq - this.sq) - 11 * this.sqV) * dt; this.sq += this.sqV * dt;
      this.droop = lerp(this.droop, hanging ? 1 : 0, Math.min(1, dt * 6));
      const sq = reduce ? 0 : clamp(this.sq, -.3, .3);

      // jelly: energy decays, wobble speeds up when excited
      this.E *= Math.exp(-dt * 1.8);
      this.ph += dt * (1.4 + 7 * this.E);
      if (this.m !== 1 || this.mv) {
        this.mv += (140 * (1 - this.m) - 11 * this.mv) * dt; this.m += this.mv * dt;
        if (Math.abs(1 - this.m) < .001 && Math.abs(this.mv) < .01) { this.m = 1; this.mv = 0; this.from = this.to; }
      }
      this.drawBody(t);

      const mx = this.mx, my = this.my;
      const fx = mx + ax + mo.x, fy = y + my + ay + mo.y, brot = rot + ar + mo.rot;
      this.float.style.transform = `translate3d(${f2(fx)}px,${f2(fy)}px,0)`;
      this.body.style.transform =
        `rotate(${f2(brot)}deg) translate(0,98px) scale(${(scale * (1 - sq * .8) * asx * mo.s).toFixed(4)},${(scale * (1 + sq) * asy * mo.s).toFixed(4)}) translate(0,-98px)`;

      // shadow stays on the ground: shrinks + fades as the blob rises, spreads on hover and squish
      const air = clamp(-ay / 80, 0, 1);
      const sx = (1 + .2 * hv) * (1 - .22 * lift01) * (1 - sq * .6) * asx * (1 - .45 * air);
      const sy = (1 + .15 * hv) * (1 - .18 * lift01) * (1 - .3 * air);
      this.shadow.style.transform = `translateX(${f2(mx + ax + mo.x)}px) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
      this.shadow.style.opacity = ((1 - .3 * lift01) * (1 - .5 * air)).toFixed(3);

      // dizzy: little stars circling the head
      if (this.mood === 'dizzy') this.stars.forEach((s, i) => {
        const a = ts * 3.2 + i * TAU / 3, k = .8 + .25 * Math.sin(a);
        s.setAttribute('transform', `translate(${(120 + 46 * Math.cos(a)).toFixed(1)} ${(18 + 11 * Math.sin(a)).toFixed(1)}) scale(${k.toFixed(2)})`);
      });

      // mouth: only there while talking; each syllable kicks it open, a spring shuts it
      const speaking = this.typing || this.mood === 'talking';
      if (this.mood === 'talking' && t > (this.sylT || 0)) { this.syl(); this.sylT = t + 90 + Math.random() * 170 + (Math.random() < .12 ? 380 : 0); }
      const mt = this.mth;
      mt.v += (-95 * mt.o - 11 * mt.v) * dt; mt.o = clamp(mt.o + mt.v * dt, 0, 1.15);
      if (mt.o === 0 && mt.v < 0) mt.v = 0;
      mt.vis = lerp(mt.vis, speaking ? 1 : 0, Math.min(1, dt * (speaking ? 14 : 5)));
      if (mt.vis > .01 || this.mouthOn) {
        this.mouthOn = mt.vis > .01;
        const cx = 124, T = 136, w = 10 + 8 * mt.o, h = 3 + 15 * mt.o;
        const d = `M${f2(cx - w)} ${T}Q${cx} ${T + 2} ${f2(cx + w)} ${T}C${f2(cx + w)} ${f2(T + h * .8)} ${f2(cx + w * .5)} ${f2(T + h)} ${cx} ${f2(T + h)}C${f2(cx - w * .5)} ${f2(T + h)} ${f2(cx - w)} ${f2(T + h * .8)} ${f2(cx - w)} ${T}Z`;
        this.mouthEl.setAttribute('d', d); this.mouthC.setAttribute('d', d);
        this.tongue.setAttribute('cy', f2(T + h - 2)); this.tongue.setAttribute('rx', f2(w * .55)); this.tongue.setAttribute('ry', f2(Math.max(.5, h * .3)));
        this.mouthG.setAttribute('opacity', mt.vis.toFixed(3));
      }

      // where the rig is on screen
      let ox = r.left, oy = r.top, kk = this.k, rotAll = 0;
      if (this.drag) { const d = this.dragTick(dt, r); ox = d.left; oy = d.top; kk = d.k; rotAll = d.rot; }
      this.tool?.tick();

      // pupils: follow the pointer; while held or grumpy, glance around in quick saccades
      let tx = pointer.x, ty = pointer.y;
      const glancing = this.drag || this.grumpy;
      if (glancing) {
        if (!this.glanceT || t > this.glanceT) {
          const a = Math.random() * Math.PI * 2, m = Math.random() < .25 ? 0 : .5 + Math.random() * .5;
          this.glance = { x: Math.cos(a) * m * MAX_PUPIL, y: Math.sin(a) * m * MAX_PUPIL * .7 };
          this.glanceT = t + 450 + Math.random() * 1000;
        }
      } else this.glanceT = 0;
      if (t - pointer.last > 4000 && !this.drag) {       // nobody around: let the eyes wander
        const w = t / 1000 + this.phase;
        tx = r.left + r.width / 2 + Math.cos(w * .7) * 300;
        ty = r.top + r.height / 2 + Math.sin(w * 1.1) * 120;
      }
      const ad = this.cur && ACTS[this.cur.name];
      let fixed = null;
      if (ad?.pupil) fixed = typeof ad.pupil === 'function' ? ad.pupil(this.cur.p) : ad.pupil;
      else if (md?.pupil) fixed = typeof md.pupil === 'function' ? md.pupil(reduce ? 1 : ts, this) : md.pupil;
      const look = md?.look ?? 1;
      const k = kk * scale, a = -(brot + rotAll) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
      for (let i = 0; i < 2; i++) {
        const e = EYES[i];
        const ex = ox + (e.cx + fx) * kk, ey = oy + (e.cy + fy) * kk;
        const dx = (tx - ex) / k, dy = (ty - ey) / k;
        const lx = dx * ca - dy * sa, ly = dx * sa + dy * ca;
        const d = Math.hypot(lx, ly) || 1;
        const m = MAX_PUPIL * (1 - Math.exp(-d / 90));
        let gx = lx / d * m * look, gy = ly / d * m * look, sp = 14;
        if (fixed) { gx = fixed[0]; gy = fixed[1]; sp = 9; }
        if (glancing && this.glance) { gx = this.glance.x; gy = this.glance.y; sp = 22; }
        const p = this.p[i];
        p.x = lerp(p.x, gx, Math.min(1, dt * sp));
        p.y = lerp(p.y, gy, Math.min(1, dt * sp));
        const tr = `translate(${f2(p.x)}px,${f2(p.y)}px)`;
        this.pupils[i].style.transform = tr;
      }
    }
  }

  /* ======================================================================= */
  // settings: a gear that appears on hover, opening colour / shape / bubble pickers
  const ICON_TUNE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h3M13 17h7"/><circle cx="16" cy="7" r="2.5"/><circle cx="10" cy="17" r="2.5"/></svg>';
  let toolN = 0;

  class Tool {
    constructor(b) {
      this.b = b; b.tool = this;
      this.isOpen = false;
      const el = b.el, pid = 'mascot-panel-' + (toolN++);
      this.gear = document.createElement('button');
      this.gear.type = 'button';
      this.gear.className = 'm-gear';
      this.gear.setAttribute('aria-label', 'Customise mascot');
      this.gear.setAttribute('aria-expanded', 'false');
      this.gear.setAttribute('aria-controls', pid);
      this.gear.innerHTML = ICON_TUNE;
      this.panel = document.createElement('div');
      this.panel.className = 'm-panel';
      this.panel.id = pid;
      this.panel.setAttribute('role', 'group');
      this.panel.setAttribute('aria-label', 'Mascot settings');
      el.append(this.gear, this.panel);

      this.gear.addEventListener('pointerdown', e => e.stopPropagation());
      this.gear.addEventListener('click', e => { e.stopPropagation(); this.isOpen ? this.hide() : this.show(); });
      this.panel.addEventListener('pointerdown', e => e.stopPropagation());
      this.panel.addEventListener('click', e => {
        const o = e.target.closest('[data-k]');
        if (!o) return;
        setPref(o.dataset.k, o.dataset.v);
        if (o.dataset.k === 'bubble') this.b.say('like this?');
      });
      document.addEventListener('pointerdown', e => { if (this.isOpen && !el.contains(e.target)) this.hide(); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && this.isOpen) { this.hide(); this.gear.focus(); } });
      this.render();
    }
    render() {
      const focused = this.panel.contains(document.activeElement) && document.activeElement.dataset;
      const fk = focused && focused.k, fv = focused && focused.v;
      const row = (title, items) => `<div class="m-row"><span class="m-row__t">${title}</span><div class="m-row__o">${items}</div></div>`;
      const opt = (k, v, label, inner, style, cls = '') =>
        `<button type="button" class="m-opt ${cls}" data-k="${k}" data-v="${v}" aria-pressed="${prefs[k] === v}" aria-label="${label}" title="${label}" style="${style}">${inner}</button>`;
      const col = COLOURS[prefs.colour].base;
      this.panel.innerHTML =
        row('Colour', Object.entries(COLOURS).map(([k, c]) => opt('colour', k, k, '', `--c:${c.base}`, 'm-sw')).join('')) +
        row('Shape', Object.entries(SHAPES).map(([k, s]) =>
          opt('shape', k, s.name, `<svg viewBox="12 20 216 216" aria-hidden="true"><path d="${pathD(shapePts(k))}" fill="currentColor"/></svg>`, `--c:${col}`)).join('')) +
        row('Bubble', Object.entries(BUBBLES).map(([k, [bg, fg]]) => opt('bubble', k, `${k} bubble`, 'hi', `--bg:${bg};--fg:${fg}`, 'm-bub')).join(''));
      if (fk) this.panel.querySelector(`[data-k="${fk}"][data-v="${fv}"]`)?.focus();
    }
    show() {
      this.isOpen = true;
      this.b.el.classList.add('is-open');
      this.gear.setAttribute('aria-expanded', 'true');
      clearTimeout(this.b.tapT);
      this.b.setHover(true);
      this.b.kick(.4);
      this.place();
    }
    hide() {
      if (!this.isOpen) return;
      this.isOpen = false;
      this.b.el.classList.remove('is-open');
      this.gear.setAttribute('aria-expanded', 'false');
      if (!(canHover && this.b.el.matches(':hover'))) this.b.setHover(false);
    }
    place() {
      const p = this.panel;
      p.classList.remove('left', 'sheet');
      if (!canHover && innerWidth <= 760) { p.classList.add('sheet'); return; }
      if (p.getBoundingClientRect().right > innerWidth - 12) p.classList.add('left');
    }
    tick() { /* reserved for per-frame panel behaviour */ }
  }

  /* ======================================================================= */
  const init = (root = document) => {
    root.querySelectorAll('[data-mascot]:not([data-mascot-ready])').forEach(el => {
      el.setAttribute('data-mascot-ready', '');
      mascots.push(new Mascot(el, mascots.length));
    });
  };

  let last = performance.now();
  const frame = t => {
    const dt = Math.min(1 / 30, Math.max(0, (t - last) / 1000));
    last = t;
    for (const m of mascots) m._pre = m.el.getBoundingClientRect();     // read all layout first
    for (const m of mascots) m.tick(t, dt);
    requestAnimationFrame(frame);
  };

  const start = () => { init(); requestAnimationFrame(frame); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  /** ถอด mascot ของ element นี้ออก (React unmount) mount ใหม่ได้ด้วย init */
  const destroy = el => {
    const i = mascots.findIndex(m => m.el === el);
    if (i < 0) return;
    const m = mascots[i];
    m.dead = true;
    m.ro?.disconnect();
    clearTimeout(m.moodT); clearTimeout(m.hideT); clearTimeout(m.tapT); clearTimeout(m.holdT); clearInterval(m.typeT);
    if (drag.active === m) { drag.active = null; document.documentElement.classList.remove('m-grabbing'); }
    m.rig.remove();
    mascots.splice(i, 1);
    el.replaceChildren();
    el.classList.remove('is-hover', 'is-open', 'm-intro');
    el.removeAttribute('data-mascot-ready');
    delete el.mascot;
  };

  // target: an element (that mascot) or nothing (every hero mascot)
  const pick = el => el ? mascots.filter(m => m.el === el) : mascots.filter(m => m.hero);
  window.Mascot = {
    init, destroy, setPref, prefs,
    mood: (name, ms, el) => pick(el).forEach(m => { m.baseMood = ms ? m.baseMood : (MOODS[name] ? name : null); m.setMood(name, ms); }),
    act: (name, el) => pick(el).forEach(m => m.act(name)),
    say: (text, el) => pick(el).forEach(m => m.say(String(text), true)),
    moods: Object.keys(MOODS).filter(k => !HIDDEN_MOODS.includes(k) && !STATES.includes(k)),
    states: STATES,
    acts: Object.keys(ACTS),
  };
})();
