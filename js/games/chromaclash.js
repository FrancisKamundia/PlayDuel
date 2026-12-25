/* PlayDuel — Chroma Clash: colour-matching shedding game, four seats, Classic or 2v2 Partners */
(function () {
  'use strict';
  const COLS = ['r', 'y', 'g', 'b'];
  const COL_HEX = { r: '#e11d48', y: '#eab308', g: '#16a34a', b: '#2563eb' };
  const COL_DARK = { r: '#9f1239', y: '#854d0e', g: '#166534', b: '#1e40af' };
  const COL_NAMES = { r: 'Red', y: 'Yellow', g: 'Green', b: 'Blue' };
  const VARS = [{ id: 'c', name: 'CLASSIC' }, { id: 'p', name: '2v2 PARTNERS' }];
  const BOT_NAMES = { 1: 'Bot Kite', 3: 'Bot Nova' };

  function kind(c) {
    if (c === 'w') return 'w';
    if (c === 'wd4') return 'wd4';
    return c.slice(1);
  }
  function buildDeck(sd) {
    const deck = [];
    for (let ci = 0; ci < COLS.length; ci++) {
      const col = COLS[ci];
      deck.push(col + '0');
      for (let n = 1; n <= 9; n++) { deck.push(col + n); deck.push(col + n); }
      for (const k of ['s', 'r', 'd2']) { deck.push(col + k); deck.push(col + k); }
    }
    for (let i = 0; i < 4; i++) { deck.push('w'); deck.push('wd4'); }
    const r = PD.rng(PD.hash('ccdeck|' + sd));
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const t = deck[i]; deck[i] = deck[j]; deck[j] = t;
    }
    return deck;
  }
  function freshState(seed, v) {
    const sd = (seed >>> 0) || 1;
    const deck = buildDeck(sd);
    let oi = -1;
    for (let i = deck.length - 1; i >= 0; i--) {
      if (deck[i][0] !== 'w' && /^\d$/.test(kind(deck[i]))) { oi = i; break; }
    }
    if (oi < 0) oi = deck.length - 1;
    const top = deck.splice(oi, 1)[0];
    const hand = [[], [], [], []];
    for (let k = 0; k < 7; k++) for (let s = 0; s < 4; s++) hand[s].push(deck.pop());
    return {
      v: v === 'p' ? 'p' : 'c', sd: sd, cs: 0, dir: 1, col: top[0], top: top,
      hand: hand, deck: deck, disc: [top], t: 0, w: -1, rs: 0, br: 0, played: 0
    };
  }
  function normState(s) {
    if (!s || (s.v !== 'c' && s.v !== 'p')) return null;
    if (!Array.isArray(s.hand) || s.hand.length !== 4) return null;
    for (let i = 0; i < 4; i++) {
      const h = s.hand[i];
      if (!Array.isArray(h)) return null;
      for (let j = 0; j < h.length; j++) if (typeof h[j] !== 'string') return null;
    }
    if (!Array.isArray(s.deck) || !Array.isArray(s.disc) || !s.disc.length) return null;
    if (typeof s.top !== 'string' || COLS.indexOf(s.col) < 0) return null;
    if (s.dir !== 1 && s.dir !== -1) return null;
    if (!(s.cs >= 0 && s.cs < 4)) return null;
    if (s.w !== -1 && s.w !== 0 && s.w !== 1) return null;
    if (typeof s.sd !== 'number' || typeof s.rs !== 'number' || typeof s.br !== 'number' || typeof s.played !== 'number') return null;
    if (s.t !== 0 && s.t !== 1) return null;
    let n = s.deck.length + s.disc.length;
    for (let i = 0; i < 4; i++) n += s.hand[i].length;
    if (n !== 108) return null;
    return s;
  }

  window.PD_GAMES = window.PD_GAMES || {};
  window.PD_GAMES.chromaclash = {
    id: 'chromaclash',
    newState(seed) { return freshState(seed, 'c'); },
    mount(stage, api) {
      const st = normState(api.state) || freshState(api.seed, 'c');

      let W = 0, H = 0, sc = 3.2;
      const cv = api.fitCanvas(onResize);
      const ctx = cv.ctx;
      function onResize(w, h) {
        W = w;
        sc = w / 100;
        if (!(sc > 0)) sc = 3.2;
        H = h / sc;
      }

      let phase = 'wait';       // wait | play | pickcol | over
      let gen = 0;
      let drawn = null;         // null | index of the card just drawn (playable) | -1 (not playable / none left)
      let pickIdx = -1;
      let shownOwner = null;
      let popup = null;         // { text, col, t }
      let tNow = 0;

      /* ---------- seat helpers ---------- */
      const isBot = seat => api.mode === 'ai' ? seat !== 0 : (seat === 1 || seat === 3);
      const ownerOf = seat => api.mode === 'ai' ? (seat === 0 ? 0 : 1) : (seat <= 1 ? 0 : 1);
      const handSeat = () => api.mode === 'ai' ? 0 : (ownerOf(st.cs) === 0 ? 0 : 2);
      const stepSeat = (from, n) => ((from + st.dir * n) % 4 + 4) % 4;
      function seatName(seat) {
        if (seat === 0) return api.names[0];
        if (api.mode === 'ai') return api.names[1];
        if (seat === 2) return api.names[1];
        return BOT_NAMES[seat];
      }
      function ownerName(o) { return o === 0 ? api.names[0] : api.names[1]; }
      function winnerFor(seat) {
        if (st.v === 'p') return seat % 2;
        return ownerOf(seat);
      }
      function sideCounts() {
        if (st.v === 'p') {
          return [st.hand[0].length + st.hand[2].length, st.hand[1].length + st.hand[3].length];
        }
        const a = [], b = [];
        for (let s = 0; s < 4; s++) (ownerOf(s) === 0 ? a : b).push(st.hand[s].length);
        return [Math.min.apply(null, a), Math.min.apply(null, b)];
      }
      const snap = () => ({
        v: st.v, sd: st.sd, cs: st.cs, dir: st.dir, col: st.col, top: st.top,
        hand: [st.hand[0].slice(), st.hand[1].slice(), st.hand[2].slice(), st.hand[3].slice()],
        deck: st.deck.slice(), disc: st.disc.slice(), t: st.t, w: st.w, rs: st.rs, br: st.br, played: st.played
      });

      function updHud() {
        const c = sideCounts();
        api.setScores([c[0], c[1]]);
        const lab = st.v === 'p' ? 'team cards' : 'cards left';
        api.setLabel(0, lab); api.setLabel(1, lab);
      }
      function setStatus() {
        api.setTurn(st.t);
        if (st.w >= 0) { api.setStatus(''); return; }
        if (phase === 'pickcol') { api.setStatus(api.mode === 'pass' ? seatName(st.cs) + ' — pick a colour' : 'Pick a colour for your wild card'); return; }
        if (isBot(st.cs)) { api.setStatus(seatName(st.cs) + ' is playing…'); return; }
        const pre = api.mode === 'pass' ? seatName(st.cs) + ' — ' : '';
        if (drawn !== null && drawn >= 0) api.setStatus(pre + 'Play the card you drew, or pass');
        else if (drawn === -1) api.setStatus(pre + 'No match — passing…');
        else api.setStatus(pre + 'Your turn · play a matching card or tap the draw pile');
      }
      function popupSet(text, col) { popup = text ? { text: text, col: col || '#fde68a', t: 1.35 } : null; }

      /* ---------- rules ---------- */
      function canPlay(c) {
        if (c[0] === 'w') return true;
        if (c[0] === st.col) return true;
        return kind(c) === kind(st.top);
      }
      function bestCol(seat) {
        const cnt = { r: 0, y: 0, g: 0, b: 0 };
        const hand = st.hand[seat];
        for (let i = 0; i < hand.length; i++) if (hand[i][0] !== 'w') cnt[hand[i][0]]++;
        let best = COLS[Math.floor(PD.rng(PD.hash('cccol|' + st.sd + '|' + st.br))() * 4)];
        for (let i = 0; i < 4; i++) if (cnt[COLS[i]] > cnt[best]) best = COLS[i];
        return best;
      }
      function reshuffle() {
        if (st.disc.length <= 1) return;
        const top = st.disc[st.disc.length - 1];
        const rest = st.disc.slice(0, -1);
        const r = PD.rng(PD.hash('ccsh|' + st.sd + '|' + st.rs));
        st.rs++;
        for (let i = rest.length - 1; i > 0; i--) {
          const j = Math.floor(r() * (i + 1));
          const t = rest[i]; rest[i] = rest[j]; rest[j] = t;
        }
        st.deck = rest;
        st.disc = [top];
      }
      function drawCards(seat, n) {
        let got = 0;
        for (let i = 0; i < n; i++) {
          if (!st.deck.length) reshuffle();
          if (!st.deck.length) break;
          st.hand[seat].push(st.deck.pop());
          got++;
        }
        return got;
      }
      function botPick(seat) {
        const hand = st.hand[seat];
        const r = PD.rng(PD.hash('ccbot|' + st.sd + '|' + st.br));
        st.br = (st.br + 1) >>> 0;
        let best = -1, bs = -1e9;
        for (let i = 0; i < hand.length; i++) {
          const c = hand[i];
          if (!canPlay(c)) continue;
          const k = kind(c);
          let sc = 0;
          if (k === 'wd4') sc = 5; else if (k === 'w') sc = 7;
          else if (k === 'd2') sc = 44; else if (k === 's') sc = 40; else if (k === 'r') sc = 32;
          else if (k === '0') sc = 28; else sc = Number(k);
          if (c[0] !== 'w' && c[0] === st.col) sc += 4;
          sc += r() * 4;
          if (sc > bs) { bs = sc; best = i; }
        }
        if (best < 0) return null;
        const c = hand[best];
        return { idx: best, col: c[0] === 'w' ? bestCol(seat) : null };
      }

      /* ---------- turn engine ---------- */
      function beginNext(from, skip) {
        st.cs = stepSeat(from, skip ? 2 : 1);
        startTurn();
      }

      async function startTurn() {
        gen++;
        const g = gen;
        if (st.w >= 0) return;
        drawn = null; pickIdx = -1;
        const seat = st.cs;
        st.t = ownerOf(seat);
        api.setTurn(st.t); updHud();
        if (isBot(seat)) {
          phase = 'wait'; setStatus(); render();
          await api.wait(480 + ((st.br * 53 + seat * 37) % 300));
          if (!api.alive || g !== gen || st.w >= 0) return;
          botAct(seat, g);
          return;
        }
        const own = ownerOf(seat);
        if (api.mode !== 'ai' && shownOwner !== null && own !== shownOwner) {
          phase = 'wait'; setStatus(); render();
          const r = await api.betweenTurns(snap(), own);
          if (!api.alive || g !== gen || r === 'blocked') return;
        }
        shownOwner = own;
        st.t = own; api.setTurn(own);
        phase = 'play';
        setStatus(); render();
      }

      async function botAct(seat, g) {
        const pick = botPick(seat);
        if (pick) { doPlay(seat, pick.idx, pick.col, g); return; }
        const got = drawCards(seat, 1);
        api.sfx('flick');
        popupSet(seatName(seat) + ' draws', '#94a3b8');
        render();
        await api.wait(440);
        if (!api.alive || g !== gen || st.w >= 0) return;
        if (got) {
          const ci = st.hand[seat].length - 1;
          const c = st.hand[seat][ci];
          if (c && canPlay(c)) { doPlay(seat, ci, c[0] === 'w' ? bestCol(seat) : null, g); return; }
        }
        api.sfx('tick');
        beginNext(seat, 0);
      }

      async function doPlay(seat, idx, col, g) {
        if (st.w >= 0) return;
        const hand = st.hand[seat];
        const card = hand[idx];
        if (!card) return;
        hand.splice(idx, 1);
        st.disc.push(card);
        st.top = card;
        const k = kind(card);
        const wild = card[0] === 'w';
        st.col = wild ? (COLS.indexOf(col) >= 0 ? col : bestCol(seat)) : card[0];
        st.played++;
        let skip = 0;
        if (k === 'r') { st.dir = -st.dir; popupSet('REVERSE', '#fde68a'); api.sfx('swish'); api.haptic(10); }
        else if (k === 's') { skip = 1; popupSet('SKIP', '#fde68a'); api.sfx('pop'); api.haptic(10); }
        else if (k === 'd2' || k === 'wd4') {
          const n = k === 'd2' ? 2 : 4;
          const victim = stepSeat(seat, 1);
          drawCards(victim, n);
          skip = 1;
          popupSet('+' + n + ' → ' + seatName(victim), '#fb7185');
          api.sfx('thud'); api.haptic(16);
        } else if (k === 'w') {
          popupSet('WILD → ' + COL_NAMES[st.col], COL_HEX[st.col]); api.sfx('pop');
        } else { api.sfx('tap'); popupSet(null); }
        render();
        const left = hand.length;
        if (left === 0) {
          await api.wait(420);
          if (!api.alive || g !== gen) return;
          finish(seat);
          return;
        }
        if (left === 1) api.toast(seatName(seat) + ' is down to one card!');
        updHud();
        await api.wait(k === 'r' || k === 's' || k === 'd2' || k === 'wd4' ? 760 : 420);
        if (!api.alive || g !== gen || st.w >= 0) return;
        beginNext(seat, skip);
      }

      function finish(seat) {
        if (st.w >= 0) return;
        const w = winnerFor(seat);
        st.w = w; phase = 'over'; st.t = w;
        popupSet(null);
        gen++;
        updHud(); setStatus(); render();
        api.sfx(api.mode === 'ai' ? (w === 0 ? 'win' : 'lose') : 'win');
        const c = sideCounts();
        let detail;
        if (st.v === 'p') {
          detail = (w === 0 ? 'Your team went out first' : ownerName(1) + "'s team went out first") + ' · ' + (w === 0 ? c[1] : c[0]) + ' cards left for the other team';
        } else {
          detail = seatName(seat) + ' went out first · ' + (w === 0 ? c[1] : c[0]) + ' cards left for ' + ownerName(1 - w);
        }
        api.gameOver({ winner: w, detail: detail });
      }

      /* ---------- human actions ---------- */
      function humanPlay(idx) {
        if (phase !== 'play' || st.w >= 0) return;
        const seat = st.cs;
        if (isBot(seat) || seat !== handSeat()) return;
        const hand = st.hand[seat];
        if (drawn !== null) {
          if (drawn < 0) return;
          if (idx !== drawn) { api.toast('Play the card you drew, or pass'); return; }
        }
        const c = hand[idx];
        if (!c) return;
        if (!canPlay(c)) { api.sfx('err'); api.haptic(14); api.toast("That card doesn't match — tap the draw pile"); return; }
        if (c[0] === 'w') { pickIdx = idx; phase = 'pickcol'; setStatus(); render(); return; }
        doPlay(seat, idx, null, gen);
      }
      function chooseCol(col) {
        if (phase !== 'pickcol' || pickIdx < 0) return;
        const seat = st.cs, idx = pickIdx;
        pickIdx = -1;
        phase = 'play';
        api.sfx('tap');
        doPlay(seat, idx, col, gen);
      }
      async function humanDraw() {
        if (phase !== 'play' || drawn !== null || st.w >= 0) return;
        const seat = st.cs;
        if (isBot(seat) || seat !== handSeat()) return;
        const g = gen;
        const got = drawCards(seat, 1);
        if (!got) {
          drawn = -1; popupSet('NO CARDS LEFT', '#94a3b8'); render(); setStatus();
          await api.wait(620);
          if (!api.alive || g !== gen || st.w >= 0) return;
          beginNext(seat, 0);
          return;
        }
        api.sfx('flick'); api.haptic(10);
        const ci = st.hand[seat].length - 1;
        const c = st.hand[seat][ci];
        if (c && canPlay(c)) {
          drawn = ci;
          popupSet(null);
          render(); setStatus();
        } else {
          drawn = -1;
          popupSet('NO MATCH', '#94a3b8');
          render(); setStatus();
          await api.wait(680);
          if (!api.alive || g !== gen || st.w >= 0) return;
          beginNext(seat, 0);
        }
      }
      function humanPass() {
        if (phase !== 'play' || drawn === null || st.w >= 0) return;
        const seat = st.cs;
        if (isBot(seat)) return;
        drawn = null; popupSet(null);
        api.sfx('tick');
        beginNext(seat, 0);
      }
      function toggleVariant() {
        if (st.w >= 0 || phase === 'pickcol') return;
        st.v = st.v === 'c' ? 'p' : 'c';
        api.sfx('tap'); api.haptic(8);
        updHud(); setStatus(); render();
      }

      /* ---------- geometry ---------- */
      function cy() { return (H - 28 + 22) / 2; }
      function handGeom(n) {
        const cw = 15.4, ch = 25;
        const sp = n > 1 ? Math.min(cw + 1.6, (94 - cw) / (n - 1)) : 0;
        const total = sp * Math.max(0, n - 1) + cw;
        return { cw: cw, ch: ch, sp: sp, x0: 50 - total / 2, y: H - ch - 2.4, n: n };
      }
      function tabRects() {
        return [
          { v: 'c', x: 18, y: 1.4, w: 30, h: 7.4 },
          { v: 'p', x: 52, y: 1.4, w: 30, h: 7.4 }
        ];
      }
      function pickerRects() {
        const c = cy();
        return [
          { col: 'r', x: 13, y: c - 25, w: 36, h: 17 },
          { col: 'y', x: 51, y: c - 25, w: 36, h: 17 },
          { col: 'g', x: 13, y: c - 4, w: 36, h: 17 },
          { col: 'b', x: 51, y: c - 4, w: 36, h: 17 }
        ];
      }
      function deckRect() { return { x: 22.5, y: cy() - 11.5, w: 16, h: 23 }; }
      function passRect() { return { x: 40, y: cy() + 16.5, w: 24, h: 8.6 }; }
      function inRect(x, y, r) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }

      /* ---------- drawing primitives ---------- */
      function rrp(x, y, w, h, r) {
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
      }
      function rrs(x, y, w, h, r) { rrp(x, y, w, h, r); ctx.stroke(); }
      const FONT = 'system-ui,-apple-system,"Segoe UI",sans-serif';
      function cornerText(c) {
        const k = kind(c);
        if (c[0] === 'w') return k === 'wd4' ? '+4' : 'W';
        return k === 's' ? 'S' : k === 'r' ? 'R' : k === 'd2' ? '+2' : k;
      }
      function drawWildGlyph(k, oh) {
        if (k === 'wd4') {
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 ' + (oh * 0.98) + 'px ' + FONT;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('+4', 0, oh * 0.05);
        } else {
          const r = oh * 0.46;
          for (let i = 0; i < 4; i++) {
            ctx.fillStyle = COL_HEX[COLS[i]];
            ctx.beginPath(); ctx.moveTo(0, 0);
            ctx.arc(0, 0, r, i * Math.PI / 2 - Math.PI / 2, (i + 1) * Math.PI / 2 - Math.PI / 2);
            ctx.closePath(); ctx.fill();
          }
          ctx.fillStyle = '#111827';
          ctx.beginPath(); ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2); ctx.fill();
        }
      }
      function drawGlyph(k, size, col) {
        if (k === 's') {
          const r = size * 0.40;
          ctx.strokeStyle = col; ctx.lineWidth = size * 0.15; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-r * 0.68, -r * 0.68); ctx.lineTo(r * 0.68, r * 0.68); ctx.stroke();
        } else if (k === 'r') {
          const s = size * 0.44;
          ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = size * 0.14; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-s, -s * 0.40); ctx.lineTo(s * 0.62, -s * 0.40); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(s * 0.98, -s * 0.40); ctx.lineTo(s * 0.42, -s * 0.82); ctx.lineTo(s * 0.42, s * 0.02); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(s, s * 0.40); ctx.lineTo(-s * 0.62, s * 0.40); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-s * 0.98, s * 0.40); ctx.lineTo(-s * 0.42, s * 0.82); ctx.lineTo(-s * 0.42, -s * 0.02); ctx.closePath(); ctx.fill();
        } else {
          const txt = k === 'd2' ? '+2' : k;
          ctx.fillStyle = col;
          ctx.font = '900 ' + (size * (k === 'd2' ? 0.92 : 1.0)) + 'px ' + FONT;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(txt, 0, size * 0.06);
        }
      }
      function drawCard(c, x, y, w, h) {
        const wild = c[0] === 'w';
        const k = kind(c);
        const base = wild ? '#1b2230' : COL_HEX[c[0]];
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 1.8; ctx.shadowOffsetY = 0.9;
        ctx.fillStyle = '#f8fafc'; rrp(x, y, w, h, w * 0.17); ctx.fill();
        ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        ctx.fillStyle = base; rrp(x + w * 0.08, y + w * 0.08, w * 0.84, h - w * 0.16, w * 0.12); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = Math.max(0.2, w * 0.022);
        rrs(x + w * 0.14, y + w * 0.14, w * 0.72, h - w * 0.28, w * 0.085);
        // centre oval + glyph
        ctx.save();
        ctx.translate(x + w / 2, y + h * 0.5);
        ctx.rotate(-0.42);
        const ow = w * 0.80, oh = h * 0.46;
        ctx.fillStyle = wild ? 'rgba(255,255,255,0.10)' : '#ffffff';
        ctx.beginPath(); ctx.ellipse(0, 0, ow / 2, oh / 2, 0, 0, Math.PI * 2); ctx.fill();
        if (wild) drawWildGlyph(k, oh);
        else drawGlyph(k, w * 0.34, c[0] === 'y' ? '#7c2d12' : COL_DARK[c[0]]);
        ctx.restore();
        // corner marks
        ctx.fillStyle = wild ? '#e2e8f0' : '#ffffff';
        ctx.font = '900 ' + (w * 0.245) + 'px ' + FONT;
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillText(cornerText(c), x + w * 0.125, y + h * 0.075);
        ctx.save();
        ctx.translate(x + w * 0.875, y + h * 0.925); ctx.rotate(Math.PI);
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillText(cornerText(c), 0, 0);
        ctx.restore();
        ctx.restore();
      }
      function drawBack(x, y, w, h) {
        ctx.save();
        ctx.fillStyle = '#e2e8f0'; rrp(x, y, w, h, w * 0.17); ctx.fill();
        const g = ctx.createLinearGradient(x, y, x + w, y + h);
        g.addColorStop(0, '#0f766e'); g.addColorStop(1, '#134e4a');
        ctx.fillStyle = g; rrp(x + w * 0.085, y + w * 0.085, w * 0.83, h - w * 0.17, w * 0.12); ctx.fill();
        ctx.save();
        ctx.translate(x + w / 2, y + h / 2); ctx.rotate(Math.PI / 4);
        const s = Math.min(w, h) * 0.24;
        ctx.fillStyle = 'rgba(255,255,255,0.20)'; ctx.fillRect(-s * 0.8, -s * 0.8, s * 1.6, s * 1.6);
        ctx.fillStyle = '#fbbf24'; ctx.fillRect(-s * 0.5, -s * 0.5, s, s);
        ctx.restore();
        ctx.restore();
      }

      /* ---------- render ---------- */
      function drawTabs() {
        const rects = tabRects();
        for (let i = 0; i < rects.length; i++) {
          const r = rects[i];
          const on = st.v === r.v;
          if (on) {
            const g = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
            g.addColorStop(0, '#fde68a'); g.addColorStop(1, '#f59e0b');
            ctx.fillStyle = g;
          } else ctx.fillStyle = 'rgba(255,255,255,0.07)';
          rrp(r.x, r.y, r.w, r.h, r.h / 2); ctx.fill();
          if (!on) { ctx.strokeStyle = 'rgba(255,255,255,0.20)'; ctx.lineWidth = 0.3; rrs(r.x, r.y, r.w, r.h, r.h / 2); }
          ctx.fillStyle = on ? '#0b2f2c' : 'rgba(255,255,255,0.78)';
          ctx.font = '800 2.75px ' + FONT;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(VARS[i].name, r.x + r.w / 2, r.y + r.h / 2 + 0.15);
        }
      }
      function seatAnchor(seat) {
        if (seat === 1) return { cx: 13.5, cy: 45, ly: 36.4 };
        if (seat === 2) return { cx: 50, cy: 19.4, ly: 10.6 };
        return { cx: 86.5, cy: 45, ly: 36.4 };
      }
      function drawSeats() {
        for (let seat = 1; seat <= 3; seat++) {
          if (isBot(seat) && seat === 2 && api.mode !== 'ai') { /* seat 2 is a human in pass/link */ }
          const a = seatAnchor(seat);
          const n = st.hand[seat].length;
          const active = st.cs === seat && st.w < 0;
          const bw = 6.8, bh = 9.8;
          const m = Math.min(n, 7);
          const sp = m > 1 ? Math.min(4.4, 21 / (m - 1)) : 0;
          const total = sp * Math.max(0, m - 1) + bw;
          const x0 = a.cx - total / 2;
          const top = a.cy - bh / 2;
          if (active) {
            ctx.save();
            ctx.shadowColor = 'rgba(251,191,36,0.9)'; ctx.shadowBlur = 5;
            ctx.strokeStyle = 'rgba(251,191,36,0.95)'; ctx.lineWidth = 0.65;
            rrs(x0 - 1.6, top - 1.6, total + 3.2, bh + 3.2, 2.4);
            ctx.restore();
          }
          for (let i = 0; i < m; i++) drawBack(x0 + i * sp, top, bw, bh);
          // label
          const label = seatName(seat) + ' · ' + n;
          ctx.font = '800 2.85px ' + FONT;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          const tw = ctx.measureText(label).width;
          let lx = a.cx;
          if (st.v === 'p') lx += 1.8;
          ctx.fillStyle = active ? '#fde68a' : 'rgba(255,255,255,0.80)';
          ctx.fillText(label, lx, a.ly);
          if (st.v === 'p') {
            ctx.fillStyle = seat % 2 === 0 ? '#fbbf24' : '#f472b6';
            ctx.beginPath(); ctx.arc(lx - tw / 2 - 2.2, a.ly, 1.15, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
      function drawDir(cx, cyy) {
        const r = 3.1, dir = st.dir;
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 0.85; ctx.lineCap = 'round';
        ctx.beginPath();
        if (dir === 1) ctx.arc(cx, cyy, r, -2.3, 1.25); else ctx.arc(cx, cyy, r, Math.PI + 2.3, Math.PI - 1.25, true);
        ctx.stroke();
        const a = dir === 1 ? 1.25 : Math.PI - 1.25;
        const px = cx + r * Math.cos(a), py = cyy + r * Math.sin(a);
        const ta = dir === 1 ? a + Math.PI / 2 : a - Math.PI / 2;
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        ctx.beginPath();
        ctx.moveTo(px + 1.7 * Math.cos(ta), py + 1.7 * Math.sin(ta));
        ctx.lineTo(px + 1.3 * Math.cos(ta + 2.2), py + 1.3 * Math.sin(ta + 2.2));
        ctx.lineTo(px + 1.3 * Math.cos(ta - 2.2), py + 1.3 * Math.sin(ta - 2.2));
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      function drawCentre() {
        const c = cy();
        const d = deckRect();
        // draw pile
        if (st.deck.length) {
          drawBack(d.x, d.y, d.w, d.h);
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.font = '800 2.5px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('DRAW ' + st.deck.length, d.x + d.w / 2, d.y + d.h + 3.4);
        } else {
          ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 0.4; ctx.setLineDash([1.4, 1.2]);
          rrs(d.x, d.y, d.w, d.h, 2.6); ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.font = '800 2.4px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('EMPTY', d.x + d.w / 2, d.y + d.h / 2);
        }
        // human pulse on draw pile
        if (phase === 'play' && !isBot(st.cs) && drawn === null && st.w < 0) {
          const pulse = 0.5 + 0.5 * Math.sin(tNow * 5.2);
          ctx.save();
          ctx.strokeStyle = 'rgba(125,211,252,' + (0.35 + 0.55 * pulse) + ')';
          ctx.lineWidth = 0.8;
          ctx.shadowColor = 'rgba(56,189,248,0.9)'; ctx.shadowBlur = 3 + 4 * pulse;
          rrs(d.x - 1.3, d.y - 1.3, d.w + 2.6, d.h + 2.6, 3.2);
          ctx.restore();
        }
        // discard pile (3-deep stack)
        const dx = 60, dy = c - 12.5, dw = 17, dh = 25;
        const dl = st.disc.length;
        for (let k = 2; k >= 1; k--) {
          if (dl > k) {
            const ux = dx + k * 0.7, uy = dy - k * 0.5;
            ctx.save(); ctx.globalAlpha = 0.55;
            ctx.fillStyle = '#f1f5f9'; rrp(ux, uy, dw, dh, dw * 0.17); ctx.fill();
            ctx.restore();
          }
        }
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 2.4; ctx.shadowOffsetY = 1.1;
        drawCard(st.top, dx, dy, dw, dh);
        ctx.restore();
        // active colour ring
        ctx.save();
        const cc = COL_HEX[st.col];
        ctx.strokeStyle = cc; ctx.lineWidth = 1.1;
        ctx.shadowColor = cc; ctx.shadowBlur = 5;
        rrs(dx - 1.3, dy - 1.3, dw + 2.6, dh + 2.6, 3.6);
        ctx.restore();
        // direction + colour swatch
        ctx.save();
        ctx.fillStyle = COL_HEX[st.col];
        ctx.beginPath(); ctx.arc(49.2, c - 3.6, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 0.35; ctx.stroke();
        drawDir(49.2, c + 3.4);
        ctx.restore();
        // pass button
        if (drawn !== null && !isBot(st.cs) && phase === 'play' && st.w < 0) {
          const pr = passRect();
          const g = ctx.createLinearGradient(pr.x, pr.y, pr.x, pr.y + pr.h);
          g.addColorStop(0, '#fde68a'); g.addColorStop(1, '#f59e0b');
          ctx.fillStyle = g; rrp(pr.x, pr.y, pr.w, pr.h, pr.h / 2); ctx.fill();
          ctx.fillStyle = '#3b2500'; ctx.font = '900 3.5px ' + FONT;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('PASS', pr.x + pr.w / 2, pr.y + pr.h / 2 + 0.15);
        }
      }
      function drawHand() {
        const hs = handSeat();
        const hand = st.hand[hs];
        const g = handGeom(hand.length);
        const active = phase === 'play' && !isBot(st.cs) && st.cs === hs && st.w < 0;
        const order = [];
        for (let i = 0; i < hand.length; i++) if (i !== drawn) order.push({ i: i, p: active && canPlay(hand[i]) && drawn === null });
        order.sort((a, b) => (a.p ? 1 : 0) - (b.p ? 1 : 0));
        const list = order.map(o => o.i);
        if (drawn !== null && drawn >= 0 && drawn < hand.length) list.push(drawn);
        for (let k = 0; k < list.length; k++) {
          const i = list[k];
          const c = hand[i];
          const playable = active && canPlay(c) && (drawn === null || i === drawn);
          const x = g.x0 + i * g.sp;
          let y = g.y;
          if (drawn === i) y -= 3.2; else if (playable) y -= 2.4;
          if (i === drawn) {
            ctx.save();
            ctx.shadowColor = 'rgba(125,211,252,0.95)'; ctx.shadowBlur = 6;
            rrp(x - 0.8, y - 0.8, g.cw + 1.6, g.ch + 1.6, 3.2);
            ctx.fillStyle = 'rgba(125,211,252,0.28)'; ctx.fill();
            ctx.restore();
          } else if (playable) {
            ctx.save();
            ctx.shadowColor = 'rgba(253,224,71,0.8)'; ctx.shadowBlur = 3.2;
            rrp(x - 0.4, y - 0.4, g.cw + 0.8, g.ch + 0.8, 3);
            ctx.fillStyle = 'rgba(253,224,71,0.16)'; ctx.fill();
            ctx.restore();
          }
          drawCard(c, x, y, g.cw, g.ch);
        }
      }
      function drawPopup() {
        if (!popup) return;
        const a = Math.min(1, popup.t / 0.28);
        const pop = 1 + Math.max(0, (popup.t - 1.1)) * 1.6;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(50, cy() - 21);
        ctx.scale(pop, pop);
        ctx.font = '900 6.2px ' + FONT;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(3,20,19,0.9)'; ctx.lineJoin = 'round';
        ctx.strokeText(popup.text, 0, 0);
        ctx.fillStyle = popup.col;
        ctx.fillText(popup.text, 0, 0);
        ctx.restore();
      }
      function drawPicker() {
        ctx.fillStyle = 'rgba(2,14,14,0.62)';
        ctx.fillRect(0, 0, 100, H);
        ctx.fillStyle = '#fde68a'; ctx.font = '900 4.4px ' + FONT;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('PICK A COLOUR', 50, cy() - 31);
        const rects = pickerRects();
        for (let i = 0; i < rects.length; i++) {
          const r = rects[i];
          ctx.save();
          ctx.shadowColor = COL_HEX[r.col]; ctx.shadowBlur = 4;
          ctx.fillStyle = COL_HEX[r.col]; rrp(r.x, r.y, r.w, r.h, 3.6); ctx.fill();
          ctx.restore();
          ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 0.5; rrs(r.x, r.y, r.w, r.h, 3.6);
          ctx.fillStyle = r.col === 'y' ? '#3f2a00' : '#ffffff';
          ctx.font = '900 4.3px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(COL_NAMES[r.col].toUpperCase(), r.x + r.w / 2, r.y + r.h / 2 + 0.2);
        }
      }
      function render() {
        const dpr = cv.canvas.width / Math.max(1, W);
        ctx.setTransform(sc * dpr, 0, 0, sc * dpr, 0, 0);
        ctx.fillStyle = '#04211f';
        ctx.fillRect(0, 0, 100, H);
        const rg = ctx.createRadialGradient(50, H * 0.48, 5, 50, H * 0.48, Math.max(H, 100) * 0.72);
        rg.addColorStop(0, '#11645c'); rg.addColorStop(0.5, '#0a423e'); rg.addColorStop(1, '#042120');
        ctx.fillStyle = rg; ctx.fillRect(0, 0, 100, H);
        ctx.strokeStyle = 'rgba(255,255,255,0.026)'; ctx.lineWidth = 0.45;
        for (let x = -H; x < 100; x += 7) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + H, H); ctx.stroke(); }
        drawTabs();
        drawSeats();
        drawCentre();
        drawHand();
        drawPopup();
        if (phase === 'pickcol') drawPicker();
      }

      /* ---------- input ---------- */
      cv.canvas.addEventListener('pointerdown', e => {
        if (st.w >= 0) return;
        const r = cv.canvas.getBoundingClientRect();
        const x = (e.clientX - r.left) / sc;
        const y = (e.clientY - r.top) / sc;
        if (phase === 'pickcol') {
          const rects = pickerRects();
          for (let i = 0; i < rects.length; i++) if (inRect(x, y, rects[i])) { chooseCol(rects[i].col); return; }
          return;
        }
        if (phase !== 'play') return;
        const tabs = tabRects();
        for (let i = 0; i < tabs.length; i++) if (inRect(x, y, tabs[i])) { if (tabs[i].v !== st.v) toggleVariant(); return; }
        if (isBot(st.cs) || st.cs !== handSeat()) return;
        const hand = st.hand[st.cs];
        const g = handGeom(hand.length);
        if (hand.length) {
          const left = g.x0 - 2.5, right = g.x0 + g.sp * (hand.length - 1) + g.cw + 2.5;
          if (x >= left && x <= right && y >= g.y - 5.5 && y <= H) {
            const idx = g.sp > 0 ? Math.min(hand.length - 1, Math.max(0, Math.floor((x - g.x0) / g.sp))) : 0;
            humanPlay(idx); return;
          }
        }
        if (drawn !== null && inRect(x, y, passRect())) { humanPass(); return; }
        if (inRect(x, y, deckRect()) || (x > 17 && x < 44 && y > cy() - 17 && y < cy() + 17)) { humanDraw(); return; }
      });

      api.loop(dt => {
        tNow += dt;
        if (popup) { popup.t -= dt; if (popup.t <= 0) popup = null; }
        render();
      });

      /* ---------- hooks + boot ---------- */
      window.__cc = {
        st: st, canPlay: canPlay, kind: kind, botPick: botPick, doPlay: doPlay,
        humanPlay: humanPlay, humanDraw: humanDraw, humanPass: humanPass, chooseCol: chooseCol,
        toggleVariant: toggleVariant, finish: finish, startTurn: startTurn, passTurn: beginNext,
        freshState: freshState, buildDeck: buildDeck, normState: normState, snap: snap,
        handSeat: handSeat, isBot: isBot, ownerOf: ownerOf, sideCounts: sideCounts,
        handGeom: handGeom, tabRects: tabRects, pickerRects: pickerRects, deckRect: deckRect, passRect: passRect,
        play: (seat, idx, col) => doPlay(seat, idx, col, gen),
        info: () => ({ phase: phase, drawn: drawn, pickIdx: pickIdx, gen: gen, shownOwner: shownOwner, cs: st.cs })
      };

      updHud();
      if (st.w >= 0) { phase = 'over'; render(); return; }
      startTurn();
    }
  };
})();
