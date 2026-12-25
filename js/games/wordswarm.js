/* PlayDuel — Word Swarm: a 4×4 letter grid, 75 seconds, swipe across touching tiles to hunt words. Both players get the same grid. */
(function () {
  'use strict';
  const RUN_TIME = 75;
  const Lw = 100, Lh = 150;
  const X0 = 8.3, Y0 = 18, CELL = 19.5, GAP = 1.8;
  const COL = ['#fbbf24', '#38bdf8'];
  const DICE = ['AAEERT', 'AEGMNU', 'AELPST', 'ABDJMO', 'ACELRS', 'ADENVZ', 'AEIOUT', 'AFIRSY',
    'ABHLOR', 'CIMOTU', 'CEIPST', 'DHLNOR', 'EIPRSY', 'GNOUVW', 'HMNORU', 'AQUSTY'];

  const ptsFor = len => len <= 3 ? 10 : len === 4 ? 20 : len === 5 ? 35 : len === 6 ? 55 : len === 7 ? 80 : 110;

  function makeGrid(sd) {
    const rng = PD.rng(PD.hash('wsgrid|' + sd));
    const cells = DICE.map(d => d[rng.int(0, d.length - 1)]);
    for (let i = cells.length - 1; i > 0; i--) { const k = rng.int(0, i); const t = cells[i]; cells[i] = cells[k]; cells[k] = t; }
    return cells;
  }

  function normState(s) {
    const ok = s && typeof s.sd === 'number' && isFinite(s.sd) &&
      Array.isArray(s.g) && s.g.length === 16 && s.g.every(c => typeof c === 'string' && /^[A-Z]$/.test(c)) &&
      Array.isArray(s.s) && s.s.length === 2 && s.s.every(n => typeof n === 'number' && isFinite(n) && n >= 0 && n < 99999) &&
      (s.t === 0 || s.t === 1) &&
      Array.isArray(s.dn) && s.dn.length === 2 &&
      Array.isArray(s.w) && s.w.length === 2 && s.w.every(a => Array.isArray(a) && a.every(x => typeof x === 'string' && x.length <= 16));
    if (!ok) return null;
    return {
      sd: s.sd, g: s.g.slice(), s: [Math.round(s.s[0]), Math.round(s.s[1])], t: s.t, dn: [!!s.dn[0], !!s.dn[1]],
      w: [s.w[0].slice(0, 80), s.w[1].slice(0, 80)]
    };
  }

  window.PD_GAMES = window.PD_GAMES || {};
  window.PD_GAMES.wordswarm = {
    id: 'wordswarm',
    newState(seed) {
      const sd = (seed >>> 0) || 1;
      return { sd: sd, g: makeGrid(sd), s: [0, 0], t: 0, dn: [false, false], w: [[], []] };
    },
    mount(stage, api) {
      const DICT = new Set((window.PD_WORDS && window.PD_WORDS.list || '').split(' '));
      const ns = (function () { const sd = (api.seed >>> 0) || 1; return { sd: sd, g: makeGrid(sd), s: [0, 0], t: 0, dn: [false, false], w: [[], []] }; })();
      const st = normState(api.state) || ns;

      let W = 0, H = 0, sc = 3.2, ox = 0, oy = 0;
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
      const cellCx = i => X0 + (i % 4) * (CELL + GAP) + CELL / 2;
      const cellCy = i => Y0 + ((i / 4) | 0) * (CELL + GAP) + CELL / 2;

      let phase = 'run';     // run | wait | over
      let tLeft = RUN_TIME;
      let liveM = 0;
      let path = [];
      let dragging = false;
      let popup = null;      // {text, col, sub, t}
      let flash = 0;         // cell flash timer
      let pulseT = 0;
      let aiShown = 0;

      const isAiTurn = () => api.mode === 'ai' && st.t === 1;
      const snap = () => ({ sd: st.sd, g: st.g.slice(), s: st.s.slice(), t: st.t, dn: st.dn.slice(), w: [st.w[0].slice(), st.w[1].slice()] });

      /* ---------- HUD ---------- */
      function updHud() {
        const a = st.t === 0 ? liveM : st.s[0];
        const b = st.t === 1 ? liveM : st.s[1];
        api.setScores([Math.floor(a), Math.floor(b)]);
        api.setLabel(0, st.w[0].length + (st.w[0].length === 1 ? ' word' : ' words'));
        api.setLabel(1, st.w[1].length + (st.w[1].length === 1 ? ' word' : ' words'));
      }

      /* ---------- flow ---------- */
      function beginTurn() {
        phase = 'run';
        tLeft = RUN_TIME; liveM = 0; path = []; dragging = false; popup = null; aiShown = 0;
        api.setTurn(st.t);
        updHud();
        if (isAiTurn()) { api.setStatus(api.names[1] + ' is hunting words…'); aiTurn(); return; }
        api.setStatus((api.mode === 'pass' ? api.names[st.t] + ' — ' : '') + 'Swipe across touching letters (side or diagonal) — 75 seconds');
        api.sfx('pop');
      }

      function finish() {
        phase = 'over';
        path = []; dragging = false;
        const w = st.s[0] > st.s[1] ? 0 : st.s[1] > st.s[0] ? 1 : null;
        api.sfx('win');
        api.gameOver({ winner: w, detail: st.s[0] + ' – ' + st.s[1] + ' points' });
      }

      async function endRound() {
        const me = st.t;
        st.s[me] = Math.floor(liveM);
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

      function timeUp() {
        if (phase !== 'run') return;
        phase = 'wait';
        path = []; dragging = false;
        popup = { text: "TIME'S UP!", col: '#7df9c6', sub: Math.floor(liveM) + ' pts', t: 0 };
        api.sfx('pop');
        api.wait(950).then(ok => { if (ok && phase !== 'over' && phase === 'wait') endRound(); });
      }

      async function aiTurn() {
        phase = 'wait';
        await api.wait(650);
        if (!api.alive || phase === 'over') return;
        const n = 4 + Math.floor(api.rand() * 11);
        let target = 0;
        for (let i = 0; i < n; i++) {
          const r = api.rand();
          const len = r < 0.36 ? 3 : r < 0.66 ? 4 : r < 0.82 ? 5 : r < 0.92 ? 6 : r < 0.97 ? 7 : 8;
          target += ptsFor(len);
        }
        const steps = 13;
        for (let i = 1; i <= steps; i++) {
          aiShown = Math.round(target * i / steps);
          liveM = aiShown;
          updHud();
          if (i === steps || i % 3 === 0) api.sfx('tick');
          await api.wait(105);
          if (!api.alive || phase === 'over') return;
        }
        await api.wait(360);
        if (!api.alive || phase === 'over') return;
        endRound();
      }

      /* ---------- play ---------- */
      function tryWord(cells) {
        const me = st.t;
        if (phase !== 'run') return { ok: false, why: 'off' };
        let word = '';
        for (const c of cells) word += st.g[c];
        if (word.length < 3) return { ok: false, why: 'short' };
        if (st.w[me].indexOf(word) >= 0) {
          popup = { text: 'ALREADY FOUND', col: '#fca5a5', sub: word, t: 0 };
          api.sfx('err');
          return { ok: false, why: 'dup' };
        }
        if (!DICT.has(word.toLowerCase())) {
          popup = { text: 'NOT A WORD', col: '#fca5a5', sub: word, t: 0 };
          api.sfx('err'); api.haptic(20);
          return { ok: false, why: 'dict' };
        }
        const pts = ptsFor(word.length);
        st.w[me].push(word);
        liveM += pts;
        flash = 1;
        popup = { text: word + '  +' + pts, col: '#fde047', sub: st.w[me].length + (st.w[me].length === 1 ? ' word' : ' words') + ' · ' + Math.floor(liveM) + ' pts', t: 0 };
        api.sfx('score'); api.haptic(16);
        updHud();
        return { ok: true, pts: pts, word: word };
      }

      function cellAt(p) {
        for (let i = 0; i < 16; i++) {
          const x = X0 + (i % 4) * (CELL + GAP), y = Y0 + ((i / 4) | 0) * (CELL + GAP);
          if (p.x >= x && p.x <= x + CELL && p.y >= y && p.y <= y + CELL) return i;
        }
        return -1;
      }
      const adjacent = (a, b) => {
        const af = a % 4, ar = (a / 4) | 0, bf = b % 4, br = (b / 4) | 0;
        return Math.max(Math.abs(af - bf), Math.abs(ar - br)) === 1;
      };
      cv.canvas.addEventListener('pointerdown', e => {
        if (phase !== 'run' || isAiTurn()) return;
        e.preventDefault();
        try { cv.canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        const c = cellAt(pos(e));
        if (c < 0) return;
        dragging = true;
        path = [c];
        api.sfx('tick'); api.haptic(4);
      });
      cv.canvas.addEventListener('pointermove', e => {
        if (!dragging || phase !== 'run') return;
        e.preventDefault();
        const c = cellAt(pos(e));
        if (c < 0) return;
        const n = path.length;
        if (n && path[n - 1] === c) return;
        if (n >= 2 && path[n - 2] === c) { path.pop(); return; }
        if (path.indexOf(c) >= 0) return;
        if (n && !adjacent(path[n - 1], c)) return;
        if (n >= 8) return;
        path.push(c);
        api.sfx('tick'); api.haptic(3);
      });
      function endPath() {
        if (!dragging) return;
        dragging = false;
        const cells = path.slice();
        path = [];
        if (cells.length >= 3) tryWord(cells);
      }
      cv.canvas.addEventListener('pointerup', endPath);
      cv.canvas.addEventListener('pointercancel', endPath);

      /* ---------- solver (used for hints in tests and to sanity-check boards) ---------- */
      let prefixSet = null;
      function allWords(max) {
        if (!prefixSet) {
          prefixSet = new Set();
          for (const w of DICT) for (let i = 1; i <= w.length && i <= 8; i++) prefixSet.add(w.slice(0, i));
        }
        const out = [];
        const seen = {};
        const walk = (i, used, word) => {
          if (out.length >= (max || 400)) return;
          if (word.length >= 3 && DICT.has(word) && !seen[word]) { seen[word] = true; out.push({ word: word.toUpperCase(), cells: used.slice(), pts: ptsFor(word.length) }); }
          if (word.length >= 8) return;
          for (let j = 0; j < 16; j++) {
            if (used.indexOf(j) >= 0 || !adjacent(i, j)) continue;
            const nw = word + st.g[j].toLowerCase();
            if (!prefixSet.has(nw)) continue;
            used.push(j);
            walk(j, used, nw);
            used.pop();
          }
        };
        for (let i = 0; i < 16; i++) {
          const w0 = st.g[i].toLowerCase();
          if (!prefixSet.has(w0)) continue;
          walk(i, [i], w0);
        }
        return out;
      }

      /* ---------- drawing ---------- */
      function rr(x, y, w, h, r) {
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
        else ctx.rect(x, y, w, h);
      }
      function draw() {
        if (!W || !H) return;
        // backdrop
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0a1c3a'); bg.addColorStop(0.55, '#0c2447'); bg.addColorStop(1, '#06122a');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
        const glow = ctx.createRadialGradient(W / 2, Y(58), 10, W / 2, Y(58), W * 0.95);
        glow.addColorStop(0, 'rgba(56,189,248,.22)'); glow.addColorStop(1, 'rgba(56,189,248,0)');
        ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);

        // time bar
        const bx = X(8), bw = X(92) - bx, by = Y(7.5), bh = 2.6 * sc;
        ctx.fillStyle = 'rgba(255,255,255,.12)';
        rr(bx, by, bw, bh, bh / 2); ctx.fill();
        const frac = Math.max(0, tLeft / RUN_TIME);
        if (phase === 'run') {
          const tg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
          tg.addColorStop(0, frac < 0.2 ? '#f87171' : '#38bdf8'); tg.addColorStop(1, frac < 0.2 ? '#fb923c' : '#a78bfa');
          ctx.fillStyle = tg;
          rr(bx, by, Math.max(bh, bw * frac), bh, bh / 2); ctx.fill();
        }
        ctx.font = '800 ' + Math.round(3.2 * sc) + 'px -apple-system, system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        ctx.fillText(Math.ceil(Math.max(0, tLeft)) + 's', X(50), Y(13.6));

        // tiles
        for (let i = 0; i < 16; i++) {
          const x = X(X0 + (i % 4) * (CELL + GAP)), y = Y(Y0 + ((i / 4) | 0) * (CELL + GAP));
          const s = CELL * sc;
          const at = path.indexOf(i);
          const inPath = at >= 0;
          ctx.save();
          ctx.shadowColor = inPath ? 'rgba(251,191,36,.55)' : 'rgba(0,0,0,.45)';
          ctx.shadowBlur = (inPath ? 14 : 8) * sc * 0.6; ctx.shadowOffsetY = 2.2 * sc * 0.6;
          if (inPath) {
            const g = ctx.createLinearGradient(x, y, x, y + s);
            g.addColorStop(0, '#fde68a'); g.addColorStop(1, '#f59e0b');
            ctx.fillStyle = g;
          } else {
            const g = ctx.createLinearGradient(x, y, x, y + s);
            g.addColorStop(0, '#3b82f6'); g.addColorStop(0.5, '#2563eb'); g.addColorStop(1, '#1d4ed8');
            ctx.fillStyle = g;
          }
          rr(x, y, s, s, s * 0.2); ctx.fill();
          ctx.restore();
          // bevel
          ctx.strokeStyle = inPath ? 'rgba(255,255,255,.6)' : 'rgba(191,219,254,.34)';
          ctx.lineWidth = Math.max(1, 0.34 * sc);
          rr(x + 0.4 * sc, y + 0.4 * sc, s - 0.8 * sc, s - 0.8 * sc, s * 0.17); ctx.stroke();
          // letter
          ctx.font = '900 ' + Math.round(10.6 * sc) + 'px -apple-system, system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = inPath ? '#3b2404' : '#ffffff';
          ctx.fillText(st.g[i], x + s / 2, y + s / 2 + 0.4 * sc);
          if (inPath) {
            ctx.font = '800 ' + Math.round(3.0 * sc) + 'px -apple-system, system-ui, sans-serif';
            ctx.fillStyle = 'rgba(59,36,4,.75)';
            ctx.fillText(String(at + 1), x + s * 0.24, y + s * 0.2);
          }
        }

        // path ribbon
        if (path.length > 1) {
          ctx.save();
          ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          ctx.strokeStyle = 'rgba(253,230,138,.55)';
          ctx.lineWidth = 2.6 * sc;
          ctx.beginPath();
          path.forEach((c, k) => { const px = X(cellCx(c)), py = Y(cellCy(c)); if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,.9)';
          ctx.lineWidth = 0.7 * sc;
          ctx.stroke();
          ctx.restore();
        }

        // current word
        const curWord = path.map(c => st.g[c]).join('');
        if (path.length) {
          ctx.font = '900 ' + Math.round(6.2 * sc) + 'px -apple-system, system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          const cw = curWord.length >= 3 && DICT.has(curWord.toLowerCase()) && st.w[st.t].indexOf(curWord) < 0;
          ctx.fillStyle = cw ? '#fde047' : '#ffffff';
          ctx.fillText(curWord, X(50), Y(110.5));
        }

        // found words
        const mine = st.w[st.t] || [];
        if (mine.length) {
          const show = mine.slice(-6);
          ctx.font = '700 ' + Math.round(3.4 * sc) + 'px -apple-system, system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = 'rgba(191,219,254,.8)';
          ctx.fillText(show.join('  ·  '), X(50), Y(120.5));
          if (mine.length > 6) {
            ctx.fillStyle = 'rgba(191,219,254,.55)';
            ctx.fillText('+' + (mine.length - 6) + ' more', X(50), Y(125.5));
          }
        }

        // hint line
        if (phase === 'run' && !isAiTurn()) {
          ctx.font = '700 ' + Math.round(3.1 * sc) + 'px -apple-system, system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = 'rgba(255,255,255,.55)';
          ctx.fillText(path.length ? 'Lift your finger to lock in the word' : 'Swipe over touching letters — 3 letters or more', X(50), Y(139));
        }

        // popup
        if (popup) {
          const p = popup;
          const a = p.t < 0.1 ? p.t / 0.1 : p.t > 0.72 ? Math.max(0, 1 - (p.t - 0.72) / 0.28) : 1;
          const sc2 = p.t < 0.1 ? 0.7 + 0.3 * (p.t / 0.1) : 1;
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, a));
          ctx.translate(W / 2, Y(101));
          ctx.scale(sc2, sc2);
          const fs = Math.round(6.6 * sc);
          ctx.font = '900 ' + fs + 'px -apple-system, system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineWidth = Math.max(5, fs * 0.22); ctx.lineJoin = 'round';
          ctx.strokeStyle = 'rgba(4,10,24,.92)';
          ctx.strokeText(p.text, 0, 0);
          ctx.fillStyle = p.col;
          ctx.fillText(p.text, 0, 0);
          if (p.sub) {
            ctx.font = '800 ' + Math.round(3.6 * sc) + 'px -apple-system, system-ui, sans-serif';
            ctx.lineWidth = Math.max(4, 3.6 * sc * 0.26);
            ctx.strokeText(p.sub, 0, 6.2 * sc);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(p.sub, 0, 6.2 * sc);
          }
          ctx.restore();
          ctx.textBaseline = 'alphabetic';
        }
      }

      /* ---------- boot + hooks ---------- */
      updHud();
      if (st.dn[0] && st.dn[1]) finish();
      else beginTurn();
      window.__ws = {
        st: st,
        get phase() { return phase; },
        get tLeft() { return tLeft; },
        get liveM() { return liveM; },
        get grid() { return st.g; },
        beginTurn: beginTurn, endRound: endRound, timeUp: timeUp,
        tryWord: tryWord, allWords: allWords, ptsFor: ptsFor,
        setTime(v) { tLeft = v; },
        cellCenter: function (i) { const r = cv.canvas.getBoundingClientRect(); return { x: r.left + ox + cellCx(i) * sc, y: r.top + oy + cellCy(i) * sc }; }
      };

      api.loop(dt => {
        pulseT += dt;
        if (phase === 'run') {
          tLeft = Math.max(0, tLeft - dt);
          if (tLeft <= 0) timeUp();
        }
        if (flash > 0) flash = Math.max(0, flash - dt * 2.2);
        if (popup) { popup.t += dt; if (popup.t > 1.05) popup = null; }
        draw();
      });
    }
  };
})();
