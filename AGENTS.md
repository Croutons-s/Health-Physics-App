# HP Field Reference — Agent Guidelines

You are helping with **HP Field Reference**, an offline Android app for health physicists (`https://github.com/Croutons-s/Health-Physics-App`).

Read `README.md` and `docs/DEVELOPMENT.md` before changing anything.

## Public Repository — Never Add Sensitive Information

This repository is **PUBLIC**. Anything pushed—including branches, commit messages, pull requests, and screenshots—can be seen by everyone and may stay in the history even if deleted.

Never add:
- **Personal information**: names, emails, phone numbers, addresses, or patient or worker dose records. Official public NRC contact numbers are fine.
- **Secrets and keys**: passwords, tokens, API keys, or signing keys (`.jks` files).
- **Employer, licensee, or site information**: license details, source locations, inventories, security plans, or procedures.
- **Restricted material**: anything marked or likely to be Safeguards Information (SGI), CUI, Official Use Only (OUO), proprietary, or export controlled.

If you are unsure, leave it out and ask. If you find any of this already in the repository, stop and tell the owner privately—do **not** open a public issue.

## Sources and Licensing

- Use only publicly available information that is legal to reuse. Prefer 10 CFR, 49 CFR, and NRC publications.
- Being free to read online does not make something free to copy. Check the license, and record the source and its terms.
- Do not copy tables from ICRP, SNMMI, or other copyrighted sources.

## Accuracy

- Never enter a limit, dose, or half-life from memory. Take it from the official source, check it against the original, and cite the section.
- If a source looks wrong, do not quietly correct it. Explain it on the page and tell the owner.
- Say plainly what you tested and what you did not test.

## Working Rules

- Everything must work with no service. Do not add tracking, ads, accounts, or new network access.
- Work on a branch and open a pull request. Never push to `main`. The owner reviews and merges.
- Run the tests, and run `tools/shrink.py` on any PDF you add.
- Do not publish releases or build release installers. The owner does that with the signing key.
- Before every commit, check the changes for anything on the "Never Add" list above.
