(function () {
  'use strict';
  const PD = window.PD;
  const config = {
    publisherId: 'ca-pub-REPLACE_WITH_YOUR_PUBLISHER_ID',
    // Enable only after account setup and required privacy/consent handling are complete.
    enabled: false,
    // H5 Games Ads requires separate Google approval.
    h5Enabled: false,
    testMode: true
  };
  let ready = false;
  let pending = false;

  PD.ads = {
    nextMatch(onDone) {
      if (pending) return;
      if (!ready || !navigator.onLine) { onDone(); return; }
      pending = true;
      const screen = document.getElementById('screen');
      screen.inert = true;
      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        pending = false;
        screen.inert = false;
        PD.setAudioPaused(false);
        onDone();
      };
      try {
        window.adConfig({ sound: PD.isMuted() ? 'off' : 'on' });
        window.adBreak({
          type: 'next',
          name: 'play-again',
          beforeAd: () => { if (!finished) PD.setAudioPaused(true); },
          adBreakDone: done
        });
      } catch (error) {
        console.warn('Ad placement unavailable', error);
        done();
      }
    }
  };

  if (!config.enabled || !/^ca-pub-\d{16}$/.test(config.publisherId)) return;
  if (!navigator.onLine || window.PlayDuelNative) return;

  window.adsbygoogle = window.adsbygoogle || [];
  window.adBreak = window.adConfig = function (options) {
    window.adsbygoogle.push(options);
  };
  if (config.h5Enabled) {
    window.adConfig({
      preloadAdBreaks: 'on',
      onReady: () => { ready = true; }
    });
  }

  const script = document.createElement('script');
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + config.publisherId;
  if (config.testMode) script.setAttribute('data-adbreak-test', 'on');
  script.setAttribute('data-ad-frequency-hint', '120s');
  script.onerror = () => { ready = false; };
  document.head.appendChild(script);
})();
