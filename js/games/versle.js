/* PlayDuel — Versle: guess the 5-letter KJV word hidden in a real verse (Wordle-style), vs Computer, Pass & Play or link/QR */
(function () {
  'use strict';
  const LEN = 5, TRIES = 6, MAXR = 7; // result 1..6 = solved in that many guesses, 7 = out of guesses

  function puzzles() { return (window.PD_VERSLE && window.PD_VERSLE.list) || []; }
  function dict() { return new Set(((window.PD_WORDS && window.PD_WORDS.list) || '').split(' ')); }

  function ensureData(cb) {
    const need = [];
    if (!puzzles().length) need.push('js/versle-data.js');
    if (!(window.PD_WORDS && window.PD_WORDS.list)) need.push('js/words.js');
    let left = need.length;
    if (!left) { cb(null); return; }
    let failed = false;
    function done() { if (--left === 0) cb(failed ? new Error('load failed') : null); }
    need.forEach(function (src) {
      const sc = document.createElement('script');
      sc.src = src;
      sc.onload = done;
      sc.onerror = function () { failed = true; done(); };
      document.head.appendChild(sc);
    });
  }

  // 2 = right letter, right spot · 1 = in the word, wrong spot · 0 = not in the word
  function evalGuess(guess, word) {
    const st = [0, 0, 0, 0, 0];
    const left = {};
    for (let i = 0; i < LEN; i++) {
      if (guess[i] === word[i]) st[i] = 2;
      else left[word[i]] = (left[word[i]] || 0) + 1;
    }
    for (let i = 0; i < LEN; i++) {
      if (st[i] === 0 && left[guess[i]] > 0) { st[i] = 1; left[guess[i]]--; }
    }
    return st;
  }

  function freshState(seed, N) {
    const sd = (seed >>> 0) || 1;
    const r = PD.rng(PD.hash('vs|' + sd));
    return { p: Math.floor(r() * N) % N, r: [null, null], t: 0 };
  }
  function norm(s, N) {
    if (!s || typeof s.p !== 'number' || Math.floor(s.p) !== s.p || s.p < 0 || s.p >= N) return null;
    if (!Array.isArray(s.r) || s.r.length !== 2 || !Array.isArray(s.r)) return null;
    const okR = v => v === null || (typeof v === 'number' && Math.floor(v) === v && v >= 1 && v <= MAXR);
    if (!okR(s.r[0]) || !okR(s.r[1])) return null;
    if (s.t !== 0 && s.t !== 1) return null;
    return { p: s.p, r: [s.r[0], s.r[1]], t: s.t };
  }

  window.PD_GAMES = window.PD_GAMES || {};
  window.PD_GAMES.versle = {
    id: 'versle',
    newState(seed) { return { t: 0 }; },
    mount(stage, api) {
      api.setStageBg('linear-gradient(160deg,#0b1226 0%,#141c3d 55%,#1e1b4b 100%)');
      api.setScores(null);
      stage.innerHTML = '<div class="vs-wrap"><div class="vs-verse" style="margin-top:34%"><p class="vs-vtext">Loading the verse bank…</p></div></div>';
      api.setStatus('Loading the word bank…');
      ensureData(function (err) {
        if (!api.alive) return;
        if (err || !puzzles().length) {
          stage.innerHTML = '<div class="vs-wrap"><div class="vs-verse" style="margin-top:34%"><p class="vs-vtext">Could not load the word bank.<br><span style="font-family:inherit;font-size:12px;opacity:.8">Check your connection and open the game again.</span></p></div></div>';
          api.setStatus('Word bank failed to load');
          return;
        }
        start(stage, api);
      });
    }
  };

  function start(stage, api) {
    const N = puzzles().length;
    const DICT = dict();
    const st = (api.mode !== 'ai' && norm(api.state, N)) || freshState((api.state && api.state.sd) || api.seed, N);
    if (st.r[st.t] != null) st.t = st.r[0] == null ? 0 : 1;

    let seat = st.t, rows = [], cur = '', busy = false, boardActive = false, aiThinking = false;
    const keySt = {};

    const pz = () => puzzles()[st.p];
    const snap = () => ({ p: st.p, r: st.r.slice(), t: st.t });
    const wordOf = () => String(pz()[0]).toLowerCase();
    const desc = r => r <= TRIES ? 'solved in ' + r + (r === 1 ? ' guess' : ' guesses') : 'no solve';
    const scoreOf = r => r == null ? null : (r <= TRIES ? String(r) : '✗');

    function updHud() {
      api.setScores([scoreOf(st.r[0]), scoreOf(st.r[1])]);
      const lbl = i => st.r[i] != null ? 'guesses used' : (aiThinking && i === 1 ? 'thinking' : (i === seat && boardActive ? 'guessing' : 'waiting'));
      api.setLabel(0, lbl(0)); api.setLabel(1, lbl(1));
    }
    function statusLine() {
      const pre = api.mode === 'pass' ? api.names[seat] + ' — ' : '';
      return pre + 'Guess the hidden word — try ' + Math.min(rows.length + 1, TRIES) + ' of ' + TRIES;
    }
    function verseHtml(reveal) {
      const word = wordOf();
      const raw = PD.esc(String(pz()[1]));
      const shown = raw.replace(new RegExp('\\b' + word + '\\b', 'ig'), function (m) {
        return reveal ? '<b class="vs-word">' + m + '</b>' : '<b class="vs-blank">_____</b>';
      });
      return '<p class="vs-vtext">' + shown + '</p><span class="vs-ref">' + PD.esc(String(pz()[2])) + ' · KJV</span>';
    }
    function banner(text, cls) {
      const wrap = stage.querySelector('.vs-wrap');
      if (!wrap) return;
      const old = wrap.querySelector('.vs-banner');
      if (old) old.remove();
      const d = document.createElement('div');
      d.className = 'vs-banner' + (cls ? ' ' + cls : '');
      d.innerHTML = '<span>' + PD.esc(text) + '</span>';
      wrap.appendChild(d);
    }
    function keyBtn(k, cls, label) {
      return '<button type="button" class="vs-key' + (cls ? ' ' + cls : '') + '" data-k="' + k + '" aria-label="' + (label || k) + '">' + (label || k.toUpperCase()) + '</button>';
    }

    /* ---------- rendering ---------- */
    function renderBoard() {
      const wrap = document.createElement('div');
      wrap.className = 'vs-wrap';
      wrap.innerHTML =
        '<div class="vs-top"><span>Verse word #' + (st.p + 1) + ' / ' + N + '</span><span class="vs-who">👤 ' + PD.esc(api.names[seat]) + '</span></div>' +
        '<div class="vs-verse" id="vsVerse">' + verseHtml(false) + '</div>' +
        '<div class="vs-grid" id="vsGrid"></div>' +
        '<div class="vs-keys" id="vsKeys">' +
          '<div class="vs-krow">' + 'qwertyuiop'.split('').map(k => keyBtn(k)).join('') + '</div>' +
          '<div class="vs-krow">' + 'asdfghjkl'.split('').map(k => keyBtn(k)).join('') + '</div>' +
          '<div class="vs-krow">' + keyBtn('enter', 'wide', '⏎') + 'zxcvbnm'.split('').map(k => keyBtn(k)).join('') + keyBtn('back', 'wide', '⌫') + '</div>' +
        '</div>';
      stage.innerHTML = '';
      stage.appendChild(wrap);
      wrap.querySelector('#vsKeys').addEventListener('click', function (e) {
        const b = e.target.closest('button[data-k]');
        if (!b) return;
        press(b.dataset.k);
      });
      paintGrid();
      paintKeys();
    }

    function paintGrid(animRow) {
      const g = stage.querySelector('#vsGrid');
      if (!g) return;
      let html = '';
      for (let r = 0; r < TRIES; r++) {
        const done = rows[r];
        const word = done ? done.w : (r === rows.length ? cur : '');
        html += '<div class="vs-row" data-r="' + r + '">';
        for (let c = 0; c < LEN; c++) {
          const ch = word[c] || '';
          let cls = 'vs-cell' + (ch ? ' filled' : '');
          let attr = '';
          if (done) {
            attr = ' data-st="' + done.st[c] + '"';
            if (r === animRow) { cls += ' rev'; attr += ' style="animation-delay:' + (c * 85) + 'ms"'; }
          }
          html += '<div class="' + cls + '"' + attr + '>' + (ch ? PD.esc(ch.toUpperCase()) : '') + '</div>';
        }
        html += '</div>';
      }
      g.innerHTML = html;
    }

    function paintKeys() {
      const box = stage.querySelector('#vsKeys');
      if (!box) return;
      box.querySelectorAll('button[data-k]').forEach(function (b) {
        const k = b.dataset.k;
        if (k.length === 1 && keySt[k] != null) b.dataset.st = keySt[k];
      });
    }

    function shakeRow() {
      const row = stage.querySelector('.vs-row[data-r="' + rows.length + '"]');
      if (!row) return;
      row.classList.remove('shake');
      void row.offsetWidth;
      row.classList.add('shake');
    }

    /* ---------- input ---------- */
    function typeLetter(ch) {
      if (!boardActive || busy || cur.length >= LEN) return;
      cur += ch;
      api.sfx('tick');
      paintGrid();
    }
    function back() {
      if (!boardActive || busy || !cur.length) return;
      cur = cur.slice(0, -1);
      paintGrid();
    }
    function press(k) {
      if (!boardActive || busy) return;
      if (k === 'enter') submit();
      else if (k === 'back') back();
      else typeLetter(k);
    }

    function onKey(e) {
      if (!api.alive || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('.overlay:not([hidden])')) return; // mode / pass / share / result dialog is up
      const k = e.key;
      if (k === 'Enter') { e.preventDefault(); press('enter'); }
      else if (k === 'Backspace') { e.preventDefault(); press('back'); }
      else if (k.length === 1 && /[a-zA-Z]/.test(k)) press(k.toLowerCase());
    }
    document.addEventListener('keydown', onKey);
    api.cleanup(function () { document.removeEventListener('keydown', onKey); });

    async function submit() {
      if (!boardActive || busy) return;
      const word = wordOf();
      if (cur.length < LEN) { shakeRow(); api.sfx('err'); api.toast('Type a 5-letter word first'); return; }
      const guess = cur.toLowerCase();
      if (guess !== word && !DICT.has(guess)) {
        shakeRow(); api.sfx('err');
        api.toast('Not in the word list — try another 5-letter word');
        return;
      }
      busy = true;
      const k = rows.length;
      const res = evalGuess(guess, word);
      rows.push({ w: guess, st: res });
      cur = '';
      for (let i = 0; i < LEN; i++) {
        const ch = guess[i];
        if (keySt[ch] == null || res[i] > keySt[ch]) keySt[ch] = res[i];
      }
      paintGrid(k);
      paintKeys();
      const solved = res.every(x => x === 2);
      if (solved) {
        api.sfx('win'); api.haptic(16);
        await api.wait(900);
        if (!api.alive) return;
        busy = false;
        endBoard(k + 1);
        return;
      }
      if (k + 1 >= TRIES) {
        api.sfx('lose'); api.haptic(20);
        await api.wait(950);
        if (!api.alive) return;
        busy = false;
        endBoard(MAXR);
        return;
      }
      api.sfx('pop');
      api.setStatus(statusLine());
      busy = false;
    }

    /* ---------- turn flow ---------- */
    function beginTurn() {
      seat = st.t;
      rows = []; cur = ''; busy = false; aiThinking = false; boardActive = true;
      for (const k in keySt) delete keySt[k];
      api.setTurn(seat);
      updHud();
      renderBoard();
      api.setStatus(statusLine());
    }

    async function endBoard(result) {
      boardActive = false;
      busy = false;
      const mySeat = seat;
      st.r[mySeat] = result;
      const v = stage.querySelector('#vsVerse');
      if (v) v.innerHTML = verseHtml(true);
      if (result <= TRIES) banner('Solved in ' + result + (result === 1 ? ' guess!' : ' guesses!'), '');
      else banner('Out of guesses — the word was ' + wordOf().toUpperCase(), 'miss');
      updHud();
      api.setStatus(api.names[mySeat] + ' ' + (result <= TRIES ? 'solved it in ' + result : 'ran out of guesses') + ' — the word was ' + wordOf().toUpperCase());
      await api.wait(1500);
      if (!api.alive) return;
      if (st.r[0] != null && st.r[1] != null) { finish(); return; }
      if (api.mode === 'ai') { aiTurn(); return; }
      st.t = 1 - mySeat;
      const r = await api.betweenTurns(snap(), st.t);
      if (!api.alive) return;
      if (r === 'blocked') return;
      if (r === 'ai') { aiTurn(); return; }
      beginTurn();
    }

    async function aiTurn() {
      aiThinking = true;
      boardActive = false;
      st.t = 1;
      api.setTurn(1);
      updHud();
      api.setStatus(api.names[1] + ' is working it out…');
      await api.wait(1400);
      if (!api.alive) return;
      const ok = api.rand() < 0.75;
      const rAi = ok ? 2 + Math.floor(api.rand() * 4) : MAXR;
      st.r[1] = rAi;
      aiThinking = false;
      const v = stage.querySelector('#vsVerse');
      if (v) v.innerHTML = verseHtml(true);
      banner('🤖 ' + (ok ? 'Solved in ' + rAi + (rAi === 1 ? ' guess' : ' guesses') : 'Out of guesses'), ok ? 'info' : 'miss');
      updHud();
      api.setStatus(api.names[1] + (ok ? ' solved it in ' + rAi + ' guesses' : ' could not crack it — the word was ' + wordOf().toUpperCase()));
      await api.wait(1200);
      if (!api.alive) return;
      finish();
    }

    function finish() {
      boardActive = false; aiThinking = false;
      const a = st.r[0], b = st.r[1];
      const w = a < b ? 0 : b < a ? 1 : null;
      const v = stage.querySelector('#vsVerse');
      if (v) v.innerHTML = verseHtml(true);
      api.gameOver({ winner: w, detail: api.names[0] + ': ' + desc(a) + ' · ' + api.names[1] + ': ' + desc(b) });
    }

    window.__vs = {
      st: st, pz: pz, puzzleWord: wordOf, evalGuess: evalGuess, freshState: freshState,
      typeGuess: function (w) { cur = String(w || '').toLowerCase().slice(0, LEN); return submit(); },
      solve: function () { cur = wordOf(); return submit(); },
      press: press,
      get cur() { return cur; }, get seat() { return seat; }, get busy() { return busy; },
      get boardActive() { return boardActive; },
      get rows() { return rows.slice(); },
      get phase() { return boardActive ? 'play' : (aiThinking ? 'ai' : 'wait'); }
    };

    if (st.r[0] != null && st.r[1] != null) finish();
    else beginTurn();
  }
})();
