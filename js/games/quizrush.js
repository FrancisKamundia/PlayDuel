/* PlayDuel — Quiz Rush: seven seeded multiple-choice questions, both players get the same set */
(function () {
  'use strict';
  const ROUNDS = 7;
  // [question, [four options], index of the right option]
  const BANK = [
    ['Which planet is known as the Red Planet?', ['Mars', 'Venus', 'Jupiter', 'Mercury'], 0],
    ['How many continents are there on Earth?', ['5', '6', '7', '8'], 2],
    ['What is the largest ocean on Earth?', ['Pacific', 'Atlantic', 'Indian', 'Arctic'], 0],
    ['Which gas do plants take from the air to make food?', ['Carbon dioxide', 'Oxygen', 'Nitrogen', 'Hydrogen'], 0],
    ['How many strings does a standard guitar have?', ['6', '4', '5', '7'], 0],
    ['What is the capital of Kenya?', ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru'], 0],
    ['Which is the fastest land animal?', ['Cheetah', 'Lion', 'Horse', 'Greyhound'], 0],
    ['Water boils at what temperature at sea level?', ['100 °C', '90 °C', '110 °C', '80 °C'], 0],
    ['How many players from each football team start on the pitch?', ['11', '10', '12', '9'], 0],
    ['Which is the longest river in Africa?', ['Nile', 'Congo', 'Niger', 'Zambezi'], 0],
    ['What does "WWW" stand for?', ['World Wide Web', 'World Web Wide', 'Wide World Web', 'Web World Wide'], 0],
    ['Which shape has eight sides?', ['Octagon', 'Hexagon', 'Pentagon', 'Heptagon'], 0],
    ['What is the hardest natural substance on Earth?', ['Diamond', 'Gold', 'Iron', 'Quartz'], 0],
    ['How many minutes are in a full day?', ['1440', '1200', '1240', '2400'], 0],
    ['Which country gifted the Statue of Liberty to the USA?', ['France', 'England', 'Spain', 'Italy'], 0],
    ['What is the smallest prime number?', ['2', '1', '3', '0'], 0],
    ['Which instrument has 88 keys?', ['Piano', 'Organ', 'Accordion', 'Harp'], 0],
    ['What is the chemical symbol for gold?', ['Au', 'Ag', 'Gd', 'Go'], 0],
    ['Which planet has the most moons?', ['Saturn', 'Jupiter', 'Uranus', 'Neptune'], 0],
    ['In which sport is "love" a score?', ['Tennis', 'Cricket', 'Golf', 'Rugby'], 0],
    ['What is the largest mammal in the world?', ['Blue whale', 'African elephant', 'Giraffe', 'Hippopotamus'], 0],
    ['How many colours are in a rainbow?', ['7', '5', '6', '8'], 0],
    ['Which language has the most native speakers?', ['Mandarin Chinese', 'English', 'Spanish', 'Hindi'], 0],
    ['What is the capital of Japan?', ['Tokyo', 'Osaka', 'Kyoto', 'Nagoya'], 0],
    ['Which of these is made by bees?', ['Honey', 'Silk', 'Rubber', 'Butter'], 0],
    ['How many teeth does an adult human usually have?', ['32', '28', '30', '36'], 0],
    ['What is 9 × 8?', ['72', '64', '81', '68'], 0],
    ['Which sea creature has eight arms?', ['Octopus', 'Squid', 'Jellyfish', 'Starfish'], 0],
    ['What is the largest planet in our solar system?', ['Jupiter', 'Saturn', 'Neptune', 'Earth'], 0],
    ['Which month has 29 days in a leap year?', ['February', 'March', 'April', 'January'], 0],
    ['What is the fear of heights called?', ['Acrophobia', 'Claustrophobia', 'Arachnophobia', 'Hydrophobia'], 0],
    ['Which organ pumps blood around the body?', ['Heart', 'Lungs', 'Liver', 'Kidneys'], 0],
    ['Which country hosted the 2022 FIFA World Cup?', ['Qatar', 'Russia', 'Brazil', 'South Africa'], 0],
    ['What is the capital of Australia?', ['Canberra', 'Sydney', 'Melbourne', 'Perth'], 0],
    ['Who proposed the theory of relativity?', ['Albert Einstein', 'Isaac Newton', 'Galileo Galilei', 'Marie Curie'], 0],
    ['How many degrees are in a right angle?', ['90', '45', '180', '60'], 0],
    ['Which metal is liquid at room temperature?', ['Mercury', 'Iron', 'Aluminium', 'Zinc'], 0],
    ['What is the past tense of "go"?', ['Went', 'Goed', 'Gone', 'Going'], 0],
    ['Which Indian festival is known as the Festival of Lights?', ['Diwali', 'Holi', 'Eid', 'Onam'], 0],
    ['How many faces does a cube have?', ['6', '4', '8', '12'], 0],
    ['Which is the largest hot desert in the world?', ['Sahara', 'Gobi', 'Kalahari', 'Mojave'], 0],
    ['What is the main gas in Earth\'s atmosphere?', ['Nitrogen', 'Oxygen', 'Carbon dioxide', 'Argon'], 0],
    ['Who painted the Mona Lisa?', ['Leonardo da Vinci', 'Vincent van Gogh', 'Pablo Picasso', 'Michelangelo'], 0],
    ['How many legs does a spider have?', ['8', '6', '10', '4'], 0],
    ['Which country has the largest population in the world?', ['India', 'China', 'USA', 'Indonesia'], 0],
    ['What does a barometer measure?', ['Air pressure', 'Temperature', 'Wind speed', 'Humidity'], 0],
    ['Which chess piece moves only diagonally?', ['Bishop', 'Rook', 'Knight', 'King'], 0],
    ['How many zeros are in one million?', ['6', '5', '7', '4'], 0],
    ['Which continent is Egypt in?', ['Africa', 'Asia', 'Europe', 'Oceania'], 0],
    ['Water freezes at what temperature in Fahrenheit?', ['32 °F', '0 °F', '100 °F', '64 °F'], 0],
    ['Which solfege note comes right after "do"?', ['Re', 'Mi', 'Fa', 'So'], 0],
    ['What is the tallest mountain above sea level?', ['Mount Everest', 'K2', 'Kilimanjaro', 'Denali'], 0],
    ['Which animal is called the "ship of the desert"?', ['Camel', 'Horse', 'Llama', 'Donkey'], 0],
    ['Which of these is a mammal?', ['Dolphin', 'Shark', 'Octopus', 'Penguin'], 0],
    ['Who wrote "Romeo and Juliet"?', ['William Shakespeare', 'Charles Dickens', 'Jane Austen', 'Mark Twain'], 0],
    ['What is the largest internal organ in the human body?', ['Liver', 'Heart', 'Lungs', 'Stomach'], 0],
    ['Which month comes right after June?', ['July', 'August', 'May', 'September'], 0],
    ['What is 25% of 200?', ['50', '25', '75', '100'], 0],
    ['What is the currency of Japan?', ['Yen', 'Won', 'Yuan', 'Ringgit'], 0],
    ['Which vitamin does the body make mostly from sunlight?', ['Vitamin D', 'Vitamin C', 'Vitamin A', 'Vitamin B12'], 0],
    ['How many players are on a basketball team on court?', ['5', '6', '7', '4'], 0],
    ['Which is the largest country by land area?', ['Russia', 'Canada', 'China', 'USA'], 0]
  ];

  // Deterministic option order for a question inside one match seed, shared by both devices.
  function optionOrder(qi, sd) {
    const r = PD.rng(PD.hash('qr|' + qi + '|' + sd));
    const idx = [0, 1, 2, 3];
    for (let i = 3; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const t = idx[i]; idx[i] = idx[j]; idx[j] = t;
    }
    return idx; // optionOrder[displayPos] = original option index
  }
  function packQuestions(sd) {
    const r = PD.rng(PD.hash('qrpack|' + sd));
    const idx = BANK.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const t = idx[i]; idx[i] = idx[j]; idx[j] = t;
    }
    return idx.slice(0, ROUNDS);
  }
  function freshState(seed) {
    const sd = (seed >>> 0) || 1;
    return { sd: sd, q: packQuestions(sd), s: [0, 0], t: 0, i: 0, dn: [false, false] };
  }
  function norm(s) {
    if (!s || !Array.isArray(s.q) || s.q.length !== ROUNDS || !Array.isArray(s.s) || !Array.isArray(s.dn)) return null;
    if (s.q.some(i => typeof i !== 'number' || i < 0 || i >= BANK.length)) return null;
    if ((s.t !== 0 && s.t !== 1) || typeof s.i !== 'number' || s.i < 0 || s.i >= ROUNDS) return null;
    return s;
  }

  window.PD_GAMES = window.PD_GAMES || {};
  window.PD_GAMES.quizrush = {
    id: 'quizrush',
    newState(seed) { return freshState(seed); },
    mount(stage, api) {
      const st = norm(api.state) || freshState(api.seed);
      let locked = false;
      let aiBusy = false;
      const isAiTurn = () => api.mode === 'ai' && st.t === 1;
      const snap = () => ({ sd: st.sd, q: st.q.slice(), s: st.s.slice(), t: st.t, i: st.i, dn: st.dn.slice() });

      function updHud() {
        api.setScores([st.s[0], st.s[1]]);
        api.setLabel(0, st.dn[0] ? 'done' : 'round ' + (st.i + 1) + '/' + ROUNDS);
        api.setLabel(1, st.dn[1] ? 'done' : (st.dn[0] ? 'round ' + (st.i + 1) + '/' + ROUNDS : 'waiting'));
      }
      function render(extra) {
        extra = extra || {};
        const qi = st.q[st.i];
        const q = BANK[qi];
        const order = optionOrder(qi, st.sd);
        const wrap = document.createElement('div');
        wrap.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;gap:9px;padding:13px 13px 12px;' +
          'background:radial-gradient(120% 90% at 50% 0%,#5b21b6 0%,#312e81 55%,#1e1b4b 100%);color:#fff;' +
          'font-family:-apple-system,system-ui,sans-serif;overflow:hidden;box-sizing:border-box';
        const top = document.createElement('div');
        top.style.cssText = 'display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;opacity:.9;padding:0 2px';
        top.innerHTML = '<span>Question ' + (st.i + 1) + ' / ' + ROUNDS + '</span><span>⭐ ' + st.s[st.t] + ' correct</span>';
        wrap.appendChild(top);
        const bar = document.createElement('div');
        bar.style.cssText = 'height:6px;border-radius:6px;background:rgba(255,255,255,.16);overflow:hidden;flex:none';
        bar.innerHTML = '<div style="height:100%;width:' + Math.round((st.i / ROUNDS) * 100) + '%;background:linear-gradient(90deg,#fbbf24,#fb7185);border-radius:6px"></div>';
        wrap.appendChild(bar);
        const qbox = document.createElement('div');
        qbox.style.cssText = 'flex:1;min-height:0;display:flex;align-items:center;justify-content:center';
        qbox.innerHTML = '<div style="width:100%;background:rgba(255,255,255,.10);border:1px solid rgba(255,255,255,.20);border-radius:18px;' +
          'padding:14px 15px;font-size:clamp(16px,4.7vw,21px);font-weight:800;line-height:1.32;text-align:center" id="qrQ">' + PD.esc(q[0]) + '</div>';
        wrap.appendChild(qbox);
        const opts = document.createElement('div');
        opts.id = 'qrOpts';
        opts.style.cssText = 'display:flex;flex-direction:column;gap:8px;flex:none';
        const letters = ['A', 'B', 'C', 'D'];
        order.forEach((orig, pos) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.dataset.pos = pos;
          b.className = 'qr-opt';
          let bg = 'rgba(255,255,255,.14)', bd = 'rgba(255,255,255,.22)', fg = '#fff';
          if (extra.picked != null) {
            if (orig === q[2]) { bg = '#16a34a'; bd = '#4ade80'; }
            else if (pos === extra.picked) { bg = '#be123c'; bd = '#fb7185'; }
            else bg = 'rgba(255,255,255,.07)';
          }
          b.style.cssText = 'display:flex;align-items:center;gap:10px;width:100%;padding:11px 12px;border-radius:14px;border:1.5px solid ' + bd + ';' +
            'background:' + bg + ';color:' + fg + ';font:inherit;font-size:15px;font-weight:700;text-align:left;cursor:pointer;transition:transform .08s,background .15s';
          b.innerHTML = '<span style="flex:none;width:24px;height:24px;border-radius:8px;background:rgba(0,0,0,.22);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:900">' + letters[pos] + '</span><span>' + PD.esc(q[1][orig]) + '</span>';
          if (extra.picked == null && !extra.lock) b.addEventListener('click', () => answer(pos));
          opts.appendChild(b);
        });
        wrap.appendChild(opts);
        stage.innerHTML = '';
        stage.appendChild(wrap);
      }
      function banner(text, color) {
        const d = document.createElement('div');
        d.id = 'qrBan';
        d.style.cssText = 'position:absolute;left:0;right:0;bottom:10px;display:flex;justify-content:center;pointer-events:none';
        d.innerHTML = '<span style="background:' + color + ';color:#fff;font-weight:900;font-size:13px;padding:7px 14px;border-radius:999px;box-shadow:0 6px 18px rgba(0,0,0,.35)">' + PD.esc(text) + '</span>';
        const w = stage.firstChild;
        if (w) w.appendChild(d);
      }

      /* ---------- flow ---------- */
      function beginTurn() {
        locked = false;
        if (st.dn[0] && st.dn[1]) { finish(); return; }
        api.setTurn(st.t);
        updHud();
        if (isAiTurn()) { aiTurn(); return; }
        render();
        api.setStatus((api.mode === 'pass' ? api.names[st.t] + ' — ' : '') + 'Pick the right answer — question ' + (st.i + 1) + ' of ' + ROUNDS);
      }
      async function answer(pos) {
        if (locked || isAiTurn()) return;
        locked = true;
        const qi = st.q[st.i];
        const q = BANK[qi];
        const order = optionOrder(qi, st.sd);
        const correct = order[pos] === q[2];
        if (correct) st.s[st.t]++;
        render({ picked: pos, lock: true });
        if (correct) { api.sfx('score'); api.haptic(14); banner('Correct!', '#16a34a'); }
        else { api.sfx('err'); api.haptic(20); banner('Not quite', '#be123c'); }
        updHud();
        await api.wait(correct ? 800 : 1150);
        if (!api.alive) return;
        st.i++;
        if (st.i >= ROUNDS) { endRun(); return; }
        locked = false;
        render();
        api.setStatus('Question ' + (st.i + 1) + ' of ' + ROUNDS);
      }
      async function aiTurn() {
        if (aiBusy) return;
        aiBusy = true;
        locked = true;
        api.setStatus(api.names[1] + ' is thinking…');
        const think = 500 + Math.round(api.rand() * 500);
        await api.wait(think);
        if (!api.alive) return;
        for (let k = 0; k < ROUNDS; k++) {
          const ok = api.rand() < 0.6;
          if (ok) st.s[1]++;
          st.i = k;
          updHud();
          const qi = st.q[k];
          const rightAt = optionOrder(qi, st.sd).indexOf(BANK[qi][2]);
          render({ picked: ok ? rightAt : -1, lock: true });
          await api.wait(330);
          if (!api.alive) return;
        }
        aiBusy = false;
        st.i = ROUNDS - 1;
        endRun();
      }
      async function endRun() {
        if (st.dn[0] && st.dn[1]) return;
        const me = st.t;
        st.dn[me] = true;
        updHud();
        if (st.dn[0] && st.dn[1]) { finish(); return; }
        locked = true;
        api.setStatus(me === 0 ? 'Done — ' + st.s[0] + ' correct. Over to ' + api.names[1] + '.' : '');
        await api.wait(500);
        if (!api.alive) return;
        st.t = 1 - me;
        st.i = 0;
        const r = await api.betweenTurns(snap(), st.t);
        if (!api.alive) return;
        if (r === 'blocked') return;
        beginTurn();
      }
      function finish() {
        locked = true;
        const w = st.s[0] > st.s[1] ? 0 : st.s[1] > st.s[0] ? 1 : null;
        api.sfx('win');
        api.gameOver({ winner: w, detail: st.s[0] + ' – ' + st.s[1] + ' correct answers' });
      }

      window.__qr = { st: st, answer: answer, beginTurn: beginTurn, BANK: BANK, optionOrder: optionOrder };
      beginTurn();
    }
  };
})();
