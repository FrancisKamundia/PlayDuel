#!/usr/bin/env python3
"""Capture Play-Store-style phone screenshots (780x1688) into store/screenshots/.

Requires the local server:  cd playduel && python3 -m http.server 8123 --bind 127.0.0.1
and Google Chrome with remote debugging on port 9222 (see tools/cdp.py).
Run from playduel/tools:  python3 make_store_screenshots.py
"""
import json
import os
import time

from cdp import Page

BASE = 'http://127.0.0.1:8123/'
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'store', 'screenshots')
os.makedirs(OUT, exist_ok=True)


def token(p, state):
    return str(p.eval('PD.link.encode(%s)' % json.dumps(state)))


def open_state(p, gid, state, play='ai', me='Amina', rival='Brian', wait=1.1):
    """Load the shell page once to get a PD.link token, then open the game with that state."""
    p.goto(BASE + 'index.html', 0.6)
    tok = token(p, state)
    if play == 'link':
        env = {'v': 1, 'g': gid, 'n': [me, rival], 's': state}
        tok = token(p, env)
        p.goto(BASE + 'game.html?g=%s&m=%s' % (gid, tok), wait)
    else:
        p.goto(BASE + 'game.html?g=%s&play=%s&me=%s&p1=%s&p2=%s&seed=7&state=%s' % (gid, play, me, rival, rival, tok), wait)


def shot(p, name):
    path = os.path.join(OUT, name)
    p.shot(path)
    print('  shot', name)


def drag(p, x1, y1, x2, y2, steps=10, hold=0.0, release=True):
    p._mouse('mousePressed', x1, y1)
    for i in range(1, steps + 1):
        p.move(x1 + (x2 - x1) * i / steps, y1 + (y2 - y1) * i / steps)
        time.sleep(0.015)
    if hold:
        time.sleep(hold)
    if release:
        p._mouse('mouseReleased', x2, y2)


def clear_sw(p):
    """Drop the service worker + caches so freshly edited JS is served."""
    p.goto(BASE + 'index.html', 0.5)
    p.eval("(async()=>{try{const ks=await caches.keys(); await Promise.all(ks.map(k=>caches.delete(k))); const rs=await navigator.serviceWorker.getRegistrations(); await Promise.all(rs.map(r=>r.unregister()));}catch(e){}})()", await_promise=True)
    p.reload(0.8)


