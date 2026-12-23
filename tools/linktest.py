"""Reusable link-mode check for a game: plays one turn, grabs share link, opens it as the rival."""
import time
import urllib.parse
from cdp import Page

BASE = 'http://127.0.0.1:8123/'


def start_link(p, gid, you='Amina', rival='Brian'):
    p.goto(BASE + 'game.html?g=' + gid, 1.0)
    p.eval('document.querySelector("#yourName").value=%r; document.querySelector("#rivalName").value=%r;' % (you, rival))
    p.tap_sel('#optLink')
    time.sleep(0.6)


def share_link(p, timeout=8.0):
    """Wait for the share overlay and return the generated URL (or None)."""
    t0 = time.time()
    while time.time() - t0 < timeout:
        if p.eval('!document.querySelector("#shareOv").hidden'):
            return p.eval('document.querySelector("#shareLink").textContent')
        time.sleep(0.15)
    return None


def open_link(p, url, wait=1.0):
    q = urllib.parse.parse_qs(urllib.parse.urlparse(url).query)
    target = q.get('g', [''])[0]
    token = q.get('m', [''])[0]
    url2 = BASE + 'game.html?g=' + target + '&m=' + urllib.parse.quote(token)
    p.goto(url2, wait)
    return url2
