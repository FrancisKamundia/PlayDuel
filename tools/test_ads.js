'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const sources = Object.fromEntries([
  'js/ads.js', 'js/core.js', 'index.html', 'game.html', 'js/shell.js', 'sw.js'
].map(file => [file, fs.readFileSync(path.join(ROOT, file), 'utf8')]));
const PUBLISHER = 'ca-pub-1234567890123456';
const ENABLED = { publisherId: PUBLISHER, enabled: true, h5Enabled: true };

// Only the in-memory config literals change; production files remain untouched.
function configuredAds(overrides) {
  let source = sources['js/ads.js'];
  for (const [key, value] of Object.entries(overrides)) {
    assert.ok(['publisherId', 'enabled', 'h5Enabled', 'testMode'].includes(key));
    const literal = key === 'publisherId' ? "'[^']*'" : '(?:true|false)';
    const pattern = new RegExp(`(\\b${key}:\\s*)${literal}`, 'g');
    assert.equal([...source.matchAll(pattern)].length, 1, `${key} config literal`);
    source = source.replace(pattern, (_, prefix) => prefix + JSON.stringify(value));
  }
  return source;
}

function harness(config = {}, { online = true, native = false, muted = false } = {}) {
  const scripts = [], created = [], network = [], pauses = [], inertChanges = [];
  const warnings = [], screenLookups = [];
  let inert = false;
  const screen = {};
  Object.defineProperty(screen, 'inert', {
    get: () => inert,
    set(value) { inert = value; inertChanges.push(value); }
  });
  const blockNetwork = kind => function () {
    network.push(kind);
    throw new Error(`Unexpected network access: ${kind}`);
  };
  const document = {
    head: { appendChild(script) { scripts.push(script); return script; } },
    getElementById(id) {
      screenLookups.push(id);
      assert.equal(id, 'screen');
      return screen;
    },
    createElement(tag) {
      created.push(tag);
      assert.equal(tag, 'script');
      const attributes = new Map(), listeners = new Map();
      return {
        setAttribute(name, value) { attributes.set(name, String(value)); },
        getAttribute(name) { return attributes.get(name) ?? null; },
        hasAttribute(name) { return attributes.has(name); },
        addEventListener(type, listener) {
          const list = listeners.get(type) || [];
          list.push(listener);
          listeners.set(type, list);
        },
        dispatchEvent(event) {
          if (typeof this['on' + event.type] === 'function') this['on' + event.type](event);
          for (const listener of listeners.get(event.type) || []) listener(event);
        }
      };
    }
  };
  const PD = {
    isMuted: () => muted,
    setAudioPaused: paused => pauses.push(paused)
  };
  const context = vm.createContext({
    PD, document, navigator: { onLine: online },
    console: { warn: (...args) => warnings.push(args) },
    fetch: blockNetwork('fetch'), XMLHttpRequest: blockNetwork('XMLHttpRequest'),
    WebSocket: blockNetwork('WebSocket')
  });
  context.window = context;
  if (native) context.PlayDuelNative = {};
  vm.runInContext(configuredAds(config), context, { filename: path.join(ROOT, 'js/ads.js') });
  return { context, PD, document, scripts, created, network, pauses, screen,
    inertChanges, warnings, screenLookups };
}

function immediate(h) {
  let count = 0;
  h.PD.ads.nextMatch(() => { count++; });
  assert.equal(count, 1, 'fallback must continue synchronously exactly once');
  assert.equal(h.screen.inert, false);
  assert.deepEqual(h.pauses, []);
}

function makeReady(h) {
  const queue = h.context.adsbygoogle;
  assert.equal(queue.length, 1);
  assert.equal(queue[0].preloadAdBreaks, 'on');
  assert.equal(typeof queue[0].onReady, 'function');
  queue[0].onReady();
  const placements = [], sounds = [];
  h.context.adConfig = options => sounds.push(options.sound);
  h.context.adBreak = options => placements.push(options);
  return { placements, sounds };
}

test('default placeholder creates no scripts or network traffic and always continues immediately', () => {
  const h = harness();
  for (let i = 0; i < 3; i++) immediate(h);
  assert.deepEqual(h.created, []);
  assert.deepEqual(h.scripts, []);
  assert.deepEqual(h.network, []);
  assert.deepEqual(h.screenLookups, []);
  assert.equal(h.context.adsbygoogle, undefined);
  assert.equal(h.context.adBreak, undefined);
  assert.equal(h.context.adConfig, undefined);
});

