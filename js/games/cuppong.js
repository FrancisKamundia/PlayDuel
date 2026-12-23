/* PlayDuel — Cup Pong: flick the ball across the table, sink the other rack */
(function () {
  'use strict';
  const PD = window.PD;

  const CUPS = [];
  for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) CUPS.push({ x: (i - r / 2) * 11.5, y: 20 + r * 11 });
  const FULL = 1023;
  const K = 1.55, VMAX = 150, STOP = 5, CUP_R = 5.3, CAP_R = CUP_R * 0.72, RIM_R = CUP_R * 1.13;
  const START = { x: 0, y: 90 };
  const COL = ['#ff6b5e', '#4da3ff'];
  const COLD = ['#b8362c', '#2a6cc4'];

  function count(m) { let c = 0; while (m) { c += m & 1; m >>>= 1; } return c; }
  function normState(s) {
    const ok = s && Array.isArray(s.cm) && s.cm.length === 2 &&
      s.cm.every(n => typeof n === 'number' && isFinite(n) && n >= 0 && n <= FULL) &&
      (s.t === 0 || s.t === 1);
    if (!ok) return { cm: [FULL, FULL], t: 0, b: 0 };
    return { cm: [s.cm[0] & FULL, s.cm[1] & FULL], t: s.t, b: 0 };
  }

  window.PD_GAMES = window.PD_GAMES || {};
  window.PD_GAMES.cuppong = {
    id: 'cuppong',
    newState() { return { cm: [FULL, FULL], t: 0, b: 0 }; },
    mount(stage, api) {
      const st = normState(api.state);
      let W = 0, H = 0, cx = 0, topY = 0, span = 0;
      const cv = api.fitCanvas(onResize);
      const ctx = cv.ctx;

      function onResize(w, h) { W = w; H = h; cx = w / 2; topY = h * 0.035; span = h * 0.965; }

      function P(x, y) {
        const t = Math.max(0, y) / 100;
        const s = (0.54 + 0.40 * t) * W / 100;
        return { x: cx + x * s, y: topY + span * Math.pow(t, 1.38), s };
      }
      function inv(sx, sy) {
        const t = Math.min(1, Math.max(0, (sy - topY) / span));
        const y = Math.pow(t, 1 / 1.38) * 100;
        const s = (0.54 + 0.40 * y / 100) * W / 100;
        return { x: (sx - cx) / (s || 1), y };
      }

      let phase = 'wait'; // aim | fly | wait | over
      let ball = { x: START.x, y: START.y, vx: 0, vy: 0 };
      let trail = [], ballTime = 0;
      let drag = null;
      let parts = [], ripples = [];
      let aiResolve = null;
      let hintT = 0;
      window.__cp = { st: st, get ball() { return ball; }, get phase() { return phase; }, get drag() { return drag; } };

      /* ---------- HUD ---------- */
      function hud() {
        api.setScores([count(st.cm[0]), count(st.cm[1])]);
        api.setLabel(0, 'cups left'); api.setLabel(1, 'cups left');
      }
      hud();

      const isAiTurn = () => api.mode === 'ai' && st.t === 1;
      const isHuman = () => !isAiTurn();

      /* ---------- turn flow ---------- */
      function beginHumanTurn() {
        phase = 'aim';
        ball = { x: START.x, y: START.y, vx: 0, vy: 0 };
        trail = [];
        if (api.mode === 'ai') api.setStatus('Flick the ball toward the rack — ball 1 of 2');
        else api.setStatus(api.names[st.t] + ' — flick when ready (ball 1 of 2)');
      }

      async function endTurn() {
        phase = 'wait';
        drag = null;
        const next = 1 - st.t;
        st.t = next; st.b = 0;
        ball = { x: START.x, y: START.y, vx: 0, vy: 0 };
        trail = [];
        const snapshot = { cm: st.cm.slice(), t: next, b: 0 };
        const r = await api.betweenTurns(snapshot, next);
        if (!api.alive || phase === 'over') return;
        if (r === 'ai') { aiTurn(); return; }
        if (r === 'blocked') return;
        beginHumanTurn();
      }

      function gameOver(w) {
        phase = 'over';
        drag = null;
        api.gameOver({ winner: w, detail: api.names[w] + ' cleared all 10 cups' });
      }

      /* ---------- throw outcome ---------- */
      function endThrow(sunk) {
        if (phase !== 'fly') return;
        phase = 'wait';
        hud();
        if (st.cm[1 - st.t] === 0) { gameOver(st.t); return; }
        st.b += 1;
        if (st.b >= 2) { endTurn(); return; }
        if (isAiTurn()) {
          if (aiResolve) { const r = aiResolve; aiResolve = null; r(); }
        } else {
          phase = 'aim';
          ball = { x: START.x, y: START.y, vx: 0, vy: 0 };
          trail = [];
          api.setStatus((api.mode === 'pass' ? api.names[st.t] + ' — ' : '') + 'Ball 2 of 2 — flick when ready');
        }
      }

      function splashAt(ci, col) {
        const c = CUPS[ci], p = P(c.x, c.y);
        for (let i = 0; i < 16; i++) {
          const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 130;
          parts.push({ x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6 - 70, life: 0.55 + Math.random() * 0.35, col: Math.random() < 0.5 ? col : '#ffffff', r: 1.6 + Math.random() * 2.2 });
        }
        ripples.push({ x: p.x, y: p.y, r: p.s * 3, max: p.s * 16, life: 1 });
      }

      function railHit(x, y) {
        const p = P(Math.max(-49, Math.min(49, x)), Math.max(1, Math.min(99, y)));
        ripples.push({ x: p.x, y: p.y, r: p.s * 1.5, max: p.s * 9, life: 0.6 });
        api.sfx('bounce');
      }

      function sinkCup(ci, opp) {
        st.cm[opp] &= ~(1 << ci);
        splashAt(ci, COL[opp]);
        api.sfx('sink'); api.haptic(30);
        const left = count(st.cm[opp]);
        if (left > 0) api.setStatus(left === 1 ? 'Splash! Last cup standing!' : 'Splash! ' + left + ' cups left');
        endThrow(true);
      }

      function launch(vx, vy) {
        ball = { x: START.x, y: START.y, vx, vy };
        ballTime = 0; trail = []; drag = null;
        phase = 'fly';
        api.sfx('flick');
        api.setStatus('');
      }
      function launchAt(tx, ty) {
        const dx = tx - START.x, dy = ty - START.y;
        const L = Math.hypot(dx, dy) || 1;
        const v = Math.min(VMAX, L * K + STOP);
        launch(dx / L * v, dy / L * v);
      }

      /* ---------- AI ---------- */
      async function aiTurn() {
        if (!api.alive || phase === 'over') return;
        phase = 'wait';
        api.setStatus(api.names[1] + ' is lining up…');
        await api.wait(700);
        if (!api.alive || phase === 'over') return;
        st.b = 0;
        while (api.alive && phase !== 'over' && st.b < 2) {
          const opp = 1 - st.t;
          const standing = [];
          for (let i = 0; i < 10; i++) if (st.cm[opp] & (1 << i)) standing.push(CUPS[i]);
          if (!standing.length) break;
          const c = standing[Math.floor(api.rand() * standing.length)];
          const tx = c.x + api.rand.gauss(3.0);
          const ty = c.y + api.rand.gauss(2.5);
          launchAt(tx, ty);
          api.setStatus(api.names[1] + ' shoots…');
          await new Promise(res => { aiResolve = res; });
          if (!api.alive || phase === 'over') return;
          api.cleanup(() => { aiResolve = null; });
          if (st.b < 2 && phase !== 'over') {
            api.setStatus(api.names[1] + ' lines up again…');
            await api.wait(600);
            if (!api.alive || phase === 'over') return;
          }
        }
        if (api.alive && phase !== 'over') endTurn();
      }

      /* ---------- pointer input ---------- */
      function pointerPos(e) {
        const r = cv.canvas.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
      }
      cv.canvas.addEventListener('pointerdown', e => {
        if (phase !== 'aim' || !isHuman()) return;
        e.preventDefault();
        const p = pointerPos(e);
        drag = { sx: p.x, sy: p.y, cx: p.x, cy: p.y, tx: 1, ty: -1, power: 0 };
        try { cv.canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      });
      cv.canvas.addEventListener('pointermove', e => {
        if (!drag || phase !== 'aim') return;
        const p = pointerPos(e);
        drag.cx = p.x; drag.cy = p.y;
        const a = inv(drag.sx, drag.sy), b = inv(p.x, p.y);
        let dx = b.x - a.x, dy = b.y - a.y;
        const L = Math.hypot(dx, dy);
        const screenLen = Math.hypot(p.x - drag.sx, p.y - drag.sy);
        drag.power = Math.max(0, Math.min(1, screenLen / (0.38 * H)));
        if (L > 0.001) { drag.tx = dx / L; drag.ty = dy / L; }
      });
      function releaseDrag() {
        if (!drag) return;
        const d = drag;
        drag = null;
        if (phase !== 'aim') return;
        if (d.power < 0.07) return;
        launch(d.tx * d.power * VMAX, d.ty * d.power * VMAX);
      }
      cv.canvas.addEventListener('pointerup', e => { e.preventDefault(); releaseDrag(); });
      cv.canvas.addEventListener('pointercancel', () => { drag = null; });

      /* ---------- simulation ---------- */
      function step(dt) {
        hintT += dt;
        for (const p of parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 320 * dt; p.vx *= (1 - 1.2 * dt); }
        parts = parts.filter(p => p.life > 0);
        for (const r of ripples) { r.life -= dt * 1.8; r.r += (r.max - r.r) * Math.min(1, dt * 9); }
        ripples = ripples.filter(r => r.life > 0);

        if (phase !== 'fly') return;
        const N = 5;
        for (let s = 0; s < N; s++) {
          const h = dt / N;
          ballTime += h;
          const f = Math.exp(-K * h);
          ball.vx *= f; ball.vy *= f;
          ball.x += ball.vx * h; ball.y += ball.vy * h;

          if (ball.x < -48.8) { ball.x = -48.8; ball.vx = -ball.vx * 0.62; railHit(ball.x, ball.y); }
          else if (ball.x > 48.8) { ball.x = 48.8; ball.vx = -ball.vx * 0.62; railHit(ball.x, ball.y); }
          if (ball.y < 1.8) { ball.y = 1.8; ball.vy = -ball.vy * 0.62; railHit(ball.x, ball.y); }
          else if (ball.y > 98.2) { ball.y = 98.2; ball.vy = -ball.vy * 0.62; railHit(ball.x, ball.y); }

          const opp = 1 - st.t;
          for (let ci = 0; ci < 10; ci++) {
            if (!(st.cm[opp] & (1 << ci))) continue;
            const c = CUPS[ci];
            const dx = ball.x - c.x, dy = ball.y - c.y;
            const d = Math.hypot(dx, dy);
            if (d < CAP_R) { sinkCup(ci, opp); return; }
            if (d < RIM_R) {
              // Only bounce off the rim if the ball is not on a line into the cup opening.
              const rx = c.x - ball.x, ry = c.y - ball.y;
              const vv = ball.vx * ball.vx + ball.vy * ball.vy;
              const tca = vv > 0 ? (rx * ball.vx + ry * ball.vy) / vv : -1;
              let closest = 999;
              if (tca > 0) {
                const px = ball.x + ball.vx * tca, py = ball.y + ball.vy * tca;
                closest = Math.hypot(c.x - px, c.y - py);
              }
              if (closest >= CAP_R) {
                const nx = dx / (d || 0.001), ny = dy / (d || 0.001);
                const dot = ball.vx * nx + ball.vy * ny;
                if (dot < 0) { ball.vx = (ball.vx - 2 * dot * nx) * 0.55; ball.vy = (ball.vy - 2 * dot * ny) * 0.55; }
                ball.x = c.x + nx * RIM_R; ball.y = c.y + ny * RIM_R;
                railHit(ball.x, ball.y);
              }
            }
          }
          if (Math.hypot(ball.vx, ball.vy) < STOP || ballTime > 6) { endThrow(false); return; }
        }
        trail.push({ x: ball.x, y: ball.y });
        if (trail.length > 12) trail.shift();
      }

      /* ---------- drawing ---------- */
      function ellipse(x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2); }

      function drawTable() {
        const tl = P(-50, 0), tr = P(50, 0), br = P(50, 100), bl = P(-50, 100);
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#232c6e'); g.addColorStop(0.5, '#2d3a92'); g.addColorStop(1, '#3b4fc0');
        ctx.beginPath();
        ctx.moveTo(tl.x, tl.y); ctx.lineTo(tr.x, tr.y); ctx.lineTo(br.x, br.y); ctx.lineTo(bl.x, bl.y); ctx.closePath();
        ctx.fillStyle = g; ctx.fill();
        // inner glow
        const rg = ctx.createRadialGradient(cx, H * 0.36, 10, cx, H * 0.36, H * 0.55);
        rg.addColorStop(0, 'rgba(120,150,255,.20)'); rg.addColorStop(1, 'rgba(120,150,255,0)');
        ctx.fillStyle = rg; ctx.fill();
        // rail
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(255,255,255,.30)'; ctx.lineWidth = 3; ctx.stroke();
        ctx.strokeStyle = 'rgba(10,12,40,.55)'; ctx.lineWidth = 1; ctx.stroke();
        // centre line
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,.10)'; ctx.lineWidth = 2; ctx.setLineDash([6, 9]);
        const a = P(-49, 62), b = P(49, 62); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.restore();
      }

      function drawCup(c, i, col, colD, ghost) {
        const p = P(c.x, c.y);
        const rx = CUP_R * p.s, ry = rx * 0.60;
        if (ghost) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1.6; ctx.setLineDash([4, 4]);
          ellipse(p.x, p.y, rx, ry); ctx.stroke();
          ctx.restore();
          return;
        }
        // shadow
        ctx.fillStyle = 'rgba(6,8,30,.35)';
        ellipse(p.x + rx * 0.10, p.y + ry * 0.92, rx * 1.04, ry * 1.02); ctx.fill();
        // body (lower part)
        ctx.fillStyle = colD;
        ellipse(p.x, p.y + ry * 0.62, rx, ry); ctx.fill();
        ctx.fillRect(p.x - rx, p.y, rx * 2, ry * 0.62);
        // rim top
        const g = ctx.createLinearGradient(p.x - rx, 0, p.x + rx, 0);
        g.addColorStop(0, colD); g.addColorStop(0.42, col); g.addColorStop(1, colD);
        ctx.fillStyle = g;
        ellipse(p.x, p.y, rx, ry); ctx.fill();
        // opening
        const ig = ctx.createLinearGradient(0, p.y - ry, 0, p.y + ry);
        ig.addColorStop(0, 'rgba(8,10,34,.72)'); ig.addColorStop(1, 'rgba(8,10,34,.45)');
        ctx.fillStyle = ig;
        ellipse(p.x, p.y + ry * 0.06, rx * 0.80, ry * 0.76); ctx.fill();
        // highlight
        ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, rx * 0.97, ry * 0.97, 0, Math.PI * 1.05, Math.PI * 1.85); ctx.stroke();
      }

      function drawRack() {
        const opp = 1 - st.t;
        const mask = st.cm[opp];
        for (let i = 0; i < 10; i++) {
          const standing = !!(mask & (1 << i));
          drawCup(CUPS[i], i, standing ? COL[opp] : null, standing ? COLD[opp] : null, !standing);
        }
        // small tag under rack
        const c = P(0, 60.2);
        ctx.save();
        ctx.font = '700 ' + Math.max(10, Math.round(W * 0.03)) + 'px ' + 'system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.55)';
        ctx.fillText(api.names[opp] + "'s rack", c.x, c.y + 6);
        ctx.restore();
      }

      function drawAim() {
        if (!drag || phase !== 'aim') {
          if (phase === 'aim' && isHuman()) {
            const p = P(START.x, START.y);
            const r = 2.4 * p.s + 3 + Math.sin(hintT * 4) * 2;
            ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 2;
            ellipse(p.x, p.y, r * 1.4, r * 0.9); ctx.stroke();
          }
          return;
        }
        const dir = drag.power >= 0.07 ? { x: drag.tx, y: drag.ty } : null;
        if (!dir) return;
        // predicted path (straight, friction only, stops at first standing cup rim)
        const opp = 1 - st.t;
        let x = START.x, y = START.y;
        let vx = dir.x * drag.power * VMAX, vy = dir.y * drag.power * VMAX;
        const h = 1 / 60;
        ctx.fillStyle = '#fff';
        for (let i = 0; i < 150; i++) {
          const f = Math.exp(-K * h); vx *= f; vy *= f;
          x += vx * h; y += vy * h;
          if (Math.hypot(vx, vy) < 2.5) break;
          if (x < -48 || x > 48 || y < 2 || y > 98) break;
          let blocked = false;
          for (let ci = 0; ci < 10; ci++) {
            if (!(st.cm[opp] & (1 << ci))) continue;
            if (Math.hypot(x - CUPS[ci].x, y - CUPS[ci].y) < CUP_R) { blocked = true; break; }
          }
          if (i % 4 === 0) {
            const p = P(x, y);
            ctx.globalAlpha = Math.max(0.15, 0.85 - i / 140);
            ellipse(p.x, p.y, 2.6, 1.8); ctx.fill();
          }
          if (blocked) break;
        }
        ctx.globalAlpha = 1;
        // power ring around the ball
        const bp = P(START.x, START.y);
        const R = 2.4 * bp.s + 9;
        ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(255,255,255,.22)';
        ctx.beginPath(); ctx.arc(bp.x, bp.y, R, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = drag.power > 0.86 ? '#ffd166' : '#ffffff';
        ctx.beginPath(); ctx.arc(bp.x, bp.y, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * drag.power); ctx.stroke();
      }

      function drawBall() {
        // trail
        for (let i = 0; i < trail.length; i++) {
          const a = (i + 1) / trail.length;
          const p = P(trail[i].x, trail[i].y);
          ctx.globalAlpha = a * 0.22;
          ctx.fillStyle = '#ffffff';
          ellipse(p.x, p.y, 2.0 * p.s * a, 1.2 * p.s * a); ctx.fill();
        }
        ctx.globalAlpha = 1;
        const p = P(ball.x, ball.y);
        const r = Math.max(7, 2.7 * p.s);
        // shadow
        ctx.fillStyle = 'rgba(6,8,30,.4)';
        ellipse(p.x + r * 0.18, p.y + r * 0.62, r * 0.98, r * 0.55); ctx.fill();
        // sphere
        const g = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.1, p.x, p.y, r * 1.05);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#eef0fa'); g.addColorStop(1, '#b6bddb');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(20,22,60,.18)'; ctx.lineWidth = 1; ctx.stroke();
        // subtle seam
        ctx.strokeStyle = 'rgba(110,120,170,.35)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.72, 0.4, 2.2); ctx.stroke();
      }

      function drawFx() {
        for (const r of ripples) {
          ctx.globalAlpha = Math.max(0, r.life) * 0.7;
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        for (const p of parts) {
          ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      function draw() {
        if (!W || !H) return;
        const bg = ctx.createRadialGradient(cx, H * 0.45, 20, cx, H * 0.45, Math.max(W, H) * 0.8);
        bg.addColorStop(0, '#1c2250'); bg.addColorStop(1, '#0c0f2a');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
        drawTable();
        drawRack();
        drawAim();
        if (phase !== 'over') drawBall();
        drawFx();
      }

      /* ---------- start ---------- */
      api.setTurn(st.t);
      const anyEmpty = st.cm[0] === 0 || st.cm[1] === 0;
      if (anyEmpty) gameOver(st.cm[0] === 0 ? 1 : 0);
      else if (isAiTurn()) aiTurn();
      else beginHumanTurn();

      api.loop(dt => { step(dt); draw(); });
    }
  };
})();
