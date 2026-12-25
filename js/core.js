/* PlayDuel — shared utilities (storage, link codec, rng, sfx, canvas helper) */
(function () {
  'use strict';
  const PD = {};
  window.PD = PD;

  PD.CONFIG = {
    version: '1.0.0',
    // Leave empty to build match/invite links from the current page URL (works on the public web host).
    // When the app is wrapped natively the page origin is appassets.androidplatform.net, which no one
    // else can open — set this to the public game.html URL (e.g. 'https://playduel.example.com/game.html')
    // so WhatsApp and Link Play invites are reachable.
    linkBase: window.PlayDuelNative && window.PlayDuelNative.publicGameURL || ''
  };

  /* ---------------- storage ---------------- */
  const MEM = {};
  PD.store = {
    get(k, d) {
      try {
        const v = localStorage.getItem('pd.' + k);
        return v == null ? (k in MEM ? MEM[k] : d) : JSON.parse(v);
      } catch (e) {
        return k in MEM ? MEM[k] : d;
      }
    },
    set(k, v) {
      try { localStorage.setItem('pd.' + k, JSON.stringify(v)); } catch (e) { MEM[k] = v; }
    }
  };

  /* ---------------- link codec (match state <-> URL token) ---------------- */
  PD.link = {
    b64e(str) {
      const bytes = new TextEncoder().encode(str);
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    },
    b64d(s) {
      s = s.replace(/-/g, '+').replace(/_/g, '/');
      while (s.length % 4) s += '=';
      const bin = atob(s);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    },
    encode(obj) { return this.b64e(JSON.stringify(obj)); },
    decode(tok) {
      try {
        const o = JSON.parse(this.b64d(tok));
        return o && typeof o === 'object' ? o : null;
      } catch (e) { return null; }
    },
    base() {
      return PD.CONFIG.linkBase || (location.origin + location.pathname);
    },
    // False inside the Android wrapper when no public linkBase is set: links built there cannot be opened by a friend.
    shareable() {
      return !!PD.CONFIG.linkBase || !/androidplatform\.net$/i.test(location.hostname);
    },
    url(gameId, token) {
      return this.base() + '?g=' + encodeURIComponent(gameId) + '&m=' + token;
    },
    // Chat invite: carries only who is challenging and the match seed. The friend who opens it
    // takes player 0 and makes the first move; after that the normal match tokens (?m=) fly back and forth.
    invite(gameId, inviter, seed) {
      const sd = (seed >>> 0) || 1;
      const token = this.encode({ v: 1, g: gameId, iv: inviter, sd: sd });
      return { token: token, seed: sd, url: this.base() + '?g=' + encodeURIComponent(gameId) + '&iv=' + token };
    }
  };

  /* ---------------- QR codes (vendored qrcode-generator, MIT) ---------------- */
  PD.qr = {
    svg(text, ecl) {
      if (!text || typeof window.qrcode !== 'function') return '';
      try {
        if (window.qrcode.stringToBytesFuncs && window.qrcode.stringToBytesFuncs['UTF-8']) {
          window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs['UTF-8'];
        }
        const qr = window.qrcode(0, ecl || 'M');
        qr.addData(String(text));
        qr.make();
        return qr.createSvgTag({ cellSize: 3, margin: 1, scalable: true });
      } catch (e) { return ''; }
    },
    into(el, text, ecl) {
      if (!el) return false;
      const svg = this.svg(text, ecl);
      if (!svg) { el.innerHTML = ''; el.hidden = true; return false; }
      el.innerHTML = svg;
      el.hidden = false;
      return true;
    }
  };

  /* ---------------- deterministic rng ---------------- */
  PD.hash = function (str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^ (h >>> 16)) >>> 0;
  };
  PD.rng = function (seed) {
    let a = (seed >>> 0) || 1;
    const f = function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.range = (lo, hi) => lo + f() * (hi - lo);
    f.int = (lo, hi) => Math.floor(f.range(lo, hi + 1));
    f.pick = arr => arr[Math.floor(f() * arr.length)];
    // Box–Muller normal sample
    f.gauss = function (sd) {
      let u = 0, v = 0;
      while (u === 0) u = f();
      while (v === 0) v = f();
      return sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    };
    return f;
  };
  PD.newSeed = function () { return (Math.floor(Math.random() * 0xffffffff) >>> 0) || 1; };

  /* ---------------- canvas helper ---------------- */
  PD.fitCanvas = function (container, onResize) {
    const canvas = document.createElement('canvas');
    canvas.className = 'stage-canvas';
    container.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0;
    function apply() {
      const r = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      w = Math.max(1, Math.round(r.width));
      h = Math.max(1, Math.round(r.height));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (onResize) onResize(w, h);
    }
    const ro = new ResizeObserver(apply);
    ro.observe(container);
    apply();
    return { canvas, ctx, get w() { return w; }, get h() { return h; }, destroy() { ro.disconnect(); canvas.remove(); } };
  };

  /* ---------------- sound (synthesised, no audio files) ---------------- */
  let AC = null;
  function ac() {
    if (!AC) {
      try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; }
    }
    if (AC && AC.state === 'suspended') AC.resume();
    return AC;
  }
  function tone(c, type, f0, f1, t0, dur, gain, curve) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + (curve || 0.012));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }
  let NOISE = null;
  function noiseBuf(c) {
    if (NOISE && NOISE.sampleRate === c.sampleRate) return NOISE;
    NOISE = c.createBuffer(1, c.sampleRate * 1.2, c.sampleRate);
    const d = NOISE.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return NOISE;
  }
  function noise(c, t0, dur, f0, f1, q, gain, type) {
    const src = c.createBufferSource(); src.buffer = noiseBuf(c);
    const flt = c.createBiquadFilter(); flt.type = type || 'bandpass';
    flt.Q.value = q || 1.2;
    flt.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) flt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt).connect(g).connect(c.destination);
    src.start(t0, Math.random() * 0.5, dur + 0.05);
  }
  const SFX = {
    tap(c, t) { tone(c, 'sine', 640, 480, t, 0.06, 0.10); },
    tick(c, t) { tone(c, 'triangle', 1300, 1100, t, 0.03, 0.06); },
    flick(c, t) { noise(c, t, 0.18, 350, 1500, 1.4, 0.16); },
    thud(c, t) { tone(c, 'sine', 170, 55, t, 0.13, 0.28); noise(c, t, 0.05, 900, 400, 1, 0.08); },
    bounce(c, t) { tone(c, 'sine', 240, 120, t, 0.06, 0.16); },
    pop(c, t) { tone(c, 'sine', 420, 760, t, 0.07, 0.2); },
    sink(c, t) {
      tone(c, 'sine', 520, 880, t, 0.1, 0.2);
      noise(c, t + 0.02, 0.28, 1100, 320, 0.9, 0.2);
      tone(c, 'sine', 180, 70, t + 0.03, 0.14, 0.16);
    },
    swish(c, t) { noise(c, t, 0.2, 3200, 1400, 0.8, 0.18, 'highpass'); tone(c, 'sine', 880, 1320, t + 0.05, 0.12, 0.1); },
    rim(c, t) { tone(c, 'square', 300, 240, t, 0.05, 0.07); noise(c, t, 0.05, 1600, 900, 2, 0.08); },
    dart(c, t) { noise(c, t, 0.08, 2400, 900, 1.5, 0.12, 'highpass'); tone(c, 'sine', 220, 90, t + 0.06, 0.08, 0.18); },
    bull(c, t) { [660, 880, 1320].forEach((f, i) => tone(c, 'triangle', f, f, t + i * 0.07, 0.14, 0.14)); },
    score(c, t) { tone(c, 'triangle', 660, 660, t, 0.08, 0.13); tone(c, 'triangle', 990, 990, t + 0.08, 0.12, 0.13); },
    putt(c, t) { tone(c, 'sine', 220, 140, t, 0.07, 0.2); noise(c, t, 0.04, 1200, 700, 1, 0.07); },
    err(c, t) { tone(c, 'square', 180, 140, t, 0.14, 0.07); },
    win(c, t) { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(c, 'triangle', f, f, t + i * 0.11, 0.22, 0.16)); },
    lose(c, t) { [440, 370, 294].forEach((f, i) => tone(c, 'triangle', f, f, t + i * 0.16, 0.24, 0.13)); },
    wait(c, t) { tone(c, 'sine', 392, 392, t, 0.12, 0.1); tone(c, 'sine', 523, 523, t + 0.12, 0.14, 0.1); }
  };
  PD.isMuted = function () { return !!PD.store.get('muted', false); };
  PD.setMuted = function (m) { PD.store.set('muted', !!m); };
  let audioPaused = false;
  PD.setAudioPaused = function (paused) {
    audioPaused = paused;
    if (AC) (paused ? AC.suspend() : AC.resume()).catch(() => {});
  };
  PD.sfx = function (name) {
    if (audioPaused || PD.isMuted()) return;
    const c = ac();
    if (!c || !SFX[name]) return;
    try { SFX[name](c, c.currentTime + 0.005); } catch (e) { /* ignore audio errors */ }
  };

  /* ---------------- misc ---------------- */
  PD.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  };
  PD.cleanName = function (s, fallback) {
    s = String(s == null ? '' : s).replace(/[<>]/g, '').trim().slice(0, 14);
    return s || fallback;
  };
  const AVATARS = ['🦊', '🐼', '🐸', '🦁', '🐙', '🦄', '🐯', '🐨', '🐵', '🐺', '🦉', '🐝'];
  PD.avatarFor = function (name, seed) {
    return AVATARS[PD.hash(String(name || 'x') + '#' + (seed || '')) % AVATARS.length];
  };
  PD.avatarPair = function (names) {
    const a = PD.avatarFor(names[0] || 'p1');
    let b = PD.avatarFor((names[1] || 'p2') + (names[1] === names[0] ? '·2' : ''));
    if (b === a) b = AVATARS[(AVATARS.indexOf(a) + 1) % AVATARS.length];
    return [a, b];
  };

  /* ---------------- stats / recent matches ---------------- */
  PD.stats = {
    record(gameId, mode, text) {
      const s = PD.store.get('stats', {});
      s[gameId] = s[gameId] || { w: 0, l: 0, d: 0, p: 0 };
      if (mode === 'ai') {
        if (text === 'win') s[gameId].w++;
        else if (text === 'loss') s[gameId].l++;
        else s[gameId].d++;
      } else {
        s[gameId].p++;
      }
      PD.store.set('stats', s);
      const r = PD.store.get('recent', []);
      r.unshift({ g: gameId, mode, text, ts: Date.now() });
      PD.store.set('recent', r.slice(0, 12));
    },
    recent() { return PD.store.get('recent', []); }
  };

  PD.haptic = function (ms) {
    if (PD.isMuted()) return;
    try {
      if (window.PlayDuelNative && typeof window.PlayDuelNative.haptic === 'function') window.PlayDuelNative.haptic();
      else if (navigator.vibrate) navigator.vibrate(ms || 12);
    } catch (e) { /* ignore */ }
  };

  /* ---------------- share (native bridge / Web Share / clipboard) ---------------- */
  // wa.me opens WhatsApp (app or WhatsApp Web) with the text pre-filled; the user picks the chat.
  PD.waLink = function (text) { return 'https://wa.me/?text=' + encodeURIComponent(text); };
  PD.shareText = async function (text, title) {
    // Android WebView bridge (see android/ MainActivity)
    if (window.PlayDuelNative && typeof window.PlayDuelNative.share === 'function') {
      try { window.PlayDuelNative.share(text, title || 'PlayDuel'); return 'shared'; } catch (e) { /* fall through */ }
    }
    if (navigator.share) {
      try { await navigator.share({ title: title || 'PlayDuel', text }); return 'shared'; } catch (e) {
        if (e && e.name === 'AbortError') return 'cancelled';
      }
    }
    return await PD.copyText(text);
  };
  PD.copyText = async function (text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return 'copied'; }
    } catch (e) { /* fall through */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-999px;top:0;opacity:0';
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      ta.remove();
      return ok ? 'copied' : 'failed';
    } catch (e) { return 'failed'; }
  };

  /* ---------------- tiny DOM helper ---------------- */
  PD.h = function (html) {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  };
})();