for (const [name, config, environment] of [
  ['disabled with a valid publisher ID', { ...ENABLED, enabled: false }, {}],
  ['enabled with the invalid publisher placeholder', { enabled: true, h5Enabled: true }, {}],
  ['offline with otherwise valid enabled config', ENABLED, { online: false }],
  ['native bridge with otherwise valid enabled config', ENABLED, { native: true }]
]) {
  test(`${name}: no loader and immediate continuation`, () => {
    const h = harness(config, environment);
    immediate(h);
    assert.deepEqual(h.created, []);
    assert.deepEqual(h.scripts, []);
    assert.deepEqual(h.network, []);
    assert.equal(h.context.adsbygoogle, undefined);
  });
}

for (const publisherId of ['ca-pub-123', 'ca-pub-12345678901234567', 'ca-pub-123456789012345x', 'x' + PUBLISHER]) {
  test(`reject malformed publisher ID ${publisherId}`, () => {
    const h = harness({ ...ENABLED, publisherId });
    immediate(h);
    assert.deepEqual(h.scripts, []);
    assert.deepEqual(h.network, []);
  });
}

test('valid loader has required attributes and queues onReady; load alone never enables placements', () => {
  const h = harness(ENABLED);
  assert.deepEqual(h.created, ['script']);
  assert.equal(h.scripts.length, 1);
  const script = h.scripts[0];
  assert.equal(script.async, true);
  assert.equal(script.crossOrigin, 'anonymous');
  assert.equal(script.src, 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + PUBLISHER);
  assert.equal(script.getAttribute('data-adbreak-test'), 'on');
  assert.equal(script.getAttribute('data-ad-frequency-hint'), '120s');
  assert.equal(typeof script.onerror, 'function');
  assert.equal(h.context.adConfig, h.context.adBreak);
  immediate(h);
  script.dispatchEvent({ type: 'load' });
  immediate(h);
  assert.equal(h.context.adsbygoogle.length, 1, 'only readiness config is queued');
  const api = makeReady(h);
  let done = 0;
  h.PD.ads.nextMatch(() => done++);
  assert.equal(api.placements.length, 1);
  assert.equal(done, 0);
  api.placements[0].adBreakDone({ breakStatus: 'noAdPreloaded' });
  assert.equal(done, 1);
  assert.deepEqual(h.network, [], 'script is recorded, never fetched or evaluated');
});

test('valid enabled publisher with H5 disabled loads the scaffold but never requests a placement', () => {
  const h = harness({ ...ENABLED, h5Enabled: false });
  assert.equal(h.scripts.length, 1);
  assert.equal(h.context.adsbygoogle.length, 0);
  h.scripts[0].dispatchEvent({ type: 'load' });
  immediate(h);
  assert.equal(h.context.adsbygoogle.length, 0);
  assert.deepEqual(h.network, []);
});

test('testMode false omits the test attribute while retaining production loader attributes', () => {
  const h = harness({ ...ENABLED, testMode: false });
  assert.equal(h.scripts.length, 1);
  assert.equal(h.scripts[0].hasAttribute('data-adbreak-test'), false);
  assert.equal(h.scripts[0].getAttribute('data-ad-frequency-hint'), '120s');
  assert.equal(h.scripts[0].async, true);
  assert.equal(h.scripts[0].crossOrigin, 'anonymous');
  assert.deepEqual(h.network, []);
});

for (const muted of [false, true]) {
  test(`shown H5 placement locks the screen, pauses/resumes audio, and sends sound ${muted ? 'off' : 'on'}`, () => {
    const h = harness(ENABLED, { muted });
    const api = makeReady(h);
    let done = 0;
    h.PD.ads.nextMatch(() => {
      assert.equal(h.screen.inert, false, 'unlock before continuation');
      assert.equal(h.pauses.at(-1), false, 'resume before continuation');
      done++;
    });
    assert.deepEqual(api.sounds, [muted ? 'off' : 'on']);
    assert.equal(h.screen.inert, true);
    assert.deepEqual(h.pauses, [], 'pause only when beforeAd fires');
    assert.equal(done, 0);
    const placement = api.placements[0];
    assert.equal(placement.type, 'next');
    assert.equal(placement.name, 'play-again');
    placement.beforeAd();
    assert.deepEqual(h.pauses, [true]);
    assert.equal(h.screen.inert, true);
    placement.adBreakDone({ breakStatus: 'viewed' });
    assert.deepEqual(h.pauses, [true, false]);
    assert.deepEqual(h.inertChanges, [true, false]);
    assert.equal(done, 1);
  });
}

