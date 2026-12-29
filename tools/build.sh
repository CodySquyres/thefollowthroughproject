#!/bin/sh
# Cloudflare Pages build: puts only the public site in dist/.
# Everything listed here stays out: repo notes, tools and the Google script.
set -eu
cd "$(dirname "$0")/.."
rm -rf dist
mkdir dist
for item in * _headers; do
  case "$item" in
    dist|backend|tools|CNAME|*.md) ;;
    *) cp -R "$item" dist/ ;;
  esac
done
# The invite's inline script must match the hash in _headers, or browsers will block it.
python3 - <<'PY'
import base64, hashlib, pathlib, re, sys
allowed = pathlib.Path('_headers').read_text()
for page in pathlib.Path('dist').rglob('*.html'):
    # Every file and page a page points to must be in the build too.
    for link in re.findall(r'(?:src|href)="([^"#?]+)', page.read_text()):
        target = page.parent / link
        if ':' not in link and not (target / 'index.html' if link.endswith('/') else target).is_file():
            sys.exit(f'{page}: {link} is missing')
    for code in re.findall(r'<script>(.*?)</script>', page.read_text(), re.S):
        digest = base64.b64encode(hashlib.sha256(code.encode()).digest()).decode()
        if digest not in allowed:
            sys.exit(f"{page}: add 'sha256-{digest}' to script-src in _headers")
PY
