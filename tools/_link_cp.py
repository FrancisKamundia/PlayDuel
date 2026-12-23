import time, math
from cdp import Page
from linktest import start_link, share_link, open_link
p = Page(390, 844)
start_link(p, 'cuppong')
print('mode:', p.eval('document.querySelector("#gmode").textContent'), '| names:', p.eval('document.querySelector("#nm0").textContent + "/" + document.querySelector("#nm1").textContent'))
r = p.rect('.stage'); W=r['w']; H=r['h']
def P(x,y):
    t=y/100; s=(0.54+0.40*t)*W/100
    return (r['x'] + W/2 + x*s, r['y'] + H*0.035 + H*0.965*(t**1.38))
def flick(tx,ty):
    a=P(0,90); pr=P(tx*0.1, 90+(ty-90)*0.1)
    d=math.hypot(pr[0]-a[0],pr[1]-a[1]); sux=(pr[0]-a[0])/d; suy=(pr[1]-a[1])/d
    pw=min(1,(math.hypot(tx,ty-90)*1.55+5)/150); sd=pw*0.38*H
    p._mouse('mousePressed', a[0], a[1])
    for i in range(1,9): p._mouse('mouseMoved', a[0]+sux*sd*i/8, a[1]+suy*sd*i/8, button='left'); time.sleep(0.012)
    p._mouse('mouseReleased', a[0]+sux*sd, a[1]+suy*sd)
def wait_aim(t=5):
    t0=time.time()
    while time.time()-t0<t:
        if p.eval('__cp.phase')=='aim' or p.eval('!document.querySelector("#shareOv").hidden'): return
        time.sleep(0.1)
flick(-40, 60); wait_aim()
flick(-40, 60)
url = share_link(p, 7)
print('share overlay shown:', bool(url), '| len', len(url) if url else 0)
if url:
    p.shot('/tmp/cp_share.png')
    p.tap_sel('#shareDoneBtn'); time.sleep(0.3)
    print('await overlay:', p.eval('!document.querySelector("#awaitOv").hidden'), '|', p.eval('document.querySelector("#awaitTitle").textContent'))
    p.shot('/tmp/cp_await.png')
    open_link(p, url)
    time.sleep(0.5)
    print('receiver mode:', p.eval('document.querySelector("#gmode").textContent'), '| names:', p.eval('document.querySelector("#nm0").textContent + "/" + document.querySelector("#nm1").textContent'), '| active t:', p.eval('__cp.st.t'), '| status:', p.eval('document.querySelector("#status").textContent'))
    print('logs', p.drain_logs())