for (const breakStatus of ['noAdPreloaded', 'frequencyCapped', 'other']) {
  test(`H5 no-fill (${breakStatus}) finishes without beforeAd and allows the next placement`, () => {
    const h = harness(ENABLED);
    const api = makeReady(h);
    let done = 0;
    h.PD.ads.nextMatch(() => done++);
    api.placements[0].adBreakDone({ breakStatus });
    assert.equal(done, 1);
    assert.equal(h.screen.inert, false);
    assert.deepEqual(h.pauses, [false]);
    h.PD.ads.nextMatch(() => done++);
    assert.equal(api.placements.length, 2);
    api.placements[1].adBreakDone({ breakStatus });
    assert.equal(done, 2);
  });
}

test('duplicate requests and duplicate completion callbacks do not restart or unlock a newer placement', () => {
  const h = harness(ENABLED);
  const api = makeReady(h);
  let first = 0, duplicate = 0, next = 0;
  h.PD.ads.nextMatch(() => first++);
  h.PD.ads.nextMatch(() => duplicate++);
  assert.equal(api.placements.length, 1);
  assert.equal(api.sounds.length, 1);
  assert.equal(duplicate, 0);
  const old = api.placements[0];
  old.beforeAd();
  old.adBreakDone({ breakStatus: 'viewed' });
  old.adBreakDone({ breakStatus: 'viewed' });
  assert.equal(first, 1);
  assert.deepEqual(h.pauses, [true, false]);
  h.PD.ads.nextMatch(() => next++);
  old.adBreakDone({ breakStatus: 'viewed' });
  assert.equal(h.screen.inert, true);
  h.PD.ads.nextMatch(() => duplicate++);
  assert.equal(api.placements.length, 2);
  assert.equal(duplicate, 0);
  api.placements[1].adBreakDone({ breakStatus: 'noAdPreloaded' });
  assert.equal(next, 1);
  assert.equal(h.screen.inert, false);
});

test('late duplicate beforeAd after completion must not leave audio paused', () => {
  const h = harness(ENABLED);
  const api = makeReady(h);
  let done = 0;
  h.PD.ads.nextMatch(() => done++);
  const placement = api.placements[0];
  placement.beforeAd();
  placement.adBreakDone({ breakStatus: 'viewed' });
  placement.beforeAd();
  assert.equal(done, 1);
  assert.equal(h.screen.inert, false);
  assert.deepEqual(h.pauses, [true, false], 'completed placement must ignore stale beforeAd');
});

test('going offline during a pending placement must still suppress duplicate nextMatch requests', () => {
  const h = harness(ENABLED);
  const api = makeReady(h);
  let first = 0, duplicate = 0;
  h.PD.ads.nextMatch(() => first++);
  h.context.navigator.onLine = false;
  h.PD.ads.nextMatch(() => duplicate++);
  api.placements[0].adBreakDone({ breakStatus: 'noAdPreloaded' });
  assert.equal(first, 1);
  assert.equal(duplicate, 0, 'offline fallback must not bypass the pending guard');
  assert.equal(api.placements.length, 1);
  assert.equal(h.screen.inert, false);
});

test('going offline after readiness falls back immediately without requesting an ad', () => {
  const h = harness(ENABLED);
  const api = makeReady(h);
  h.context.navigator.onLine = false;
  immediate(h);
  assert.deepEqual(api.placements, []);
  assert.deepEqual(api.sounds, []);
  h.context.navigator.onLine = true;
  let done = 0;
  h.PD.ads.nextMatch(() => done++);
  api.placements[0].adBreakDone({ breakStatus: 'noAdPreloaded' });
  assert.equal(done, 1);
});

for (const failure of ['adConfig', 'adBreak', 'adBreak after beforeAd', 'adBreak after completion']) {
  test(`API exception in ${failure} falls back once, restores audio/screen, and permits retry`, () => {
    const h = harness(ENABLED);
    makeReady(h);
    let done = 0;
    if (failure === 'adConfig') {
      h.context.adConfig = () => { throw new Error('config unavailable'); };
    } else {
      h.context.adBreak = placement => {
        if (failure === 'adBreak after beforeAd') placement.beforeAd();
        if (failure === 'adBreak after completion') placement.adBreakDone({ breakStatus: 'viewed' });
        throw new Error('placement unavailable');
      };
    }
    assert.doesNotThrow(() => h.PD.ads.nextMatch(() => done++));
    assert.equal(done, 1);
    assert.equal(h.screen.inert, false);
    assert.deepEqual(h.pauses, failure === 'adBreak after beforeAd' ? [true, false] : [false]);
    assert.equal(h.warnings.length, 1);
    assert.equal(h.warnings[0][0], 'Ad placement unavailable');
    h.context.adConfig = () => {};
    h.context.adBreak = placement => placement.adBreakDone({ breakStatus: 'noAdPreloaded' });
    h.PD.ads.nextMatch(() => done++);
    assert.equal(done, 2);
  });
}

