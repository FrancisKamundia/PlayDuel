/* PlayDuel — game shell: players, modes (ai / pass / link), overlays, results */
(function () {
  'use strict';
  const PD = window.PD;
  window.PD_GAMES = window.PD_GAMES || {};
  const $ = s => document.querySelector(s);

  const q = new URLSearchParams(location.search);
  const cat = PD.gameById(q.get('g'));
  if (!cat) { location.replace('index.html'); return; }
  const gameId = cat.id;

  const S = {
    mode: 'ai', names: ['You', 'Computer'], avs: ['🦊', '🤖'],
    state: null, seed: 1, active: 0, game: null, inst: null,
    shareText: '', shareUrl: '', shareNext: 1,
    invSeed: 0, invUrl: '', invText: ''
  };
  window.__pd = { S: S };

  /* ---------- toast ---------- */
  let toastTimer = null;
  PD.toast = function (msg) {
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  };

  /* ---------- header ---------- */
  $('#gname').textContent = cat.name;
  $('#screen').style.setProperty('--pc', cat.c1);
  document.title = cat.name + ' · PlayDuel';

  function modeLabel(m) { return m === 'ai' ? 'vs Computer' : m === 'pass' ? 'Pass & Play' : 'Link play'; }

  function paintPlayers() {
    S.avs = S.mode === 'ai' ? [PD.avatarFor(S.names[0] + '#me'), '🤖'] : PD.avatarPair(S.names);
    $('#av0').textContent = S.avs[0]; $('#av1').textContent = S.avs[1];
    $('#nm0').textContent = S.names[0]; $('#nm1').textContent = S.names[1];
    $('#lb0').textContent = ''; $('#lb1').textContent = '';
    $('#p0').classList.remove('has-score'); $('#p1').classList.remove('has-score');
    $('#p0').classList.remove('active'); $('#p1').classList.remove('active');
  }
  function updateActiveChip() {
    $('#p0').classList.toggle('active', S.active === 0);
    $('#p1').classList.toggle('active', S.active === 1);
  }

  /* ---------- overlay helpers ---------- */
  function hideOverlays() {
    ['modeOv', 'passOv', 'shareOv', 'awaitOv', 'resultOv', 'invOv', 'chalOv'].forEach(id => { $('#' + id).hidden = true; });
    const menu = $('#menuOv');
    if (menu) menu.hidden = true;
    stopConfetti();
    if (passResolve) { const r = passResolve; passResolve = null; r(); }
  }

  /* ---------- mode dialog ---------- */
  function openModeDialog() {
    $('#modeTile').style.background = 'linear-gradient(135deg,' + cat.c1 + ',' + cat.c2 + ')';
    $('#modeTile').innerHTML = cat.icon;
    $('#modeTitle').textContent = cat.name;
    $('#modeTag').textContent = cat.tag;
    $('#modeHow').textContent = cat.how;
    $('#yourName').value = PD.store.get('name', 'You');
    $('#rivalName').value = PD.store.get('rival', 'Rival');
    $('#modeCancel').hidden = !S.inst;
    hideOverlays();
    $('#modeOv').hidden = false;
  }
  function chosenNames() {
    const you = PD.cleanName($('#yourName').value, 'You');
    let rival = PD.cleanName($('#rivalName').value, 'Rival');
    if (rival === you) rival = rival + ' (P2)';
    PD.store.set('name', you); PD.store.set('rival', rival);
    return [you, rival];
  }
  $('#optAi').addEventListener('click', () => {
    PD.sfx('tap'); PD.haptic(10);
    const n = chosenNames();
    startMatch({ mode: 'ai', names: [n[0], 'Computer'] });
  });
  $('#optPass').addEventListener('click', () => {
    PD.sfx('tap'); PD.haptic(10);
    startMatch({ mode: 'pass', names: chosenNames() });
  });
  $('#optLink').addEventListener('click', () => {
    PD.sfx('tap'); PD.haptic(10);
    startMatch({ mode: 'link', names: chosenNames() });
  });
  $('#optWa').addEventListener('click', () => {
    PD.sfx('tap'); PD.haptic(10);
    openInviteDialog($('#yourName').value);
  });
  $('#modeCancel').addEventListener('click', () => { hideOverlays(); $('#modeOv').hidden = true; });

  /* ---------- pass the device ---------- */
  let passResolve = null;
  function passOverlay(idx) {
    return new Promise(resolve => {
      passResolve = resolve;
      $('#passAv').textContent = S.avs[idx];
      $('#passTitle').textContent = 'Pass the phone to ' + S.names[idx];
      $('#passSub').textContent = "Hand the device over — the board stays hidden until they tap.";
      $('#passBtn').textContent = "I'm " + S.names[idx] + " — let's play";
      $('#passOv').hidden = false;
    });
  }
  $('#passBtn').addEventListener('click', () => {
    $('#passOv').hidden = true;
    PD.sfx('tap'); PD.haptic(10);
    const r = passResolve; passResolve = null;
    if (r) r();
  });

  /* ---------- share a turn (link mode) ---------- */
  function showShare(state, nextIdx) {
    const tok = PD.link.encode({ v: 1, g: gameId, n: S.names, s: state });
    S.shareUrl = PD.link.url(gameId, tok);
    S.shareNext = nextIdx;
    const nextName = S.names[nextIdx];
    const myName = S.names[1 - nextIdx];
    S.shareText = cat.name + ' 🎮 — your turn, ' + nextName + '! Open this link, take your turn and send it back to ' + myName + ': ' + S.shareUrl;
    $('#shareTitle').textContent = 'Send your move to ' + nextName;
    $('#shareSub').textContent = 'Your turn is done. Send the link in any chat — they take their turn and send one back.';
    $('#shareLink').textContent = S.shareUrl;
    const qrOk = PD.qr.into($('#shareQr'), S.shareUrl);
    const qrCap = $('#shareQrCap'); if (qrCap) qrCap.hidden = !qrOk;
    $('#shareOv').hidden = false;
    PD.sfx('score');
  }
  function showAwait() {
    $('#shareOv').hidden = true;
    const nextName = S.names[S.shareNext];
    $('#awaitTitle').textContent = 'Waiting for ' + nextName;
    $('#awaitText').textContent = "Your move is sent. When " + nextName + ' finishes their turn, PlayDuel gives them a link back to you — open it to keep playing.';
    $('#awaitOv').hidden = false;
  }
  $('#shareBtn').addEventListener('click', async () => {
    const r = await PD.shareText(S.shareText, cat.name + ' · PlayDuel');
    if (r === 'copied') PD.toast('Link copied — paste it in any chat');
  });
  $('#copyBtn').addEventListener('click', async () => {
    const r = await PD.copyText(S.shareUrl);
    PD.toast(r === 'copied' ? 'Link copied — paste it in any chat' : 'Could not copy — long-press the link above');
  });
  $('#waBtn').addEventListener('click', () => { location.href = PD.waLink(S.shareText); });
  $('#smsBtn').addEventListener('click', () => { location.href = 'sms:?&body=' + encodeURIComponent(S.shareText); });
  $('#shareDoneBtn').addEventListener('click', showAwait);
  $('#awaitCopy').addEventListener('click', async () => {
    const r = await PD.copyText(S.shareUrl);
    PD.toast(r === 'copied' ? 'Link copied' : 'Could not copy');
  });
  $('#awaitShare').addEventListener('click', () => {
    PD.shareText(S.shareText, cat.name + ' · PlayDuel');
  });
  $('#awaitWa').addEventListener('click', () => { location.href = PD.waLink(S.shareText); });
  $('#awaitHome').addEventListener('click', () => { location.href = 'index.html'; });

  /* ---------- start a game from a chat (WhatsApp invites) ---------- */
  const unnamed = n => !n || /^you$/i.test(String(n).trim());
  function buildInvite() {
    const raw = String($('#invName').value || '').trim();
    const me = unnamed(raw) ? 'Your friend' : PD.cleanName(raw, 'Your friend');
    const inv = PD.link.invite(gameId, me, S.invSeed);
    S.invUrl = inv.url;
    S.invText = '⚔️ ' + me + ' challenged you to ' + cat.name + ' on PlayDuel! Tap to play — you go first: ' + inv.url;
    $('#invLink').textContent = inv.url;
    PD.qr.into($('#invQr'), inv.url);
  }
  function openInviteDialog(name) {
    $('#invTile').style.background = 'linear-gradient(135deg,' + cat.c1 + ',' + cat.c2 + ')';
    $('#invTile').innerHTML = cat.icon;
    $('#invSub').textContent = cat.name + ' · Link play on WhatsApp';
    $('#invHow').textContent = 'Send this invite in any WhatsApp chat. Your friend taps the link, types their name and makes the first move — then PlayDuel hands them a link to send back to you.';
    const pre = String(name == null ? '' : name).trim() || PD.store.get('name', '');
    $('#invName').value = unnamed(pre) ? '' : PD.cleanName(pre, '');
    $('#invName').placeholder = 'Your name';
    S.invSeed = PD.newSeed();
    hideOverlays();
    $('#invOv').hidden = false;
    if (PD.link.shareable()) {
      $('#invWa').hidden = false;
      buildInvite();
    } else {
      // Android wrapper without a public linkBase: a link from inside the app can't be opened by anyone else.
      $('#invWa').hidden = true;
      $('#invLink').textContent = 'Open PlayDuel from its public web address to send invites.';
      S.invUrl = ''; S.invText = '';
      $('#invCopy').hidden = true;
      const iq = $('#invQr'); if (iq) { iq.innerHTML = ''; iq.hidden = true; }
    }
  }
  $('#invName').addEventListener('input', () => { if (PD.link.shareable()) buildInvite(); });
  $('#invWa').addEventListener('click', () => {
    buildInvite(); PD.sfx('tap'); PD.haptic(10);
    location.href = PD.waLink(S.invText);
  });
  $('#invCopy').addEventListener('click', async () => {
    buildInvite();
    const r = await PD.copyText(S.invText);
    PD.toast(r === 'copied' ? 'Invite copied — paste it in WhatsApp' : 'Could not copy — long-press the link above');
  });
  $('#invCancel').addEventListener('click', () => {
    if (S.inst && S.inst.alive) { hideOverlays(); return; }
    openModeDialog();
  });

  let pendingChallenge = null;
  function openChallenge(d) {
    pendingChallenge = d;
    const who = unnamed(d.iv) ? 'Your friend' : d.iv;
    d.iv = who;
    $('#chalTile').style.background = 'linear-gradient(135deg,' + cat.c1 + ',' + cat.c2 + ')';
    $('#chalTile').innerHTML = cat.icon;
    $('#chalTitle').textContent = who + ' challenged you!';
    $('#chalSub').textContent = cat.name + ' · Link play · you go first';
    $('#chalHow').textContent = 'Type your name and hit play. After your turn, PlayDuel gives you a link to send back to ' + who + '.';
    $('#chalName').value = PD.store.get('name', 'You');
    hideOverlays();
    $('#chalOv').hidden = false;
    PD.sfx('wait');
  }
  $('#chalGo').addEventListener('click', () => {
    if (!pendingChallenge) return;
    PD.sfx('tap'); PD.haptic(10);
    const inviter = PD.cleanName(pendingChallenge.iv, 'Rival');
    let me = PD.cleanName($('#chalName').value, 'Guest');
    if (me === inviter) me = me + ' (2)';
    PD.store.set('name', me);
    const seed = (Number(pendingChallenge.sd) >>> 0) || undefined;
    pendingChallenge = null;
    // Invitee takes seat 0 so the fresh state (turn 0) belongs to them; the inviter is seat 1.
    startMatch({ mode: 'link', names: [me, inviter], seed: seed });
  });
  $('#chalLater').addEventListener('click', () => { pendingChallenge = null; openModeDialog(); });

  /* ---------- result ---------- */
  let confRaf = 0, confParts = [];
  function stopConfetti() { cancelAnimationFrame(confRaf); confRaf = 0; const c = $('#confetti'); if (c) { const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); } }
  function confetti() {
    const c = $('#confetti');
    const r = c.parentElement.getBoundingClientRect();
    c.width = r.width; c.height = r.height;
    const ctx = c.getContext('2d');
    const cols = ['#6a5cff', '#ff5c8a', '#ffb020', '#22c55e', '#06b6d4', '#f97316'];
    confParts = [];
    for (let i = 0; i < 90; i++) {
      confParts.push({
        x: r.width / 2 + (Math.random() - .5) * 60, y: r.height * 0.28,
        vx: (Math.random() - .5) * 420, vy: -160 - Math.random() * 300,
        s: 5 + Math.random() * 6, rot: Math.random() * 6.28, vr: (Math.random() - .5) * 12,
        col: cols[i % cols.length], life: 1.4 + Math.random() * .7
      });
    }
    let last = performance.now();
    const start = last;
    const step = (now) => {
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      ctx.clearRect(0, 0, c.width, c.height);
      let alive = 0;
      for (const p of confParts) {
        p.life -= dt;
        if (p.life <= 0) continue;
        alive++;
        p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        p.vx *= (1 - 0.6 * dt);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.6));
        ctx.fillStyle = p.col; ctx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.66);
        ctx.restore();
      }
      if (alive > 0 && now - start < 3200) confRaf = requestAnimationFrame(step);
      else ctx.clearRect(0, 0, c.width, c.height);
    };
    cancelAnimationFrame(confRaf);
    confRaf = requestAnimationFrame(step);
  }

  function showResult(result) {
    result = result || {};
    const w = result.winner;
    const meIdx = S.mode === 'ai' ? 0 : S.active;
    let trophy, title, celebrated;
    if (w == null) { trophy = '🤝'; title = "It's a draw!"; celebrated = true; }
    else if (S.mode === 'ai') {
      if (w === 0) { trophy = '🏆'; title = 'You win!'; celebrated = true; }
      else { trophy = '🤖'; title = 'Computer wins'; celebrated = false; }
    } else if (w === meIdx) { trophy = '🏆'; title = 'You win!'; celebrated = true; }
    else { trophy = '🎉'; title = S.names[w] + ' wins!'; celebrated = S.mode === 'pass'; }

    const text = S.mode === 'ai' ? (w === 0 ? 'win' : w === 1 ? 'loss' : 'draw') : 'played';
    PD.stats.record(gameId, S.mode, text);

    $('#resTrophy').textContent = trophy;
    $('#resTitle').textContent = title;
    $('#resSub').textContent = result.detail || '';
    $('#resultOv').hidden = false;
    if (S.mode === 'link') $('#rematchBtn').textContent = '🔗 Start a new match';
    else $('#rematchBtn').textContent = '↻ Play again';
    if (celebrated) { PD.sfx('win'); confetti(); } else { PD.sfx('lose'); }
    stopInstance();
  }
  $('#rematchBtn').addEventListener('click', () => {
    PD.sfx('tap');
    PD.ads.nextMatch(() => {
      hideOverlays();
      if (S.mode === 'link') startMatch({ mode: 'link', names: S.names });
      else startMatch({ mode: S.mode, names: S.names });
    });
  });
  $('#resChange').addEventListener('click', () => { PD.sfx('tap'); openModeDialog(); });
  $('#resHome').addEventListener('click', () => { location.href = 'index.html'; });

  /* ---------- menu ---------- */
  $('#menuBtn').addEventListener('click', () => {
    PD.sfx('tap');
    let ov = $('#menuOv');
    if (ov) ov.remove();
    ov = PD.h('' +
      '<div class="overlay" id="menuOv">' +
      '<div class="sheet">' +
      '<h2 style="margin-bottom:12px">' + PD.esc(cat.name) + '</h2>' +
      '<button class="opt" id="mNew"><div class="oic">↻</div><div><b>New game</b><span>Restart with the same players</span></div></button>' +
      '<button class="opt" id="mMode"><div class="oic">🎮</div><div><b>Change mode / opponent</b><span>Computer, Pass &amp; Play or a friend link</span></div></button>' +
      '<button class="opt" id="mHome"><div class="oic">🏠</div><div><b>Back to all games</b><span>Pick another mini-game</span></div></button>' +
      '<button class="btn ghost sm" id="mClose" style="margin-top:6px">Close</button>' +
      '</div></div>');
    $('#screen').appendChild(ov);
    $('#mClose').onclick = () => ov.remove();
    $('#mNew').onclick = () => { ov.remove(); hideOverlays(); startMatch({ mode: S.mode, names: S.names }); };
    $('#mMode').onclick = () => { ov.remove(); openModeDialog(); };
    $('#mHome').onclick = () => { location.href = 'index.html'; };
    ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); });
  });
  $('#backBtn').addEventListener('click', () => { location.href = 'index.html'; });

  /* ---------- match lifecycle ---------- */
  function stopInstance() {
    if (!S.inst) return;
    S.inst.alive = false;
    cancelAnimationFrame(S.inst.raf);
    S.inst.cleanups.forEach(fn => { try { fn(); } catch (e) { /* ignore */ } });
    S.inst = null;
  }

  function makeApi(inst) {
    const api = {
      mode: S.mode,
      names: S.names.slice(),
      state: S.state,
      seed: S.seed,
      rand: PD.rng((S.seed ^ 0x9e3779b9) >>> 0),
      get active() { return S.active; },
      get alive() { return inst.alive; },
      get isLink() { return S.mode === 'link'; },
      get isAI() { return S.mode === 'ai'; },
      setStageBg(css) { $('#stage').style.background = css; },
      loop(fn) {
        let last = 0;
        const step = now => {
          if (!inst.alive) return;
          const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
          last = now;
          try { fn(dt, now); } catch (e) { console.error(e); }
          inst.raf = requestAnimationFrame(step);
        };
        inst.raf = requestAnimationFrame(step);
      },
      cleanup(fn) { inst.cleanups.push(fn); },
      fitCanvas(onResize) {
        const c = PD.fitCanvas($('#stage'), onResize);
        api.cleanup(() => c.destroy());
        return c;
      },
      setTurn(i) { S.active = i; updateActiveChip(); },
      setScores(scores) {
        for (let i = 0; i < 2; i++) {
          const el = $('#sc' + i);
          const v = scores ? scores[i] : null;
          if (v == null || v === '') { el.textContent = ''; $('#p' + i).classList.remove('has-score'); }
          else { el.textContent = v; $('#p' + i).classList.add('has-score'); }
        }
      },
      setLabel(i, text) { $('#lb' + i).textContent = text || ''; },
      setStatus(text) { $('#status').textContent = text || ''; },
      toast: PD.toast,
      sfx: PD.sfx,
      haptic: PD.haptic,
      wait(ms) {
        return new Promise(res => {
          const t = setTimeout(() => res(inst.alive), ms);
          api.cleanup(() => clearTimeout(t));
        });
      },
      async betweenTurns(state, nextIdx, opts) {
        opts = opts || {};
        if (!inst.alive) return 'blocked';
        S.state = state;
        S.active = nextIdx;
        updateActiveChip();
        if (opts.extra) return 'go';
        if (S.mode === 'ai') return nextIdx === 1 ? 'ai' : 'go';
        if (S.mode === 'pass') {
          await passOverlay(nextIdx);
          return inst.alive ? 'go' : 'blocked';
        }
        showShare(state, nextIdx);
        return 'blocked';
      },
      gameOver(result) { if (inst.alive) showResult(result); }
    };
    return api;
  }

  function startMatch(opts) {
    stopInstance();
    hideOverlays();
    S.mode = opts.mode;
    S.names = (opts.names || ['You', 'Computer']).slice(0, 2);
    S.seed = opts.seed != null ? opts.seed : PD.newSeed();
    S.state = opts.state || S.game.newState(S.seed);
    S.active = (S.state && typeof S.state.t === 'number' && (S.state.t === 0 || S.state.t === 1)) ? S.state.t : 0;
    S.inst = { alive: true, cleanups: [], raf: 0 };
    const inst = S.inst;
    const stage = $('#stage');
    stage.innerHTML = '';
    stage.style.background = '#dfe3f5';
    $('#gmode').textContent = modeLabel(S.mode);
    $('#status').textContent = '';
    paintPlayers();
    updateActiveChip();
    const api = makeApi(inst);
    try {
      S.game.mount(stage, api);
    } catch (e) {
      console.error('mount failed', e);
      stopInstance();
      PD.toast('Could not start this game');
      openModeDialog();
    }
  }

  /* ---------- boot ---------- */
  function ensureGame(id) {
    return new Promise((resolve, reject) => {
      if (window.PD_GAMES[id]) { resolve(window.PD_GAMES[id]); return; }
      const sc = document.createElement('script');
      sc.src = 'js/games/' + id + '.js';
      sc.onload = () => window.PD_GAMES[id] ? resolve(window.PD_GAMES[id]) : reject(new Error('game not registered'));
      sc.onerror = () => reject(new Error('failed to load game'));
      document.head.appendChild(sc);
    });
  }

  function loadScript(src, check, msg) {
    return new Promise((resolve, reject) => {
      if (check()) { resolve(); return; }
      const sc = document.createElement('script');
      sc.src = src;
      sc.onload = () => check() ? resolve() : reject(new Error(msg));
      sc.onerror = () => reject(new Error(msg));
      document.head.appendChild(sc);
    });
  }
  function loadWords(item) {
    return loadScript('js/words.js', () => !!window.PD_WORDS, 'failed to load dictionary').then(() => {
      if (item.words !== 'full') return null;
      return loadScript('js/words-ext.js', () => !!window.PD_WORDS_EXT, 'failed to load dictionary');
    });
  }

  ensureGame(gameId).then(mod => {
    S.game = mod;
    return cat.words ? loadWords(cat) : null;
  }).then(() => {
    const token = q.get('m');
    const play = q.get('play');
    if (token) {
      const d = PD.link.decode(token);
      if (!d || d.g !== gameId || !d.s || !Array.isArray(d.n)) {
        PD.toast('That match link looks damaged');
        openModeDialog();
        return;
      }
      const names = [PD.cleanName(d.n[0], 'Player 1'), PD.cleanName(d.n[1], 'Player 2')];
      try {
        startMatch({ mode: 'link', names: names, state: d.s });
      } catch (e) {
        console.error(e);
        PD.toast('That match link looks damaged');
        openModeDialog();
      }
      return;
    }
    if (play === 'ai' || play === 'pass') {
      const names = play === 'ai'
        ? [PD.cleanName(q.get('me'), 'You'), 'Computer']
        : [PD.cleanName(q.get('p1'), 'You'), PD.cleanName(q.get('p2'), 'Rival')];
      const seed = q.get('seed') ? (Number(q.get('seed')) >>> 0) || 1 : undefined;
      const state = q.get('state') ? PD.link.decode(q.get('state')) : null;
      startMatch({ mode: play, names, seed, state: state || undefined });
      return;
    }
    const invTok = q.get('iv');
    if (invTok) {
      const d = PD.link.decode(invTok);
      if (!d || d.g !== gameId || !d.iv) {
        PD.toast('That invite link looks damaged');
        openModeDialog();
        return;
      }
      openChallenge({ v: 1, g: gameId, iv: PD.cleanName(d.iv, 'Rival'), sd: d.sd });
      return;
    }
    if (q.get('wa') === '1') {
      openInviteDialog(PD.store.get('name', 'You'));
      return;
    }
    openModeDialog();
  }).catch(err => {
    console.error(err);
    PD.toast('Could not load this game');
  });
})();
