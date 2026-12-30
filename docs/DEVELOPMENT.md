# Development notes

How to build HP Field Reference, refresh its bundled data and run its tests. For what the app does and how to install it, see the [README](../README.md).

## Layout and builds

- `www/` app and bundled data. `android/` thin WebView wrapper. `tools/` data and build scripts. The signing key `hpfield.jks` is deliberately not in this repository. Every update must be signed with it, or phones refuse to install it over the old version.
- Rebuild the APK: raise `versionCode` in `android/AndroidManifest.xml`, set `HPFIELD_KEY_PASSWORD`, then run `tools/build.sh /path/to/hpfield.jks out.apk` (needs Android build-tools 35.0.0 and platform 35 in `~/sdk`, and `npm i esbuild` in `~/esb`).
- Refresh 10 CFR: download each part from the eCFR versioner API, then `cfr.py`, `appb.py`, `appb_apply.py`, in that order. `appb_apply.py` has page ranges read by eye for the 2026 annual edition; recheck them for a new edition.
- Refresh NUREG-1556: run `nureg.py` into `www/data/docs`, then `docs.py`, then `ocr.py`.
- Other NRC documents: list them in `tools/documents.tsv`, then run `docs.py` and `ocr.py`.
- After any data refresh, run `node watch.mjs ../www/data` to reset the update-check baseline. It fails if a bundled PDF is not the one the NRC lists.
- After any refresh of the regulations or documents, also run `node suggest.mjs ../www/data` to rebuild the autocomplete list.
- Event reporting: the criteria, deadlines and phone numbers are written by hand in `www/events.js`. After any 10 CFR refresh, run `node test_events.mjs ../www/data live`. It fails if a cited section, threshold or deadline no longer reads the way it did. Read the regulation before changing the test.
- To add or replace some documents, run `docs.py PDF_DIR DOCS_DIR DATE ID,ID`. The other documents stay as they are. nrc.gov returns a web page instead of the PDF unless the download sends a browser-like User-Agent.
- Toolboxes: `www/toolbox.js` lists the documents, page links and 10 CFR sections in each. After replacing a document in one, run `node test_toolbox.mjs ../www/data`, which fails if a page link no longer opens what it says. Run `suggest.mjs` after changing which documents are in a toolbox.
- Regulatory issue summaries and enforcement guidance memoranda: only those addressed to byproduct material licensees and not withdrawn, superseded or expired. The update check reports new ones, but not when the NRC withdraws an old RIS, so compare the bundled list with the NRC's year pages at each refresh. RIS 2000-09, 2001-04 and 2002-02 exist only as web pages and are not bundled.
- Search: `www/match.js` holds the matching rules, used by both the results and the highlighting. `www/suggest.js` decides what autocomplete offers.
- Decay data: `python3 -I tools/decaydata.py ENSDF_DIR ENDF_DECAY_DIR mass_1.mas20.txt tools/nuclides.tsv www/data/nuclides.json DATE`. The inputs are the latest zip from nndc.bnl.gov/ensdfarchivals, the ENDF-6 decay sublibrary from nndc.bnl.gov/endf-releases (B-VIII.1), and AME2020 `mass_1.mas20.txt` from www-nds.iaea.org/amdc. Read the printed log: it lists every place where ENSDF overrides ENDF/B.
- Nuclear medicine dose: `python3 -I tools/dose.py www/data/dose.json` builds the data from `tools/dose_effective.tsv` (Andersson et al., corrected Table S1, CC BY 4.0) and `tools/dose_organs.tsv` (NUREG/CR-6345, read by OCR twice and checked by its mGy/MBq and rad/mCi columns). Then run `node tools/test_dose.mjs`. `www/dose.js` does the calculation and the search.
- Rows of the paper with a reason in the last column of `dose_effective.tsv` are left out: the value differs from the earlier published one, or from NUREG/CR-6345, by more than a factor of 2 or is physically implausible. Read the source before putting one back. Do not add ICRP or SNMMI tables, which are copyrighted, or Oak Ridge's children's tables (`pedose.pdf`), which were published in a commercial book and state no terms of reuse.
- `tools/nuclides.tsv` fixes each nuclide's name, display unit, ENSDF level and ENDF file. Isomer names follow versions 1.0 and 1.1 (Hf-178m is the 31-year state), which is not always ENSDF's numbering.
- Design: every colour is a variable at the top of `www/app.css`, for light and dark. The system bars repeat two of them in `MainActivity.java`, so change both together. The launcher icon is `res/mipmap-anydpi-v26/icon.xml`; `res/mipmap-xxhdpi/icon.png` is the same curve as a plain image.
- Tests: `node test_decay.mjs`, `node test_dose.mjs`, `node test_match.mjs`, `node ui_test.mjs ../www /tmp/shots` (add `browse`, `search`, `events` or `dose` to run half of it; the parts can run side by side), `node test_check.mjs ../www/data` and `node ui_updates.mjs ../www /tmp/shots` (the last two need network).
- The installer (APK) is too large for git. Attach it to a GitHub release, or rebuild it with the steps above.
- Decay data is from ENSDF, ENDF/B-VIII.1 and AME2020; see `www/data/DECAY-DATA-CREDITS.txt`. NNDC asks for a citation; no written licence was found, so ask NNDC before selling the app.
