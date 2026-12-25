/* PlayDuel — Turbo Circuit: top-down circuit racer. Pick one of four circuits and race a 2–3 lap time trial — against the Computer, Pass & Play on one phone, or a link/QR challenge. Fastest time wins. */
(function () {
  'use strict';

  const RW = 42;                  // road half-width (world units)
  const VMAX = 270, ACC = 300, BRAKE = 470, TURN = 2.45;
  const OFF_VMAX = 92, OFF_DEC = 380;
  const CAR_L = 31, CAR_W = 16;
  const PER = 14;                 // Catmull-Rom samples per control point
  const COLS = ['#ff8a3c', '#4da3ff'];
  const RIVAL_COL = '#c084fc';

  const TRACKS = [
    {
      id: 'harbor', name: 'Harbor Loop', laps: 2, diff: 'Easy',
      kerbA: '#f1f5f9', kerbB: '#e11d48', road: '#2f3a4c', dash: 'rgba(248,250,252,.5)',
      bg: ['#072a3a', '#0b3a4d', '#051d29'], decor: '#12495c',
      ctrl: [[296, 102], [454, 114], [510, 344], [510, 560], [428, 734], [296, 802], [164, 735], [82, 560], [82, 344], [164, 169]]
    },
    {
      id: 'speedway', name: 'Sunset Speedway', laps: 2, diff: 'Easy',
      kerbA: '#fde68a', kerbB: '#dc2626', road: '#3b3540', dash: 'rgba(253,230,138,.55)',
      bg: ['#3b123f', '#7c2340', '#c2410c'], decor: '#4a1b40',
      ctrl: [[115, 250], [165, 140], [300, 100], [435, 140], [490, 250], [495, 450], [490, 650], [435, 760], [300, 800], [165, 760], [110, 650], [105, 450]]
    },
    {
      id: 'canyon', name: 'Canyon Circuit', laps: 2, diff: 'Medium',
      kerbA: '#fef3c7', kerbB: '#b91c1c', road: '#473c44', dash: 'rgba(254,243,199,.5)',
      bg: ['#451a03', '#7c2d12', '#9a3412'], decor: '#6b2c12',
      ctrl: [[296, 92], [418, 149], [450, 340], [519, 503], [466, 688], [359, 797], [238, 769], [126, 688], [73, 503], [131, 331], [174, 149]]
    },
    {
      id: 'night', name: 'Night Grid', laps: 3, diff: 'Hard',
      kerbA: '#22d3ee', kerbB: '#7c3aed', road: '#1b2340', dash: 'rgba(34,211,238,.65)',
      bg: ['#04061a', '#0a1030', '#121b4d'], decor: '#0e1745',
      ctrl: [[296, 102], [418, 158], [501, 307], [519, 502], [441, 648], [359, 788], [233, 788], [102, 713], [73, 502], [91, 307], [174, 158]]
    }
  ];

  function fmt(ms) { return (ms / 1000).toFixed(2); }

  function freshState(seed) {
    const sd = (seed >>> 0) || 1;
    const r = PD.rng(PD.hash('tc|' + sd));
    return { sd: sd, tr: Math.floor(r() * TRACKS.length) % TRACKS.length, r: [null, null], t: 0 };
  }

  function normState(s) {
    if (!s || typeof s.sd !== 'number' || !Array.isArray(s.r) || s.r.length !== 2) return null;
    const ok = v => v === null || (typeof v === 'number' && isFinite(v) && v > 0 && v < 36000000);
    if (!ok(s.r[0]) || !ok(s.r[1])) return null;
    const tr = (typeof s.tr === 'number' && s.tr >= 0 && s.tr < TRACKS.length) ? Math.floor(s.tr) : 0;
    return { sd: s.sd, tr: tr, r: [s.r[0], s.r[1]], t: s.t === 1 ? 1 : 0 };
  }

  /* ---------- geometry ---------- */
  function catmull(ctrl) {
    const n = ctrl.length, out = [];
    for (let i = 0; i < n; i++) {
      const p0 = ctrl[(i - 1 + n) % n], p1 = ctrl[i], p2 = ctrl[(i + 1) % n], p3 = ctrl[(i + 2) % n];
      for (let j = 0; j < PER; j++) {
        const t = j / PER, t2 = t * t, t3 = t2 * t;
        out.push({
          x: 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          y: 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
        });
      }
    }
    return out;
  }

  function buildTrack(def) {
    const pts = catmull(def.ctrl), n = pts.length, seg = [], cum = [0];
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      seg.push(Math.hypot(b.x - a.x, b.y - a.y));
      cum.push(cum[i] + seg[i]);
      if (a.x < x0) x0 = a.x; if (a.x > x1) x1 = a.x;
      if (a.y < y0) y0 = a.y; if (a.y > y1) y1 = a.y;
    }
    const L = cum[n];
    // scenic blobs, kept clear of the road
    const blobs = [];
    const r = PD.rng(PD.hash('tcd|' + def.id));
    for (let k = 0; k < 46; k++) {
      const bx = x0 - 50 + r() * (x1 - x0 + 100), by = y0 - 50 + r() * (y1 - y0 + 100), rad = 8 + r() * 20;
      let ok = true;
      for (let i = 0; i < n; i += 3) { if (Math.hypot(pts[i].x - bx, pts[i].y - by) < RW + 20 + rad) { ok = false; break; } }
      if (ok) blobs.push({ x: bx, y: by, r: rad });
    }
    let d = '';
    for (let i = 0; i < n; i += 2) d += (i ? 'L' : 'M') + pts[i].x.toFixed(0) + ' ' + pts[i].y.toFixed(0);
    const vb = [Math.round(x0 - RW - 6), Math.round(y0 - RW - 6), Math.round(x1 - x0 + RW * 2 + 12), Math.round(y1 - y0 + RW * 2 + 12)];
    return { def: def, pts: pts, n: n, seg: seg, cum: cum, L: L, bbox: [x0, y0, x1, y1], blobs: blobs, svg: d + 'Z', vb: vb.join(' '), path: null };
  }

  const TC = {};
  function trackOf(i) { if (!TC[i]) TC[i] = buildTrack(TRACKS[i]); return TC[i]; }

  function arcAt(t, s) {
    const L = t.L; s = ((s % L) + L) % L;
    let lo = 0, hi = t.n;
    while (lo + 1 < hi) { const m = (lo + hi) >> 1; if (t.cum[m] <= s) lo = m; else hi = m; }
    const a = t.pts[lo], b = t.pts[(lo + 1) % t.n], f = t.seg[lo] > 0 ? (s - t.cum[lo]) / t.seg[lo] : 0;
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, ang: Math.atan2(b.y - a.y, b.x - a.x), i: lo };
  }

  /* nearest point on the centreline, searching a window of samples around a guess */
  function locate(t, x, y, guess, win) {
    let bi = guess, bd = 1e18;
    for (let k = -win; k <= win; k++) {
      const i = (guess + k + t.n) % t.n;
      const dx = t.pts[i].x - x, dy = t.pts[i].y - y, d2 = dx * dx + dy * dy;
      if (d2 < bd) { bd = d2; bi = i; }
    }
    let best = null;
    for (let j = -1; j <= 0; j++) {
      const i = (bi + j + t.n) % t.n, a = t.pts[i], b = t.pts[(i + 1) % t.n];
      const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1e-9;
      let f = ((x - a.x) * dx + (y - a.y) * dy) / l2; f = f < 0 ? 0 : f > 1 ? 1 : f;
      const d = Math.hypot(x - (a.x + dx * f), y - (a.y + dy * f));
      if (!best || d < best.d) best = { i: bi, d: d, arc: t.cum[i] + t.seg[i] * f };
    }
    return best;
  }

  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (f >= 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
    else { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
    return 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ')';
  }

  window.PD_GAMES = window.PD_GAMES || {};
  window.PD_GAMES.turbocircuit = {
    id: 'turbocircuit',
    newState(seed) { return freshState(seed); },
    mount(stage, api) {
      const isAi = api.mode === 'ai';
      api.setStageBg('#081120');
      api.setScores(null);
      const st = isAi ? freshState(api.seed) : (normState(api.state) || freshState((api.state && api.state.sd) || api.seed));

      let W = 0, H = 0, k = 1, cx = 0, cy = 0, bcx = 0, bcy = 0, rot = false;
      let trk = null, ti = st.tr;
      let phase = 'pick';
      let seat = st.t;
      let x = 0, y = 0, ang = 0, spd = 0, steerV = 0, steerIn = 0, brakeIn = false, off = false;
      let prog = 0, raceT = 0, ci = 0, prevArc = 0, lapsDone = 0;
      let countT = 0, countN = -1, goT = 0, lapT = 0, shake = 0, aiMs = 0;
      const key = { l: false, r: false, b: false };
      let padK = null, ptrK = null, dragId = null;

      const cv = api.fitCanvas(onResize);
      const ctx = cv.ctx;

      const ui = document.createElement('div');
      ui.className = 'tc-ui';
      ui.innerHTML =
        '<div class="tc-hud"><span class="tc-chip tc-name"></span><span class="tc-chip tc-lap"></span><span class="tc-chip tc-time">0.00</span><span class="tc-chip tc-tgt" hidden></span></div>' +
        '<div class="tc-count"></div>' +
        '<div class="tc-ctrls hide"><div class="tc-pad"><button type="button" class="tc-btn" data-k="l" aria-label="Steer left">◀</button><button type="button" class="tc-btn" data-k="r" aria-label="Steer right">▶</button></div><button type="button" class="tc-btn tc-brake" data-k="b">BRAKE</button></div>' +
        '<div class="tc-pick" hidden></div>';
      stage.appendChild(ui);
      const elName = ui.querySelector('.tc-name'), elLap = ui.querySelector('.tc-lap'), elTime = ui.querySelector('.tc-time'), elTgt = ui.querySelector('.tc-tgt');
      const elCount = ui.querySelector('.tc-count'), elPick = ui.querySelector('.tc-pick'), elCtrls = ui.querySelector('.tc-ctrls');

      const snap = () => ({ sd: st.sd, tr: st.tr, r: st.r.slice(), t: st.t });

      function onResize(w, h) { W = w; H = h; layout(); }

      function layout() {
        if (!trk || !W || !H) return;
        // wide, short stage (phone turned sideways): rotate the circuit so it fills the width
        rot = W > H * 1.3;
        const x0 = trk.bbox[0] - RW - 4, y0 = trk.bbox[1] - RW - 4, x1 = trk.bbox[2] + RW + 4, y1 = trk.bbox[3] + RW + 4;
        const bw = x1 - x0, bh = y1 - y0, pad = 8;
        let top, bot;
        if (rot) { top = 30; bot = 6; } else { top = H < 430 ? 32 : 42; bot = H < 430 ? 66 : 86; }
        const aw = W - pad * 2, ah = Math.max(40, H - top - bot);
        k = rot ? Math.min(aw / bh, ah / bw) : Math.min(aw / bw, ah / bh);
        bcx = (x0 + x1) / 2; bcy = (y0 + y1) / 2;
        cx = W / 2; cy = top + ah / 2;
      }

      function targetMs() {
        if (isAi) return aiMs > 0 ? aiMs : null;
        const o = st.r[1 - seat];
        return o != null ? o : null;
      }

      function updHud() {
        if (!trk) return;
        const def = trk.def;
        elName.textContent = def.name;
        elLap.textContent = 'LAP ' + Math.min(def.laps, Math.max(1, Math.floor(Math.max(0, prog) / trk.L) + 1)) + '/' + def.laps;
        const tm = targetMs();
        if (tm != null) { elTgt.hidden = false; elTgt.textContent = (isAi ? 'RIVAL ' : 'TGT ') + fmt(tm); } else elTgt.hidden = true;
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
        if (!kk || phase === 'pick' || phase === 'over') return;
        e.preventDefault();
        if (document.querySelector('.overlay:not([hidden])')) return;
        key[kk] = true; setInput();
      }
      function onKeyUp(e) { const kk = keyOf(e); if (kk) { key[kk] = false; setInput(); } }
      function onBlur() { resetInput(); }
      document.addEventListener('keydown', onKeyDown);
      document.addEventListener('keyup', onKeyUp);
      window.addEventListener('blur', onBlur);

      elPick.addEventListener('click', function (e) {
        const b = e.target && e.target.closest ? e.target.closest('.tc-card') : null;
        if (!b || phase !== 'pick') return;
        pick(+b.dataset.tr);
      });

      api.cleanup(function () {
        document.removeEventListener('keydown', onKeyDown);
        document.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', onBlur);
        if (ui.parentNode) ui.parentNode.removeChild(ui);
      });

      /* ---------- flow ---------- */
      function showPick() {
        phase = 'pick';
        say('', '');
        elCtrls.classList.add('hide');
        let html = '<div class="tc-pk-title">CHOOSE CIRCUIT</div><div class="tc-pk-grid">';
        for (let i = 0; i < TRACKS.length; i++) {
          const b = trackOf(i), d = TRACKS[i];
          html += '<button type="button" class="tc-card" data-tr="' + i + '"><span class="tc-map" style="color:' + d.kerbA + '"><svg viewBox="' + b.vb + '" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><path d="' + b.svg + '" fill="none" stroke="currentColor" stroke-width="78" stroke-linejoin="round" stroke-linecap="round"/></svg></span><span class="tc-cname">' + d.name + '</span><span class="tc-cmeta">' + d.laps + ' laps · ' + d.diff + '</span></button>';
        }
        html += '</div><div class="tc-pk-sub">' + (api.mode === 'pass'
          ? api.names[0] + ' picks the circuit — ' + api.names[1] + ' races the same one and the faster time wins.'
          : 'Time trial against ' + api.names[1] + '. Stay off the grass and brake for the tight corners.') + '</div>';
        elPick.innerHTML = html;
        elPick.hidden = false;
        api.setStatus('Pick a circuit to race');
      }

      function pick(i) {
        if (i < 0 || i >= TRACKS.length || phase !== 'pick') return;
        st.tr = i; ti = i;
        elPick.hidden = true;
        api.sfx('pop');
        beginTurn();
      }

      function beginTurn() {
        seat = st.t;
        trk = trackOf(st.tr);
        ti = st.tr;
        layout();
        prog = 0; raceT = 0; spd = 0; steerV = 0; lapsDone = 0; goT = 0; lapT = 0; shake = 0; off = false;
        aiMs = 0;
        if (isAi) {
          const r = PD.rng(PD.hash('tcai|' + st.sd + '|' + ti));
          aiMs = Math.round(trk.L * trk.def.laps / (VMAX * (0.70 + r() * 0.15)) * 1000);
        }
        const a = arcAt(trk, 0);
        x = a.x; y = a.y; ang = a.ang; ci = 0; prevArc = 0;
        api.setTurn(seat);
        elPick.hidden = true;
        elCtrls.classList.remove('hide');
        resetInput();
        elTime.textContent = '0.00';
        updHud();
        phase = 'count'; countT = 0; countN = -1;
        api.setStatus((api.mode === 'pass' ? api.names[seat] + ' — ' : '') + 'Hold ◀ ▶ to steer, BRAKE for the corners. ' + trk.def.laps + ' laps of ' + trk.def.name + '.');
      }

      function finish() {
        phase = 'over';
        say('', '');
        elCtrls.classList.add('hide');
        const a = st.r[0], b = st.r[1];
        const w = (a == null || b == null) ? null : (a < b ? 0 : b < a ? 1 : null);
        api.gameOver({
          winner: w,
          detail: trk.def.name + ' · ' + api.names[0] + ' ' + (a != null ? fmt(a) + 's' : '—') + ' · ' + api.names[1] + ' ' + (b != null ? fmt(b) + 's' : '—')
        });
      }

      async function endRun() {
        if (!api.alive || phase === 'over') return;
        if (isAi || (st.r[0] != null && st.r[1] != null)) { finish(); return; }
        phase = 'wait';
        st.t = 1 - seat;
        const r = await api.betweenTurns(snap(), st.t);
        if (!api.alive || phase === 'over') return;
        if (r === 'blocked') return;
        beginTurn();
      }

      function playerFinish() {
        if (phase !== 'race') return;
        phase = 'done';
        spd = 0; steerV = 0; resetInput();
        const ms = Math.max(1, Math.round(raceT * 1000));
        st.r[seat] = ms;
        if (isAi) st.r[1] = aiMs;
        elTime.textContent = fmt(ms);
        updHud();
        say('FINISH ' + fmt(ms) + 's', 'go small');
        goT = 1.15;
        api.sfx('win'); api.haptic(30);
        api.wait(1150).then(function (ok) { if (ok && phase === 'done') endRun(); });
      }

      /* ---------- physics ---------- */
      function step(dt) {
        steerV += (steerIn - steerV) * Math.min(1, 14 * dt);
        const loc = locate(trk, x, y, ci, 26);
        ci = loc.i;
        off = loc.d > RW - 2;
        const vmax = off ? OFF_VMAX : VMAX;
        if (brakeIn) spd = Math.max(0, spd - BRAKE * dt);
        else if (spd < vmax) spd = Math.min(vmax, spd + ACC * dt);
        else spd = Math.max(vmax, spd - (off ? OFF_DEC : 80) * dt);
        const grip = Math.min(1, spd / 85);
        const hi = spd > 120 ? 1 - (spd - 120) * 0.0039 : 1;
        ang += steerV * TURN * grip * hi * dt;
        x += Math.cos(ang) * spd * dt;
        y += Math.sin(ang) * spd * dt;
      }

      /* ---------- drawing ---------- */
      function rr(px, py, w, h, r) {
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(px, py, w, h, r);
        else {
          r = Math.min(r, w / 2, h / 2);
          ctx.moveTo(px + r, py);
          ctx.arcTo(px + w, py, px + w, py + h, r);
          ctx.arcTo(px + w, py + h, px, py + h, r);
          ctx.arcTo(px, py + h, px, py, r);
          ctx.arcTo(px, py, px + w, py, r);
          ctx.closePath();
        }
      }

      function drawCar(cx, cy, a, col, o) {
        o = o || {};
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a + Math.PI / 2);           // car points "up" in local space
        ctx.fillStyle = 'rgba(0,0,0,.32)';
        rr(-CAR_W / 2 + 1.6, -CAR_L / 2 + 2.8, CAR_W, CAR_L, 4.5); ctx.fill();
        ctx.fillStyle = '#0a0e18';
        for (let sx = -1; sx <= 1; sx += 2) for (let sy = -1; sy <= 1; sy += 2) {
          rr(sx * (CAR_W / 2 - 0.6) - 1.9, sy * (CAR_L / 2 - 7) - 3, 3.8, 6, 1.3); ctx.fill();
        }
        const g = ctx.createLinearGradient(-CAR_W / 2, 0, CAR_W / 2, 0);
        g.addColorStop(0, shade(col, -0.4)); g.addColorStop(0.34, col); g.addColorStop(0.66, col); g.addColorStop(1, shade(col, 0.3));
        ctx.fillStyle = g;
        rr(-CAR_W / 2, -CAR_L / 2, CAR_W, CAR_L, 4.6); ctx.fill();
        ctx.fillStyle = 'rgba(9,14,28,.84)';
        rr(-CAR_W * 0.3, -CAR_L * 0.42, CAR_W * 0.6, CAR_L * 0.17, 2); ctx.fill();      // windscreen
        rr(-CAR_W * 0.36, -CAR_L * 0.14, CAR_W * 0.72, CAR_L * 0.34, 2.4); ctx.fill();   // cockpit
        if (o.stripe) {
          ctx.fillStyle = 'rgba(255,255,255,.78)';
          ctx.fillRect(-1.2, -CAR_L / 2 + 1.2, 2.4, CAR_L * 0.26);
          ctx.fillRect(-1.2, CAR_L * 0.2, 2.4, CAR_L * 0.26);
        }
        ctx.fillStyle = '#fff7c2';
        rr(-CAR_W / 2 + 1.4, -CAR_L / 2 + 0.9, 3.6, 1.7, 0.8); ctx.fill();
        rr(CAR_W / 2 - 5, -CAR_L / 2 + 0.9, 3.6, 1.7, 0.8); ctx.fill();
        ctx.fillStyle = '#ef4444';
        rr(-CAR_W / 2 + 1.4, CAR_L / 2 - 2.6, 3.6, 1.7, 0.8); ctx.fill();
        rr(CAR_W / 2 - 5, CAR_L / 2 - 2.6, 3.6, 1.7, 0.8); ctx.fill();
        ctx.restore();
      }

      function drawStart() {
        const p0 = trk.pts[0], a = Math.atan2(trk.pts[1].y - p0.y, trk.pts[1].x - p0.x);
        ctx.save();
        ctx.translate(p0.x, p0.y);
        ctx.rotate(a);
        const cw = (RW * 2) / 8;
        for (let r = 0; r < 2; r++) for (let c = 0; c < 8; c++) {
          ctx.fillStyle = (r + c) % 2 ? '#0b1220' : '#f8fafc';
          ctx.fillRect(-8 + r * 8, -RW + c * cw, 8, cw);
        }
        ctx.restore();
      }

      function draw() {
        if (!W || !H) return;
        ctx.save();
        if (trk) {
          const def = trk.def, g = ctx.createLinearGradient(0, 0, 0, H);
          g.addColorStop(0, def.bg[0]); g.addColorStop(0.55, def.bg[1]); g.addColorStop(1, def.bg[2]);
          ctx.fillStyle = g;
        } else ctx.fillStyle = '#081120';
        ctx.fillRect(0, 0, W, H);
        if (!trk) { ctx.restore(); return; }

        const def = trk.def;
        const sh = shake > 0 ? shake * 8 : 0;
        ctx.translate(cx + (sh ? (api.rand() - 0.5) * sh : 0), cy + (sh ? (api.rand() - 0.5) * sh : 0));
        if (rot) ctx.rotate(Math.PI / 2);
        ctx.scale(k, k);
        ctx.translate(-bcx, -bcy);

        ctx.fillStyle = def.decor;
        for (let i = 0; i < trk.blobs.length; i++) {
          const b = trk.blobs[i];
          ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.2832); ctx.fill();
        }

        if (!trk.path) {
          trk.path = new Path2D();
          trk.path.moveTo(trk.pts[0].x, trk.pts[0].y);
          for (let i = 1; i < trk.n; i++) trk.path.lineTo(trk.pts[i].x, trk.pts[i].y);
          trk.path.closePath();
        }
        const p = trk.path;
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        ctx.strokeStyle = def.kerbA; ctx.lineWidth = RW * 2 + 9; ctx.stroke(p);
        ctx.strokeStyle = def.kerbB; ctx.lineWidth = RW * 2 + 9; ctx.setLineDash([16, 16]); ctx.stroke(p); ctx.setLineDash([]);
        ctx.strokeStyle = def.road; ctx.lineWidth = RW * 2; ctx.stroke(p);
        ctx.strokeStyle = def.dash; ctx.lineWidth = 2.2; ctx.lineCap = 'butt'; ctx.setLineDash([14, 20]); ctx.stroke(p); ctx.setLineDash([]);

        drawStart();

        if (isAi && aiMs > 0 && (phase === 'race' || phase === 'done')) {
          const total = trk.L * trk.def.laps;
          const gp = Math.min(total, raceT * total / (aiMs / 1000));
          const ga = arcAt(trk, gp);
          const lat = Math.sin(raceT * 2.3 + 0.6) * 8;
          drawCar(ga.x - Math.sin(ga.ang) * lat, ga.y + Math.cos(ga.ang) * lat, ga.ang, RIVAL_COL, { stripe: true });
        }

        drawCar(x, y, ang, COLS[seat], { stripe: true });
        ctx.restore();
      }

      /* ---------- loop ---------- */
      api.loop(function (dt) {
        if (shake > 0) shake = Math.max(0, shake - dt * 1.6);
        if (phase === 'count') {
          countT += dt;
          const n = Math.min(3, Math.floor(countT / 0.62));
          if (n !== countN) { countN = n; if (n < 3) { say(String(3 - n), ''); api.sfx('tick'); } }
          if (countT >= 1.86) { phase = 'race'; raceT = 0; goT = 0.8; say('GO!', 'go'); api.sfx('pop'); api.haptic(12); }
        } else if (phase === 'race') {
          raceT += dt;
          let left = dt;
          while (left > 1e-4) { const s = Math.min(left, 0.012); step(s); left -= s; }
          const loc = locate(trk, x, y, ci, 26);
          ci = loc.i;
          let da = loc.arc - prevArc;
          if (da > trk.L / 2) da -= trk.L; else if (da < -trk.L / 2) da += trk.L;
          prog += da; prevArc = loc.arc;

          const done = Math.floor(prog / trk.L);
          if (done > lapsDone) {
            lapsDone = done;
            if (done < trk.def.laps) {
              lapT = 1.15;
              say(done === trk.def.laps - 1 ? 'FINAL LAP' : 'LAP ' + (done + 1) + '/' + trk.def.laps, 'small warn');
              api.sfx('swish');
            }
            updHud();
          }
          elTime.textContent = fmt(raceT * 1000);
          if (off) shake = Math.max(shake, 0.2);
          if (prog >= trk.L * trk.def.laps) playerFinish();
        }
        if (phase !== 'count') {
          if (goT > 0) { goT -= dt; if (goT <= 0 && lapT <= 0) say('', ''); }
          if (lapT > 0 && phase === 'race') { lapT -= dt; if (lapT <= 0 && goT <= 0) say('', ''); }
        }
        draw();
      });

      window.__tc = {
        st: st, TRACKS: TRACKS, trackOf: trackOf, fmt: fmt, arcAt: arcAt, locate: locate,
        get phase() { return phase; }, get raceT() { return raceT; }, get spd() { return spd; },
        get x() { return x; }, get y() { return y; }, get ang() { return ang; }, get prog() { return prog; },
        get off() { return off; }, get seat() { return seat; }, get aiMs() { return aiMs; }, get lapsDone() { return lapsDone; },
        get len() { return trk ? trk.L : 0; }, get laps() { return trk ? trk.def.laps : 0; },
        pick: pick, beginTurn: beginTurn,
        place: function (arc, s, lap) {
          if (!trk) return;
          arc = ((arc % trk.L) + trk.L) % trk.L;
          const a = arcAt(trk, arc);
          x = a.x; y = a.y; ang = a.ang; ci = a.i; prevArc = arc;
          prog = (lap || 0) * trk.L + arc;
          if (typeof s === 'number') spd = s;
        },
        finishNow: function () { if (phase === 'race' && trk) prog = trk.L * trk.def.laps; }
      };

      if (st.r[0] == null && st.r[1] == null) showPick();
      else beginTurn();
    }
  };
})();
