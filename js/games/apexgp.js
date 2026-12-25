/* PlayDuel — Apex GP: pseudo-3D chase-cam championship racer. Three sprint races on three themed circuits — pass the rival pack, finish high for points, and out-score your rival to win. Vs the Computer, Pass & Play, or a link/QR challenge. */
(function () {
  'use strict';

  const SEGLEN = 200, ROADW = 2000, DRAW = 150, RUMBLE = 3;
  const FOV = 100, CAMH = 1000, CAMD = 1 / Math.tan((FOV / 2) * Math.PI / 180);
  const PLAYERZ = CAMH * CAMD;
  const MAXS = SEGLEN * 60;
  const ACC = MAXS / 2.3, BRK = MAXS * 1.1, DEC = MAXS * 0.35, OFFDEC = MAXS * 2.0, OFFLIM = MAXS * 0.22;
  const CENT = 0.8, CARW = 0.36;
  const RIVALS = 9, ROUNDS_N = 3;
  const POINTS = [10, 8, 6, 5, 4, 3, 2, 1, 0, 0];
  const CAR_COLS = ['#ef4444', '#22c55e', '#eab308', '#a855f7', '#06b6d4', '#f97316', '#ec4899', '#84cc16', '#f43f5e'];
  const SEAT_COLS = ['#ff8a3c', '#4da3ff'];
  const LANE = [-0.63, 0, 0.63];
  // [lane, pace band, grid slot] — pace bands run slowest (0) to ace (5). Slow cars start at the back.
  const GRID = [[0, 0, 0], [1, 2, 1], [2, 3, 2], [0, 0, 3], [1, 2, 4], [2, 3, 5], [0, 1, 6], [1, 5, 7], [2, 4, 8]];
  const SPR = {
    palm: { w: 0.5, h: 1.5 }, pine: { w: 0.34, h: 1.85 }, tower: { w: 0.32, h: 2.8 }, lamp: { w: 0.36, h: 1.5 },
    rock: { w: 0.36, h: 0.52 }, bush: { w: 0.34, h: 0.44 }, sign: { w: 1.2, h: 1.5 }
  };

  const ROUNDS = [
    {
      id: 'riviera', name: 'Riviera Sprint', scenery: ['palm', 'palm', 'palm', 'bush'],
      sky: ['#2ea8e6', '#7fd0f4', '#fef3c7'], fog: '214,238,250',
      grass: ['#3fa65a', '#389a53'], road: ['#6b7280', '#6e7583'], rumble: ['#f8fafc', '#e11d48'], lane: 'rgba(248,250,252,.92)',
      signs: ['APEX GP', 'SUN COAST', 'NITRO', 'V-MAX'],
      pace: [0.593, 0.635, 0.68, 0.703, 0.711, 0.73],
      sections: [[40, 60, 40, 0, 0], [30, 40, 30, 0.7, 0], [35, 50, 35, -1.1, 20], [40, 50, 40, 0, -20], [30, 55, 30, 3.0, 0], [30, 50, 30, -3.0, 0], [30, 40, 30, 0, 15], [20, 20, 20, 0, -15]]
    },
    {
      id: 'alpine', name: 'Alpine Pass', scenery: ['pine', 'pine', 'pine', 'rock'],
      sky: ['#1e1b4b', '#5b34b0', '#d2567a', '#fdba74'], fog: '236,170,150',
      grass: ['#2f6b4a', '#2a6043'], road: ['#5b6170', '#5e6474'], rumble: ['#fde68a', '#b91c1c'], lane: 'rgba(253,230,138,.9)',
      signs: ['APEX GP', 'ALPINE PASS', 'TURBO', 'GRIP'],
      pace: [0.575, 0.616, 0.659, 0.682, 0.69, 0.708],
      sections: [[30, 50, 30, 0, 0], [30, 40, 30, -0.8, 25], [25, 30, 25, 1.5, 0], [25, 50, 25, -3.0, 0], [30, 40, 30, 0, -25], [25, 50, 25, 3.0, 0], [25, 45, 25, -3.0, 10], [25, 35, 25, 0, -10], [25, 35, 25, 1.4, 0], [20, 20, 20, 0, 0]]
    },
    {
      id: 'neon', name: 'Neon Bay', scenery: ['tower', 'tower', 'lamp', 'lamp'],
      sky: ['#030712', '#0b1230', '#241a5c'], fog: '40,40,110',
      grass: ['#0a1028', '#0c1330'], road: ['#1c2340', '#1e2544'], rumble: ['#22d3ee', '#7c3aed'], lane: 'rgba(125,249,198,.8)',
      signs: ['APEX GP', 'NEON BAY', 'NITRO', 'DRIFT'],
      pace: [0.563, 0.604, 0.647, 0.668, 0.677, 0.695],
      sections: [[30, 50, 30, 0, 0], [30, 45, 30, 2.0, 0], [30, 45, 30, -2.0, 0], [30, 40, 30, 0, 18], [25, 45, 25, -3.1, 0], [25, 45, 25, 3.1, 0], [30, 40, 30, 0, -18], [25, 40, 25, 2.4, 0], [25, 40, 25, -2.4, 0], [25, 45, 25, 0, 0]]
    }
  ];

  function lerp(a, b, p) { return a + (b - a) * p; }
  function easeIn(a, b, p) { return a + (b - a) * p * p; }
  function easeInOut(a, b, p) { return a + (b - a) * (-Math.cos(p * Math.PI) / 2 + 0.5); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (f >= 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
    else { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
    return 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ')';
  }

  function freshState(seed) {
    return { sd: (seed >>> 0) || 1, p: [null, null], t: 0 };
  }

  function normState(s) {
    if (!s || typeof s.sd !== 'number' || !Array.isArray(s.p) || s.p.length !== 2) return null;
    const ok = v => v === null || (typeof v === 'number' && isFinite(v) && v >= 0 && v <= ROUNDS_N * POINTS[0]);
    if (!ok(s.p[0]) || !ok(s.p[1])) return null;
    return { sd: s.sd, p: [s.p[0], s.p[1]], t: s.t === 1 ? 1 : 0 };
  }

  /* ---------- track ---------- */
  function buildTrack(def) {
    const segments = [];
    let lastY = 0;
    function addSeg(curve, y) {
      const n = segments.length;
      segments.push({
        index: n,
        p1: { world: { y: lastY, z: n * SEGLEN }, camera: {}, screen: {} },
        p2: { world: { y: y, z: (n + 1) * SEGLEN }, camera: {}, screen: {} },
        curve: curve, sp: [], lit: Math.floor(n / RUMBLE) % 2 === 0, start: n < 1, clip: 0, vis: false
      });
      lastY = y;
    }
    function addRoad(enter, hold, leave, curve, hill) {
      const sy = lastY, ey = sy + hill * SEGLEN, total = enter + hold + leave;
      for (let n = 0; n < enter; n++) addSeg(easeIn(0, curve, n / enter), easeInOut(sy, ey, n / total));
      for (let n = 0; n < hold; n++) addSeg(curve, easeInOut(sy, ey, (enter + n) / total));
      for (let n = 0; n < leave; n++) addSeg(easeInOut(curve, 0, n / leave), easeInOut(sy, ey, (enter + hold + n) / total));
    }
    for (let i = 0; i < def.sections.length; i++) {
      const s = def.sections[i];
      addRoad(s[0], s[1], s[2], s[3], s[4]);
    }
    const N = segments.length, L = N * SEGLEN;
    const r = PD.rng(PD.hash('apx|' + def.id));
    let side = r() < 0.5 ? -1 : 1;
    for (let n = 12; n < N - 8; n += 5 + Math.floor(r() * 4)) {
      const kind = def.scenery[Math.floor(r() * def.scenery.length)];
      segments[n].sp.push({ k: kind, offset: side * (1.35 + r() * 0.9), seed: r(), ci: 0 });
      side = -side;
      if (r() < 0.4) {
        const k2 = def.scenery[Math.floor(r() * def.scenery.length)];
        segments[Math.min(N - 2, n + 1)].sp.push({ k: k2, offset: side * (1.5 + r() * 1.0), seed: r(), ci: 0 });
        side = -side;
      }
    }
    let si = 0;
    for (let n = 34; n < N - 12; n += 58 + Math.floor(r() * 22)) {
      segments[n].sp.push({ k: 'sign', offset: (si % 2 ? 1 : -1) * 1.72, seed: r(), ci: si });
      si++;
    }
    const sky = [];
    let sx = 0;
    while (sx < 1) {
      const bw = 0.045 + r() * 0.06, bh = 0.055 + r() * 0.13;
      sky.push({ x: sx, w: bw, h: bh, seed: r() });
      sx += bw + 0.004;
    }
    return { def: def, segments: segments, N: N, L: L, sky: sky };
  }

  const TC = {};
  function trackOf(i) { if (!TC[i]) TC[i] = buildTrack(ROUNDS[i]); return TC[i]; }

  function makeRivals(sd, rd) {
    const r = PD.rng(PD.hash('apx|' + sd + '|' + rd));
    const pace = ROUNDS[rd].pace;
    const out = [];
    for (let i = 0; i < RIVALS; i++) {
      const g = GRID[i];
      out.push({
        z: 1000 + g[2] * 440 + r() * 90,
        off0: LANE[g[0]] + (r() - 0.5) * 0.06,
        off: LANE[g[0]],
        spd: MAXS * pace[g[1]],
        col: CAR_COLS[g[2]],
        wf: 0.35 + r() * 0.5, wp: r() * 6.283, life: r() * 4, cool: 0, done: false
      });
    }
    return out;
  }

  function aiTarget(sd) {
    const r = PD.rng(PD.hash('apai|' + sd));
    let tot = 0;
    for (let i = 0; i < ROUNDS_N; i++) tot += POINTS[1 + Math.floor(r() * 4)];
    return tot;
  }

  window.PD_GAMES = window.PD_GAMES || {};
  window.PD_GAMES.apexgp = {
    id: 'apexgp',
    newState(seed) { return freshState(seed); },
    mount(stage, api) {
      const isAi = api.mode === 'ai';
      api.setStageBg('#050816');
      api.setScores(null);
      const st = isAi ? freshState(api.seed) : (normState(api.state) || freshState((api.state && api.state.sd) || api.seed));

      let W = 0, H = 0, hx = 0;
      let trk = null, L = 0, rivals = [];
      let phase = 'count', seat = st.t, round = 0, pts = 0, res = [], aiTotal = 0;
      let pos = 0, playerX = 0, speed = 0, steerV = 0, steerIn = 0, brakeIn = false;
      let countT = 0, countN = -1, goT = 0, shake = 0, lastPlace = 0, raceT = 0;
      const key = { l: false, r: false, b: false };
      let padK = null, ptrK = null, dragId = null;

      const cv = api.fitCanvas(onResize);
      const ctx = cv.ctx;

      const ui = document.createElement('div');
      ui.className = 'tc-ui';
      ui.innerHTML =
        '<div class="tc-hud"><span class="tc-chip ap-race"></span><span class="tc-chip ap-pos"></span><span class="tc-chip ap-pts"></span><span class="tc-chip tc-tgt" hidden></span></div>' +
        '<div class="tc-count"></div>' +
        '<div class="tc-ctrls hide"><div class="tc-pad"><button type="button" class="tc-btn" data-k="l" aria-label="Steer left">◀</button><button type="button" class="tc-btn" data-k="r" aria-label="Steer right">▶</button></div><button type="button" class="tc-btn tc-brake" data-k="b">BRAKE</button></div>';
      stage.appendChild(ui);
      const elRace = ui.querySelector('.ap-race'), elPos = ui.querySelector('.ap-pos'), elPts = ui.querySelector('.ap-pts'), elTgt = ui.querySelector('.tc-tgt');
      const elCount = ui.querySelector('.tc-count'), elCtrls = ui.querySelector('.tc-ctrls');

      const snap = () => ({ sd: st.sd, p: st.p.slice(), t: st.t });

      function onResize(w, h) { W = w; H = h; hx = Math.min(W, H * 1.15); }

      function targetPts() {
        if (isAi) return aiTotal > 0 ? aiTotal : null;
        const o = st.p[1 - seat];
        return o != null ? o : null;
      }

      function place() {
        let p = 1;
        for (let i = 0; i < rivals.length; i++) if (rivals[i].done || rivals[i].z > pos) p++;
        return p;
      }

      function updHud() {
        if (!trk) return;
        elRace.textContent = 'R' + (round + 1) + '/' + ROUNDS_N;
        const pl = place();
        lastPlace = pl;
        elPos.textContent = 'P' + pl + '/' + (RIVALS + 1);
        elPos.className = 'tc-chip ap-pos' + (pl <= 3 ? ' gold' : '');
        elPts.textContent = pts + ' PTS';
        elPts.className = 'tc-chip ap-pts' + (pts ? '' : ' zero');
        const tp = targetPts();
        if (tp != null) { elTgt.hidden = false; elTgt.textContent = (isAi ? 'RIVAL ' : 'TGT ') + tp + ' PTS'; }
        else elTgt.hidden = true;
      }

      function say(text, cls) { elCount.textContent = text; elCount.className = 'tc-count' + (cls ? ' ' + cls : '') + (text ? ' show' : ''); }

      /* ---------- input ---------- */
      function setInput() {
        const l = key.l || padK === 'l' || ptrK === 'l';
        const r = key.r || padK === 'r' || ptrK === 'r';
        steerIn = (r ? 1 : 0) - (l ? 1 : 0);
        brakeIn = !!(key.b || padK === 'b');
      }
      function resetInput() {
        key.l = key.r = key.b = false; padK = null; ptrK = null; dragId = null;
        const on = ui.querySelectorAll('.tc-btn.on');
        for (let i = 0; i < on.length; i++) on[i].classList.remove('on');
        setInput();
      }

      function steerAt(clientX) {
        const r = cv.canvas.getBoundingClientRect();
        return (clientX - r.left) < r.width / 2 ? 'l' : 'r';
      }
      function onDown(e) {
        if (phase !== 'race' && phase !== 'count') return;
        e.preventDefault();
        ptrK = steerAt(e.clientX); dragId = e.pointerId;
        try { cv.canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        setInput();
      }
      function onMove(e) {
        if (dragId == null || e.pointerId !== dragId || (phase !== 'race' && phase !== 'count')) return;
        ptrK = steerAt(e.clientX); setInput();
      }
      function onUp(e) {
        if (dragId == null || (e.pointerId != null && e.pointerId !== dragId)) return;
        dragId = null; ptrK = null; setInput();
      }
      cv.canvas.addEventListener('pointerdown', onDown);
      cv.canvas.addEventListener('pointermove', onMove);
      cv.canvas.addEventListener('pointerup', onUp);
      cv.canvas.addEventListener('pointercancel', onUp);

      function btnOf(e) { return e.target && e.target.closest ? e.target.closest('.tc-btn') : null; }
      function btnDown(e) {
        const b = btnOf(e); if (!b) return;
        e.preventDefault();
        padK = b.dataset.k; b.classList.add('on');
        try { b.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        setInput();
      }
      function btnUp(e) {
        const b = btnOf(e); if (!b) return;
        if (padK === b.dataset.k) padK = null;
        b.classList.remove('on');
        setInput();
      }
      elCtrls.addEventListener('pointerdown', btnDown);
      elCtrls.addEventListener('pointerup', btnUp);
      elCtrls.addEventListener('pointercancel', btnUp);

      function keyOf(e) {
        const kk = e.key;
        if (kk === 'ArrowLeft' || kk === 'a' || kk === 'A') return 'l';
        if (kk === 'ArrowRight' || kk === 'd' || kk === 'D') return 'r';
        if (kk === 'ArrowDown' || kk === 's' || kk === 'S' || kk === ' ') return 'b';
        return null;
      }
      function onKeyDown(e) {
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        const kk = keyOf(e);
        if (!kk || phase === 'over' || phase === 'wait') return;
        e.preventDefault();
        if (document.querySelector('.overlay:not([hidden])')) return;
        key[kk] = true; setInput();
      }
      function onKeyUp(e) { const kk = keyOf(e); if (kk) { key[kk] = false; setInput(); } }
      function onBlur() { resetInput(); }
      document.addEventListener('keydown', onKeyDown);
      document.addEventListener('keyup', onKeyUp);
      window.addEventListener('blur', onBlur);

      api.cleanup(function () {
        document.removeEventListener('keydown', onKeyDown);
        document.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', onBlur);
        if (ui.parentNode) ui.parentNode.removeChild(ui);
      });

      /* ---------- flow ---------- */
      function beginTurn() {
        seat = st.t;
        pts = 0; res = []; round = 0;
        aiTotal = isAi ? aiTarget(st.sd) : 0;
        api.setTurn(seat);
        startRound();
      }

      function startRound() {
        trk = trackOf(round); L = trk.L;
        rivals = makeRivals(st.sd, round);
        pos = 0; playerX = 0; speed = 0; steerV = 0; shake = 0; goT = 0; raceT = 0;
        resetInput();
        elCtrls.classList.remove('hide');
        say('', '');
        updateRivals(0);
        updHud();
        phase = 'count'; countT = 0; countN = -1;
        api.setStatus((api.mode === 'pass' ? api.names[seat] + ' — ' : '') + 'Race ' + (round + 1) + '/' + ROUNDS_N + ' · ' + trk.def.name + '. Hold ◀ ▶ to steer, BRAKE for the sharp bends, pass as many cars as you can.');
      }

      function finish() {
        phase = 'over';
        say('', '');
        elCtrls.classList.add('hide');
        const a = st.p[0], b = st.p[1];
        const w = (a == null || b == null) ? null : (a > b ? 0 : b > a ? 1 : null);
        api.gameOver({
          winner: w,
          detail: ROUNDS_N + ' races · ' + api.names[0] + ' ' + (a != null ? a + ' pts' : '—') + ' · ' + api.names[1] + ' ' + (b != null ? b + ' pts' : '—')
        });
      }

      async function endRun() {
        if (!api.alive || phase === 'over') return;
        st.p[seat] = pts;
        if (isAi) st.p[1] = aiTotal;
        if (isAi || (st.p[0] != null && st.p[1] != null)) { finish(); return; }
        phase = 'wait';
        st.t = 1 - seat;
        const r = await api.betweenTurns(snap(), st.t);
        if (!api.alive || phase === 'over') return;
        if (r === 'blocked') return;
        beginTurn();
      }

      function roundDone() {
        if (phase !== 'race') return;
        phase = 'done';
        pos = L;
        speed = 0; steerV = 0; resetInput();
        elCtrls.classList.add('hide');
        const pl = place();
        const got = POINTS[pl - 1] || 0;
        pts += got; res.push(pl);
        updHud();
        say('P' + pl + '  +' + got + ' PTS', pl <= 3 ? 'go small' : 'small warn');
        api.sfx(pl <= 3 ? 'win' : 'swish');
        api.haptic(24);
        const myRound = round;
        api.wait(1450).then(function (ok) {
          if (!ok || phase !== 'done' || round !== myRound) return;
          if (round < ROUNDS_N - 1) { round++; startRound(); }
          else endRun();
        });
      }

      /* ---------- physics ---------- */
      function updateRivals(dt) {
        for (let i = 0; i < rivals.length; i++) {
          const r = rivals[i];
          if (r.z < L) {
            r.z = Math.min(L, r.z + r.spd * dt);
            if (r.z >= L) r.done = true;
          }
          r.life += dt;
          r.off = r.off0 + Math.sin(r.life * r.wf + r.wp) * 0.1;
          if (r.cool > 0) r.cool -= dt;
        }
      }

      function substep(dt) {
        updateRivals(dt);
        if (phase !== 'race') return;
        const sp = speed / MAXS;
        const seg = trk.segments[Math.min(trk.N - 1, Math.floor(pos / SEGLEN))];
        steerV += (steerIn - steerV) * Math.min(1, 12 * dt);
        const dx = dt * 2 * sp;
        playerX += dx * steerV;
        playerX -= dx * sp * seg.curve * CENT;
        if (brakeIn) speed = Math.max(0, speed - BRK * dt);
        else if (speed < MAXS) speed = Math.min(MAXS, speed + ACC * dt);
        else speed = Math.max(MAXS, speed - DEC * dt);
        if (Math.abs(playerX) > 1) {
          if (speed > OFFLIM) speed = Math.max(OFFLIM, speed - OFFDEC * dt);
          shake = Math.max(shake, 0.16);
        }
        playerX = clamp(playerX, -2.1, 2.1);
        pos += speed * dt;
        for (let i = 0; i < rivals.length; i++) {
          const r = rivals[i];
          const rel = r.z - pos;
          if (r.cool <= 0 && rel > -160 && rel < 300 && Math.abs(r.off - playerX) < 0.34) {
            r.cool = 0.75;
            speed = Math.min(speed, MAXS * 0.45);
            playerX += (playerX < r.off ? -1 : 1) * 0.2;
            shake = 0.6;
            api.sfx('thud'); api.haptic(16);
          }
        }
        if (pos >= L) { pos = L; roundDone(); }
      }

      /* ---------- drawing ---------- */
      function project(p, camX, camY, camZ, zoff) {
        const c = p.camera, s = p.screen;
        c.x = -camX; c.y = p.world.y - camY; c.z = p.world.z + (zoff || 0) - camZ;
        s.scale = CAMD / c.z;
        s.x = W / 2 + s.scale * c.x * hx / 2;
        s.y = H / 2 - s.scale * c.y * H / 2;
        s.w = s.scale * ROADW * hx / 2;
      }

      function poly(x1, y1, x2, y2, x3, y3, x4, y4, col) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
        ctx.closePath(); ctx.fill();
      }

      function cloud(x, y, r) {
        ctx.beginPath();
        ctx.arc(x - r * 1.1, y + r * 0.15, r * 0.72, 0, 6.2832);
        ctx.arc(x, y - r * 0.2, r * 0.95, 0, 6.2832);
        ctx.arc(x + r * 1.15, y + r * 0.2, r * 0.66, 0, 6.2832);
        ctx.arc(x, y + r * 0.32, r * 1.2, 0, 6.2832);
        ctx.fill();
      }

      function glow(x, y, r, col) {
        const g = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 2.1);
        g.addColorStop(0, col + ',.8)'); g.addColorStop(1, col + ',0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, r * 2.1, 0, 6.2832); ctx.fill();
      }

      function ridge(pts, col, base) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(-2, base);
        for (let i = 0; i < pts.length; i++) ctx.lineTo(pts[i][0] * W, base - pts[i][1] * H);
        ctx.lineTo(W + 2, base);
        ctx.closePath(); ctx.fill();
      }

      function snow(pts, col, base) {
        ctx.fillStyle = col;
        for (let i = 1; i < pts.length - 1; i++) {
          if (pts[i][1] <= pts[i - 1][1] || pts[i][1] <= pts[i + 1][1]) continue;
          const px = pts[i][0] * W, py = base - pts[i][1] * H, ww = W * 0.05, hh = (pts[i][1] - Math.max(pts[i - 1][1], pts[i + 1][1])) * H * 0.72;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + ww, py + hh);
          ctx.lineTo(px + ww * 0.3, py + hh * 0.72);
          ctx.lineTo(px, py + hh);
          ctx.lineTo(px - ww * 0.3, py + hh * 0.72);
          ctx.lineTo(px - ww, py + hh);
          ctx.closePath(); ctx.fill();
        }
      }

      function drawSky(d) {
        const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
        for (let i = 0; i < d.sky.length; i++) g.addColorStop(i / (d.sky.length - 1), d.sky[i]);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }

      function drawBackdrop(d) {
        const hor = H / 2;
        if (d.id === 'riviera') {
          ctx.fillStyle = 'rgba(255,255,255,.7)';
          cloud(W * 0.2, hor - H * 0.3, H * 0.032);
          cloud(W * 0.58, hor - H * 0.24, H * 0.024);
          cloud(W * 0.9, hor - H * 0.31, H * 0.028);
          glow(W * 0.72, hor - H * 0.165, H * 0.05, 'rgba(255,247,194');
          ctx.fillStyle = '#fffbe6';
          ctx.beginPath(); ctx.arc(W * 0.72, hor - H * 0.165, H * 0.05, 0, 6.2832); ctx.fill();
          ctx.fillStyle = '#5aa6b0';
          ctx.beginPath(); ctx.ellipse(W * 0.14, hor + 2, W * 0.32, H * 0.07, 0, Math.PI, 0); ctx.fill();
          ctx.beginPath(); ctx.ellipse(W * 0.92, hor + 2, W * 0.3, H * 0.055, 0, Math.PI, 0); ctx.fill();
          ridge([[0, 0.015], [0.07, 0.05], [0.14, 0.028], [0.21, 0.06], [0.3, 0.035], [0.38, 0.05], [0.46, 0.025], [0.54, 0.045], [0.63, 0.022], [0.72, 0.05], [0.8, 0.03], [0.88, 0.052], [0.95, 0.03], [1, 0.045]], '#3d8896', hor);
          ctx.fillStyle = '#2c7a89'; ctx.fillRect(0, hor - 1, W, H * 0.02);
        } else if (d.id === 'alpine') {
          glow(W * 0.5, hor - H * 0.01, H * 0.095, 'rgba(253,186,116');
          ctx.fillStyle = '#fdba74';
          ctx.beginPath(); ctx.arc(W * 0.5, hor - H * 0.01, H * 0.095, 0, 6.2832); ctx.fill();
          const far = [[0, 0.10], [0.07, 0.17], [0.14, 0.10], [0.22, 0.20], [0.30, 0.12], [0.40, 0.215], [0.50, 0.125], [0.58, 0.19], [0.68, 0.10], [0.77, 0.17], [0.86, 0.11], [0.94, 0.155], [1, 0.09]];
          ridge(far, '#4b3d8a', hor);
          snow(far, '#d8b4fe', hor);
          const near = [[0, 0.05], [0.08, 0.095], [0.17, 0.04], [0.27, 0.10], [0.36, 0.035], [0.47, 0.085], [0.58, 0.04], [0.70, 0.10], [0.80, 0.05], [0.90, 0.085], [1, 0.04]];
          ridge(near, '#2c2263', hor);
          snow(near, '#a78bfa', hor);
        } else {
          ctx.fillStyle = 'rgba(226,232,240,.16)';
          ctx.beginPath(); ctx.arc(W * 0.2, hor - H * 0.2, H * 0.075, 0, 6.2832); ctx.fill();
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath(); ctx.arc(W * 0.2, hor - H * 0.2, H * 0.045, 0, 6.2832); ctx.fill();
          for (let i = 0; i < trk.sky.length; i++) {
            const b = trk.sky[i], bx = b.x * W, bw = b.w * W, bh = b.h * H, top = hor - bh;
            ctx.fillStyle = b.seed > 0.5 ? '#0a1029' : '#060a1a';
            ctx.fillRect(bx, top, bw, bh + 2);
            const cols = Math.max(2, Math.floor(bw / 7)), rows = Math.max(2, Math.floor(bh / 8));
            ctx.fillStyle = b.seed > 0.5 ? 'rgba(34,211,238,.85)' : 'rgba(253,224,71,.8)';
            const cw = bw / cols, ch = bh / rows;
            for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
              if ((r * 5 + c * 3 + Math.floor(b.seed * 89)) % 7 < 2) ctx.fillRect(bx + (c + 0.3) * cw, top + (r + 0.35) * ch, Math.max(1, cw * 0.42), Math.max(1, ch * 0.4));
            }
            ctx.fillStyle = b.seed > 0.5 ? '#a855f7' : '#22d3ee';
            ctx.fillRect(bx, top, bw, Math.max(1, H * 0.006));
          }
        }
      }

      function segDraw(s) {
        const p1 = s.p1.screen, p2 = s.p2.screen, d = trk.def;
        const x1 = p1.x, y1 = p1.y + 1.2, w1 = p1.w, x2 = p2.x, y2 = p2.y, w2 = p2.w;
        const r1 = w1 / 5, r2 = w2 / 5;
        ctx.fillStyle = s.lit ? d.grass[0] : d.grass[1];
        ctx.fillRect(0, y2, W, Math.max(1, p1.y - y2 + 1));
        const rc = s.lit ? d.rumble[0] : d.rumble[1];
        poly(x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, rc);
        poly(x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, rc);
        poly(x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, s.lit ? d.road[0] : d.road[1]);
        if (s.lit) {
          const lw1 = Math.max(0.6, w1 / 46), lw2 = Math.max(0.6, w2 / 46);
          const a = (w1 * 2) / 3, b = (w2 * 2) / 3;
          poly(x1 - a - lw1, y1, x1 - a + lw1, y1, x2 - b + lw2, y2, x2 - b - lw2, y2, d.lane);
          poly(x1 + a - lw1, y1, x1 + a + lw1, y1, x2 + b + lw2, y2, x2 + b - lw2, y2, d.lane);
        }
        if (s.start) {
          const cols = 10, rows = 2;
          for (let rr = 0; rr < rows; rr++) {
            const f0 = rr / rows, f1 = (rr + 1) / rows;
            const yA = lerp(y1, p2.y, f0), yB = lerp(y1, p2.y, f1), xa = lerp(x1, x2, f0), xb = lerp(x1, x2, f1), wa = lerp(w1, w2, f0), wb = lerp(w1, w2, f1);
            for (let c = 0; c < cols; c++) {
              const u0 = -1 + 2 * c / cols, u1 = -1 + 2 * (c + 1) / cols;
              poly(xa + wa * u0, yA, xa + wa * u1, yA, xb + wb * u1, yB, xb + wb * u0, yB, (rr + c) % 2 ? '#0b1220' : '#f8fafc');
            }
          }
        }
      }

      function drawKind(sp, x, y, u, d) {
        const k = sp.k;
        if (k === 'palm') {
          const h = u * 1.4, tw = Math.max(1, u * 0.055);
          ctx.strokeStyle = '#7a5230'; ctx.lineWidth = tw; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + u * 0.09, y - h * 0.5, x + u * 0.03, y - h * 0.82); ctx.stroke();
          const tx = x + u * 0.03, ty = y - h * 0.82, fr = Math.max(2.5, u * 0.44);
          for (let i = 0; i < 5; i++) {
            const a = -Math.PI * 0.5 + (i - 2) * 0.6;
            ctx.fillStyle = i % 2 ? '#1f8a55' : '#27a366';
            ctx.beginPath(); ctx.ellipse(tx + Math.cos(a) * fr * 0.52, ty + Math.sin(a) * fr * 0.4, fr * 0.5, fr * 0.13, a, 0, 6.2832); ctx.fill();
          }
          ctx.fillStyle = '#1a6e44'; ctx.beginPath(); ctx.arc(tx, ty + fr * 0.04, fr * 0.15, 0, 6.2832); ctx.fill();
        } else if (k === 'pine') {
          const h = u * (1.15 + sp.seed * 0.55), tw = Math.max(1, u * 0.07), w = u * 0.56;
          ctx.fillStyle = '#4a2f18'; ctx.fillRect(x - tw / 2, y - h * 0.2, tw, h * 0.2);
          for (let i = 0; i < 3; i++) {
            const by = y - h * (0.17 + i * 0.25), ww = w * (1 - i * 0.24);
            ctx.fillStyle = i === 1 ? '#1b6b3a' : '#14532d';
            ctx.beginPath(); ctx.moveTo(x, by - h * 0.44); ctx.lineTo(x + ww / 2, by); ctx.lineTo(x - ww / 2, by); ctx.closePath(); ctx.fill();
          }
          if (sp.seed > 0.35) {
            const tp = y - h * 1.11;
            ctx.fillStyle = 'rgba(241,245,249,.92)';
            ctx.beginPath(); ctx.moveTo(x, tp); ctx.lineTo(x + w * 0.13, tp + h * 0.14); ctx.lineTo(x + w * 0.045, tp + h * 0.105); ctx.lineTo(x, tp + h * 0.16); ctx.lineTo(x - w * 0.045, tp + h * 0.105); ctx.lineTo(x - w * 0.13, tp + h * 0.14); ctx.closePath(); ctx.fill();
          }
        } else if (k === 'tower') {
          const h = u * (1.4 + sp.seed * 1.3), w = u * 0.56;
          ctx.fillStyle = sp.seed > 0.5 ? '#0a1024' : '#070b1c';
          ctx.fillRect(x - w / 2, y - h, w, h);
          const cols = 3, rows = Math.max(3, Math.floor(h / Math.max(1, u * 0.24))), cw = w / cols, ch = h / rows;
          ctx.fillStyle = sp.seed > 0.5 ? 'rgba(34,211,238,.9)' : 'rgba(253,224,71,.9)';
          for (let r = 1; r < rows; r++) for (let c = 0; c < cols; c++) {
            if ((r * 7 + c * 3 + Math.floor(sp.seed * 97)) % 5 < 2) ctx.fillRect(x - w / 2 + c * cw + cw * 0.26, y - h + r * ch + ch * 0.22, cw * 0.48, ch * 0.44);
          }
          ctx.fillStyle = sp.seed > 0.5 ? '#a855f7' : '#22d3ee';
          ctx.fillRect(x - w / 2, y - h, w, Math.max(1, u * 0.045));
        } else if (k === 'lamp') {
          const h = u * 1.15, dir = sp.offset < 0 ? 1 : -1;
          ctx.strokeStyle = '#3b475c'; ctx.lineWidth = Math.max(1, u * 0.05); ctx.lineCap = 'butt';
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.lineTo(x + dir * u * 0.22, y - h - u * 0.04); ctx.stroke();
          ctx.fillStyle = 'rgba(253,224,71,.15)';
          ctx.beginPath(); ctx.arc(x + dir * u * 0.25, y - h, u * 0.3, 0, 6.2832); ctx.fill();
          ctx.fillStyle = 'rgba(253,224,71,.95)';
          ctx.beginPath(); ctx.ellipse(x + dir * u * 0.25, y - h - u * 0.03, Math.max(1, u * 0.09), Math.max(0.8, u * 0.04), 0, 0, 6.2832); ctx.fill();
        } else if (k === 'rock') {
          const r = Math.max(1.5, u * (0.2 + sp.seed * 0.14));
          ctx.fillStyle = '#64748b';
          ctx.beginPath(); ctx.moveTo(x - r * 1.1, y); ctx.lineTo(x - r * 0.7, y - r * 0.9); ctx.lineTo(x - r * 0.1, y - r * 1.25); ctx.lineTo(x + r * 0.6, y - r * 0.95); ctx.lineTo(x + r * 1.15, y); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#94a3b8';
          ctx.beginPath(); ctx.moveTo(x - r * 0.7, y - r * 0.9); ctx.lineTo(x - r * 0.1, y - r * 1.25); ctx.lineTo(x + r * 0.1, y - r * 0.6); ctx.lineTo(x - r * 0.5, y - r * 0.5); ctx.closePath(); ctx.fill();
        } else if (k === 'bush') {
          const r = Math.max(1.5, u * (0.14 + sp.seed * 0.06));
          ctx.fillStyle = '#1c7a45';
          ctx.beginPath(); ctx.arc(x - r, y - r * 0.6, r * 0.85, 0, 6.2832); ctx.arc(x + r, y - r * 0.6, r * 0.85, 0, 6.2832); ctx.arc(x, y - r * 1.0, r, 0, 6.2832); ctx.fill();
          ctx.fillStyle = '#2ea060';
          ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 1.25, r * 0.5, 0, 6.2832); ctx.fill();
        } else if (k === 'sign') {
          const w = u * 1.15, bh = u * 0.5, ph = u * 0.6, lw = Math.max(1, u * 0.07);
          ctx.fillStyle = '#475569';
          ctx.fillRect(x - w * 0.32, y - ph, lw, ph); ctx.fillRect(x + w * 0.32 - lw, y - ph, lw, ph);
          ctx.fillStyle = sp.ci % 2 ? '#fde047' : '#f8fafc';
          ctx.fillRect(x - w / 2, y - ph - bh, w, bh);
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(x - w / 2, y - ph - bh, w, Math.max(1, u * 0.05));
          ctx.fillRect(x - w / 2, y - ph - u * 0.05, w, Math.max(1, u * 0.05));
          const fs = Math.min(u * 0.27, bh * 0.62);
          if (fs >= 4.5 && w > 10) {
            ctx.font = '900 ' + fs.toFixed(1) + 'px -apple-system, system-ui, sans-serif';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(d.signs[sp.ci % d.signs.length], x, y - ph - bh * 0.47);
          }
        }
      }

      function drawSprite(sp, s, d) {
        const p = s.p1.screen, u = p.w, spec = SPR[sp.k];
        if (u * spec.w < 0.9) return;
        const x = p.x + u * sp.offset, y = p.y;
        const reach = u * Math.max(spec.w, spec.h);
        if (y - reach > s.clip || x + reach < -8 || x - reach > W + 8) return;
        if (y <= s.clip + 0.5) drawKind(sp, x, y, u, d);
        else {
          ctx.save();
          ctx.beginPath(); ctx.rect(0, 0, W, Math.max(0, s.clip)); ctx.clip();
          drawKind(sp, x, y, u, d);
          ctx.restore();
        }
      }

      function drawCar(cx, base, w, col, o) {
        o = o || {};
        const h = w * 0.62, x0 = cx - w / 2;
        ctx.fillStyle = 'rgba(0,0,0,.38)';
        ctx.beginPath(); ctx.ellipse(cx, base - h * 0.02, w * 0.54, h * 0.11, 0, 0, 6.2832); ctx.fill();
        ctx.fillStyle = '#0b0f1a';
        ctx.fillRect(x0 - w * 0.02, base - h * 0.3, w * 0.17, h * 0.3);
        ctx.fillRect(x0 + w * 0.85, base - h * 0.3, w * 0.17, h * 0.3);
        const g = ctx.createLinearGradient(0, base - h, 0, base);
        g.addColorStop(0, shade(col, 0.24)); g.addColorStop(0.45, col); g.addColorStop(1, shade(col, -0.42));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x0 + w * 0.04, base);
        ctx.lineTo(x0 + w * 0.04, base - h * 0.4);
        ctx.lineTo(x0 + w * 0.17, base - h * 0.56);
        ctx.lineTo(x0 + w * 0.23, base - h * 0.95);
        ctx.lineTo(x0 + w * 0.77, base - h * 0.95);
        ctx.lineTo(x0 + w * 0.83, base - h * 0.56);
        ctx.lineTo(x0 + w * 0.96, base - h * 0.4);
        ctx.lineTo(x0 + w * 0.96, base);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(8,13,28,.86)';
        ctx.beginPath();
        ctx.moveTo(x0 + w * 0.27, base - h * 0.9);
        ctx.lineTo(x0 + w * 0.73, base - h * 0.9);
        ctx.lineTo(x0 + w * 0.78, base - h * 0.62);
        ctx.lineTo(x0 + w * 0.22, base - h * 0.62);
        ctx.closePath(); ctx.fill();
        if (o.stripe) {
          ctx.fillStyle = 'rgba(255,255,255,.8)';
          ctx.fillRect(cx - w * 0.13, base - h * 0.6, w * 0.07, h * 0.5);
          ctx.fillRect(cx + w * 0.06, base - h * 0.6, w * 0.07, h * 0.5);
        }
        ctx.fillStyle = shade(col, -0.55);
        ctx.fillRect(x0 + w * 0.06, base - h * 0.62, w * 0.88, h * 0.075);
        if (o.brake) {
          ctx.fillStyle = 'rgba(255,80,80,.28)';
          ctx.fillRect(x0 - w * 0.02, base - h * 0.5, w * 0.44, h * 0.28);
          ctx.fillRect(x0 + w * 0.58, base - h * 0.5, w * 0.44, h * 0.28);
        }
        ctx.fillStyle = o.brake ? '#ff3b3b' : '#b91c1c';
        ctx.fillRect(x0 + w * 0.1, base - h * 0.4, w * 0.2, h * 0.09);
        ctx.fillRect(x0 + w * 0.7, base - h * 0.4, w * 0.2, h * 0.09);
        ctx.fillStyle = 'rgba(8,12,24,.85)';
        ctx.fillRect(cx - w * 0.17, base - h * 0.3, w * 0.34, h * 0.16);
        if (o.stripe) {
          ctx.fillStyle = 'rgba(255,255,255,.55)';
          ctx.fillRect(x0 + w * 0.06, base - h * 0.62, w * 0.88, Math.max(1, h * 0.018));
        }
      }

      function draw(now) {
        if (!W || !H) return;
        const d = trk.def;
        drawSky(d);
        drawBackdrop(d);

        const baseIdx = Math.floor(Math.min(pos, L - 1) / SEGLEN), base = trk.segments[baseIdx];
        const basePct = (Math.min(pos, L - 1) - baseIdx * SEGLEN) / SEGLEN;
        const camY = lerp(base.p1.world.y, base.p2.world.y, basePct) + CAMH;
        const camZ = pos - PLAYERZ;
        let maxy = H, x = 0, dx = -(base.curve * basePct);
        for (let n = 0; n < DRAW; n++) {
          const raw = baseIdx + n, s = trk.segments[raw % trk.N], zo = raw >= trk.N ? L : 0;
          s.clip = maxy; s.vis = false;
          project(s.p1, playerX * ROADW - x, camY, camZ, zo);
          x += dx; dx += s.curve;
          project(s.p2, playerX * ROADW - x, camY, camZ, zo);
          if (s.p1.camera.z <= CAMD || s.p2.screen.y >= s.p1.screen.y || s.p2.screen.y >= maxy) continue;
          s.vis = true;
          segDraw(s);
          maxy = s.p2.screen.y;
        }
        // rivals: find their segment on the way
        for (let i = 0; i < rivals.length; i++) {
          const r = rivals[i], rel = r.z - pos;
          r.vi = -1;
          if (rel > 0 && rel < DRAW * SEGLEN) {
            const idx = Math.floor(r.z / SEGLEN) % trk.N, k = (idx - baseIdx + trk.N) % trk.N;
            if (k > 0 && k < DRAW) { r.vi = idx; r.vp = (r.z - Math.floor(r.z / SEGLEN) * SEGLEN) / SEGLEN; }
          }
        }
        for (let n = DRAW - 1; n >= 1; n--) {
          const s = trk.segments[(baseIdx + n) % trk.N];
          if (s.p1.camera.z <= CAMD || s.p1.screen.w <= 0) continue;
          for (let i = 0; i < s.sp.length; i++) drawSprite(s.sp[i], s, d);
          for (let i = 0; i < rivals.length; i++) {
            const r = rivals[i];
            if (r.vi !== s.index) continue;
            const a = s.p1.screen, b = s.p2.screen, pct = r.vp;
            const u = lerp(a.w, b.w, pct), cw = u * CARW;
            if (cw < 1.5) continue;
            drawCar(lerp(a.x, b.x, pct) + u * r.off, lerp(a.y, b.y, pct), cw, r.col, null);
          }
        }
        // distance haze
        const hor = H / 2;
        const fg = ctx.createLinearGradient(0, hor - H * 0.02, 0, hor + H * 0.3);
        fg.addColorStop(0, 'rgba(' + d.fog + ',0)');
        fg.addColorStop(0.34, 'rgba(' + d.fog + ',.62)');
        fg.addColorStop(1, 'rgba(' + d.fog + ',0)');
        ctx.fillStyle = fg;
        ctx.fillRect(0, hor - H * 0.02, W, H * 0.33);

        // player car
        const pw = Math.min(W * 0.3, H * 0.36);
        const offroad = Math.abs(playerX) > 1 && phase === 'race';
        const bob = Math.sin(now / 60) * pw * 0.006 + (offroad ? Math.sin(now / 17) * pw * 0.012 : 0) + (shake > 0 ? (api.rand() - 0.5) * shake * 8 : 0);
        const lean = steerV * pw * 0.12 + (shake > 0 ? (api.rand() - 0.5) * shake * 5 : 0);
        drawCar(W / 2 + lean, H - (H > 430 ? 78 : 56) + bob, pw, SEAT_COLS[seat], { stripe: true, brake: brakeIn && phase === 'race' });
      }

      /* ---------- loop ---------- */
      api.loop(function (dt, now) {
        if (shake > 0) shake = Math.max(0, shake - dt * 2.4);
        if (phase === 'count') {
          countT += dt;
          const n = Math.min(3, Math.floor(countT / 0.62));
          if (n !== countN) { countN = n; if (n < 3) { say(String(3 - n), ''); api.sfx('tick'); } }
          if (countT >= 1.86) { phase = 'race'; goT = 0.85; say('GO!', 'go'); api.sfx('pop'); api.haptic(12); }
        } else if (phase === 'race') {
          raceT += dt;
          let left = dt;
          while (left > 1e-4) { const s = Math.min(left, 0.02); substep(s); left -= s; }
          if (phase === 'race') { const pl = place(); if (pl !== lastPlace) updHud(); }
        }
        if (goT > 0) { goT -= dt; if (goT <= 0 && phase === 'race') say('', ''); }
        draw(now);
      });

      window.__ap = {
        st: st, ROUNDS: ROUNDS, POINTS: POINTS, RIVALS: RIVALS, MAXS: MAXS, SEGLEN: SEGLEN, GRID: GRID,
        get phase() { return phase; }, get round() { return round; }, get pts() { return pts; },
        get res() { return res.slice(); }, get pos() { return pos; }, get speed() { return speed; },
        get playerX() { return playerX; }, get L() { return L; }, get trk() { return trk; },
        get rivals() { return rivals; }, get aiTotal() { return aiTotal; }, get seat() { return seat; }, get raceT() { return raceT; },
        get place() { return place(); },
        setSteer: function (v) { steerIn = v; }, setBrake: function (b) { brakeIn = !!b; },
        skipCount: function () { if (phase === 'count') countT = 1.9; },
        setPos: function (v) { pos = clamp(v, 0, L); },
        setSpeed: function (v) { speed = v; },
        finishNow: function () { if (phase === 'race' && trk) { pos = L; roundDone(); } }
      };

      beginTurn();
    }
  };
})();
