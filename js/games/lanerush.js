/* PlayDuel — Lane Rush: 30 seconds on a four-lane highway. Drag to steer, dodge the traffic, cover the most metres. */
(function () {
  'use strict';
  const RUN_TIME = 30;
  const LANES = [17, 39, 61, 83];
  const CAR_HW = 5.4;            // player half width (logical units)
  const TR_HW = 5.8;             // traffic half width
  const CAR_HL = 2.3;            // player half length (metres)
  const COL = ['#ff8a3c', '#4da3ff'];
  const TRAFFIC_COLS = ['#e2e8f0', '#f87171', '#60a5fa', '#fbbf24', '#a78bfa', '#34d399', '#fb923c', '#94a3b8'];

  function normState(s) {
    const ok = s && typeof s.sd === 'number' && isFinite(s.sd) &&
      Array.isArray(s.s) && s.s.length === 2 && s.s.every(n => typeof n === 'number' && isFinite(n) && n >= 0 && n < 99999) &&
      (s.t === 0 || s.t === 1) &&
      Array.isArray(s.dn) && s.dn.length === 2;
    if (!ok) return null;
    return { sd: s.sd, s: [Math.round(s.s[0]), Math.round(s.s[1])], t: s.t, dn: [!!s.dn[0], !!s.dn[1]] };
  }

  /* Deterministic traffic course for a seed: same cars for both players. */
  function buildTraffic(sd) {
    const raw = [];
    for (let c = 0; c < 150; c++) {
      const base = 60 + c * 24;
      const rng = PD.rng(PD.hash('lr|' + sd + '|' + c));
      const n = rng() < 0.5 ? 2 : 1;
      rng();
      const lane = rng.int(0, 3);
      const at = base + rng.range(0, 11);
      raw.push({ at: at, lane: lane, col: TRAFFIC_COLS[rng.int(0, TRAFFIC_COLS.length - 1)], truck: rng() < 0.24 });
      if (n === 2) {
        const lane2 = (lane + 1 + rng.int(0, 2)) % 4;
        const at2 = base + 9 + rng.range(0, 13);
        raw.push({ at: at2, lane: lane2, col: TRAFFIC_COLS[rng.int(0, TRAFFIC_COLS.length - 1)], truck: rng() < 0.2 });
      }
    }
    raw.sort((a, b) => a.at - b.at);
    // never allow all four lanes to be walled off inside one short stretch
    const out = [];
    for (const car of raw) {
      const used = {};
      let blocked = false;
      for (const o of out) {
        if (Math.abs(o.at - car.at) < 14) {
          used[o.lane] = true;
          if (o.lane === car.lane) { blocked = true; break; }
        }
      }
      if (blocked) continue;
      if (used[0] && used[1] && used[2] && used[3]) continue;
      out.push(car);
    }
    return out;
  }

  function carHalfLen(c) { return c.truck ? 3.9 : 2.4; }
  function carHalfW(c) { return c.truck ? 6.3 : TR_HW; }

  window.PD_GAMES = window.PD_GAMES || {};
  window.PD_GAMES.lanerush = {
    id: 'lanerush',
    newState(seed) { return { sd: (seed >>> 0) || 1, s: [0, 0], t: 0, dn: [false, false] }; },
    mount(stage, api) {
      const stSeed = (api.seed >>> 0) || 1;
      const norm = normState(api.state) || { sd: stSeed, s: [0, 0], t: 0, dn: [false, false] };
      const st = api.mode === 'ai' ? { sd: norm.sd, s: [0, 0], t: 0, dn: [false, false] } : norm;
      const traffic = buildTraffic(st.sd);

      let W = 0, H = 0, Hl = 154, sc = 3.9, playerY = 118, ppm = 2;
      const cv = api.fitCanvas(onResize);
      const ctx = cv.ctx;
      function onResize(w, h) {
        W = w; H = h; sc = w / 100; Hl = h / sc;
        playerY = Hl * 0.78;
        ppm = (playerY - 7) / 52;
      }
      const X = x => x * sc, Y = y => y * sc;

      let phase = 'run';     // run | crash | over | wait
      let d = 0, px = 50, tx = 50, vx = 0, tLeft = RUN_TIME, speed = 24;
      let liveM = 0;
      let shake = 0, popup = null, glowT = 0, aiShown = 0, dragOn = false;

      const isAiTurn = () => api.mode === 'ai' && st.t === 1;

      function updHud() {
        const a = st.t === 0 ? liveM : st.s[0];
        const b = st.t === 1 ? liveM : st.s[1];
        api.setScores([Math.floor(a), Math.floor(b)]);
        api.setLabel(0, 'metres'); api.setLabel(1, 'metres');
      }
      const snap = () => ({ sd: st.sd, s: st.s.slice(), t: st.t, dn: st.dn.slice() });

      /* ---------- flow ---------- */
      function beginTurn() {
        phase = 'run';
        d = 0; px = 50; tx = 50; vx = 0; tLeft = RUN_TIME; speed = 24;
        liveM = 0; shake = 0; popup = null; dragOn = false; aiShown = 0;
        api.setTurn(st.t);
        updHud();
        if (isAiTurn()) { api.setStatus(api.names[1] + ' is driving…'); aiTurn(); return; }
        api.setStatus((api.mode === 'pass' ? api.names[st.t] + ' — ' : '') + 'Drag left or right to steer — 30 seconds, dodge the traffic');
        api.sfx('pop');
      }

      function finish() {
        phase = 'over';
        const w = st.s[0] > st.s[1] ? 0 : st.s[1] > st.s[0] ? 1 : null;
        api.sfx('win');
        api.gameOver({ winner: w, detail: st.s[0] + ' – ' + st.s[1] + ' metres' });
      }

      async function endRound() {
        const me = st.t;
        st.dn[me] = true;
        updHud();
        if (st.dn[0] && st.dn[1]) { finish(); return; }
        phase = 'wait';
        st.t = 1 - me;
        const r = await api.betweenTurns(snap(), st.t);
        if (!api.alive || phase === 'over') return;
        if (r === 'blocked') return;
        beginTurn();
      }

      function doCrash() {
        if (phase !== 'run') return;
        phase = 'crash';
        st.s[st.t] = Math.max(st.s[st.t], Math.floor(d));
        liveM = Math.floor(d);
        shake = 0.55;
        popup = { text: 'CRASH!', sub: Math.floor(d) + ' m', t: 0 };
        api.sfx('thud'); api.haptic(35);
        updHud();
        api.wait(1000).then(ok => { if (ok && phase === 'crash') endRound(); });
      }

      function timeUp() {
        if (phase !== 'run') return;
        phase = 'wait';
        st.s[st.t] = Math.floor(d);
        liveM = st.s[st.t];
        popup = { text: "TIME'S UP!", sub: Math.floor(d) + ' m', t: 0 };
        api.sfx('pop');
        updHud();
        api.wait(850).then(ok => { if (ok && phase !== 'over') endRound(); });
      }

      async function aiTurn() {
        phase = 'wait';
        await api.wait(700);
        if (!api.alive || phase === 'over') return;
        const target = Math.round(560 + api.rand() * 740 + (api.rand() < 0.12 ? 380 : 0));
        const steps = 14;
        for (let i = 1; i <= steps; i++) {
          aiShown = Math.round(target * i / steps);
          liveM = aiShown;
          updHud();
          if (i === steps || i % 3 === 0) api.sfx('tick');
          await api.wait(110);
          if (!api.alive || phase === 'over') return;
        }
        st.s[1] = target;
        await api.wait(380);
        if (!api.alive || phase === 'over') return;
        endRound();
      }

      /* ---------- input ---------- */
      function steer(clientX) {
        const r = cv.canvas.getBoundingClientRect();
        const lx = (clientX - r.left) / sc;
        tx = Math.max(11.5, Math.min(88.5, lx));
      }
      cv.canvas.addEventListener('pointerdown', e => {
        if (phase !== 'run' || isAiTurn()) return;
        e.preventDefault();
        dragOn = true;
        try { cv.canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        steer(e.clientX);
      });
      cv.canvas.addEventListener('pointermove', e => {
        if (!dragOn || phase !== 'run' || isAiTurn()) return;
        e.preventDefault();
        steer(e.clientX);
      });
      const stopDrag = () => { dragOn = false; };
      cv.canvas.addEventListener('pointerup', stopDrag);
      cv.canvas.addEventListener('pointercancel', stopDrag);

      /* ---------- drawing ---------- */
      function rr(x, y, w, h, r) {
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
        else {
          r = Math.min(r, w / 2, h / 2);
          ctx.moveTo(x + r, y);
          ctx.arcTo(x + w, y, x + w, y + h, r);
          ctx.arcTo(x + w, y + h, x, y + h, r);
          ctx.arcTo(x, y + h, x, y, r);
          ctx.arcTo(x, y, x + w, y, r);
          ctx.closePath();
        }
      }

      function drawCar(cx, cy, hw, hl, col, opts) {
        opts = opts || {};
        ctx.save();
        ctx.translate(cx, cy);
        if (opts.rot) ctx.rotate(opts.rot);
        // shadow
        ctx.fillStyle = 'rgba(0,0,0,.35)';
        rr(-hw + 1.5, -hl + 2.5, hw * 2, hl * 2, hw * 0.45); ctx.fill();
        // body
        const g = ctx.createLinearGradient(-hw, 0, hw, 0);
        g.addColorStop(0, opts.dark ? col : '#fff');
        g.addColorStop(0.18, col);
        g.addColorStop(0.82, col);
        g.addColorStop(1, opts.dark ? '#000' : '#fff');
        ctx.fillStyle = g;
        ctx.globalAlpha = opts.dark ? 0.14 : 1;
        rr(-hw, -hl, hw * 2, hl * 2, hw * 0.42); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = Math.max(1, 0.35 * sc);
        rr(-hw, -hl, hw * 2, hl * 2, hw * 0.42); ctx.stroke();
        // windscreen + rear glass
        ctx.fillStyle = 'rgba(15,23,42,.78)';
        rr(-hw * 0.7, -hl * 0.55, hw * 1.4, hl * 0.42, hw * 0.2); ctx.fill();
        rr(-hw * 0.66, hl * 0.28, hw * 1.32, hl * 0.34, hw * 0.2); ctx.fill();
        // roof stripe
        if (opts.stripe) {
          ctx.fillStyle = 'rgba(255,255,255,.55)';
          rr(-hw * 0.14, -hl * 0.1, hw * 0.28, hl * 0.36, hw * 0.1); ctx.fill();
        }
        // truck cargo rib
        if (opts.truck) {
          ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = Math.max(1, 0.3 * sc);
          for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(-hw * 0.72, hl * 0.18 + k * hl * 0.2); ctx.lineTo(hw * 0.72, hl * 0.18 + k * hl * 0.2); ctx.stroke(); }
        }
        // lights: top = front
        ctx.fillStyle = opts.head ? '#fff7c2' : '#fef3c7';
        rr(-hw * 0.82, -hl + 0.6, hw * 0.42, Math.max(1.6, hl * 0.12), 1); ctx.fill();
        rr(hw * 0.4, -hl + 0.6, hw * 0.42, Math.max(1.6, hl * 0.12), 1); ctx.fill();
        ctx.fillStyle = '#ef4444';
        rr(-hw * 0.82, hl - 0.6 - Math.max(1.6, hl * 0.12), hw * 0.42, Math.max(1.6, hl * 0.12), 1); ctx.fill();
        rr(hw * 0.4, hl - 0.6 - Math.max(1.6, hl * 0.12), hw * 0.42, Math.max(1.6, hl * 0.12), 1); ctx.fill();
        ctx.restore();
      }

      function draw() {
        if (!W || !H) return;
        ctx.save();
        if (shake > 0) {
          const a = shake * 9 * sc;
          ctx.translate((api.rand() - 0.5) * a, (api.rand() - 0.5) * a);
        }
        // ground
        const gg = ctx.createLinearGradient(0, 0, 0, H);
        gg.addColorStop(0, '#0b2b26'); gg.addColorStop(0.55, '#11403a'); gg.addColorStop(1, '#0a211e');
        ctx.fillStyle = gg; ctx.fillRect(-20, -20, W + 40, H + 40);

        // road
        const rx = X(5), rw = X(95) - rx;
        const rg = ctx.createLinearGradient(rx, 0, rx + rw, 0);
        rg.addColorStop(0, '#161d29'); rg.addColorStop(0.5, '#232c3b'); rg.addColorStop(1, '#161d29');
        ctx.fillStyle = rg; ctx.fillRect(rx, 0, rw, H);

        // scrolling terrain + road marks (world-fixed)
        const scroll = d * ppm;
        const period = 12;   // metres per dash cycle
        const first = Math.floor((d - 8) / period);
        for (let k = first; k < first + 12; k++) {
          const rel = k * period + 4 - d;              // metres ahead of the car
          const y = Y(playerY - rel * ppm);
          if (y < -20 || y > H + 20) continue;
          // kerb ticks on both shoulders
          ctx.fillStyle = 'rgba(255,255,255,.28)';
          ctx.fillRect(rx, y, X(1.6) - rx, 2.4 * ppm * sc * 0.5);
          ctx.fillRect(X(95) - (X(1.6) - rx), y, X(1.6) - rx, 2.4 * ppm * sc * 0.5);
          // roadside posts
          ctx.fillStyle = 'rgba(253,224,71,.55)';
          const pw = 1.3 * sc, ph = 3.6 * ppm * sc * 0.5;
          rr(X(2.2), y - ph / 2, pw, ph, pw * 0.4); ctx.fill();
          rr(X(97.8) - pw, y - ph / 2, pw, ph, pw * 0.4); ctx.fill();
        }
        // grass speed bands
        const bperiod = 24;
        const bfirst = Math.floor((d - 10) / bperiod);
        for (let k = bfirst; k < bfirst + 7; k++) {
          const rel = k * bperiod - d;
          const y = Y(playerY - rel * ppm);
          ctx.fillStyle = 'rgba(255,255,255,.04)';
          ctx.fillRect(0, y, rx, 4 * ppm * sc); ctx.fillRect(rx + rw, y, W - (rx + rw), 4 * ppm * sc);
        }
        // lane dashes (three dividers)
        const dashLen = 4.6, gap = 7.4, cyc = dashLen + gap;
        const dfirst = Math.floor((d - 8) / cyc);
        ctx.fillStyle = 'rgba(255,255,255,.55)';
        for (const lx of [28, 50, 72]) {
          for (let k = dfirst; k < dfirst + 14; k++) {
            const rel = k * cyc - d;
            const y1 = playerY - (rel + dashLen) * ppm, y2 = playerY - rel * ppm;
            if (y2 * sc < -10 || y1 * sc > H + 10) continue;
            ctx.fillRect(X(lx) - 0.5 * sc, Y(y1), 1.0 * sc, (y2 - y1) * sc);
          }
        }
        // road edge lines
        ctx.fillStyle = 'rgba(255,255,255,.5)';
        ctx.fillRect(rx + 1.1 * sc, 0, 0.7 * sc, H);
        ctx.fillRect(rx + rw - 1.8 * sc, 0, 0.7 * sc, H);

        // traffic
        const vTop = -8, vBot = 52 + 10;
        for (const c of traffic) {
          const rel = c.at - d;
          if (rel < vTop || rel > vBot) continue;
          const hl = carHalfLen(c), hw = carHalfW(c);
          const y = Y(playerY - rel * ppm);
          drawCar(X(LANES[c.lane]), y, hw * sc, hl * ppm * sc, c.col, { truck: c.truck, dark: true });
        }

        // player car
        const py = Y(playerY);
        drawCar(X(px), py, CAR_HW * sc, CAR_HL * ppm * sc, COL[st.t], { dark: true, rot: Math.max(-0.22, Math.min(0.22, vx * 0.006)) });

        // speed streaks at the edges
        if (speed > 31 && phase === 'run') {
          const a = Math.min(0.35, (speed - 31) * 0.03);
          ctx.strokeStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
          ctx.lineWidth = 0.5 * sc;
          for (let i = 0; i < 7; i++) {
            const yy = ((glowT * 900 + i * 173) % (H + 60)) - 30;
            const sx = i % 2 ? X(7.5) : X(92.5);
            ctx.beginPath(); ctx.moveTo(sx, yy); ctx.lineTo(sx, yy + 9 * sc); ctx.stroke();
          }
        }

        // popup
        if (popup) {
          const p = popup;
          const s = p.t < 0.12 ? 0.6 + 0.4 * (p.t / 0.12) : 1;
          const fade = p.t > 0.7 ? Math.max(0, 1 - (p.t - 0.7) / 0.3) : 1;
          ctx.save();
          ctx.globalAlpha = fade;
          ctx.translate(W / 2, H * 0.40);
          ctx.scale(s, s);
          const fs = Math.round(9 * sc);
          ctx.font = '900 ' + fs + 'px -apple-system, system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineWidth = Math.max(5, fs * 0.22); ctx.lineJoin = 'round';
          ctx.strokeStyle = 'rgba(8,14,28,.9)';
          ctx.strokeText(p.text, 0, 0);
          ctx.fillStyle = p.text === "TIME'S UP!" ? '#7df9c6' : '#ff6b6b';
          ctx.fillText(p.text, 0, 0);
          ctx.font = '800 ' + Math.round(4.6 * sc) + 'px -apple-system, system-ui, sans-serif';
          ctx.lineWidth = Math.max(4, 4.6 * sc * 0.25);
          ctx.strokeText(p.sub, 0, 8.5 * sc);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(p.sub, 0, 8.5 * sc);
          ctx.restore();
          ctx.textBaseline = 'alphabetic';
        }

        // starting hint
        if (phase === 'run' && !isAiTurn() && d < 16) {
          ctx.save();
          ctx.globalAlpha = Math.min(1, (16 - d) / 6);
          ctx.font = '800 ' + Math.round(3.4 * sc) + 'px -apple-system, system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineWidth = Math.max(4, 3.4 * sc * 0.28); ctx.lineJoin = 'round';
          ctx.strokeStyle = 'rgba(8,14,28,.85)';
          ctx.strokeText('◀  DRAG TO STEER  ▶', W / 2, Y(playerY + 20));
          ctx.fillStyle = '#ffffff';
          ctx.fillText('◀  DRAG TO STEER  ▶', W / 2, Y(playerY + 20));
          ctx.restore();
          ctx.textBaseline = 'alphabetic';
        }

        // timer bar
        const frac = Math.max(0, tLeft / RUN_TIME);
        ctx.fillStyle = 'rgba(255,255,255,.14)';
        rr(X(8), Y(6), X(84) - X(8), 2.2 * sc, 1.1 * sc); ctx.fill();
        ctx.fillStyle = frac < 0.25 ? '#ff6b6b' : '#7df9c6';
        if (phase === 'run') { rr(X(8), Y(6), Math.max(2.4 * sc, (X(84) - X(8)) * frac), 2.2 * sc, 1.1 * sc); ctx.fill(); }
        ctx.restore();
      }

      /* ---------- loop ---------- */
      if (st.dn[0] && st.dn[1]) finish();
      else beginTurn();
      window.__lr = {
        st: st,
        get phase() { return phase; },
        get dist() { return d; },
        get px() { return px; },
        get tLeft() { return tLeft; },
        get liveM() { return liveM; },
        traffic: traffic, LANES: LANES, buildTraffic: buildTraffic,
        beginTurn: beginTurn, endRound: endRound,
        crash: doCrash, timeUp: timeUp,
        setDist(v) { d = v; }, setPx(v) { px = tx = v; }, setTime(v) { tLeft = v; },
        geom: () => ({ playerY: playerY, ppm: ppm, sc: sc, Hl: Hl })
      };

      api.loop(dt => {
        glowT += dt;
        if (shake > 0) shake = Math.max(0, shake - dt * 1.6);
        if (popup) popup.t += dt;
        if (phase === 'run') {
          tLeft = Math.max(0, tLeft - dt);
          speed = 24 + Math.min(19, d * 0.02);
          const step = Math.min(dt, 0.05);
          d += speed * step;
          const prevPx = px;
          px += (tx - px) * Math.min(1, 15 * step);
          vx = px - prevPx;
          liveM = Math.floor(d);
          if (Math.floor(d / 10) !== Math.floor((d - speed * step) / 10)) updHud();
          // collision
          for (const c of traffic) {
            const rel = c.at - d;
            if (rel > 8) break;
            if (Math.abs(rel) < carHalfLen(c) + CAR_HL - 0.5 && Math.abs(px - LANES[c.lane]) < carHalfW(c) + CAR_HW - 0.6) { doCrash(); break; }
          }
          if (phase === 'run' && tLeft <= 0) timeUp();
        }
        draw();
      });
    }
  };
})();
