// Static-host demo backend for Umoja Basketball App (GitHub Pages build).
// Emulates the demo API endpoints in the browser so the pre-rendered pages stay
// interactive; sign-in, virtual coins and squads are kept in this browser only.
(function () {
  "use strict";
  var STORE_KEY = "umoja_pages_demo_v1";
  var DEMO_CODE = "246810";
  var START_BALANCE = 1000;

  function load() {
    var state = null;
    try { state = JSON.parse(localStorage.getItem(STORE_KEY) || "null"); } catch (e) {}
    if (!state || typeof state !== "object") state = {};
    if (typeof state.balance !== "number") state.balance = START_BALANCE;
    if (!Array.isArray(state.bets)) state.bets = [];
    if (!state.teams || typeof state.teams !== "object") state.teams = {};
    return state;
  }
  function save(state) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
  }
  function reply(status, body) {
    return new Response(JSON.stringify(body), {
      status: status,
      headers: { "Content-Type": "application/json" }
    });
  }
  function header(headers, name) {
    if (!headers) return "";
    if (typeof headers.get === "function") return headers.get(name) || "";
    for (var key in headers) {
      if (Object.prototype.hasOwnProperty.call(headers, key) && key.toLowerCase() === name) {
        return headers[key];
      }
    }
    return "";
  }
  function signedIn(headers) {
    return /^Bearer\s+\S+/.test(header(headers, "authorization") || "");
  }

  var realFetch = window.fetch ? window.fetch.bind(window) : null;
  if (!realFetch) return;

  window.fetch = function (input, init) {
    var url = typeof input === "string" ? input : (input && input.url) || "";
    var marker = "/api/v1/";
    var at = url.indexOf(marker);
    if (at === -1) return realFetch(input, init);

    init = init || {};
    var path = url.slice(at + marker.length - 1).split("?")[0];
    var method = (init.method || (input && input.method) || "GET").toUpperCase();
    var headers = init.headers || (input && input.headers);
    var body = {};
    if (typeof init.body === "string") {
      try { body = JSON.parse(init.body) || {}; } catch (e) { body = {}; }
    }
    var state = load();

    if (method === "POST" && path === "/auth/otp/request") {
      state.pendingPhone = String(body.phone || "");
      state.pendingCode = DEMO_CODE;
      save(state);
      return Promise.resolve(reply(200, {
        message: "otp_sent", phone: state.pendingPhone, dev_code: DEMO_CODE
      }));
    }

    if (method === "POST" && path === "/auth/otp/verify") {
      if (!state.pendingCode || String(body.code || "").trim() !== state.pendingCode) {
        return Promise.resolve(reply(401, { detail: "Invalid or expired code" }));
      }
      state.pendingCode = null;
      state.phone = String(body.phone || state.pendingPhone || "");
      save(state);
      return Promise.resolve(reply(200, {
        token: "pages-demo-token",
        user: { id: "pages-demo-fan", phone: state.phone, role: "fan" }
      }));
    }

    if (path.indexOf("/me") !== 0) {
      return Promise.resolve(reply(404, { detail: "Not part of the demo API" }));
    }
    if (!signedIn(headers)) {
      return Promise.resolve(reply(401, { detail: "Not authenticated" }));
    }

    if (method === "GET" && path === "/me") {
      return Promise.resolve(reply(200, {
        id: "pages-demo-fan",
        phone: state.phone || "+254700000000",
        display_name: null,
        role: "fan",
        total_points: 0
      }));
    }

    if (method === "GET" && path === "/me/picks") {
      return Promise.resolve(reply(200, []));
    }

    if (method === "GET" && path === "/me/predictor") {
      return Promise.resolve(reply(200, { balance: state.balance, bets: state.bets }));
    }

    if (method === "POST" && path === "/me/predictor/bets") {
      var stake = parseInt(body.stake, 10);
      if (!body.market || !body.selection) {
        return Promise.resolve(reply(400, { detail: "Pick a market first." }));
      }
      if (!stake || stake < 1 || stake > 1000) {
        return Promise.resolve(reply(400, { detail: "Stake must be 1\u20131000 virtual coins." }));
      }
      if (state.balance < stake) {
        return Promise.resolve(reply(400, { detail: "Not enough virtual coins." }));
      }
      state.balance -= stake;
      var bet = {
        id: "demo-" + Date.now(),
        game_id: body.game_id,
        market: body.market,
        selection: body.selection,
        stake: stake,
        status: "open"
      };
      state.bets.unshift(bet);
      save(state);
      return Promise.resolve(reply(200, { balance: state.balance, bet: bet }));
    }

    var teamMatch = path.match(/^\/me\/fantasy\/contests\/([^/]+)\/team$/);
    if (method === "PUT" && teamMatch) {
      var name = String(body.name || "").trim();
      if (name.length < 2) {
        return Promise.resolve(reply(400, { detail: "Give your squad a name (2+ characters)." }));
      }
      if (!Array.isArray(body.roster_entry_ids) || !body.roster_entry_ids.length) {
        return Promise.resolve(reply(400, { detail: "Pick players first." }));
      }
      var team = { id: "demo-team-" + teamMatch[1], name: name, points: 0 };
      state.teams[teamMatch[1]] = team;
      save(state);
      return Promise.resolve(reply(200, {
        team: { id: team.id, name: team.name, points: team.points }
      }));
    }

    return Promise.resolve(reply(404, { detail: "Not part of the demo API" }));
  };
})();
