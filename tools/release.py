"""Builds and versions for the site. Every change is made in dev/.

python3 tools/release.py bump     next dev version (once per push that changes dev/)
python3 tools/release.py tester   copy dev/ to test/   (only when Cody says so)
python3 tools/release.py live     put the landing page from test/ on live   (only when Cody says so)
python3 tools/release.py full     put the whole site from test/ on live     (only when Cody says so)

Live is one landing page for now, plus the unlisted invite/. It is made in dev/landing/.
"""
import re, shutil, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEV, TEST = ROOT / 'dev', ROOT / 'test'
KEEP = {'.git', '.gitignore', 'dev', 'test', 'dist', 'backend', 'tools', 'hang', '_headers', 'CNAME', 'CHANGELOG.md', 'CLAUDE.md'}
# Dev shows its version at the bottom of each page. Tester and live only carry it as a comment in the page source.
VER = re.compile(r'(?:<p class="ver">Dev|<!-- version) v(\d+\.\d\d)(?:</p>| -->)')
# Everything the landing page and the invite use from the main folder.
LANDING = ['landing.css', 'landing.js', 'site.css', 'signup.css', 'signup.js', 'slides.js', 'countdown.js', 'social.js', 'first-meeting.ics', 'logo-light-text.png', 'seal-phoenix.png',
           'phoenix-mark.png', 'desk.jpg', 'favicon.ico', 'favicon.png', 'apple-touch-icon.png',
           'icon-192.png', 'icon-512.png', 'icon-maskable.png', 'site.webmanifest']
NOINDEX = '<meta name="robots" content="noindex">\n'

def version(build):
    return VER.search((build / 'index.html').read_text()).group(1)

def stamp(build, number):
    for page in build.rglob('*.html'):
        if build == ROOT and page.relative_to(ROOT).parts[0] in KEEP:
            continue
        label = f'<p class="ver">Dev v{number}</p>' if build == DEV else f'<!-- version v{number} -->'
        text = VER.sub(label, page.read_text())
        page.write_text(text.replace(NOINDEX, '') if build == ROOT else text)

def copy(source, target):
    for old in target.iterdir():
        if target != ROOT or old.name not in KEEP:
            shutil.rmtree(old) if old.is_dir() else old.unlink()
    shutil.copytree(source, target, dirs_exist_ok=True)
    stamp(target, version(source))

step = sys.argv[1]
if step == 'bump':
    n = int(version(DEV).replace('.', '')) + 1
    stamp(DEV, f'{n // 100}.{n % 100:02}')
elif step == 'tester':
    copy(DEV, TEST)
elif step == 'live':
    with tempfile.TemporaryDirectory() as folder: # put together first, so a missing file stops it before live is touched
        page = Path(folder)
        for name in LANDING:
            shutil.copy(TEST / name, page)
        shutil.copytree(TEST / 'invite', page / 'invite')
        (page / 'index.html').write_text((TEST / 'landing/index.html').read_text().replace('"../', '"'))
        copy(page, ROOT)
elif step == 'full':
    copy(TEST, ROOT)
else:
    sys.exit(__doc__)
print(f'Live: v{version(ROOT)}\nTester: v{version(TEST)}\nDev: v{version(DEV)}')
