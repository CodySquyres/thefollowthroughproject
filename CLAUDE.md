# The Follow Through Project website

- Static site on GitHub Pages from `main`. Three builds: live (root), tester (`test/`), dev (`dev/`). Tester and dev are noindex.
- Make every change in `dev/`. Run `python3 tools/release.py bump` once per push that changes it, and add a CHANGELOG entry.
- "Push to tester": `python3 tools/release.py tester`. "Push to live": `python3 tools/release.py live`. Run these only when Cody says so. A build keeps the version number it had in dev.
- Live is a one-page landing site for now, made in `dev/landing/` (`release.py live`). The full site stays on dev and tester until Cody asks for it on live (`release.py full`).
- `sh tools/build.sh` puts only the public site in `dist/` for Cloudflare Pages. Security headers are in `_headers`; an edited inline script needs its new hash there (the build says so).
- Leave the "From Cody" block on Home, with its wood background, exactly as it is in dev v0.44, through every restyle (Cody's ask).
- `invite/` is unlisted: Cody sends the link himself. Never link to it from the site. It stays `noindex, nofollow` in every build, live included.
- Only dev shows its version number on the page. Tester and live keep it as a comment in the page source.
- Use relative paths, so the same files work in every build.
- `backend/signup-sheet.gs` is pasted into Google Apps Script by hand; pushing it does not deploy it.
- End reports with three lines: `Live: vX`, `Tester: vY`, `Dev: vZ`.
