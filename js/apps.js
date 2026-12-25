/* PlayDuel — companion apps linked from the hub (outbound, opens in a new tab) */
(function () {
  'use strict';
  const PD = window.PD = window.PD || {};

  /* Single swap point for the Umoja Basketball App live URL. */
  const UMOJA_BASKETBALL_URL = 'https://enquiry-command-projected-cheque.trycloudflare.com';

  PD.APPS = [
    {
      id: 'umoja-basketball',
      name: 'Umoja Basketball App',
      tag: 'KNB live scores, box scores & matchday picks',
      c1: '#ff8a3d', c2: '#141822',
      url: UMOJA_BASKETBALL_URL,
      icon: '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="25" fill="#fff"/><path d="M7 32h50M32 7v50M13 15c11 9.5 11 24.5 0 34M51 15c-11 9.5-11 24.5 0 34" fill="none" stroke="#141822" stroke-width="3.4" stroke-linecap="round"/></svg>'
    }
  ];
})();
