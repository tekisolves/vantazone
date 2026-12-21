# HIDDEN CODE (0.60): a // comment in the middle of a line silently switches off whatever comes after it on that line. It has bitten this game
# five times (0.50, 0.56 twice, 0.58 twice). This reads every source file and fails if the text after a // looks like live code.
# usage: python3 next-src/tests/hidden_code.py          (no browser, under a second)
import re, sys, pathlib
SRC = pathlib.Path(__file__).resolve().parent.parent / 'src'; bad = []
CODE = re.compile(r"(\bif \([^)]*\) ?[\w.]+[(=.]|\bfor \((const|let) |\bconst \w+ = |\bthis\.\w+(\.\w+)*\([^)]*\);|\b[a-z]\w*\.\w+\([^)]*\);|\breturn [^.]*;)")
for f in sorted(SRC.rglob('*.js')):
    for n, line in enumerate(f.read_text().split('\n'), 1):
        # find a // that is not inside a string / template / URL
        q = None; i = 0; at = -1
        while i < len(line) - 1:
            c = line[i]
            if q:
                if c == '\\': i += 1
                elif c == q: q = None
            elif c in '\'"`': q = c
            elif c == '/' and line[i + 1] == '/' and (i == 0 or line[i - 1] not in ':\\'): at = i; break
            i += 1
        if at <= 0 or not line[:at].strip(): continue          # (whole-line comments may quote code)
        m = CODE.search(line[at + 2:])
        t = line[at + 2:].rstrip()
        if t.endswith('}') and t.count('}') > t.count('{'): bad.append(f'{f.relative_to(SRC)}:{n}  a closing brace behind a comment'); continue
        if m and line.rstrip().endswith((';', '}')): bad.append(f'{f.relative_to(SRC)}:{n}  ...{line[at:at + 40]}... {m.group(0)[:50]}')
print('\n'.join(bad)); print(('FAIL ' if bad else 'ok   ') + f'HIDDEN    {len(bad)} lines with live code behind a comment'); sys.exit(1 if bad else 0)
