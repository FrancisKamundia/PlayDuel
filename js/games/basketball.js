/* PlayDuel — Basketball: 45 seconds on the clock each. Drag toward the hoop and release; behind the arc is worth 3. */
(function () {
  'use strict';
  const ROUND_TIME = 45;
  const G = 100, VMAX = 170, FD = 1 / 180;
  const HX = 80.5, RIM_R = 5.4, BR = 2.7;       // hoop centre x, rim radius, ball radius (logical units)
  const SPOTS = [
    { x: 15, three: true }, { x: 26, three: true }, { x: 37, three: true },
    { x: 54, three: false }, { x: 66, three: false }
  ];
  const COL = ['#ff8a3c', '#4da3ff'];
  const BB_X = HX + RIM_R + 0.1;                // backboard face

  function spotOf(k) { return SPOTS[k % SPOTS.length]; }

  function normState(s) {
    const ok = s && Array.isArray(s.s) && s.s.length === 2 && s.s.every(n => typeof n === 'number' && isFinite(n) && n >= 0 && n < 999) &&
      (s.t === 0 || s.t === 1) &&
      typeof s.left === 'number' && isFinite(s.left) && s.left >= 0 && s.left <= ROUND_TIME &&
      Array.isArray(s.k) && s.k.length === 2 && s.k.every(n => typeof n === 'number' && n >= 0 && n < 999) &&
      Array.isArray(s.dn) && s.dn.length === 2;
    if (!ok) return null;
    return {
      s: [Math.round(s.s[0]), Math.round(s.s[1])], t: s.t, left: s.left,
      k: [Math.floor(s.k[0]), Math.floor(s.k[1])], dn: [!!s.dn[0], !!s.dn[1]]
    };
  }

  window.PD_GAMES = window.PD_GAMES || {};
  window.PD_GAMES.basketball = {
    id: 'basketball',
    newState() { return { s: [0, 0], t: 0, left: ROUND_TIME, k: [0, 0], dn: [false, false] }; },
    mount(stage, api) {
      const st = normState(api.state) || { s: [0, 0], t: 0, left: ROUND_TIME, k: [0, 0], dn: [false, false] };
      let W = 0, H = 0, sc = 3.7, Hl = 182, FLOOR = 166, HY = 72, START_Y = 152;
      const cv = api.fitCanvas(onResize);
      const ctx = cv.ctx;
      function onResize(w, h) {
        W = w; H = h;
        sc = w / 100;
        Hl = h / sc;
        FLOOR = Hl - 15;
        HY = Math.max(56, Hl * 0.40);
        START_Y = FLOOR - 13;
      }
      const X = x => x * sc, Y = y => y * sc;

      let phase = 'play';   // play | fly | wait | over
      let ball = null;      // {x,y,vx,vy,rot,t,scored,swish,rim,board}
      let acc = 0;
      let drag = null;      // {sx,sy,cx,cy} css px
      let popup = null;     // {text, big, good, t}
      let glowT = 0;

      const isAiTurn = () => api.mode === 'ai' && st.t === 1;

      function updHud() {
        api.setScores([st.s[0], st.s[1]]);
        for (let i = 0; i < 2; i++) {
          api.setLabel(i, st.k[i] + (st.k[i] === 1 ? ' shot' : ' shots') + (st.dn[i] ? '·done' : ''));
        }
      }
      const snap = () => ({ s: st.s.slice(), t: st.t, left: Math.max(0, Math.round(st.left * 10) / 10), k: st.k.slice(), dn: st.dn.slice() });

      /* ---------- physics ---------- */
      function stepBall(b, dt) {
        b.vy += G * dt;
        const prevY = b.y;
        b.x += b.vx * dt; b.y += b.vy * dt;
        b.t += dt;
        // backboard
        if (b.vx > 0 && b.x + BR > BB_X && b.x < BB_X + 2 && b.y > HY - 19 - BR && b.y < HY + 7 + BR) {
          b.x = BB_X - BR; b.vx = -b.vx * 0.55; b.board = true;
        }
        // rim (two endpoints of the rim, seen edge-on)
        for (let k = 0; k < 2; k++) {
          const px = k ? HX + RIM_R : HX - RIM_R;
          const dx = b.x - px, dy = b.y - HY;
          const d = Math.hypot(dx, dy);
          if (d < BR && d > 1e-6) {
            const nx = dx / d, ny = dy / d;
            b.x = px + nx * BR; b.y = HY + ny * BR;
            const vn = b.vx * nx + b.vy * ny;
            if (vn < 0) { b.vx -= 1.6 * vn * nx; b.vy -= 1.6 * vn * ny; b.vx *= 0.93; b.vy *= 0.93; }
            b.rim = true;
          }
        }
        // through the hoop: crossing the rim plane downward, inside the ring
        if (!b.scored && prevY <= HY && b.y > HY && b.vy > 0 && Math.abs(b.x - HX) < RIM_R - BR * 0.72) {
          b.scored = true; b.swish = !b.rim && !b.board;
        }
        if (b.y >= FLOOR - BR) { b.y = FLOOR - BR; return true; }
        if (b.x < -12 || b.x > 112 || b.t > 5) return true;
        return false;
      }

      function simShot(x0, y0, vx, vy) {
        const b = { x: x0, y: y0, vx: vx, vy: vy, t: 0, scored: false, swish: false, rim: false, board: false };
        let miss = 1e9;
        for (let i = 0; i < 1000; i++) {
          const done = stepBall(b, FD);
          const dd = Math.hypot(b.x - HX, b.y - HY);
          if (dd < miss) miss = dd;
          if (b.scored) return { made: true, swish: b.swish, rim: b.rim, board: b.board, miss: 0, t: b.t };
          if (done) break;
        }
        return { made: false, swish: false, rim: b.rim, board: b.board, miss: miss, t: b.t };
      }

      /* ---------- flow ---------- */
      function beginTurn() {
        ball = null; drag = null; acc = 0; popup = null;
        phase = 'play';
        api.setTurn(st.t);
        if (st.left <= 0) st.left = ROUND_TIME;
        updHud();
        const sp = spotOf(st.k[st.t]);
        if (isAiTurn()) { api.setStatus(api.names[1] + ' has the ball'); aiTurn(); return; }
        api.setStatus((api.mode === 'pass' ? api.names[st.t] + ' — ' : '') + 'Drag toward the hoop and release — this one is worth ' + (sp.three ? 3 : 2));
      }

      function finish() {
        phase = 'over';
        const w = st.s[0] > st.s[1] ? 0 : st.s[1] > st.s[0] ? 1 : null;
        api.sfx('win');
        api.gameOver({ winner: w, detail: st.s[0] + ' – ' + st.s[1] + ' points' });
      }

      async function endRound() {
        const me = st.t;
        st.dn[me] = true;
        updHud();
        if (st.dn[0] && st.dn[1]) { finish(); return; }
        phase = 'wait';
        st.t = 1 - me;
        st.left = ROUND_TIME;
        const r = await api.betweenTurns(snap(), st.t);
        if (!api.alive || phase === 'over') return;
        if (r === 'blocked') return;
        beginTurn();
      }

      function launch(vx, vy) {
        ball = { x: spotOf(st.k[st.t]).x, y: START_Y, vx: vx, vy: vy, rot: 0, t: 0, scored: false, swish: false, rim: false, board: false };
        st.k[st.t] += 1;
        acc = 0; drag = null;
        phase = 'fly';
        updHud();
        api.setStatus('');
        api.sfx('flick'); api.haptic(8);
      }

      function landed() {
        const b = ball;
        ball = null;
        phase = 'wait';
        const three = spotOf(st.k[st.t] - 1).three;
        const pts = three ? 3 : 2;
        if (b.scored) {
          st.s[st.t] += pts;
          popup = { text: b.swish ? 'SWISH! +' + pts : '+' + pts, big: true, good: true, t: 0 };
          api.sfx(b.swish ? 'swish' : 'score'); api.haptic(22);
        } else {
          popup = { text: b.rim || b.board ? 'OFF THE RIM' : 'NO GOOD', big: false, good: false, t: 0 };
          api.sfx(b.rim ? 'rim' : 'err');
        }
        updHud();
        api.wait(b.scored ? 620 : 420).then(ok => { if (ok && phase !== 'over') afterShot(); });
      }

      async function afterShot() {
        if (st.dn[0] && st.dn[1]) return;
        if (st.left <= 0) { endRound(); return; }
        beginTurn();
      }

      /* ---------- AI ---------- */
      function aiSolve() {
        const sp = spotOf(st.k[1]);
        const x0 = sp.x, y0 = START_Y;
        const made = [];
        let miss = null;
        for (let a = 38; a <= 82; a += 1) {
          const ang = a * Math.PI / 180;
          for (let p = 0.42; p <= 1.0001; p += 0.01) {
            const v = p * VMAX;
            const r = simShot(x0, y0, Math.cos(ang) * v, -Math.sin(ang) * v);
            if (r.made) made.push({ a: a, p: p, swish: r.swish });
            else if (!miss || r.miss < miss.miss) miss = { a: a, p: p, miss: r.miss };
          }
        }
        if (!made.length) return miss;
        const sw = made.filter(c => c.swish);
        const pool = sw.length && api.rand() < 0.8 ? sw : made;
        return pool[Math.floor(api.rand() * pool.length)];
      }

      async function aiTurn() {
        phase = 'wait';
        await api.wait(820);
        if (!api.alive || phase === 'over') return;
        if (st.left <= 0) { endRound(); return; }
        const pick = aiSolve();
        await api.wait(420);
        if (!api.alive || phase === 'over') return;
        if (st.left <= 0) { endRound(); return; }
        // execute with a human-ish wobble
        const a = (pick.a + api.rand.gauss(1.25)) * Math.PI / 180;
        const p = Math.max(0.3, Math.min(1, pick.p + api.rand.gauss(0.011)));
        api.setStatus(api.names[1] + ' shoots…');
        launch(Math.cos(a) * p * VMAX, -Math.sin(a) * p * VMAX);
      }

      /* ---------- input ---------- */
      function pos(e) {
        const r = cv.canvas.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
      }
      function aimVec() {
        if (!drag) return null;
        const dx = (drag.cx - drag.sx) / sc, dy = (drag.cy - drag.sy) / sc;
        const len = Math.hypot(dx, dy);
        const pw = Math.max(0, Math.min(1, len / 40));
        if (len < 30) return { dx: 0, dy: 0, pw: 0 };
        return { dx: dx / len, dy: dy / len, pw: pw };
      }
      cv.canvas.addEventListener('pointermove', e => {
        const p = pos(e);
        if (drag) { drag.cx = p.x; drag.cy = p.y; }
      });
      cv.canvas.addEventListener('pointerdown', e => {
        if (phase !== 'play' || isAiTurn()) return;
        e.preventDefault();
        const p = pos(e);
        drag = { sx: p.x, sy: p.y, cx: p.x, cy: p.y };
      });
      cv.canvas.addEventListener('pointerup', e => {
        if (!drag) return;
        e.preventDefault();
        const p = pos(e);
        drag.cx = p.x; drag.cy = p.y;
        const v = aimVec();
        drag = null;
        if (phase !== 'play' || isAiTurn() || !v || v.pw < 0.06) return;
        launch(v.dx * v.pw * VMAX, v.dy * v.pw * VMAX);
      });
      cv.canvas.addEventListener('pointercancel', () => { drag = null; });

      /* ---------- drawing ---------- */
      function rr(x, y, w, h, r) {
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
        else ctx.rect(x, y, w, h);
      }

      function drawScene() {
        // arena wall
        const bg = ctx.createLinearGradient(0, 0, 0, Y(FLOOR));
        bg.addColorStop(0, '#12163a'); bg.addColorStop(0.55, '#232a63'); bg.addColorStop(1, '#2c3374');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, Y(FLOOR) + 1);
        // spotlight cone
        ctx.save();
        const sg = ctx.createLinearGradient(0, 0, 0, Y(FLOOR));
        sg.addColorStop(0, 'rgba(255,235,190,.20)'); sg.addColorStop(1, 'rgba(255,235,190,.02)');
        ctx.fillStyle = sg;
        ctx.beginPath(); ctx.moveTo(X(58), 0); ctx.lineTo(X(94), 0); ctx.lineTo(X(100), Y(FLOOR)); ctx.lineTo(X(30), Y(FLOOR)); ctx.closePath(); ctx.fill();
        ctx.restore();
        // crowd / stands hint
        ctx.fillStyle = 'rgba(255,255,255,.05)';
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 22; c++) {
            const hx2 = (c + (r % 2) * 0.5) * 4.6 + 1, hy2 = 4 + r * 4.2;
            if (hx2 > 42 && hx2 < 62) continue;
            ctx.beginPath(); ctx.arc(X(hx2), Y(hy2), 1.2 * sc, 0, Math.PI * 2); ctx.fill();
          }
        }
        // floor
        const fg = ctx.createLinearGradient(0, Y(FLOOR), 0, H);
        fg.addColorStop(0, '#d39555'); fg.addColorStop(1, '#a96a34');
        ctx.fillStyle = fg; ctx.fillRect(0, Y(FLOOR), W, H - Y(FLOOR));
        ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(0, Y(FLOOR), W, 1.2 * sc);
        // court markings
        ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = Math.max(1.5, 0.55 * sc); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.ellipse(X(88), Y(FLOOR + 7.5), X(46), Y(6.4), 0, Math.PI, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(X(68), Y(FLOOR)); ctx.lineTo(X(68), Y(FLOOR + 6)); ctx.stroke();
        // spot markers on the floor
        const curIdx = st.k[st.t] % SPOTS.length;
        for (let i = 0; i < SPOTS.length; i++) {
          const sp = SPOTS[i];
          const onSpot = i === curIdx && phase !== 'over';
          ctx.beginPath(); ctx.ellipse(X(sp.x), Y(FLOOR + 4.2), X(onSpot ? 7.4 : 5.2), Y(onSpot ? 1.9 : 1.4), 0, 0, Math.PI * 2);
          ctx.fillStyle = onSpot ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.10)'; ctx.fill();
          if (onSpot) {
            ctx.strokeStyle = COL[st.t]; ctx.lineWidth = Math.max(2, 0.7 * sc);
            ctx.beginPath(); ctx.ellipse(X(sp.x), Y(FLOOR + 4.2), X(7.4), Y(1.9), 0, 0, Math.PI * 2); ctx.stroke();
          }
        }
      }

      function drawHoop() {
        const rimY = Y(HY), hx = X(HX), rimR = X(RIM_R), bb = X(BB_X);
        // stanchion
        ctx.strokeStyle = '#454c92'; ctx.lineWidth = 3.4 * sc; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(X(95), Y(FLOOR)); ctx.lineTo(X(95), rimY - 8 * sc); ctx.stroke();
        ctx.lineWidth = 2.2 * sc;
        ctx.beginPath(); ctx.moveTo(X(95), rimY - 8 * sc); ctx.lineTo(bb + 1.4 * sc, rimY - 5 * sc); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(X(95), Y(FLOOR)); ctx.lineTo(X(88), Y(FLOOR)); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1 * sc;
        ctx.beginPath(); ctx.moveTo(X(94.3), Y(FLOOR - 4)); ctx.lineTo(X(94.3), rimY - 7 * sc); ctx.stroke();
        // backboard
        ctx.fillStyle = '#f4f6ff';
        rr(bb, rimY - 19 * sc, 1.7 * sc, 26 * sc, 0.8 * sc); ctx.fill();
        ctx.strokeStyle = '#ff6a3d'; ctx.lineWidth = Math.max(1.5, 0.45 * sc);
        rr(bb + 0.25 * sc, rimY - 8.5 * sc, 1.2 * sc, 8 * sc, 0.4 * sc); ctx.stroke();
        // net
        ctx.strokeStyle = 'rgba(255,255,255,.78)'; ctx.lineWidth = Math.max(1.2, 0.32 * sc); ctx.lineCap = 'round';
        const netTop = rimY, netBot = rimY + 8.6 * sc, n = 7;
        for (let pass = 0; pass < 2; pass++) {
          for (let i = 0; i <= n; i++) {
            const t0 = i / n, t1 = Math.min(1, Math.max(0, (i + (pass ? -1 : 1)) / n));
            const topX = hx - rimR + 2 * rimR * t0;
            const botX = hx - rimR * 0.62 + 2 * rimR * 0.62 * t1;
            ctx.beginPath(); ctx.moveTo(topX, netTop); ctx.lineTo(botX, netBot); ctx.stroke();
          }
        }
        ctx.beginPath(); ctx.moveTo(hx - rimR * 0.62, netBot); ctx.lineTo(hx + rimR * 0.62, netBot); ctx.stroke();
        // rim
        ctx.strokeStyle = '#ff5a2a'; ctx.lineWidth = 1.9 * sc;
        ctx.beginPath(); ctx.moveTo(hx - rimR, rimY); ctx.lineTo(hx + rimR, rimY); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,190,150,.55)'; ctx.lineWidth = 0.55 * sc;
        ctx.beginPath(); ctx.moveTo(hx - rimR, rimY - 0.45 * sc); ctx.lineTo(hx + rimR, rimY - 0.45 * sc); ctx.stroke();
      }

      function drawBall(x, y, r, rot) {
        const px = X(x), py = Y(y), pr = r * sc;
        // shadow on the floor
        const shY = Y(FLOOR - 0.5);
        const dist = Math.min(1, Math.max(0, (FLOOR - y)) / Math.max(1, FLOOR - START_Y));
        ctx.fillStyle = 'rgba(0,0,0,' + (0.28 * Math.max(0.25, 1 - dist * 0.8)).toFixed(3) + ')';
        ctx.beginPath(); ctx.ellipse(px, shY, pr * (1.05 - dist * 0.45), pr * 0.3 * (1 - dist * 0.4), 0, 0, Math.PI * 2); ctx.fill();
        ctx.save();
        ctx.translate(px, py); ctx.rotate(rot);
        const g = ctx.createRadialGradient(-pr * 0.35, -pr * 0.4, pr * 0.1, 0, 0, pr);
        g.addColorStop(0, '#ffc37a'); g.addColorStop(0.45, '#f9711f'); g.addColorStop(1, '#b8440d');
        ctx.beginPath(); ctx.arc(0, 0, pr, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
        ctx.strokeStyle = 'rgba(70,22,4,.75)'; ctx.lineWidth = Math.max(1, pr * 0.075);
        ctx.beginPath(); ctx.arc(0, 0, pr, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-pr, 0); ctx.lineTo(pr, 0); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -pr); ctx.lineTo(0, pr); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, 0, pr * 0.52, pr, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        ctx.fillStyle = 'rgba(255,255,255,.28)';
        ctx.beginPath(); ctx.ellipse(px - pr * 0.36, py - pr * 0.42, pr * 0.24, pr * 0.15, -0.6, 0, Math.PI * 2); ctx.fill();
      }

      function drawAim() {
        if (phase !== 'play' || isAiTurn()) return;
        const v = aimVec();
        if (!v || v.pw <= 0.01 || !drag) return;
        const vx = v.dx * v.pw * VMAX, vy = v.dy * v.pw * VMAX;
        // dotted predicted flight
        const b = { x: spotOf(st.k[st.t]).x, y: START_Y, vx: vx, vy: vy, t: 0, scored: false, swish: false, rim: false, board: false };
        let n = 0, step = 0, done = false;
        while (!done && step < 700 && n < 15) {
          done = stepBall(b, FD); step++;
          if (step % 11 === 0) {
            n++;
            ctx.fillStyle = 'rgba(255,255,255,' + (0.85 - n * 0.045).toFixed(3) + ')';
            ctx.beginPath(); ctx.arc(X(b.x), Y(b.y), (1.15 - n * 0.04) * sc, 0, Math.PI * 2); ctx.fill();
          }
        }
        // power arc around the ball
        const cx = X(spotOf(st.k[st.t]).x), cy = Y(START_Y), rr2 = BR * sc + 7;
        ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 3.4;
        ctx.beginPath(); ctx.arc(cx, cy, rr2, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = v.pw > 0.86 ? '#ff6a5c' : '#ffd23f'; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(cx, cy, rr2, -Math.PI / 2, -Math.PI / 2 + v.pw * Math.PI * 2); ctx.stroke();
        // drag guide
        ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 5]);
        ctx.beginPath(); ctx.moveTo(drag.sx, drag.sy); ctx.lineTo(drag.cx, drag.cy); ctx.stroke();
        ctx.setLineDash([]);
      }

      function drawHud() {
        // timer pill
        const rem = Math.max(0, st.left);
        const urgent = rem <= 10 && phase !== 'over' && !(st.dn[0] && st.dn[1]);
        const pw = 30 * sc, ph = 9.4 * sc, px = (W - pw) / 2, py = 5 * sc;
        ctx.fillStyle = 'rgba(8,12,38,.78)';
        rr(px, py, pw, ph, ph / 2); ctx.fill();
        ctx.strokeStyle = urgent ? 'rgba(255,105,105,.9)' : 'rgba(255,255,255,.22)'; ctx.lineWidth = Math.max(1.5, 0.42 * sc);
        rr(px, py, pw, ph, ph / 2); ctx.stroke();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '900 ' + Math.round(5 * sc) + 'px -apple-system, system-ui, sans-serif';
        const secs = Math.ceil(rem);
        const txt = '0:' + (secs < 10 ? '0' : '') + secs;
        ctx.fillStyle = urgent ? (Math.sin(glowT * 9) > 0 ? '#ff7d7d' : '#ffd0d0') : '#ffffff';
        ctx.fillText(txt, W / 2, py + ph / 2 + 0.3 * sc);
        // time bar under the pill
        ctx.fillStyle = 'rgba(255,255,255,.16)';
        rr(px, py + ph + 1.6 * sc, pw, 1.2 * sc, 0.6 * sc); ctx.fill();
        ctx.fillStyle = urgent ? '#ff6b6b' : '#ffd23f';
        rr(px, py + ph + 1.6 * sc, pw * (rem / ROUND_TIME), 1.2 * sc, 0.6 * sc); ctx.fill();
        // whose round + shot value
        const sp = spotOf(Math.max(0, st.k[st.t]));
        const nm = (api.names[st.t] || '').slice(0, 12);
        ctx.font = '800 ' + Math.round(3.1 * sc) + 'px -apple-system, system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillStyle = phase === 'over' ? 'rgba(255,255,255,.45)' : COL[st.t];
        ctx.fillText(nm + '  ' + Math.round(rem) + 's', 5 * sc, py + ph / 2 + 0.3 * sc);
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(255,255,255,.8)';
        ctx.fillText((sp.three ? '3-POINTER' : '2 POINTS'), W - 5 * sc, py + ph / 2 + 0.3 * sc);
        ctx.textBaseline = 'alphabetic';
      }

      function draw() {
        if (!W || !H) return;
        drawScene();
        drawHoop();
        // idle ball waiting at the current spot
        if (!ball && phase === 'play') {
          const sp = spotOf(st.k[st.t]);
          const bob = Math.sin(glowT * 3.2) * 0.5;
          drawBall(sp.x, START_Y + bob, BR, 0);
        }
        drawAim();
        if (ball) drawBall(ball.x, ball.y, BR, ball.rot);
        drawHud();

        if (popup) {
          const p = popup;
          const a = p.t < 0.1 ? p.t / 0.1 : Math.max(0, 1 - (p.t - 0.55) / 0.35);
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, a));
          const fs = Math.round((p.big ? 8.4 : 5.4) * sc);
          ctx.font = '900 ' + fs + 'px -apple-system, system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          const py = Y(Hl * 0.56) - (p.t > 0.1 ? (p.t - 0.1) * 14 * sc : 0);
          ctx.lineWidth = Math.max(4, fs * 0.22); ctx.lineJoin = 'round';
          ctx.strokeStyle = 'rgba(10,14,40,.9)';
          ctx.strokeText(p.text, W / 2, py);
          ctx.fillStyle = p.good ? '#ffe066' : '#ffffff';
          ctx.fillText(p.text, W / 2, py);
          ctx.restore();
          ctx.textBaseline = 'alphabetic';
        }

        // hint
        if (phase === 'play' && !isAiTurn() && st.k[st.t] === 0 && st.t === 0 && !drag) {
          ctx.font = '700 ' + Math.round(3.0 * sc) + 'px -apple-system, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(255,255,255,.62)';
          ctx.fillText('DRAG FROM ANYWHERE TOWARD THE HOOP', W / 2 - 6 * sc, Y(FLOOR - 27));
        }
      }

      /* ---------- loop ---------- */
      updHud();
      if (st.dn[0] && st.dn[1]) finish();
      else beginTurn();
      window.__bb = {
        st: st,
        get phase() { return phase; },
        get ball() { return ball ? { x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy, scored: ball.scored } : null; },
        simShot: simShot, spotOf: spotOf, SPOTS: SPOTS, geom: () => ({ HX: HX, HY: HY, FLOOR: FLOOR, START_Y: START_Y, Hl: Hl, sc: sc })
      };

      api.loop(dt => {
        glowT += dt;
        if ((phase === 'play' || phase === 'fly') && !st.dn[st.t] && st.left > 0) {
          st.left = Math.max(0, st.left - dt);
          if (st.left <= 0 && phase === 'play') {
            phase = 'wait'; drag = null; popup = null;
            api.sfx('wait');
            api.setStatus("Time's up!");
            api.wait(650).then(ok => { if (ok && phase !== 'over') endRound(); });
          }
        }
        if (ball) {
          acc += dt;
          let res = false;
          while (acc >= FD && !res) {
            acc -= FD;
            ball.rot += (ball.vx / BR) * FD;
            res = stepBall(ball, FD);
          }
          if (res) landed();
        }
        if (popup) { popup.t += dt; if (popup.t > 0.95) popup = null; }
        draw();
      });
    }
  };
})();
