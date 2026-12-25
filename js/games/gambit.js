/* PlayDuel — Gambit: full-rules chess on a hand-drawn board. Tap a piece, then a highlighted square. Versus the computer or a friend. */
(function () {
  'use strict';
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const VAL = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };
  const KNJ = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  const RD = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const BD = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const FILES = 'abcdefgh';

  const sqName = i => FILES[i % 8] + (8 - ((i / 8) | 0));
  const sqIdx = s => (8 - +s[1]) * 8 + FILES.indexOf(s[0]);
  const isW = c => c >= 'A' && c <= 'Z';

  /* ---------- position ---------- */
  function parseFen(fen) {
    const p = String(fen).trim().split(/\s+/);
    const b = new Array(64).fill('.');
    let i = 0;
    for (const ch of p[0]) {
      if (ch === '/') continue;
      if (ch >= '1' && ch <= '8') { i += +ch; continue; }
      if (i < 64) b[i] = ch;
      i++;
    }
    return {
      b: b, side: p[1] === 'b' ? 'b' : 'w', cast: p[2] && p[2] !== '-' ? p[2] : '',
      ep: p[3] && p[3] !== '-' ? sqIdx(p[3]) : -1, half: +(p[4] || 0), full: +(p[5] || 1)
    };
  }
  function toFen(pos) {
    let s = '';
    for (let r = 0; r < 8; r++) {
      let e = 0;
      for (let f = 0; f < 8; f++) {
        const c = pos.b[r * 8 + f];
        if (c === '.') { e++; continue; }
        if (e) { s += e; e = 0; }
        s += c;
      }
      if (e) s += e;
      if (r < 7) s += '/';
    }
    return s + ' ' + pos.side + ' ' + (pos.cast || '-') + ' ' + (pos.ep >= 0 ? sqName(pos.ep) : '-') + ' ' + pos.half + ' ' + pos.full;
  }
  function validFen(f) {
    if (typeof f !== 'string' || f.length > 140) return false;
    const p = f.trim().split(/\s+/);
    if (p.length !== 6) return false;
    if (!/^[rnbqkpRNBQKP1-8\/]+$/.test(p[0])) return false;
    const rows = p[0].split('/');
    if (rows.length !== 8) return false;
    for (const row of rows) { let n = 0; for (const ch of row) n += ch >= '1' && ch <= '8' ? +ch : 1; if (n !== 8) return false; }
    if (p[1] !== 'w' && p[1] !== 'b') return false;
    if (!/^(K?Q?k?q?|-)$/.test(p[2]) && !/^(KQ?k?q?)$/.test(p[2])) return false;
    if (!/^([a-h][36]|-)$/.test(p[3])) return false;
    if (!/^\d{1,3}$/.test(p[4]) || !/^\d{1,4}$/.test(p[5])) return false;
    const pos = parseFen(f);
    let k = 0, K = 0, n = 0;
    for (const c of pos.b) { if (c === '.') continue; n++; if (c === 'k') k++; if (c === 'K') K++; }
    return n <= 32 && k === 1 && K === 1;
  }
  function findKing(pos, side) {
    const k = side === 'w' ? 'K' : 'k';
    for (let i = 0; i < 64; i++) if (pos.b[i] === k) return i;
    return -1;
  }
  function isAttacked(pos, sq, by) {
    if (sq < 0) return false;
    const b = pos.b, f = sq % 8, r = (sq / 8) | 0;
    // pawns
    const pr = r + (by === 'w' ? 1 : -1);
    if (pr >= 0 && pr < 8) {
      for (const df of [-1, 1]) {
        const ff = f + df;
        if (ff < 0 || ff > 7) continue;
        if (b[pr * 8 + ff] === (by === 'w' ? 'P' : 'p')) return true;
      }
    }
    // knights
    for (const d of KNJ) {
      const ff = f + d[0], rr = r + d[1];
      if (ff < 0 || ff > 7 || rr < 0 || rr > 7) continue;
      if (b[rr * 8 + ff] === (by === 'w' ? 'N' : 'n')) return true;
    }
    // king
    for (let df = -1; df <= 1; df++) {
      for (let dr = -1; dr <= 1; dr++) {
        if (!df && !dr) continue;
        const ff = f + df, rr = r + dr;
        if (ff < 0 || ff > 7 || rr < 0 || rr > 7) continue;
        if (b[rr * 8 + ff] === (by === 'w' ? 'K' : 'k')) return true;
      }
    }
    // sliders
    for (const d of RD) {
      let ff = f + d[0], rr = r + d[1];
      while (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) {
        const c = b[rr * 8 + ff];
        if (c !== '.') {
          if (isW(c) === (by === 'w') && (c === 'R' || c === 'Q' || c === 'r' || c === 'q')) return true;
          break;
        }
        ff += d[0]; rr += d[1];
      }
    }
    for (const d of BD) {
      let ff = f + d[0], rr = r + d[1];
      while (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) {
        const c = b[rr * 8 + ff];
        if (c !== '.') {
          if (isW(c) === (by === 'w') && (c === 'B' || c === 'Q' || c === 'b' || c === 'q')) return true;
          break;
        }
        ff += d[0]; rr += d[1];
      }
    }
    return false;
  }
  function inCheck(pos) {
    const side = pos.side;
    return isAttacked(pos, findKing(pos, side), side === 'w' ? 'b' : 'w');
  }

  /* ---------- move generation ---------- */
  function genMoves(pos) {
    const b = pos.b, side = pos.side, white = side === 'w';
    const ms = [];
    const push = (from, to, promo, flag) => { ms.push({ from: from, to: to, promo: promo || '', flag: flag || '' }); };
    for (let i = 0; i < 64; i++) {
      const c = b[i];
      if (c === '.' || isW(c) !== white) continue;
      const f = i % 8, r = (i / 8) | 0;
      const t = c.toUpperCase();
      if (t === 'P') {
        const dir = white ? -1 : 1, startR = white ? 6 : 1, promoR = white ? 0 : 7;
        const r1 = r + dir;
        if (r1 >= 0 && r1 < 8) {
          const one = r1 * 8 + f;
          if (b[one] === '.') {
            if (r1 === promoR) { push(i, one, 'q'); push(i, one, 'r'); push(i, one, 'b'); push(i, one, 'n'); }
            else {
              push(i, one);
              if (r === startR) {
                const two = (r + 2 * dir) * 8 + f;
                if (b[two] === '.') push(i, two, '', 'double');
              }
            }
          }
          for (const df of [-1, 1]) {
            const ff = f + df;
            if (ff < 0 || ff > 7) continue;
            const to = r1 * 8 + ff;
            const tc = b[to];
            if (tc !== '.' && isW(tc) !== white) {
              if (r1 === promoR) { push(i, to, 'q'); push(i, to, 'r'); push(i, to, 'b'); push(i, to, 'n'); }
              else push(i, to);
            } else if (to === pos.ep) push(i, to, '', 'ep');
          }
        }
      } else if (t === 'N') {
        for (const d of KNJ) {
          const ff = f + d[0], rr = r + d[1];
          if (ff < 0 || ff > 7 || rr < 0 || rr > 7) continue;
          const to = rr * 8 + ff, tc = b[to];
          if (tc === '.' || isW(tc) !== white) push(i, to);
        }
      } else if (t === 'K') {
        for (let df = -1; df <= 1; df++) {
          for (let dr = -1; dr <= 1; dr++) {
            if (!df && !dr) continue;
            const ff = f + df, rr = r + dr;
            if (ff < 0 || ff > 7 || rr < 0 || rr > 7) continue;
            const to = rr * 8 + ff, tc = b[to];
            if (tc === '.' || isW(tc) !== white) push(i, to);
          }
        }
        const opp = white ? 'b' : 'w';
        if (white && i === 60) {
          if (pos.cast.indexOf('K') >= 0 && b[63] === 'R' && b[61] === '.' && b[62] === '.' &&
            !isAttacked(pos, 60, opp) && !isAttacked(pos, 61, opp) && !isAttacked(pos, 62, opp)) push(60, 62, '', 'castleK');
          if (pos.cast.indexOf('Q') >= 0 && b[56] === 'R' && b[57] === '.' && b[58] === '.' && b[59] === '.' &&
            !isAttacked(pos, 60, opp) && !isAttacked(pos, 59, opp) && !isAttacked(pos, 58, opp)) push(60, 58, '', 'castleQ');
        }
        if (!white && i === 4) {
          if (pos.cast.indexOf('k') >= 0 && b[7] === 'r' && b[5] === '.' && b[6] === '.' &&
            !isAttacked(pos, 4, opp) && !isAttacked(pos, 5, opp) && !isAttacked(pos, 6, opp)) push(4, 6, '', 'castleK');
          if (pos.cast.indexOf('q') >= 0 && b[0] === 'r' && b[1] === '.' && b[2] === '.' && b[3] === '.' &&
            !isAttacked(pos, 4, opp) && !isAttacked(pos, 3, opp) && !isAttacked(pos, 2, opp)) push(4, 2, '', 'castleQ');
        }
      } else {
        const dirs = t === 'B' ? BD : t === 'R' ? RD : RD.concat(BD);
        for (const d of dirs) {
          let ff = f + d[0], rr = r + d[1];
          while (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) {
            const to = rr * 8 + ff, tc = b[to];
            if (tc === '.') push(i, to);
            else { if (isW(tc) !== white) push(i, to); break; }
            ff += d[0]; rr += d[1];
          }
        }
      }
    }
    return ms;
  }
  function makeMove(pos, m) {
    const n = {
      b: pos.b.slice(), side: pos.side === 'w' ? 'b' : 'w', cast: pos.cast, ep: -1,
      half: pos.half + 1, full: pos.full + (pos.side === 'b' ? 1 : 0)
    };
    const p = n.b[m.from];
    n.b[m.from] = '.';
    let cap = pos.b[m.to];
    if (m.flag === 'ep') {
      const cs = m.to + (pos.side === 'w' ? 8 : -8);
      cap = pos.b[cs]; n.b[cs] = '.';
    }
    n.b[m.to] = m.promo ? (pos.side === 'w' ? m.promo.toUpperCase() : m.promo) : p;
    if (m.flag === 'castleK') {
      if (pos.side === 'w') { n.b[63] = '.'; n.b[61] = 'R'; } else { n.b[7] = '.'; n.b[5] = 'r'; }
    } else if (m.flag === 'castleQ') {
      if (pos.side === 'w') { n.b[56] = '.'; n.b[59] = 'R'; } else { n.b[0] = '.'; n.b[3] = 'r'; }
    }
    let c = pos.cast;
    if (p === 'K') c = c.replace('K', '').replace('Q', '');
    if (p === 'k') c = c.replace('k', '').replace('q', '');
    if (m.from === 63 || m.to === 63) c = c.replace('K', '');
    if (m.from === 56 || m.to === 56) c = c.replace('Q', '');
    if (m.from === 7 || m.to === 7) c = c.replace('k', '');
    if (m.from === 0 || m.to === 0) c = c.replace('q', '');
    n.cast = c;
    if (p === 'P' && m.flag === 'double') n.ep = m.from - 8;
    if (p === 'p' && m.flag === 'double') n.ep = m.from + 8;
    if (p === 'P' || p === 'p' || cap !== '.') n.half = 0;
    return { pos: n, cap: cap };
  }
  function legalMoves(pos) {
    const out = [];
    const ms = genMoves(pos);
    const me = pos.side, opp = me === 'w' ? 'b' : 'w';
    for (const m of ms) {
      // a king may never step onto an attacked square (makeMove would leave it there)
      const np = makeMove(pos, m).pos;
      if (!isAttacked(np, findKing(np, me), opp)) out.push(m);
    }
    return out;
  }
  function insufficient(pos) {
    const rest = [];
    for (const c of pos.b) {
      if (c === '.' || c === 'K' || c === 'k') continue;
      rest.push(c.toUpperCase());
      if (rest.length > 2) return false;
    }
    if (rest.length === 0) return true;
    if (rest.length === 1 && (rest[0] === 'N' || rest[0] === 'B')) return true;
    return false;
  }
  function perft(pos, depth) {
    if (depth <= 0) return 1;
    const ms = legalMoves(pos);
    if (depth === 1) return ms.length;
    let n = 0;
    for (const m of ms) n += perft(makeMove(pos, m).pos, depth - 1);
    return n;
  }

  /* ---------- evaluation + search ---------- */
  function evaluate(pos) {
    let sc = 0, count = 0;
    for (let i = 0; i < 64; i++) {
      const c = pos.b[i];
      if (c === '.') continue;
      count++;
      const white = isW(c), t = c.toUpperCase();
      let v = VAL[t] * 100;
      const f = i % 8, r = (i / 8) | 0;
      v += (6 - (Math.abs(f - 3.5) + Math.abs(r - 3.5))) * 3;
      if (t === 'P') v += (white ? 6 - r : r - 1) * 9 + (3 - Math.abs(f - 3.5)) * 2;
      if (t === 'K' && count > 12) v -= (6 - (Math.abs(f - 3.5) + Math.abs(r - 3.5))) * 7;
      sc += white ? v : -v;
    }
    return pos.side === 'w' ? sc : -sc;
  }
  function orderMoves(pos, ms) {
    const scored = ms.map(m => {
      let s = 0;
      const cap = pos.b[m.to];
      if (cap !== '.') s += 90 + VAL[cap.toUpperCase()] * 10 - VAL[pos.b[m.from].toUpperCase()];
      if (m.flag === 'ep') s += 190;
      if (m.promo) s += 60;
      return { m: m, s: s };
    });
    scored.sort((a, b) => b.s - a.s);
    return scored.map(o => o.m);
  }
  function search(pos, depth, alpha, beta) {
    if (depth <= 0) return evaluate(pos);
    const ms = orderMoves(pos, legalMoves(pos));
    if (!ms.length) return inCheck(pos) ? -90000 - depth : 0;
    let best = -1e9;
    for (const m of ms) {
      const r = makeMove(pos, m);
      const sc = -search(r.pos, depth - 1, -beta, -alpha);
      if (sc > best) best = sc;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  }
  function aiChoose(pos, rand) {
    const ms = orderMoves(pos, legalMoves(pos));
    if (!ms.length) return null;
    const depth = 3;
    const list = [];
    let bestV = -1e9, alpha = -1e9;
    for (const m of ms) {
      const r = makeMove(pos, m);
      let v = -search(r.pos, depth - 1, -1e9, -alpha);
      v += (rand ? rand() - 0.5 : 0) * 26;
      list.push({ m: m, v: v });
      if (v > bestV) bestV = v;
      if (v > alpha) alpha = v;
    }
    let pool = list.filter(x => x.v >= bestV - 18);
    if (rand && rand() < 0.14) pool = list.filter(x => x.v >= bestV - 90);
    if (!pool.length) pool = [list[0]];
    const pick = pool[Math.floor((rand ? rand() : 0.5) * pool.length) % pool.length];
    return pick.m;
  }

  /* ---------- state ---------- */
  function normState(s) {
    if (!s || typeof s.f !== 'string' || !validFen(s.f)) return null;
    const pos = parseFen(s.f);
    return {
      f: toFen(pos), lm: typeof s.lm === 'string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(s.lm) ? s.lm : '',
      t: pos.side === 'w' ? 0 : 1, mv: typeof s.mv === 'number' && s.mv >= 0 ? Math.floor(s.mv) : 0,
      cp: Array.isArray(s.cp) && s.cp.length === 2 ? [Math.max(0, s.cp[0] | 0), Math.max(0, s.cp[1] | 0)] : [0, 0]
    };
  }
  function freshState() { return { f: START, lm: '', t: 0, mv: 0, cp: [0, 0] }; }

  /* ---------- drawing geometry ---------- */
  const Lw = 100, Lh = 128;
  const BX0 = 8, BY0 = 15, CELL = 10.5, BS = 84;
  const sqX = sq => BX0 + (sq % 8) * CELL + CELL / 2;
  const sqY = sq => BY0 + ((sq / 8) | 0) * CELL + CELL / 2;

  const PARTS = {
    P: [{ k: 'c', x: 0, y: -0.17, r: 0.155 }, { k: 'p', pts: [[-0.1, -0.03], [0.1, -0.03], [0.21, 0.25], [-0.21, 0.25]] }, { k: 'r', x: -0.28, y: 0.24, w: 0.56, h: 0.13, rad: 0.05 }],
    R: [{ k: 'p', pts: [[-0.17, -0.02], [0.17, -0.02], [0.24, 0.25], [-0.24, 0.25]] }, { k: 'r', x: -0.3, y: 0.24, w: 0.6, h: 0.13, rad: 0.05 }, { k: 'r', x: -0.29, y: -0.26, w: 0.17, h: 0.25, rad: 0.03 }, { k: 'r', x: -0.085, y: -0.26, w: 0.17, h: 0.25, rad: 0.03 }, { k: 'r', x: 0.12, y: -0.26, w: 0.17, h: 0.25, rad: 0.03 }],
    N: [{ k: 'p', pts: [[-0.23, 0.25], [-0.25, 0.07], [-0.2, -0.1], [-0.05, -0.25], [0.01, -0.42], [0.11, -0.27], [0.25, -0.13], [0.26, 0.07], [0.18, 0.25]] }, { k: 'r', x: -0.3, y: 0.24, w: 0.6, h: 0.13, rad: 0.05 }, { k: 'e', x: 0.07, y: -0.12, r: 0.035 }],
    B: [{ k: 'c', x: 0, y: -0.35, r: 0.065 }, { k: 'p', pts: [[-0.07, -0.25], [0.07, -0.25], [0.2, 0.05], [0.14, 0.19], [-0.14, 0.19], [-0.2, 0.05]] }, { k: 'r', x: -0.27, y: 0.18, w: 0.54, h: 0.1, rad: 0.04 }, { k: 'r', x: -0.31, y: 0.26, w: 0.62, h: 0.11, rad: 0.05 }],
    Q: [{ k: 'c', x: 0, y: -0.38, r: 0.07 }, { k: 'c', x: -0.34, y: -0.31, r: 0.06 }, { k: 'c', x: 0.34, y: -0.31, r: 0.06 }, { k: 'p', pts: [[-0.28, -0.16], [-0.35, -0.34], [-0.16, -0.2], [0, -0.42], [0.16, -0.2], [0.35, -0.34], [0.28, -0.16], [0.22, 0.17], [-0.22, 0.17]] }, { k: 'r', x: -0.3, y: 0.16, w: 0.6, h: 0.12, rad: 0.05 }, { k: 'r', x: -0.34, y: 0.26, w: 0.68, h: 0.11, rad: 0.05 }],
    K: [{ k: 'r', x: -0.045, y: -0.46, w: 0.09, h: 0.2, rad: 0.02 }, { k: 'r', x: -0.13, y: -0.41, w: 0.26, h: 0.085, rad: 0.02 }, { k: 'p', pts: [[-0.25, 0.17], [-0.24, -0.06], [-0.31, -0.2], [0, -0.3], [0.31, -0.2], [0.24, -0.06], [0.25, 0.17]] }, { k: 'r', x: -0.3, y: 0.16, w: 0.6, h: 0.12, rad: 0.05 }, { k: 'r', x: -0.34, y: 0.26, w: 0.68, h: 0.11, rad: 0.05 }]
  };
  function piecePath(part, s, ctx) {
    if (part.k === 'c') { ctx.beginPath(); ctx.arc(part.x * s, part.y * s, part.r * s, 0, Math.PI * 2); return; }
    if (part.k === 'r') {
      const x = part.x * s, y = part.y * s, w = part.w * s, h = part.h * s, rad = Math.min(part.rad * s, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.arcTo(x + w, y, x + w, y + h, rad);
      ctx.arcTo(x + w, y + h, x, y + h, rad);
      ctx.arcTo(x, y + h, x, y, rad);
      ctx.arcTo(x, y, x + w, y, rad);
      ctx.closePath();
      return;
    }
    ctx.beginPath();
    part.pts.forEach((p, i) => { if (i === 0) ctx.moveTo(p[0] * s, p[1] * s); else ctx.lineTo(p[0] * s, p[1] * s); });
    ctx.closePath();
  }
  function drawPiece(ctx, ch, cx, cy, size) {
    const white = isW(ch);
    const s = size;
    const parts = PARTS[ch.toUpperCase()];
    const fill = white ? '#fff8e8' : '#2a1b12';
    const line = white ? '#6b4423' : '#e8c88c';
    ctx.save();
    ctx.translate(cx, cy);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    ctx.beginPath(); ctx.ellipse(0.02 * s, 0.33 * s, 0.32 * s, 0.08 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineJoin = 'round';
    for (const part of parts) {
      if (part.k === 'e') continue;
      piecePath(part, s, ctx);
      ctx.fillStyle = fill; ctx.fill();
      ctx.strokeStyle = line; ctx.lineWidth = Math.max(1, 0.032 * s); ctx.stroke();
    }
    // knight eye
    for (const part of parts) {
      if (part.k !== 'e') continue;
      ctx.beginPath(); ctx.arc(part.x * s, part.y * s, Math.max(1.1, part.r * s), 0, Math.PI * 2);
      ctx.fillStyle = line; ctx.fill();
    }
    ctx.restore();
  }

  window.PD_GAMES = window.PD_GAMES || {};
  window.PD_GAMES.gambit = {
    id: 'gambit',
    newState() { return freshState(); },
    mount(stage, api) {
      const st = normState(api.state) || freshState();
      let W = 0, H = 0, sc = 3.2, ox = 0, oy = 0;
      const cv = api.fitCanvas(onResize);
      const ctx = cv.ctx;
      function onResize(w, h) {
        W = w; H = h;
        sc = Math.min(w / Lw, h / Lh);
        ox = (w - Lw * sc) / 2; oy = (h - Lh * sc) / 2;
      }
      const X = x => ox + x * sc, Y = y => oy + y * sc;
      const posFromEvent = e => {
        const r = cv.canvas.getBoundingClientRect();
        return { x: (e.clientX - r.left - ox) / sc, y: (e.clientY - r.top - oy) / sc };
      };

      let phase = 'play';        // play | wait | over
      let sel = -1;
      let moves = [];            // legal moves for the side to move
      let targets = [];          // moves from sel
      let anim = null;           // {pos, res, m, pie, t, capSq}
      let popup = null;          // {text, col, t}
      let glide = 0.2;
      const capPts = st.cp.slice();

      const isAiTurn = () => api.mode === 'ai' && st.t === 1;
      const curPos = () => parseFen(st.f);

      /* ---------- HUD ---------- */
      function updHud() {
        api.setScores([capPts[0], capPts[1]]);
        const lead = capPts[0] - capPts[1];
        api.setLabel(0, 'white · captured ' + capPts[0] + (lead > 0 ? '  (+' + lead + ')' : ''));
        api.setLabel(1, 'black · captured ' + capPts[1] + (lead < 0 ? '  (+' + (-lead) + ')' : ''));
      }
      function updateStatus() {
        api.setTurn(st.t);
        if (phase === 'over') return;
        if (isAiTurn()) { api.setStatus((api.names[1] || 'Rival') + ' is thinking…'); return; }
        if (api.mode === 'pass') { api.setStatus(api.names[st.t] + ' — ' + (st.t === 0 ? 'White' : 'Black') + ' to move · tap a piece, then a highlighted square'); return; }
        if (api.isLink) { api.setStatus((st.t === 0 ? 'White' : 'Black') + ' to move · tap a piece, then a highlighted square'); return; }
        api.setStatus('Your move · tap a piece, then a highlighted square');
      }
      const snap = () => ({ f: st.f, lm: st.lm, t: st.t, mv: st.mv, cp: capPts.slice() });

      /* ---------- flow ---------- */
      function finish(winner, detail) {
        phase = 'over';
        anim = null; sel = -1;
        api.sfx(winner === 0 ? 'win' : winner === 1 && api.mode !== 'pass' ? 'lose' : 'win');
        api.gameOver({ winner: winner, detail: detail });
      }

      function startAnim(pos, res, m) {
        let capSq = m.to;
        if (m.flag === 'ep') capSq = m.to + (pos.side === 'w' ? 8 : -8);
        if (res.cap === '.') capSq = -1;
        anim = { pos: pos, res: res, m: m, pie: pos.b[m.from], t: 0, capSq: capSq };
        sel = -1; targets = [];
        phase = 'wait';
        api.sfx('tap'); api.haptic(6);
        api.setStatus('');
      }

      async function applyMove() {
        const a = anim;
        anim = null;
        if (!a) return;
        const np = a.res.pos;
        st.f = toFen(np);
        st.lm = sqName(a.m.from) + sqName(a.m.to) + (a.m.promo || '');
        st.mv += 1;
        st.t = np.side === 'w' ? 0 : 1;
        if (a.res.cap !== '.') capPts[np.side === 'b' ? 0 : 1] += VAL[a.res.cap.toUpperCase()];
        updHud();
        moves = legalMoves(np);
        const chk = inCheck(np);
        // sounds
        if (a.res.cap !== '.') { api.sfx('thud'); api.haptic(14); } else api.sfx('tick');
        if (!moves.length) {
          await api.wait(120);
          if (!api.alive) return;
          if (chk) {
            const winner = 1 - st.t;
            popup = { text: 'CHECKMATE', col: '#fde047', t: 0 };
            await api.wait(750);
            if (!api.alive) return;
            finish(winner, 'Checkmate in ' + Math.ceil(st.mv / 2) + ' moves');
          } else {
            finish(null, 'Stalemate — no legal moves');
          }
          return;
        }
        if (insufficient(np)) { finish(null, 'Draw — not enough material to mate'); return; }
        if (chk) {
          popup = { text: 'CHECK!', col: '#fca5a5', t: 0 };
          api.sfx('rim');
        }
        nextTurn();
      }

      async function nextTurn() {
        if (isAiTurn()) { aiTurn(); return; }
        if (api.isLink) {
          phase = 'wait';
          updateStatus();
          const r = await api.betweenTurns(snap(), st.t);
          if (!api.alive || phase === 'over') return;
          if (r === 'blocked') return;
        }
        phase = 'play';
        updateStatus();
      }

      async function aiTurn() {
        phase = 'wait';
        updateStatus();
        await api.wait(620);
        if (!api.alive || phase === 'over') return;
        const pos = curPos();
        const m = aiChoose(pos, api.rand);
        if (!m) { moves = legalMoves(pos); applyMove(); return; }
        await api.wait(260);
        if (!api.alive || phase === 'over') return;
        const res = makeMove(pos, m);
        startAnim(pos, res, m);
      }

      /* ---------- input ---------- */
      cv.canvas.addEventListener('pointerdown', e => {
        if (phase !== 'play' || anim || isAiTurn()) return;
        e.preventDefault();
        const p = posFromEvent(e);
        const f = Math.floor((p.x - BX0) / CELL), r = Math.floor((p.y - BY0) / CELL);
        if (f < 0 || f > 7 || r < 0 || r > 7) { sel = -1; targets = []; return; }
        const sq = r * 8 + f;
        const pos = curPos();
        const legal = legalMoves(pos);
        if (sel >= 0) {
          const cand = targets.filter(m => m.to === sq);
          if (cand.length) {
            const m = cand.filter(x => x.promo === 'q')[0] || cand[0];
            startAnim(pos, makeMove(pos, m), m);
            return;
          }
        }
        const c = pos.b[sq];
        if (c !== '.' && isW(c) === (pos.side === 'w')) {
          sel = sq;
          targets = legal.filter(m => m.from === sq);
          api.sfx('tap');
        } else {
          sel = -1; targets = [];
        }
      });

      /* ---------- drawing ---------- */
      function rr(x, y, w, h, r) {
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
        else ctx.rect(x, y, w, h);
      }
      function draw() {
        if (!W || !H) return;
        // backdrop
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#2a1a10'); bg.addColorStop(0.5, '#3d2817'); bg.addColorStop(1, '#1e120b');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

        // board frame
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 16 * sc; ctx.shadowOffsetY = 6 * sc;
        const fg = ctx.createLinearGradient(0, Y(BY0 - 4), 0, Y(BY0 + BS + 4));
        fg.addColorStop(0, '#b07a41'); fg.addColorStop(0.5, '#86552a'); fg.addColorStop(1, '#5f3a1a');
        ctx.fillStyle = fg;
        rr(X(BX0 - 4), Y(BY0 - 4), (BS + 8) * sc, (BS + 8) * sc, 3.2 * sc); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = 'rgba(255,225,180,.3)'; ctx.lineWidth = Math.max(1, 0.4 * sc);
        rr(X(BX0 - 3.4), Y(BY0 - 3.4), (BS + 6.8) * sc, (BS + 6.8) * sc, 2.8 * sc); ctx.stroke();

        const pos = anim ? anim.pos : curPos();
        // squares
        for (let sq = 0; sq < 64; sq++) {
          const f = sq % 8, r = (sq / 8) | 0;
          const light = (f + r) % 2 === 0;
          ctx.fillStyle = light ? '#f1e3c6' : '#8d5f48';
          ctx.fillRect(X(BX0 + f * CELL), Y(BY0 + r * CELL), CELL * sc + 0.5, CELL * sc + 0.5);
        }
        // last move highlight
        if (st.lm && st.lm.length >= 4) {
          const a = sqIdx(st.lm.slice(0, 2)), b2 = sqIdx(st.lm.slice(2, 4));
          ctx.fillStyle = 'rgba(250, 204, 21, .34)';
          for (const sq of [a, b2]) ctx.fillRect(X(BX0 + (sq % 8) * CELL), Y(BY0 + ((sq / 8) | 0) * CELL), CELL * sc, CELL * sc);
        }
        // check highlight
        const side = pos.side;
        if (inCheck(pos)) {
          const ks = findKing(pos, side);
          const cx = X(sqX(ks)), cy = Y(sqY(ks));
          const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, CELL * sc * 0.75);
          g.addColorStop(0, 'rgba(239,68,68,.85)'); g.addColorStop(1, 'rgba(239,68,68,0)');
          ctx.fillStyle = g;
          ctx.fillRect(cx - CELL * sc * 0.75, cy - CELL * sc * 0.75, CELL * sc * 1.5, CELL * sc * 1.5);
        }
        // selection
        if (sel >= 0 && phase === 'play') {
          ctx.fillStyle = 'rgba(74, 222, 128, .42)';
          ctx.fillRect(X(BX0 + (sel % 8) * CELL), Y(BY0 + ((sel / 8) | 0) * CELL), CELL * sc, CELL * sc);
        }
        // legal targets
        if (phase === 'play' && targets.length) {
          for (const m of targets) {
            const cx = X(sqX(m.to)), cy = Y(sqY(m.to));
            const cap = pos.b[m.to] !== '.' || m.flag === 'ep';
            if (cap) {
              ctx.strokeStyle = 'rgba(180, 30, 30, .8)'; ctx.lineWidth = 0.75 * sc;
              ctx.beginPath(); ctx.arc(cx, cy, CELL * sc * 0.42, 0, Math.PI * 2); ctx.stroke();
            } else {
              ctx.fillStyle = 'rgba(20, 32, 24, .42)';
              ctx.beginPath(); ctx.arc(cx, cy, CELL * sc * 0.16, 0, Math.PI * 2); ctx.fill();
            }
          }
        }
        // pieces
        const skip = {};
        if (anim) { skip[anim.m.from] = true; skip[anim.m.to] = true; if (anim.capSq >= 0) skip[anim.capSq] = true; }
        for (let sq = 0; sq < 64; sq++) {
          const c = pos.b[sq];
          if (c === '.' || skip[sq]) continue;
          drawPiece(ctx, c, X(sqX(sq)), Y(sqY(sq)), CELL * sc * 0.86);
        }
        if (anim) {
          const e = Math.min(1, anim.t / glide);
          const s2 = e * e * (3 - 2 * e);
          const x0 = sqX(anim.m.from), y0 = sqY(anim.m.from), x1 = sqX(anim.m.to), y1 = sqY(anim.m.to);
          const lift = Math.sin(e * Math.PI) * 1.2;
          drawPiece(ctx, anim.pie, X(x0 + (x1 - x0) * s2), Y(y0 + (y1 - y0) * s2 - lift), CELL * sc * 0.86);
        }
        // file letters
        ctx.font = '700 ' + Math.round(2.8 * sc) + 'px -apple-system, system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(255, 236, 205, .78)';
        for (let f = 0; f < 8; f++) ctx.fillText(FILES[f], X(BX0 + f * CELL + CELL / 2), Y(BY0 + BS + 6.2));
        // bottom line: mode + material
        const lead = capPts[0] - capPts[1];
        const info = (api.mode === 'ai' ? 'You are white · vs ' + (api.names[1] || 'computer') : api.names[0] + ' (white)  vs  ' + api.names[1] + ' (black)') + (lead ? '  ·  white +' + lead : lead < 0 ? '  ·  black +' + (-lead) : '');
        ctx.font = '600 ' + Math.round(2.9 * sc) + 'px -apple-system, system-ui, sans-serif';
        ctx.fillStyle = 'rgba(255, 240, 215, .72)';
        ctx.fillText(info, W / 2, Y(BY0 + BS + 12.6));
        // popup
        if (popup) {
          const a = popup.t < 0.1 ? popup.t / 0.1 : popup.t > 0.85 ? Math.max(0, 1 - (popup.t - 0.85) / 0.3) : 1;
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, a));
          const fs = Math.round(9 * sc);
          ctx.font = '900 ' + fs + 'px -apple-system, system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineWidth = Math.max(5, fs * 0.2); ctx.lineJoin = 'round';
          ctx.strokeStyle = 'rgba(20,10,4,.9)';
          ctx.strokeText(popup.text, W / 2, Y(BY0 + BS / 2));
          ctx.fillStyle = popup.col;
          ctx.fillText(popup.text, W / 2, Y(BY0 + BS / 2));
          ctx.restore();
          ctx.textBaseline = 'alphabetic';
        }
      }

      /* ---------- loop + boot ---------- */
      updHud();
      moves = legalMoves(curPos());
      updateStatus();
      window.__gm = {
        st: st,
        get phase() { return phase; },
        get selected() { return sel; },
        get targets() { return targets.map(m => sqName(m.to)); },
        legal: () => legalMoves(curPos()).map(m => sqName(m.from) + sqName(m.to) + (m.promo || '')),
        tap: function (name) {
          const f = FILES.indexOf(name[0]), r = 8 - +name[1];
          if (f < 0 || r < 0 || r > 7) return;
          const p = { x: BX0 + f * CELL + CELL / 2, y: BY0 + r * CELL + CELL / 2 };
          const rect = cv.canvas.getBoundingClientRect();
          cv.canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: rect.left + ox + p.x * sc, clientY: rect.top + oy + p.y * sc, bubbles: true }));
        },
        move: function (from, to) { this.tap(from); this.tap(to); },
        perft: function (fen, d) { return perft(parseFen(fen || st.f), d); },
        parseFen: parseFen, toFen: toFen, legalMoves: legalMoves, makeMove: makeMove, aiChoose: aiChoose,
        isAttacked: isAttacked, inCheck: inCheck, START: START
      };

      api.loop(dt => {
        if (anim) {
          anim.t += dt;
          if (anim.t >= glide) applyMove();
        }
        if (popup) { popup.t += dt; if (popup.t > 1.2) popup = null; }
        draw();
      });

      if (isAiTurn()) aiTurn(); else if (moves.length) phase = 'play';
    }
  };
})();
