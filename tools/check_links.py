"""빌드된 사이트의 내부 링크와 그림이 실제로 있는지 검사한다: python3 tools/check_links.py public"""
import html, os, re, sys
from urllib.parse import unquote, urlparse, urljoin
root = sys.argv[1]; bad = set(); n = 0
home = open(os.path.join(root, 'index.html'), encoding='utf8').read()
base = re.search(r'rel="?canonical"? href="?([^" >]+)', home)[1]
for d, _, fs in os.walk(root):
    for f in fs:
        if not f.endswith('.html'): continue
        p = os.path.join(d, f); rel = os.path.relpath(p, root).replace(os.sep, '/')
        s = re.sub(r'<(script|pre)\b.*?</\1>', '', open(p, encoding='utf8').read(), flags=re.S)
        for a, b in re.findall(r'\s(?:href|src)=(?:"([^"]*)"|([^\s">]+))', s):
            u = urljoin(base + rel, html.unescape(a or b))
            if not u.startswith(base): continue
            n += 1; t = os.path.join(root, unquote(urlparse(u).path)[len(urlparse(base).path):])
            if not (os.path.isfile(t) or os.path.isfile(os.path.join(t, 'index.html'))): bad.add((rel, u))
print(f'내부 링크 {n}개 검사, 깨짐 {len(bad)}개')
for b in sorted(bad): print(*b)
assert n > 100, '링크를 찾지 못함'
sys.exit(bool(bad))
