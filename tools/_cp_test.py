import time, math
from cdp import Page
p = Page(390, 844)
p.goto('http://127.0.0.1:8123/game.html?g=cuppong&play=ai&seed=7', 1.2)
r = p.rect('.stage'); W=r['w']; H=r['h']
def P(x,y):
    t=y/100; s=(0.54+0.40*t)*W/100
    return (r['x'] + W/2 + x*s, r['y'] + H*0.035 + H*0.965*(t**1.38))
def flick(tx,ty,boost=1.0):
    dx,dy=tx-0,ty-90; L=math.hypot(dx,dy); ux,uy=dx/L,dy/L
    a=P(0,90); pr=P(0+ux*10, 90+uy*10)
    d=math.hypot(pr[0]-a[0],pr[1]-a[1]); sux=(pr[0]-a[0])/d; suy=(pr[1]-a[1])/d
    pw=min(1,(L*1.55+5)/150); sd=pw*0.38*H*boost
    p._mouse('mousePressed', a[0], a[1])
    for i in range(1,11): p._mouse('mouseMoved', a[0]+sux*sd*i/10, a[1]+suy*sd*i/10, button='left'); time.sleep(0.012)
    p._mouse('mouseReleased', a[0]+sux*sd, a[1]+suy*sd)
st = lambda: p.eval('JSON.stringify({s:document.querySelector("#status").textContent, sc:__cp.st.cm.map(x=>x.toString(2).split("1").length-1), t:__cp.st.t, ph:__cp.phase})')
if __name__ == '__main__':
    flick(5.75,53,1.06)
    time.sleep(0.65); print('0.65s', st()); p.shot('/tmp/cp_sink.png')
    time.sleep(0.7); print('1.35s', st())
    flick(0,20)
    time.sleep(1.1); print('after flick2', st())
    time.sleep(5.5); print('after ai turn', st()); p.shot('/tmp/cp_afterai.png')
    print(p.drain_logs())
