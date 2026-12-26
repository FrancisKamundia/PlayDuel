(function () {
  var TOKEN_KEY = "courtside_token";

  function getToken() {
    try { return localStorage.getItem(TOKEN_KEY); } catch (e) { return null; }
  }
  function setToken(token) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch (e) {}
  }
  function setMsg(el, text, ok) {
    if (!el) return;
    el.textContent = text || "";
    el.classList.remove("ok", "err");
    if (text && ok !== undefined) el.classList.add(ok ? "ok" : "err");
  }
  function errorText(data, fallback) {
    var detail = data && data.detail;
    if (Array.isArray(detail)) return fallback;
    return detail || fallback;
  }
  function api(path, options) {
    options = options || {};
    var headers = options.headers || {};
    if (options.body) headers["Content-Type"] = "application/json";
    var token = getToken();
    if (token) headers["Authorization"] = "Bearer " + token;
    options.headers = headers;
    return fetch(path, options)
      .then(function (res) {
        return res.json().catch(function () { return null; }).then(function (data) {
          return { ok: res.ok, status: res.status, data: data };
        });
      })
      .catch(function () {
        return { ok: false, status: 0, data: null };
      });
  }

  // Countdown chips (tip-off in the future)
  document.querySelectorAll("[data-countdown]").forEach(function (el) {
    var target = Date.parse(el.getAttribute("data-countdown"));
    if (isNaN(target)) return;
    function tick() {
      var diff = target - Date.now();
      if (diff <= 0) {
        el.textContent = "Tips off soon";
        return;
      }
      var days = Math.floor(diff / 86400000);
      var hours = Math.floor((diff % 86400000) / 3600000);
      var mins = Math.floor((diff % 3600000) / 60000);
      el.textContent = days > 0 ? days + "d " + hours + "h" : hours + "h " + mins + "m";
      setTimeout(tick, 30000);
    }
    tick();
  });

  // Pick selection (visual only for the free pick'em markets)
  document.querySelectorAll(".pick-group").forEach(function (group) {
    group.querySelectorAll("button.pick").forEach(function (btn) {
      btn.addEventListener("click", function () {
        group.querySelectorAll("button.pick").forEach(function (b) {
          b.classList.remove("selected");
        });
        btn.classList.add("selected");
      });
    });
  });

  // ------------------------------------------------------------- profile ----
  var authCard = document.getElementById("auth-card");
  var sendBtn = document.getElementById("send-code");
  var verifyBtn = document.getElementById("verify-code");
  var codeStep = document.getElementById("code-step");
  var authMsg = document.getElementById("auth-msg");
  var signOut = document.getElementById("sign-out");
  var phone = "+254";

  function showSignedIn() {
    if (authCard) authCard.hidden = true;
    if (signOut) signOut.hidden = false;
  }
  function showSignedOut() {
    if (authCard) authCard.hidden = false;
    if (signOut) signOut.hidden = true;
    ["me-points", "me-picks", "me-balance"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.textContent = "\u2014";
    });
  }

  function loadMe() {
    if (!getToken()) {
      if (document.getElementById("me-points")) showSignedOut();
      return;
    }
    api("/api/v1/me").then(function (res) {
      if (!res.ok) { setToken(null); showSignedOut(); return; }
      var points = document.getElementById("me-points");
      if (points) {
        points.textContent = res.data.total_points || 0;
        showSignedIn();
      }
    });
    api("/api/v1/me/picks").then(function (res) {
      var picks = document.getElementById("me-picks");
      if (picks && res.ok) picks.textContent = (res.data || []).length;
    });
    api("/api/v1/me/predictor").then(function (res) {
      var balance = document.getElementById("me-balance");
      if (balance && res.ok) balance.textContent = res.data.balance;
    });
  }

  if (sendBtn) {
    sendBtn.addEventListener("click", function () {
      var raw = (document.getElementById("phone").value || "").replace(/\D/g, "");
      if (raw.length < 9) { setMsg(authMsg, "Enter a valid phone number.", false); return; }
      var digits = raw.replace(/^254/, "").replace(/^0/, "");
      phone = "+254" + digits;
      sendBtn.disabled = true;
      api("/api/v1/auth/otp/request", { method: "POST", body: JSON.stringify({ phone: phone }) })
        .then(function (res) {
          sendBtn.disabled = false;
          if (!res.ok) { setMsg(authMsg, "Could not send code.", false); return; }
          codeStep.hidden = false;
          if (res.data && res.data.dev_code) {
            document.getElementById("otp-code").value = res.data.dev_code;
            setMsg(authMsg, "Demo code " + res.data.dev_code + " filled in.", true);
          } else {
            setMsg(authMsg, "Code sent.", true);
          }
        });
    });
  }
  if (verifyBtn) {
    verifyBtn.addEventListener("click", function () {
      var code = (document.getElementById("otp-code").value || "").trim();
      api("/api/v1/auth/otp/verify", { method: "POST", body: JSON.stringify({ phone: phone, code: code }) })
        .then(function (res) {
          if (!res.ok) { setMsg(authMsg, "Invalid or expired code.", false); return; }
          setToken(res.data.token);
          setMsg(authMsg, "Signed in.", true);
          loadMe();
        });
    });
  }
  if (signOut) {
    signOut.addEventListener("click", function (e) {
      e.preventDefault();
      setToken(null);
      window.location.reload();
    });
  }
  if (document.getElementById("me-points")) loadMe();

  // ----------------------------------------------------------- predictor ----
  var predictor = document.getElementById("predictor");
  if (predictor) {
    var gameId = predictor.getAttribute("data-predictor-game");
    var bet = { market: null, selection: null };
    var balanceEl = document.getElementById("predictor-balance");
    var betMsg = document.getElementById("predictor-msg");
    var placeBtn = document.getElementById("place-bet");

    predictor.querySelectorAll("[data-bet-market]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        bet.market = btn.getAttribute("data-bet-market");
        bet.selection = btn.getAttribute("data-bet-selection");
        setMsg(betMsg, "", undefined);
      });
    });

    function refreshBalance() {
      if (!getToken()) { if (balanceEl) balanceEl.textContent = "\u2014"; return; }
      api("/api/v1/me/predictor").then(function (res) {
        if (res.ok && balanceEl) balanceEl.textContent = res.data.balance;
      });
    }
    refreshBalance();

    if (placeBtn) {
      placeBtn.addEventListener("click", function () {
        if (!getToken()) { setMsg(betMsg, "Sign in on the Profile tab to place free bets.", false); return; }
        if (!bet.market) { setMsg(betMsg, "Pick a market first.", false); return; }
        var stake = parseInt(document.getElementById("predictor-stake").value, 10);
        if (!stake || stake < 1 || stake > 1000) { setMsg(betMsg, "Stake must be 1\u20131000 coins.", false); return; }
        placeBtn.disabled = true;
        api("/api/v1/me/predictor/bets", {
          method: "POST",
          body: JSON.stringify({ game_id: gameId, market: bet.market, selection: bet.selection, stake: stake })
        }).then(function (res) {
          placeBtn.disabled = false;
          if (!res.ok) {
            setMsg(betMsg, errorText(res.data, "Bet could not be placed."), false);
            return;
          }
          if (balanceEl) balanceEl.textContent = res.data.balance;
          setMsg(betMsg, "Bet placed \u2014 balance " + res.data.balance + " coins.", true);
          predictor.querySelectorAll('[data-bet-market="' + bet.market + '"]').forEach(function (b) {
            b.disabled = true;
          });
          bet.market = null;
          bet.selection = null;
        });
      });
    }
  }

  // ------------------------------------------------------------- fantasy ----
  var builder = document.getElementById("fantasy-builder");
  if (builder) {
    var contestId = builder.getAttribute("data-fantasy-contest");
    var squadSize = parseInt(builder.getAttribute("data-squad-size"), 10);
    var budget = parseFloat(builder.getAttribute("data-budget"));
    var maxPerTeam = parseInt(builder.getAttribute("data-max-per-team"), 10);
    var open = builder.getAttribute("data-phase") === "open";
    var selected = [];
    var captainId = null;

    var listEl = document.getElementById("squad-list");
    var emptyEl = document.getElementById("squad-empty");
    var counterEl = document.getElementById("squad-counter");
    var spentEl = document.getElementById("squad-spent");
    var captainEl = document.getElementById("squad-captain");
    var squadMsg = document.getElementById("squad-msg");
    var saveBtn = document.getElementById("save-squad");

    function spentTotal() {
      return selected.reduce(function (sum, p) { return sum + p.price; }, 0);
    }
    function teamCount(team) {
      return selected.filter(function (p) { return p.team === team; }).length;
    }
    function syncRows() {
      document.querySelectorAll(".player-row").forEach(function (row) {
        var player = row._player;
        var on = player && selected.some(function (p) { return p.id === player.id; });
        row.classList.toggle("selected", !!on);
      });
    }
    function render() {
      listEl.innerHTML = "";
      if (!selected.length && emptyEl) {
        listEl.appendChild(emptyEl);
      }
      selected.forEach(function (p) {
        var row = document.createElement("div");
        row.className = "squad-item";

        var main = document.createElement("div");
        main.className = "si-main";
        var name = document.createElement("strong");
        name.textContent = p.name;
        var meta = document.createElement("small");
        meta.textContent = (p.teamName || p.team) + " \u00b7 #" + p.jersey + " \u00b7 " + p.price.toFixed(1);
        main.appendChild(name);
        main.appendChild(meta);

        var cap = document.createElement("button");
        cap.type = "button";
        cap.className = "si-captain" + (captainId === p.id ? " on" : "");
        cap.textContent = "C";
        cap.title = "Captain (scores double)";
        cap.addEventListener("click", function () {
          captainId = captainId === p.id ? null : p.id;
          render();
        });

        var remove = document.createElement("button");
        remove.type = "button";
        remove.className = "si-remove";
        remove.textContent = "\u00d7";
        remove.title = "Remove";
        remove.addEventListener("click", function () {
          selected = selected.filter(function (x) { return x.id !== p.id; });
          if (captainId === p.id) captainId = null;
          syncRows();
          render();
        });

        row.appendChild(main);
        row.appendChild(cap);
        row.appendChild(remove);
        listEl.appendChild(row);
      });

      counterEl.textContent = selected.length + "/" + squadSize;
      spentEl.textContent = spentTotal().toFixed(1);
      var capName = "";
      if (captainId) {
        var capPick = selected.filter(function (p) { return p.id === captainId; })[0];
        capName = capPick ? capPick.name : "";
      }
      captainEl.textContent = capName || "\u2014";
      saveBtn.disabled = !open || selected.length !== squadSize;
    }

    document.querySelectorAll(".player-row").forEach(function (row) {
      var player = {
        id: row.getAttribute("data-player-id"),
        name: row.getAttribute("data-player-name"),
        team: row.getAttribute("data-player-team"),
        teamName: row.getAttribute("data-player-team-name"),
        price: parseFloat(row.getAttribute("data-player-price")),
        jersey: row.getAttribute("data-player-jersey")
      };
      row._player = player;
      row.addEventListener("click", function () {
        if (row.disabled) return;
        var exists = selected.some(function (p) { return p.id === player.id; });
        if (exists) {
          selected = selected.filter(function (p) { return p.id !== player.id; });
          if (captainId === player.id) captainId = null;
          setMsg(squadMsg, "", undefined);
        } else {
          if (selected.length >= squadSize) {
            setMsg(squadMsg, "Squad is full \u2014 remove a player first.", false);
            return;
          }
          if (teamCount(player.team) >= maxPerTeam) {
            setMsg(squadMsg, "Max " + maxPerTeam + " players from " + player.team + ".", false);
            return;
          }
          if (spentTotal() + player.price > budget + 1e-9) {
            setMsg(squadMsg, "Over budget \u2014 remove someone or pick a cheaper player.", false);
            return;
          }
          selected.push(player);
          setMsg(squadMsg, "", undefined);
        }
        syncRows();
        render();
      });
    });

    if (saveBtn) {
      saveBtn.addEventListener("click", function () {
        if (!getToken()) { setMsg(squadMsg, "Sign in on the Profile tab to save your squad.", false); return; }
        var name = (document.getElementById("team-name").value || "").trim();
        if (name.length < 2) { setMsg(squadMsg, "Give your squad a name (2+ characters).", false); return; }
        if (selected.length !== squadSize) { setMsg(squadMsg, "Pick exactly " + squadSize + " players.", false); return; }
        saveBtn.disabled = true;
        api("/api/v1/me/fantasy/contests/" + contestId + "/team", {
          method: "PUT",
          body: JSON.stringify({
            name: name,
            roster_entry_ids: selected.map(function (p) { return p.id; }),
            captain_entry_id: captainId || selected[0].id
          })
        }).then(function (res) {
          saveBtn.disabled = false;
          if (!res.ok) {
            setMsg(squadMsg, errorText(res.data, "Could not save squad."), false);
            return;
          }
          setMsg(squadMsg, "Squad saved \u2014 " + res.data.team.points + " pts so far.", true);
        });
      });
    }

    render();
  }

  // Register the service worker (enables install + offline shell).
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }

  // Add-to-home-screen / install prompt.
  var deferredPrompt = null;
  var installBtn = document.getElementById("install-app");
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredPrompt = e;
    if (installBtn) installBtn.hidden = false;
  });
  if (installBtn) {
    installBtn.addEventListener("click", function () {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      deferredPrompt.userChoice.finally(function () {
        deferredPrompt = null;
        installBtn.hidden = true;
      });
    });
  }
  window.addEventListener("appinstalled", function () {
    if (installBtn) installBtn.hidden = true;
  });
})();
