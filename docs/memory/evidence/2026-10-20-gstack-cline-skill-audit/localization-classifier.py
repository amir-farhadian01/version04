import difflib
from pathlib import Path
RENDERED = Path('/home/amir/.local/share/gstack-codex/.agents/skills')
WSL = Path('/home/amir/.cline/skills')
WIN_PREFIX = '/mnt/c/Users/HP/.codex'

def is_groot_detection(l):
    return 'GSTACK_ROOT' in l and ('git rev-parse' in l or 'GSTACK_ROOT="' in l) and ('CODEX_HOME' in l or WIN_PREFIX in l)

def is_path_sub(l, r):
    return (WIN_PREFIX in r) and (l.replace('~/.codex', WIN_PREFIX) == r)

hunks = {'groot':0, 'path_sub':0}
other = []
for name in sorted(p.name for p in RENDERED.glob('gstack-*')):
    a = (RENDERED/name/'SKILL.md').read_text(encoding='utf-8', errors='replace').splitlines()
    b = (WSL/name/'references/upstream-SKILL.md').read_text(encoding='utf-8', errors='replace').splitlines()
    for tag,i1,i2,j1,j2 in difflib.SequenceMatcher(None,a,b,autojunk=False).get_opcodes():
        if tag=='equal': continue
        left = a[i1:i2]; right = b[j1:j2]
        if tag=='replace' and len(left)==len(right) and all(is_groot_detection(l) and is_groot_detection(r) for l,r in zip(left,right)):
            hunks['groot'] += len(left)
        elif tag=='replace' and len(left)==len(right) and all(is_path_sub(l,r) for l,r in zip(left,right)):
            hunks['path_sub'] += len(left)
        else:
            other.append((name, tag, i1+1, left[:1], right[:1]))
print('hunk lines classified: GROOT_DETECTION =', hunks['groot'], '| PATH_SUB =', hunks['path_sub'])
print('unclassified hunks:', len(other))
for o in other[:10]:
    print(' *', o[0], o[1], 'line', o[2]); print('   <', o[3][0][:180] if o[3] else ''); print('   >', o[4][0][:180] if o[4] else '')
print('RESULT:', 'ALL_56_PURE_LOCALIZATION' if not other else 'OTHER_DIFFS_PRESENT')