def main():
    p = Page(390, 844)
    clear_sw(p)

    # 01 — hub
    p.goto(BASE + 'index.html', 1.4)
    p.drain_logs()
    shot(p, '01-hub.png')

    # 02 — Cup Pong mid-flight
    open_state(p, 'cuppong', {'cm': [1023 & ~(1 | 4 | 16 | 64), 1023 & ~(1 | 2 | 8 | 16 | 32 | 64)], 't': 0, 'b': 0})
    r = p.rect('.stage'); W, H = r['w'], r['h']

    def CP(x, y):
        t = y / 100.0; s = (0.54 + 0.40 * t) * W / 100
        return (r['x'] + W / 2 + x * s, r['y'] + H * 0.035 + H * 0.965 * (t ** 1.38))

    import math
    tx, ty = 5.75, 53
    dx, dy = tx - 0, ty - 90; L = math.hypot(dx, dy); ux, uy = dx / L, dy / L
    a = CP(0, 90); pr = CP(ux * 10, 90 + uy * 10)
    d = math.hypot(pr[0] - a[0], pr[1] - a[1]); sux, suy = (pr[0] - a[0]) / d, (pr[1] - a[1]) / d
    pw = min(1, (L * 1.55 + 5) / 150); sd = pw * 0.38 * H * 1.06
    p._mouse('mousePressed', a[0], a[1])
    for i in range(1, 11):
        p._mouse('mouseMoved', a[0] + sux * sd * i / 10, a[1] + suy * sd * i / 10, button='left'); time.sleep(0.012)
    shot(p, '02-cuppong.png')  # mid-aim (ball + aim guide)
    p._mouse('mouseReleased', a[0] + sux * sd, a[1] + suy * sd)
    time.sleep(0.55)
    shot(p, '02b-cuppong-flight.png')
    p.drain_logs()

    # 03 — Archery: round 2, pulling the bow
    open_state(p, 'archery', {'s': [27, 18], 'r': 1, 't': 0, 'sd': 5})
    r = p.rect('#stage'); cx = r['x'] + r['w'] * 0.5; cy = r['y'] + r['h'] * 0.58
    drag(p, cx + 40, cy + 100, cx - 120, cy + 215, steps=12, hold=0.25)
    shot(p, '03-archery.png')
    p._mouse('mouseReleased', cx - 120, cy + 215)
    time.sleep(0.9)
    shot(p, '03b-archery-flight.png')
    p.drain_logs()

    # 04 — Darts: two treble-20 hits
    p.goto(BASE + 'game.html?g=darts&play=ai&seed=5', 1.3)
    r = p.rect('.stage')
    cx = r['x'] + r['w'] / 2; cy = r['y'] + r['h'] * 0.42
    R = min(r['w'] * 0.355, r['h'] * 0.30)
    tx, ty = cx, cy - 0.605 * R
    p.tap(tx, ty); time.sleep(1.0)
    p.tap(tx, ty); time.sleep(1.15)
    shot(p, '04-darts.png')
    p.drain_logs()

    # 05 — Mini Golf: hole 3, pulling the putter back
    open_state(p, 'minigolf', {'h': 2, 't': 0, 's': [3, 4], 'k': [0, 0], 'dn': [False, False], 'b': [{'x': 50, 'y': 128}, {'x': 50, 'y': 125}]})
    r = p.rect('#stage'); w, h = r['w'], r['h']
    sc = min(w / 100.0, h / 140.0); ox = (w - 100 * sc) / 2; oy = (h - 140 * sc) / 2
    bx, by = r['x'] + ox + 47.8 * sc, r['y'] + oy + 128 * sc
    drag(p, bx, by, bx + 52, by + 84, steps=12, hold=0.25)
    shot(p, '05-minigolf.png')
    p._mouse('mouseReleased', bx + 52, by + 84)
    time.sleep(1.0)
    shot(p, '05b-minigolf-putt.png')
    p.drain_logs()

    # 06 — Sea Battle: mid-game with hits, misses and a sunk ship
    f0 = [{'x': 1, 'y': 1, 'l': 5, 'h': 0}, {'x': 1, 'y': 3, 'l': 4, 'h': 0}, {'x': 6, 'y': 4, 'l': 3, 'h': 1},
          {'x': 0, 'y': 6, 'l': 3, 'h': 0}, {'x': 8, 'y': 8, 'l': 2, 'h': 0}]
    f1 = [{'x': 2, 'y': 0, 'l': 5, 'h': 1}, {'x': 5, 'y': 2, 'l': 4, 'h': 0}, {'x': 0, 'y': 5, 'l': 3, 'h': 1},
          {'x': 7, 'y': 5, 'l': 3, 'h': 0}, {'x': 4, 'y': 8, 'l': 2, 'h': 0}]

    def cells(s):
        return [(s['y'] + (k if s['h'] else 0)) * 10 + (s['x'] + (0 if s['h'] else k)) for k in range(s['l'])]

    sh0 = [0] * 100   # my shots on fleet 1
    for c in cells(f1[0])[:2]: sh0[c] = 2
    for c in (cells(f1[1])[0], cells(f1[1])[1]): sh0[c] = 2
    for c in (30, 41, 52, 3, 93, 65, 72): sh0[c] = 1
    sh1 = [0] * 100   # rival's shots on fleet 0
    for c in cells(f0[0])[:3]: sh1[c] = 2
    for c in cells(f0[4]): sh1[c] = 2          # destroyer sunk
    for c in (0, 70, 53, 95, 29): sh1[c] = 1
    open_state(p, 'seabattle', {'p': 2, 't': 0, 'f': [f0, f1], 'sh': [sh0, sh1]}, wait=1.3)
    shot(p, '06-seabattle.png')
    p.drain_logs()

    # 07 — Mancala: mid-game stone distribution
    open_state(p, 'mancala', {'b': [0, 2, 3, 4, 5, 2, 12, 1, 2, 3, 2, 4, 4, 4], 't': 0}, wait=1.3)
    shot(p, '07-mancala.png')
    p.drain_logs()

    # 08 — Basketball: aiming at the hoop with a score on the board
    open_state(p, 'basketball', {'s': [6, 3], 't': 0, 'left': 33.5, 'k': [2, 1], 'dn': [False, False]}, wait=1.1)
    g = json.loads(p.eval('JSON.stringify(__bb.geom())'))
    sol = json.loads(p.eval("""(function(){
      const g=__bb.geom(); const sp=__bb.spotOf(2);
      for(let a=40;a<=82;a+=0.5){ const rad=a*Math.PI/180; for(let pw=0.4;pw<=1.001;pw+=0.005){ const v=pw*170; const r=__bb.simShot(sp.x,g.START_Y,Math.cos(rad)*v,-Math.sin(rad)*v); if(r.made && r.swish){ return JSON.stringify({a:a,pw:pw}); } } }
      return 'null';
    })()"""))
    sc = g['sc']; L = 40 * sol['pw']; rad = sol['a'] * math.pi / 180
    r = p.rect('#stage')
    sx = r['x'] + r['w'] * 0.34; sy = r['y'] + r['h'] * 0.62
    ex = sx + math.cos(rad) * L * sc; ey = sy - math.sin(rad) * L * sc
    drag(p, sx, sy, ex, ey, steps=12, hold=0.25)
    shot(p, '08-basketball.png')
    p._mouse('mouseReleased', ex, ey)
    p.drain_logs()

    # 09 — Link Play: share sheet after a round ends
    p.goto(BASE + 'index.html', 0.6)
    env = {'v': 1, 'g': 'basketball', 'n': ['Amina', 'Brian'], 's': {'s': [9, 6], 't': 0, 'left': 0.7, 'k': [2, 1], 'dn': [False, False]}}
    tok = token(p, env)
    p.goto(BASE + 'game.html?g=basketball&m=%s' % tok, 1.0)
    t0 = time.time(); ok = False
    while time.time() - t0 < 10:
        if p.eval('!document.querySelector("#shareOv").hidden'):
            ok = True; break
        time.sleep(0.25)
    print('  share overlay:', ok)
    time.sleep(0.4)
    shot(p, '09-link-play.png')
    p.drain_logs()

    # 10 — Pass & Play: pass-the-phone screen
    p.goto(BASE + 'index.html', 0.6)
    tok = token(p, {'s': [9, 3], 't': 0, 'left': 0.7, 'k': [2, 1], 'dn': [False, False]})
    p.goto(BASE + 'game.html?g=basketball&play=pass&p1=Amina&p2=Brian&seed=3&state=%s' % tok, 1.0)
    t0 = time.time(); ok = False
    while time.time() - t0 < 10:
        if p.eval('!document.querySelector("#passOv").hidden'):
            ok = True; break
        time.sleep(0.25)
    print('  pass overlay:', ok)
    time.sleep(0.4)
    shot(p, '10-pass-play.png')
    p.drain_logs()


if __name__ == '__main__':
    main()
