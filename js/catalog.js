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
    }
  ];
  PD.gameById = function (id) {
    for (let i = 0; i < PD.CATALOG.length; i++) if (PD.CATALOG[i].id === id) return PD.CATALOG[i];
    return null;
  };
})();
