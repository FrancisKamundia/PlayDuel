# PlayDuel
A mini-game messenger suite for friends and family to be plaid on web or phone

## Browser advertising setup

Advertising is disabled by default. In `js/ads.js`, replace
`ca-pub-REPLACE_WITH_YOUR_PUBLISHER_ID` with your own `ca-pub-` publisher ID.

- `enabled: true` loads Google's AdSense script. Complete the account/site setup and required privacy disclosures and consent handling before enabling it. Follow the verification method shown in your AdSense dashboard; this scaffold does not guarantee verification or approval.
- `h5Enabled: true` enables a next-match interstitial opportunity when a player selects **Play again** after a finished match. Enable it only after separate H5 Games Ads approval.
- Keep `testMode: true` while testing. Set it to `false` for production only after approval. Never click your own live ads.

Without a valid ID, with ads disabled, while offline, or before the H5 API is ready,
Play again continues immediately without an ad. No ad placements are triggered during an active match.
The native Android bridge is excluded; this scaffold does not add AdMob to the app or rebuild the APK/AAB.
It does not add a consent platform, privacy policy, rewarded ads, or account approval.

Run the advertising checks with `node tools/test_ads.js`.

## Web app 1.2.0 — twenty games

The web app adds four original games with Computer, Pass & Play and friend-link/QR modes:

- **Bible Trivia Live:** 1,922 English KJV questions; ten-question duels and a host-paced group quiz with up to 300 teams.
- **Versle: Daily Verse:** 200 KJV verse puzzles, five-letter guesses and six attempts; friends play the same puzzle.
- **Turbo Circuit:** four top-down circuits, 2–3 laps, touch/keyboard steering and time challenges.
- **Apex GP:** three pseudo-3D races, nine AI rivals and a championship points duel.

Group mode runs on one host device, not in a live 300-phone networked room. Friend matches pass their state in links; no realtime server is provided. The racers use original code and assets, not content copied from Racing League or Sports Car Championship.

On 2026-12-25 the local four-game suite passed 130 checks and the twenty-game WhatsApp invite suite passed 58 checks. The `/PlayDuel/` subpath flow was also checked. QR rendering was verified, not phone-camera scanning or an actual WhatsApp message.

The integrated twenty-game web build also passed all 130 game checks and all 35 existing advertising lifecycle tests before this release-note update.

The signed APK/AAB downloads in `dist/` remain the sixteen-game 1.1.0 release. Native projects, signing files and local QA generators are not included in this web update. Advertising stays disabled and its existing integration is preserved.
