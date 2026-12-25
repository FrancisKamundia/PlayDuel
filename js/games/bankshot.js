/* PlayDuel — Bank Shot: one table, three ways to play — Quick Pool (first to 5 balls), 8-Ball and 9-Ball. Pull back from the cue and release. */
(function () {
  'use strict';
  const Lw = 100, Lh = 182;
  const TX0 = 6, TX1 = 94, TY0 = 20, TY1 = 160;      // felt edges
  const R = 2.3, VMAX = 195, FR = 27, STOP = 1.4, CUSH = 0.72, REST = 0.96, SUB = 1 / 240;
  const SPOT = { x: 50, y: 52 };
  const CUE0 = { x: 50, y: 136 };
  const POCKETS = [
    { x: TX0, y: TY0, r: 5.2 }, { x: TX1, y: TY0, r: 5.2 },
    { x: TX0, y: TY1, r: 5.2 }, { x: TX1, y: TY1, r: 5.2 },
    { x: TX0, y: 90, r: 4.8 }, { x: TX1, y: 90, r: 4.8 }
  ];
  const BALL_COL = { 1: '#facc15', 2: '#3b82f6', 3: '#ef4444', 4: '#8b5cf6', 5: '#f97316', 6: '#22c55e', 7: '#9a3412', 8: '#111827' };
  const bc = id => BALL_COL[id > 8 ? id - 8 : id] || '#ffffff';
  const isSolid = id => id >= 1 && id <= 7;
  const isStripe = id => id >= 9 && id <= 15;
  const VARS = [{ id: 'q', name: 'Quick Pool' }, { id: '8', name: '8-Ball' }, { id: '9', name: '9-Ball' }];
  const TAB_Y = 1.6, TAB_H = 9.4;

  function tabRect(i) { return { x: 4 + i * 31.4, y: TAB_Y, w: 29.4, h: TAB_H }; }

  function layout(v, sd) {
    const rng = PD.rng(PD.hash('bsrack|' + v + '|' + sd));
    let rows, ids, order;
    if (v === 'q') { rows = [1, 2, 3, 4]; ids = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]; }
    else if (v === '8') { rows = [1, 2, 3, 4, 5]; ids = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]; }
    else { rows = [1, 2, 3, 2, 1]; ids = [1, 2, 3, 4, 5, 6, 7, 8, 9]; }
    const n = rows.reduce((a, b) => a + b, 0);
    order = new Array(n);
    order[0] = 1;
    if (v === '8') {
      order[4] = 8;                      // centre of the triangle
      order[10] = 2; order[14] = 9;      // back-row corners: a solid and a stripe
      const rest = ids.filter(id => id !== 1 && id !== 8 && id !== 2 && id !== 9);
      for (let i = rest.length - 1; i > 0; i--) { const k = rng.int(0, i); const t = rest[i]; rest[i] = rest[k]; rest[k] = t; }
      let p = 0;
      for (let i = 1; i < n; i++) if (!order[i]) order[i] = rest[p++];
    } else if (v === '9') {
      order[4] = 9;
      const rest = [2, 3, 4, 5, 6, 7, 8];
      for (let i = rest.length - 1; i > 0; i--) { const k = rng.int(0, i); const t = rest[i]; rest[i] = rest[k]; rest[k] = t; }
      let p = 0;
      for (let i = 1; i < n; i++) if (!order[i]) order[i] = rest[p++];
    } else {
      const rest = ids.filter(id => id !== 1);
      for (let i = rest.length - 1; i > 0; i--) { const k = rng.int(0, i); const t = rest[i]; rest[i] = rest[k]; rest[k] = t; }
      let p = 0;
      for (let i = 1; i < n; i++) order[i] = rest[p++];
    }
    const DX = 2 * R + 0.14, DY = 2 * R * 0.866 + 0.1;
    const balls = [{ id: 0, x: CUE0.x, y: CUE0.y }];
    let idx = 0;
    for (let r = 0; r < rows.length; r++) {
      for (let j = 0; j < rows[r]; j++) {
        balls.push({ id: order[idx++], x: SPOT.x + (j - (rows[r] - 1) / 2) * DX, y: SPOT.y + r * DY });
      }
    }
    return balls;
  }

  function newSt(v, sd) {
    return { v: v, sd: sd, b: layout(v, sd).map(o => [o.id, o.x, o.y]), t: 0, grp: [-1, -1], q: [0, 0], sh: [0, 0], bh: 0, so: 0 };
  }

  function normState(s) {
    if (!s || typeof s !== 'object') return null;
    const v = s.v;
    if (v !== 'q' && v !== '8' && v !== '9') return null;
    if (!Array.isArray(s.b) || s.b.length < 2 || s.b.length > 17) return null;
    const seen = {};
    const b = [];
    for (const it of s.b) {
      if (!Array.isArray(it) || it.length !== 3) return null;
      const id = it[0], x = it[1], y = it[2];
      if (typeof id !== 'number' || id < 0 || id > 15 || Math.floor(id) !== id || seen[id]) return null;
      if (typeof x !== 'number' || typeof y !== 'number' || !isFinite(x) || !isFinite(y)) return null;
      if (x < TX0 - 1 || x > TX1 + 1 || y < TY0 - 1 || y > TY1 + 1) return null;
      seen[id] = true;
      b.push([id, x, y]);
    }
    if (b[0][0] !== 0) return null;
    const okArr2 = a => Array.isArray(a) && a.length === 2;
    if (s.t !== 0 && s.t !== 1) return null;
    if (!okArr2(s.grp) || !okArr2(s.q) || !okArr2(s.sh)) return null;
    if (!s.grp.every(n => n === -1 || n === 0 || n === 1)) return null;
    if (!s.q.every(n => typeof n === 'number' && n >= 0 && n <= 10)) return null;
    if (!s.sh.every(n => typeof n === 'number' && n >= 0 && n <= 9999)) return null;
    return {
      v: v, sd: typeof s.sd === 'number' ? s.sd : 1234, b: b, t: s.t,
      grp: [s.grp[0], s.grp[1]], q: [s.q[0], s.q[1]], sh: [Math.round(s.sh[0]), Math.round(s.sh[1])],
      bh: s.bh ? 1 : 0, so: s.so ? 1 : 0
    };
  }

  window.PD_GAMES = window.PD_GAMES || {};
  window.PD_GAMES.bankshot = {
    id: 'bankshot',
    newState(seed) { return newSt('q', (seed >>> 0) || 1); },
    mount(stage, api) {
      const ns = newSt('q', (api.seed >>> 0) || 1);
      const st = normState(api.state) || ns;
      if (api.mode === 'ai') { st.t = 0; st.grp = [-1, -1]; st.q = [0, 0]; st.sh = [0, 0]; st.bh = 0; st.so = 0; st.b = layout(st.v, st.sd).map(o => [o.id, o.x, o.y]); }

      let W = 0, H = 0, sc = 3.3, ox = 0, oy = 0;
      const cv = api.fitCanvas(onResize);
      const ctx = cv.ctx;
      function onResize(w, h) {
        W = w; H = h;
        sc = Math.min(w / Lw, h / Lh);
        ox = (w - Lw * sc) / 2; oy = (h - Lh * sc) / 2;
      }
      const X = x => ox + x * sc, Y = y => oy + y * sc;
      const pos = e => {
        const r = cv.canvas.getBoundingClientRect();
        return { x: (e.clientX - r.left - ox) / sc, y: (e.clientY - r.top - oy) / sc };
      };

      let balls = st.b.map(a => ({ id: a[0], x: a[1], y: a[2], vx: 0, vy: 0 }));
      let phase = 'aim';       // aim | place | run | wait | over
      let shotInfo = null;     // {first, potted, scratch, t}
      let acc = 0;
      let aimDrag = null;      // {ang, power}
      let aiAim = null;        // {ang, power}
      let placeAt = null;      // {x, y, ok}
      let popup = null;        // {text, col, t}
      let pulseT = 0;

      const isAiTurn = () => api.mode === 'ai' && st.t === 1;
      const ballById = id => { for (const b of balls) if (b.id === id) return b; return null; };
      const snap = () => ({
        v: st.v, sd: st.sd, t: st.t, grp: st.grp.slice(), q: st.q.slice(), sh: st.sh.slice(), bh: st.bh, so: st.so,
        b: balls.map(b => [b.id, Math.round(b.x * 100) / 100, Math.round(b.y * 100) / 100])
      });

      /* ---------- HUD ---------- */
      function groupLeft(t) {
        const g = st.grp[t];
        if (g < 0) return 7;
        let n = 0;
        for (const b of balls) if (b.id > 0 && b.id !== 8 && ((g === 0) === isSolid(b.id))) n++;
        return n;
      }
      function updHud() {
        if (st.v === 'q') {
          api.setScores([st.q[0], st.q[1]]);
          api.setLabel(0, 'balls potted'); api.setLabel(1, 'balls potted');
        } else if (st.v === '8') {
          api.setScores([st.grp[0] < 0 ? 0 : 7 - groupLeft(0), st.grp[1] < 0 ? 0 : 7 - groupLeft(1)]);
          api.setLabel(0, st.grp[0] < 0 ? 'open table' : (st.grp[0] === 0 ? 'solids' : 'stripes') + ' · ' + groupLeft(0) + ' left');
          api.setLabel(1, st.grp[1] < 0 ? 'open table' : (st.grp[1] === 0 ? 'solids' : 'stripes') + ' · ' + groupLeft(1) + ' left');
        } else {
          api.setScores([st.sh[0], st.sh[1]]);
          api.setLabel(0, 'shots'); api.setLabel(1, 'shots');
        }
      }
      function prompt() {
        if (phase === 'place') return 'Ball in hand — tap anywhere to place the cue ball';
        if (phase === 'aim') {
          if (st.v === 'q') return 'Pull back from the cue and release · first to 5 balls wins';
          if (st.v === '8') return 'Pull back from the cue and release · clear your group, then sink the 8';
          return 'Pull back from the cue and release · hit the lowest ball first, sink the 9 to win';
        }
        return '';
      }

      /* ---------- flow ---------- */
      function beginTurn() {
        acc = 0; aimDrag = null; aiAim = null; placeAt = null;
        phase = st.bh ? 'place' : 'aim';
        api.setTurn(st.t);
        updHud();
        api.setStatus(prompt());
        if (isAiTurn()) aiTurn();
      }

      function finish(win) {
        phase = 'over';
        const me = st.t;
        let detail;
        if (st.v === 'q') detail = st.q[0] + ' – ' + st.q[1] + ' balls';
        else if (st.v === '8') detail = win === me ? st.grp[me] === 0 ? 'Solids cleared · 8-ball sunk' : 'Stripes cleared · 8-ball sunk' : '8-ball sunk too soon';
        else detail = '9-ball sunk by ' + (api.names[win] || '') + ' in ' + st.sh[win] + ' shots';
        api.sfx(win === me ? 'win' : 'lose');
        api.gameOver({ winner: win, detail: detail });
      }

      function respot(id) {
        const spotFree = (x, y) => {
          if (x < TX0 + R + 0.3 || x > TX1 - R - 0.3 || y < TY0 + R + 0.3 || y > TY1 - R - 0.3) return false;
          for (const b of balls) if (Math.hypot(b.x - x, b.y - y) < 2 * R + 0.5) return false;
          return true;
        };
        let x = SPOT.x, y = SPOT.y;
        if (!spotFree(x, y)) {
          let found = false;
          for (let k = 1; k < 26 && !found; k++) {
            const yy = SPOT.y + k * 4.2;
            if (yy > TY1 - R - 1) break;
            if (spotFree(x, yy)) { y = yy; found = true; }
          }
          for (let k = 1; k < 12 && !found; k++) {
            for (const sx of [k * 4.6, -k * 4.6]) {
              if (spotFree(SPOT.x + sx, SPOT.y)) { x = SPOT.x + sx; y = SPOT.y; found = true; break; }
            }
          }
        }
        balls.push({ id: id, x: x, y: y, vx: 0, vy: 0 });
      }

      function rules(info) {
        const me = st.t, v = st.v;
        const potted = info.potted.slice(), scratch = info.scratch, first = info.first;
        if (v === 'q') {
          if (scratch) return { win: -1, cont: false, foul: true, note: 'SCRATCH — ball in hand' };
          if (potted.length) {
            st.q[me] += potted.length;
            if (st.q[me] >= 5) return { win: me, cont: false, foul: false, note: 'FIVE BALLS — GAME!' };
            return { win: -1, cont: true, foul: false, note: potted.length === 1 ? 'POTTED +1' : 'POTTED +' + potted.length };
          }
          return { win: -1, cont: false, foul: false, note: first === null ? 'NO CONTACT' : '' };
        }
        if (v === '8') {
          if (potted.indexOf(8) >= 0) {
            const g = st.grp[me];
            if (!scratch && g >= 0 && groupLeft(me) === 0) return { win: me, cont: false, foul: false, note: '8-BALL — GAME!' };
            return { win: 1 - me, cont: false, foul: true, note: '8-BALL TOO SOON' };
          }
          if (scratch) return { win: -1, cont: false, foul: true, note: 'SCRATCH — ball in hand' };
          let g = st.grp[me];
          if (g < 0 && potted.length) {
            g = isSolid(potted[0]) ? 0 : 1;
            st.grp[me] = g; st.grp[1 - me] = 1 - g;
            return { win: -1, cont: true, foul: false, note: g === 0 ? 'YOU ARE SOLIDS' : 'YOU ARE STRIPES' };
          }
          if (g >= 0) {
            const mine = potted.filter(id => (g === 0) === isSolid(id));
            if (mine.length) {
              const left = groupLeft(me);
              return { win: -1, cont: true, foul: false, note: left === 0 ? 'ON THE 8 NOW' : 'POTTED +' + mine.length };
            }
            if (potted.length) return { win: -1, cont: false, foul: false, note: 'WRONG BALL — turn passes' };
          }
          return { win: -1, cont: false, foul: false, note: first === null ? 'NO CONTACT' : '' };
        }
        // 9-ball
        const before = potted.concat(balls.map(b => b.id)).filter(id => id > 0);
        const low = before.length ? Math.min.apply(null, before) : 0;
        const badHit = first === null || first !== low;
        const foul = scratch || badHit;
        if (potted.indexOf(9) >= 0) {
          if (!foul) return { win: me, cont: false, foul: false, note: '9-BALL — GAME!' };
          respot(9);
          return { win: -1, cont: false, foul: true, note: scratch ? 'SCRATCH — 9 RE-SPOTTED' : 'WRONG BALL — 9 RE-SPOTTED' };
        }
        if (foul) return { win: -1, cont: false, foul: true, note: scratch ? 'SCRATCH — ball in hand' : 'MUST HIT ' + low + ' FIRST' };
        if (potted.length) return { win: -1, cont: true, foul: false, note: potted.length === 1 ? 'POTTED +1' : 'POTTED +' + potted.length };
        return { win: -1, cont: false, foul: false, note: '' };
      }

      async function resolveShot() {
        if (phase !== 'run') return;
        phase = 'wait';
        const info = shotInfo || { first: null, potted: [], scratch: false };
        shotInfo = null;
        const me = st.t;
        if (!ballById(0)) balls.unshift({ id: 0, x: CUE0.x, y: CUE0.y, vx: 0, vy: 0 });
        const res = rules(info);
        if (st.v === '9' && res.win < 0 && res.cont) { /* nothing extra */ }
        if (res.note) { popup = { text: res.note, col: res.win >= 0 ? '#fde047' : res.foul ? '#fca5a5' : '#fef3c7', t: 0 }; }
        if (res.win < 0) { if (res.foul) api.sfx('err'); else if (res.cont) api.sfx('score'); }
        api.haptic(res.win >= 0 ? 25 : res.foul ? 18 : 0);
        updHud();
        api.setStatus('');
        await api.wait(res.win >= 0 ? 1050 : 700);
        if (!api.alive || phase === 'over') return;
        if (res.win >= 0) { finish(res.win); return; }
        if (res.cont) { beginTurn(); return; }
        st.t = 1 - me;
        st.bh = res.foul ? 1 : 0;
        const r = await api.betweenTurns(snap(), st.t);
        if (!api.alive || phase === 'over') return;
        if (r === 'blocked') return;
        beginTurn();
      }

      /* ---------- physics ---------- */
      function stopAll() { for (const b of balls) { b.vx = 0; b.vy = 0; } }

      function step(h) {
        for (const b of balls) {
          const sp = Math.hypot(b.vx, b.vy);
          if (sp > 0) {
            const ns = sp - FR * h;
            if (ns < STOP) { b.vx = 0; b.vy = 0; } else { const k = ns / sp; b.vx *= k; b.vy *= k; }
          }
          b.x += b.vx * h; b.y += b.vy * h;
        }
        // pockets
        for (let i = balls.length - 1; i >= 0; i--) {
          const b = balls[i];
          let potted = false;
          for (const pk of POCKETS) {
            if (Math.hypot(b.x - pk.x, b.y - pk.y) < pk.r - 0.5) { potted = true; break; }
          }
          if (!potted) continue;
          balls.splice(i, 1);
          if (b.id === 0) {
            if (shotInfo) shotInfo.scratch = true;
            api.sfx('err'); api.haptic(18);
          } else {
            if (shotInfo) shotInfo.potted.push(b.id);
            api.sfx('sink'); api.haptic(10);
          }
        }
        // cushions
        for (const b of balls) {
          if (b.x < TX0 + R) { b.x = TX0 + R; b.vx = Math.abs(b.vx) * CUSH; }
          else if (b.x > TX1 - R) { b.x = TX1 - R; b.vx = -Math.abs(b.vx) * CUSH; }
          if (b.y < TY0 + R) { b.y = TY0 + R; b.vy = Math.abs(b.vy) * CUSH; }
          else if (b.y > TY1 - R) { b.y = TY1 - R; b.vy = -Math.abs(b.vy) * CUSH; }
        }
        // ball-ball
        for (let i = 0; i < balls.length; i++) {
          for (let j = i + 1; j < balls.length; j++) {
            const a = balls[i], b = balls[j];
            const dx = b.x - a.x, dy = b.y - a.y;
            const d = Math.hypot(dx, dy);
            if (d >= 2 * R || d < 1e-6) continue;
            const nx = dx / d, ny = dy / d;
            const push = (2 * R - d) / 2;
            a.x -= nx * push; a.y -= ny * push;
            b.x += nx * push; b.y += ny * push;
            const vna = a.vx * nx + a.vy * ny, vnb = b.vx * nx + b.vy * ny;
            const diff = vnb - vna;
            if (diff < 0) {
              const k = (1 + REST) / 2 * diff;
              a.vx += nx * k; a.vy += ny * k;
              b.vx -= nx * k; b.vy -= ny * k;
              if (shotInfo && shotInfo.first === null) {
                if (a.id === 0) shotInfo.first = b.id;
                else if (b.id === 0) shotInfo.first = a.id;
              }
              if (-diff > 16) { api.sfx('thud'); api.haptic(6); }
            }
          }
        }
      }
      const allStopped = () => balls.every(b => b.vx === 0 && b.vy === 0);

      function shoot(ang, power) {
        const cue = ballById(0);
        if (!cue || phase !== 'aim') return;
        phase = 'run';
        shotInfo = { first: null, potted: [], scratch: false, t: 0 };
        st.so = 1;
        st.sh[st.t]++;
        acc = 0;
        aimDrag = null; aiAim = null;
        const v = VMAX * Math.max(0.1, Math.min(1, power));
        cue.vx = Math.cos(ang) * v; cue.vy = Math.sin(ang) * v;
        api.sfx('flick'); api.haptic(10);
        api.setStatus('');
        updHud();
      }

      /* ---------- rules helpers for the AI ---------- */
      function legalIds() {
        const ids = balls.filter(b => b.id > 0).map(b => b.id);
        if (st.v === 'q') return ids;
        if (st.v === '9') return ids.length ? [Math.min.apply(null, ids)] : [];
        // 8-ball
        const g = st.grp[st.t];
        if (g < 0) return ids.filter(id => id !== 8);
        const mine = ids.filter(id => id !== 8 && (g === 0) === isSolid(id));
        return mine.length ? mine : (ids.indexOf(8) >= 0 ? [8] : []);
      }
      function pathClear(x1, y1, x2, y2, ballsList, ignore, endSlack) {
        const dx = x2 - x1, dy = y2 - y1;
        const len2 = dx * dx + dy * dy;
        if (len2 < 1e-6) return true;
        for (const b of ballsList) {
          if (ignore.indexOf(b.id) >= 0) continue;
          if (endSlack && Math.hypot(b.x - x2, b.y - y2) < endSlack + R) continue;
          let t = ((b.x - x1) * dx + (b.y - y1) * dy) / len2;
          t = Math.max(0, Math.min(1, t));
          const px = x1 + dx * t, py = y1 + dy * t;
          if (Math.hypot(b.x - px, b.y - py) < 2 * R - 0.25) return false;
        }
        return true;
      }
      function findShot(cue, ignoreId) {
        let best = null;
        const ids = legalIds();
        for (const tb of balls) {
          if (ids.indexOf(tb.id) < 0) continue;
          for (const pk of POCKETS) {
            const pdx = pk.x - tb.x, pdy = pk.y - tb.y;
            const pd = Math.hypot(pdx, pdy);
            if (pd < 2) continue;
            const ux = pdx / pd, uy = pdy / pd;
            const gx = tb.x - ux * 2 * R, gy = tb.y - uy * 2 * R;
            if (gx < TX0 + R + 0.2 || gx > TX1 - R - 0.2 || gy < TY0 + R + 0.2 || gy > TY1 - R - 0.2) continue;
            const cdx = gx - cue.x, cdy = gy - cue.y;
            const cd = Math.hypot(cdx, cdy);
            if (cd < R * 1.6) continue;
            const cos = (cdx * ux + cdy * uy) / cd;
            if (cos < 0.32) continue;
            if (!pathClear(cue.x, cue.y, gx, gy, balls, [tb.id, 0, ignoreId], 0)) continue;
            if (!pathClear(tb.x, tb.y, pk.x, pk.y, balls, [tb.id, 0, ignoreId], pk.r)) continue;
            const score = cos * 1.3 - cd / 240 - pd / 320;
            if (!best || score > best.score) {
              best = { score: score, ang: Math.atan2(cdy, cdx), power: Math.max(0.34, Math.min(0.86, 0.32 + (cd + pd) / 330)), target: tb.id };
            }
          }
        }
        return best;
      }
      function spotFree(x, y) {
        if (x < TX0 + R + 0.4 || x > TX1 - R - 0.4 || y < TY0 + R + 0.4 || y > TY1 - R - 0.4) return false;
        for (const b of balls) if (b.id !== 0 && Math.hypot(b.x - x, b.y - y) < 2 * R + 0.5) return false;
        return true;
      }
      function aiPlace() {
        const cue = ballById(0);
        if (!cue) return CUE0;
        let best = null;
        for (const x of [18, 30, 42, 54, 66, 78, 86]) {
          for (const y of [70, 86, 102, 118, 132, 144]) {
            if (!spotFree(x, y)) continue;
            const ox = cue.x, oy = cue.y;
            cue.x = x; cue.y = y;
            const pick = findShot(cue, -1);
            cue.x = ox; cue.y = oy;
            const s = pick ? pick.score : -10;
            if (!best || s > best.s) best = { x: x, y: y, s: s };
          }
        }
        return best ? { x: best.x, y: best.y } : { x: CUE0.x, y: CUE0.y };
      }
      function aiPick() {
        const cue = ballById(0);
        if (!cue) return { ang: 0, power: 0.5 };
        let pick = findShot(cue, -1);
        if (!pick) {
          // safety: roll straight at the nearest legal ball
          const ids = legalIds();
          let tgt = null, bd = 1e9;
          for (const b of balls) {
            if (ids.indexOf(b.id) < 0) continue;
            const dd = Math.hypot(b.x - cue.x, b.y - cue.y);
            if (dd < bd) { bd = dd; tgt = b; }
          }
          if (tgt) pick = { ang: Math.atan2(tgt.y - cue.y, tgt.x - cue.x), power: 0.55, score: 0 };
          else pick = { ang: api.rand() * Math.PI * 2, power: 0.6, score: 0 };
        }
        const ang = pick.ang + api.rand.gauss(0.02);
        let power = pick.power * (1 + api.rand.gauss(0.05));
        power = Math.max(0.26, Math.min(1, power));
        return { ang: ang, power: power };
      }

      async function aiTurn() {
        phase = 'wait';
        await api.wait(750);
        if (!api.alive || phase === 'over') return;
        if (st.bh) {
          const sp = aiPlace();
          const cue = ballById(0);
          if (cue) { cue.x = sp.x; cue.y = sp.y; }
          st.bh = 0;
          api.sfx('tap');
          await api.wait(380);
          if (!api.alive || phase === 'over') return;
        }
        const pick = aiPick();
        aiAim = pick;
        await api.wait(650);
        if (!api.alive || phase === 'over') return;
        aiAim = null;
        if (phase === 'wait') { phase = 'aim'; shoot(pick.ang, pick.power); }
      }

      /* ---------- input ---------- */
      function setPlace(p) {
        const x = Math.max(TX0 + R + 0.3, Math.min(TX1 - R - 0.3, p.x));
        const y = Math.max(TY0 + R + 0.3, Math.min(TY1 - R - 0.3, p.y));
        placeAt = { x: x, y: y, ok: spotFree(x, y) };
      }
      function updateAim(p) {
        const cue = ballById(0);
        if (!cue) return;
        const dx = cue.x - p.x, dy = cue.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 1) return;
        aimDrag = { ang: Math.atan2(dy, dx), power: Math.max(0, Math.min(1, (dist - 5) / 46)) };
      }
      let dragMode = null;   // 'aim' | 'place'
      cv.canvas.addEventListener('pointerdown', e => {
        if (isAiTurn()) return;
        const p = pos(e);
        e.preventDefault();
        try { cv.canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        if (phase === 'place') {
          dragMode = 'place'; setPlace(p);
          return;
        }
        if (phase !== 'aim') return;
        if (!st.so) {
          for (let i = 0; i < VARS.length; i++) {
            const t = tabRect(i);
            if (p.x >= t.x && p.x <= t.x + t.w && p.y >= t.y - 1 && p.y <= t.y + t.h + 2) {
              if (st.v !== VARS[i].id) switchVariant(VARS[i].id);
              return;
            }
          }
        }
        dragMode = 'aim';
        updateAim(p);
      });
      cv.canvas.addEventListener('pointermove', e => {
        if (!dragMode) return;
        e.preventDefault();
        const p = pos(e);
        if (dragMode === 'place' && phase === 'place') setPlace(p);
        else if (dragMode === 'aim' && phase === 'aim') updateAim(p);
      });
      function endDrag(e) {
        if (!dragMode) return;
        const mode = dragMode; dragMode = null;
        const p = e && typeof e.clientX === 'number' ? pos(e) : null;
        if (mode === 'place' && phase === 'place') {
          if (p) setPlace(p);
          if (placeAt && placeAt.ok) {
            const cue = ballById(0);
            if (cue) { cue.x = placeAt.x; cue.y = placeAt.y; }
            st.bh = 0; placeAt = null; phase = 'aim';
            api.sfx('tap');
            api.setStatus(prompt());
          }
          return;
        }
        if (mode === 'aim' && phase === 'aim') {
          if (aimDrag && aimDrag.power >= 0.12) shoot(aimDrag.ang, aimDrag.power);
          aimDrag = null;
        }
      }
      cv.canvas.addEventListener('pointerup', endDrag);
      cv.canvas.addEventListener('pointercancel', endDrag);

      function switchVariant(v) {
        st.v = v;
        balls = layout(v, st.sd).map(o => ({ id: o.id, x: o.x, y: o.y, vx: 0, vy: 0 }));
        st.grp = [-1, -1]; st.q = [0, 0]; st.sh = [0, 0]; st.bh = 0; st.so = 0; st.b = balls.map(b => [b.id, b.x, b.y]);
        shotInfo = null; popup = null; aimDrag = null; placeAt = null;
        api.sfx('pop');
        beginTurn();
      }

      /* ---------- drawing ---------- */
      function rr(c, x, y, w, h, r) {
        c.beginPath();
        if (c.roundRect) c.roundRect(x, y, w, h, r);
        else c.rect(x, y, w, h);
      }
      function aimPoint(ang) {
        const cue = ballById(0);
        if (!cue) return null;
        const dx = Math.cos(ang), dy = Math.sin(ang);
        let t = 0, hitBall = null;
        while (t < 78) {
          t += 0.6;
          const px = cue.x + dx * t, py = cue.y + dy * t;
          for (const b of balls) {
            if (b.id === 0) continue;
            if (Math.hypot(b.x - px, b.y - py) <= 2 * R) { hitBall = { x: px, y: py, id: b.id }; break; }
          }
          if (hitBall) break;
          if (px < TX0 + R || px > TX1 - R || py < TY0 + R || py > TY1 - R) break;
        }
        return { len: t, ghost: hitBall };
      }
      function drawBall(b, px, py, r) {
        const id = b.id;
        // shadow
        ctx.fillStyle = 'rgba(0,0,0,.35)';
        ctx.beginPath(); ctx.ellipse(px + r * 0.18, py + r * 0.28, r * 0.98, r * 0.9, 0, 0, Math.PI * 2); ctx.fill();
        // body
        const g = ctx.createRadialGradient(px - r * 0.35, py - r * 0.4, r * 0.08, px, py, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.28, id === 0 ? '#f8fafc' : bc(id));
        g.addColorStop(0.82, id === 0 ? '#e2e8f0' : bc(id));
        g.addColorStop(1, 'rgba(0,0,0,.55)');
        ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
        if (isStripe(id)) {
          // white cap top and bottom, colour band in the middle stays from body gradient
          ctx.save();
          ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.clip();
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(px - r, py - r, 2 * r, r * 0.58);
          ctx.fillRect(px - r, py + r * 0.42, 2 * r, r * 0.6);
          ctx.restore();
          ctx.fillStyle = 'rgba(255,255,255,.55)';
          ctx.beginPath(); ctx.ellipse(px - r * 0.34, py - r * 0.4, r * 0.26, r * 0.16, -0.6, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(255,255,255,.6)';
          ctx.beginPath(); ctx.ellipse(px - r * 0.34, py - r * 0.4, r * 0.26, r * 0.16, -0.6, 0, Math.PI * 2); ctx.fill();
        }
        ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = Math.max(1, r * 0.09);
        ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.stroke();
        if (id > 0) {
          const dr = r * 0.52;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(px, py, dr, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#111827';
          ctx.font = '800 ' + Math.max(7, Math.round(dr * 1.35)) + 'px -apple-system, system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(String(id), px, py + dr * 0.08);
          ctx.textBaseline = 'alphabetic';
        }
      }

      function draw() {
        if (!W || !H) return;
        ctx.clearRect(0, 0, W, H);
        // backdrop
        const bgg = ctx.createLinearGradient(0, 0, 0, H);
        bgg.addColorStop(0, '#1c1410'); bgg.addColorStop(0.5, '#2b1d13'); bgg.addColorStop(1, '#140e0a');
        ctx.fillStyle = bgg; ctx.fillRect(0, 0, W, H);

        // wooden frame
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 14 * sc; ctx.shadowOffsetY = 5 * sc;
        const fg = ctx.createLinearGradient(0, Y(13), 0, Y(167));
        fg.addColorStop(0, '#a8703a'); fg.addColorStop(0.5, '#7a4b21'); fg.addColorStop(1, '#5c3616');
        ctx.fillStyle = fg;
        rr(ctx, X(2), Y(13), X(98) - X(2), Y(167) - Y(13), 5 * sc); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = 'rgba(255,220,170,.28)'; ctx.lineWidth = Math.max(1, 0.45 * sc);
        rr(ctx, X(2.6), Y(13.6), X(97.4) - X(2.6), Y(166.4) - Y(13.6), 4.5 * sc); ctx.stroke();

        // felt
        const fg2 = ctx.createRadialGradient(X(50), Y(86), 10 * sc, X(50), Y(88), 90 * sc);
        fg2.addColorStop(0, '#1f8a58'); fg2.addColorStop(0.6, '#157048'); fg2.addColorStop(1, '#0d4f33');
        ctx.fillStyle = fg2;
        ctx.fillRect(X(TX0), Y(TY0), X(TX1) - X(TX0), Y(TY1) - Y(TY0));
        // felt inner shadow
        ctx.save();
        ctx.beginPath(); ctx.rect(X(TX0), Y(TY0), X(TX1) - X(TX0), Y(TY1) - Y(TY0)); ctx.clip();
        ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2.4 * sc;
        ctx.strokeRect(X(TX0) - 0.4 * sc, Y(TY0) - 0.4 * sc, X(TX1) - X(TX0) + 0.8 * sc, Y(TY1) - Y(TY0) + 0.8 * sc);
        ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 0.8 * sc;
        ctx.strokeRect(X(TX0) + 1.4 * sc, Y(TY0) + 1.4 * sc, X(TX1) - X(TX0) - 2.8 * sc, Y(TY1) - Y(TY0) - 2.8 * sc);
        ctx.restore();

        // foot spot + head string dot
        ctx.fillStyle = 'rgba(255,255,255,.35)';
        ctx.beginPath(); ctx.arc(X(SPOT.x), Y(SPOT.y), 0.55 * sc, 0, Math.PI * 2); ctx.fill();

        // pockets
        for (const pk of POCKETS) {
          const px = X(pk.x), py = Y(pk.y), pr = (pk.r + 1.15) * sc;
          const g = ctx.createRadialGradient(px, py, pr * 0.2, px, py, pr);
          g.addColorStop(0, '#000000'); g.addColorStop(0.72, '#050505'); g.addColorStop(1, 'rgba(0,0,0,.65)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(255,220,170,.22)'; ctx.lineWidth = Math.max(1, 0.5 * sc);
          ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.stroke();
        }

        // aim line + ghost + cue stick
        const showAim = (phase === 'aim' && aimDrag) || (aiAim && (phase === 'wait' || phase === 'run'));
        const aimNow = phase === 'aim' && aimDrag ? aimDrag : aiAim;
        if (showAim && aimNow && ballById(0)) {
          const cue = ballById(0);
          const ap = aimPoint(aimNow.ang);
          const dx = Math.cos(aimNow.ang), dy = Math.sin(aimNow.ang);
          ctx.save();
          ctx.setLineDash([1.6 * sc, 1.3 * sc]);
          ctx.strokeStyle = 'rgba(255,255,255,.82)'; ctx.lineWidth = Math.max(1.5, 0.42 * sc);
          ctx.beginPath(); ctx.moveTo(X(cue.x + dx * R), Y(cue.y + dy * R)); ctx.lineTo(X(cue.x + dx * ap.len), Y(cue.y + dy * ap.len)); ctx.stroke();
          ctx.setLineDash([]);
          if (ap.ghost) {
            ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = Math.max(1.4, 0.4 * sc);
            ctx.beginPath(); ctx.arc(X(ap.ghost.x), Y(ap.ghost.y), R * sc, 0, Math.PI * 2); ctx.stroke();
          }
          // power ring
          const pr = (R + 1.7) * sc;
          ctx.lineWidth = Math.max(2, 0.8 * sc); ctx.lineCap = 'round';
          ctx.strokeStyle = 'rgba(0,0,0,.35)';
          ctx.beginPath(); ctx.arc(X(cue.x), Y(cue.y), pr, 0, Math.PI * 2); ctx.stroke();
          const pw = aimNow.power;
          ctx.strokeStyle = pw > 0.72 ? '#ff6b6b' : pw > 0.42 ? '#fbbf24' : '#4ade80';
          ctx.beginPath(); ctx.arc(X(cue.x), Y(cue.y), pr, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * Math.max(0.02, pw)); ctx.stroke();
          // cue stick behind the ball
          const pull = R + 2.2 + pw * 13;
          const sx = X(cue.x - dx * pull), sy = Y(cue.y - dy * pull);
          const ex = X(cue.x - dx * (pull + 46)), ey = Y(cue.y - dy * (pull + 46));
          const sg = ctx.createLinearGradient(sx, sy, ex, ey);
          sg.addColorStop(0, '#f5deb0'); sg.addColorStop(0.08, '#3b82f6'); sg.addColorStop(0.1, '#e8c88c'); sg.addColorStop(0.65, '#b98a4e'); sg.addColorStop(1, '#3f2410');
          ctx.strokeStyle = sg; ctx.lineWidth = 1.75 * sc; ctx.lineCap = 'butt';
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
          ctx.restore();
        }

        // balls
        for (const b of balls) drawBall(b, X(b.x), Y(b.y), R * sc);

        // ball-in-hand ghost
        if (phase === 'place' && placeAt) {
          ctx.save();
          ctx.globalAlpha = 0.85;
          drawBall({ id: 0 }, X(placeAt.x), Y(placeAt.y), R * sc);
          ctx.strokeStyle = placeAt.ok ? '#4ade80' : '#f87171';
          ctx.lineWidth = Math.max(2, 0.7 * sc);
          ctx.beginPath(); ctx.arc(X(placeAt.x), Y(placeAt.y), (R + 1.3) * Math.max(0.92, 1 + Math.sin(pulseT * 6) * 0.08) * sc, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }

        // variant tabs
        for (let i = 0; i < VARS.length; i++) {
          const t = tabRect(i);
          const on = st.v === VARS[i].id;
          const can = phase === 'aim' && !isAiTurn() && !st.so;
          ctx.save();
          ctx.globalAlpha = on ? 1 : can ? 0.86 : 0.5;
          if (on) {
            const tg = ctx.createLinearGradient(X(t.x), 0, X(t.x + t.w), 0);
            tg.addColorStop(0, '#f59e0b'); tg.addColorStop(1, '#fbbf24');
            ctx.fillStyle = tg;
          } else ctx.fillStyle = 'rgba(255,255,255,.13)';
          rr(ctx, X(t.x), Y(t.y), X(t.w) - X(0), Y(t.y + t.h) - Y(t.y), (t.h / 2) * sc); ctx.fill();
          ctx.fillStyle = on ? '#231404' : '#f8fafc';
          ctx.font = '800 ' + Math.round(4.0 * sc) + 'px -apple-system, system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(VARS[i].name, X(t.x + t.w / 2), Y(t.y + t.h / 2) + 0.15 * sc);
          ctx.restore();
        }
        ctx.textBaseline = 'alphabetic';

        // popup
        if (popup) {
          const p = popup;
          const a = p.t < 0.12 ? p.t / 0.12 : p.t > 0.72 ? Math.max(0, 1 - (p.t - 0.72) / 0.26) : 1;
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, a));
          const fs = Math.round(5.4 * sc);
          ctx.font = '900 ' + fs + 'px -apple-system, system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          const tw = ctx.measureText(p.text).width;
          const by = Y(72);
          const bw = Math.min(W - 16, tw + 10 * sc);
          ctx.fillStyle = 'rgba(8,10,20,.78)';
          rr(ctx, W / 2 - bw / 2, by - fs * 0.75, bw, fs * 1.5, fs * 0.75); ctx.fill();
          ctx.fillStyle = p.col;
          ctx.fillText(p.text, W / 2, by + 0.2 * sc);
          ctx.restore();
          ctx.textBaseline = 'alphabetic';
        }

        // prompt under the table
        const ptxt = phase === 'over' ? '' : (isAiTurn() ? (api.names[1] || 'Rival') + ' is lining up…' : prompt());
        if (ptxt) {
          ctx.font = '700 ' + Math.round(3.1 * sc) + 'px -apple-system, system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = 'rgba(255,255,255,.72)';
          ctx.fillText(ptxt, W / 2, Y(175.5));
          ctx.textBaseline = 'alphabetic';
        }
      }

      /* ---------- boot ---------- */
      updHud();
      beginTurn();
      window.__bs = {
        st: st,
        get phase() { return phase; },
        get balls() { return balls.map(b => ({ id: b.id, x: b.x, y: b.y })); },
        get shotDone() { return !!st.so; },
        shoot: shoot, beginTurn: beginTurn, switchVariant: switchVariant,
        resolveShot: resolveShot,
        forceShot: function (info) {
          phase = 'run'; shotInfo = { first: info.first === undefined ? null : info.first, potted: (info.potted || []).slice(), scratch: !!info.scratch, t: 0 };
          for (const id of shotInfo.potted) {
            for (let i = 0; i < balls.length; i++) if (balls[i].id === id) { balls.splice(i, 1); break; }
          }
          if (shotInfo.scratch) for (let i = 0; i < balls.length; i++) if (balls[i].id === 0) { balls.splice(i, 1); break; }
          st.so = 1;
          stopAll();
          resolveShot();
        },
        step: step, stopAll: stopAll, findShot: findShot, aiPick: aiPick, layout: layout,
        POCKETS: POCKETS, TX0: TX0, TX1: TX1, TY0: TY0, TY1: TY1, R: R,
        geom: () => ({ sc: sc, ox: ox, oy: oy, W: W, H: H })
      };

      api.loop(dt => {
        pulseT += dt;
        if (popup) { popup.t += dt; if (popup.t > 1.05) popup = null; }
        if (phase === 'run') {
          if (shotInfo) shotInfo.t += dt;
          acc += Math.min(dt, 0.05);
          let guard = 0;
          while (acc >= SUB && guard < 40) { acc -= SUB; guard++; step(SUB); }
          if (phase === 'run' && (allStopped() || (shotInfo && shotInfo.t > 16))) {
            stopAll();
            resolveShot();
          }
        }
        draw();
      });
    }
  };
})();
