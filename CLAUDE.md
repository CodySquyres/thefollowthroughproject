# The Follow Through Project website

- Static site on GitHub Pages from `main`. Three builds: live (root), tester (`test/`), dev (`dev/`). Tester and dev are noindex.
- Make every change in `dev/`. Run `python3 tools/release.py bump` once per push that changes it, and add a CHANGELOG entry.
- "Push to tester": `python3 tools/release.py tester`. "Push to live": `python3 tools/release.py live`. Run these only when Cody says so. A build keeps the version number it had in dev.
- `sh tools/build.sh` puts only the public site in `dist/` for Cloudflare Pages. Security headers are in `_headers`; an edited inline script needs its new hash there (the build says so).
- Use relative paths, so the same files work in every build.
- `backend/signup-sheet.gs` is pasted into Google Apps Script by hand; pushing it does not deploy it.
- End reports with three lines: `Live: vX`, `Tester: vY`, `Dev: vZ`.
