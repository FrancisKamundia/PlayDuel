/* PlayDuel — hub screen */
(function () {
  'use strict';
  const PD = window.PD;
  const $ = s => document.querySelector(s);

  /* ---- toast helper (shared via PD.toast) ---- */
  let toastTimer = null;
  PD.toast = function (msg) {
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2000);
  };

  /* ---- sound toggle ---- */
  function paintSound() {
    const b = $('#soundBtn');
    b.textContent = PD.isMuted() ? '🔇' : '🔊';
  }
  $('#soundBtn').addEventListener('click', () => {
    PD.setMuted(!PD.isMuted());
    paintSound();
    PD.sfx('tap');
    PD.toast(PD.isMuted() ? 'Sound off' : 'Sound on');
  });
  paintSound();

  /* ---- game cards ---- */
  const gamesEl = $('#games');
  PD.CATALOG.forEach(g => {
    const card = document.createElement('div');
    card.className = 'gcard';
    card.tabIndex = 0;
    card.setAttribute('role', 'link');
    card.setAttribute('aria-label', g.name + ' — ' + g.tag);
    card.innerHTML =
      '<div class="tile" style="background:linear-gradient(135deg,' + g.c1 + ',' + g.c2 + ')">' + g.icon + '</div>' +
      '<h4>' + PD.esc(g.name) + '</h4><p>' + PD.esc(g.tag) + '</p>' +
      '<button class="wa-hint" type="button" aria-label="Start ' + PD.esc(g.name) + ' on WhatsApp" title="Start on WhatsApp">💬 <span class="wa-pre">Start on </span>WhatsApp</button>';
    const open = () => { PD.sfx('tap'); location.href = 'game.html?g=' + g.id; };
    card.addEventListener('click', open);
    card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    card.querySelector('.wa-hint').addEventListener('click', e => {
      e.stopPropagation();
      PD.sfx('tap');
      location.href = 'game.html?g=' + g.id + '&wa=1';
    });
    gamesEl.appendChild(card);
  });

  /* ---- companion app cards (outbound links, new tab) ---- */
  const appsEl = $('#apps');
  if (appsEl) {
    (PD.APPS || []).forEach(a => {
      const card = document.createElement('a');
      card.className = 'appcard';
      card.href = a.url;
      card.target = '_blank';
      card.rel = 'noopener';
      card.setAttribute('aria-label', a.name + ' — ' + a.tag + ' (opens in a new tab)');
      card.innerHTML =
        '<div class="tile" style="background:linear-gradient(135deg,' + a.c1 + ',' + a.c2 + ')">' + a.icon + '</div>' +
        '<div class="appcard-txt"><h4>' + PD.esc(a.name) + '</h4><p>' + PD.esc(a.tag) + '</p></div>' +
        '<span class="app-open">Open ↗</span>';
      card.addEventListener('click', () => PD.sfx('tap'));
      appsEl.appendChild(card);
    });
  }

  /* ---- recent matches ---- */
  function paintRecent() {
    const list = PD.stats.recent();
    const sec = $('#recentSec');
    const el = $('#recent');
    if (!list.length) { sec.hidden = true; return; }
    sec.hidden = false;
    el.innerHTML = '';
    list.slice(0, 5).forEach(r => {
      const g = PD.gameById(r.g);
      if (!g) return;
      const row = document.createElement('div');
      row.className = 'rrow';
      const cls = r.text === 'win' ? 'win' : r.text === 'loss' ? 'loss' : r.text === 'draw' ? 'draw' : 'played';
      const label = r.text === 'win' ? 'Win' : r.text === 'loss' ? 'Loss' : r.text === 'draw' ? 'Draw' : 'Played';
      const when = timeAgo(r.ts);
      row.innerHTML =
        '<div class="tile-sm" style="background:linear-gradient(135deg,' + g.c1 + ',' + g.c2 + ')">' + g.icon + '</div>' +
        '<div class="rtxt"><b>' + PD.esc(g.name) + '</b><span>' + PD.esc(modeText(r.mode)) + ' · ' + when + '</span></div>' +
        '<span class="rres ' + cls + '">' + label + '</span>';
      el.appendChild(row);
    });
  }
  function modeText(m) {
    return m === 'ai' ? 'vs Computer' : m === 'pass' ? 'Pass & Play' : m === 'link' ? 'Link play' : 'Match';
  }
  function timeAgo(ts) {
    const s = Math.max(0, (Date.now() - ts) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + 'm ago';
    if (s < 86400) return Math.floor(s / 3600) + 'h ago';
    return Math.floor(s / 86400) + 'd ago';
  }
  $('#clearRecent').addEventListener('click', () => {
    PD.store.set('recent', []);
    paintRecent();
    PD.toast('Recent matches cleared');
  });
  paintRecent();

  const iphoneLink = $('#iphoneInstallLink');
  const iphoneHelp = $('#iphone-install');
  if (iphoneLink && iphoneHelp) {
    const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
    const nativeIOS = window.PlayDuelNative && window.PlayDuelNative.platform === 'ios';
    iphoneLink.hidden = installed || !!nativeIOS;
    iphoneHelp.hidden = !!nativeIOS;
    iphoneLink.addEventListener('click', () => { iphoneHelp.open = true; });
    if (location.hash === '#iphone-install') iphoneHelp.open = true;
  }

  /* ---- PWA install prompt ---- */
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredPrompt = e;
    $('#installBtn').style.display = 'inline-flex';
  });
  $('#installBtn').addEventListener('click', async () => {
    if (!deferredPrompt) {
      PD.toast('Use your browser menu → “Add to Home screen”');
      return;
    }
    deferredPrompt.prompt();
    try { await deferredPrompt.userChoice; } catch (e) { /* ignore */ }
    deferredPrompt = null;
    $('#installBtn').style.display = 'none';
  });
  window.addEventListener('appinstalled', () => {
    $('#installBtn').style.display = 'none';
    PD.toast('PlayDuel installed');
  });

  /* ---- service worker ---- */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => { /* offline support unavailable */ });
    });
  }
})();
