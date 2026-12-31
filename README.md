<div align="center">

<img src="android/res/mipmap-xxhdpi/icon.png" alt="HP Field Reference app icon" width="96">

# HP Field Reference

**An offline health physics reference and calculators for Android, iPhone and iPad**

![Android 8.0 or newer](https://img.shields.io/badge/Android-8.0%2B-3DDC84?logo=android&logoColor=white)
![iPhone and iPad web app](https://img.shields.io/badge/iPhone%20%2F%20iPad-Web%20App-0b5d4b)
![Works offline](https://img.shields.io/badge/works-offline-1f6feb)

[Web App](https://croutons-s.github.io/Health-Physics-App/) · [Install](#install) · [How to use it](#how-to-use-it) · [Data sources](#data-sources) · [Development](docs/DEVELOPMENT.md)

</div>

HP Field Reference puts the regulations, licensing guidance and decay data used in byproduct materials work on your phone. Everything is stored in the app, so it works on job sites with no cell service.

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/calculators-dark.webp">
  <img src="docs/screenshots/calculators-light.webp" alt="Calculators tab showing Decay and field, Medical, and Transportation calculators" width="23%">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/isotope-dark.webp">
  <img src="docs/screenshots/isotope-light.webp" alt="Cs-137 page with half-life, quick calculator and section links, and beta emissions" width="23%">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/regulations-dark.webp">
  <img src="docs/screenshots/regulations-light.webp" alt="Regulations tab with 10 CFR (NRC) and 49 CFR (DOT) toggle" width="23%">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/documents-dark.webp">
  <img src="docs/screenshots/documents-light.webp" alt="Documents tab with search filter, document type chips, and Enforcement and Allegation toolboxes" width="23%">
</picture>

</div>

## What's inside

| | |
|---|---|
| **Decay calculator** | Current activity, original activity, or time to reach a target activity, with decay product ingrowth |
| **Field calculators** | Exposure rate and distance (inverse square law and Γ₂₀), shielding thickness (HVL/TVL and NIST narrow-beam), wipe test cpm to dpm/Bq/µCi, and minimum detectable activity (Currie and MARSSIM) |
| **Patient release** | 10 CFR 35.75 calculator based on Regulatory Guide 8.39 Rev. 1, with Tables 1–3, Appendix B patient-specific dose, sample instructions and § 35.2075 record triggers |
| **Isotope lookup** | Half-life, emissions, specific activity and decay products for 1,269 radionuclides, with the 10 CFR limits for each: ALI, DAC, effluent and sewer (Part 20 Appendix B), labeling quantity, exempt quantity and concentration, and Part 37 security thresholds |
| **Nuclear medicine dose** | Dose values for 184 radiopharmaceuticals (176 with effective dose and 62 with organ doses), for a reference adult, with doses by age for three |
| **Transportation** | A shipment check that works out the package type, label, transport index, reportable quantity and a draft shipping paper entry, with quick references for packages, labels, markings, papers, placards, air shipments and receiving, and the 49 CFR sections that apply to radioactive material |
| **10 CFR** | 21 parts, including Parts 19, 20, 30 to 37, 39, 40, 70, 71 and 150 |
| **Event reporting** | NRC Operations Center and Regional Office numbers, medical event criteria, and 32 other reporting and notice triggers with their deadlines |
| **NRC documents** | 151 PDFs: the NRC Enforcement Policy and Enforcement Manual, the Allegation Manual, every NUREG-1556 volume, NUREG-1757, NUREG-2155, inspection procedures, manual chapters, management directives, Regulatory Guide 8.39, and the regulatory issue summaries that apply to byproduct material |
| **Toolboxes** | Enforcement and allegation documents gathered in one place, with links to the sections used most and to the 10 CFR sections behind them |
| **Bookmarks and recents** | Star regulations, isotopes, documents, calculators, events and transport pages for one-tap access, with your last 25 opened pages saved offline |
| **Search** | One search across all the regulations and documents |

<details>
<summary><strong>Full list of 10 CFR parts and NRC documents</strong></summary>

**10 CFR parts:** 2, 19, 20, 21, 30, 31, 32, 33, 34, 35, 36, 37, 39, 40, 61, 70, 71, 110, 150, 170 and 171

**49 CFR parts:** 107, 171, 172, 173, 174, 175, 176, 177, 178 and 397, only the sections that apply to radioactive material

**NUREG:** NUREG-1556 Volumes 1 to 22 (Volume 22 is a draft for comment), NUREG-1757 Volumes 1 to 3, NUREG-2155, NUREG/BR-0240, NUREG/BR-0313 and NUREG/CR-6345

**Inspection Procedures:** 40002, 87102, 87103, 87104, 87121 to 87130, 87132, 87133, 87134, 87137, 87139, 87141 to 87144, and 93100

**Inspection Manual Chapters:** 0610, 0610 Appendix B and 2800

**Regulatory Guides:** 8.39

**Management Directives:** 8.1, 8.2, 8.3, 8.8 and 8.10

**Policies, manuals and notices:** Enforcement Policy (February 24, 2026), Enforcement Manual (Rev. 13) with Appendices C and E, Allegation Manual (2025) and NRC Form 3

**Regulatory Issue Summaries:** 2002-10, 19, 20, 23; 2003-11, 17; 2004-11, 17, 18; 2005-06, 10, 13, 15, 16, 18, 21, 23, 24, 31; 2006-11, 18, 19, 25, 26, 27, 27 Supp. 1; 2007-03, 04, 05, 07, 13, 14, 15, 22, 23, 27, 28; 2008-02, 07, 09, 11, 12, 13, 17, 18, 23, 24, 31; 2009-07, 15; 2010-02, 04, 09; 2011-01, 09, 10; 2012-01, 04; 2013-01, 04, 10, 12, 14; 2014-01, 04, 08, 10; 2015-02, 03, 08, 18, 19; 2016-06, 11; 2017-02, 06; 2018-01, 03, 04; 2022-03; 2026-03. These are the ones addressed to byproduct material licensees that the NRC has not withdrawn. General administrative notices are left out.

**Enforcement Guidance Memoranda:** 13-003. The others in effect are about reactors and facility security.

</details>

## Install

### iPhone and iPad (Web App)

Open **HP Field Reference** in Safari at [croutons-s.github.io/Health-Physics-App](https://croutons-s.github.io/Health-Physics-App/) (no App Store account or Mac needed):

1. Tap the **Share** button in Safari.
2. Choose **Add to Home Screen**, then tap **Add**.
3. Open **HP Field** from your Home Screen. (iOS keeps Safari and Home Screen storage separate, so install it before downloading documents.)
4. Open the menu button at the top right, tap **Offline storage**, and tap **Download everything for offline** (~145 MB, best on Wi-Fi).

On iPhone and iPad, iOS can reclaim web storage if the device runs very low on space—check **Offline storage** before heading to a site without service. The live `nrc.gov` / `ecfr.gov` update check is only available in the Android app, because browsers block direct cross-site requests to those servers.

### Android

You need a phone or tablet with Android 8.0 or newer. The download is about 128 MB, so use Wi-Fi if you can.

#### With Obtainium (recommended)

[Obtainium](https://github.com/ImranR98/Obtainium) is a free app that installs Android apps straight from their release pages and tells you when a new version is out.

1. Install Obtainium from its [releases page](https://github.com/ImranR98/Obtainium/releases/latest).
2. In Obtainium, open **Add app**.
3. Paste this address into **App source URL**, then tap **Add**:

   ```text
   https://github.com/Croutons-s/Health-Physics-App
   ```

4. Tap **Install**. If Android asks, allow Obtainium to install apps.

#### By hand

1. On your phone, open the [latest release](https://github.com/Croutons-s/Health-Physics-App/releases/latest).
2. Under **Assets**, download the file ending in `.apk`.
3. Open the file. If Android asks, allow your browser or file manager to install apps, then tap **Install**.

To update, install the newer APK over the old one. You don't need to uninstall first.

<details>
<summary><strong>Check that an APK is genuine</strong></summary>

Every release is signed with the same key. Run `apksigner verify --print-certs` on the APK and compare the certificate's SHA-256 fingerprint:

```text
32:E1:9A:58:9F:B5:06:C0:08:CC:E9:04:B8:7E:66:05:88:36:25:09:99:19:51:7F:D3:98:61:FD:87:C0:39:24
```

The package name is `com.hpapp.field`.

</details>

## How to use it

The app has five tabs (**Calculators**, **Isotopes**, **Regulations**, **Documents**, and **Search**), and follows your phone's light or dark setting.

### Calculators

The **Calculators** tab gathers all eight calculators in three groups (Decay & field, Medical, and Transportation). You can also jump to decay, exposure rate, shielding, patient release or shipment check straight from an isotope page.

#### Decay

1. Under **Find**, choose what you want to work out: the activity on a later date, the original activity on an earlier date, or the time to reach a target activity.
2. Type the isotope and pick it from the list, or type its full name. `Co-60`, `60Co` and `cobalt 60` all work.
3. Enter the activity and pick a unit, from Ci to pCi, TBq to Bq, or dpm.
4. Enter two dates or an elapsed time. For a target activity, enter the target instead. A reference date is optional there.

The answer appears as you type. Activities are shown in the unit you chose, with the curie or becquerel equivalent below. For an activity on a later date, open **Decay products grown in** to see the activity of each radioactive decay product. That calculation assumes a pure parent source and that no decay product escapes.

#### Field calculators

- **Exposure rate and distance:** inverse square law from a known reading, or point-source estimate from activity and `Γ₂₀` (ENDF/B-VIII.1 photon lines ≥ 20 keV, with an optional custom `Γ` override), plus 2, 5 and 100 mrem/h boundary distances.
- **Shielding thickness:** calculate transmitted rate or required thickness from a known HVL/TVL, or from isotope + material using NIST narrow-beam attenuation coefficients (lead, steel, concrete, tungsten, water). Narrow-beam estimates omit photon buildup; confirm behind installed shields with a survey meter.
- **Wipe test (cpm to dpm):** convert count rate or total counts and time to dpm, Bq and µCi for sealed source leak tests (0.005 µCi / 11,100 dpm limit), 100 cm² area smears, and DOT 300 cm² package wipes (24 / 240 dpm/cm² limits), with 95% uncertainty, `Lc` and MDA when count times are entered.
- **Minimum detectable activity (MDA):** Currie (`C = 2.71`, NUREG-1556 Vol. 9) or MARSSIM (`C = 3`, NUREG-1757 Vol. 2) MDA, critical level (`Lc`) and optional MDC per cm² / 100 cm².

#### Patient release (10 CFR 35.75)

Pick one of the 25 radionuclides from Regulatory Guide 8.39 Rev. 1 (or an unlisted radionuclide with auto-filled half-life and `Γ₂₀`), choose the basis (administered activity, retained activity, measured dose rate at 1 m, or Appendix B patient-specific calculation including the two-component I-131 models), and optionally check the breastfeeding Table 3 guidance.

The page reports the release status, hold time to reach the limit if above 5 mSv, written instruction requirement (§ 35.75(b)), record trigger clauses (§ 35.2075(a)/(b)), I-131 internal dose estimate (Eq. B-6), and sample instructions. Agreement States may have different requirements.

#### Nuclear medicine dose

Pick a radiopharmaceutical, then enter the administered activity. `tc99m mdp`, `cardiolite` and `fdg` all work. Some agents also ask for a condition, such as thyroid uptake or kidney function.

You get the effective dose, the organ with the highest dose, and a table of organ doses where one is available, with a link to the page of the NRC report it comes from. F-18 FDG, oral Tc-99m pertechnetate and oral I-131 iodide also have values from newborn to adult, from a paper linked on the page. All values are estimates for reference models. They are not the dose to a particular patient, and are not for treatment planning. For newer agents such as Lu-177 and Ga-68 DOTATATE or PSMA, and for some agents with children's doses, the page links to the FDA label, which needs a connection.

#### Shipment check (49 CFR)

**Shipment check** takes one or more isotopes, the activity, the form, and the dose rates at the surface and at 1 m. It gives the package type and UN number, the label and transport index, whether placards are needed, and a draft shipping paper entry with brackets where you need to fill something in. It covers one package at a time. It does not cover LSA, SCO or fissile material, or other hazards in the package. Quick reference pages for packages, labels, markings, papers, placards, air shipments and receiving are under **Transportation (49 CFR)** in the top-right menu.

### Bookmarks and recents

Tap the star button in the top bar on any regulation section or part, isotope, PDF document page, calculator, event page or transport reference page to pin it. Tap the bookmarks button in the top bar to jump back in one tap, reorder or remove bookmarks, pin recent pages, or clear recents. Pinned items also appear in quick strips on the matching list tabs and on the empty Search tab.

### Isotopes

Search by symbol, name or mass number. Each isotope's page shows its half-life, decay constant, specific activity, atomic mass, decay modes and decay products, with a link to the decay calculator.

The same page lists its emissions (gamma, x-ray, beta, positron, alpha and electron), including those of short-lived decay products such as Ba-137m, and its regulatory limits:

- ALI, DAC, effluent and sewer values from 10 CFR 20 Appendix B, for each inhalation class
- Labeling quantity from Appendix C
- Exempt quantity and exempt concentration from 10 CFR 30.71 and 30.70
- Category 1 and 2 thresholds from 10 CFR 37 Appendix A
- A1, A2, limited quantity and exempt values from 49 CFR 173, and the reportable quantity from 40 CFR 302.4

Each limit links to the regulation it came from. Where the CFR itself looks misprinted, the page says so.

### Regulations

Switch between **10 CFR (NRC)** and **49 CFR (DOT)** at the top. Pick a part, then a section. Type in the filter box to narrow the list by section title.

### Documents

Filter by number or title at the top, or swipe across the document type row to narrow the list. In a document, you can jump to a page, open its contents list and zoom. The app remembers the page you were on.

The compact **Enforcement Toolbox** and **Allegation Toolbox** cards gather the documents for that work, whatever their type. Each document also stays in its usual category. The Allegation Toolbox also has the NRC Safety Hotline number.

### Menu and event reporting

The menu button at the top right has the NRC Operations Center call button followed by two short groups: **Field reference** (Event reporting, Transportation (49 CFR), NRC phone numbers) and **App** (Offline storage on the web app, updates, and Sources). Tapping a number opens your phone's dialer with it filled in.

Events are listed by type or by deadline. Each page gives the criteria, who to notify and by when, and links to the 10 CFR sections it is condensed from. These are NRC rules: Agreement State licensees report to their State program.

### Search

Search everything at once, or limit it to 10 CFR, 49 CFR, one type of document or a toolbox. Try `leak test`, `20.1301` or `Ir-192`. Tap a result to open that section or page.

Suggestions appear as you type. Some fill in a search term, and others open an isotope, a section or a document directly.

Choose how to match:

- **All words** finds every word, in any order. Word endings don't matter, so `adding a licensee` also finds "adds" and "licensees". Small words such as "a" and "the" are skipped.
- **Exact phrase** finds the words together, exactly as typed.
- **Partial** finds parts of words, so `licens` finds license, licensee and licensing.

## Keeping it current

There are two kinds of update:

- **New versions of the app** come from this page (on Android, through Obtainium or by hand). On iPhone and iPad, the web app checks for new versions in the background when opened with service and offers a reload banner when ready; open **Offline storage** afterward to download any changed regulations or PDFs.
- **New versions of the source documents** are flagged inside the Android app. When you open it with service, it checks nrc.gov and ecfr.gov about once a week and marks anything that has changed. It links to the new version but doesn't replace the copy on your phone.

To check right away or turn off the weekly check on Android, open **Regulations** or **Documents** and tap the update line near the top.

These checks are the only time the app uses the network (along with downloading offline packs in the web app). It has no accounts, ads or tracking.

## Data sources

| Content | Source | Current as of |
|---|---|---|
| 10 CFR | [eCFR](https://www.ecfr.gov/current/title-10). Part 20 Appendix B tables are from the 2026 annual edition. | December 23, 2026 |
| 49 CFR | [eCFR](https://www.ecfr.gov/current/title-49). The Hazardous Materials Table is cut to its Class 7 rows. | December 28, 2026 |
| Reportable quantities | [40 CFR 302.4](https://www.ecfr.gov/current/title-40/section-302.4) | December 28, 2026 |
| NRC documents | [nrc.gov](https://www.nrc.gov) | December 29, 2026 |
| Half-lives and decay modes | [ENSDF](https://www.nndc.bnl.gov/ensdf/), National Nuclear Data Center, Brookhaven National Laboratory | December 7, 2026 |
| Decay products and emissions | ENDF/B-VIII.1 decay sublibrary, with some decay fractions from ENSDF | |
| Limits on isotope pages | 10 CFR 20 Appendices B and C, 10 CFR 30.70 and 30.71, and 10 CFR 37 Appendix A. Appendix B exists only as page images, so its values were typed and checked row by row against the 2026 annual edition. | December 23, 2026 |
| Atomic masses | AME2020 | |
| Nuclear medicine effective doses | [Andersson et al. 2014](https://doi.org/10.1186/2197-7364-1-9), values from the [2015 erratum](https://doi.org/10.1186/s40658-015-0121-4), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Rows that failed a plausibility check are left out. | September 30, 2015 |
| Nuclear medicine doses by age | [Andersson et al. 2025](https://doi.org/10.1186/s40658-025-00774-z), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Values that failed a check are left out. | June 13, 2025 |
| Nuclear medicine organ doses | [NUREG/CR-6345](https://www.nrc.gov/docs/ML1513/ML15131A143.pdf) | April 1996 |
| Photon attenuation and air energy-absorption | [NIST SRD 126](https://physics.nist.gov/PhysRefData/XrayMassCoef/tab3.html) (Hubbell & Seltzer, X-Ray Mass Attenuation Coefficients) | |
| Patient release criteria and tables | 10 CFR 35.75, 10 CFR 35.2075, and NRC Regulatory Guide 8.39, Rev. 1 | April 2020 |

Full citations are in [DECAY-DATA-CREDITS.txt](www/data/DECAY-DATA-CREDITS.txt) and [DOSE-DATA-CREDITS.txt](www/data/DOSE-DATA-CREDITS.txt). Versions 1.0 and 1.1 used ICRP Publication 107, so some half-lives and decay fractions differ from theirs.

## Important notice

This is an unofficial reference. Confirm against the current regulation and your license conditions before relying on it for compliance, and verify critical decay values against the primary source or your source certificate.

HP Field Reference is not affiliated with or endorsed by the U.S. Nuclear Regulatory Commission, the U.S. Department of Energy or Brookhaven National Laboratory.

## Development

The app is plain JavaScript in a thin Android wrapper. Build steps, data refresh steps and tests are in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md). To report a problem, [open an issue](https://github.com/Croutons-s/Health-Physics-App/issues).

PDFs are displayed with [PDF.js](https://mozilla.github.io/pdf.js/), under the [Apache License 2.0](www/lib/LICENSE).
