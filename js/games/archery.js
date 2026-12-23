/* PlayDuel — Archery: pull back, read the wind, loose the arrow */
(function () {
  'use strict';
  const PD = window.PD;

  function normState(s) {
    const ok = s && Array.isArray(s.s) && s.s.length === 2 &&
      s.s.every(n => typeof n === 'number' && isFinite(n) && n >= 0 && n < 10000) &&
      typeof s.r === 'number' && s.r >= 0 && s.r < 99 && (s.t === 0 || s.t === 1) &&
      typeof s.sd === 'number';
    if (!ok) return null;
    return { s: [Math.round(s.s[0]), Math.round(s.s[1])], r: Math.floor(s.r), t: s.t, sd: s.sd >>> 0 };
  }
  function windFor(sd, r) { return (PD.hash(sd + ':' + r) % 13) - 6; }
  function scoreFromFrac(f) { return Math.max(0, Math.min(10, Math.ceil((1 - f) * 10 - 1e-9))); }

  window.PD_GAMES = window.PD_GAMES || {};
  window.PD_GAMES.archery = {
    id: 'archery',
    newState(seed) { return { s: [0, 0], r: 0, t: 0, sd: seed >>> 0 }; },
    mount(stage, api) {
      const st = normState(api.state) || { s: [0, 0], r: 0, t: 0, sd: (api.seed >>> 0) };
      let W = 0, H = 0, U = 1;
      let groundY = 120, TX = 72, TY = 80, R = 20, x0 = 18, y0 = 90, g = 62, VMAX = 86, WK = 0.042;
      const cv = api.fitCanvas(onResize);
      const ctx = cv.ctx;

      function onResize(w, h) {
        W = w; H = h; U = 100 / W;
        const Hl = 100 * h / w;
        groundY = Hl * 0.85;
        R = Math.max(7.5, Math.min(Hl * 0.125, 21));
        TX = 72;
        TY = groundY - R - Hl * 0.14;
        x0 = 18;
        y0 = groundY - Hl * 0.205;
        g = Hl * 0.34;
        VMAX = Math.sqrt(g) * 10.9;
      }
      const SX = lx => lx / U;       // logical → px
      const SY = ly => ly / U;

      const COL = ['#ff7a3d', '#3d8bff'];
      let phase = 'wait'; // aim | fly | wait | over
      let drag = null;
      let arrow = null;
      let stuck = [];        // arrows on the target this round
      let groundArrows = []; // arrows in the grass this turn
      let popups = [];
      let aiResolve = null;
      let clouds = [];
      const RING_COLS = ['#f8fafc', '#f8fafc', '#2f3542', '#2f3542', '#3b82f6', '#3b82f6', '#e5484d', '#e5484d', '#f7c531', '#f7c531'];

      function wind() { return windFor(st.sd, st.r); }

      /* ---------- HUD ---------- */
      function updateHud() {
        api.setScores([st.s[0], st.s[1]]);
        const lab = 'pts · round ' + (st.r + 1);
        api.setLabel(0, lab); api.setLabel(1, lab);
      }
      updateHud();

      const isAiTurn = () => api.mode === 'ai' && st.t === 1;

      /* ---------- flow ---------- */
      function beginTurn() {
        stuck = []; groundArrows = []; popups = []; arrow = null;
        phase = 'aim';
        updateHud();
        if (isAiTurn()) { aiTurn(); return; }
        const w = wind();
        const wtxt = w === 0 ? 'Wind is calm' : 'Wind ' + (w < 0 ? '◀' : '▶') + ' ' + Math.abs(w);
        if (api.mode === 'ai') api.setStatus('Pull back anywhere and release — ' + wtxt.toLowerCase());
        else api.setStatus(api.names[st.t] + ' — pull back to aim · ' + wtxt.toLowerCase());
      }

      async function afterShot(pts) {
        phase = 'wait';
        st.s[st.t] += pts;
        updateHud();
        const second = 1 - (st.r % 2);
        let nextR = st.r, nextT;
        if (st.t !== second) { nextT = second; }
        else {
          nextR = st.r + 1; nextT = nextR % 2;
          if (nextR >= 3 && st.s[0] !== st.s[1]) {
            // decided
            await api.wait(650);
            if (!api.alive) return;
            phase = 'over';
            const w = st.s[0] > st.s[1] ? 0 : 1;
            api.gameOver({ winner: w, detail: st.s[0] + ' – ' + st.s[1] + (nextR > 3 ? ' after sudden death' : '') });
            return;
          }
        }
        await api.wait(650);
        if (!api.alive || phase === 'over') return;
        st.r = nextR; st.t = nextT;
        const snapshot = { s: st.s.slice(), r: nextR, t: nextT, sd: st.sd };
        const r = await api.betweenTurns(snapshot, nextT);
        if (!api.alive || phase === 'over') return;
        if (r === 'ai') { beginTurn(); return; }
        if (r === 'blocked') return;
        beginTurn();
      }

      /* ---------- trajectory ---------- */
      function simShot(ang, pw, windV, collect, limitFrac) {
        const ax = windV * WK * g;
        let x = x0 + 4, y = y0;
        let vx = Math.cos(ang) * pw * VMAX, vy = -Math.sin(ang) * pw * VMAX;
        const dt = 1 / 120;
        const pts = collect ? [] : null;
        const xLimit = limitFrac ? x0 + (TX - x0) * limitFrac : 1e9;
        for (let i = 0; i < 480; i++) {
          vx += ax * dt; vy += g * dt;
          x += vx * dt; y += vy * dt;
          if (collect && i % 5 === 0) pts.push({ x, y });
          if (collect && x >= xLimit) break;
          if (x >= TX) {
            const dy = y - TY;
            return { kind: 'target', dy, hit: Math.abs(dy) <= R, pts };
          }
          if (y >= groundY) return { kind: 'ground', x, y: groundY, pts };
        }
        return { kind: 'none', pts };
      }

      function shoot(ang, pw) {
        const windV = wind();
        arrow = {
          x: x0 + 4, y: y0, ang, pw,
          vx: Math.cos(ang) * pw * VMAX, vy: -Math.sin(ang) * pw * VMAX,
          acc: 0, trail: [], live: true, crossed: false, player: st.t, spin: 0, flyT: 0
        };
        drag = null; groundArrows = []; popups = [];
        phase = 'fly';
        api.sfx('flick');
        api.setStatus('');
      }

      function impact(res) {
        arrow.live = false;
        const windV = wind();
        if (res.kind === 'target' && res.hit) {
          const frac = Math.abs(res.dy) / R;
          const pts = scoreFromFrac(frac);
          const hx = TX - Math.sqrt(Math.max(0, R * R - res.dy * res.dy)) * 0.45;
          stuck.push({ dx: hx - TX, dy: res.dy, ang: Math.atan2(arrow.vy, arrow.vx), col: COL[st.t], pts });
          popups.push({ x: TX, y: TY + res.dy, text: '+' + pts, t: 0, col: pts >= 9 ? '#f7c531' : '#ffffff' });
          if (pts >= 9) { api.sfx('bull'); api.haptic(35); } else { api.sfx('score'); api.haptic(15); }
          arrow.dead = true;
          phase = 'wait';
          api.wait(200).then(ok => { if (ok && phase !== 'over') afterShot(pts); });
          return;
        }
        if (res.kind === 'target' && !res.hit) {
          popups.push({ x: TX, y: TY, text: 'Miss', t: 0, col: '#ffffff' });
          // let it fly on
          arrow.crossed = true;
          return;
        }
        // stuck in the ground
        groundArrows.push({ x: arrow.x, y: groundY, ang: Math.atan2(arrow.vy, arrow.vx) });
        arrow.dead = true;
        api.sfx('thud'); api.haptic(10);
        phase = 'wait';
        api.wait(200).then(ok => { if (ok && phase !== 'over') afterShot(0); });
      }

      /* ---------- AI ---------- */
      async function aiTurn() {
        phase = 'wait';
        const wv = wind();
        const wtxt = wv === 0 ? 'Wind is calm' : 'Wind ' + (wv < 0 ? '◀' : '▶') + ' ' + Math.abs(wv);
        api.setStatus(api.names[1] + ' is reading the wind… · ' + wtxt.toLowerCase());
        await api.wait(750);
        if (!api.alive || phase === 'over') return;
        const wantY = TY + api.rand.gauss(R * 0.27);
        let best = null;
        for (let a = 20; a <= 72; a += 0.9) {
          const ang = a * Math.PI / 180;
          for (let p = 0.28; p <= 1.001; p += 0.012) {
            const r = simShot(ang, p, wv, false);
            if (r.kind !== 'target') continue;
            const err = Math.abs((TY + r.dy) - wantY);
            if (!best || err < best.err) best = { err, ang, pw: p };
          }
        }
        if (!api.alive || phase === 'over') return;
        if (!best) best = { ang: 0.7, pw: 0.7 };
        api.setStatus(api.names[1] + ' shoots…');
        shoot(best.ang, best.pw);
      }

      /* ---------- input ---------- */
      function pos(e) {
        const r = cv.canvas.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
      }
      cv.canvas.addEventListener('pointerdown', e => {
        if (phase !== 'aim' || isAiTurn()) return;
        e.preventDefault();
        const p = pos(e);
        drag = { sx: p.x, sy: p.y, cx: p.x, cy: p.y, ang: 0.8, power: 0, valid: false };
        try { cv.canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      });
      cv.canvas.addEventListener('pointermove', e => {
        if (!drag || phase !== 'aim') return;
        const p = pos(e);
        drag.cx = p.x; drag.cy = p.y;
        const dx = drag.sx - p.x, dy = drag.sy - p.y; // pull-back slingshot
        const len = Math.hypot(dx, dy) / U;           // logical units
        drag.power = Math.max(0, Math.min(1, len / (100 * H / W * 0.30)));
        let a = Math.atan2(dy, dx);                   // logical y is down; +angle = up-right
        if (a < 0.03) a = 0.03;
        if (a > 1.5) a = 1.5;
        drag.ang = a;
        drag.valid = dx > 4 && drag.power > 0.06;
      });
      function release() {
        if (!drag) return;
        const d = drag; drag = null;
        if (phase !== 'aim' || !d.valid) return;
        shoot(d.ang, d.power);
      }
      cv.canvas.addEventListener('pointerup', e => { e.preventDefault(); release(); });
      cv.canvas.addEventListener('pointercancel', () => { drag = null; });

      /* ---------- update ---------- */
      function step(dt) {
        for (const c of clouds) { c.x += (0.25 + wind() * 0.12) * dt; if (c.x > 110) c.x = -20; if (c.x < -25) c.x = 105; }
        for (const p of popups) p.t += dt;
        popups = popups.filter(p => p.t < 1.1);

        if (phase === 'fly' && arrow && arrow.live) {
          const windV = wind(), ax = windV * WK * g, h = 1 / 120;
          arrow.acc += dt;
          let guard = 0;
          while (arrow.acc >= h && arrow.live && guard++ < 30) {
            arrow.acc -= h;
            arrow.vx += ax * h; arrow.vy += g * h;
            arrow.x += arrow.vx * h; arrow.y += arrow.vy * h;
            arrow.flyT += h;
            arrow.spin = Math.atan2(arrow.vy, arrow.vx);
            arrow.trail.push({ x: arrow.x, y: arrow.y });
            if (arrow.trail.length > 14) arrow.trail.shift();
            if (!arrow.crossed && arrow.x >= TX) {
              const dy = arrow.y - TY;
              const out = { kind: 'target', dy: dy, hit: Math.abs(dy) <= R };
              impact(out);
              if (!arrow.live) break;
            }
            if (arrow.y >= groundY) {
              impact({ kind: 'ground' });
              break;
            }
            if (arrow.x > 110 || arrow.flyT > 5) { arrow.live = false; arrow.dead = true; if (phase === 'fly') { phase = 'wait'; api.wait(100).then(ok => { if (ok) afterShot(0); }); } break; }
          }
        }
      }

      /* ---------- drawing ---------- */
      function drawSky() {
        const sky = ctx.createLinearGradient(0, 0, 0, SY(groundY));
        sky.addColorStop(0, '#5fb8f5'); sky.addColorStop(0.6, '#a5dbfa'); sky.addColorStop(1, '#e8f6ff');
        ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
        // sun
        ctx.fillStyle = 'rgba(255,224,130,.95)';
        ctx.beginPath(); ctx.arc(SX(16), SY(groundY * 0.22), SX(6), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,236,170,.35)';
        ctx.beginPath(); ctx.arc(SX(16), SY(groundY * 0.22), SX(10), 0, Math.PI * 2); ctx.fill();
        // clouds
        for (const c of clouds) {
          const x = SX(c.x), y = SY(c.y), s = SX(c.s);
          ctx.fillStyle = 'rgba(255,255,255,' + c.a + ')';
          ctx.beginPath();
          ctx.arc(x, y, s, 0, Math.PI * 2);
          ctx.arc(x + s * 0.9, y + s * 0.15, s * 0.75, 0, Math.PI * 2);
          ctx.arc(x - s * 0.9, y + s * 0.2, s * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
        // hills
        ctx.fillStyle = '#8fd07a';
        ctx.beginPath(); ctx.moveTo(0, SY(groundY));
        ctx.quadraticCurveTo(SX(20), SY(groundY - 20), SX(46), SY(groundY));
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#7ac368';
        ctx.beginPath(); ctx.moveTo(SX(40), SY(groundY));
        ctx.quadraticCurveTo(SX(70), SY(groundY - 16), SX(104), SY(groundY));
        ctx.closePath(); ctx.fill();
        // ground
        const gr = ctx.createLinearGradient(0, SY(groundY), 0, H);
        gr.addColorStop(0, '#63bd62'); gr.addColorStop(1, '#3f9a4d');
        ctx.fillStyle = gr; ctx.fillRect(0, SY(groundY), W, H - SY(groundY));
        // grass strokes
        ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
        for (let i = 0; i < 30; i++) {
          const gx = SX((i * 37 + 11) % 100), gy = SY(groundY + 3 + ((i * 13) % 26));
          ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 3, gy - 5); ctx.stroke();
        }
      }

      function drawTarget() {
        const cx = SX(TX), cy = SY(TY), r = SX(R);
        // shadow
        ctx.fillStyle = 'rgba(20,60,30,.22)';
        ctx.beginPath(); ctx.ellipse(cx, SY(groundY) + r * 0.04, r * 0.95, r * 0.22, 0, 0, Math.PI * 2); ctx.fill();
        // stand
        ctx.strokeStyle = '#9a6a3a'; ctx.lineWidth = Math.max(3, r * 0.11); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(cx - r * 0.1, cy + r * 0.4); ctx.lineTo(cx - r * 0.45, SY(groundY));
        ctx.moveTo(cx + r * 0.1, cy + r * 0.4); ctx.lineTo(cx + r * 0.45, SY(groundY)); ctx.stroke();
        // disc with slight thickness
        ctx.fillStyle = '#d9c9a3';
        ctx.beginPath(); ctx.arc(cx - 2, cy + 3, r, 0, Math.PI * 2); ctx.fill();
        for (let i = 0; i < 10; i++) {
          const rr = r * (1 - i * 0.1);
          ctx.fillStyle = RING_COLS[i];
          ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(20,24,50,.35)'; ctx.lineWidth = 1; ctx.stroke();
        }
        ctx.fillStyle = '#f7c531'; ctx.beginPath(); ctx.arc(cx, cy, r * 0.035, 0, Math.PI * 2); ctx.fill();
        // stuck arrows
        for (const a of stuck) {
          drawArrowShape(cx + SX(a.dx), cy + SY(a.dy), a.ang, a.col, 1);
        }
      }

      function drawArrowShape(x, y, ang, col, scale) {
        // tip sits at (x, y); shaft and fletching extend back along the flight line
        const len = SX(15) * scale;
        ctx.save();
        ctx.translate(x, y); ctx.rotate(ang);
        ctx.strokeStyle = '#efe7d2'; ctx.lineWidth = Math.max(1.6, 2.2 * scale); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(SX(1.4) * scale, 0); ctx.lineTo(len, 0); ctx.stroke();
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath(); ctx.moveTo(SX(2.4) * scale, 0); ctx.lineTo(-SX(1.3) * scale, -SX(1.5) * scale); ctx.lineTo(-SX(1.3) * scale, SX(1.5) * scale); ctx.closePath(); ctx.fill();
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(len, 0); ctx.lineTo(len - SX(4.6) * scale, -SX(2.6) * scale); ctx.lineTo(len - SX(2.2) * scale, 0); ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(len, 0); ctx.lineTo(len - SX(4.6) * scale, SX(2.6) * scale); ctx.lineTo(len - SX(2.2) * scale, 0); ctx.closePath(); ctx.fill();
        ctx.restore();
      }

      function drawGroundArrows() {
        for (const a of groundArrows) drawArrowShape(SX(a.x), SY(a.y), a.ang, '#cbd5e1', 1);
      }

      function drawArcher() {
        const bx = x0 + 5.5, by = groundY - 31;  // bow grip (logical)
        const px = SX(x0), gy = SY(groundY);
        const pull = drag && drag.valid ? drag : null;
        // shadow
        ctx.fillStyle = 'rgba(20,60,30,.25)';
        ctx.beginPath(); ctx.ellipse(px, gy + 2, SX(9), SX(2.6), 0, 0, Math.PI * 2); ctx.fill();
        // legs
        ctx.strokeStyle = '#2b3a67'; ctx.lineWidth = Math.max(3, SX(2.6)); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(px - SX(1), gy - SY(16)); ctx.lineTo(px - SX(4.5), gy);
        ctx.moveTo(px + SX(0.5), gy - SY(16)); ctx.lineTo(px + SX(3.5), gy); ctx.stroke();
        // body
        ctx.fillStyle = '#ff7a3d';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(px - SX(4), gy - SY(34), SX(8), SY(20), SX(3.5));
        else ctx.rect(px - SX(4), gy - SY(34), SX(8), SY(20));
        ctx.fill();
        // head
        ctx.fillStyle = '#f2c9a0';
        ctx.beginPath(); ctx.arc(px + SX(1), gy - SY(38.5), SX(4.3), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#3b2f2f';
        ctx.beginPath(); ctx.arc(px + SX(0.6), gy - SY(40), SX(4.6), Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
        // eye
        ctx.fillStyle = '#222';
        ctx.beginPath(); ctx.arc(px + SX(3.2), gy - SY(38.4), SX(0.55), 0, Math.PI * 2); ctx.fill();

        // bow
        const cxB = SX(bx), cyB = SY(by), Rb = SX(9.5);
        const nockPull = pull ? Math.min(1, pull.power) * SX(6.5) : 0;
        const ang = pull ? pull.ang : 0;
        // string tips (bow opens to the right, tips up/down)
        const tipU = { x: cxB - Rb * 0.25 * -1 + SX(-2.2), y: cyB - Rb * 2 * 0.52 };
        const tU = { x: cxB - Rb * 0.55, y: cyB - Rb * 0.85 };
        const tD = { x: cxB - Rb * 0.55, y: cyB + Rb * 0.85 };
        const nock = { x: SX(bx - 2.5) - Math.cos(ang) * nockPull, y: SY(by) + Math.sin(ang) * nockPull };
        // string
        ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = Math.max(1, SX(0.55));
        ctx.beginPath(); ctx.moveTo(tU.x, tU.y); ctx.lineTo(nock.x, nock.y); ctx.lineTo(tD.x, tD.y); ctx.stroke();
        // limbs
        ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = Math.max(3, SX(2.2)); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(tU.x, tU.y);
        ctx.quadraticCurveTo(cxB + Rb * 0.95, cyB, tD.x, tD.y); ctx.stroke();
        // arm to bow
        ctx.strokeStyle = '#f2c9a0'; ctx.lineWidth = Math.max(3, SX(2.4));
        ctx.beginPath(); ctx.moveTo(px + SX(2.5), gy - SY(30)); ctx.lineTo(cxB, cyB); ctx.stroke();
        // back arm to string (when pulling)
        if (pull) {
          ctx.beginPath(); ctx.moveTo(px + SX(2), gy - SY(30)); ctx.lineTo(nock.x, nock.y); ctx.stroke();
          // nocked arrow
          const alen = SX(15);
          const ax0 = nock.x + Math.cos(ang) * alen, ay0 = nock.y - Math.sin(ang) * alen;
          ctx.strokeStyle = '#f1ead8'; ctx.lineWidth = Math.max(1.8, SX(1.4));
          ctx.beginPath(); ctx.moveTo(nock.x, nock.y); ctx.lineTo(ax0, ay0); ctx.stroke();
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath(); ctx.moveTo(ax0 + Math.cos(ang) * SX(2), ay0 - Math.sin(ang) * SX(2));
          ctx.lineTo(ax0 - Math.sin(ang) * SX(1.4), ay0 - Math.cos(ang) * SX(1.4));
          ctx.lineTo(ax0 + Math.sin(ang) * SX(1.4), ay0 + Math.cos(ang) * SX(1.4)); ctx.closePath(); ctx.fill();
        }
      }

      function drawPreview() {
        if (!drag || !drag.valid || phase !== 'aim') return;
        const res = simShot(drag.ang, drag.power, wind(), true, 0.62);
        const pts = res.pts || [];
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i];
          ctx.globalAlpha = Math.max(0.12, 0.8 - i / pts.length * 0.75);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(SX(p.x), SY(p.y), SX(1.1), 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        // power arc near the archer
        const px = SX(x0 + 5), py = SY(groundY - 46);
        ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(255,255,255,.25)';
        ctx.beginPath(); ctx.arc(px, py, SX(5.5), 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = drag.power > 0.86 ? '#ffd166' : '#ffffff';
        ctx.beginPath(); ctx.arc(px, py, SX(5.5), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * drag.power); ctx.stroke();
      }

      function drawFlying() {
        if (!arrow || arrow.dead) return;
        for (const t of arrow.trail) {
          ctx.globalAlpha = 0.2;
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(SX(t.x), SY(t.y), SX(0.8), 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        drawArrowShape(SX(arrow.x), SY(arrow.y), arrow.spin, COL[arrow.player], 1);
      }

      function drawWindPill() {
        const w = wind();
        const txt = w === 0 ? 'WIND · calm' : 'WIND ' + (w < 0 ? '◀' : '▶') + ' ' + Math.abs(w);
        ctx.font = '800 ' + Math.round(SX(3.1)) + 'px -apple-system, system-ui, sans-serif';
        const tw = ctx.measureText(txt).width;
        const padX = SX(4), ph = SX(8.2), pw = tw + padX * 2;
        const x = (W - pw) / 2, y = SY(5);
        ctx.fillStyle = 'rgba(255,255,255,.86)';
        if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, pw, ph, ph / 2); ctx.fill(); }
        else ctx.fillRect(x, y, pw, ph);
        ctx.fillStyle = '#1c2a55'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(txt, W / 2, y + ph / 2 + SX(0.2));
        ctx.textBaseline = 'alphabetic';
      }

      function drawPopups() {
        for (const p of popups) {
          const a = p.t < 0.15 ? p.t / 0.15 : Math.max(0, 1 - (p.t - 0.15) / 0.4);
          ctx.globalAlpha = Math.max(0, a);
          ctx.font = '900 ' + Math.round(SX(7.4)) + 'px -apple-system, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = SX(1.6); ctx.strokeStyle = 'rgba(16,20,50,.7)';
          const px = SX(p.x), py = SY(p.y) - SX(4) - p.t * SX(14);
          ctx.strokeText(p.text, px, py);
          ctx.fillStyle = p.col; ctx.fillText(p.text, px, py);
        }
        ctx.globalAlpha = 1;
      }

      function draw() {
        if (!W || !H) return;
        drawSky();
        drawTarget();
        drawGroundArrows();
        drawArcher();
        drawPreview();
        drawFlying();
        drawWindPill();
        drawPopups();
      }

      /* ---------- start ---------- */
      for (let i = 0; i < 5; i++) clouds.push({ x: (i * 23 + 5) % 100, y: 8 + (i * 11) % 26, s: 5 + (i * 3) % 5, a: 0.65 + (i % 3) * 0.1 });
      api.setTurn(st.t);
      window.__ar = { st: st, get phase() { return phase; }, get arrow() { return arrow; }, get drag() { return drag; }, wind: wind };
      beginTurn();
      api.loop(dt => { step(dt); draw(); });
    }
  };
})();
