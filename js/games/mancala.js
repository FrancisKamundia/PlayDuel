/* PlayDuel — Mancala (Kalah): six pits and a store each, four stones per pit, most stones in your store wins */
(function () {
  'use strict';
  const Wl = 100, Hl = 182;
  const PIT_R = 4.6, STONE_R = 0.95;
  const COL = ['#ff7a45', '#4da3ff'], COLD = ['#c2461a', '#1f66b8'];
  const STONE_COLS = ['#f6c05a', '#eaa23e', '#ffd47a', '#e8b04c', '#f2b655'];
  const PIT_X0 = 26.67, PIT_DX = 9.333, PIT_TOP = 62, PIT_BOT = 122;

  function pitCenter(idx) {
    if (idx === 6) return { x: 86, y: 92 };
    if (idx === 13) return { x: 14, y: 92 };
    if (idx >= 0 && idx <= 5) return { x: PIT_X0 + idx * PIT_DX, y: PIT_BOT };
    if (idx >= 7 && idx <= 12) return { x: PIT_X0 + (12 - idx) * PIT_DX, y: PIT_TOP };
    return { x: 0, y: 0 };
  }
  const ownPit = (t, i) => t === 0 ? (i >= 0 && i <= 5) : (i >= 7 && i <= 12);
  const storeOf = t => t === 0 ? 6 : 13;
  const pitSum = (b, t) => { let s = 0; for (let i = 0; i < 14; i++) if (ownPit(t, i)) s += b[i]; return s; };

  function applyMove(b, t, pit) {
    const nb = b.slice();
    const myStore = storeOf(t), opStore = t === 0 ? 13 : 6;
    let stones = nb[pit]; nb[pit] = 0;
    let i = pit;
    while (stones > 0) {
      i = (i + 1) % 14;
      if (i === opStore) continue;
      nb[i]++; stones--;
    }
    let extra = false, capture = 0;
    if (i === myStore) extra = true;
    else if (ownPit(t, i) && nb[i] === 1 && nb[12 - i] > 0) {
      capture = 1 + nb[12 - i];
      nb[myStore] += capture; nb[i] = 0; nb[12 - i] = 0;
    }
    return { b: nb, dest: i, extra: extra, capture: capture };
  }

  function normState(s) {
    const ok = s && Array.isArray(s.b) && s.b.length === 14 &&
      s.b.every(n => typeof n === 'number' && n >= 0 && n <= 48 && Math.floor(n) === n) &&
      (s.t === 0 || s.t === 1);
    if (!ok) return null;
    let sum = 0; for (let i = 0; i < 14; i++) sum += s.b[i];
    if (sum !== 48) return null;
    return { b: s.b.slice(), t: s.t };
  }

  window.PD_GAMES = window.PD_GAMES || {};
  window.PD_GAMES.mancala = {
    id: 'mancala',
    newState() { return { b: [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0], t: 0 }; },
    mount(stage, api) {
      const st = normState(api.state) || { b: [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0], t: 0 };
      let W = 0, H = 0, ox = 0, oy = 0, sc = 1;
      const cv = api.fitCanvas(onResize);
      const ctx = cv.ctx;
      function onResize(w, h) {
        W = w; H = h;
        sc = Math.min(w / Wl, h / Hl);
        ox = (w - Wl * sc) / 2; oy = (h - Hl * sc) / 2;
      }
      const X = x => ox + x * sc, Y = y => oy + y * sc;

      let phase = 'turn';   // turn | sow | wait | over
      let fly = null;       // {from, to, t}
      let popup = null;     // {text, x, y, t}
      let bump = new Float32Array(14);
      let pulseT = 0;
      let hoverPit = -1;

      const isAiTurn = () => api.mode === 'ai' && st.t === 1;
      const store = i => st.b[storeOf(i)];

      function updHud() {
        api.setScores([st.b[6], st.b[13]]);
        for (let t = 0; t < 2; t++) api.setLabel(t, pitSum(st.b, t) + ' in pits');
      }

      function snapshot() { return { b: st.b.slice(), t: st.t }; }

      function showPopup(text, x, y) { popup = { text: text, x: x, y: y, t: 0 }; }

      /* ---------- flow ---------- */
      function beginTurn() {
        phase = 'turn'; fly = null;
        api.setTurn(st.t);
        updHud();
        if (isAiTurn()) { api.setStatus(api.names[1] + ' is thinking…'); aiTurn(); return; }
        api.setStatus((api.mode === 'pass' ? api.names[st.t] + ' — ' : '') + 'Tap one of your pits to sow its stones');
      }

      function finish() {
        phase = 'over';
        const w = st.b[6] > st.b[13] ? 0 : st.b[13] > st.b[6] ? 1 : null;
        api.sfx('win');
        api.gameOver({ winner: w, detail: st.b[6] + ' – ' + st.b[13] + ' stones' });
      }

      function sweepAndFinish() {
        for (let t = 0; t < 2; t++) {
          for (let i = 0; i < 14; i++) if (ownPit(t, i) && st.b[i] > 0) { st.b[storeOf(t)] += st.b[i]; st.b[i] = 0; }
        }
        updHud();
        finish();
      }

      async function playMove(pit) {
        const me = st.t;
        const myStore = storeOf(me), opStore = me === 0 ? 13 : 6;
        phase = 'sow';
        api.setStatus('');
        let i = pit, stones = st.b[pit];
        st.b[pit] = 0;
        bump[pit] = 1;
        api.sfx('tap'); api.haptic(8);
        let from = pit, last = pit;
        while (stones > 0) {
          i = (i + 1) % 14;
          if (i === opStore) continue;
          fly = { from: from, to: i, t: 0 };
          await api.wait(112);
          if (!api.alive || phase === 'over') return;
          st.b[i]++; stones--; from = i; last = i;
          bump[i] = 1;
          fly = null;
          api.sfx('tick');
        }
        let extra = false, cap = 0;
        if (last === myStore) extra = true;
        else if (ownPit(me, last) && st.b[last] === 1 && st.b[12 - last] > 0) {
          cap = 1 + st.b[12 - last];
          st.b[myStore] += cap; st.b[last] = 0; st.b[12 - last] = 0;
          const c = pitCenter(myStore);
          showPopup('CAPTURE +' + cap, c.x, c.y - 8);
          api.sfx('score'); api.haptic(14);
        }
        if (extra) {
          const c = pitCenter(myStore);
          showPopup('EXTRA TURN', c.x, c.y - 8);
          api.sfx('pop');
        }
        updHud();
        await api.wait(extra || cap ? 620 : 220);
        if (!api.alive || phase === 'over') return;
        if (pitSum(st.b, 0) === 0 || pitSum(st.b, 1) === 0) { sweepAndFinish(); return; }
        const next = extra ? me : 1 - me;
        st.t = next;
        const r = await api.betweenTurns(snapshot(), next, extra ? { extra: true } : undefined);
        if (!api.alive || phase === 'over') return;
        if (r === 'blocked') return;
        beginTurn();
      }

      /* ---------- AI ---------- */
      function aiPick() {
        let bestV = -1e9, bestPit = -1;
        for (let i = 7; i <= 12; i++) {
          if (st.b[i] === 0) continue;
          const res = applyMove(st.b, 1, i);
          const gain = res.b[13] - st.b[13];
          const v = gain + (res.capture ? 1.1 : 0) + (res.extra ? 1.6 : 0) + api.rand() * 0.3;
          if (v > bestV) { bestV = v; bestPit = i; }
        }
        return bestPit;
      }
      async function aiTurn() {
        phase = 'wait';
        await api.wait(750);
        if (!api.alive || phase === 'over') return;
        if (pitSum(st.b, 1) === 0) { sweepAndFinish(); return; }
        const pit = aiPick();
        if (pit < 0) { sweepAndFinish(); return; }
        playMove(pit);
      }

      /* ---------- input ---------- */
      function pos(e) {
        const r = cv.canvas.getBoundingClientRect();
        return { x: (e.clientX - r.left - ox) / sc, y: (e.clientY - r.top - oy) / sc };
      }
      function pitAt(p) {
        for (let k = 0; k < 6; k++) {
          const idx = st.t === 0 ? k : 12 - k;
          const c = pitCenter(idx);
          if (Math.hypot(p.x - c.x, p.y - c.y) <= PIT_R + 0.5) return idx;
        }
        return -1;
      }
      cv.canvas.addEventListener('pointerdown', e => {
        if (phase !== 'turn' || isAiTurn()) return;
        e.preventDefault();
        const idx = pitAt(pos(e));
        if (idx >= 0 && st.b[idx] > 0) playMove(idx);
      });
      cv.canvas.addEventListener('pointermove', e => {
        if (phase !== 'turn' || isAiTurn()) { hoverPit = -1; return; }
        const idx = pitAt(pos(e));
        hoverPit = idx >= 0 && st.b[idx] > 0 ? idx : -1;
      });

      /* ---------- drawing ---------- */
      function stonePos(i, n, rx, ry) {
        if (n <= 1) return { x: 0, y: 0 };
        const t = (i + 0.5) / n;
        const rad = Math.sqrt(t);
        const ang = i * 2.39996 + 0.6;
        return { x: Math.cos(ang) * rad * rx, y: Math.sin(ang) * rad * ry };
      }

      function rr(c, x, y, w, h, r) {
        c.beginPath();
        if (c.roundRect) c.roundRect(x, y, w, h, r);
        else c.rect(x, y, w, h);
      }

      function drawStone(px, py, r, i) {
        const g = ctx.createRadialGradient(px - r * 0.35, py - r * 0.4, r * 0.1, px, py, r);
        g.addColorStop(0, '#fff3d0'); g.addColorStop(0.35, STONE_COLS[i % STONE_COLS.length]); g.addColorStop(1, '#9c6a1d');
        ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
        ctx.strokeStyle = 'rgba(70,40,5,.45)'; ctx.lineWidth = Math.max(0.8, r * 0.14); ctx.stroke();
      }

      function drawStoneCluster(idx, n) {
        const c = pitCenter(idx);
        const px = X(c.x), py = Y(c.y);
        const isStore = idx === 6 || idx === 13;
        const rx = (isStore ? 4.0 : 3.45) * sc, ry = (isStore ? 55 : 3.45) * sc;
        const r = (isStore ? 1.0 : 0.9) * sc * (n > 30 ? 0.86 : 1);
        for (let i = 0; i < n; i++) {
          const o = stonePos(i, n, rx, ry);
          drawStone(px + o.x, py + o.y, r, i + idx * 3);
        }
      }

      function pitShape(cx, cy, r) {
        ctx.beginPath();
        ctx.ellipse(cx, cy, r, r * 0.94, 0, 0, Math.PI * 2);
      }

      function draw() {
        if (!W || !H) return;
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#3a1e10'); bg.addColorStop(0.5, '#5a2f17'); bg.addColorStop(1, '#2c1509');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
        const glow = ctx.createRadialGradient(W / 2, Y(60), 40, W / 2, Y(70), W * 1.25);
        glow.addColorStop(0, 'rgba(255,196,110,.28)'); glow.addColorStop(1, 'rgba(255,196,110,0)');
        ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);

        // board slab
        const bx = X(3), by = Y(15), bw = X(97) - X(3), bh = Y(167) - Y(15);
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 22 * sc; ctx.shadowOffsetY = 7 * sc;
        const wg = ctx.createLinearGradient(0, by, 0, by + bh);
        wg.addColorStop(0, '#e0a862'); wg.addColorStop(0.45, '#c98d48'); wg.addColorStop(1, '#a86c2e');
        ctx.fillStyle = wg;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 8 * sc); else ctx.rect(bx, by, bw, bh);
        ctx.fill();
        ctx.restore();
        // wood grain
        ctx.save();
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 8 * sc); else ctx.rect(bx, by, bw, bh);
        ctx.clip();
        ctx.strokeStyle = 'rgba(110,60,20,.14)'; ctx.lineWidth = Math.max(1, 0.35 * sc);
        for (let i = 0; i < 26; i++) {
          const yy = by + (i + 0.5) * bh / 26;
          ctx.beginPath();
          ctx.moveTo(bx, yy);
          ctx.bezierCurveTo(bx + bw * 0.3, yy + Math.sin(i * 1.7) * 3 * sc, bx + bw * 0.7, yy - Math.sin(i * 2.3) * 3 * sc, bx + bw, yy);
          ctx.stroke();
        }
        ctx.restore();
        // rim
        ctx.strokeStyle = 'rgba(90,45,12,.6)'; ctx.lineWidth = Math.max(2, 0.9 * sc);
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 8 * sc); else ctx.rect(bx, by, bw, bh);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,228,180,.35)'; ctx.lineWidth = Math.max(1, 0.4 * sc);
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx + 0.9 * sc, by + 0.9 * sc, bw - 1.8 * sc, bh - 1.8 * sc, 7 * sc); else ctx.rect(bx, by, bw, bh);
        ctx.stroke();

        // stores (capsules)
        [[13, 14, 92], [6, 86, 92]].forEach(([idx, cx, cy]) => {
          const px = X(cx), py = Y(cy), hw = 6 * sc, hh = 64 * sc;
          const g = ctx.createLinearGradient(px - hw, 0, px + hw, 0);
          g.addColorStop(0, 'rgba(60,28,8,.72)'); g.addColorStop(0.5, 'rgba(38,17,4,.82)'); g.addColorStop(1, 'rgba(70,34,10,.72)');
          ctx.fillStyle = g;
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(px - hw, py - hh, hw * 2, hh * 2, hw); else ctx.rect(px - hw, py - hh, hw * 2, hh * 2);
          ctx.fill();
          ctx.strokeStyle = COL[idx === 6 ? 0 : 1]; ctx.globalAlpha = 0.85; ctx.lineWidth = Math.max(2, 1.1 * sc);
          ctx.stroke(); ctx.globalAlpha = 1;
          // inner top shadow
          ctx.fillStyle = 'rgba(0,0,0,.25)';
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(px - hw, py - hh, hw * 2, 9 * sc, [hw, hw, 0, 0]); else ctx.rect(px - hw, py - hh, hw * 2, 9 * sc);
          ctx.fill();
        });

        // pits (6 top + 6 bottom)
        for (let idx = 0; idx < 14; idx++) {
          if (idx === 6 || idx === 13) continue;
          const c = pitCenter(idx);
          const px = X(c.x), py = Y(c.y), r = PIT_R * sc;
          const g = ctx.createRadialGradient(px - r * 0.25, py - r * 0.3, r * 0.15, px, py, r);
          g.addColorStop(0, 'rgba(120,66,24,.95)'); g.addColorStop(0.55, 'rgba(64,32,10,.95)'); g.addColorStop(1, 'rgba(30,14,4,.98)');
          pitShape(px, py, r); ctx.fillStyle = g; ctx.fill();
          ctx.strokeStyle = 'rgba(255,220,170,.35)'; ctx.lineWidth = Math.max(1, 0.5 * sc); ctx.stroke();
          ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = Math.max(1, 0.5 * sc);
          pitShape(px, py, r * 0.99); ctx.stroke();
        }

        // stones
        for (let idx = 0; idx < 14; idx++) {
          if (st.b[idx] > 0) drawStoneCluster(idx, st.b[idx]);
        }

        // moving stone
        if (fly) {
          const a = pitCenter(fly.from), b = pitCenter(fly.to);
          const t = Math.min(1, fly.t / 0.112);
          const e = t * t * (3 - 2 * t);
          const x = a.x + (b.x - a.x) * e, y = a.y + (b.y - a.y) * e - Math.sin(e * Math.PI) * 7;
          ctx.save();
          ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4;
          drawStone(X(x), Y(y), (a.x > 22 ? 1.25 : 1.4) * sc, 1);
          ctx.restore();
        }

        // landing pulses
        for (let idx = 0; idx < 14; idx++) {
          if (bump[idx] <= 0) continue;
          const c = pitCenter(idx);
          const r = (idx === 6 || idx === 13 ? 10.5 : PIT_R + 1.6) * sc;
          ctx.strokeStyle = 'rgba(255,240,196,' + (bump[idx] * 0.8).toFixed(3) + ')';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          if (idx === 6 || idx === 13) ctx.arc(X(c.x), Y(c.y), r + (1 - bump[idx]) * 10, 0, Math.PI * 2);
          else ctx.ellipse(X(c.x), Y(c.y), r + (1 - bump[idx]) * 8, (r + (1 - bump[idx]) * 8) * 0.94, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // movable pits highlight
        if (phase === 'turn' && !isAiTurn()) {
          for (let k = 0; k < 6; k++) {
            const idx = st.t === 0 ? k : 12 - k;
            if (st.b[idx] === 0) continue;
            const c = pitCenter(idx);
            const active = hoverPit === idx;
            const pr = (PIT_R + 1.15 + Math.sin(pulseT * 4.5 + k) * 0.28 + (active ? 0.35 : 0)) * sc;
            ctx.strokeStyle = COL[st.t];
            ctx.globalAlpha = active ? 0.95 : 0.62;
            ctx.lineWidth = Math.max(2.2, 0.75 * sc);
            ctx.beginPath(); ctx.arc(X(c.x), Y(c.y), pr, 0, Math.PI * 2); ctx.stroke();
            ctx.globalAlpha = 1;
          }
        }

        // owner tags
        ctx.font = '800 ' + Math.round(3.3 * sc) + 'px -apple-system, system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        [[0, PIT_BOT, 0], [1, PIT_TOP, 1]].forEach(([t, yy, ci]) => {
          const nm = (api.names[t] || '').slice(0, 12);
          const tw = ctx.measureText(nm).width / 2 + 3.2 * sc;
          ctx.fillStyle = 'rgba(30,14,4,.55)';
          rr(ctx, X(50) - tw, Y(yy) - 2.6 * sc + (t === 0 ? 19 : -19) * sc, tw * 2, 5.2 * sc, 2.6 * sc); ctx.fill();
          ctx.fillStyle = COL[t];
          ctx.fillText(nm, X(50), Y(yy) + (t === 0 ? 19 : -19) * sc + 0.15 * sc);
        });
        ctx.textBaseline = 'alphabetic';

        // popup
        if (popup) {
          const p = popup;
          const a = p.t < 0.12 ? p.t / 0.12 : Math.max(0, 1 - (p.t - 0.6) / 0.35);
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, a));
          const fs = Math.round(4.3 * sc);
          ctx.font = '900 ' + fs + 'px -apple-system, system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          const py = Y(p.y) - (p.t > 0.12 ? (p.t - 0.12) * 12 * sc : 0);
          const px = Math.max(ctx.measureText(p.text).width / 2 + 8 * sc, Math.min(W - ctx.measureText(p.text).width / 2 - 8 * sc, X(p.x)));
          ctx.lineWidth = Math.max(4, fs * 0.24); ctx.lineJoin = 'round';
          ctx.strokeStyle = 'rgba(40,18,4,.92)';
          ctx.strokeText(p.text, px, py);
          ctx.fillStyle = '#ffe066';
          ctx.fillText(p.text, px, py);
          ctx.restore();
          ctx.textBaseline = 'alphabetic';
        }
      }

      /* ---------- loop ---------- */
      updHud();
      if (pitSum(st.b, 0) === 0 || pitSum(st.b, 1) === 0) {
        sweepAndFinish();
      } else {
        beginTurn();
      }
      window.__mn = { st: st, get phase() { return phase; }, applyMove: applyMove, pitCenter: pitCenter };

      api.loop(dt => {
        pulseT += dt;
        if (fly) fly.t += dt;
        if (popup) { popup.t += dt; if (popup.t > 1) popup = null; }
        for (let i = 0; i < 14; i++) if (bump[i] > 0) bump[i] = Math.max(0, bump[i] - dt * 2.2);
        draw();
      });
    }
  };
})();
