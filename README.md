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
