/* PlayDuel — Bible Trivia Live: 10-question KJV duel (computer, pass-and-play, link/QR) + host-paced group mode for up to 300 teams */
(function () {
  'use strict';
  const ROUNDS = 10;
  const MAX_TEAMS = 300;
  const RIGHT = 0; // bank entries are [question, [correct, wrong, wrong, wrong]]

  function bank() { return (window.PD_BIBLE_QB && window.PD_BIBLE_QB.list) || []; }

  function loadBank(cb) {
    if (bank().length) { cb(null); return; }
    const sc = document.createElement('script');
    sc.src = 'js/bible-qb.js';
    sc.onload = () => cb(bank().length ? null : new Error('empty bank'));
    sc.onerror = () => cb(new Error('failed to load'));
    document.head.appendChild(sc);
  }

  // Deterministic option order for a bank question inside one match seed, shared by both devices.
  function optionOrder(qi, sd) {
    const r = PD.rng(PD.hash('bt|' + qi + '|' + sd));
    const idx = [0, 1, 2, 3];
    for (let i = 3; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const t = idx[i]; idx[i] = idx[j]; idx[j] = t;
    }
    return idx; // optionOrder[displayPos] = original option index (correct is original index 0)
  }

  function pickN(sd, n, tag) {
    const N = bank().length;
    const r = PD.rng(PD.hash(tag + '|' + sd + '|' + n));
    const idx = new Array(N);
    for (let i = 0; i < N; i++) idx[i] = i;
    for (let i = 0; i < n; i++) {
      const j = i + Math.floor(r() * (N - i));
      const t = idx[i]; idx[i] = idx[j]; idx[j] = t;
    }
    return idx.slice(0, n);
  }
  const packQuestions = sd => pickN(sd, ROUNDS, 'btpack');

  function freshState(seed) {
    const sd = (seed >>> 0) || 1;
    return { sd: sd, qp: packQuestions(sd), s: [0, 0], t: 0, i: 0, dn: [false, false] };
  }
  function norm(s) {
    if (!s || !Array.isArray(s.qp) || s.qp.length !== ROUNDS || !Array.isArray(s.s) || !Array.isArray(s.dn)) return null;
    const N = bank().length;
    if (s.qp.some(i => typeof i !== 'number' || i < 0 || i >= N || Math.floor(i) !== i)) return null;
    if (s.s.length !== 2 || !isFinite(s.s[0]) || !isFinite(s.s[1]) || s.s[0] < 0 || s.s[1] < 0) return null;
    if ((s.t !== 0 && s.t !== 1) || typeof s.i !== 'number' || s.i < 0 || s.i >= ROUNDS || Math.floor(s.i) !== s.i) return null;
    return { sd: (s.sd >>> 0) || 1, qp: s.qp.slice(), s: [s.s[0] | 0, s.s[1] | 0], t: s.t, i: s.i, dn: [!!s.dn[0], !!s.dn[1]] };
  }

  window.PD_GAMES = window.PD_GAMES || {};
  window.PD_GAMES.bibletrivia = {
    id: 'bibletrivia',
    newState(seed) { return { sd: (seed >>> 0) || 1, s: [0, 0], t: 0, i: 0, dn: [false, false] }; },
    mount(stage, api) {
      api.setStageBg('#1e1b4b');
      api.setScores(null);
      stage.innerHTML = '<div class="bt-wrap" style="align-items:center;justify-content:center"><div class="bt-q" style="max-width:300px">Loading the question bank…</div></div>';
      api.setStatus('Loading the question bank…');
      loadBank(function (err) {
        if (!api.alive) return;
        if (err) {
          stage.innerHTML = '<div class="bt-wrap" style="align-items:center;justify-content:center"><div class="bt-q" style="max-width:320px">Could not load the question bank.<br><span style="font-weight:600;font-size:13px;opacity:.85">Check your connection and open the game again.</span></div></div>';
          api.setStatus('Question bank failed to load');
          return;
        }
        start(stage, api);
      });
    }
  };

  function start(stage, api) {
    const st = api.mode === 'ai'
      ? freshState((api.state && api.state.sd) || api.seed)
      : (norm(api.state) || freshState(api.seed));
    let gen = 0;            // bumped whenever the stage switches between the duel and group mode
    let groupOn = false;
    let locked = false;
    const isAiTurn = () => api.mode === 'ai' && st.t === 1;
    const snap = () => ({ sd: st.sd, qp: st.qp.slice(), s: st.s.slice(), t: st.t, i: st.i, dn: st.dn.slice() });
    const bankSize = bank().length;

    function updHud() {
      api.setScores([st.s[0], st.s[1]]);
      const lbl = i => (st.dn[i] || st.i >= ROUNDS) ? 'done' : (st.t === i ? 'Q ' + (st.i + 1) + '/' + ROUNDS : 'waiting');
      api.setLabel(0, lbl(0)); api.setLabel(1, lbl(1));
    }
    function setStatusForTurn() {
      const who = api.mode === 'pass' ? api.names[st.t] + ' — ' : '';
      api.setStatus(who + 'Pick the right answer — question ' + (st.i + 1) + ' of ' + ROUNDS);
    }

    /* ================= duel rendering ================= */
    function renderBanner(text, color) {
      const wrap = stage.querySelector('.bt-wrap');
      if (!wrap) return;
      const old = wrap.querySelector('.bt-banner');
      if (old) old.remove();
      const d = document.createElement('div');
      d.className = 'bt-banner';
      d.innerHTML = '<span style="background:' + color + '">' + PD.esc(text) + '</span>';
      wrap.appendChild(d);
    }

    function render(pick, qIdx, scoreShown) {
      const k = qIdx == null ? st.i : qIdx;
      const qi = st.qp[k];
      const q = bank()[qi];
      const order = optionOrder(qi, st.sd);
      const wrap = document.createElement('div');
      wrap.className = 'bt-wrap';
      wrap.innerHTML =
        '<div class="bt-top"><span>Question ' + (k + 1) + ' / ' + ROUNDS + '</span><span class="bt-live">⭐ ' + (scoreShown == null ? st.s[st.t] : scoreShown) + ' correct</span></div>' +
        '<div class="bt-bar"><i style="width:' + Math.round((k / ROUNDS) * 100) + '%"></i></div>' +
        '<button type="button" class="bt-gbtn" id="btGroupBtn">👥 Host a group — up to 300 teams</button>' +
        '<div class="bt-qbox"><div class="bt-q">' + PD.esc(q[0]) + '</div></div>' +
        '<div class="bt-opts" id="btOpts"></div>';
      const opts = wrap.querySelector('#btOpts');
      order.forEach((orig, pos) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bt-opt';
        b.dataset.pos = pos;
        if (pick != null) {
          if (orig === RIGHT) b.classList.add('ok');
          else if (pos === pick) b.classList.add('no');
          else b.classList.add('dim');
        }
        b.innerHTML = '<span class="k">' + 'ABCD'[pos] + '</span><span>' + PD.esc(q[1][orig]) + '</span>';
        if (pick == null && !locked) b.addEventListener('click', () => answer(pos));
        opts.appendChild(b);
      });
      wrap.querySelector('#btGroupBtn').addEventListener('click', () => { PD.sfx('tap'); enterGroup(); });
      stage.innerHTML = '';
      stage.appendChild(wrap);
    }

    /* ================= duel flow ================= */
    function beginTurn() {
      if (groupOn) return;
      if (st.dn[0] && st.dn[1]) { finish(); return; }
      locked = false;
      api.setTurn(st.t);
      updHud();
      if (isAiTurn()) { aiTurn(); return; }
      render();
      setStatusForTurn();
    }

    async function answer(pos) {
      if (locked || isAiTurn() || groupOn) return;
      locked = true;
      const myG = gen;
      const k = st.i;
      const qi = st.qp[k];
      const q = bank()[qi];
      const order = optionOrder(qi, st.sd);
      const correct = order[pos] === RIGHT;
      if (correct) st.s[st.t]++;
      st.i = k + 1;
      if (correct) { api.sfx('score'); api.haptic(14); } else { api.sfx('err'); api.haptic(20); }
      render(pos, k);
      renderBanner(correct ? 'Correct!' : 'Not quite', correct ? '#16a34a' : '#be123c');
      updHud();
      await api.wait(correct ? 760 : 1050);
      if (!api.alive || gen !== myG) return;
      if (st.i >= ROUNDS) { endRun(myG); return; }
      locked = false;
      render();
      setStatusForTurn();
    }

    async function endRun(myG) {
      if (st.dn[0] && st.dn[1]) return;
      const me = st.t;
      st.dn[me] = true;
      st.t = 1 - me;
      st.i = 0;
      locked = true;
      updHud();
      if (st.dn[0] && st.dn[1]) { finish(); return; }
      api.setStatus(api.names[me] + ' scored ' + st.s[me] + ' out of ' + ROUNDS + ' — ' + (api.mode === 'link' ? 'preparing your link…' : 'over to ' + api.names[st.t] + '…'));
      await api.wait(450);
      if (!api.alive || gen !== myG) return;
      const r = await api.betweenTurns(snap(), st.t);
      if (!api.alive || gen !== myG) return;
      if (r === 'blocked') return;
      if (r === 'ai') { aiTurn(); return; }
      beginTurn();
    }

    async function aiTurn() {
      if (groupOn) return;
      const myG = gen;
      locked = true;
      api.setTurn(1);
      updHud();
      api.setStatus(api.names[1] + ' is thinking…');
      let got = 0;
      for (let k = 0; k < ROUNDS; k++) {
        const qi = st.qp[k];
        const q = bank()[qi];
        const order = optionOrder(qi, st.sd);
        const rightPos = order.indexOf(RIGHT);
        const ok = api.rand() < 0.62;
        const pickPos = ok ? rightPos : (rightPos + 1 + Math.floor(api.rand() * 3)) % 4;
        if (ok) got++;
        st.i = k;
        render(pickPos, k, st.s[1] + got);
        renderBanner(ok ? 'Correct!' : 'Not quite', ok ? '#16a34a' : '#be123c');
        if (k % 2 === 0) api.sfx('tick');
        await api.wait(540);
        if (!api.alive || gen !== myG) return;   // score is committed only at the end, so a restart is clean
      }
      st.s[1] += got;
      locked = false;
      api.setScores([st.s[0], st.s[1]]);
      await api.wait(320);
      if (!api.alive || gen !== myG) return;
      endRun(myG);
    }

    function resumeDuel() {
      stage.innerHTML = '';
      if (st.dn[0] && st.dn[1]) { finish(); return; }
      if (api.isLink && (st.dn[0] || st.dn[1])) {
        locked = true;
        api.setTurn(st.t);
        updHud();
        const wrap = document.createElement('div');
        wrap.className = 'bt-wrap';
        wrap.style.alignItems = 'center';
        wrap.style.justifyContent = 'center';
        wrap.innerHTML = '<div class="bt-q" style="max-width:320px">✅ Your answers are in!<br><span style="font-weight:600;font-size:13px;opacity:.85">Share the link so ' + PD.esc(api.names[st.t]) + ' can play. When they finish, PlayDuel gives them a link to send back to you.</span></div>';
        stage.appendChild(wrap);
        api.setStatus('Turn sent — share the link to continue');
        return;
      }
      beginTurn();
    }

    function finish() {
      locked = true;
      const w = st.s[0] > st.s[1] ? 0 : st.s[1] > st.s[0] ? 1 : null;
      api.setScores([st.s[0], st.s[1]]);
      api.gameOver({ winner: w, detail: st.s[0] + ' – ' + st.s[1] + ' correct · 10 questions from a ' + bankSize + '-question KJV bank' });
    }

    /* ================= group mode (host-paced, one device) ================= */
    const G = {
      screen: 'setup',      // setup | play | done
      teams: [],            // [{ n, s }]
      rounds: 10, timerSec: 20,
      sd: 1, qp: [], qi: 0,
      phase: 'question',    // question | reveal | score
      picked: {},           // team indices marked correct for the current question
      tLeft: 0, tOn: false,
      search: '',
      setup: { preset: 25, rounds: 10, timer: 20 },
      namesText: ''
    };

    function stopTimer() { G.tOn = false; }
    function setGroupStatus() {
      if (G.screen === 'setup') api.setStatus('Group mode — set up your teams (host-paced, up to 300)');
      else if (G.screen === 'done') api.setStatus('Group game finished — ' + (G.teams.slice().sort((a, b) => b.s - a.s)[0] || { n: '' }).n + ' tops the board');
      else if (G.phase === 'question') api.setStatus('Q ' + (G.qi + 1) + ' of ' + G.rounds + ' — read it out, then reveal the answer');
      else if (G.phase === 'reveal') api.setStatus('Answer revealed — now mark the teams that got it right');
      else api.setStatus('Tap the teams that answered correctly, then next question');
    }

    function enterGroup() {
      if (groupOn) return;
      groupOn = true;
      gen++;
      api.setTurn(0);
      drawGroup();
      setGroupStatus();
    }
    function exitGroup() {
      if (!groupOn) return;
      groupOn = false;
      gen++;
      stopTimer();
      resumeDuel();
    }
    function groupStart(names, rounds, timerSec) {
      let list = (names || []).map(s => PD.cleanName(s, '')).filter(Boolean).slice(0, MAX_TEAMS);
      if (!list.length) list = ['Team 1', 'Team 2'];
      G.teams = list.map(n => ({ n: n, s: 0 }));
      G.rounds = Math.max(1, Math.min(50, rounds || 10));
      G.timerSec = timerSec == null ? 20 : Math.max(0, timerSec | 0);
      G.sd = PD.newSeed();
      G.qp = pickN(G.sd, G.rounds, 'btg');
      G.qi = 0; G.picked = {}; G.search = '';
      G.screen = 'play'; G.phase = 'question';
      G.tLeft = G.timerSec; G.tOn = G.timerSec > 0;
      try { PD.store.set('btRoster', list); } catch (e) { /* ignore */ }
      PD.sfx('pop');
      drawGroup();
      setGroupStatus();
    }
    function groupReveal() {
      if (G.screen !== 'play' || G.phase !== 'question') return;
      G.phase = 'reveal';
      stopTimer();
      PD.sfx('pop');
      drawPlay();
      setGroupStatus();
    }
    function groupToScore() {
      if (G.screen !== 'play' || G.phase !== 'reveal') return;
      G.phase = 'score';
      G.search = '';
      PD.sfx('tap');
      drawPlay();
      setGroupStatus();
    }
    function groupBack() {
      if (G.screen !== 'play' || G.phase !== 'score') return;
      G.phase = 'reveal';
      G.picked = {};
      PD.sfx('tap');
      drawPlay();
      setGroupStatus();
    }
    function groupNext() {
      if (G.screen !== 'play' || G.phase !== 'score') return;
      for (const k in G.picked) {
        const i = +k;
        if (G.teams[i]) G.teams[i].s++;
      }
      G.picked = {};
      G.qi++;
      if (G.qi >= G.rounds) {
        G.screen = 'done';
        stopTimer();
        PD.sfx('win');
        drawGroup();
        setGroupStatus();
        return;
      }
      G.phase = 'question';
      G.tLeft = G.timerSec;
      G.tOn = G.timerSec > 0;
      PD.sfx('pop');
      drawPlay();
      setGroupStatus();
    }
    function groupAgain() {
      if (!G.teams.length) return;
      groupStart(G.teams.map(t => t.n), G.rounds, G.timerSec);
    }
    function groupToggle(i) {
      if (G.phase !== 'score' || !G.teams[i]) return;
      if (G.picked[i]) delete G.picked[i]; else G.picked[i] = true;
      PD.sfx('tap'); PD.haptic(8);
      paintTeams();
    }
    function groupAll() {
      if (G.phase !== 'score') return;
      G.picked = {};
      for (let i = 0; i < G.teams.length; i++) G.picked[i] = true;
      PD.sfx('tap');
      paintTeams();
    }
    function groupClear() {
      if (G.phase !== 'score') return;
      G.picked = {};
      PD.sfx('tap');
      paintTeams();
    }

    function drawGroup() {
      if (!groupOn) return;
      if (G.screen === 'setup') drawSetup();
      else if (G.screen === 'done') drawDone();
      else drawPlay();
    }

    function drawSetup() {
      const wrap = document.createElement('div');
      wrap.className = 'bt-wrap';
      const chips = (id, items, cur, attr) => '<div class="bt-chips" id="' + id + '">' + items.map(it =>
        '<button type="button" class="bt-chipbtn' + (it[0] === cur ? ' on' : '') + '" data-' + attr + '="' + it[0] + '">' + it[1] + '</button>').join('') + '</div>';
      wrap.innerHTML =
        '<div class="bt-ghead"><span class="bt-gtitle">👥 Group mode</span><button type="button" class="bt-chipbtn" id="gExit">← Back to duel</button></div>' +
        '<div class="bt-note">Everyone plays from this one screen: the host reads each question aloud, runs the timer and taps the teams that answered correctly. Up to <b>' + MAX_TEAMS + ' teams</b> can be scored. PlayDuel has no live server, so this is <b>not</b> a networked 300-player room — the quiz runs on the host’s device.</div>' +
        '<div class="bt-scroll" id="gSetup" style="display:flex;flex-direction:column;gap:10px">' +
          '<div><div class="bt-lbl">Number of teams</div>' + chips('gPresets', [[10, '10'], [25, '25'], [50, '50'], [100, '100'], [300, '300']], G.setup.preset, 'n') + '</div>' +
          '<div><div class="bt-lbl">Team names (optional) — one per line, max ' + MAX_TEAMS + '</div><textarea class="bt-input bt-textarea" id="gNames" maxlength="6000" placeholder="Leave empty for Team 1, Team 2, …">' + PD.esc(G.namesText) + '</textarea></div>' +
          '<div><div class="bt-lbl">Questions</div>' + chips('gRounds', [[5, '5'], [10, '10'], [15, '15'], [20, '20']], G.setup.rounds, 'r') + '</div>' +
          '<div><div class="bt-lbl">Time per question</div>' + chips('gTimer', [[15, '15s'], [20, '20s'], [30, '30s'], [45, '45s'], [0, 'Off']], G.setup.timer, 't') + '</div>' +
        '</div>' +
        '<div class="bt-foot"><button type="button" class="bt-chipbtn primary" id="gStart">▶ Start group game</button></div>';
      stage.innerHTML = '';
      stage.appendChild(wrap);
      const ta = wrap.querySelector('#gNames');
      ta.addEventListener('input', () => { G.namesText = ta.value; });
      const pick = (boxId, key, attr, cast) => {
        const box = wrap.querySelector('#' + boxId);
        if (box) box.addEventListener('click', e => {
          const b = e.target.closest('button[data-' + attr + ']');
          if (!b) return;
          G.setup[key] = cast(b.dataset[attr]);
          box.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
          PD.sfx('tap'); PD.haptic(8);
        });
      };
      pick('gPresets', 'preset', 'n', v => +v);
      pick('gRounds', 'rounds', 'r', v => +v);
      pick('gTimer', 'timer', 't', v => +v);
      wrap.querySelector('#gExit').addEventListener('click', () => { PD.sfx('tap'); exitGroup(); });
      wrap.querySelector('#gStart').addEventListener('click', () => {
        const lines = String(G.namesText || '').split(/\r?\n/).map(s => PD.cleanName(s, '')).filter(Boolean).slice(0, MAX_TEAMS);
        const names = lines.length ? lines : Array.from({ length: G.setup.preset }, (_, i) => 'Team ' + (i + 1));
        groupStart(names, G.setup.rounds, G.setup.timer);
      });
    }

    function paintTeams() {
      const box = stage.querySelector('#gTeams');
      if (!box) return;
      const q = G.search.trim().toLowerCase();
      let html = '';
      for (let i = 0; i < G.teams.length; i++) {
        const t = G.teams[i];
        if (q && t.n.toLowerCase().indexOf(q) < 0) continue;
        html += '<button type="button" class="bt-team' + (G.picked[i] ? ' sel' : '') + '" data-i="' + i + '">' + (G.picked[i] ? '✓ ' : '') + PD.esc(t.n) + ' <span class="sc">' + t.s + '</span></button>';
      }
      box.innerHTML = html || '<span class="bt-empty">No team matches that name.</span>';
      const n = stage.querySelector('#gSelN');
      if (n) n.textContent = Object.keys(G.picked).length + ' marked correct';
    }

    function drawPlay() {
      const qi = G.qp[G.qi];
      const q = bank()[qi];
      const order = optionOrder(qi, G.sd);
      const wrap = document.createElement('div');
      wrap.className = 'bt-wrap';
      const showAns = G.phase !== 'question';
      let html = '<div class="bt-ghead"><span class="bt-gtitle">👥 Group · Q ' + (G.qi + 1) + ' / ' + G.rounds + '</span><span class="bt-gcount">' + G.teams.length + ' teams</span>' +
        (G.phase === 'score' ? '<button type="button" class="bt-chipbtn" id="gBack">◀ Back</button>' : '') +
        '<button type="button" class="bt-chipbtn" id="gExit">Exit</button></div>';
      if (G.phase === 'question') {
        html += '<div class="bt-trow"><span class="bt-clock">⏱</span><div class="bt-timer' + (G.tLeft <= 5 && G.timerSec ? ' low' : '') + '" id="gTimerWrap"><i id="gTbar" style="width:' + (G.timerSec ? Math.round((G.tLeft / G.timerSec) * 100) : 100) + '%"></i></div><span class="bt-tsec" id="gTsec">' + (G.timerSec ? Math.ceil(G.tLeft) + 's' : 'No timer') + '</span></div>';
      }
      html += '<div class="bt-qbox' + (G.phase === 'score' ? ' small' : '') + '"><div class="bt-q">' + PD.esc(q[0]) + '</div></div>';
      html += '<div class="bt-opts' + (G.phase === 'score' ? ' hide' : '') + '" id="gOpts">' + order.map((orig, pos) =>
        '<div class="bt-opt' + (showAns ? (orig === RIGHT ? ' ans' : ' dim') : '') + '"><span class="k">' + 'ABCD'[pos] + '</span><span>' + PD.esc(q[1][orig]) + '</span></div>').join('') + '</div>';
      if (G.phase === 'question') {
        html += '<div class="bt-foot">' +
          (G.timerSec ? '<button type="button" class="bt-chipbtn" id="gPause">' + (G.tOn ? '⏸ Pause' : '▶ Resume') + '</button>' : '') +
          '<button type="button" class="bt-chipbtn primary" id="gReveal">Reveal answer ▸</button></div>';
      } else if (G.phase === 'reveal') {
        html += '<div class="bt-foot"><button type="button" class="bt-chipbtn primary" id="gToScore">✓ Score the teams ▸</button></div>';
      } else {
        html += '<div class="bt-trow" style="justify-content:space-between"><span class="bt-lbl" style="margin:0">Tap the teams that got it right</span><span class="bt-badge" id="gSelN">0 marked correct</span></div>' +
          '<input class="bt-input" id="gSearch" type="search" autocomplete="off" spellcheck="false" placeholder="Search teams…" maxlength="20">' +
          '<div class="bt-chips bt-scroll" id="gTeams" style="align-content:flex-start;padding:2px 0"></div>' +
          '<div class="bt-foot"><button type="button" class="bt-chipbtn" id="gAll">All correct</button><button type="button" class="bt-chipbtn" id="gClr">Clear</button>' +
          '<button type="button" class="bt-chipbtn primary" id="gNext">' + (G.qi + 1 >= G.rounds ? '🏁 Show leaderboard' : 'Next question ▸') + '</button></div>';
      }
      wrap.innerHTML = html;
      stage.innerHTML = '';
      stage.appendChild(wrap);
      wrap.querySelector('#gExit').addEventListener('click', () => { PD.sfx('tap'); exitGroup(); });
      const on = (id, fn) => { const el = wrap.querySelector('#' + id); if (el) el.addEventListener('click', fn); };
      on('gReveal', () => groupReveal());
      on('gToScore', () => groupToScore());
      on('gBack', () => groupBack());
      on('gNext', () => groupNext());
      on('gAll', () => groupAll());
      on('gClr', () => groupClear());
      on('gPause', () => {
        if (G.phase !== 'question' || !G.timerSec) return;
        if (G.tLeft <= 0) { G.tLeft = G.timerSec; G.tOn = true; } else G.tOn = !G.tOn;
        PD.sfx('tap');
        const b = stage.querySelector('#gPause');
        if (b) b.textContent = G.tOn ? '⏸ Pause' : '▶ Resume';
      });
      if (G.phase === 'score') {
        const box = wrap.querySelector('#gTeams');
        box.addEventListener('click', e => {
          const b = e.target.closest('.bt-team');
          if (!b) return;
          groupToggle(+b.dataset.i);
        });
        const se = wrap.querySelector('#gSearch');
        if (se) {
          se.value = G.search;
          se.addEventListener('input', () => { G.search = se.value; paintTeams(); });
        }
        paintTeams();
      }
    }

    function drawDone() {
      const ranked = G.teams.map((t, i) => ({ n: t.n, s: t.s, i: i })).sort((a, b) => b.s - a.s || a.i - b.i);
      let rank = 0, prev = null;
      ranked.forEach((r, k) => { if (r.s !== prev) { rank = k + 1; prev = r.s; } r.r = rank; });
      const top = ranked.slice(0, 3);
      const wrap = document.createElement('div');
      wrap.className = 'bt-wrap';
      wrap.innerHTML =
        '<div class="bt-ghead"><span class="bt-gtitle">🏆 Final leaderboard</span><span class="bt-gcount">' + G.teams.length + ' teams · ' + G.rounds + ' questions</span><button type="button" class="bt-chipbtn" id="gExit">Exit</button></div>' +
        '<div class="bt-podium">' + top.map((r, k) =>
          '<div class="bt-pod p' + (k + 1) + '"><i>' + ['🥇', '🥈', '🥉'][k] + '</i><b>' + PD.esc(r.n) + '</b><span>' + r.s + ' / ' + G.rounds + '</span></div>').join('') + '</div>' +
        '<div class="bt-scroll bt-lb" id="gLb">' + ranked.map(r =>
          '<div class="bt-lb-row' + (r.r === 1 ? ' top1' : r.r === 2 ? ' top2' : r.r === 3 ? ' top3' : '') + '"><span class="rk">' + r.r + '</span><span class="nm">' + PD.esc(r.n) + '</span><span class="pt">' + r.s + '</span></div>').join('') + '</div>' +
        '<div class="bt-foot"><button type="button" class="bt-chipbtn" id="gAgain">↻ Play again</button><button type="button" class="bt-chipbtn primary" id="gNewTeams">Change teams</button></div>';
      stage.innerHTML = '';
      stage.appendChild(wrap);
      wrap.querySelector('#gExit').addEventListener('click', () => { PD.sfx('tap'); exitGroup(); });
      wrap.querySelector('#gAgain').addEventListener('click', () => { groupAgain(); });
      wrap.querySelector('#gNewTeams').addEventListener('click', () => {
        PD.sfx('tap');
        G.screen = 'setup';
        G.qi = 0; G.picked = {};
        drawSetup();
        setGroupStatus();
      });
    }

    /* ================= timer loop ================= */
    api.loop(dt => {
      if (!groupOn || G.screen !== 'play' || G.phase !== 'question' || !G.tOn || G.tLeft <= 0) return;
      G.tLeft = Math.max(0, G.tLeft - dt);
      const bar = stage.querySelector('#gTbar');
      const tw = stage.querySelector('#gTimerWrap');
      const tx = stage.querySelector('#gTsec');
      if (bar) bar.style.width = Math.round((G.tLeft / Math.max(1, G.timerSec)) * 100) + '%';
      if (tw) tw.classList.toggle('low', G.tLeft <= 5);
      if (tx) tx.textContent = Math.ceil(G.tLeft) + 's';
      if (G.tLeft <= 0) {
        G.tOn = false;
        api.sfx('pop');
        if (tx) tx.textContent = "Time's up";
        if (bar) bar.style.width = '0%';
        const pb = stage.querySelector('#gPause');
        if (pb) pb.textContent = '▶ Resume';
      }
    });

    window.__bt = {
      st: st, bank: bank, bankSize: bankSize, optionOrder: optionOrder, packQuestions: packQuestions, freshState: freshState,
      answer: answer, beginTurn: beginTurn,
      G: G, enterGroup: enterGroup, exitGroup: exitGroup, groupStart: groupStart, groupReveal: groupReveal,
      groupToScore: groupToScore, groupBack: groupBack, groupNext: groupNext, groupAgain: groupAgain,
      groupToggle: groupToggle, groupAll: groupAll, groupClear: groupClear,
      get ready() { return true; },
      get groupOn() { return groupOn; },
      get phase() { return groupOn ? ('group:' + G.screen + ':' + G.phase) : 'duel'; }
    };

    beginTurn();
  }
})();
