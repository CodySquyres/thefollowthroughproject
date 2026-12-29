"""Builds and versions for the site. Every change is made in dev/.

python3 tools/release.py bump     next dev version (once per push that changes dev/)
python3 tools/release.py tester   copy dev/ to test/   (only when Cody says so)
python3 tools/release.py live     copy test/ to live   (only when Cody says so)
"""
import re, shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEV, TEST = ROOT / 'dev', ROOT / 'test'
KEEP = {'.git', '.gitignore', 'dev', 'test', 'dist', 'backend', 'tools', '_headers', 'CNAME', 'CHANGELOG.md', 'CLAUDE.md'}
VER = re.compile(r'class="ver">(\w+) v(\d+\.\d\d)<')
NOINDEX = '<meta name="robots" content="noindex">\n'

def version(build):
    return VER.search((build / 'index.html').read_text()).group(2)

def stamp(build, name, number):
    for page in build.rglob('*.html'):
        if build == ROOT and page.relative_to(ROOT).parts[0] in KEEP:
            continue
        text = VER.sub(f'class="ver">{name} v{number}<', page.read_text())
        page.write_text(text.replace(NOINDEX, '') if build == ROOT else text)

def copy(source, target, name):
    for old in target.iterdir():
        if target != ROOT or old.name not in KEEP:
            shutil.rmtree(old) if old.is_dir() else old.unlink()
    shutil.copytree(source, target, dirs_exist_ok=True)
    stamp(target, name, version(source))

step = sys.argv[1]
if step == 'bump':
    n = int(version(DEV).replace('.', '')) + 1
    stamp(DEV, 'Dev', f'{n // 100}.{n % 100:02}')
elif step == 'tester':
    copy(DEV, TEST, 'Tester')
elif step == 'live':
    copy(TEST, ROOT, 'Live')
else:
    sys.exit(__doc__)
print(f'Live: v{version(ROOT)}\nTester: v{version(TEST)}\nDev: v{version(DEV)}')
