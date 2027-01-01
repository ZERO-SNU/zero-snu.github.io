"""글이 CONTRIBUTING.md 의 규칙을 지키는지 검사한다: python3 tools/check_posts.py [파일…]  (파일을 안 적으면 모든 글)
어긋난 곳마다 파일, 줄, 고치는 법을 적는다. 하나라도 있으면 실패로 끝난다."""
import datetime, os, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
KINDS = ('projects', 'build', 'lab', 'news'); KST = datetime.timezone(datetime.timedelta(hours=9))


def has_place(b):   # 사진 정보(EXIF)에 위치 칸(GPS, 0x8825)이 있는가
    i = b.find(b'Exif\0'); return i >= 0 and any(q in b[i:i + 400] for q in (b'\x88\x25\x00\x04', b'\x25\x88\x04\x00'))


def check(name, s, today=None):
    """글 하나의 (줄, 고치는 법) 목록"""
    bad, today = [], today or datetime.datetime.now(KST).date().isoformat(); add = lambda n, m: bad.append((n, m))
    if not re.fullmatch(r'[a-z0-9-]+\.md', name): add(1, '파일 이름은 영문 소문자, 숫자, 빼기(-)로만 쓴다. 예: lidar-basic.md')
    m = re.match(r'---\r?\n(.*?)\r?\n---\r?\n', s, re.S)
    if not m: return bad + [(1, '맨 위에 ---로 감싼 정보 칸이 없다. archetypes 폴더의 글 틀을 복사해서 쓴다')]
    head = {k: v.split(' #')[0].strip().strip('"\'') for k, v in re.findall(r'(?m)^(\w+):[ \t]*(.*)$', m[1])}; at = lambda k: next((i for i, l in enumerate(m[1].splitlines(), 2) if l.startswith(k + ':')), 1)
    for k, t in (('title', '글 제목'), ('description', '한 줄 설명'), ('date', '올리는 날')):
        if not head.get(k): add(1, f'{k}({t})가 비어 있다')
    for k, t in (('title', '글 제목'), ('description', '한 줄 설명'), ('linkTitle', '짧은 이름'), ('short', '짧은 이름'), ('authors', 'name: 이름}'), ('title', '프로젝트 이름')):
        if t in head.get(k, '') and (k != 'description' or head[k] == t): add(at(k), f'{k}에 글 틀의 "{t.rstrip("}")}"이 그대로 남아 있다')
    if not re.match(r'\d{4}-\d\d-\d\d', head.get('date', '')): add(at('date'), 'date는 2027-01-31처럼 쓴다')
    elif head['date'][:10] > today: add(at('date'), 'date가 앞날이라 그날까지 글이 보이지 않는다')
    if 'images' in head: add(at('images'), 'images 줄을 지운다. 링크 미리보기는 로고로 통일한다')
    if head.get('cover') and not (ROOT / 'static' / head['cover'].lstrip('/')).is_file(): add(at('cover'), f'cover 그림이 없다: {head["cover"]}')
    if '**이 글에서 다루는 것**\n\n무엇을 알게 되는지' in s.replace('\r', ''): add(1, '글 틀의 안내 문장이 그대로 남아 있다')
    code, last = False, 0
    for n, l in enumerate(s[m.end():].splitlines(), s[:m.end()].count('\n') + 1):
        if re.match(r'\s*```', l):
            if 'mermaid' in l: add(n, '순서도는 mermaid 대신 {{< flow "상자 | 설명" "*핵심 상자 | 설명" >}}{{< /flow >}}로 그린다')
            code = not code; continue
        for p in re.findall(r'(?<![\d.])\d{1,3}(?:\.\d{1,3}){3}(?![\d.]*\d)', l):
            if not p.startswith(('192.168.0.', '127.', '0.0.')): add(n, f'IP 주소({p})를 지운다. 누구나 볼 수 있다')
        if re.search(r'(?i)(비밀번호|비번|password|passwd)\s*[:=은는]\s*[\w!@#$]{3,}', l): add(n, '비밀번호를 지운다. 누구나 볼 수 있다')
        if re.search(r'[\w.+-]+@[\w-]+\.(com|net|org|ac\.kr|kr)(?![a-z])', l): add(n, '이메일 주소를 지운다')
        if code: continue
        if h := re.match(r'(#+) +(.*)', l):
            if len(h[1]) != 2: add(n, '제목은 ## 하나만 쓴다. 작은 제목은 **굵은 글씨**만 있는 줄로 쓴다')
            elif k := re.match(r'(\d+)\. ', h[2]):
                if int(k[1]) != last + 1: add(n, f'제목 번호가 {last + 1}이어야 한다')
                last = int(k[1])
            elif last: add(n, f'제목 앞에 번호를 붙인다: ## {last + 1}. {h[2]}')
        t = re.sub(r'`[^`]*`|“[^”]*”|"[^"]*"', '', l)
        if re.search(r'((?<!아)니다|세요|까요|해요|예요|이에요|네요)\s*([.!?)|]|$)', t): add(n, '문장을 ~이다, ~한다로 끝낸다')
        if re.match(r'!\[', l.strip()): add(n, '그림은 ![]() 대신 {{< fig src="주소" alt="설명" >}}캡션{{< /fig >}}로 넣는다')
        if re.search(r'<(img|br|div|span|font|table|center|hr)\b', t): add(n, 'HTML 태그를 쓰지 않는다. 모양은 자동으로 맞춰진다')
        if re.fullmatch(r'\s*(-{3,}|\*{3,}|_{3,})\s*', l): add(n, '구분선을 지운다. ## 제목마다 자동으로 생긴다')
        for a in re.findall(r'\{\{< (?:fig|vid) ([^>]*)>}}', l):
            f = re.search(r'src="([^"]*)"', a); p = ROOT / 'static' / f[1].lstrip('/') if f else None
            if not re.search(r'alt="[^"]+"', a): add(n, '그림에 alt="무엇을 보여 주는 그림인지"를 적는다')
            if not p or not p.is_file(): add(n, f'그림 파일이 없다: {f[1] if f else "src 가 비었다"}'); continue
            if p.stat().st_size > (1 << 20) * (1.2 if p.suffix in ('.png', '.jpg', '.jpeg', '.webp') else 8): add(n, f'{p.name}이 너무 크다({p.stat().st_size / 1e6:.1f} MB). 그림은 1 MB, 영상은 8 MB 아래로 줄인다')
            if p.suffix.lower() in ('.jpg', '.jpeg') and has_place(p.read_bytes()[:65536]): add(n, f'{p.name}에 찍은 위치가 남아 있다. 지우고 다시 넣는다')
    if code: add(1, '``` 로 연 코드 칸을 닫지 않았다')
    return bad


if __name__ == '__main__':
    files = [pathlib.Path(a).resolve() for a in sys.argv[1:]] or [f for k in KINDS for f in sorted((ROOT / 'content' / k).rglob('*.md'))]
    files = [f for f in files if f.is_file() and f.name != '_index.md' and f.suffix == '.md' and f.relative_to(ROOT).parts[:1] == ('content',) and f.relative_to(ROOT).parts[1] in KINDS]
    bad = [(f.relative_to(ROOT).as_posix(), *b) for f in files for b in check(f.name, f.read_text(encoding='utf8'))]; out = [f'글 {len(files)}개 검사, 고칠 곳 {len(bad)}개']
    for f, n, m in bad: print(f'::error file={f},line={n}::{m}' if os.getenv('GITHUB_ACTIONS') else f'{f}:{n}  {m}'); out.append(f'- `{f}` {n}째 줄: {m}')
    print(out[0])
    if p := os.getenv('GITHUB_STEP_SUMMARY'): open(p, 'a', encoding='utf8').write('\n'.join(out) + '\n')
    sys.exit(bool(bad))
