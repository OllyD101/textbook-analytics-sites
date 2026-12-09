"""One-off: split docs/index.html into frontend/src/* parts (line-level, so concatenation is byte-identical)."""
import re, pathlib, sys
root = pathlib.Path(__file__).resolve().parent.parent
lines = (root/'docs/index.html').read_text(encoding='utf-8').split('\n')
# note: split on \n keeps exact content; rejoin with \n
def find(pred, start=0):
    for i in range(start, len(lines)):
        if pred(lines[i]): return i
    raise SystemExit('boundary not found')
style1 = find(lambda l: l == '<style>')
style1_end = find(lambda l: l == '</style>', style1)
script = find(lambda l: l == '<script>', style1_end)
script_end = len(lines) - 1 - [l for l in reversed(lines)].index('</script>')
# second style block inside overlay
style2 = find(lambda l: l.strip().endswith('<style>') or l.strip()=='<style>', style1_end+1) if False else None
parts = []  # (name, start, end) end exclusive
parts.append(('000-head.html', 0, style1+1))
parts.append(('010-styles.css', style1+1, style1_end))
parts.append(('020-body.html', style1_end, script+1))
# JS split at section groups
js_start, js_end = script+1, script_end
marker = re.compile(r'^// [=═]{6,}')
cuts = [js_start]
for i in range(js_start, js_end-2):
    if marker.match(lines[i]) and marker.match(lines[i+2]) and not (i>=2 and marker.match(lines[i-2]) and not marker.match(lines[i-1])):
        if i - cuts[-1] > 60: cuts.append(i)
    elif re.match(r'^// ════ .* ════', lines[i]) and i - cuts[-1] > 60:
        cuts.append(i)
cuts.append(js_end)
def slug(i):
    for k in range(cuts[i], min(cuts[i]+4, js_end)):
        m = re.search(r'[A-Za-z][A-Za-z0-9 &/\'-]{3,}', re.sub(r'[=═]','',lines[k]).replace('//',''))
        if m and not marker.match(lines[k]):
            return re.sub(r'[^a-z0-9]+','-',m.group(0).lower()).strip('-')[:40]
    return 'section'
for n in range(len(cuts)-1):
    parts.append((f'1{n:02d}-{slug(n)}.js', cuts[n], cuts[n+1]))
parts.append(('999-tail.html', js_end, len(lines)))
src = root/'frontend/src'; src.mkdir(parents=True, exist_ok=True)
for f in src.iterdir(): f.unlink()
# every part ends with its trailing newline except the final one
for name, a, b in parts:
    text = '\n'.join(lines[a:b]) + ('\n' if b < len(lines) else '')
    (src/name).write_text(text, encoding='utf-8', newline='')
print(len(parts), 'parts')
