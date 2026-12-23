import json, time, sys
from cdp import Page

p = Page(390, 844)
p.goto('http://127.0.0.1:8123/game.html?g=darts&play=ai&seed=5', 1.3)
r = p.rect('.stage')
cx = r['x'] + r['w'] / 2
cy = r['y'] + r['h'] * 0.42
R = min(r['w'] * 0.355, r['h'] * 0.30)
print('stage', r, 'R', round(R, 1))
tx, ty = cx, cy - 0.605 * R


def st():
    return p.eval('JSON.stringify({s:__da.st.s,t:__da.st.t,d:__da.st.d,r:__da.st.r,ph:__da.phase})')


print('start', st(), 'scoreAt T20:', p.eval('JSON.stringify(__da.scoreAt(0,-0.605))'))
p.move(tx, ty)
time.sleep(0.1)
p.tap(tx, ty)
time.sleep(0.35)
p.shot('/tmp/da_fly.png')
time.sleep(0.6)
print('after dart1', st())
p.shot('/tmp/da_1.png')
p.tap(tx, ty); time.sleep(0.9)
p.tap(tx, ty); time.sleep(0.9)
print('after human turn', st())
time.sleep(1.2)
p.shot('/tmp/da_ai.png')
time.sleep(5.0)
print('after ai', st())
p.shot('/tmp/da_2.png')
print('logs', p.drain_logs())
