/* PlayDuel — Mini Golf: six holes, players alternate putts on their own ball, fewest total strokes wins */
(function () {
  'use strict';
  const Wl = 100, Hl = 140;          // logical course units
  const BR = 1.5, HOLE_R = 2.7;      // ball + cup radii
  const VMAX = 125, K = 1.2, STOP = 2.4, WALL_E = 0.72, BLOCK_E = 0.72;
  const MAX_STROKES = 8, FD = 1 / 120;

  const HOLES = [
    { tee: { x: 50, y: 124 }, hole: { x: 50, y: 18 }, rects: [{ x: 40, y: 74, w: 20, h: 6 }], sand: [] },
    { tee: { x: 20, y: 124 }, hole: { x: 80, y: 22 }, rects: [{ x: 30, y: 62, w: 50, h: 7 }], sand: [] },
    {
      tee: { x: 50, y: 126 }, hole: { x: 50, y: 36 },
      rects: [{ x: 32, y: 20, w: 36, h: 6 }, { x: 32, y: 26, w: 6, h: 32 }, { x: 62, y: 26, w: 6, h: 32 }, { x: 32, y: 54, w: 12, h: 6 }, { x: 56, y: 54, w: 12, h: 6 }],
      sand: [{ x: 8, y: 8, w: 16, h: 14 }]
    },
    { tee: { x: 50, y: 126 }, hole: { x: 50, y: 20 }, rects: [{ x: 18, y: 52, w: 62, h: 7 }, { x: 40, y: 88, w: 20, h: 7 }], sand: [{ x: 74, y: 8, w: 18, h: 14 }] },
    { tee: { x: 14, y: 122 }, hole: { x: 80, y: 18 }, rects: [{ x: 36, y: 30, w: 8, h: 74 }, { x: 36, y: 30, w: 40, h: 8 }], sand: [] },
    {
      tee: { x: 50, y: 130 }, hole: { x: 50, y: 16 },
      rects: [{ x: 0, y: 98, w: 32, h: 7 }, { x: 68, y: 98, w: 32, h: 7 }, { x: 38, y: 74, w: 24, h: 7 }, { x: 0, y: 48, w: 30, h: 7 }, { x: 70, y: 48, w: 30, h: 7 }],
      sand: [{ x: 6, y: 70, w: 22, h: 18 }, { x: 72, y: 70, w: 22, h: 18 }]
    }
  ];

  function normState(s) {
    const ok = s && typeof s.h === 'number' && s.h >= 0 && s.h <= HOLES.length &&
      (s.t === 0 || s.t === 1) &&
      Array.isArray(s.s) && s.s.length === 2 && s.s.every(n => typeof n === 'number' && isFinite(n) && n >= 0 && n < 999) &&
      Array.isArray(s.k) && s.k.length === 2 && s.k.every(n => typeof n === 'number' && n >= 0 && n <= MAX_STROKES) &&
      Array.isArray(s.dn) && s.dn.length === 2 &&
      Array.isArray(s.b) && s.b.length === 2 && s.b.every(p => p && typeof p.x === 'number' && typeof p.y === 'number' && isFinite(p.x) && isFinite(p.y));
    if (!ok) return null;
    return {
      h: Math.floor(s.h), t: s.t, s: [Math.round(s.s[0]), Math.round(s.s[1])],
      k: [Math.floor(s.k[0]), Math.floor(s.k[1])], dn: [!!s.dn[0], !!s.dn[1]],
      b: [{ x: s.b[0].x, y: s.b[0].y }, { x: s.b[1].x, y: s.b[1].y }]
    };
  }

  function freshHole(h, carry) {
    const tee = HOLES[h].tee;
    return {
      h: h, t: h % 2, s: carry ? carry.s.slice() : [0, 0], k: [0, 0], dn: [false, false],
      b: [{ x: tee.x - 2.2, y: tee.y + 1 }, { x: tee.x + 2.2, y: tee.y - 1 }]
    };
  }

  window.PD_GAMES = window.PD_GAMES || {};
  window.PD_GAMES.minigolf = {
    id: 'minigolf',
    newState() { return freshHole(0, null); },
    mount(stage, api) {
      const st = normState(api.state) || freshHole(0, null);
      let W = 0, H = 0, ox = 0, oy = 0, sc = 1;
      const cv = api.fitCanvas(onResize);
      const ctx = cv.ctx;
      function onResize(w, h) {
        W = w; H = h;
        sc = Math.min(w / Wl, h / Hl);
        ox = (w - Wl * sc) / 2; oy = (h - Hl * sc) / 2;
      }
      const X = x => ox + x * sc, Y = y => oy + y * sc;
      const COL = ['#ff7a45', '#4da3ff'], COLD = ['#c2461a', '#1f66b8'];
      const NAMES = ['You', 'Rival'];

      let phase = 'aim';        // aim | roll | wait | over
      let ball = null;          // live rolling ball {x,y,vx,vy}
      let acc = 0;
      let drag = null;          // {sx,sy,cx,cy} css px
      let hover = null;
      let popup = null;         // {text, t, x, y}
      let flagT = 0;

      const cur = () => HOLES[st.h] || HOLES[0];
      const isAiTurn = () => api.mode === 'ai' && st.t === 1;

      function updHud() {
        api.setScores([st.s[0], st.s[1]]);
        for (let i = 0; i < 2; i++) {
          api.setLabel(i, (st.h + 1) + '/' + HOLES.length + ' · ' + (st.dn[i] ? 'holed' : st.k[i] + ' putt' + (st.k[i] === 1 ? '' : 's')));
        }
      }

      /* ---------- physics ---------- */
      function stepBall(o, hole, rects, sands, dt) {
        let mul = 1;
        for (let i = 0; i < sands.length; i++) {
          const r = sands[i];
          if (o.x > r.x && o.x < r.x + r.w && o.y > r.y && o.y < r.y + r.h) { mul = 2.6; break; }
        }
        const f = Math.exp(-K * mul * dt);
        o.vx *= f; o.vy *= f;
        o.x += o.vx * dt; o.y += o.vy * dt;
        // arena walls
        if (o.x < BR) { o.x = BR; if (o.vx < 0) o.vx = -o.vx * WALL_E; }
        if (o.x > Wl - BR) { o.x = Wl - BR; if (o.vx > 0) o.vx = -o.vx * WALL_E; }
        if (o.y < BR) { o.y = BR; if (o.vy < 0) o.vy = -o.vy * WALL_E; }
        if (o.y > Hl - BR) { o.y = Hl - BR; if (o.vy > 0) o.vy = -o.vy * WALL_E; }
        // blocks
        for (let i = 0; i < rects.length; i++) {
          const r = rects[i];
          const nx = Math.max(r.x, Math.min(o.x, r.x + r.w));
          const ny = Math.max(r.y, Math.min(o.y, r.y + r.h));
          let dx = o.x - nx, dy = o.y - ny;
          const d2 = dx * dx + dy * dy;
          if (d2 >= BR * BR) continue;
          if (d2 > 1e-9) {
            const d = Math.sqrt(d2); dx /= d; dy /= d;
            o.x = nx + dx * BR; o.y = ny + dy * BR;
            const vn = o.vx * dx + o.vy * dy;
            if (vn < 0) { o.vx -= (1 + BLOCK_E) * vn * dx; o.vy -= (1 + BLOCK_E) * vn * dy; }
          } else {
            // centre inside the block: push out along the shallowest side
            const l = o.x - r.x, rr = r.x + r.w - o.x, t = o.y - r.y, b = r.y + r.h - o.y;
            const m = Math.min(l, rr, t, b);
            if (m === l) { o.x = r.x - BR; o.vx = -Math.abs(o.vx) * BLOCK_E; }
            else if (m === rr) { o.x = r.x + r.w + BR; o.vx = Math.abs(o.vx) * BLOCK_E; }
            else if (m === t) { o.y = r.y - BR; o.vy = -Math.abs(o.vy) * BLOCK_E; }
            else { o.y = r.y + r.h + BR; o.vy = Math.abs(o.vy) * BLOCK_E; }
          }
        }
        // cup
        const hx = o.x - hole.x, hy = o.y - hole.y, hd = Math.hypot(hx, hy);
        const sp = Math.hypot(o.vx, o.vy);
        if (hd < HOLE_R - BR * 0.35 && sp < 34) return 1;
        if (hd < HOLE_R && sp >= 34) {
          // lip-out: bend the ball slightly around the cup
          const pull = (1 - hd / HOLE_R) * 160 * dt;
          o.vx -= (hx / (hd || 1)) * pull * -1 * 0; // no direct pull; tiny slowdown only
          o.vx *= 0.985; o.vy *= 0.985;
        }
        if (Math.hypot(o.vx, o.vy) < STOP) return 2;
        return 0;
      }

      function simulate(x, y, vx, vy) {
        const h = cur();
        const o = { x: x, y: y, vx: vx, vy: vy };
        for (let i = 0; i < 1300; i++) {
          const r = stepBall(o, h.hole, h.rects, h.sand, FD);
          if (r === 1) return { holed: true, d: 0 };
          if (r === 2) break;
        }
        return { holed: false, d: Math.hypot(o.x - h.hole.x, o.y - h.hole.y) };
      }

      /* ---------- flow ---------- */
      function snapshot() {
        return {
          h: st.h, t: st.t, s: st.s.slice(), k: st.k.slice(),
          dn: st.dn.slice(), b: [{ x: st.b[0].x, y: st.b[0].y }, { x: st.b[1].x, y: st.b[1].y }]
        };
      }

      function beginTurn() {
        phase = 'aim'; drag = null; ball = null; acc = 0;
        api.setTurn(st.t);
        updHud();
        const who = api.names[st.t];
        if (isAiTurn()) { api.setStatus(who + ' is lining up a putt…'); aiTurn(); return; }
        api.setStatus((api.mode === 'pass' ? who + ' — ' : '') + 'Pull back from the ball and release to putt (stroke ' + (st.k[st.t] + 1) + ')');
      }

      function showPopup(text, x, y, big) {
        popup = { text: text, x: x, y: y, t: 0, big: !!big };
      }

      function shoot(vx, vy) {
        const me = st.t;
        ball = { x: st.b[me].x, y: st.b[me].y, vx: vx, vy: vy };
        acc = 0;
        phase = 'roll';
        st.k[me] += 1; st.s[me] += 1;
        drag = null; hover = null;
        updHud();
        api.setStatus('');
        api.sfx('putt'); api.haptic(8);
      }

      function endStroke(res) {
        const me = st.t;
        const out = res === 1 ? ball : null;
        if (ball) { st.b[me] = { x: Math.max(BR, Math.min(Wl - BR, ball.x)), y: Math.max(BR, Math.min(Hl - BR, ball.y)) }; }
        ball = null;
        phase = 'wait';
        let waitMs = 260;
        if (res === 1) {
          st.dn[me] = true;
          const n = st.k[me];
          showPopup(n === 1 ? 'HOLE IN ONE!' : 'HOLED IN ' + n, cur().hole.x, cur().hole.y - 10, true);
          api.sfx(n === 1 ? 'win' : 'swish'); api.haptic(25);
          waitMs = 950;
        } else if (st.k[me] >= MAX_STROKES) {
          st.dn[me] = true;
          showPopup('PICKED UP', st.b[me].x, st.b[me].y - 6, false);
          api.sfx('err');
          waitMs = 800;
        } else {
          api.sfx('tap');
        }
        void out;
        updHud();
        api.wait(waitMs).then(ok => { if (ok && phase !== 'over') afterStroke(); });
      }

      async function afterStroke() {
        if (st.dn[0] && st.dn[1]) {
          st.h += 1;
          if (st.h >= HOLES.length) {
            phase = 'over';
            const w = st.s[0] < st.s[1] ? 0 : st.s[1] < st.s[0] ? 1 : null;
            finish(w);
            return;
          }
          const carried = { s: st.s };
          const nh = freshHole(st.h, carried);
          st.t = nh.t; st.k = nh.k; st.dn = nh.dn; st.b = nh.b;
          updHud();
          showPopup('HOLE ' + st.h + ' · ' + (HOLES.length - st.h) + ' TO PLAY', Wl / 2, Hl / 2, false);
          const r0 = await api.betweenTurns(snapshot(), st.t);
          if (!api.alive || phase === 'over') return;
          if (r0 === 'blocked') return;
          beginTurn();
          return;
        }
        const me = st.t;
        let next = 1 - me, extra = false;
        if (st.dn[next]) { next = me; extra = true; }
        st.t = next;
        const r = await api.betweenTurns(snapshot(), next, extra ? { extra: true } : undefined);
        if (!api.alive || phase === 'over') return;
        if (r === 'blocked') return;
        beginTurn();
      }

      function finish(w) {
        phase = 'over';
        const d = st.s[0] > st.s[1] ? st.s[0] + ' – ' + st.s[1] + ' strokes' : st.s[0] < st.s[1] ? st.s[0] + ' – ' + st.s[1] + ' strokes' : st.s[0] + ' – ' + st.s[1] + ' strokes';
        api.sfx('win');
        api.gameOver({ winner: w, detail: d });
      }

      /* ---------- AI ---------- */
      async function aiTurn() {
        phase = 'wait';
        await api.wait(700);
        if (!api.alive || phase === 'over') return;
        const b = st.b[1], hole = cur().hole;
        let best = null;
        for (let i = 0; i < 46; i++) {
          const mode = i % 3;
          let tx = hole.x, ty = hole.y;
          if (mode === 1) {
            const mm = Math.floor(api.rand() * 4);
            if (mm === 0) tx = -hole.x;
            else if (mm === 1) tx = 2 * Wl - hole.x;
            else if (mm === 2) ty = -hole.y;
            else ty = 2 * Hl - hole.y;
          }
          const ang = Math.atan2(ty - b.y, tx - b.x) + api.rand.gauss(mode === 2 ? 0.24 : 0.13);
          const dist = Math.hypot(tx - b.x, ty - b.y);
          let pw = (dist * K + STOP) * (0.82 + api.rand() * 0.3) / VMAX;
          if (mode === 1) pw = pw * (0.8 + api.rand() * 0.4);
          pw = Math.max(0.14, Math.min(1, pw));
          const vx = Math.cos(ang) * pw * VMAX, vy = Math.sin(ang) * pw * VMAX;
          const sim = simulate(b.x, b.y, vx, vy);
          const score = sim.holed ? 1000 : -sim.d - pw * 2;
          if (!best || score > best.score) best = { score: score, ang: ang, pw: pw };
        }
        await api.wait(320);
        if (!api.alive || phase !== 'wait') return;
        const ang = best.ang + api.rand.gauss(0.03);
        const pw = Math.max(0.12, Math.min(1, best.pw + api.rand.gauss(0.028)));
        api.setStatus(api.names[1] + ' putts…');
        shoot(Math.cos(ang) * pw * VMAX, Math.sin(ang) * pw * VMAX);
      }

      /* ---------- input ---------- */
      function pos(e) {
        const r = cv.canvas.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
      }
      function inv(px, py) { return { x: (px - ox) / sc, y: (py - oy) / sc }; }

      function dragVec() {
        if (!drag) return null;
        const a = inv(drag.sx, drag.sy), b = inv(drag.cx, drag.cy);
        let dx = a.x - b.x, dy = a.y - b.y;
        const len = Math.hypot(dx, dy);
        const pw = Math.max(0, Math.min(1, len / 44));
        if (len < 1e-6) return { dx: 0, dy: 0, pw: 0 };
        return { dx: dx / len, dy: dy / len, pw: pw };
      }

      cv.canvas.addEventListener('pointermove', e => {
        const p = pos(e);
        hover = p;
        if (drag) { drag.cx = p.x; drag.cy = p.y; }
      });
      cv.canvas.addEventListener('pointerleave', () => { if (!drag) hover = null; });
      cv.canvas.addEventListener('pointerdown', e => {
        const p = pos(e);
        hover = p;
        if (phase !== 'aim' || isAiTurn()) return;
        e.preventDefault();
        drag = { sx: p.x, sy: p.y, cx: p.x, cy: p.y };
      });
      cv.canvas.addEventListener('pointerup', e => {
        if (!drag) return;
        e.preventDefault();
        const p = pos(e);
        drag.cx = p.x; drag.cy = p.y;
        const d = dragVec();
        drag = null;
        if (phase !== 'aim' || isAiTurn() || !d || d.pw < 0.04) return;
        shoot(d.dx * d.pw * VMAX, d.dy * d.pw * VMAX);
      });
      cv.canvas.addEventListener('pointercancel', () => { drag = null; });

      /* ---------- drawing ---------- */
      function rr(x, y, w, h, r) {
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
        else ctx.rect(x, y, w, h);
      }

      function drawCourse(h) {
        // felt base
        const g = ctx.createLinearGradient(0, Y(0), 0, Y(Hl));
        g.addColorStop(0, '#33a768'); g.addColorStop(1, '#2a8f58');
        ctx.fillStyle = g;
        ctx.fillRect(X(0), Y(0), Wl * sc, Hl * sc);
        // mowing stripes
        ctx.fillStyle = 'rgba(255,255,255,.045)';
        for (let i = 0; i < 10; i += 2) ctx.fillRect(X(i * 10), Y(0), 10 * sc, Hl * sc);
        // inner vignette
        ctx.strokeStyle = 'rgba(0,0,0,.16)'; ctx.lineWidth = 3 * sc;
        ctx.strokeRect(X(0) + 1.5 * sc, Y(0) + 1.5 * sc, Wl * sc - 3 * sc, Hl * sc - 3 * sc);

        // sand
        for (const s of h.sand) {
          const grd = ctx.createLinearGradient(0, Y(s.y), 0, Y(s.y + s.h));
          grd.addColorStop(0, '#f3d999'); grd.addColorStop(1, '#e2bf7c');
          ctx.fillStyle = grd;
          rr(X(s.x), Y(s.y), s.w * sc, s.h * sc, 3 * sc); ctx.fill();
          ctx.strokeStyle = 'rgba(120,86,30,.35)'; ctx.lineWidth = 1; ctx.stroke();
          ctx.fillStyle = 'rgba(120,86,30,.25)';
          for (let i = 0; i < 14; i++) {
            const px = s.x + ((i * 37) % 100) / 100 * s.w, py = s.y + ((i * 61 + 13) % 100) / 100 * s.h;
            ctx.beginPath(); ctx.arc(X(px), Y(py), 0.35 * sc, 0, Math.PI * 2); ctx.fill();
          }
        }

        // wooden frame walls
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#6d4320'; ctx.lineWidth = 5 * sc;
        ctx.strokeRect(X(0) - 0.5 * sc, Y(0) - 0.5 * sc, Wl * sc + sc, Hl * sc + sc);
        ctx.strokeStyle = '#9a6534'; ctx.lineWidth = 1.6 * sc;
        ctx.strokeRect(X(0) - 2.8 * sc, Y(0) - 2.8 * sc, Wl * sc + 5.6 * sc, Hl * sc + 5.6 * sc);

        // cup
        const hx = X(h.hole.x), hy = Y(h.hole.y), hr = HOLE_R * sc;
        ctx.beginPath(); ctx.arc(hx, hy, hr * 1.12, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fill();
        const hg = ctx.createRadialGradient(hx - hr * 0.3, hy - hr * 0.3, hr * 0.1, hx, hy, hr);
        hg.addColorStop(0, '#04120c'); hg.addColorStop(0.75, '#0b2418'); hg.addColorStop(1, '#123322');
        ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fillStyle = hg; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1.2; ctx.stroke();

        // flag
        const sway = Math.sin(flagT * 3.1) * 1.3;
        const topY = Y(h.hole.y - 17);
        ctx.strokeStyle = '#f6f7fb'; ctx.lineWidth = 1.5 * sc * 0.7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx, topY); ctx.stroke();
        ctx.fillStyle = '#ffd23f';
        ctx.beginPath();
        ctx.moveTo(hx, topY);
        ctx.quadraticCurveTo(hx + 6 * sc + sway * sc * 0.4, topY + 2.2 * sc, hx + 11 * sc + sway * sc, topY + 4.6 * sc);
        ctx.quadraticCurveTo(hx + 6 * sc + sway * sc * 0.4, topY + 6.4 * sc, hx, topY + 8.2 * sc);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,.18)';
        ctx.beginPath(); ctx.arc(hx + 1.4 * sc, hy + hr * 0.15, hr * 0.5, 0, Math.PI * 2); ctx.fill();
      }

      function drawBlocks(h) {
        for (const r of h.rects) {
          const x = X(r.x), y = Y(r.y), w = r.w * sc, hh = r.h * sc, rad = Math.min(1.4 * sc, hh / 2, w / 2);
          ctx.fillStyle = 'rgba(0,0,0,.22)';
          rr(x + 1.2 * sc, y + 1.8 * sc, w, hh, rad); ctx.fill();
          const g = ctx.createLinearGradient(0, y, 0, y + hh);
          g.addColorStop(0, '#b07a3f'); g.addColorStop(0.25, '#96622f'); g.addColorStop(1, '#6f4520');
          ctx.fillStyle = g;
          rr(x, y, w, hh, rad); ctx.fill();
          ctx.strokeStyle = 'rgba(46,26,10,.55)'; ctx.lineWidth = 1; ctx.stroke();
          ctx.fillStyle = 'rgba(255,235,200,.28)';
          rr(x + 1.5 * sc, y + 1.1 * sc, w - 3 * sc, Math.max(1, hh * 0.16), Math.max(0.5, rad * 0.5)); ctx.fill();
        }
      }

      function drawBall(x, y, col, cold, active, done) {
        if (done) return;
        const px = X(x), py = Y(y), r = BR * sc;
        ctx.fillStyle = 'rgba(0,0,0,.28)';
        ctx.beginPath(); ctx.ellipse(px + 0.5 * sc, py + 0.7 * sc, r, r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
        const g = ctx.createRadialGradient(px - r * 0.35, py - r * 0.4, r * 0.15, px, py, r);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, col); g.addColorStop(1, cold);
        ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1; ctx.stroke();
        if (active && phase === 'aim') {
          ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2;
          ctx.setLineDash([4, 4]); ctx.lineDashOffset = -flagT * 14;
          ctx.beginPath(); ctx.arc(px, py, r + 2.4 + Math.sin(flagT * 5) * 0.8, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      function draw() {
        if (!W || !H) return;
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0c2f23'); bg.addColorStop(0.5, '#124734'); bg.addColorStop(1, '#0a261c');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
        const h = cur();
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 10;
        ctx.fillStyle = '#164a37';
        ctx.fillRect(X(0) - 5 * sc, Y(0) - 5 * sc, Wl * sc + 10 * sc, Hl * sc + 10 * sc);
        ctx.restore();

        drawCourse(h);
        drawBlocks(h);

        // aim dots
        if (phase === 'aim' && !isAiTurn()) {
          const b = st.b[st.t];
          const d = dragVec();
          ctx.save();
          ctx.fillStyle = '#ffffff';
          if (d && d.pw > 0.03) {
            const reach = d.pw * d.pw * 34;
            const n = 9;
            for (let i = 1; i <= n; i++) {
              const dist = (i / n) * reach;
              const px = X(b.x + d.dx * dist), py = Y(b.y + d.dy * dist);
              ctx.globalAlpha = 0.85 * (1 - i / (n + 2));
              ctx.beginPath(); ctx.arc(px, py, Math.max(1.6, (1 - i / (n + 3)) * 0.9 * sc), 0, Math.PI * 2); ctx.fill();
            }
            // pull-back rubber band
            if (drag) {
              ctx.globalAlpha = 0.55; ctx.strokeStyle = '#ffe28a'; ctx.lineWidth = 2; ctx.lineCap = 'round';
              const bx = X(b.x), by = Y(b.y);
              ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - d.dx * d.pw * 40 * sc, by - d.dy * d.pw * 40 * sc); ctx.stroke();
              ctx.setLineDash([3, 5]);
              ctx.beginPath(); ctx.moveTo(bx - d.dx * d.pw * 40 * sc, by - d.dy * d.pw * 40 * sc);
              ctx.lineTo(drag.cx, drag.cy); ctx.stroke();
              ctx.setLineDash([]);
            }
          }
          ctx.restore();
        }

        // balls
        for (let i = 0; i < 2; i++) {
          const live = ball && st.t === i;
          const p = live ? ball : st.b[i];
          drawBall(p.x, p.y, COL[i], COLD[i], st.t === i, st.dn[i]);
        }

        // power ring around active ball while dragging
        if (phase === 'aim' && drag && !isAiTurn()) {
          const d = dragVec();
          const b = st.b[st.t];
          const px = X(b.x), py = Y(b.y), rr2 = BR * sc + 9;
          ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 3.5;
          ctx.beginPath(); ctx.arc(px, py, rr2, 0, Math.PI * 2); ctx.stroke();
          if (d) {
            ctx.strokeStyle = d.pw > 0.85 ? '#ff8a5c' : '#ffd23f'; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.arc(px, py, rr2, -Math.PI / 2, -Math.PI / 2 + d.pw * Math.PI * 2); ctx.stroke();
          }
        }

        // popup
        if (popup) {
          const p = popup;
          const a = p.t < 0.15 ? p.t / 0.15 : Math.max(0, 1 - (p.t - 0.75) / 0.45);
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, a));
          const fs = Math.round((p.big ? 8.6 : 5.6) * sc);
          ctx.font = '900 ' + fs + 'px -apple-system, system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          const py = Math.max(Y(8), Math.min(Y(Hl) - fs, Y(p.y) - (p.t > 0.15 ? (p.t - 0.15) * 14 * sc : 0) - fs * 0.4));
          ctx.lineWidth = Math.max(4, fs * 0.22); ctx.lineJoin = 'round';
          ctx.strokeStyle = 'rgba(6,32,22,.9)';
          ctx.strokeText(p.text, Math.max(fs * 3, Math.min(W - fs * 3, X(p.x))), py);
          ctx.fillStyle = p.big ? '#ffe066' : '#ffffff';
          ctx.fillText(p.text, Math.max(fs * 3, Math.min(W - fs * 3, X(p.x))), py);
          ctx.restore();
          ctx.textBaseline = 'alphabetic';
        }

        // hint on first stroke
        if (phase === 'aim' && !isAiTurn() && st.k[st.t] === 0 && !drag) {
          ctx.font = '700 ' + Math.round(3.1 * sc) + 'px -apple-system, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(255,255,255,.6)';
          ctx.fillText('PULL BACK & RELEASE TO PUTT', W / 2, Y(Hl - 4.2));
        }
      }

      /* ---------- loop ---------- */
      api.setTurn(st.t);
      updHud();
      if (st.h >= HOLES.length) {
        finish(st.s[0] < st.s[1] ? 0 : st.s[1] < st.s[0] ? 1 : null);
      } else {
        beginTurn();
      }
      window.__mg = {
        st: st,
        get phase() { return phase; },
        get ball() { return ball ? { x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy } : null; },
        stepBall: stepBall, HOLES: HOLES
      };

      api.loop(dt => {
        flagT += dt;
        if (ball) {
          acc += dt;
          let res = 0;
          while (acc >= FD && !res) {
            acc -= FD;
            res = stepBall(ball, cur().hole, cur().rects, cur().sand, FD);
          }
          if (res) endStroke(res);
        }
        if (popup) { popup.t += dt; if (popup.t > 1.25) popup = null; }
        draw();
      });
    }
  };
})();
