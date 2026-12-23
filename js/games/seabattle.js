/* PlayDuel — Sea Battle: hide your fleet, then hunt theirs. Five ships each, hit (or sink) to shoot again. */
(function () {
  'use strict';
  const FLEET = [5, 4, 3, 3, 2];
  const NAMES = ['Carrier', 'Battleship', 'Cruiser', 'Submarine', 'Destroyer'];
  const COL = ['#ff8a3c', '#4da3ff'];

  function cellsOf(s) {
    const out = [];
    for (let k = 0; k < s.l; k++) out.push((s.y + (s.h ? k : 0)) * 10 + (s.x + (s.h ? 0 : k)));
    return out;
  }
  const shipOk = s => s && (s.l === 2 || s.l === 3 || s.l === 4 || s.l === 5) && (s.h === 0 || s.h === 1) &&
    Number.isInteger(s.x) && Number.isInteger(s.y) && s.x >= 0 && s.y >= 0 &&
    (s.h ? s.y + s.l <= 10 && s.x <= 9 : s.x + s.l <= 10 && s.y <= 9);

  function genFleet(rnd) {
    for (let attempt = 0; attempt < 80; attempt++) {
      const ships = [], used = new Uint8Array(100);
      let ok = true;
      for (let i = 0; i < FLEET.length && ok; i++) {
        const l = FLEET[i];
        let placed = false;
        for (let tr = 0; tr < 400 && !placed; tr++) {
          const h = rnd() < 0.5 ? 0 : 1;
          const cand = { x: Math.floor(rnd() * (h ? 10 : 10 - l + 1)), y: Math.floor(rnd() * (h ? 10 - l + 1 : 10)), l: l, h: h };
          const cs = cellsOf(cand);
          let clash = false;
          for (let c = 0; c < cs.length; c++) if (used[cs[c]]) { clash = true; break; }
          if (clash) continue;
          for (let c = 0; c < cs.length; c++) used[cs[c]] = 1;
          ships.push(cand); placed = true;
        }
        if (!placed) ok = false;
      }
      if (ok) return ships;
    }
    return [{ x: 0, y: 0, l: 5, h: 0 }, { x: 0, y: 2, l: 4, h: 0 }, { x: 0, y: 4, l: 3, h: 0 }, { x: 0, y: 6, l: 3, h: 0 }, { x: 0, y: 8, l: 2, h: 0 }];
  }
  function normFleet(fl) {
    if (!Array.isArray(fl) || fl.length !== FLEET.length) return null;
    const used = new Uint8Array(100), out = [];
    for (let i = 0; i < fl.length; i++) {
      const s = fl[i];
      if (!shipOk(s)) return null;
      const cs = cellsOf(s);
      for (let c = 0; c < cs.length; c++) { if (used[cs[c]]) return null; used[cs[c]] = 1; }
      out.push({ x: s.x, y: s.y, l: s.l, h: s.h });
    }
    if (out.map(s => s.l).sort().join(',') !== '2,3,3,4,5') return null;
    return out;
  }
  function normState(s) {
    if (!s || typeof s.p !== 'number' || s.p < 0 || s.p > 2 || Math.floor(s.p) !== s.p || (s.t !== 0 && s.t !== 1)) return null;
    if (!Array.isArray(s.f) || s.f.length !== 2 || !Array.isArray(s.sh) || s.sh.length !== 2) return null;
    const out = { p: s.p, t: s.t, f: [[], []], sh: [[], []] };
    for (let q = 0; q < 2; q++) {
      const sh = s.sh[q];
      if (!Array.isArray(sh) || sh.length !== 100 || !sh.every(v => v === 0 || v === 1 || v === 2)) return null;
      out.sh[q] = sh.slice();
      if (s.p > q) {
        const fl = normFleet(s.f[q]);
        if (!fl) return null;
        out.f[q] = fl;
      }
    }
    return out;
  }

  function shipAt(fleet, cell) {
    for (let i = 0; i < fleet.length; i++) if (cellsOf(fleet[i]).indexOf(cell) >= 0) return i;
    return -1;
  }
  function shipSunk(fleet, i, sh) {
    return cellsOf(fleet[i]).every(c => sh[c] === 2);
  }
  function sunkCount(fleet, sh) {
    let n = 0;
    for (let i = 0; i < fleet.length; i++) if (shipSunk(fleet, i, sh)) n++;
    return n;
  }
  function fleetAlive(fleet, sh) {
    for (let i = 0; i < fleet.length; i++) if (!shipSunk(fleet, i, sh)) return true;
    return false;
  }

  window.PD_GAMES = window.PD_GAMES || {};
  window.PD_GAMES.seabattle = {
    id: 'seabattle',
    newState() { return { p: 0, t: 0, f: [[], []], sh: [new Array(100).fill(0), new Array(100).fill(0)] }; },
    mount(stage, api) {
      const st = normState(api.state) || { p: 0, t: 0, f: [[], []], sh: [new Array(100).fill(0), new Array(100).fill(0)] };
      let W = 0, H = 0, cell = 28, gx = 40, ty = 40, by = 360, gw = 280;
      let bar = null, isAiTurn = () => false;
      const cv = api.fitCanvas(onResize);
      const ctx = cv.ctx;
      function onResize(w, h) {
        W = w; H = h;
        cell = Math.floor(Math.min((w - 26) / 10, (h - 96) / 20.45));
        gw = cell * 10;
        gx = Math.round((w - gw) / 2);
        ty = Math.round((h - (cell * 20 + 46)) / 2) + 6;
        by = ty + gw + 46;
        syncBar();
      }
      let phase = 'place';  // place | fight | over
      let fx = [];          // {cell, t, hit}
      let popup = null;     // {text, t, big, hit}
      let hoverCell = -1;
      let waveT = 0;
      isAiTurn = () => api.mode === 'ai' && st.t === 1;

      /* ---------- placement buttons ---------- */
      bar = document.createElement('div');
      bar.style.cssText = 'position:absolute;left:0;right:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:11px;padding:0 34px;z-index:3;pointer-events:none;box-sizing:border-box;';
      bar.innerHTML = '<p style="margin:0;font-size:12px;font-weight:700;color:rgba(226,238,255,.85);text-align:center;line-height:1.4;max-width:280px">Shuffle until you like your layout, then set sail.</p>' +
        '<div style="display:flex;gap:10px;width:100%;max-width:270px;pointer-events:auto">' +
        '<button class="btn sm" id="sbShuffle" style="flex:1;background:rgba(255,255,255,.92)">🎲 Shuffle</button>' +
        '<button class="btn sm primary" id="sbReady" style="flex:1">⛵ Set sail</button></div>';
      stage.appendChild(bar);
      api.cleanup(() => bar.remove());
      function syncBar() {
        if (!bar) return;
        bar.style.top = ty + 'px';
        bar.style.height = gw + 'px';
        bar.style.display = (phase === 'place' && !isAiTurn() && !(st.p >= 2)) ? 'flex' : 'none';
      }
      bar.querySelector('#sbShuffle').addEventListener('click', e => {
        e.stopPropagation();
        if (phase !== 'place' || st.p >= 2 || isAiTurn()) return;
        st.f[st.p] = genFleet(() => api.rand());
        api.sfx('tap'); api.haptic(8);
      });
      bar.querySelector('#sbReady').addEventListener('click', e => {
        e.stopPropagation();
        if (phase !== 'place' || st.p >= 2 || isAiTurn()) return;
        readyUp();
      });

      /* ---------- HUD ---------- */
      function updHud() {
        if (st.p < 2) {
          api.setScores([null, null]);
          api.setLabel(0, st.p === 0 ? 'placing fleet' : 'fleet ready');
          api.setLabel(1, st.p < 2 ? (st.p === 1 ? 'placing fleet' : 'waiting') : 'fleet ready');
          return;
        }
        const s0 = sunkCount(st.f[1], st.sh[0]), s1 = sunkCount(st.f[0], st.sh[1]);
        api.setScores([s0 + '/5', s1 + '/5']);
        api.setLabel(0, 'fleet ' + (5 - s1) + ' afloat');
        api.setLabel(1, 'fleet ' + (5 - s0) + ' afloat');
      }
      const snap = () => JSON.parse(JSON.stringify(st));

      /* ---------- flow ---------- */
      function beginTurn() {
        fx = []; popup = null;
        api.setTurn(st.t);
        updHud();
        if (st.p < 2) {
          phase = 'place';
          if (isAiTurn()) { syncBar(); api.setStatus(api.names[1] + ' is hiding its fleet…'); aiPlace(); return; }
          syncBar();
          api.setStatus((api.mode === 'pass' ? api.names[st.t] + ' — ' : '') + 'Arrange your fleet, then tap Set sail');
          return;
        }
        phase = 'fight';
        syncBar();
        if (isAiTurn()) { api.setStatus(api.names[1] + ' is taking aim…'); aiTurn(); return; }
        api.setStatus((api.mode === 'pass' ? api.names[st.t] + ' — ' : '') + 'Tap a square in Enemy Waters to fire');
      }

      async function readyUp() {
        phase = 'wait';
        syncBar();
        if (!st.f[st.p] || st.f[st.p].length !== FLEET.length) st.f[st.p] = genFleet(() => api.rand());
        api.sfx('pop'); api.haptic(10);
        st.p += 1;
        if (st.p === 1) {
          st.t = 1;
          updHud();
          api.setStatus('');
          const r = await api.betweenTurns(snap(), 1);
          if (!api.alive || phase === 'over') return;
          if (r === 'blocked') return;
          beginTurn();
          return;
        }
        // both fleets placed → player 0 fires first
        st.t = 0;
        updHud();
        api.setStatus('');
        const r = await api.betweenTurns(snap(), 0);
        if (!api.alive || phase === 'over') return;
        if (r === 'blocked') return;
        beginTurn();
      }

      function resolve(c, shooter) {
        const sh = st.sh[shooter], tgt = st.f[1 - shooter];
        if (sh[c] !== 0) return null;
        const si = shipAt(tgt, c);
        sh[c] = si >= 0 ? 2 : 1;
        let sunk = false, ended = false;
        if (si >= 0) {
          sunk = shipSunk(tgt, si, sh);
          ended = !fleetAlive(tgt, sh);
        }
        return { hit: si >= 0, sunk: sunk, ended: ended, name: si >= 0 ? NAMES[si] : '' };
      }

      async function shootCell(c) {
        if (phase === 'over') return;
        const me = st.t;
        const res = resolve(c, me);
        if (!res) return;
        fx.push({ cell: c, t: 0, hit: res.hit });
        if (res.hit) {
          api.sfx('pop'); api.haptic(18);
          popup = { text: res.ended ? 'FLEET DESTROYED!' : res.sunk ? 'SUNK THE ' + res.name.toUpperCase() + '!' : 'HIT!', t: 0, big: true, hit: true };
          if (res.sunk) { api.sfx('sink'); api.haptic(35); }
        } else {
          api.sfx('err'); api.haptic(6);
          popup = { text: 'MISS', t: 0, big: false, hit: false };
        }
        updHud();
        if (res.ended) {
          phase = 'over';
          syncBar();
          await api.wait(950);
          if (!api.alive) return;
          api.gameOver({ winner: me, detail: (5 - sunkCount(st.f[1], st.sh[0])) + ' – ' + (5 - sunkCount(st.f[0], st.sh[1])) + ' ships left' });
          return;
        }
        if (res.hit) {
          // same shooter goes again
          const waitMs = res.sunk ? 1050 : 560;
          await api.wait(waitMs);
          if (!api.alive || phase === 'over') return;
          if (isAiTurn()) { aiTurn(); return; }
          phase = 'fight';
          api.setStatus((api.mode === 'pass' ? api.names[me] + ' — ' : '') + (res.sunk ? 'Ship sunk! ' : 'Hit! ') + 'Fire again at Enemy Waters');
          return;
        }
        // miss → hand over
        await api.wait(520);
        if (!api.alive || phase === 'over') return;
        st.t = 1 - me;
        const r = await api.betweenTurns(snap(), st.t);
        if (!api.alive || phase === 'over') return;
        if (r === 'blocked') return;
        beginTurn();
      }

      /* ---------- AI ---------- */
      async function aiPlace() {
        phase = 'wait';
        await api.wait(950);
        if (!api.alive || phase === 'over') return;
        st.f[1] = genFleet(() => api.rand());
        st.p = 2;
        st.t = 0;
        updHud();
        api.setStatus('');
        const r = await api.betweenTurns(snap(), 0);
        if (!api.alive || phase === 'over') return;
        if (r === 'blocked') return;
        beginTurn();
      }

      function aiPickCell() {
        const sh = st.sh[1], fleet = st.f[0];
        const cands = [];
        // target cells around hits on ships that are not yet sunk
        for (let i = 0; i < 100; i++) {
          if (sh[i] !== 2) continue;
          const si = shipAt(fleet, i);
          if (si < 0 || shipSunk(fleet, si, sh)) continue;
          const r = Math.floor(i / 10), c = i % 10;
          [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].forEach(([rr, cc]) => {
            if (rr < 0 || rr > 9 || cc < 0 || cc > 9) return;
            const j = rr * 10 + cc;
            if (sh[j] === 0) cands.push(j);
          });
        }
        // line bonus: cells that align with another hit on the same row/col go first
        if (cands.length) {
          const line = cands.filter(j => {
            const r = Math.floor(j / 10), c = j % 10;
            let n = 0;
            if (c > 0 && sh[j - 1] === 2) n++;
            if (c < 9 && sh[j + 1] === 2) n++;
            if (r > 0 && sh[j - 10] === 2) n++;
            if (r < 9 && sh[j + 10] === 2) n++;
            return n > 0;
          });
          const pool = line.length && api.rand() < 0.8 ? line : cands;
          return pool[Math.floor(api.rand() * pool.length)];
        }
        // hunt on a checkerboard parity
        const par = [], any = [];
        for (let i = 0; i < 100; i++) {
          if (sh[i] !== 0) continue;
          any.push(i);
          if ((Math.floor(i / 10) + i % 10) % 2 === 0) par.push(i);
        }
        const pool = par.length ? par : any;
        if (!pool.length) return -1;
        return pool[Math.floor(api.rand() * pool.length)];
      }

      async function aiTurn() {
        phase = 'wait';
        await api.wait(780);
        if (!api.alive || phase === 'over' || st.p < 2) return;
        const c = aiPickCell();
        if (c < 0) return;
        api.setStatus(api.names[1] + ' fires…');
        shootCell(c);
      }

      /* ---------- input ---------- */
      function pos(e) {
        const r = cv.canvas.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
      }
      function cellAt(p) {
        const c = Math.floor((p.x - gx) / cell), r = Math.floor((p.y - ty) / cell);
        if (c < 0 || c > 9 || r < 0 || r > 9) return -1;
        return r * 10 + c;
      }
      cv.canvas.addEventListener('pointermove', e => {
        hoverCell = (phase === 'fight' && !isAiTurn()) ? cellAt(pos(e)) : -1;
      });
      cv.canvas.addEventListener('pointerleave', () => { hoverCell = -1; });
      cv.canvas.addEventListener('pointerdown', e => {
        if (phase !== 'fight' || isAiTurn()) return;
        e.preventDefault();
        const c = cellAt(pos(e));
        if (c >= 0) shootCell(c);
      });

      /* ---------- drawing ---------- */
      function rr(x, y, w, h, r) {
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
        else ctx.rect(x, y, w, h);
      }

      function drawWaves() {
        ctx.save();
        ctx.strokeStyle = 'rgba(160,205,255,.07)'; ctx.lineWidth = 1.4;
        for (let k = 0; k < 9; k++) {
          const yy = (k + 0.5) * H / 9;
          ctx.beginPath();
          for (let x = 0; x <= W; x += 12) {
            const y = yy + Math.sin(x * 0.035 + waveT * 0.9 + k * 1.7) * 5;
            if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      function drawShip(hull, colTop, colBot, edge) {
        // hull: {x, y, w, h} css px
        const x = hull.x, y = hull.y, w = hull.w, h = hull.h;
        const rad = Math.min(w, h) * 0.42;
        const g = ctx.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, colTop); g.addColorStop(1, colBot);
        ctx.fillStyle = 'rgba(0,0,0,.28)';
        rr(x + 1.5, y + 2.5, w, h, rad); ctx.fill();
        ctx.fillStyle = g;
        rr(x, y, w, h, rad); ctx.fill();
        ctx.strokeStyle = edge; ctx.lineWidth = 1.4; ctx.stroke();
        // deck ridge
        ctx.fillStyle = 'rgba(255,255,255,.22)';
        if (w >= h) rr(x + 4, y + h * 0.24, w - 8, Math.max(1.5, h * 0.14), 2); else rr(x + w * 0.24, y + 4, Math.max(1.5, w * 0.14), h - 8, 2);
        ctx.fill();
      }

      function shipHull(s, gy, pad) {
        if (s.h) return { x: gx + s.x * cell + pad, y: gy + s.y * cell + pad, w: cell - pad * 2, h: s.l * cell - pad * 2 };
        return { x: gx + s.x * cell + pad, y: gy + s.y * cell + pad, w: s.l * cell - pad * 2, h: cell - pad * 2 };
      }

      function drawHitMark(cx, cy, sz) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(60,10,5,.75)'; ctx.lineWidth = sz * 0.3;
        ctx.beginPath(); ctx.moveTo(cx - sz, cy - sz); ctx.lineTo(cx + sz, cy + sz); ctx.moveTo(cx + sz, cy - sz); ctx.lineTo(cx - sz, cy + sz); ctx.stroke();
        ctx.strokeStyle = '#ffe3a3'; ctx.lineWidth = sz * 0.16;
        ctx.beginPath(); ctx.moveTo(cx - sz, cy - sz); ctx.lineTo(cx + sz, cy + sz); ctx.moveTo(cx + sz, cy - sz); ctx.lineTo(cx - sz, cy + sz); ctx.stroke();
        ctx.restore();
      }

      function drawGrid(gy, own) {
        const shooter = own ? 1 - st.t : st.t;
        const shots = own ? st.sh[1 - st.t] : st.sh[st.t];
        const fleet = own ? st.f[st.t] : null;
        const enemyFleet = own ? null : st.f[1 - st.t];
        void shooter;
        // sea bed
        ctx.save();
        rr(gx - 4, gy - 4, gw + 8, gw + 8, 12);
        ctx.fillStyle = own ? 'rgba(7,26,60,.62)' : 'rgba(6,22,54,.72)';
        ctx.fill();
        ctx.strokeStyle = own ? 'rgba(130,180,255,.22)' : 'rgba(130,190,255,.34)';
        ctx.lineWidth = 1.6; ctx.stroke();
        ctx.restore();

        // ships
        if (fleet) {
          for (let i = 0; i < fleet.length; i++) {
            const s = fleet[i];
            const sunk = st.p >= 2 && shipSunk(fleet, i, st.sh[1 - st.t]);
            drawShip(shipHull(s, gy, 2.5), sunk ? '#8d6f76' : '#dfe8f3', sunk ? '#4a3238' : '#8ea3bb', 'rgba(20,30,50,.6)');
          }
        }
        if (enemyFleet && phase === 'over') {
          for (let i = 0; i < enemyFleet.length; i++) {
            drawShip(shipHull(enemyFleet[i], gy, 3.5), 'rgba(160,190,230,.20)', 'rgba(120,150,200,.20)', 'rgba(180,205,240,.38)');
          }
        }

        // cells
        for (let r = 0; r < 10; r++) {
          for (let c = 0; c < 10; c++) {
            const i = r * 10 + c;
            const x = gx + c * cell, y = gy + r * cell;
            const v = shots[i];
            const base = (r + c) % 2 ? 'rgba(24,70,140,.42)' : 'rgba(20,62,128,.42)';
            ctx.fillStyle = base;
            rr(x + 1, y + 1, cell - 2, cell - 2, 4); ctx.fill();
            if (v === 1) {
              // miss: splash dot
              ctx.fillStyle = 'rgba(190,228,255,.9)';
              ctx.beginPath(); ctx.arc(x + cell / 2, y + cell / 2, cell * 0.11, 0, Math.PI * 2); ctx.fill();
              ctx.strokeStyle = 'rgba(190,228,255,.32)'; ctx.lineWidth = 1.2;
              ctx.beginPath(); ctx.arc(x + cell / 2, y + cell / 2, cell * 0.22, 0, Math.PI * 2); ctx.stroke();
            } else if (v === 2) {
              const g = ctx.createLinearGradient(x, y, x + cell, y + cell);
              g.addColorStop(0, 'rgba(255,150,70,.95)'); g.addColorStop(1, 'rgba(232,72,72,.95)');
              ctx.fillStyle = g;
              rr(x + 1, y + 1, cell - 2, cell - 2, 4); ctx.fill();
              drawHitMark(x + cell / 2, y + cell / 2, cell * 0.2);
            }
          }
        }
        // grid lines
        ctx.strokeStyle = 'rgba(160,200,255,.14)'; ctx.lineWidth = 1;
        for (let k = 0; k <= 10; k++) {
          ctx.beginPath(); ctx.moveTo(gx + k * cell, gy); ctx.lineTo(gx + k * cell, gy + gw); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(gx, gy + k * cell); ctx.lineTo(gx + gw, gy + k * cell); ctx.stroke();
        }
      }

      function draw() {
        if (!W || !H) return;
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0a1c3e'); bg.addColorStop(0.5, '#0f3064'); bg.addColorStop(1, '#081730');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
        drawWaves();

        // captions
        ctx.font = '800 ' + Math.round(Math.max(10, cell * 0.36)) + 'px -apple-system, system-ui, sans-serif';
        ctx.textBaseline = 'alphabetic';
        const fs = Math.max(10, cell * 0.36);

        if (phase === 'place' && st.p < 2 && !isAiTurn()) {
          // placement panel over the top-grid slot
          ctx.save();
          rr(gx - 4, ty - 4, gw + 8, gw + 8, 14);
          ctx.fillStyle = 'rgba(8,24,54,.62)'; ctx.fill();
          ctx.setLineDash([7, 6]);
          ctx.strokeStyle = 'rgba(140,190,255,.42)'; ctx.lineWidth = 1.6; ctx.stroke();
          ctx.restore();
        } else if (phase !== 'place' || st.p >= 2) {
          ctx.textAlign = 'left';
          ctx.fillStyle = phase === 'fight' && !isAiTurn() ? COL[st.t] : 'rgba(200,220,245,.72)';
          ctx.fillText('ENEMY WATERS', gx - 2, ty - 9);
        }

        if (st.p >= 2 || phase === 'place') {
          const mySunk = st.p >= 2 ? sunkCount(st.f[st.t], st.sh[1 - st.t]) : 0;
          ctx.textAlign = 'right';
          ctx.fillStyle = 'rgba(200,220,245,.72)';
          const capY = (phase === 'place' && st.p < 2 && !isAiTurn()) ? by - 9 : by - 9;
          ctx.fillText('YOUR FLEET' + (st.p >= 2 && mySunk ? ' · ' + (5 - mySunk) + ' AFLOAT' : ''), gx + gw + 2, capY);
        }

        if (phase === 'place' && st.p < 2 && isAiTurn()) {
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(200,220,245,.8)';
          ctx.font = '800 ' + Math.round(fs * 1.15) + 'px -apple-system, system-ui, sans-serif';
          ctx.fillText('COMPUTER IS HIDING ITS FLEET…', W / 2, ty + gw / 2);
          ctx.font = '800 ' + fs + 'px -apple-system, system-ui, sans-serif';
        }

        // grids: in placement show only own fleet grid in the bottom slot (top slot holds buttons/panel)
        if (!(phase === 'place' && st.p < 2 && !isAiTurn())) drawGrid(ty, false);
        if (st.p >= 2 || (phase === 'place' && st.p < 2 && !isAiTurn())) drawGrid(by, true);

        // hover crosshair on enemy grid
        if (phase === 'fight' && !isAiTurn() && hoverCell >= 0) {
          const r = Math.floor(hoverCell / 10), c = hoverCell % 10;
          ctx.fillStyle = 'rgba(255,255,255,.07)';
          ctx.fillRect(gx, ty + r * cell, gw, cell);
          ctx.fillRect(gx + c * cell, ty, cell, gw);
          ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2;
          rr(gx + c * cell + 1.5, ty + r * cell + 1.5, cell - 3, cell - 3, 5); ctx.stroke();
        }

        // shot effects
        for (let i = fx.length - 1; i >= 0; i--) {
          const f = fx[i];
          if (f.t > 0.8) { fx.splice(i, 1); continue; }
          const c = f.cell % 10, r = Math.floor(f.cell / 10);
          const cx = gx + c * cell + cell / 2, cy = ty + r * cell + cell / 2;
          const k = f.t / 0.8;
          ctx.strokeStyle = (f.hit ? 'rgba(255,209,102,' : 'rgba(154,216,255,') + (1 - k).toFixed(3) + ')';
          ctx.lineWidth = 2.6 * (1 - k) + 0.8;
          ctx.beginPath(); ctx.arc(cx, cy, cell * (0.35 + k * 1.15), 0, Math.PI * 2); ctx.stroke();
        }

        // popup
        if (popup) {
          const p = popup;
          const a = p.t < 0.12 ? p.t / 0.12 : Math.max(0, 1 - (p.t - 0.65) / 0.35);
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, a));
          const pfs = Math.round(fs * (p.big ? 1.55 : 1.15));
          ctx.font = '900 ' + pfs + 'px -apple-system, system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          const py = ty + gw * 0.5 - (p.t > 0.12 ? (p.t - 0.12) * 14 : 0);
          const tw = ctx.measureText(p.text).width;
          ctx.fillStyle = p.hit ? 'rgba(255,209,102,.96)' : 'rgba(226,240,255,.94)';
          rr(W / 2 - tw / 2 - 14, py - pfs * 0.78, tw + 28, pfs * 1.56, pfs * 0.78); ctx.fill();
          ctx.fillStyle = '#0e2350';
          ctx.fillText(p.text, W / 2, py + 1);
          ctx.restore();
          ctx.textBaseline = 'alphabetic';
        }
      }

      /* ---------- boot ---------- */
      updHud();
      if (st.p >= 2) beginTurn();
      else if (st.p === 0 && !st.f[0].length) { st.f[0] = genFleet(() => api.rand()); beginTurn(); }
      else beginTurn();
      syncBar();
      window.__sb = {
        st: st,
        get phase() { return phase; },
        cellsOf: cellsOf, genFleet: genFleet, shipAt: shipAt
      };

      api.loop(dt => {
        waveT += dt;
        for (let i = 0; i < fx.length; i++) fx[i].t += dt;
        if (popup) { popup.t += dt; if (popup.t > 1.1) popup = null; }
        draw();
      });
    }
  };
})();
