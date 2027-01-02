"""Builds for the Make It Happen hangout picker at /hang/ (unlisted; Cody shares the link himself).
Every change is made in hang/dev/.

python3 tools/hang-release.py bump     next dev version (once per push that changes hang/dev/)
python3 tools/hang-release.py tester   copy hang/dev/ to hang/test/   (only when Cody says so)
python3 tools/hang-release.py live     copy hang/test/ to hang/   (only when Cody says so)

Each build keeps its own times.json (open times, ideas and the "sheet" address), so live's settings are never overwritten.
The approvals page is approve/ inside each build.
"""
import re, shutil, sys
from pathlib import Path

HANG = Path(__file__).resolve().parent.parent / 'hang'
DEV, TEST = HANG / 'dev', HANG / 'test'
KEEP = {'dev', 'test', 'times.json'}
VER = re.compile(r'(?:<p class="ver">Dev|<!-- version) v(\d+\.\d\d)(?:</p>| -->)')

def version(build):
    page = build / 'index.html'
    return 'v' + VER.search(page.read_text()).group(1) if page.exists() else 'none yet'

def stamp(build, number):
    page = build / 'index.html'
    label = f'<p class="ver">Dev {number}</p>' if build == DEV else f'<!-- version {number} -->'
    page.write_text(VER.sub(label, page.read_text()))

def copy(source, target):
    target.mkdir(exist_ok=True)
    for old in target.iterdir():
        if old.name not in KEEP:
            shutil.rmtree(old) if old.is_dir() else old.unlink()
    for item in source.iterdir():
        if item.name in ('dev', 'test'):
            continue
        if item.name in KEEP and (target / item.name).exists():
            continue
        if item.is_dir():
            shutil.copytree(item, target / item.name)
        else:
            shutil.copy(item, target / item.name)
    stamp(target, version(source))

step = sys.argv[1] if len(sys.argv) > 1 else ''
if step == 'bump':
    n = int(version(DEV)[1:].replace('.', '')) + 1
    stamp(DEV, f'v{n // 100}.{n % 100:02}')
elif step == 'tester':
    copy(DEV, TEST)
elif step == 'live':
    copy(TEST, HANG)
else:
    sys.exit(__doc__)
print(f'Live: {version(HANG)}\nTester: {version(TEST)}\nDev: {version(DEV)}')