for (const previouslyReady of [false, true]) {
  test(`script-load error ${previouslyReady ? 'after readiness' : 'before readiness'} falls back without a placement`, () => {
    const h = harness(ENABLED);
    const api = previouslyReady ? makeReady(h) : null;
    h.scripts[0].dispatchEvent({ type: 'error' });
    immediate(h);
    if (api) assert.deepEqual(api.placements, []);
    else assert.equal(h.context.adsbygoogle.length, 1);
    assert.deepEqual(h.network, []);
  });
}

function coreHarness(muted = false) {
  const values = new Map([['pd.muted', JSON.stringify(muted)]]);
  const writes = [], contexts = [], events = [];
  const parameter = { setValueAtTime() {}, exponentialRampToValueAtTime() {} };
  class AudioContextStub {
    constructor() {
      this.state = 'running';
      this.currentTime = 0;
      this.destination = {};
      contexts.push(this);
    }
    suspend() { this.state = 'suspended'; events.push('suspend'); return Promise.resolve(); }
    resume() { this.state = 'running'; events.push('resume'); return Promise.resolve(); }
    createOscillator() {
      events.push('oscillator');
      return { frequency: parameter, connect: target => target,
        start() { events.push('start'); }, stop() {} };
    }
    createGain() { return { gain: parameter, connect: target => target }; }
  }
  const context = vm.createContext({
    AudioContext: AudioContextStub,
    localStorage: {
      getItem: key => values.get(key) ?? null,
      setItem(key, value) { writes.push([key, value]); values.set(key, value); }
    }
  });
  context.window = context;
  vm.runInContext(sources['js/core.js'], context, { filename: path.join(ROOT, 'js/core.js') });
  return { PD: context.PD, contexts, events, values, writes };
}

test('actual core: pausing before first sound suppresses AudioContext creation without storing mute', () => {
  const h = coreHarness();
  h.PD.setAudioPaused(true);
  h.PD.sfx('tap');
  assert.equal(h.contexts.length, 0);
  assert.equal(h.PD.isMuted(), false);
  h.PD.setAudioPaused(false);
  h.PD.sfx('tap');
  assert.equal(h.contexts.length, 1);
  assert.deepEqual(h.events, ['oscillator', 'start']);
  assert.deepEqual(h.writes, []);
  assert.equal(h.values.get('pd.muted'), 'false');
});

test('actual core: existing audio suspends, paused SFX cannot auto-resume, and playback resumes afterward', () => {
  const h = coreHarness();
  h.PD.sfx('tap');
  h.PD.setAudioPaused(true);
  assert.equal(h.contexts[0].state, 'suspended');
  h.PD.sfx('tap');
  assert.deepEqual(h.events, ['oscillator', 'start', 'suspend']);
  assert.equal(h.PD.isMuted(), false);
  h.PD.setAudioPaused(false);
  h.PD.sfx('tap');
  assert.deepEqual(h.events, ['oscillator', 'start', 'suspend', 'resume', 'oscillator', 'start']);
  assert.deepEqual(h.writes, []);
  assert.equal(h.values.get('pd.muted'), 'false');
});

test('actual core: stored mute survives ad pause/resume both before and after context creation', () => {
  const h = coreHarness(true);
  h.PD.setAudioPaused(true);
  h.PD.setAudioPaused(false);
  h.PD.sfx('tap');
  assert.equal(h.contexts.length, 0);
  assert.equal(h.PD.isMuted(), true);
  assert.deepEqual(h.writes, []);
  h.PD.setMuted(false);
  h.PD.sfx('tap');
  h.PD.setMuted(true);
  const writesBefore = h.writes.slice();
  h.PD.setAudioPaused(true);
  h.PD.sfx('tap');
  h.PD.setAudioPaused(false);
  h.PD.sfx('tap');
  assert.equal(h.PD.isMuted(), true);
  assert.equal(h.values.get('pd.muted'), 'true');
  assert.deepEqual(h.writes, writesBefore);
  assert.deepEqual(h.events, ['oscillator', 'start', 'suspend', 'resume']);
});

