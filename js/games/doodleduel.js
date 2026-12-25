/* PlayDuel — Doodle Duel: sketch a secret word, the rival picks it out of four. Two rounds, one drawing each. */
(function () {
  'use strict';
  const Lw = 100, Lh = 120;
  const D = { x: 5, y: 15, w: 90, h: 64 };          // drawing board in logical units
  const DRAW_TIME = 45;                               // seconds for a human sketch
  const DONE_BTN = { x: 25, y: 100, w: 50, h: 15 };
  const OPT_Y0 = 82.5, OPT_H = 8.4, OPT_GAP = 1.2;
  const WORDS = ['sun', 'house', 'star', 'fish', 'tree', 'boat', 'heart', 'moon', 'cup', 'arrow', 'clock', 'ladder', 'snake', 'egg', 'balloon', 'snowman', 'mountain', 'pencil', 'cloud', 'apple', 'car', 'flower', 'book', 'hat', 'key', 'eye', 'crown', 'shoe', 'pizza', 'ghost', 'rocket', 'umbrella', 'guitar', 'donut', 'robot', 'dragon', 'cat', 'dog', 'cake', 'ring'];
  const AI_N = 19;                                    // first 19 words have procedural sketches for the computer

  /* ---------- procedural sketches for the computer (0..100 space) ---------- */
  function circle(cx, cy, rx, ry, a0, a1, n) {
    const pts = [];
    a0 = a0 == null ? 0 : a0; a1 = a1 == null ? Math.PI * 2 : a1; n = n || 28;
    for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push([Math.round(cx + rx * Math.cos(a)), Math.round(cy + ry * Math.sin(a))]); }
    return pts;
  }
  function seg(x1, y1, x2, y2) { return [[x1, y1], [x2, y2]]; }
  const AI_ART = {
    sun: () => [circle(50, 44, 15, 15)].concat([0, 1, 2, 3, 4, 5, 6, 7].map(k => {
      const a = k * Math.PI / 4; return seg(Math.round(50 + 21 * Math.cos(a)), Math.round(44 + 21 * Math.sin(a)), Math.round(50 + 30 * Math.cos(a)), Math.round(44 + 30 * Math.sin(a)));
    })),
    house: () => [[[20, 46], [50, 18], [80, 46]], [[26, 46], [26, 86], [74, 86], [74, 46]], [[43, 86], [43, 62], [57, 62], [57, 86]], [[33, 54], [40, 54], [40, 61], [33, 61], [33, 54]]],
    star: () => { const p = []; for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const r = i % 2 ? 13 : 29; p.push([Math.round(50 + r * Math.cos(a)), Math.round(46 + r * Math.sin(a))]); } return [p]; },
    fish: () => [circle(44, 48, 24, 14), [[66, 48], [88, 32], [84, 48], [88, 64], [66, 48]], circle(32, 43, 2, 2, 0, 6.3, 8)],
    tree: () => [[[47, 92], [47, 58]], [[53, 92], [53, 58]],
      (() => { const p = []; for (let i = 0; i <= 30; i++) { const a = i / 30 * Math.PI * 2; const r = 23 + 5 * Math.sin(3 * a); p.push([Math.round(50 + r * Math.cos(a)), Math.round(40 + r * 0.86 * Math.sin(a))]); } return p; })()],
    boat: () => [[[12, 68], [88, 68], [74, 86], [26, 86], [12, 68]], [[50, 68], [50, 14]], [[50, 20], [82, 60], [50, 60]]],
    heart: () => { const p = []; for (let i = 0; i <= 40; i++) { const t = i / 40 * Math.PI * 2; p.push([Math.round(50 + 1.85 * 16 * Math.pow(Math.sin(t), 3)), Math.round(42 - 1.85 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)))]); } return [p]; },
    moon: () => { const outer = circle(48, 46, 25, 25, 0.95, Math.PI * 2 - 0.95, 30); const a = [outer[outer.length - 1], outer[0]]; const q = []; for (let i = 0; i <= 14; i++) { const t = i / 14; const x = (1 - t) * (1 - t) * a[0][0] + 2 * (1 - t) * t * 64 + t * t * a[1][0]; const y = (1 - t) * (1 - t) * a[0][1] + 2 * (1 - t) * t * 46 + t * t * a[1][1]; q.push([Math.round(x), Math.round(y)]); } return [outer.concat(q)]; },
    cup: () => [[[28, 40], [34, 86], [66, 86], [72, 40]], [[26, 40], [74, 40]], [[71, 48], [86, 50], [86, 62], [71, 64]]],
    arrow: () => [[[16, 50], [80, 50]], [[62, 32], [80, 50], [62, 68]]],
    clock: () => [circle(50, 48, 28, 28), seg(50, 48, 50, 28), seg(50, 48, 64, 56)],
    ladder: () => [[[34, 10], [34, 92]], [[64, 10], [64, 92]], seg(34, 26, 64, 26), seg(34, 44, 64, 44), seg(34, 62, 64, 62), seg(34, 80, 64, 80)],
    snake: () => { const p = []; for (let x = 10; x <= 84; x += 3) p.push([x, Math.round(50 + 14 * Math.sin(x / 11))]); return [p, circle(89, 42, 2.5, 2.5, 0, 6.3, 8)]; },
    egg: () => { const p = []; for (let i = 0; i <= 30; i++) { const a = i / 30 * Math.PI * 2; p.push([Math.round(50 + (19 + 3 * Math.sin(a)) * Math.cos(a)), Math.round(52 + 25 * Math.sin(a))]); } return [p]; },
    balloon: () => [circle(50, 38, 16, 19), [[50, 57], [45, 70], [53, 82], [47, 94]]],
    snowman: () => [circle(50, 68, 18, 18), circle(50, 40, 12, 12), circle(50, 3, 0, 0, 0, 1, 1).slice(0, 0).concat([[[42, 30], [42, 30]], [[58, 30], [58, 30]]])].flat(),
    mountain: () => [[[8, 86], [34, 40], [44, 56], [60, 26], [92, 86]], [[34, 40], [40, 50], [44, 44], [48, 50]]],
    pencil: () => [[[26, 74], [62, 24], [72, 32], [36, 82], [26, 74]], [[26, 74], [16, 92], [36, 82]], [[62, 24], [68, 16], [78, 24], [72, 32]]],
    cloud: () => { const p = [[18, 68], [82, 68]]; const bumps = [[32, 64, 12], [50, 60, 15], [68, 64, 11]]; bumps.forEach(([cx, cy, r]) => { for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10; p.push([Math.round(cx - r * Math.cos(a)), Math.round(cy - r * Math.sin(a))]); } }); p.push([18, 68]); return [p]; }
  };
  AI_ART.snowman = () => [circle(50, 68, 18, 18), circle(50, 40, 12, 12), [[41, 36], [41, 36]], [[57, 36], [57, 36]], seg(40, 30, 28, 22), seg(60, 30, 72, 22)];

  /* ---------- state ---------- */
  function freshState(seed) {
    const sd = (seed >>> 0) || 1;
    const r = PD.rng(PD.hash('dd|' + sd));
    const w0 = Math.floor(r() * WORDS.length);
    let w1 = Math.floor(r() * (WORDS.length - 1));
    if (w1 >= w0) w1++;
    return { sd: sd, w: [w0, w1], r: 0, ph: 'draw', st: [], t: 0, s: [0, 0], g: -1, gs: -1 };
  }
  function norm(s) {
    if (!s || !Array.isArray(s.w) || s.w.length !== 2 || (s.r !== 0 && s.r !== 1)) return null;
    if (s.ph !== 'draw' && s.ph !== 'guess') return null;
    if (s.w.some(i => typeof i !== 'number' || i < 0 || i >= WORDS.length)) return null;
    if ((s.t !== 0 && s.t !== 1) || !Array.isArray(s.s)) return null;
    if (!Array.isArray(s.st)) s.st = [];
    return s;
  }
  function optionList(wordIdx, round, sd) {
    const r = PD.rng(PD.hash('ddo|' + wordIdx + '|' + round + '|' + sd));
    const pool = [];
    for (let i = 0; i < WORDS.length; i++) if (i !== wordIdx) pool.push(WORDS[i]);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    const opts = [WORDS[wordIdx], pool[0], pool[1], pool[2]];
    for (let i = 3; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = opts[i]; opts[i] = opts[j]; opts[j] = t; }
    return opts;
  }

  window.PD_GAMES = window.PD_GAMES || {};
  window.PD_GAMES.doodleduel = {
    id: 'doodleduel',
    newState(seed) { return freshState(seed); },
    mount(stage, api) {
      const st = norm(api.state) || freshState(api.seed);
      let W = 0, H = 0, ox = 0, oy = 0, sc = 1;
      const cv = api.fitCanvas(onResize);
      const ctx = cv.ctx;
      function onResize(w, h) { W = w; H = h; sc = Math.min(w / Lw, h / Lh); ox = (w - Lw * sc) / 2; oy = (h - Lh * sc) / 2; }
      const X = x => ox + x * sc, Y = y => oy + y * sc;

      let phase = 'idle';          // idle | draw | guess | busy | over
      let locked = false;
      let strokes = st.st;         // live strokes (references st.st)
      let cur = null;              // stroke being drawn
      let tip = null;              // hover position (logical) for pointer preview
      let picks = null;            // option list for the current guess round
      let flash = null;            // { text, good, t }
      let tLeft = DRAW_TIME;
      let aiAnim = null;           // { strokes, total, shown, t }
      const isAiSeat = seat => api.mode === 'ai' && seat === 1;
      const drawerOf = r => r;
      const guesserOf = r => 1 - r;
      const snap = () => ({ sd: st.sd, w: st.w.slice(), r: st.r, ph: st.ph, st: st.st, t: st.t, s: st.s.slice(), g: st.g, gs: st.gs });

      function updHud() {
        api.setScores([st.s[0], st.s[1]]);
        const lab = 'round ' + (st.r + 1) + '/2';
        api.setLabel(0, lab); api.setLabel(1, lab);
      }

      function toLogical(e) {
        const r = cv.canvas.getBoundingClientRect();
        return { x: (e.clientX - r.left - ox) / sc, y: (e.clientY - r.top - oy) / sc };
      }
      function inRect(p, b) { return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; }
      function optRect(k) { return { x: 6, y: OPT_Y0 + k * (OPT_H + OPT_GAP), w: 88, h: OPT_H }; }
      function toBoardPoint(p) {
        const nx = (p.x - D.x) / D.w * 100, ny = (p.y - D.y) / D.h * 100;
        return [Math.max(0, Math.min(100, Math.round(nx))), Math.max(0, Math.min(100, Math.round(ny)))];
      }

      function setFlash(text, good, ms) {
        flash = { text: text, good: good, t: 0, life: (ms || 1500) / 1000 };
      }

      /* ---------- flow ---------- */
      function beginTurn() {
        locked = false; cur = null; pick = -1; flash = null; aiAnim = null;
        if (phase === 'over') return;
        api.setTurn(st.t);
        updHud();
        if (st.ph === 'draw') {
          const dr = drawerOf(st.r);
          if (isAiSeat(dr)) { aiDrawTurn(); return; }
          phase = 'draw'; tLeft = DRAW_TIME;
          api.setStatus((api.mode === 'pass' ? api.names[st.t] + ' — ' : '') + 'Draw "' + WORDS[st.w[st.r]].toUpperCase() + '" without saying or writing the word');
        } else {
          picks = optionList(st.w[st.r], st.r, st.sd);
          phase = 'guess';
          api.setStatus(api.names[st.t] + ' — what did they draw? Tap the right word');
        }
      }
      let pick = -1;

      async function submitDrawing() {
        if (phase !== 'draw' || locked) return;
        if (!st.st.length) { api.toast('Sketch something first'); return; }
        locked = true; phase = 'busy';
        st.ph = 'guess'; st.t = guesserOf(st.r); st.g = -1; st.gs = -1; pick = -1;
        api.setStatus('');
        const r = await api.betweenTurns(snap(), st.t);
        if (!api.alive || phase === 'over') return;
        if (r === 'blocked') return;
        if (r === 'ai') { aiGuessTurn(); return; }
        beginTurn();
      }

      function guessStats() {
        let pts = 0, minx = 100, maxx = 0, miny = 100, maxy = 0;
        st.st.forEach(s => { pts += s.length; s.forEach(p => { if (p[0] < minx) minx = p[0]; if (p[0] > maxx) maxx = p[0]; if (p[1] < miny) miny = p[1]; if (p[1] > maxy) maxy = p[1]; }); });
        const area = Math.max(0, (maxx - minx) / 100) * Math.max(0, (maxy - miny) / 100);
        return { pts: pts, strokes: st.st.length, area: area };
      }

      async function aiGuessTurn() {
        phase = 'busy'; locked = true;
        api.setStatus(api.names[1] + ' is looking at your sketch…');
        await api.wait(1100 + Math.round(api.rand() * 600));
        if (!api.alive || phase === 'over') return;
        const g = guessStats();
        const p = Math.max(0.1, Math.min(0.93, 0.12 + 0.07 * g.strokes + 0.0022 * g.pts + 0.3 * g.area));
        const ok = api.rand() < p;
        st.gs = ok ? 1 : 0; st.g = -1;
        if (ok) { st.s[1]++; st.s[0]++; }
        updHud();
        if (ok) { setFlash('Computer got it! +1 each', true, 1700); api.sfx('score'); }
        else { setFlash('Computer guessed wrong!', false, 1700); api.sfx('pop'); }
        await api.wait(1800);
        if (!api.alive || phase === 'over') return;
        // round 2: the computer draws
        st.r = 1; st.ph = 'draw'; st.t = 1; st.st = []; st.g = -1; st.gs = -1;
        beginTurn();
      }

      async function aiDrawTurn() {
        phase = 'busy';
        st.w[1] = Math.floor(api.rand() * AI_N);
        st.st = AI_ART[WORDS[st.w[1]]]();
        st.g = -1; st.gs = -1;
        api.setTurn(1);
        api.setStatus(api.names[1] + ' is drawing…');
        updHud();
        let total = 0;
        st.st.forEach(s => { total += s.length; });
        aiAnim = { total: total, shown: 0, wait: 0.9 };
        await api.wait(2600 + Math.round(total * 9));
        if (!api.alive || phase === 'over') return;
        aiAnim = null;
        st.ph = 'guess'; st.t = 0;
        const r = await api.betweenTurns(snap(), 0);
        if (!api.alive || phase === 'over') return;
        if (r === 'blocked') return;
        beginTurn();
      }

      async function pickOption(k) {
        if (phase !== 'guess' || locked || isAiSeat(st.t)) return;
        locked = true;
        const correctPos = picks.indexOf(WORDS[st.w[st.r]]);
        const ok = k === correctPos;
        st.g = k;
        if (ok) { st.s[st.t]++; st.s[1 - st.t]++; }
        pick = k;
        updHud();
        if (ok) { setFlash('Correct! +1 each', true, 1500); api.sfx('score'); api.haptic(14); }
        else { setFlash('It was "' + WORDS[st.w[st.r]].toUpperCase() + '"', false, 1500); api.sfx('err'); api.haptic(20); }
        await api.wait(1700);
        if (!api.alive || phase === 'over') return;
        if (st.r === 0) {
          st.r = 1; st.ph = 'draw'; st.t = 1; st.st = []; st.g = -1; st.gs = -1; pick = -1; flash = null;
          beginTurn();
          return;
        }
        finish();
      }

      function finish() {
        phase = 'over';
        const w = st.s[0] > st.s[1] ? 0 : st.s[1] > st.s[0] ? 1 : null;
        api.sfx('win');
        api.gameOver({ winner: w, detail: st.s[0] + ' – ' + st.s[1] + ' points' });
      }

      /* ---------- input ---------- */
      cv.canvas.addEventListener('pointerdown', e => {
        if (phase === 'over' || isAiSeat(st.t)) return;
        e.preventDefault();
        const p = toLogical(e);
        if (phase === 'draw') {
          if (inRect(p, DONE_BTN)) { submitDrawing(); return; }
          if (!inRect(p, D)) return;
          if (st.st.length >= 40) { api.toast('Pencil is full — tap Done'); return; }
          cur = [toBoardPoint(p)];
          st.st.push(cur);
          api.sfx('tick');
        } else if (phase === 'guess') {
          for (let k = 0; k < 4; k++) if (inRect(p, optRect(k))) { pickOption(k); return; }
        }
      });
      cv.canvas.addEventListener('pointermove', e => {
        if (phase !== 'draw' || locked) return;
        const p = toLogical(e);
        tip = p;
        if (!cur) return;
        const pt = toBoardPoint(p);
        const last = cur[cur.length - 1];
        const total = st.st.reduce((n, s) => n + s.length, 0);
        if (total >= 700) return;
        if (Math.hypot(pt[0] - last[0], pt[1] - last[1]) >= 2.4) cur.push(pt);
      });
      const endStroke = () => { cur = null; };
      cv.canvas.addEventListener('pointerup', endStroke);
      cv.canvas.addEventListener('pointercancel', endStroke);
      cv.canvas.addEventListener('pointerleave', () => { tip = null; });

      /* ---------- drawing ---------- */
      function rr(c, x, y, w, h, r) {
        c.beginPath();
        if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h);
      }
      function drawStroke(list, upTo, lw) {
        const n = upTo == null ? list.length : Math.min(list.length, upTo);
        if (n < 1) return;
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const px = X(D.x + list[i][0] / 100 * D.w), py = Y(D.y + list[i][1] / 100 * D.h);
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        if (n === 1) { ctx.lineTo(X(D.x + list[0][0] / 100 * D.w) + 0.01, Y(D.y + list[0][1] / 100 * D.h)); }
        ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
      }
      function draw() {
        if (!W || !H) return;
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#fff7ea'); bg.addColorStop(1, '#fdebd3');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

        // board
        const bx = X(D.x), by = Y(D.y), bw = D.w * sc, bh = D.h * sc;
        ctx.save();
        ctx.shadowColor = 'rgba(120,70,20,.25)'; ctx.shadowBlur = 14 * sc; ctx.shadowOffsetY = 4 * sc;
        ctx.fillStyle = '#ffffff';
        rr(ctx, bx, by, bw, bh, 10 * sc); ctx.fill();
        ctx.restore();
        ctx.save();
        rr(ctx, bx, by, bw, bh, 10 * sc); ctx.clip();
        ctx.fillStyle = 'rgba(13,148,136,.06)';
        for (let gy = 0; gy < 12; gy++) for (let gx = 0; gx < 16; gx++) {
          ctx.beginPath(); ctx.arc(bx + (gx + 0.5) * bw / 16, by + (gy + 0.5) * bh / 12, 0.7 * sc, 0, 6.3); ctx.fill();
        }
        ctx.restore();
        ctx.strokeStyle = '#f1d9b5'; ctx.lineWidth = Math.max(1.5, 0.7 * sc);
        rr(ctx, bx, by, bw, bh, 10 * sc); ctx.stroke();

        // strokes
        ctx.save();
        rr(ctx, bx, by, bw, bh, 10 * sc); ctx.clip();
        ctx.strokeStyle = '#1f2937';
        const lw = Math.max(2.2, 2.7 * sc);
        if (aiAnim) {
          let left = Math.floor(aiAnim.shown);
          for (let s = 0; s < st.st.length && left > 0; s++) { drawStroke(st.st[s], left, lw); left -= st.st[s].length; }
        } else {
          for (const s of st.st) drawStroke(s, null, lw);
        }
        ctx.restore();

        // prompt strip / guess header
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        if (phase === 'draw' || (phase === 'busy' && aiAnim)) {
          const word = WORDS[st.w[st.r]].toUpperCase();
          const label = aiAnim ? api.names[1] + ' is drawing…' : (st.r === 0 ? 'Draw' : 'Draw') + ': ' + word;
          const fs = Math.round(5 * sc);
          ctx.font = '900 ' + fs + 'px -apple-system, system-ui, sans-serif';
          const tw = ctx.measureText(label).width + 9 * sc;
          ctx.fillStyle = '#0d9488';
          rr(ctx, X(50) - tw / 2, Y(2.2), tw, 9.6 * sc, 4.8 * sc); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.fillText(label, X(50), Y(7) + 0.2 * sc);
          if (!aiAnim) {
            // timer
            const frac = Math.max(0, tLeft / DRAW_TIME);
            const fs2 = Math.round(3.6 * sc);
            ctx.font = '800 ' + fs2 + 'px -apple-system, system-ui, sans-serif';
            ctx.textAlign = 'right';
            ctx.fillStyle = tLeft <= 10 ? '#dc2626' : '#78716c';
            ctx.fillText(Math.ceil(tLeft) + 's', X(97), Y(7) + 0.2 * sc);
            ctx.textAlign = 'center';
          }
        } else if (phase === 'guess' || (phase === 'busy' && st.ph === 'guess' && !aiAnim)) {
          const fs = Math.round(4.6 * sc);
          ctx.font = '900 ' + fs + 'px -apple-system, system-ui, sans-serif';
          ctx.fillStyle = '#78716c';
          ctx.fillText('What is this? Tap the right word', X(50), Y(7));
        }

        // done button
        if (phase === 'draw') {
          ctx.save();
          ctx.shadowColor = 'rgba(13,148,136,.35)'; ctx.shadowBlur = 10 * sc; ctx.shadowOffsetY = 3 * sc;
          ctx.fillStyle = '#0d9488';
          rr(ctx, X(DONE_BTN.x), Y(DONE_BTN.y), DONE_BTN.w * sc, DONE_BTN.h * sc, 7.5 * sc); ctx.fill();
          ctx.restore();
          ctx.fillStyle = '#fff';
          ctx.font = '900 ' + Math.round(5.4 * sc) + 'px -apple-system, system-ui, sans-serif';
          ctx.fillText('✓  Done', X(50), Y(DONE_BTN.y + DONE_BTN.h / 2) + 0.3 * sc);
        }

        // option buttons
        if ((phase === 'guess' || (phase === 'busy' && st.ph === 'guess' && !aiAnim)) && picks) {
          const correctPos = picks.indexOf(WORDS[st.w[st.r]]);
          for (let k = 0; k < 4; k++) {
            const b = optRect(k);
            let fill = '#ffffff', border = '#e7d3b3', fg = '#292524';
            if (pick >= 0) {
              if (k === correctPos) { fill = '#16a34a'; border = '#15803d'; fg = '#fff'; }
              else if (k === pick) { fill = '#dc2626'; border = '#b91c1c'; fg = '#fff'; }
              else { fill = '#faf5ee'; fg = '#a8a29e'; }
            }
            ctx.fillStyle = fill;
            rr(ctx, X(b.x), Y(b.y), b.w * sc, b.h * sc, 5.5 * sc); ctx.fill();
            ctx.strokeStyle = border; ctx.lineWidth = Math.max(1.5, 0.55 * sc);
            rr(ctx, X(b.x), Y(b.y), b.w * sc, b.h * sc, 5.5 * sc); ctx.stroke();
            ctx.fillStyle = fg;
            ctx.font = '800 ' + Math.round(4.6 * sc) + 'px -apple-system, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(picks[k].toUpperCase(), X(50), Y(b.y + b.h / 2) + 0.3 * sc);
          }
        }

        // flash
        if (flash) {
          const a = Math.min(1, flash.t / 0.12) * Math.min(1, Math.max(0, (flash.life - flash.t) / 0.25));
          const fs = Math.round(5.6 * sc);
          ctx.font = '900 ' + fs + 'px -apple-system, system-ui, sans-serif';
          const txt = flash.text;
          const tw = Math.min(W - 20, ctx.measureText(txt).width + 12 * sc);
          ctx.save();
          ctx.globalAlpha = Math.max(0, a);
          ctx.fillStyle = flash.good ? '#15803d' : '#b91c1c';
          rr(ctx, X(50) - tw / 2, Y(36), tw, 14 * sc, 7 * sc); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.fillText(txt, X(50), Y(43) + 0.3 * sc);
          ctx.restore();
        }
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      }

      /* ---------- loop ---------- */
      window.__dd = {
        st: st, beginTurn: beginTurn, submitDrawing: submitDrawing, pickOption: pickOption,
        WORDS: WORDS, AI_ART: AI_ART, optionList: optionList,
        get phase() { return phase; }, get picks() { return picks; },
        get tLeft() { return tLeft; }, geom: () => ({ D: D, DONE_BTN: DONE_BTN, optRect: k => optRect(k), X: X, Y: Y, sc: () => sc })
      };
      updHud();
      if (!(st.r === 0 && st.ph === 'draw')) {
        // link token may arrive mid-round (after the friend's sketch) or at an AI drawing
        beginTurn();
      } else {
        beginTurn();
      }

      api.loop(dt => {
        if (phase === 'draw' && !locked) {
          tLeft -= dt;
          if (tLeft <= 0) { tLeft = 0; submitDrawing(); }
        }
        if (aiAnim) { aiAnim.wait -= dt; if (aiAnim.wait <= 0) aiAnim.shown = Math.min(aiAnim.total, aiAnim.shown + dt * 320); }
        if (flash) { flash.t += dt; if (flash.t >= flash.life) flash = null; }
        draw();
      });
    }
  };
})();
