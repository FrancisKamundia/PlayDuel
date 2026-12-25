/* PlayDuel — Party Deck: Fib Finder + Odd One Out, three seats, bots fill empty chairs */
(function () {
  'use strict';

  // [question, true answer, [three bot-ready bluffs]]
  const FIB = [
    ['How many noses does a slug have?', 'Four', ['One', 'Two', 'Six']],
    ['What is the only mammal that can truly fly?', 'Bat', ['Flying squirrel', 'Sugar glider', 'Colugo']],
    ['What colour is a polar bear\'s skin?', 'Black', ['White', 'Pink', 'Grey']],
    ['How many hearts does an octopus have?', 'Three', ['One', 'Two', 'Four']],
    ['What is the only food that never spoils?', 'Honey', ['Salt', 'White rice', 'Dried beans']],
    ['Which planet spins on its side?', 'Uranus', ['Venus', 'Neptune', 'Mercury']],
    ['How many bones does a shark have?', 'Zero', ['About 200', 'About 50', 'About 400']],
    ['What is a group of flamingos called?', 'A flamboyance', ['A dazzle', 'A parade', 'A bloat']],
    ['How many eyelids does a camel have?', 'Three', ['One', 'Two', 'Four']],
    ['What is the largest organ of the human body?', 'The skin', ['The liver', 'The lungs', 'The brain']],
    ['How many teeth does a snail have?', 'Thousands', ['None', 'Four', 'About thirty']],
    ['What is the tallest species of grass?', 'Bamboo', ['Sugarcane', 'Elephant grass', 'Pampas grass']],
    ['Which country has the most trees?', 'Russia', ['Brazil', 'Canada', 'China']],
    ['How long does sunlight take to reach Earth?', 'About 8 minutes', ['About 2 minutes', 'About 30 minutes', 'About 1 hour']],
    ['Which letter never appears in any US state name?', 'Q', ['X', 'Z', 'J']],
    ['Which bird can fly backwards?', 'Hummingbird', ['Sparrow', 'Kingfisher', 'Swallow']],
    ['What is the fastest insect on land?', 'Tiger beetle', ['Cockroach', 'Desert ant', 'Dragonfly']],
    ['Which fruit floats because it is about a quarter air?', 'Apple', ['Banana', 'Orange', 'Grapes']],
    ['Which animal cleans its ears with its own tongue?', 'Giraffe', ['Elephant', 'Cow', 'Horse']],
    ['What is the national animal of Scotland?', 'Unicorn', ['Stag', 'Lion', 'Golden eagle']],
    ['Which US state grows coffee commercially?', 'Hawaii', ['California', 'Florida', 'Texas']],
    ['Which planet is the hottest in the solar system?', 'Venus', ['Mercury', 'Mars', 'Jupiter']],
    ['What is a baby kangaroo called?', 'Joey', ['Kit', 'Cub', 'Calf']],
    ['What is the largest living structure on Earth?', 'The Great Barrier Reef', ['The Amazon rainforest', 'The Sahara Desert', 'Mount Everest']],
    ['Which country invented paper?', 'China', ['Egypt', 'Greece', 'India']],
    ['How many bones are babies born with?', 'About 300', ['About 206', 'About 150', 'About 400']],
    ['Which is the largest desert in the world?', 'Antarctica', ['The Sahara', 'The Gobi', 'The Arabian']],
    ['Which animal has the longest pregnancy?', 'Elephant', ['Blue whale', 'Giraffe', 'Rhinoceros']],
    ['Which bird lays the largest egg?', 'Ostrich', ['Emu', 'Eagle', 'Swan']],
    ['What is the smallest country in the world?', 'Vatican City', ['Monaco', 'Nauru', 'San Marino']],
    ['Which metal conducts electricity best?', 'Silver', ['Copper', 'Gold', 'Aluminium']],
    ['What is the most common element in the universe?', 'Hydrogen', ['Oxygen', 'Helium', 'Carbon']],
    ['What is the loudest animal on Earth?', 'Sperm whale', ['Blue whale', 'Howler monkey', 'Elephant']],
    ['Which number word has its letters in alphabetical order?', 'Forty', ['Eight', 'Five', 'Sixty']],
    ['Which part of the body has no blood supply at all?', 'The cornea', ['The hair', 'The fingernails', 'The ear drum']],
    ['Which animal has the largest eyes?', 'Giant squid', ['Blue whale', 'Ostrich', 'Elephant']],
    ['How many players are on a volleyball team on court?', 'Six', ['Five', 'Seven', 'Nine']],
    ['Which gas makes up most of the air we breathe?', 'Nitrogen', ['Oxygen', 'Carbon dioxide', 'Hydrogen']],
    ['What number do the dots on a standard die add up to?', 'Twenty-one', ['Eighteen', 'Twenty-four', 'Fifteen']],
    ['Which body part do butterflies taste with?', 'Their feet', ['Their antennae', 'Their wings', 'Their eyes']]
  ];

  // a = word given to the two innocents, b = word given to the imposter, ca / cb = bot clues for each word
  const ODD = [
    { a: 'Pizza', b: 'Burger', ca: ['Served in slices', 'Comes in a box', 'Ordered for the table'], cb: ['Comes in a bun', 'Stacked in layers', 'Often with fries'] },
    { a: 'Beach', b: 'Desert', ca: ['Gets crowded in summer', 'Water at the edge', 'Sunscreen required'], cb: ['Very dry', 'Sands stretch far', 'Cacti grow there'] },
    { a: 'Piano', b: 'Guitar', ca: ['88 on a full one', 'Black and white', 'Grand or upright'], cb: ['Six strings usually', 'Can be plucked', 'Has a neck'] },
    { a: 'Winter', b: 'Autumn', ca: ['Nights get long', 'Hot drinks help', 'Scarves come out'], cb: ['Leaves change colour', 'Rakes come out', 'Gold and orange'] },
    { a: 'Train', b: 'Bus', ca: ['Runs on rails', 'Stops at platforms', 'Can be missed'], cb: ['Stops on the street', 'Has a driver', 'You pay at the front'] },
    { a: 'Doctor', b: 'Teacher', ca: ['Wears a white coat', 'Works long shifts', 'Patients rely on them'], cb: ['Works in a classroom', 'Marks homework', 'Has a blackboard'] },
    { a: 'Chess', b: 'Checkers', ca: ['Sixteen pieces each', 'Six kinds of pieces', 'Knight and bishop'], cb: ['Round flat pieces', 'Jumps to capture', 'Twelve pieces each'] },
    { a: 'Moon', b: 'Sun', ca: ['Comes out at night', 'Changes shape', 'Craters on the surface'], cb: ['Rises in the morning', 'Star of the solar system', 'Burns bright'] },
    { a: 'Elevator', b: 'Escalator', ca: ['Doors slide shut', 'Has buttons for floors', 'Goes up and down'], cb: ['Steps move under you', 'Common in malls', 'Hold the handrail'] },
    { a: 'Swimming', b: 'Diving', ca: ['Done in a pool', 'Wear goggles', 'Front crawl, backstroke'], cb: ['Starts from a board', 'Head goes in first', 'Judges score it'] },
    { a: 'Cinema', b: 'Theatre', ca: ['Grab the popcorn', 'Big screen', 'Trailers first'], cb: ['Live on stage', 'There is an intermission', 'The curtain goes up'] },
    { a: 'Lion', b: 'Tiger', ca: ['Mane on the males', 'Lives in prides', 'Roars loudly'], cb: ['Striped coat', 'Lives solo', 'Loves water'] },
    { a: 'Rain', b: 'Snow', ca: ['Needs an umbrella', 'Clouds get grey', 'Puddles form'], cb: ['Made of flakes', 'Snowmen appear', 'Falls in winter'] },
    { a: 'Coffee', b: 'Tea', ca: ['Beans are roasted', 'Baristas make it', 'Can be a latte'], cb: ['Leaves are steeped', 'Can be green or black', 'Often with milk'] },
    { a: 'Bicycle', b: 'Motorbike', ca: ['Two wheels', 'Pedals drive it', 'Ring the bell'], cb: ['Has an engine', 'Vroom vroom', 'Wears a helmet'] },
    { a: 'Soccer', b: 'Basketball', ca: ['Eleven a side', 'Played on a pitch', 'The goal has a net'], cb: ['Five a side', 'Played on a court', 'Shoot at a hoop'] },
    { a: 'Book', b: 'Movie', ca: ['Has chapters', 'Comes with a bookmark', 'Readers flip pages'], cb: ['Has scenes', 'Comes with credits', 'Seen at a cinema'] },
    { a: 'Mango', b: 'Banana', ca: ['Tropical fruit', 'Green, yellow or red', 'Has a big seed inside'], cb: ['Bunches of it', 'Easy to peel', 'Yellow all over'] }
  ];

  const GNAME = { fib: 'Fib Finder', odd: 'Odd One Out' };
  const LETTERS = ['A', 'B', 'C', 'D'];

  function freshState(seed) {
    const sd = (seed >>> 0) || 1;
    return {
      sd: sd, gn: '', ph: '', fcs: 0, t: 0, s: [0, 0], over: false, qi: 0, oi: 0, imp: 0,
      fib: { ans: [null, null, null], votes: [null, null, null], ord: [], pts: null, gain: [0, 0] },
      votes: [null, null, null], clues: [null, null, null], odd: null
    };
  }
  function normState(s) {
    if (!s || typeof s !== 'object') return null;
    if (typeof s.sd !== 'number') return null;
    if (s.gn !== '' && s.gn !== 'fib' && s.gn !== 'odd') return null;
    if (!Array.isArray(s.s) || s.s.length !== 2) return null;
    if (!s.fib || !Array.isArray(s.fib.ans) || s.fib.ans.length !== 3 || !Array.isArray(s.fib.votes) || s.fib.votes.length !== 3 || !Array.isArray(s.fib.ord)) return null;
    if (!Array.isArray(s.votes) || s.votes.length !== 3 || !Array.isArray(s.clues) || s.clues.length !== 3) return null;
    if (typeof s.fcs !== 'number' || s.fcs < 0 || s.fcs > 3) return null;
    if (s.t !== 0 && s.t !== 1) return null;
    return s;
  }

  window.PD_GAMES = window.PD_GAMES || {};
  window.PD_GAMES.partydeck = {
    id: 'partydeck',
    newState(seed) { return freshState(seed); },
    mount(stage, api) {
      const st = normState(api.state) || freshState(api.seed);
      let gen = 0;
      let shownOwner = null;
      let locked = false;

      const isBotSeat = seat => api.mode === 'ai' ? seat !== 0 : seat === 1;
      const seatOwner = seat => seat === 0 ? 0 : 1;
      const pointsOwner = seat => api.mode === 'ai' ? (seat === 0 ? 0 : 1) : (seat === 0 ? 0 : seat === 2 ? 1 : -1);
      function seatName(seat) {
        if (seat === 0) return api.names[0];
        if (api.mode === 'ai') return api.names[1];
        if (seat === 2) return api.names[1];
        return 'Bot Pixel';
      }
      const snap = () => JSON.parse(JSON.stringify(st));

      function hud() {
        api.setScores(st.gn ? [st.s[0], st.s[1]] : null);
        const lab = st.gn ? GNAME[st.gn] : '';
        api.setLabel(0, lab); api.setLabel(1, lab);
        api.setTurn(st.t);
      }

      /* ---------- DOM helpers ---------- */
      function esc(s) { return PD.esc(String(s)); }
      function el(tag, css, html) {
        const d = document.createElement(tag);
        if (css) d.style.cssText = css;
        if (html != null) d.innerHTML = html;
        return d;
      }
      function wrap() {
        const w = el('div', 'position:absolute;inset:0;display:flex;flex-direction:column;gap:9px;padding:13px 13px 15px;box-sizing:border-box;' +
          'color:#f8fafc;font-family:-apple-system,system-ui,"Segoe UI",sans-serif;overflow-y:auto;' +
          'background:radial-gradient(120% 90% at 50% 0%,#0e7490 0%,#155e75 42%,#0b1120 100%)');
        stage.innerHTML = '';
        stage.appendChild(w);
        return w;
      }
      function topRow(left, right) {
        return el('div', 'display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;opacity:.88;flex:none;padding:0 2px',
          '<span>' + esc(left) + '</span><span>' + esc(right) + '</span>');
      }
      function box(html, extra) {
        return el('div', 'background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.18);border-radius:16px;padding:12px 13px;flex:none;' + (extra || ''), html);
      }
      function goldBtn(label) {
        return el('button', 'display:block;width:100%;padding:13px;border-radius:14px;border:0;background:linear-gradient(135deg,#fde68a,#f59e0b);color:#3b2500;' +
          'font:inherit;font-size:15px;font-weight:900;cursor:pointer;flex:none;box-sizing:border-box', esc(label));
      }
      function optBtn(html, dim) {
        return el('button', 'display:flex;align-items:center;gap:10px;width:100%;padding:11px 12px;border-radius:14px;border:1.5px solid rgba(255,255,255,.22);' +
          'background:rgba(255,255,255,.13);color:#fff;font:inherit;font-size:14.5px;font-weight:700;text-align:left;cursor:pointer;box-sizing:border-box;flex:none;' + (dim ? 'opacity:.45;cursor:default;' : ''), html);
      }
      function letterBadge(t) {
        return '<span style="flex:none;width:24px;height:24px;border-radius:8px;background:rgba(0,0,0,.25);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:900">' + esc(t) + '</span>';
      }

      /* ---------- fib helpers ---------- */
      function fibText(code) {
        if (code === -1) return FIB[st.qi][1];
        return st.fib.ans[code] || '';
      }
      function botBluff(seat) {
        const f = FIB[st.qi];
        const used = {};
        used[f[1].toLowerCase()] = 1;
        for (let s = 0; s < 3; s++) if (st.fib.ans[s] != null) used[String(st.fib.ans[s]).toLowerCase()] = 1;
        const r = PD.rng(PD.hash('pdbluff|' + st.sd + '|' + st.qi + '|' + seat));
        const idx = [0, 1, 2];
        for (let i = 2; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = idx[i]; idx[i] = idx[j]; idx[j] = t; }
        for (let k = 0; k < 3; k++) { const b = f[2][idx[k]]; if (!used[b.toLowerCase()]) return b; }
        return f[2][idx[0]];
      }
      function botFibVote(seat) {
        const ord = st.fib.ord;
        const r = PD.rng(PD.hash('pdvote|' + st.sd + '|' + st.qi + '|' + seat));
        const realAt = ord.indexOf(-1);
        const cands = [];
        for (let i = 0; i < 4; i++) if (ord[i] >= 0 && ord[i] !== seat) cands.push(i);
        if (r() < 0.42 || !cands.length) return realAt;
        if (r() < 0.82) return cands[Math.floor(r() * cands.length)];
        return realAt;
      }
      function fibScore() {
        const ord = st.fib.ord, votes = st.fib.votes;
        const pts = [0, 0, 0];
        for (let s = 0; s < 3; s++) {
          if (votes[s] == null) continue;
          const code = ord[votes[s]];
          if (code === -1) pts[s] += 2; else if (code >= 0) pts[code] += 1;
        }
        st.fib.pts = pts;
        const gain = [0, 0];
        for (let s = 0; s < 3; s++) { const o = pointsOwner(s); if (o >= 0) gain[o] += pts[s]; }
        st.fib.gain = gain;
        st.s[0] += gain[0]; st.s[1] += gain[1];
      }

      /* ---------- odd helpers ---------- */
      function oddWord(seat) {
        const p = ODD[st.oi];
        return seat === st.imp ? p.b : p.a;
      }
      function botClue(seat) {
        const p = ODD[st.oi];
        const list = seat === st.imp ? p.cb : p.ca;
        const r = PD.rng(PD.hash('pdclue|' + st.sd + '|' + st.oi + '|' + seat));
        const used = {};
        for (let s = 0; s < 3; s++) if (st.clues[s]) used[String(st.clues[s]).toLowerCase()] = 1;
        const idx = [0, 1, 2];
        for (let i = 2; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = idx[i]; idx[i] = idx[j]; idx[j] = t; }
        for (let k = 0; k < 3; k++) { const c = list[idx[k]]; if (c && !used[c.toLowerCase()]) return c; }
        return list[idx[0]];
      }
      function botOddVote(seat) {
        const r = PD.rng(PD.hash('pdovote|' + st.sd + '|' + st.oi + '|' + seat));
        const imp = st.imp;
        if (seat === imp) {
          const others = [0, 1, 2].filter(s => s !== seat);
          return others[Math.floor(r() * others.length)];
        }
        if (r() < 0.55) return imp;
        const others = [0, 1, 2].filter(s => s !== seat && s !== imp);
        return others.length ? others[Math.floor(r() * others.length)] : imp;
      }
      function oddScore() {
        const votes = st.votes, imp = st.imp;
        const tally = [0, 0, 0];
        for (let s = 0; s < 3; s++) if (votes[s] != null) tally[votes[s]]++;
        const pts = [0, 0, 0];
        for (let s = 0; s < 3; s++) if (votes[s] === imp) pts[s] += 1;
        const others = [0, 1, 2].filter(s => s !== imp).map(s => tally[s]);
        const caught = tally[imp] > Math.max.apply(null, others);
        if (!caught) pts[imp] += 2;
        st.odd = { tally: tally, pts: pts, caught: caught };
        const gain = [0, 0];
        for (let s = 0; s < 3; s++) { const o = pointsOwner(s); if (o >= 0) gain[o] += pts[s]; }
        st.odd.gain = gain;
        st.s[0] += gain[0]; st.s[1] += gain[1];
      }

      /* ---------- screens ---------- */
      function renderMenu() {
        api.setStatus('Pick a party game');
        const w = wrap();
        w.appendChild(el('div', 'text-align:center;padding:6px 0 2px;flex:none',
          '<div style="font-size:11px;font-weight:800;letter-spacing:.16em;opacity:.7">PARTY DECK</div>' +
          '<div style="font-size:clamp(22px,6.4vw,28px);font-weight:900;margin-top:3px">Pick a party game</div>' +
          '<div style="font-size:12px;opacity:.78;margin-top:5px;line-height:1.4">Three seats: ' + esc(seatName(0)) + ', ' + esc(seatName(1)) + ' and ' + esc(seatName(2)) + '. Bots fill any empty chair.</div>'));
        const b1 = el('button', 'display:block;width:100%;text-align:left;border-radius:18px;border:1.5px solid rgba(255,255,255,.22);padding:14px;color:#fff;font:inherit;cursor:pointer;box-sizing:border-box;flex:none;' +
          'background:linear-gradient(135deg,rgba(251,191,36,.32),rgba(244,114,182,.22))',
          '<div style="font-size:19px;font-weight:900">Fib Finder</div>' +
          '<div style="font-size:12.5px;font-weight:600;line-height:1.4;opacity:.92;margin-top:4px">A strange-but-true question. Everyone invents a fake answer, then the table votes on which one is real. +2 for spotting the truth, +1 for every vote your fake steals.</div>' +
          '<div style="font-size:10.5px;font-weight:800;letter-spacing:.1em;opacity:.7;margin-top:8px">BLUFF · VOTE · REVEAL</div>');
        b1.addEventListener('click', () => startGame('fib'));
        w.appendChild(b1);
        const b2 = el('button', 'display:block;width:100%;text-align:left;border-radius:18px;border:1.5px solid rgba(255,255,255,.22);padding:14px;color:#fff;font:inherit;cursor:pointer;box-sizing:border-box;flex:none;' +
          'background:linear-gradient(135deg,rgba(56,189,248,.32),rgba(129,140,248,.24))',
          '<div style="font-size:19px;font-weight:900">Odd One Out</div>' +
          '<div style="font-size:12.5px;font-weight:600;line-height:1.4;opacity:.92;margin-top:4px">Two seats get one word, one seat gets a different word. Everyone gives a one-word clue out loud, then you vote on who is the imposter. +1 for a right vote, +2 if the imposter gets away.</div>' +
          '<div style="font-size:10.5px;font-weight:800;letter-spacing:.1em;opacity:.7;margin-top:8px">PEEK · CLUE · ACCUSE</div>');
        b2.addEventListener('click', () => startGame('odd'));
        w.appendChild(b2);
      }

      function renderWait(text) {
        const w = wrap();
        w.appendChild(el('div', 'flex:1;display:flex;align-items:center;justify-content:center;min-height:120px',
          '<div style="font-size:17px;font-weight:800;text-align:center;opacity:.9;line-height:1.4;padding:0 14px">' + esc(text) + '</div>'));
      }

      function renderFibIn(seat) {
        const f = FIB[st.qi];
        api.setStatus(seatName(seat) + ' — write a fake answer');
        const w = wrap();
        w.appendChild(topRow('Fib Finder', 'Round 1 of 1'));
        w.appendChild(box('<div style="font-size:clamp(16px,4.6vw,20px);font-weight:800;line-height:1.32;text-align:center">' + esc(f[0]) + '</div>'));
        w.appendChild(el('div', 'font-size:13px;font-weight:800;text-align:center;flex:none', esc(seatName(seat)) + ', write a fake answer'));
        if (api.mode !== 'ai') {
          w.appendChild(el('div', 'font-size:11.5px;text-align:center;opacity:.72;flex:none;margin-top:-4px', 'Everyone else — look away while ' + esc(seatName(seat)) + ' types'));
        }
        const inp = el('input', 'width:100%;box-sizing:border-box;padding:13px 13px;border-radius:14px;border:1.5px solid rgba(255,255,255,.3);' +
          'background:rgba(0,0,0,.28);color:#fff;font:inherit;font-size:16px;font-weight:700;outline:none;flex:none');
        inp.type = 'text'; inp.maxLength = 44; inp.placeholder = 'Your fake answer…'; inp.autocomplete = 'off';
        inp.setAttribute('autocapitalize', 'sentences');
        w.appendChild(inp);
        const btn = goldBtn('Lock it in');
        const go = () => fibSubmit(seat, inp.value);
        btn.addEventListener('click', go);
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
        w.appendChild(btn);
        w.appendChild(el('div', 'font-size:11.5px;text-align:center;opacity:.7;flex:none;line-height:1.4', 'It has to be wrong, but convincing enough to fool the table.'));
        setTimeout(() => { try { inp.focus(); } catch (e) { /* ignore */ } }, 50);
      }

      function renderFibVote(seat) {
        const f = FIB[st.qi], ord = st.fib.ord;
        api.setStatus(seatName(seat) + ' — vote for the real answer');
        const w = wrap();
        w.appendChild(topRow('Fib Finder · Vote', seatName(seat)));
        w.appendChild(box('<div style="font-size:13px;font-weight:800;line-height:1.35;text-align:center">' + esc(f[0]) + '</div>', 'padding:10px 12px'));
        w.appendChild(el('div', 'font-size:12px;font-weight:800;letter-spacing:.08em;opacity:.82;text-align:center;flex:none', 'WHICH ANSWER IS THE TRUTH?'));
        for (let i = 0; i < ord.length; i++) {
          const code = ord[i];
          const own = code === seat;
          const b = optBtn(letterBadge(LETTERS[i]) + '<span style="flex:1;line-height:1.3">' + esc(fibText(code)) + '</span>' +
            (own ? '<span style="font-size:9.5px;font-weight:900;letter-spacing:.06em;opacity:.8">YOURS</span>' : ''), own);
          if (!own) b.addEventListener('click', () => fibVote(seat, i));
          w.appendChild(b);
        }
        w.appendChild(el('div', 'font-size:11.5px;text-align:center;opacity:.72;flex:none;line-height:1.4', 'You cannot vote for your own bluff.'));
      }

      function renderFibReveal() {
        const f = FIB[st.qi], ord = st.fib.ord, votes = st.fib.votes, pts = st.fib.pts || [0, 0, 0];
        api.setStatus('The reveal');
        const w = wrap();
        w.appendChild(topRow('Fib Finder · The reveal', 'Round 1 of 1'));
        w.appendChild(box('<div style="font-size:12.5px;font-weight:700;line-height:1.35;text-align:center;opacity:.92">' + esc(f[0]) + '</div>', 'padding:9px 12px'));
        for (let i = 0; i < ord.length; i++) {
          const code = ord[i];
          const real = code === -1;
          const voters = [];
          for (let s = 0; s < 3; s++) if (votes[s] === i) voters.push(seatName(s));
          const author = real ? 'The real answer' : seatName(code) + "'s bluff";
          let note;
          if (real) note = voters.length ? 'Spotted by ' + voters.join(', ') : 'Nobody found it';
          else note = voters.length ? 'Fooled ' + voters.join(', ') : 'Nobody fell for it';
          const gainTxt = real ? (voters.length ? '+2 each' : '+0') : '+' + voters.length + ' to ' + seatName(code);
          w.appendChild(el('div', 'flex:none;border-radius:14px;padding:10px 12px;border:1.5px solid ' + (real ? '#4ade80' : 'rgba(255,255,255,.18)') + ';background:' + (real ? 'rgba(22,163,74,.32)' : 'rgba(255,255,255,.08)'),
            '<div style="display:flex;gap:8px;align-items:flex-start">' +
              '<div style="flex:1;min-width:0">' +
                '<div style="font-size:14.5px;font-weight:800;line-height:1.3">' + esc(fibText(code)) + '</div>' +
                '<div style="font-size:11px;opacity:.78;margin-top:2px">' + esc(author) + ' · ' + esc(note) + '</div>' +
              '</div>' +
              '<div style="flex:none;font-size:10.5px;font-weight:800;text-align:right;max-width:38%;line-height:1.3;opacity:.95">' + esc(gainTxt) + '</div>' +
            '</div>'));
        }
        const lines = [];
        for (let s = 0; s < 3; s++) lines.push(seatName(s) + ' +' + pts[s]);
        w.appendChild(el('div', 'flex:none;text-align:center;font-size:12px;font-weight:700;opacity:.88;line-height:1.5',
          esc(lines.join('  ·  ')) + '<br><span style="opacity:.8">Match score: ' + esc(seatName(0)) + ' ' + st.s[0] + ' – ' + st.s[1] + ' ' + esc(seatName(1)) + '</span>'));
        const btn = goldBtn('See result');
        btn.addEventListener('click', () => revealContinue());
        w.appendChild(btn);
      }

      function renderOddView(seat) {
        api.setStatus(seatName(seat) + ' — secret word');
        const w = wrap();
        w.appendChild(topRow('Odd One Out', 'Secret word'));
        w.appendChild(el('div', 'text-align:center;font-size:12px;opacity:.82;flex:none;line-height:1.4', 'Only ' + esc(seatName(seat)) + ' should be looking at the screen right now.'));
        w.appendChild(el('div', 'flex:1;display:flex;align-items:center;justify-content:center;min-height:100px',
          '<div style="font-size:clamp(30px,10vw,46px);font-weight:900;letter-spacing:.02em;text-align:center;background:rgba(255,255,255,.1);border:1.5px solid rgba(255,255,255,.28);border-radius:22px;padding:24px 28px">' + esc(oddWord(seat)) + '</div>'));
        w.appendChild(el('div', 'font-size:11.5px;text-align:center;opacity:.72;flex:none;line-height:1.4', 'Remember it — you will give a one-word clue out loud in a moment.'));
        const btn = goldBtn('Got it — hide my word');
        btn.addEventListener('click', () => oddSeen(seat));
        w.appendChild(btn);
      }

      function clueRows() {
        const rows = el('div', 'display:flex;flex-direction:column;gap:6px;flex:none');
        for (let s = 0; s < 3; s++) {
          const given = st.clues[s] != null;
          const txt = !given ? '…' : (st.clues[s] === '' ? 'spoken out loud' : st.clues[s]);
          rows.appendChild(el('div', 'display:flex;gap:8px;align-items:baseline;border-radius:11px;padding:8px 10px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);' + (s === st.fcs && st.ph === 'odd-clue' ? 'outline:1.5px solid rgba(253,224,71,.8);' : ''),
            '<span style="flex:none;font-size:11px;font-weight:900;letter-spacing:.05em;text-transform:uppercase;opacity:.75;min-width:74px">' + esc(seatName(s)) + '</span>' +
            '<span style="flex:1;font-size:14px;font-weight:800;line-height:1.3' + (given ? '' : ';opacity:.35') + '">' + esc(txt) + '</span>'));
        }
        return rows;
      }

      function renderOddClue(seat) {
        const w = wrap();
        w.appendChild(topRow('Odd One Out · Clues', 'Seat ' + (seat + 1) + ' of 3'));
        w.appendChild(clueRows());
        w.appendChild(el('div', 'flex:1;display:flex;align-items:center;justify-content:center;min-height:70px',
          '<div style="text-align:center;padding:0 10px"><div style="font-size:clamp(16px,4.6vw,20px);font-weight:900;line-height:1.3">' + esc(seatName(seat)) + ', give a one-word clue</div>' +
          '<div style="font-size:12px;opacity:.78;margin-top:6px;line-height:1.4">Say it out loud — one word, don\'t make it too easy.</div></div>'));
        const btn = goldBtn('Clue given');
        btn.addEventListener('click', () => oddClueDone(seat));
        w.appendChild(btn);
        api.setStatus(seatName(seat) + ' — give a one-word clue out loud');
      }

      function renderOddVote(seat) {
        api.setStatus(seatName(seat) + ' — who is the imposter?');
        const w = wrap();
        w.appendChild(topRow('Odd One Out · Vote', seatName(seat)));
        w.appendChild(clueRows());
        w.appendChild(el('div', 'font-size:12.5px;font-weight:800;letter-spacing:.08em;opacity:.85;text-align:center;flex:none;margin-top:2px', 'WHO IS THE IMPOSTER?'));
        for (let s = 0; s < 3; s++) {
          if (s === seat) continue;
          const b = optBtn(letterBadge(String(s + 1)) + '<span style="flex:1">' + esc(seatName(s)) + '</span><span style="font-size:10.5px;font-weight:800;opacity:.7">accuse</span>', false);
          b.addEventListener('click', () => oddVote(seat, s));
          w.appendChild(b);
        }
      }

      function renderOddReveal() {
        const o = st.odd || { tally: [0, 0, 0], pts: [0, 0, 0], caught: false };
        const p = ODD[st.oi], imp = st.imp;
        api.setStatus('The reveal');
        const w = wrap();
        w.appendChild(topRow('Odd One Out · The reveal', 'Round 1 of 1'));
        w.appendChild(el('div', 'text-align:center;flex:none;padding:4px 0 2px',
          '<div style="font-size:clamp(18px,5.2vw,23px);font-weight:900;line-height:1.3">' + esc(seatName(imp)) + ' was the imposter</div>' +
          '<div style="font-size:12px;opacity:.8;margin-top:4px">' + (o.caught ? 'The table caught them.' : 'The imposter got away with it (+2).') + '</div>'));
        w.appendChild(el('div', 'display:flex;gap:8px;flex:none',
          '<div style="flex:1;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.18);border-radius:14px;padding:10px;text-align:center"><div style="font-size:10px;font-weight:800;letter-spacing:.08em;opacity:.7">THE TABLE HAD</div><div style="font-size:17px;font-weight:900;margin-top:2px">' + esc(p.a) + '</div></div>' +
          '<div style="flex:1;background:rgba(244,63,94,.22);border:1px solid rgba(251,113,133,.5);border-radius:14px;padding:10px;text-align:center"><div style="font-size:10px;font-weight:800;letter-spacing:.08em;opacity:.75">IMPOSTER HAD</div><div style="font-size:17px;font-weight:900;margin-top:2px">' + esc(p.b) + '</div></div>'));
        w.appendChild(clueRows());
        const vl = el('div', 'display:flex;flex-direction:column;gap:5px;flex:none');
        for (let s = 0; s < 3; s++) {
          const t = st.votes[s];
          const hit = t === imp;
          vl.appendChild(el('div', 'display:flex;justify-content:space-between;gap:8px;font-size:12.5px;font-weight:700;padding:6px 10px;border-radius:10px;background:rgba(255,255,255,.06)',
            '<span>' + esc(seatName(s)) + ' accused ' + esc(t != null ? seatName(t) : '—') + '</span><span style="font-weight:900;color:' + (hit ? '#4ade80' : 'rgba(255,255,255,.55)') + '">' + (hit ? '+1' : 'missed') + '</span>'));
        }
        w.appendChild(vl);
        const lines = [];
        for (let s = 0; s < 3; s++) lines.push(seatName(s) + ' +' + o.pts[s]);
        w.appendChild(el('div', 'flex:none;text-align:center;font-size:12px;font-weight:700;opacity:.88;line-height:1.5',
          esc(lines.join('  ·  ')) + '<br><span style="opacity:.8">Match score: ' + esc(seatName(0)) + ' ' + st.s[0] + ' – ' + st.s[1] + ' ' + esc(seatName(1)) + '</span>'));
        const btn = goldBtn('See result');
        btn.addEventListener('click', () => revealContinue());
        w.appendChild(btn);
      }

      /* ---------- actions ---------- */
      function startGame(gn) {
        if (st.gn || locked) return;
        locked = true;
        const r = PD.rng(PD.hash('pdstart|' + gn + '|' + st.sd));
        st.gn = gn; st.s = [0, 0]; st.over = false; st.fcs = 0; st.t = 0;
        st.fib = { ans: [null, null, null], votes: [null, null, null], ord: [], pts: null, gain: [0, 0] };
        st.votes = [null, null, null]; st.clues = [null, null, null]; st.odd = null;
        if (gn === 'fib') {
          st.qi = Math.floor(r() * FIB.length);
          const ord = [-1, 0, 1, 2];
          for (let i = 3; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = ord[i]; ord[i] = ord[j]; ord[j] = t; }
          st.fib.ord = ord;
          st.ph = 'fib-in';
        } else {
          st.oi = Math.floor(r() * ODD.length);
          st.imp = Math.floor(r() * 3);
          st.ph = 'odd-view';
        }
        api.sfx('tap'); api.haptic(8);
        advance();
      }

      function stepDone() {
        st.fcs++;
        if (st.fcs > 2) {
          if (st.ph === 'fib-in') { st.ph = 'fib-vote'; st.fcs = 0; }
          else if (st.ph === 'fib-vote') { fibScore(); st.ph = 'fib-reveal'; st.fcs = 0; }
          else if (st.ph === 'odd-view') { st.ph = 'odd-clue'; st.fcs = 0; }
          else if (st.ph === 'odd-clue') { st.ph = 'odd-vote'; st.fcs = 0; }
          else if (st.ph === 'odd-vote') { oddScore(); st.ph = 'odd-reveal'; st.fcs = 0; }
        }
        advance();
      }

      function fibSubmit(seat, text) {
        text = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 44);
        if (st.ph !== 'fib-in' || st.fcs !== seat) return;
        if (!text) { api.toast('Type a fake answer first'); return; }
        if (locked) return;
        locked = true;
        st.fib.ans[seat] = text;
        api.sfx('tap'); api.haptic(10);
        stepDone();
      }
      function fibVote(seat, oi) {
        if (st.ph !== 'fib-vote' || st.fcs !== seat || locked) return;
        if (st.fib.ord[oi] === seat) { api.toast("You can't vote for your own bluff"); return; }
        locked = true;
        st.fib.votes[seat] = oi;
        api.sfx('tap'); api.haptic(10);
        stepDone();
      }
      function oddSeen(seat) {
        if (st.ph !== 'odd-view' || st.fcs !== seat || locked) return;
        locked = true;
        api.sfx('tap'); api.haptic(10);
        stepDone();
      }
      function oddClueDone(seat) {
        if (st.ph !== 'odd-clue' || st.fcs !== seat || locked) return;
        locked = true;
        st.clues[seat] = '';
        api.sfx('tap'); api.haptic(8);
        stepDone();
      }
      function oddVote(seat, target) {
        if (st.ph !== 'odd-vote' || st.fcs !== seat || locked) return;
        if (target === seat) { api.toast("You can't accuse yourself"); return; }
        locked = true;
        st.votes[seat] = target;
        api.sfx('tap'); api.haptic(10);
        stepDone();
      }
      function revealContinue() {
        if (st.ph === 'fib-reveal' || st.ph === 'odd-reveal') finish();
      }
      function finish() {
        if (st.over) return;
        st.over = true; gen++;
        const w = st.s[0] > st.s[1] ? 0 : st.s[1] > st.s[0] ? 1 : null;
        api.sfx(api.mode === 'ai' ? (w === 0 ? 'win' : w === 1 ? 'lose' : 'win') : 'win');
        const detail = (st.gn === 'fib' ? 'Fib Finder' : 'Odd One Out') + ' · ' + st.s[0] + ' – ' + st.s[1] + ' points';
        api.setStatus('');
        api.gameOver({ winner: w, detail: detail });
      }

      function botStep(seat) {
        if (st.ph === 'fib-in') { locked = true; st.fib.ans[seat] = botBluff(seat); api.sfx('tap'); stepDone(); }
        else if (st.ph === 'fib-vote') { locked = true; st.fib.votes[seat] = botFibVote(seat); api.sfx('tap'); stepDone(); }
        else if (st.ph === 'odd-clue') { locked = true; st.clues[seat] = botClue(seat); api.sfx('tap'); stepDone(); }
        else if (st.ph === 'odd-vote') { locked = true; st.votes[seat] = botOddVote(seat); api.sfx('tap'); stepDone(); }
      }

      function renderHuman(seat) {
        if (st.ph === 'fib-in') renderFibIn(seat);
        else if (st.ph === 'fib-vote') renderFibVote(seat);
        else if (st.ph === 'odd-view') renderOddView(seat);
        else if (st.ph === 'odd-clue') renderOddClue(seat);
        else if (st.ph === 'odd-vote') renderOddVote(seat);
      }

      async function advance() {
        gen++; const g = gen; locked = false;
        if (st.over) return;
        hud();
        if (!st.gn) { renderMenu(); return; }
        if (st.ph === 'fib-reveal') { renderFibReveal(); return; }
        if (st.ph === 'odd-reveal') { renderOddReveal(); return; }
        const seat = st.fcs;
        if (seat > 2) return;
        if (isBotSeat(seat)) {
          if (st.ph === 'odd-view') {
            st.fcs++;
            if (st.fcs > 2) { st.ph = 'odd-clue'; st.fcs = 0; }
            advance();
            return;
          }
          renderWait(seatName(seat) + ' is thinking…');
          api.setStatus(seatName(seat) + ' is thinking…');
          await api.wait(720 + ((st.sd + seat * 37 + st.fcs * 53) % 420));
          if (!api.alive || g !== gen || st.over) return;
          botStep(seat);
          return;
        }
        const own = seatOwner(seat);
        if (api.mode !== 'ai' && shownOwner !== null && own !== shownOwner) {
          renderWait('Pass the device to ' + seatName(seat) + '…');
          const r = await api.betweenTurns(snap(), own);
          if (!api.alive || g !== gen || r === 'blocked') return;
        }
        shownOwner = own; st.t = own; hud();
        renderHuman(seat);
      }

      /* ---------- hooks + boot ---------- */
      window.__party = {
        st: st, advance: advance, startGame: startGame, fibSubmit: fibSubmit, fibVote: fibVote,
        oddSeen: oddSeen, oddClueDone: oddClueDone, oddVote: oddVote, revealContinue: revealContinue, finish: finish,
        botBluff: botBluff, botFibVote: botFibVote, botClue: botClue, botOddVote: botOddVote,
        fibScore: fibScore, oddScore: oddScore, fibText: fibText, oddWord: oddWord,
        FIB: FIB, ODD: ODD, freshState: freshState, normState: normState, snap: snap,
        info: () => ({ ph: st.ph, fcs: st.fcs, locked: locked, gen: gen, shownOwner: shownOwner, gn: st.gn, over: st.over })
      };

      hud();
      if (st.over) return;
      if (!st.gn) renderMenu();
      else advance();
    }
  };
})();
