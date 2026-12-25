/* PlayDuel — Tile Tangle: an 11×11 crossword board, seven tiles on your rack. Build words, cover the bonus squares, most points wins. */
(function () {
  'use strict';
  const N = 11, CENTER = 60;
  const Lw = 100, Lh = 140;
  const BX = 6, BY = 14, CS = 8;
  const RX0 = 17.8, RY = 111.5, RW = 8, RH = 10, RGAP = 1.2;
  const BTNS = {
    shuffle: { x: 4, y: 126, w: 19, h: 10, label: 'Shuffle' },
    recall: { x: 25, y: 126, w: 19, h: 10, label: 'Recall' },
    pass: { x: 46, y: 126, w: 19, h: 10, label: 'Pass' },
    play: { x: 67, y: 126, w: 29, h: 10, label: 'Play tiles' }
  };
  const ALPHA = 'abcdefghijklmnopqrstuvwxyz';
  const LV = { a: 1, b: 3, c: 3, d: 2, e: 1, f: 4, g: 2, h: 4, i: 1, j: 8, k: 5, l: 1, m: 3, n: 1, o: 1, p: 3, q: 10, r: 1, s: 1, t: 1, u: 1, v: 4, w: 4, x: 8, y: 4, z: 10 };
  const BAG_STR = 'a9b2c2d4e12f2g3h2i9j1k1l4m2n6o8p2q1r6s4t6u4v2w2x1y2z1';
  const BAG = (function () {
    const a = [];
    const re = /([a-z])(\d+)/g;
    let m;
    while ((m = re.exec(BAG_STR))) a.push(+m[2]);
    return a;
  })();
  const TOTAL_TILES = BAG.reduce((a, b) => a + b, 0);
  const LAYOUT = [
    'X..D...D..X',
    '.....T.....',
    '..W.....W..',
    'D.........D',
    '....T.T....',
    '.T...W...T.',
    '....T.T....',
    'D.........D',
    '..W.....W..',
    '.....T.....',
    'X..D...D..X'
  ];
  const PMAP = { D: 'dl', T: 'tl', W: 'dw', X: 'tw' };
  const PREM = (function () {
    const a = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) a.push(PMAP[LAYOUT[r][c]] || '');
    return a;
  })();

  /* ---------- state ---------- */
  function freshState(seed) {
    const sd = (seed >>> 0) || 1;
    const rng = PD.rng(PD.hash('tt|' + sd));
    const bg = BAG.slice();
    const drawOne = () => {
      let total = 0; for (let i = 0; i < 26; i++) total += bg[i];
      if (total <= 0) return null;
      let k = rng.int(0, total - 1), i = 0;
      while (k >= bg[i]) { k -= bg[i]; i++; }
      bg[i]--;
      return ALPHA[i];
    };
    const rack = [[], []];
    for (let t = 0; t < 2; t++) for (let k = 0; k < 7; k++) { const c = drawOne(); if (c) rack[t].push(c); }
    rack[0].sort(); rack[1].sort();
    return { sd: sd, bd: new Array(121).fill(''), rk: rack, bg: bg, s: [0, 0], t: 0, ps: 0, mv: 0 };
  }
  function normState(s) {
    if (!s || typeof s !== 'object') return null;
    if (!Array.isArray(s.bd) || s.bd.length !== 121) return null;
    for (const c of s.bd) if (c !== '' && (typeof c !== 'string' || !/^[a-z]$/.test(c))) return null;
    if (!Array.isArray(s.rk) || s.rk.length !== 2) return null;
    for (const r of s.rk) {
      if (!Array.isArray(r) || r.length > 7) return null;
      for (const c of r) if (typeof c !== 'string' || !/^[a-z]$/.test(c)) return null;
    }
    if (!Array.isArray(s.bg) || s.bg.length !== 26) return null;
    for (let i = 0; i < 26; i++) if (typeof s.bg[i] !== 'number' || s.bg[i] < 0 || s.bg[i] > 12 || Math.floor(s.bg[i]) !== s.bg[i]) return null;
    if (!Array.isArray(s.s) || s.s.length !== 2 || !s.s.every(n => typeof n === 'number' && isFinite(n) && n >= 0 && n < 99999)) return null;
    if (s.t !== 0 && s.t !== 1) return null;
    let count = s.rk[0].length + s.rk[1].length;
    for (let i = 0; i < 26; i++) count += s.bg[i];
    for (let i = 0; i < 121; i++) if (s.bd[i]) count++;
    if (count !== TOTAL_TILES) return null;
    return {
      sd: typeof s.sd === 'number' ? s.sd : 1, bd: s.bd.slice(), rk: [s.rk[0].slice(), s.rk[1].slice()], bg: s.bg.slice(),
      s: [Math.round(s.s[0]), Math.round(s.s[1])], t: s.t,
      ps: typeof s.ps === 'number' && s.ps >= 0 ? Math.floor(s.ps) : 0,
      mv: typeof s.mv === 'number' && s.mv >= 0 ? Math.floor(s.mv) : 0
    };
  }

  let DICT = null;
  let sortedWords = null;
  function loadDict() {
    if (DICT) return;
    DICT = new Set();
    const main = (window.PD_WORDS && window.PD_WORDS.list || '').split(' ');
    for (const w of main) if (w) DICT.add(w);
    const ext = (window.PD_WORDS_EXT && window.PD_WORDS_EXT.list || '').split(' ');
    for (const w of ext) if (w) DICT.add(w);
  }
  function getSorted() {
    if (sortedWords) return sortedWords;
    loadDict();
    sortedWords = Array.from(DICT).filter(w => w.length >= 2 && w.length <= 11).sort();
    return sortedWords;
  }

  /* ---------- word extraction + scoring (shared by player and AI) ---------- */
  function extractWords(cells, bd) {
    const n = cells.length;
    let horiz;
    if (n === 1) horiz = null;
    else {
      const r0 = Math.floor(cells[0].cell / N), c0 = cells[0].cell % N;
      let sameR = true, sameC = true;
      for (const c of cells) {
        if (Math.floor(c.cell / N) !== r0) sameR = false;
        if (c.cell % N !== c0) sameC = false;
      }
      if (!sameR && !sameC) return { ok: false, why: 'TILES MUST BE IN ONE LINE' };
      horiz = sameR;
    }
    const lineFrom = (cell, h) => {
      let a = cell, b = cell;
      if (h) { while (a % N > 0 && bd[a - 1]) a--; while (b % N < N - 1 && bd[b + 1]) b++; }
      else { while (a >= N && bd[a - N]) a -= N; while (b < 110 && bd[b + N]) b += N; }
      return [a, b];
    };
    const mk = (a, b, step) => {
      let s = ''; const cs = [];
      for (let i = a; i <= b; i += step) { s += bd[i]; cs.push(i); }
      return { word: s, cells: cs };
    };
    const words = [];
    if (horiz === null) {
      const c0 = cells[0].cell;
      const [ah, bh] = lineFrom(c0, true);
      const [av, bv] = lineFrom(c0, false);
      if (bh > ah) words.push(mk(ah, bh, 1));
      if (bv > av) words.push(mk(av, bv, N));
      if (!words.length) return { ok: false, why: 'THE TILE MUST TOUCH ANOTHER TILE' };
    } else {
      const step = horiz ? 1 : N;
      let lo = 1e9, hi = -1;
      for (const c of cells) { if (c.cell < lo) lo = c.cell; if (c.cell > hi) hi = c.cell; }
      for (let i = lo; i <= hi; i += step) if (!bd[i]) return { ok: false, why: 'NO GAPS ALLOWED IN A WORD' };
      const [a, b] = lineFrom(lo, horiz);
      words.push(mk(a, b, step));
      for (const c of cells) {
        const [pa, pb] = lineFrom(c.cell, !horiz);
        if (pb > pa) words.push(mk(pa, pb, horiz ? N : 1));
      }
    }
    return { ok: true, words: words };
  }
  function scoreWords(words, bd, newSet) {
    let total = 0;
    for (const w of words) {
      let sum = 0, mult = 1;
      for (const cell of w.cells) {
        let v = LV[bd[cell]];
        if (newSet[cell]) {
          const pm = PREM[cell];
          if (pm === 'dl') v *= 2; else if (pm === 'tl') v *= 3;
          else if (pm === 'dw') mult *= 2; else if (pm === 'tw') mult *= 3;
        }
        sum += v;
      }
      total += sum * mult;
    }
    return total;
  }

  window.PD_GAMES = window.PD_GAMES || {};
  window.PD_GAMES.tiletangle = {
    id: 'tiletangle',
    newState(seed) { return freshState(seed); },
    mount(stage, api) {
      loadDict();
      const st = normState(api.state) || freshState(api.seed);

      let W = 0, H = 0, sc = 3.2, ox = 0, oy = 0;
      const cv = api.fitCanvas(onResize);
      const ctx = cv.ctx;
      function onResize(w, h) {
        W = w; H = h;
        sc = Math.min(w / Lw, h / Lh);
        ox = (w - Lw * sc) / 2; oy = (h - Lh * sc) / 2;
      }
      const X = x => ox + x * sc, Y = y => oy + y * sc;

      let phase = 'play';     // play | wait | over
      let pending = [];       // [{cell, letter}]
      let selectedRack = -1;
      let popup = null;       // {text, sub, col, t}
      let lastWords = '';
      let pulseT = 0;

      const isAiTurn = () => api.mode === 'ai' && st.t === 1;
      const bagSum = () => { let n = 0; for (let i = 0; i < 26; i++) n += st.bg[i]; return n; };
      const snap = () => ({ sd: st.sd, bd: st.bd.slice(), rk: [st.rk[0].slice(), st.rk[1].slice()], bg: st.bg.slice(), s: st.s.slice(), t: st.t, ps: st.ps, mv: st.mv });

      function updHud() {
        api.setScores([st.s[0], st.s[1]]);
        const lab = 'bag ' + bagSum() + (st.ps ? ' · passes ' + st.ps : '');
        api.setLabel(0, lab); api.setLabel(1, lab);
      }
      function setStatus() {
        api.setTurn(st.t);
        if (phase === 'over') return;
        if (isAiTurn()) { api.setStatus((api.names[1] || 'Rival') + ' is thinking…'); return; }
        api.setStatus((api.mode === 'pass' ? api.names[st.t] + ' — ' : '') + 'Tap a rack tile, then a board square · first word covers the star');
      }

      /* ---------- rules ---------- */
      function checkPlay(cells) {
        const tb = st.bd.slice();
        for (const c of cells) {
          if (c.cell < 0 || c.cell >= 121 || st.bd[c.cell] || tb[c.cell]) return { ok: false, why: 'THAT SQUARE IS TAKEN' };
          tb[c.cell] = c.letter;
        }
        let filled = 0;
        for (let i = 0; i < 121; i++) if (st.bd[i]) filled++;
        if (filled === 0) {
          if (!cells.some(c => c.cell === CENTER)) return { ok: false, why: 'THE FIRST WORD MUST COVER THE STAR' };
        } else {
          let touched = false;
          for (const c of cells) {
            const r = Math.floor(c.cell / N), col = c.cell % N;
            if (r > 0 && st.bd[c.cell - N]) touched = true;
            if (r < N - 1 && st.bd[c.cell + N]) touched = true;
            if (col > 0 && st.bd[c.cell - 1]) touched = true;
            if (col < N - 1 && st.bd[c.cell + 1]) touched = true;
          }
          if (!touched) return { ok: false, why: 'NEW TILES MUST TOUCH A TILE ON THE BOARD' };
        }
        const ex = extractWords(cells, tb);
        if (!ex.ok) return ex;
        for (const w of ex.words) {
          if (w.word.length < 2) return { ok: false, why: 'WORDS NEED AT LEAST TWO LETTERS' };
          if (w.word.length > 11 || !DICT.has(w.word)) return { ok: false, why: 'NO WORD “' + w.word.toUpperCase() + '”' };
        }
        const newSet = {};
        for (const c of cells) newSet[c.cell] = true;
        let pts = scoreWords(ex.words, tb, newSet);
        if (cells.length === 7) pts += 25;
        return { ok: true, pts: pts, words: ex.words.map(w => w.word) };
      }

      function drawTo(me) {
        let guard = 0;
        while (st.rk[me].length < 7 && guard++ < 20) {
          let total = 0; for (let i = 0; i < 26; i++) total += st.bg[i];
          if (total <= 0) break;
          let k = api.rand.int(0, total - 1), i = 0;
          while (k >= st.bg[i]) { k -= st.bg[i]; i++; }
          st.bg[i]--; st.rk[me].push(ALPHA[i]);
        }
        st.rk[me].sort();
      }

      function beginTurn() {
        phase = 'play';
        pending = []; selectedRack = -1; popup = null;
        updHud();
        setStatus();
        if (isAiTurn()) aiTurn();
      }

      function finish() {
        phase = 'over';
        pending = []; selectedRack = -1;
        const w = st.s[0] > st.s[1] ? 0 : st.s[1] > st.s[0] ? 1 : null;
        api.sfx('win');
        api.gameOver({ winner: w, detail: st.s[0] + ' – ' + st.s[1] + ' points' + (st.mv ? ' · ' + st.mv + ' moves' : '') });
      }

      async function playCells(cells) {
        if (phase !== 'play' && phase !== 'wait') return false;
        if (!cells || !cells.length) return false;
        const res = checkPlay(cells);
        if (!res.ok) {
          popup = { text: res.why, sub: '', col: '#fca5a5', t: 0 };
          api.sfx('err'); api.haptic(16);
          return false;
        }
        phase = 'wait';
        const me = st.t;
        for (const c of cells) {
          st.bd[c.cell] = c.letter;
          const i = st.rk[me].indexOf(c.letter);
          if (i >= 0) st.rk[me].splice(i, 1);
        }
        st.s[me] += res.pts;
        st.ps = 0; st.mv++;
        pending = []; selectedRack = -1;
        const n = cells.length;
        popup = { text: (n === 7 ? 'TANGLE! +' : '+') + res.pts, sub: res.words.map(w => w.toUpperCase()).join('  ·  '), col: '#fde047', t: 0 };
        lastWords = popup.sub;
        api.sfx(n === 7 ? 'win' : 'score'); api.haptic(n === 7 ? 30 : 14);
        drawTo(me);
        updHud();
        await api.wait(820);
        if (!api.alive || phase === 'over') return true;
        if (bagSum() === 0 && (st.rk[0].length === 0 || st.rk[1].length === 0)) { finish(); return true; }
        st.t = 1 - me;
        const r = await api.betweenTurns(snap(), st.t);
        if (!api.alive || phase === 'over') return true;
        if (r === 'blocked') return true;
        beginTurn();
        return true;
      }

      async function doPass() {
        if (phase !== 'play') return;
        phase = 'wait';
        pending = []; selectedRack = -1;
        const me = st.t;
        st.ps++;
        popup = { text: 'PASS', sub: st.ps >= 2 ? 'two passes in a row' : (api.names[me] || '') + ' — no play', col: '#fca5a5', t: 0 };
        api.sfx('wait');
        updHud();
        await api.wait(620);
        if (!api.alive || phase === 'over') return;
        if (st.ps >= 2) { finish(); return; }
        st.t = 1 - me;
        const r = await api.betweenTurns(snap(), st.t);
        if (!api.alive || phase === 'over') return;
        if (r === 'blocked') return;
        beginTurn();
      }

      function recallAll() {
        const me = st.t;
        for (const p of pending) st.rk[me].push(p.letter);
        if (pending.length) st.rk[me].sort();
        pending = []; selectedRack = -1;
      }

      /* ---------- AI ---------- */
      function aiCandidates() {
        const W = getSorted();
        const bd = st.bd;
        const rack = st.rk[1].slice();
        const avail = {};
        for (const ch of rack) avail[ch] = (avail[ch] || 0) + 1;
        const distinct = Object.keys(avail);
        let filled = 0;
        for (let i = 0; i < 121; i++) if (bd[i]) filled++;
        const boardEmpty = filled === 0;
        const lower = (lo, hi, pfx) => {
          let a = lo, b = hi;
          while (a < b) { const m = (a + b) >> 1; if (W[m] < pfx) a = m + 1; else b = m; }
          return a;
        };
        const isWord = pfx => { const i = lower(0, W.length, pfx); return i < W.length && W[i] === pfx; };
        const narrow = (lo, hi, pfx, ch) => {
          const p2 = pfx + ch;
          const a = lower(lo, hi, p2);
          const b = lower(a, hi, p2 + '{');
          return [a, b];
        };
        const crossCheck = (cell, ch, horiz) => {
          // perpendicular neighbours form a word with ch; returns true if valid
          let word = '', len = 1;
          const step = horiz ? N : 1;
          const posIdx = horiz ? Math.floor(cell / N) : cell % N;
          let i = cell - step, steps = 0;
          while (steps < posIdx && bd[i]) { word = bd[i] + word; i -= step; steps++; len++; }
          word += ch;
          i = cell + step; steps = 0;
          const room = horiz ? 10 - Math.floor(cell / N) : 10 - (cell % N);
          while (steps < room && bd[i]) { word += bd[i]; i += step; steps++; len++; }
          if (len === 1) return 1;
          if (len > 11) return 0;
          return isWord(word) ? len : 0;
        };
        const out = [];
        const seen = {};
        let used = {};
        let placed = [];
        let guard = 0;
        const record = (count, crossAnchored, hasExisting) => {
          if (guard > 600) return;
          if (!placed.length) return;
          if (boardEmpty) { if (!placed.some(p => p.cell === CENTER)) return; }
          else if (!hasExisting && !crossAnchored) return;
          const cells = placed.map(p => ({ cell: p.cell, letter: p.letter }));
          const key = cells.map(c => c.cell + c.letter).sort().join(',');
          if (seen[key]) return;
          seen[key] = true;
          const res = checkPlay(cells);
          if (!res.ok) return;
          guard++;
          out.push({ cells: cells, score: res.pts, words: res.words });
        };
        const runLine = (horiz) => {
          for (let line = 0; line < N; line++) {
            const cellAt = p => horiz ? line * N + p : p * N + line;
            for (let c0 = 0; c0 < N; c0++) {
              const cell0 = cellAt(c0);
              if (c0 > 0 && bd[cellAt(c0 - 1)]) continue;       // a run that started earlier is handled from its start
              used = {};
              placed = [];
              let crossAnch = false;
              const finishWord = (pfx, lo, count, anch, hasEx) => {
                const L = pfx.length;
                if (L >= 2) {
                  const exact = lo < W.length && W[lo] === pfx;
                  if (exact && (hasEx || anch || boardEmpty)) record(count, anch, hasEx);
                } else if (L === 1 && count === 1 && anch) record(count, anch, hasEx);
              };
              const dfs = (pos, pfx, lo, hi, count, anch, hasEx) => {
                if (out.length > 500) return;
                if (pos >= N) {
                  if (count > 0) finishWord(pfx, lo, count, anch, hasEx);
                  return;
                }
                const cell = cellAt(pos);
                const bc = bd[cell];
                if (bc) {
                  const nx = narrow(lo, hi, pfx, bc);
                  if (nx[0] >= nx[1]) return;
                  dfs(pos + 1, pfx + bc, nx[0], nx[1], count, anch, true);
                  return;
                }
                // option: the word ends here
                if (count > 0) finishWord(pfx, lo, count, anch, hasEx);
                if (count >= 7) return;
                for (const ch of distinct) {
                  if ((used[ch] || 0) >= avail[ch]) continue;
                  const nx = narrow(lo, hi, pfx, ch);
                  if (nx[0] >= nx[1]) continue;
                  const cross = crossCheck(cell, ch, horiz);
                  if (!cross) continue;
                  used[ch] = (used[ch] || 0) + 1;
                  placed.push({ cell: cell, letter: ch });
                  dfs(pos + 1, pfx + ch, nx[0], nx[1], count + 1, anch || cross > 1, hasEx);
                  placed.pop();
                  used[ch]--;
                }
              };
              dfs(c0, '', 0, W.length, 0, false, false);
            }
          }
        };
        runLine(true);
        runLine(false);
        return out;
      }
      function aiPick() {
        const cands = aiCandidates();
        if (!cands.length) return null;
        cands.sort((a, b) => b.score - a.score);
        const best = cands[0].score;
        const top = cands.filter(c => c.score >= best * 0.8).slice(0, 6);
        const r = api.rand();
        if (r < 0.3) return top[Math.floor(api.rand() * top.length) % top.length];
        return top[0];
      }
      async function aiTurn() {
        phase = 'wait';
        updHud();
        setStatus();
        await api.wait(720);
        if (!api.alive || phase === 'over') return;
        let pick = null;
        try { pick = aiPick(); } catch (e) { pick = null; }
        await api.wait(380);
        if (!api.alive || phase === 'over') return;
        if (!pick) { doPass(); return; }
        playCells(pick.cells);
      }

      /* ---------- input ---------- */
      function rackTileAt(x, y) {
        const rack = st.rk[st.t];
        for (let i = 0; i < rack.length; i++) {
          const tx = RX0 + i * (RW + RGAP);
          if (x >= tx && x <= tx + RW && y >= RY && y <= RY + RH) return i;
        }
        return -1;
      }
      function onTap(x, y) {
        if (phase !== 'play' || isAiTurn()) return;
        if (x >= BX && x < BX + N * CS && y >= BY && y < BY + N * CS) {
          const c = Math.floor((x - BX) / CS), r = Math.floor((y - BY) / CS);
          const cell = r * N + c;
          const pi = pending.findIndex(p => p.cell === cell);
          if (pi >= 0) {
            const p = pending.splice(pi, 1)[0];
            st.rk[st.t].push(p.letter); st.rk[st.t].sort();
            selectedRack = -1;
            api.sfx('tick'); api.haptic(4);
            return;
          }
          if (st.bd[cell]) { api.sfx('err'); return; }
          if (selectedRack < 0 || selectedRack >= st.rk[st.t].length) {
            popup = { text: 'PICK A TILE FROM YOUR RACK FIRST', sub: '', col: '#fcd34d', t: 0 };
            api.sfx('err');
            return;
          }
          const letter = st.rk[st.t][selectedRack];
          st.rk[st.t].splice(selectedRack, 1);
          pending.push({ cell: cell, letter: letter });
          selectedRack = -1;
          api.sfx('tap'); api.haptic(6);
          return;
        }
        const ri = rackTileAt(x, y);
        if (ri >= 0) {
          selectedRack = selectedRack === ri ? -1 : ri;
          api.sfx('tap'); api.haptic(4);
          return;
        }
        for (const name in BTNS) {
          const b = BTNS[name];
          if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { press(name); return; }
        }
      }
      function press(name) {
        if (phase !== 'play' || isAiTurn()) return;
        if (name === 'shuffle') {
          const r = st.rk[st.t];
          for (let i = r.length - 1; i > 0; i--) { const k = api.rand.int(0, i); const t = r[i]; r[i] = r[k]; r[k] = t; }
          selectedRack = -1;
          api.sfx('tick');
        } else if (name === 'recall') {
          if (pending.length) { recallAll(); api.sfx('tick'); }
        } else if (name === 'pass') {
          doPass();
        } else if (name === 'play') {
          if (!pending.length) { popup = { text: 'PLACE A TILE ON THE BOARD FIRST', sub: '', col: '#fcd34d', t: 0 }; api.sfx('err'); return; }
          playCells(pending.map(p => ({ cell: p.cell, letter: p.letter })));
        }
      }
      cv.canvas.addEventListener('pointerdown', e => {
        if (phase !== 'play' || isAiTurn()) return;
        e.preventDefault();
        const r = cv.canvas.getBoundingClientRect();
        onTap((e.clientX - r.left - ox) / sc, (e.clientY - r.top - oy) / sc);
      });

      /* ---------- drawing ---------- */
      function cellXY(cell) {
        const r = Math.floor(cell / N), c = cell % N;
        return { x: BX + c * CS, y: BY + r * CS };
      }
      const PREM_FILL = { '': '#f3e2cb', dl: '#bfe3fb', tl: '#60a5fa', dw: '#f9a8d4', tw: '#e11d48' };
      const PREM_TXT = { dl: '2', tl: '3', dw: '2×', tw: '3×' };
      const PREM_INK = { dl: '#1e3a5f', tl: '#ffffff', dw: '#5b1230', tw: '#ffffff' };

      function drawTile(x, y, w, h, letter, opts) {
        opts = opts || {};
        const f = (opts.lift || 0);
        const yy = y - f;
        ctx.save();
        ctx.shadowColor = opts.glow ? 'rgba(251,191,36,.75)' : 'rgba(0,0,0,.4)';
        ctx.shadowBlur = (opts.glow ? 12 : 6) * sc; ctx.shadowOffsetY = (opts.glow ? 3 : 2) * sc;
        const g = ctx.createLinearGradient(x, yy, x, yy + h);
        g.addColorStop(0, '#fffaf0'); g.addColorStop(0.55, '#f6e6c8'); g.addColorStop(1, '#e3c89f');
        ctx.fillStyle = g;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, yy, w, h, 1.3 * sc); else ctx.rect(x, yy, w, h);
        ctx.fill();
        ctx.restore();
        ctx.strokeStyle = opts.glow ? '#f59e0b' : 'rgba(90,55,20,.55)';
        ctx.lineWidth = Math.max(1, (opts.glow ? 0.55 : 0.3) * sc);
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x + 0.15 * sc, yy + 0.15 * sc, w - 0.3 * sc, h - 0.3 * sc, 1.2 * sc); else ctx.rect(x, yy, w, h);
        ctx.stroke();
        if (letter) {
          ctx.font = '900 ' + Math.round(h * 0.56) + 'px -apple-system, system-ui, "Segoe UI", sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = '#3b1d10';
          ctx.fillText(letter.toUpperCase(), x + w * 0.5, yy + h * 0.44);
          ctx.font = '800 ' + Math.round(h * 0.24) + 'px -apple-system, system-ui, sans-serif';
          ctx.fillStyle = 'rgba(90,50,20,.8)';
          ctx.textAlign = 'right';
          ctx.fillText(String(LV[letter]), x + w - 0.7 * sc, yy + h - 1.5 * sc);
          ctx.textAlign = 'center';
        }
      }

      function draw() {
        if (!W || !H) return;
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#3a1024'); bg.addColorStop(0.5, '#4a152c'); bg.addColorStop(1, '#23091a');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
        const glow = ctx.createRadialGradient(W / 2, Y(60), 20, W / 2, Y(60), W * 1.05);
        glow.addColorStop(0, 'rgba(251,146,60,.2)'); glow.addColorStop(1, 'rgba(251,146,60,0)');
        ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);

        // board backing
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 18 * sc; ctx.shadowOffsetY = 6 * sc;
        ctx.fillStyle = '#1c0a14';
        rr(X(BX - 1.6), Y(BY - 1.6), (N * CS + 3.2) * sc, (N * CS + 3.2) * sc, 2.4 * sc); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = 'rgba(251, 191, 36, .4)'; ctx.lineWidth = Math.max(1, 0.4 * sc);
        rr(X(BX - 1.1), Y(BY - 1.1), (N * CS + 2.2) * sc, (N * CS + 2.2) * sc, 2 * sc); ctx.stroke();

        const pendMap = {};
        for (const p of pending) pendMap[p.cell] = true;
        for (let cell = 0; cell < 121; cell++) {
          const p = cellXY(cell);
          const x = X(p.x) + 0.28 * sc, y = Y(p.y) + 0.28 * sc, s = (CS - 0.56) * sc;
          const pm = PREM[cell];
          if (st.bd[cell]) {
            // filled square under a placed tile
            ctx.fillStyle = 'rgba(243,226,203,.16)';
            rr(x, y, s, s, 1.1 * sc); ctx.fill();
          } else {
            const isStar = cell === CENTER;
            ctx.fillStyle = isStar ? '#fbbf24' : PREM_FILL[pm];
            rr(x, y, s, s, 1.1 * sc); ctx.fill();
            ctx.strokeStyle = 'rgba(0,0,0,.16)'; ctx.lineWidth = Math.max(1, 0.2 * sc);
            rr(x, y, s, s, 1.1 * sc); ctx.stroke();
            if (isStar) {
              ctx.fillStyle = '#7c2d12';
              ctx.font = '900 ' + Math.round(CS * 0.44 * sc) + 'px -apple-system, system-ui, sans-serif';
              ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
              ctx.fillText('★', x + s / 2, y + s / 2 + 0.2 * sc);
            } else if (pm && cell !== CENTER) {
              ctx.fillStyle = PREM_INK[pm];
              ctx.font = '900 ' + Math.round(CS * (PREM_TXT[pm].length > 1 ? 0.36 : 0.46) * sc) + 'px -apple-system, system-ui, sans-serif';
              ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
              ctx.fillText(PREM_TXT[pm], x + s / 2, y + s / 2 + 0.2 * sc);
            }
          }
        }
        // committed tiles
        for (let cell = 0; cell < 121; cell++) {
          if (!st.bd[cell]) continue;
          const p = cellXY(cell);
          drawTile(X(p.x) + 0.55 * sc, Y(p.y) + 0.55 * sc, (CS - 1.1) * sc, (CS - 1.1) * sc, st.bd[cell], {});
        }
        // pending tiles
        for (const pd of pending) {
          const p = cellXY(pd.cell);
          drawTile(X(p.x) + 0.4 * sc, Y(p.y) + 0.3 * sc, (CS - 0.8) * sc, (CS - 0.8) * sc, pd.letter, { lift: 0.5 * sc, glow: true });
        }

        // message / popup
        if (popup) {
          const p = popup;
          const a = p.t < 0.1 ? p.t / 0.1 : p.t > 0.78 ? Math.max(0, 1 - (p.t - 0.78) / 0.26) : 1;
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, a));
          const ty = Y(106.5);
          const fs = Math.round(4.6 * sc);
          ctx.font = '900 ' + fs + 'px -apple-system, system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          const tw = ctx.measureText(p.text).width;
          const subW = p.sub ? (function () { ctx.font = '700 ' + Math.round(3.0 * sc) + 'px -apple-system, system-ui, sans-serif'; const w = ctx.measureText(p.sub).width; ctx.font = '900 ' + fs + 'px -apple-system, system-ui, sans-serif'; return w; })() : 0;
          const bw = Math.min(W - 14 * sc, Math.max(tw, subW) + 9 * sc);
          const bh = p.sub ? 8.6 * sc : 6.4 * sc;
          ctx.fillStyle = 'rgba(20,8,14,.86)';
          rr(W / 2 - bw / 2, ty - bh / 2, bw, bh, bh / 2); ctx.fill();
          ctx.fillStyle = p.col;
          ctx.fillText(p.text, W / 2, ty - (p.sub ? 1.4 * sc : 0));
          if (p.sub) {
            ctx.font = '700 ' + Math.round(3.0 * sc) + 'px -apple-system, system-ui, sans-serif';
            ctx.fillStyle = '#fde68a';
            ctx.fillText(p.sub, W / 2, ty + 2.3 * sc);
          }
          ctx.restore();
          ctx.textBaseline = 'alphabetic';
        } else if (lastWords && phase === 'play' && !isAiTurn() && !pending.length) {
          ctx.font = '700 ' + Math.round(2.9 * sc) + 'px -apple-system, system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = 'rgba(253,230,138,.5)';
          ctx.fillText('last: ' + lastWords, W / 2, Y(106.5));
          ctx.textBaseline = 'alphabetic';
        }

        // rack tiles
        const rack = st.rk[st.t] || [];
        for (let i = 0; i < rack.length; i++) {
          const tx = RX0 + i * (RW + RGAP);
          const sel = selectedRack === i;
          drawTile(X(tx), Y(RY), RW * sc, RH * sc, rack[i], { lift: sel ? 1.6 * Math.max(0.5, 1 + Math.sin(pulseT * 6) * 0.14) * sc : 0, glow: sel });
        }
        if (phase === 'play' && !isAiTurn()) {
          ctx.fillStyle = 'rgba(255,255,255,.1)';
          for (let i = rack.length; i < 7; i++) {
            const tx = RX0 + i * (RW + RGAP);
            rr(X(tx), Y(RY), RW * sc, RH * sc, 1.3 * sc); ctx.fill();
          }
        }

        // buttons
        for (const name in BTNS) {
          const b = BTNS[name];
          const enabled = phase === 'play' && !isAiTurn() && (name !== 'play' || pending.length > 0) && (name !== 'recall' || pending.length > 0);
          const primary = name === 'play';
          ctx.save();
          ctx.globalAlpha = enabled ? 1 : (phase === 'over' ? 0.25 : 0.45);
          if (primary) {
            const g = ctx.createLinearGradient(X(b.x), 0, X(b.x + b.w), 0);
            g.addColorStop(0, '#fb923c'); g.addColorStop(1, '#f43f5e');
            ctx.fillStyle = g;
          } else ctx.fillStyle = 'rgba(255,255,255,.14)';
          rr(X(b.x), Y(b.y), b.w * sc, b.h * sc, 2.2 * sc); ctx.fill();
          if (!primary) {
            ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = Math.max(1, 0.3 * sc);
            rr(X(b.x) + 0.15 * sc, Y(b.y) + 0.15 * sc, b.w * sc - 0.3 * sc, b.h * sc - 0.3 * sc, 2.05 * sc); ctx.stroke();
          }
          ctx.fillStyle = '#ffffff';
          ctx.font = '800 ' + Math.round((primary ? 3.7 : 3.3) * sc) + 'px -apple-system, system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(b.label, X(b.x + b.w / 2), Y(b.y + b.h / 2) + 0.15 * sc);
          ctx.restore();
        }
        ctx.textBaseline = 'alphabetic';
      }
      function rr(x, y, w, h, r) {
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
        else ctx.rect(x, y, w, h);
      }

      /* ---------- boot + hooks ---------- */
      updHud();
      window.__tt = {
        st: st,
        get phase() { return phase; },
        get pending() { return pending.map(p => ({ cell: p.cell, letter: p.letter })); },
        get selectedRack() { return selectedRack; },
        beginTurn: beginTurn, checkPlay: checkPlay, playCells: playCells, doPass: doPass,
        onTap: onTap, press: press, aiCandidates: aiCandidates, aiPick: aiPick, extractWords: extractWords,
        pendingSet: function (arr) { pending = arr.map(p => ({ cell: p.cell, letter: p.letter })); },
        PREM: PREM, LV: LV, BAG: BAG, CENTER: CENTER, BTNS: BTNS,
        rackRect: function (i) { return { x: RX0 + i * (RW + RGAP), y: RY, w: RW, h: RH }; },
        cellRect: function (cell) { return { x: BX + (cell % N) * CS, y: BY + Math.floor(cell / N) * CS, w: CS, h: CS }; },
        geom: () => ({ sc: sc, ox: ox, oy: oy, W: W, H: H }),
        dictSize: () => DICT.size
      };

      api.loop(dt => {
        pulseT += dt;
        if (popup) { popup.t += dt; if (popup.t > 1.1) popup = null; }
        draw();
      });

      beginTurn();
    }
  };
})();
