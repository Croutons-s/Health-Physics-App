# HP Field Reference (Android, fully offline)
- `www/` app and bundled data. `android/` thin WebView wrapper. `tools/` data and build scripts. The signing key `hpfield.jks` is deliberately not in this repository. Every update must be signed with it, or phones refuse to install it over the old version.
- Rebuild the APK: raise `versionCode` in `android/AndroidManifest.xml`, set `HPFIELD_KEY_PASSWORD`, then run `tools/build.sh /path/to/hpfield.jks out.apk` (needs Android build-tools 35.0.0 and platform 35 in `~/sdk`, and `npm i esbuild` in `~/esb`).
- Refresh 10 CFR: download each part from the eCFR versioner API, then `cfr.py`, `appb.py`, `appb_apply.py`, in that order. `appb_apply.py` has page ranges read by eye for the 2026 annual edition; recheck them for a new edition.
- Refresh NUREG-1556: `nureg.py`, then `ocr.py`. Half-lives: `nuclides.py`, then `ensdf.py`.
- Tests: `ref.py /tmp/ref.json && node test_decay.mjs`, and `node ui_test.mjs ../www /tmp/shots`.
- The installer (APK) is too large for git. Attach it to a GitHub release, or rebuild it with the steps above.
- Decay data is from ICRP Publication 107; see `www/data/LICENSE-ICRP-107.txt` (educational, research and not-for-profit use).
