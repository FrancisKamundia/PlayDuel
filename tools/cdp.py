#!/usr/bin/env python3
"""Minimal Chrome DevTools Protocol driver for PlayDuel QA + store screenshots.

Usage: from cdp import Page;  p = Page(390, 844); p.goto(url); p.shot('/tmp/x.png')
Requires: pip-installed `websocket-client` (present on this machine) and Google Chrome.
"""
import base64
import json
import os
import subprocess
import time
import urllib.request

import websocket

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PORT = 9333


def launch():
    try:
        urllib.request.urlopen("http://127.0.0.1:%d/json/version" % PORT, timeout=1)
        return
    except Exception:
        pass
    subprocess.Popen(
        [CHROME, "--headless=new", "--disable-gpu", "--remote-debugging-port=%d" % PORT,
         "--user-data-dir=/tmp/pd-cdp-profile", "--no-first-run", "--no-default-browser-check",
         "--hide-scrollbars", "--mute-audio", "about:blank"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(60):
        try:
            urllib.request.urlopen("http://127.0.0.1:%d/json/version" % PORT, timeout=1)
            return
        except Exception:
            time.sleep(0.2)
    raise RuntimeError("Chrome did not start")


class Page:
    def __init__(self, w=390, h=844, dsf=2, mobile=True):
        launch()
        tabs = json.load(urllib.request.urlopen("http://127.0.0.1:%d/json" % PORT))
        pages = [t for t in tabs if t.get("type") == "page"]
        self.ws = websocket.create_connection(pages[0]["webSocketDebuggerUrl"], max_size=80 * 1024 * 1024, timeout=60)
        self.id = 0
        self.logs = []
        self.call("Page.enable")
        self.call("Runtime.enable")
        self.call("Log.enable")
        self.set_viewport(w, h, dsf, mobile)

    def set_viewport(self, w, h, dsf=2, mobile=True):
        self.w, self.h, self.dsf = w, h, dsf
        self.call("Emulation.setDeviceMetricsOverride", {"width": w, "height": h, "deviceScaleFactor": dsf, "mobile": mobile})
        self.call("Emulation.setTouchEmulationEnabled", {"enabled": mobile, "maxTouchPoints": 5})

    def call(self, method, params=None):
        self.id += 1
        self.ws.send(json.dumps({"id": self.id, "method": method, "params": params or {}}))
        while True:
            msg = json.loads(self.ws.recv())
            if msg.get("id") == self.id:
                if "error" in msg:
                    raise RuntimeError("%s: %s" % (method, msg["error"]))
                return msg.get("result", {})
            self._event(msg)

    def _event(self, msg):
        m = msg.get("method")
        if m == "Runtime.consoleAPICalled":
            args = " ".join(str(a.get("value", a.get("description", ""))) for a in msg["params"]["args"])
            self.logs.append("[console.%s] %s" % (msg["params"]["type"], args))
        elif m == "Runtime.exceptionThrown":
            d = msg["params"]["exceptionDetails"]
            self.logs.append("[exception] %s %s" % (d.get("text"), d.get("exception", {}).get("description", "")))
        elif m == "Log.entryAdded":
            e = msg["params"]["entry"]
            if e.get("level") in ("error", "warning"):
                self.logs.append("[log.%s] %s %s" % (e.get("level"), e.get("text"), e.get("url", "")))

    def goto(self, url, wait=0.8):
        self.call("Page.navigate", {"url": url})
        time.sleep(wait)
        return self

    def reload(self, wait=0.8):
        self.call("Page.reload", {"ignoreCache": True})
        time.sleep(wait)
        return self

    def eval(self, expr, await_promise=False):
        r = self.call("Runtime.evaluate", {"expression": expr, "returnByValue": True,
                                           "awaitPromise": await_promise, "userGesture": True})
        if "exceptionDetails" in r:
            raise RuntimeError("eval error: " + json.dumps(r["exceptionDetails"])[:600])
        return r.get("result", {}).get("value")

    def shot(self, path):
        r = self.call("Page.captureScreenshot", {"format": "png"})
        with open(path, "wb") as f:
            f.write(base64.b64decode(r["data"]))
        return path

    def _mouse(self, typ, x, y, **kw):
        p = {"type": typ, "x": x, "y": y, "button": "left", "clickCount": 1}
        p.update(kw)
        self.call("Input.dispatchMouseEvent", p)

    def swipe(self, x1, y1, x2, y2, steps=14, hold=0.0, dur=0.22):
        self._mouse("mousePressed", x1, y1)
        time.sleep(hold)
        for i in range(1, steps + 1):
            t = i / steps
            self._mouse("mouseMoved", x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, button="left")
            time.sleep(dur / steps)
        time.sleep(0.04)
        self._mouse("mouseReleased", x2, y2)

    def tap(self, x, y):
        self._mouse("mousePressed", x, y)
        time.sleep(0.06)
        self._mouse("mouseReleased", x, y)

    def move(self, x, y):
        self._mouse("mouseMoved", x, y, button="none")

    def rect(self, selector):
        return self.eval("(function(){var e=document.querySelector(%r); if(!e) return null; var r=e.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height};})()" % selector)

    def tap_sel(self, selector, dx=0.5, dy=0.5):
        r = self.rect(selector)
        if not r:
            raise RuntimeError("no element " + selector)
        self.tap(r["x"] + r["w"] * dx, r["y"] + r["h"] * dy)

    def drain_logs(self):
        out = list(self.logs)
        self.logs = []
        return out
