import hashlib, json, re, datetime
from pathlib import Path
try:
    import yaml
    HAVE_YAML = True
except Exception:
    HAVE_YAML = False

CHECKOUT = Path('/home/amir/.local/share/gstack-codex')
RENDERED = CHECKOUT / '.agents' / 'skills'
PROV = Path('/home/amir/.cline/skills/gstack-standards/references/provenance.json')
WSL = Path('/home/amir/.cline/skills')
WIN = Path('/mnt/c/Users/HP/.cline/skills')
PROJ_SKILLS = Path('/home/amir/version04/.agents/skills')
INSTALLER = Path('/home/amir/version04/.agents/tools/install-gstack-cline.py')

def sha256(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def parse_fm(p):
    txt = p.read_text(encoding='utf-8', errors='replace')
    m = re.match(r'\A---\n(.*?)\n---\n', txt, re.S)
    if not m:
        return None, txt
    if HAVE_YAML:
        try:
            return yaml.safe_load(m.group(1)) or {}, txt
        except Exception as e:
            return {'__yaml_error__': str(e)}, txt
    return {'__no_yaml__': True}, txt

prov = json.loads(PROV.read_text())
report = {
    'checked_at_utc': datetime.datetime.utcnow().isoformat() + 'Z',
    'yaml_available': HAVE_YAML,
    'provenance_version': prov['version'],
    'provenance_revision': prov['revision'],
    'issues': [],
    'skills': {},
}

rendered = sorted(p.name for p in RENDERED.glob('gstack-*') if p.is_dir() and (p / 'SKILL.md').is_file())
wsl_dirs = sorted(p.name for p in WSL.iterdir() if p.is_dir())
win_dirs = sorted(p.name for p in WIN.iterdir() if p.is_dir())
report['rendered_source_count'] = len(rendered)
report['rendered_source_names'] = rendered
report['installed_wsl'] = wsl_dirs
report['installed_win'] = win_dirs
report['wsl_set_matches_source_plus_standards'] = set(wsl_dirs) == set(rendered) | {'gstack-standards'}
report['win_set_equals_wsl_set'] = set(win_dirs) == set(wsl_dirs)
if not report['wsl_set_matches_source_plus_standards']:
    report['issues'].append(f"WSL set mismatch: source-only={sorted(set(rendered)-set(wsl_dirs))} installed-only={sorted(set(wsl_dirs)-set(rendered)-{'gstack-standards'})}")

standards_txt = None
m2 = re.search(r'STANDARDS = """(.*?)"""', INSTALLER.read_text(encoding='utf-8'), re.S)
if m2:
    standards_txt = m2.group(1).strip()

for name in wsl_dirs:
    d = WSL / name
    e = {}
    sk = d / 'SKILL.md'
    e['skill_md_exists'] = sk.is_file()
    if sk.is_file():
        md, txt = parse_fm(sk)
        e['frontmatter_ok'] = md is not None and '__yaml_error__' not in md
        e['name_matches_dir'] = (md or {}).get('name') == name
        e['description_present'] = bool(((md or {}).get('description') or '').strip())
        e['skill_md_bytes'] = sk.stat().st_size
    if name == 'gstack-standards':
        e['provenance_json_exists'] = (d / 'references/provenance.json').is_file()
        e['upstream_license_exists'] = (d / 'references/UPSTREAM-LICENSE.txt').is_file()
        if standards_txt is not None and sk.is_file():
            e['standards_matches_installer_template'] = standards_txt == sk.read_text(encoding='utf-8', errors='replace').strip()
    else:
        ref = d / 'references/upstream-SKILL.md'
        e['upstream_ref_exists'] = ref.is_file()
        if ref.is_file():
            dg = sha256(ref)
            e['digest'] = dg
            e['matches_provenance'] = prov['skills'].get(name) == dg
            rs = RENDERED / name / 'SKILL.md'
            e['rendered_source_exists'] = rs.is_file()
            if rs.is_file():
                e['matches_current_source'] = sha256(rs) == dg
            # internal file references in upstream SKILL.md
            links = re.findall(r'\]\(([^)#\s]+)\)', ref.read_text(encoding='utf-8', errors='replace'))
            missing = []
            for lnk in links:
                if lnk.startswith(('http://', 'https://', 'mailto:')):
                    continue
                target = (d / lnk).resolve()
                if CHECKOUT.resolve() not in target.parents and not target.exists():
                    if not target.exists():
                        missing.append(lnk)
            e['internal_file_links'] = len([l for l in links if not l.startswith(('http', 'mailto'))])
            e['missing_link_targets'] = sorted(set(missing))[:8]
            e['missing_link_count'] = len(set(missing))
    report['skills'][name] = e

# WSL vs Windows mirror check (SKILL.md + upstream-SKILL.md digests)
mirror = []
for name in wsl_dirs:
    for rel in ('SKILL.md', 'references/upstream-SKILL.md'):
        a, b = WSL / name / rel, WIN / name / rel
        if a.is_file() and b.is_file():
            if sha256(a) != sha256(b):
                mirror.append(f'{name}/{rel} DIFFERS')
        else:
            mirror.append(f'{name}/{rel} missing (wsl={a.is_file()} win={b.is_file()})')
report['wsl_win_mirror_mismatches'] = mirror

# project legacy growth skills
legacy = {}
if PROJ_SKILLS.is_dir():
    for p in sorted(PROJ_SKILLS.iterdir()):
        if p.is_dir():
            sk = p / 'SKILL.md'
            e = {'skill_md_exists': sk.is_file()}
            if sk.is_file():
                md, _ = parse_fm(sk)
                e['frontmatter_ok'] = md is not None and '__yaml_error__' not in md
                e['name_matches_dir'] = (md or {}).get('name') == p.name
                e['description_present'] = bool(((md or {}).get('description') or '').strip())
            legacy[p.name] = e
report['legacy_project_skills'] = legacy
report['legacy_count'] = len(legacy)

ok = sum(1 for n, e in report['skills'].items() if e.get('skill_md_exists') and e.get('frontmatter_ok') and e.get('name_matches_dir') and e.get('description_present'))
report['summary_structure_pass'] = f'{ok}/{len(report["skills"])}'
report['digest_pass'] = sum(1 for n, e in report['skills'].items() if e.get('matches_current_source'))
report['provenance_pass'] = sum(1 for n, e in report['skills'].items() if e.get('matches_provenance'))
report['legacy_structure_pass'] = sum(1 for n, e in legacy.items() if e.get('frontmatter_ok') and e.get('name_matches_dir'))

Path('/tmp/gstack-skill-audit.json').write_text(json.dumps(report, indent=2))
print('structure_pass:', report['summary_structure_pass'])
print('digest_matches_current_source:', report['digest_pass'], '/ 56 workflows')
print('digest_matches_provenance:', report['provenance_pass'], '/ 56 workflows')
print('wsl_set_matches_source_plus_standards:', report['wsl_set_matches_source_plus_standards'])
print('win_set_equals_wsl_set:', report['win_set_equals_wsl_set'])
print('wsl_win_mirror_mismatches:', len(mirror))
print('legacy_structure_pass:', report['legacy_structure_pass'], '/', report['legacy_count'])
print('yaml_available:', HAVE_YAML)
print('issues:', report['issues'])
missing_total = {n: e.get('missing_link_count', 0) for n, e in report['skills'].items() if e.get('missing_link_count')}
print('skills_with_missing_internal_links:', missing_total if missing_total else 'NONE')