test('actual core: changing mute during a pause preserves the latest user preference on resume', () => {
  const h = coreHarness();
  h.PD.sfx('tap');
  h.PD.setAudioPaused(true);
  h.PD.setMuted(true);
  h.PD.setAudioPaused(false);
  h.PD.sfx('tap');
  assert.equal(h.PD.isMuted(), true);
  assert.deepEqual(h.writes, [['pd.muted', 'true']]);
  assert.deepEqual(h.events, ['oscillator', 'start', 'suspend', 'resume']);
});

for (const page of ['index.html', 'game.html']) {
  test(`${page}: ads.js loads exactly once immediately after core.js and before its consumer`, () => {
    const tags = [...sources[page].matchAll(/<script\b([^>]*)>\s*<\/script>/gi)];
    const scripts = tags.map(match => /\bsrc=["']([^"']+)["']/i.exec(match[1])?.[1]);
    assert.equal(scripts.filter(src => src === 'js/core.js').length, 1);
    assert.equal(scripts.filter(src => src === 'js/ads.js').length, 1);
    const index = scripts.indexOf('js/ads.js');
    assert.equal(scripts[index - 1], 'js/core.js');
    assert.ok(scripts.indexOf(page === 'game.html' ? 'js/shell.js' : 'js/hub.js') > index);
    for (const i of [index - 1, index]) {
      assert.doesNotMatch(tags[i][1], /\b(?:async|defer|type)\b/i, 'ordered classic scripts');
    }
    assert.ok(scripts.every(src => src && !/^(?:https?:)?\/\//i.test(src)), 'no direct external script');
  });
}

test('finished-match Play again defers overlay changes and rematch to PD.ads.nextMatch callback', () => {
  const start = sources['js/shell.js'].indexOf("  $('#rematchBtn').addEventListener('click', () => {");
  const end = sources['js/shell.js'].indexOf("  $('#resChange').addEventListener", start);
  assert.ok(start >= 0 && end > start, 'locate the actual rematch listener');
  // Execute only this unchanged listener, not a browser/game golden path.
  for (const mode of ['ai', 'pass', 'link']) {
    let click, completion;
    const effects = [];
    const names = ['One', 'Two'];
    const context = vm.createContext({
      PD: {
        sfx: name => effects.push('sound:' + name),
        ads: { nextMatch(callback) { effects.push('ad'); completion = callback; } }
      },
      S: { mode, names },
      $(selector) {
        assert.equal(selector, '#rematchBtn');
        return { addEventListener(event, handler) { assert.equal(event, 'click'); click = handler; } };
      },
      hideOverlays: () => effects.push('hide'),
      startMatch(options) {
        assert.equal(options.mode, mode);
        assert.equal(options.names, names);
        effects.push('start');
      }
    });
    vm.runInContext(sources['js/shell.js'].slice(start, end), context, {
      filename: path.join(ROOT, 'js/shell.js'),
      lineOffset: sources['js/shell.js'].slice(0, start).split('\n').length - 1
    });
    click();
    assert.deepEqual(effects, ['sound:tap', 'ad']);
    assert.equal(typeof completion, 'function');
    completion();
    assert.deepEqual(effects, ['sound:tap', 'ad', 'hide', 'start']);
  }
});

test('service-worker install actually passes ads.js and both pages to the local precache', async () => {
  const handlers = new Map(), opened = [], cached = [];
  let skipped = 0, installing;
  const context = vm.createContext({
    self: {
      addEventListener: (event, handler) => handlers.set(event, handler),
      skipWaiting() { skipped++; }
    },
    caches: {
      open(version) {
        opened.push(version);
        return Promise.resolve({ addAll(assets) { cached.push(...assets); return Promise.resolve(); } });
      }
    },
    fetch() { assert.fail('precache unit test must not access the network'); }
  });
  vm.runInContext(sources['sw.js'], context, { filename: path.join(ROOT, 'sw.js') });
  assert.equal(typeof handlers.get('install'), 'function');
  handlers.get('install')({ waitUntil(promise) { installing = promise; } });
  assert.ok(installing && typeof installing.then === 'function');
  await installing;
  assert.equal(opened.length, 1);
  assert.match(opened[0], /^playduel-/);
  assert.equal(cached.filter(asset => asset === './js/ads.js').length, 1);
  assert.ok(cached.includes('./js/core.js'));
  assert.ok(cached.includes('./js/shell.js'));
  assert.ok(cached.includes('./index.html'));
  assert.ok(cached.includes('./game.html'));
  assert.ok(cached.every(asset => asset.startsWith('./')), 'only local assets are precached');
  assert.equal(skipped, 1);
});
