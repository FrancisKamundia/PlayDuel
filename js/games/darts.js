/* PlayDuel — Darts: three darts per turn, three turns each, highest total wins */
(function () {
  'use strict';
  const PD = window.PD;

  const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
  const BULL = 0.06, OBULL = 0.13, TRIPLE_IN = 0.56, TRIPLE_OUT = 0.65, DOUBLE_IN = 0.92;
  const RED = '#e2413c', GREEN = '#2fa84f', BLACK = '#1b1e27', CREAM = '#efe6cf';
  const DARTS_PER_TURN = 3, ROUNDS = 3;
  const SECTOR = Math.PI / 10; // 18 degrees

  function scoreAt(nx, ny) {
    // nx, ny in board-radius units from centre (ny positive down)
    const r = Math.hypot(nx, ny);
    if (r > 1) return { pts: 0, label: 'MISS' };
    if (r < BULL) return { pts: 50, label: 'BULL · 50' };
    if (r < OBULL) return { pts: 25, label: '25' };
    let a = Math.atan2(nx, -ny); // clockwise from top
    if (a < 0) a += Math.PI * 2;
    const idx = Math.floor((a + SECTOR / 2) / SECTOR) % 20;
    const num = ORDER[idx];
    if (r >= TRIPLE_IN && r <= TRIPLE_OUT) return { pts: num * 3, label: 'T' + num + ' · ' + num * 3 };
    if (r >= DOUBLE_IN) return { pts: num * 2, label: 'D' + num + ' · ' + num * 2 };
    return { pts: num, label: String(num) };
  }

  function normState(s) {
    const ok = s && Array.isArray(s.s) && s.s.length === 2 &&
      s.s.every(n => typeof n === 'number' && isFinite(n) && n >= 0 && n < 10000) &&
      typeof s.d === 'number' && s.d >= 0 && s.d < DARTS_PER_TURN &&
      typeof s.r === 'number' && s.r >= 0 && s.r < ROUNDS + 1 && (s.t === 0 || s.t === 1);
    if (!ok) return null;
    return { s: [Math.round(s.s[0]), Math.round(s.s[1])], t: s.t, d: Math.floor(s.d), r: Math.floor(s.r) };
  }

  window.PD_GAMES = window.PD_GAMES || {};
  window.PD_GAMES.darts = {
    id: 'darts',
    newState() { return { s: [0, 0], t: 0, d: 0, r: 0 }; },
    mount(stage, api) {
      const st = normState(api.state) || { s: [0, 0], t: 0, d: 0, r: 0 };
      let W = 0, H = 0, cx = 0, cy = 0, R = 100;
      const cv = api.fitCanvas(onResize);
      const ctx = cv.ctx;
      function onResize(w, h) {
        W = w; H = h;
        R = Math.min(w * 0.355, h * 0.30);
        cx = w / 2; cy = h * 0.42;
      }
      const COL = ['#ff8a3c', '#4da3ff'];

      let phase = 'aim'; // aim | fly | wait | over
      let stuck = [];    // darts on the board this round
      let flying = null; // {x0,y0,x1,y1,t}
      let popup = null;  // {text, big, t, x, y}
      let hover = null;  // {x, y} pointer position in css px (target before wobble)
      let holding = false;
      let wobT = 0;

      function updHud() {
        api.setScores([st.s[0], st.s[1]]);
        const rn = 'R' + (st.r + 1);
        api.setLabel(st.t, 'dart ' + Math.min(3, st.d + 1) + '/3·' + rn);
        api.setLabel(1 - st.t, rn + ' · waiting');
      }
      updHud();

      const isAiTurn = () => api.mode === 'ai' && st.t === 1;

      /* ---------- flow ---------- */
      function beginTurn() {
        stuck = []; popup = null; flying = null;
        phase = 'aim';
        updHud();
        if (isAiTurn()) { aiTurn(); return; }
        if (api.mode === 'ai') api.setStatus('Tap the board where you want the dart to land');
        else api.setStatus(api.names[st.t] + ' — tap the board to throw (dart 1 of 3)');
      }

      async function afterDart() {
        if (st.d + 1 < DARTS_PER_TURN) {
          st.d += 1;
          updHud();
          if (isAiTurn()) { aiTurn(); return; }
          phase = 'aim';
          api.setStatus((api.mode === 'pass' ? api.names[st.t] + ' — ' : '') + 'Dart ' + (st.d + 1) + ' of 3 — tap the board');
          return;
        }
        // turn complete
        const next = 1 - st.t;
        let nr = st.r;
        if (st.t === 1) nr = st.r + 1;
        st.t = next; st.d = 0; st.r = nr;
        if (nr >= ROUNDS) {
          phase = 'over';
          api.sfx('win');
          await api.wait(500);
          if (!api.alive) return;
          finishIfNeeded();
          return;
        }
        const snapshot = { s: st.s.slice(), t: next, d: 0, r: nr };
        const r = await api.betweenTurns(snapshot, next);
        if (!api.alive || phase === 'over') return;
        if (r === 'ai') { beginTurn(); return; }
        if (r === 'blocked') return;
        beginTurn();
      }

      function finishIfNeeded() {
        phase = 'over';
        const w = st.s[0] > st.s[1] ? 0 : st.s[1] > st.s[0] ? 1 : null;
        api.gameOver({ winner: w, detail: st.s[0] + ' – ' + st.s[1] });
      }

      function throwAt(x, y) {
        // x, y in css px
        flying = { x0: W / 2, y0: H * 0.98, x1: x, y1: y, t: 0 };
        phase = 'fly';
        api.sfx('flick');
        api.setStatus('');
      }

      function landDart() {
        const f = flying; flying = null;
        const nx = (f.x1 - cx) / R, ny = (f.y1 - cy) / R;
        const res = scoreAt(nx, ny);
        stuck.push({ x: f.x1, y: f.y1, col: COL[st.t] });
        st.s[st.t] += res.pts;
        updHud();
        popup = { text: res.label, big: res.pts >= 50 || /^T20/.test(res.label), t: 0, x: f.x1, y: f.y1 };
        if (res.pts >= 50) { api.sfx('bull'); api.haptic(30); }
        else if (res.pts > 0) { api.sfx('dart'); api.haptic(12); }
        else { api.sfx('err'); }
        phase = 'wait';
        api.wait(620).then(ok => { if (ok && phase !== 'over') afterDart(); });
      }

      /* ---------- AI ---------- */
      async function aiTurn() {
        phase = 'wait';
        api.setStatus(api.names[1] + ' is aiming…');
        await api.wait(750);
        if (!api.alive || phase === 'over') return;
        const pick = api.rand();
        let tx, ty; // board-radius units
        if (pick < 0.72) { tx = api.rand.gauss(0.105); ty = -(TRIPLE_IN + TRIPLE_OUT) / 2 + api.rand.gauss(0.105); }
        else if (pick < 0.88) { const a = -Math.PI / 2 + SECTOR; tx = Math.cos(a) * 0.605 + api.rand.gauss(0.10); ty = Math.sin(a) * 0.605 + api.rand.gauss(0.10); }
        else { tx = api.rand.gauss(0.07); ty = api.rand.gauss(0.07); }
        throwAt(cx + tx * R, cy + ty * R);
        api.setStatus(api.names[1] + ' throws…');
      }

      /* ---------- input ---------- */
      function pos(e) {
        const r = cv.canvas.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
      }
      function wobble(p) {
        return { x: p.x + Math.sin(wobT * 5.3) * 1.5, y: p.y + Math.cos(wobT * 4.1) * 1.5 };
      }
      cv.canvas.addEventListener('pointermove', e => {
        const p = pos(e);
        if (p.y < H * 0.08) { hover = null; return; }
        hover = p;
      });
      cv.canvas.addEventListener('pointerleave', () => { if (!holding) hover = null; });
      cv.canvas.addEventListener('pointerdown', e => {
        if (phase !== 'aim' || isAiTurn()) return;
        e.preventDefault();
        holding = true;
        hover = pos(e);
      });
      cv.canvas.addEventListener('pointerup', e => {
        if (!holding) return;
        e.preventDefault();
        holding = false;
        if (phase !== 'aim' || isAiTurn()) return;
        const p = pos(e);
        throwAt(p.x, p.y);
      });
      cv.canvas.addEventListener('pointercancel', () => { holding = false; });

      /* ---------- draw ---------- */
      function wedge(r0, r1, a0, a1, fill) {
        ctx.beginPath();
        ctx.arc(cx, cy, r1, a0, a1);
        ctx.arc(cx, cy, r0, a1, a0, true);
        ctx.closePath();
        ctx.fillStyle = fill; ctx.fill();
      }

      function drawBoard() {
        const Rb = R * 1.24;
        // backboard
        const bg = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, Rb * 1.08);
        bg.addColorStop(0, '#1d2247'); bg.addColorStop(1, '#12152f');
        ctx.beginPath(); ctx.arc(cx, cy, Rb, 0, Math.PI * 2); ctx.fillStyle = bg; ctx.fill();
        // drop shadow ring
        ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(cx, cy, Rb, 0, Math.PI * 2); ctx.stroke();

        // playing surface base
        ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fillStyle = CREAM; ctx.fill();

        for (let i = 0; i < 20; i++) {
          const mid = -Math.PI / 2 + i * SECTOR;
          const a0 = mid - SECTOR / 2, a1 = mid + SECTOR / 2;
          const single = i % 2 === 0 ? BLACK : CREAM;
          const band = i % 2 === 0 ? RED : GREEN;
          wedge(OBULL * R, TRIPLE_IN * R, a0, a1, single);
          wedge(TRIPLE_IN * R, TRIPLE_OUT * R, a0, a1, band);
          wedge(TRIPLE_OUT * R, DOUBLE_IN * R, a0, a1, single);
          wedge(DOUBLE_IN * R, R, a0, a1, band);
        }
        // bulls
        ctx.beginPath(); ctx.arc(cx, cy, OBULL * R, 0, Math.PI * 2); ctx.fillStyle = GREEN; ctx.fill();
        ctx.beginPath(); ctx.arc(cx, cy, BULL * R, 0, Math.PI * 2); ctx.fillStyle = RED; ctx.fill();

        // spider wires
        ctx.strokeStyle = 'rgba(200,208,225,.75)'; ctx.lineWidth = 1.1;
        [OBULL, TRIPLE_IN, TRIPLE_OUT, DOUBLE_IN, 1].forEach(k => {
          ctx.beginPath(); ctx.arc(cx, cy, k * R, 0, Math.PI * 2); ctx.stroke();
        });
        for (let i = 0; i < 20; i++) {
          const a = -Math.PI / 2 - SECTOR / 2 + i * SECTOR;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * OBULL * R, cy + Math.sin(a) * OBULL * R);
          ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
          ctx.stroke();
        }
        // number ring
        ctx.font = '800 ' + Math.round(R * 0.155) + 'px -apple-system, system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#f3f5fb';
        for (let i = 0; i < 20; i++) {
          const a = -Math.PI / 2 + i * SECTOR;
          const rr = R * 1.125;
          ctx.fillText(String(ORDER[i]), cx + Math.cos(a) * rr, cy + Math.sin(a) * rr + 1);
        }
        ctx.textBaseline = 'alphabetic';
      }

      function drawStuckDart(x, y, col) {
        // dart stuck at (x, y): shaft points up-right toward the thrower
        const a = -0.5;
        const len = R * 0.42;
        ctx.save();
        ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x + 2, y + 3); ctx.lineTo(x + Math.cos(a) * len + 2, y + Math.sin(a) * len + 3); ctx.stroke();
        ctx.strokeStyle = '#dfe5f2'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); ctx.stroke();
        ctx.strokeStyle = col; ctx.lineWidth = 3;
        const fx = x + Math.cos(a) * len, fy = y + Math.sin(a) * len;
        ctx.beginPath(); ctx.moveTo(fx - 6, fy + 9); ctx.lineTo(fx + 5, fy - 4); ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      function drawCrosshair(x, y, col, pulsing) {
        const s = R * 0.11 + (pulsing ? Math.sin(wobT * 6) * 1.5 : 0);
        ctx.save();
        ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
        ctx.globalAlpha = 0.95;
        ctx.beginPath(); ctx.arc(x, y, s, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x - s * 1.7, y); ctx.lineTo(x - s * 0.45, y);
        ctx.moveTo(x + s * 0.45, y); ctx.lineTo(x + s * 1.7, y);
        ctx.moveTo(x, y - s * 1.7); ctx.lineTo(x, y - s * 0.45);
        ctx.moveTo(x, y + s * 0.45); ctx.lineTo(x, y + s * 1.7);
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      function draw() {
        if (!W || !H) return;
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#171a3a'); bg.addColorStop(0.55, '#242a5c'); bg.addColorStop(1, '#14173a');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
        // spotlight
        const sp = ctx.createRadialGradient(cx, cy, R * 0.3, cx, cy, R * 2.1);
        sp.addColorStop(0, 'rgba(120,110,255,.22)'); sp.addColorStop(1, 'rgba(120,110,255,0)');
        ctx.fillStyle = sp; ctx.fillRect(0, 0, W, H);

        drawBoard();
        for (const d of stuck) drawStuckDart(d.x, d.y, d.col);

        // aim crosshair
        if (phase === 'aim' && !isAiTurn() && hover) {
          const w = wobble(hover);
          drawCrosshair(w.x, w.y, '#ffffff', holding);
        }
        // flying dart
        if (flying) {
          const t = Math.min(1, flying.t / 0.16);
          const e = 1 - Math.pow(1 - t, 2);
          // arc: lift up mid-flight
          const x = flying.x0 + (flying.x1 - flying.x0) * e;
          const y = flying.y0 + (flying.y1 - flying.y0) * e - Math.sin(e * Math.PI) * R * 0.12;
          const dx = flying.x1 - flying.x0, dy = flying.y1 - flying.y0;
          const ang = Math.atan2(dy, dx) + Math.PI; // shaft behind
          const len = Math.max(26, R * 0.34) * (1 - 0.25 * e);
          ctx.save();
          ctx.translate(x, y); ctx.rotate(ang);
          ctx.strokeStyle = '#e6ebf7'; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 0); ctx.stroke();
          ctx.fillStyle = COL[st.t];
          ctx.beginPath(); ctx.moveTo(len, 0); ctx.lineTo(len - 11, -5); ctx.lineTo(len - 6, 0); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(len, 0); ctx.lineTo(len - 11, 5); ctx.lineTo(len - 6, 0); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }

        // callout popup
        if (popup) {
          const a = popup.t < 0.12 ? popup.t / 0.12 : Math.max(0, 1 - (popup.t - 0.5) / 0.4);
          ctx.globalAlpha = Math.max(0, Math.min(1, a));
          const big = popup.big;
          ctx.font = '900 ' + Math.round(R * (big ? 0.26 : 0.17)) + 'px -apple-system, system-ui, sans-serif';
          ctx.textAlign = 'center';
          const py = Math.min(H - 24, cy + R * 1.42) - (popup.t > 0.12 ? (popup.t - 0.12) * 22 : 0);
          const txt = popup.text;
          const tw = ctx.measureText(txt).width;
          const pillW = tw + R * 0.30, pillH = R * (big ? 0.40 : 0.30);
          ctx.fillStyle = big ? 'rgba(255,209,102,.96)' : 'rgba(255,255,255,.94)';
          if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect((W - pillW) / 2, py - pillH * 0.68, pillW, pillH, pillH / 2); ctx.fill(); }
          else ctx.fillRect((W - pillW) / 2, py - pillH * 0.68, pillW, pillH);
          ctx.fillStyle = '#161a3c';
          ctx.fillText(txt, W / 2, py);
          ctx.globalAlpha = 1;
        }
        // bottom hint
        if (phase === 'aim' && !isAiTurn()) {
          ctx.font = '700 ' + Math.round(R * 0.13) + 'px -apple-system, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(255,255,255,.55)';
          ctx.fillText('TAP THE BOARD TO THROW', W / 2, H - 18);
        }
      }

      /* ---------- loop ---------- */
      api.setTurn(st.t);
      if (st.r >= ROUNDS) {
        // already complete (edge case from a stale link)
        finishIfNeeded();
      } else {
        beginTurn();
      }
      window.__da = { st: st, get phase() { return phase; }, scoreAt: scoreAt, get stuck() { return stuck; } };

      api.loop(dt => {
        wobT += dt;
        if (flying) { flying.t += dt; if (flying.t >= 0.16) landDart(); }
        if (popup) { popup.t += dt; if (popup.t > 1) popup = null; }
        draw();
      });
    }
  };
})();
