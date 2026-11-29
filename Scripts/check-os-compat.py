# For each strong (non-weak) undefined symbol in a Mach-O slice, check that the
# library it binds to exports it in a given SDK's .tbd stubs. A strong symbol
# missing on the target OS makes dyld abort the launch before any app code runs.
import subprocess, sys, re, os, collections
binary, arch, sdk = sys.argv[1], sys.argv[2], sys.argv[3]
lines = subprocess.check_output(['nm', '-m', '-arch', arch, binary], text=True).splitlines()
deps = {}
for l in subprocess.check_output(['otool', '-arch', arch, '-L', binary], text=True).splitlines()[1:]:
    p = l.strip().split(' (')[0]; deps[os.path.basename(p).replace('.dylib', '')] = p
def tbd(install):
    base = sdk + install
    for c in [base + '.tbd', re.sub(r'\.dylib$', '.tbd', base)]:
        if os.path.exists(c): return c
    if '.framework/' in install:
        fw = install.split('.framework/')[0] + '.framework'
        name = os.path.basename(fw).replace('.framework', '')
        for c in [sdk + fw + '/' + name + '.tbd', sdk + fw + '/Versions/A/' + name + '.tbd', sdk + fw + '/Versions/C/' + name + '.tbd']:
            if os.path.exists(c): return c
    return None
cache = {}
def resolve_install(install):
    return tbd(install)
def text_with_reexports(path, seen=None):
    # The library's exports plus everything it re-exports (e.g. SwiftUI -> SwiftUICore).
    seen = seen or set()
    if path in seen: return ''
    seen.add(path)
    t = open(path, errors='replace').read()
    for inst in re.findall(r"re-?exports?[^\n]*?\n?[^\]]*", t):
        pass
    out = [t]
    for inst in set(re.findall(r"(/System/Library/[^'\"\s,\]]+|/usr/lib/[^'\"\s,\]]+)", t)):
        if inst.endswith(('.dylib', )) or '.framework/' in inst:
            sub = tbd(inst)
            if sub and sub != path and ('reexport' in t.lower() or 're-export' in t.lower()):
                out.append(text_with_reexports(sub, seen))
    return '\n'.join(out)
missing = collections.defaultdict(list); nolib = set(); checked = 0
for l in lines:
    if '(undefined)' not in l or 'weak' in l: continue
    m = re.search(r'external (\S+) \(from ([^)]+)\)', l)
    if not m: continue
    sym, lib = m.group(1), m.group(2)
    install = deps.get(lib) or deps.get('lib' + lib)
    path = tbd(install) if install else None
    if not path: nolib.add(lib); continue
    if path not in cache: cache[path] = text_with_reexports(path)
    checked += 1
    s = sym[1:] if sym.startswith('_') else sym  # tbd lists Swift/C symbols with the leading underscore; try both
    objc = re.match(r'_OBJC_(?:META)?CLASS_\$_(.+)', sym)
    if objc:
        name = objc.group(1)
        if re.search(r"(?<![A-Za-z0-9_])" + re.escape(name) + r"(?![A-Za-z0-9_])", cache[path]): continue
    if sym not in cache[path] and s not in cache[path]:
        missing[lib].append(sym)
print(f'{os.path.basename(binary)} [{arch}] vs {os.path.basename(sdk.rstrip("/"))}: strong checked {checked}, missing {sum(map(len, missing.values()))}, libs without tbd {sorted(nolib)}')
for lib, syms in missing.items():
    print(f'  {lib}: {len(syms)}')
    for s in syms[:12]: print('    ', s)
