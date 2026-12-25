/* PlayDuel — game catalog (shared by hub + game shell dialog) */
(function () {
  'use strict';
  const PD = window.PD;
  PD.CATALOG = [
    {
      id: 'cuppong', name: 'Cup Pong', tag: 'Flick, bounce, sink',
      c1: '#ff5f4d', c2: '#ffa23f',
      how: 'Flick the ball toward the other rack. Two throws per turn. Sink all 10 cups to win — bank shots off the rails count.',
      icon: '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="47" cy="13" r="5" fill="#fff"/><path d="M19 22h26l-4.5 30h-17z" fill="#fff"/><ellipse cx="32" cy="22" rx="13" ry="4.2" fill="#fff"/><ellipse cx="32" cy="22" rx="9.2" ry="2.7" fill="#ff7a45"/></svg>'
    },
    {
      id: 'archery', name: 'Archery', tag: 'Read the wind, loose the arrow',
      c1: '#16a34a', c2: '#84cc16',
      how: 'Pull back to aim and loose one arrow per round. Wind changes every round. Three rounds — most points wins, ties go to sudden death.',
      icon: '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="25" cy="37" r="18" fill="#fff"/><circle cx="25" cy="37" r="13" fill="#ef4444"/><circle cx="25" cy="37" r="8.5" fill="#fff"/><circle cx="25" cy="37" r="4" fill="#ef4444"/><path d="M25 37 55 12" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/><path d="M49 9.5 57 10l-1 8" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    },
    {
      id: 'darts', name: 'Darts', tag: 'Three darts, hit the trebles',
      c1: '#9333ea', c2: '#ec4899',
      how: 'Tap or click the board where you want the dart to land. Three darts per turn, three turns each — highest score wins.',
      icon: '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="30" cy="34" r="22" fill="#1f2937"/><circle cx="30" cy="34" r="22" fill="none" stroke="#fff" stroke-width="2.5"/><circle cx="30" cy="34" r="14" fill="#f9fafb"/><circle cx="30" cy="34" r="8" fill="#ef4444"/><circle cx="30" cy="34" r="3.6" fill="#22c55e"/><path d="M30 34 51 13" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/><path d="m45 7 12 3-3 12-4-6-5-3z" fill="#fff"/></svg>'
    },
    {
      id: 'minigolf', name: 'Mini Golf', tag: 'Six holes, fewest strokes',
      c1: '#059669', c2: '#34d399',
      how: 'Pull back from the ball and release to putt. Bounce off walls around the blocks and sink it in as few strokes as you can. Six holes, lowest total wins.',
      icon: '<svg viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="29" cy="47" rx="21" ry="7" fill="#065f46"/><rect x="41" y="12" width="3.6" height="34" rx="1.8" fill="#fff"/><path d="M44.6 14 61 20.5 44.6 27z" fill="#fff"/><circle cx="21" cy="43" r="6" fill="#fff"/></svg>'
    },
    {
      id: 'seabattle', name: 'Sea Battle', tag: 'Hide your fleet, hunt theirs',
      c1: '#2563eb', c2: '#06b6d4',
      how: 'Place your fleet, then take turns firing one shot at the enemy grid. Hit every square of all five ships to win.',
      icon: '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="19" fill="none" stroke="#fff" stroke-width="3.6"/><path d="M32 7v13M32 44v13M7 32h13M44 32h13" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/><circle cx="32" cy="32" r="5" fill="#fff"/></svg>'
    },
    {
      id: 'mancala', name: 'Mancala', tag: 'Sow, capture, go again',
      c1: '#f59e0b', c2: '#fb7185',
      how: 'Tap one of your pits to sow its stones around the board. Land in your store for an extra turn, or in an empty pit to capture. Most stones wins.',
      icon: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="6" y="20" width="52" height="25" rx="11" fill="#fff"/><circle cx="17" cy="32.5" r="4.2" fill="#f59e0b"/><circle cx="27" cy="32.5" r="4.2" fill="#fb7185"/><circle cx="37" cy="32.5" r="4.2" fill="#f59e0b"/><circle cx="47" cy="32.5" r="4.2" fill="#fb7185"/></svg>'
    },
    {
      id: 'basketball', name: 'Basketball', tag: '45 seconds, drain as many as you can',
      c1: '#f97316', c2: '#f43f5e',
      how: 'Drag toward the hoop and release to shoot. 45 seconds on the clock — score more points than your rival. Shots from behind the arc are worth 3.',
      icon: '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="25" cy="35" r="16" fill="#fff"/><path d="M25 19c6.5 8.5 6.5 23.5 0 32M9 35h32M12.5 25c8 6 17 6 25 0M12.5 45c8-6 17-6 25 0" fill="none" stroke="#f97316" stroke-width="2.4"/><path d="M42 20h16M46 20v9h11v-9" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    },
    {
      id: 'quizrush', name: 'Quiz Rush', tag: 'Seven questions, sharpest brain wins',
      c1: '#7c3aed', c2: '#f59e0b',
      how: 'Answer 7 multiple-choice questions. You and your rival get the exact same set — you answer all seven, then it is their turn on the same questions. Most correct answers wins; a tie is a draw.',
      icon: '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="34" r="20" fill="#fff"/><path d="M24.5 27.5c0-4.6 3.3-7.8 7.7-7.8 4.4 0 7.5 2.9 7.5 6.8 0 3-1.7 4.8-4 6.2-2 1.2-2.9 2.3-2.9 4.3" fill="none" stroke="#7c3aed" stroke-width="4.4" stroke-linecap="round"/><circle cx="32.8" cy="45" r="3" fill="#7c3aed"/><path d="M11 9l6 7M53 9l-6 7M8 28h6M50 28h6" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/></svg>'
    },
    {
      id: 'doodleduel', name: 'Doodle Duel', tag: 'Sketch it, guess it, swap roles',
      c1: '#0d9488', c2: '#f97316',
      how: 'You get a secret word and 45 seconds to sketch it with your finger. Then your rival picks which of four words it is — a right guess scores a point for both of you. Two rounds, one drawing each.',
      icon: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M20 40c4-14 10-18 14-8s8 4 12-6" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/><path d="M34 54 40 36l20-24 8 7-20 24z" fill="#fff"/><path d="M34 54l6-18 8 7z" fill="#fde68a"/><path d="M60 12l8 7" stroke="#0d9488" stroke-width="3" stroke-linecap="round"/></svg>'
    },
    {
      id: 'bankshot', name: 'Bank Shot', tag: 'Quick Pool, 8-Ball & 9-Ball on one table',
      c1: '#166534', c2: '#ca8a04',
      how: 'Pull back from the cue ball and release to shoot. Tap the tabs on the table to pick Quick Pool (first to sink five), 8-Ball (clear your group, then the black) or 9-Ball (always hit the lowest ball; sink the nine to win). Scratch and your rival gets ball-in-hand.',
      icon: '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="23" cy="39" r="15" fill="#fff"/><circle cx="23" cy="39" r="6.2" fill="#166534"/><path d="M34 30 57 11" stroke="#fff" stroke-width="3.8" stroke-linecap="round"/><path d="M50 8l9 3-3 9" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    },
    {
      id: 'lanerush', name: 'Lane Rush', tag: '30 seconds, dodge the traffic, go far',
      c1: '#db2777', c2: '#4f46e5',
      how: 'Drag left and right to steer through traffic for 30 seconds — distance is your score. Your rival drives the exact same course, so whoever gets further wins.',
      icon: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="21" y="17" width="22" height="34" rx="8" fill="#fff"/><rect x="26" y="23" width="12" height="10" rx="3" fill="#4f46e5"/><rect x="26" y="39" width="12" height="6" rx="3" fill="#4f46e5"/><circle cx="18.5" cy="25" r="3.6" fill="#fff"/><circle cx="45.5" cy="25" r="3.6" fill="#fff"/><circle cx="18.5" cy="43" r="3.6" fill="#fff"/><circle cx="45.5" cy="43" r="3.6" fill="#fff"/><path d="M32 6v6" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/></svg>'
    },
    {
      id: 'gambit', name: 'Gambit', tag: 'Real chess, full rules, versus the computer or a friend',
      c1: '#78350f', c2: '#d97706',
      how: 'Tap a piece, then tap a highlighted square. Castling, en passant and promotion all work — a pawn that reaches the last rank becomes a queen. Checkmate, stalemate or a bare-king ending finishes the game.',
      icon: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M20 14h7v5h4.5v-5h5v5H41v-5h7v14l-4.5 4v17l4.5 5v5H20v-5l4.5-5V32L20 28z" fill="#fff"/></svg>'
    },
    {
      id: 'wordswarm', name: 'Word Swarm', tag: 'Drag letters, hunt words, 75 seconds', words: true,
      c1: '#1d4ed8', c2: '#22d3ee',
      how: 'Swipe across touching letters (diagonals count) to build words of 3+ letters. Longer words score more: 3 letters = 10, 4 = 20, 5 = 35, 6 = 55, 7 = 80, 8 = 110. You get 75 seconds; your rival plays the same grid.',
      icon: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="7" y="7" width="20" height="20" rx="5" fill="#fff"/><rect x="31" y="7" width="20" height="20" rx="5" fill="#fff" opacity=".8"/><rect x="7" y="31" width="20" height="20" rx="5" fill="#fff" opacity=".8"/><circle cx="41" cy="41" r="9.5" fill="none" stroke="#fff" stroke-width="4.2"/><path d="M48 48l9 9" stroke="#fff" stroke-width="4.6" stroke-linecap="round"/></svg>'
    },
    {
      id: 'tiletangle', name: 'Tile Tangle', tag: 'Crossword showdown from a rack of seven', words: 'full',
      c1: '#be123c', c2: '#fb923c',
      how: 'Tap a tile, then a square, to build a word off the tiles already on the board. Every word you make must be real and connected. Double and triple squares multiply your score; use all seven tiles in one go for +25. When the bag is empty, a pass ends the game.',
      icon: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="8" y="10" width="17" height="17" rx="4" fill="#fff"/><rect x="28" y="10" width="17" height="17" rx="4" fill="#fff"/><rect x="28" y="30" width="17" height="17" rx="4" fill="#fff"/><rect x="48" y="30" width="9" height="17" rx="4" fill="#fff" opacity=".7"/><rect x="8" y="30" width="17" height="17" rx="4" fill="#fff" opacity=".55"/><rect x="28" y="50" width="17" height="7" rx="3" fill="#fff" opacity=".45"/></svg>'
    },
    {
      id: 'chromaclash', name: 'Chroma Clash', tag: 'Shed your hand: four seats, 2v2 partners option',
      c1: '#0f766e', c2: '#e11d48',
      how: 'Match the top card by colour or symbol. Skip, Reverse and +2 hit the next seat, Wild lets you pick the colour. First to play every card wins. Flip the table bar between Classic and 2v2 Partners so you and your partner share a team.',
      icon: '<svg viewBox="0 0 64 64" aria-hidden="true"><g transform="rotate(-16 24 26)"><rect x="12" y="10" width="24" height="34" rx="5" fill="#fff"/><circle cx="24" cy="27" r="6.5" fill="#0f766e"/></g><g transform="rotate(14 42 36)"><rect x="30" y="20" width="24" height="34" rx="5" fill="#fff" opacity=".92"/><path d="M42 28l8 0 0 8-8 0z" fill="#e11d48"/><circle cx="42" cy="44" r="4.4" fill="#e11d48"/></g></svg>'
    },
    {
      id: 'partydeck', name: 'Party Deck', tag: 'Two party games for you, a friend and a bot',
      c1: '#9333ea', c2: '#06b6d4',
      how: 'Fib Finder: invent a fake answer to a strange-but-true question, then vote for the real one — you score for fooling people and for spotting the truth. Odd One Out: three players, one has a different word; give a clue, then catch the imposter. Pick a game on the first screen.',
      icon: '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="21" cy="23" r="11" fill="#fff"/><circle cx="44" cy="28" r="8.5" fill="#fff" opacity=".85"/><path d="M21 34c0 9-7 10-7 17M44 36c0 7 6 8 6 15" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/><path d="M11 14l4 4M32 17l3-4M51 15l4 3" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>'
    },
    {
      id: 'bibletrivia', name: 'Bible Trivia Live', tag: '10 KJV questions — duel a rival or host a group',
      c1: '#4c1d95', c2: '#f59e0b',
      how: 'Ten multiple-choice questions from a 1,900+ question KJV bank. You and your rival get the same set — most correct wins. Pass & Play on one phone, or send a link/QR in any chat. “Host a group” runs a host-paced quiz on one device with up to 300 teams: the host reads, runs the timer and taps the teams that got it right.',
      icon: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M8 18c7-2 14-2 24 3 10-5 17-5 24-3v31c-7-2-14-2-24 3-10-5-17-5-24-3z" fill="#fff"/><path d="M32 21v31" stroke="#4c1d95" stroke-width="3"/><path d="M16.5 28c4-.6 7.5 0 10 1.4M16.5 35c4-.6 7.5 0 10 1.4M37.5 29.4c2.5-1.4 6-2 10-1.4M37.5 36.4c2.5-1.4 6-2 10-1.4" stroke="#4c1d95" stroke-width="2.6" stroke-linecap="round" fill="none"/><path d="M32 2l1.9 4.6L38.5 8.5l-4.6 1.9L32 15l-1.9-4.6L25.5 8.5l4.6-1.9z" fill="#fff"/></svg>'
    },
    {
      id: 'versle', name: 'Versle: Daily Verse', tag: 'Guess the hidden KJV word in six tries', words: true,
      c1: '#0e7490', c2: '#eab308',
      how: 'A five-letter word is hidden inside a real King James verse — the verse is your clue. You get six guesses: green means the letter is in the right spot, amber means it is in the word but somewhere else. Fewer guesses wins. Play vs the Computer, Pass & Play on one phone, or send a link/QR to a friend — you both play the exact same verse and compare guesses.',
      icon: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 3l3.2 7.4L42.6 13.6l-7.4 3.2L32 24.2l-3.2-7.4L21.4 13.6l7.4-3.2z" fill="#fff"/><rect x="4" y="29" width="17" height="17" rx="4.5" fill="#fff"/><rect x="23.5" y="29" width="17" height="17" rx="4.5" fill="#fff" opacity=".72"/><rect x="43" y="29" width="17" height="17" rx="4.5" fill="#fff" opacity=".45"/><rect x="13.5" y="48" width="17" height="14" rx="4.5" fill="#fff" opacity=".45"/><rect x="33.5" y="48" width="17" height="14" rx="4.5" fill="#fff" opacity=".72"/></svg>'
    },
    {
      id: 'turbocircuit', name: 'Turbo Circuit', tag: 'Four circuits, fastest lap-time duel',
      c1: '#0c4a6e', c2: '#f59e0b',
      how: 'Choose a circuit — Harbor Loop, Sunset Speedway, Canyon Circuit or Night Grid — then race 2–3 laps against the clock. Hold ◀ ▶ (or drag on the track) to steer, hold BRAKE for the tight corners, and stay off the grass: it kills your speed. Beat the Computer\'s time, take turns on one phone, or send a link/QR so a friend races the same circuit — fastest time wins.',
      icon: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="8" y="6" width="4.4" height="52" rx="2.2" fill="#fff"/><rect x="12.4" y="8" width="7.6" height="7.6" fill="#fff"/><rect x="27.6" y="8" width="7.6" height="7.6" fill="#fff"/><rect x="42.8" y="8" width="7.6" height="7.6" fill="#fff"/><rect x="20" y="15.6" width="7.6" height="7.6" fill="#fff"/><rect x="35.2" y="15.6" width="7.6" height="7.6" fill="#fff"/><rect x="12.4" y="23.2" width="7.6" height="7.6" fill="#fff"/><rect x="27.6" y="23.2" width="7.6" height="7.6" fill="#fff"/><rect x="42.8" y="23.2" width="7.6" height="7.6" fill="#fff"/><rect x="29" y="40" width="29" height="12" rx="5.5" fill="#fff"/><rect x="36" y="42.6" width="11" height="6.8" rx="3" fill="#0c4a6e"/><circle cx="36.5" cy="52.6" r="4" fill="#fff"/><circle cx="51" cy="52.6" r="4" fill="#fff"/></svg>'
    },
    {
      id: 'apexgp', name: 'Apex GP', tag: 'Chase-cam grand prix — three races, points duel',
      c1: '#7f1d1d', c2: '#facc15',
      how: 'A chase-cam championship of three sprint races — Riviera Sprint, Alpine Pass and Neon Bay. Start at the back of a 10-car grid, weave through the pack and brake for the sharp bends: the higher you finish, the more points you score (10 for 1st down to 0 for last). Most points after three races wins. Race the Computer, take turns on one phone, or send a link/QR so a friend races the exact same three circuits.',
      icon: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 26c3-8 9-12 22-12s19 4 22 12l4 6v12H6V32z" fill="#fff"/><path d="M18 26c2-5 7-8 14-8s12 3 14 8l2 4H16z" fill="#7f1d1d"/><rect x="4" y="40" width="56" height="5" rx="2" fill="#fff"/><rect x="12" y="44" width="10" height="4" rx="1.4" fill="#7f1d1d"/><rect x="42" y="44" width="10" height="4" rx="1.4" fill="#7f1d1d"/><path d="M8 36h8M48 36h8" stroke="#7f1d1d" stroke-width="3.4" stroke-linecap="round"/><path d="M50 6v14M44 11h12" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>'
    }
  ];
  PD.gameById = function (id) {
    for (let i = 0; i < PD.CATALOG.length; i++) if (PD.CATALOG[i].id === id) return PD.CATALOG[i];
    return null;
  };
})();
