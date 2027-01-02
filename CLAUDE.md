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

## /hang/ (Make It Happen, working name)
- Cody's unlisted hangout picker: he texts a friend thefollowthroughproject.com/hang/#name, the friend picks a first choice plus backups from his open times, then optional "things I'm down to do" ideas. Never link it from the site; it stays `noindex, nofollow`. It's separate from the FTP site's own versions.
- Builds: live `hang/`, tester `hang/test/`, dev `hang/dev/`. Change only `hang/dev/`, `python3 tools/hang-release.py bump` once per push, `tester`/`live` only when Cody says so. Each build keeps its own `times.json`.
- `times.json` holds open times (`date` YYYY-MM-DD, `start`/`end` 24h, optional `for`: first names) and ideas (`idea`, `cost` $/$$/$$$, optional `for`). `"sample": true` shows sample times with a note. Only times Cody approved go in it.
- `backend/hangout-sheet.gs` runs in a Google Sheet on Cody's personal Google account (pasted by hand; `setup()` once, then deploy as a web app). Put its /exec address as `"sheet"` in a build's `times.json` to connect that build; without it, friends copy their picks and text them to Cody. Friends can leave an optional email for a confirmation with Add to calendar.
- Approvals page: the Apps Script web app's own address with `?approve=1`. It opens only for the Google account that owns the script (Cody's personal one, signed in). Approve makes a 1-hour event titled with the friend's name on his personal Google Calendar. Request emails have the subject `Hangout request: <Name>` and link there.
- The page must never say Claude. Keep the script in `app.js` (the CSP in `_headers` blocks inline scripts).
