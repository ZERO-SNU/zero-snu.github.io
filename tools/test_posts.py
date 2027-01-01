"""check_posts.py 시험: 채운 글 틀은 통과하고, 어긋난 글은 걸린다"""
import pathlib
from check_posts import ROOT, check
for f in (ROOT / 'archetypes').glob('*.md'):
    s = f.read_text(encoding='utf8'); assert check('a.md', s, '2027-12-31'), '채우지 않은 글 틀이 통과했다'
    for a, b in (('글 제목', '센서 읽기'), ('[프로젝트 이름]', '[S1]'), ('짧은 이름', '센서'), ('description: 한 줄 설명', 'description: 거리 재기'), ('name: 이름}]', 'name: ZERO}]'), ('무엇을 알게 되는지 한두 문장으로 적는다.', '거리를 읽는다.')): s = s.replace(a, b)
    assert check('a.md', s, '2027-12-31') == [], (f.name, check('a.md', s, '2027-12-31'))
GOOD = '---\ntitle: 센서\ndescription: 거리\ndate: 2027-01-01\n---\n\n## 1. 시작\n\n거리를 잰다.\n'
assert check('a.md', GOOD, '2027-01-01') == []
for add, word in (('거리를 잽니다.', '~이다'), ('```mermaid\n```', 'mermaid'), ('![a](b.png)', 'fig'), ('<br>', 'HTML'), ('---', '구분선'), ('# 큰 제목', '##'), ('## 3. 셋', '2이어야'), ('## 셋', '번호를'), ('차는 10.20.30.40에 있다.', 'IP'), ('메일은 a@b.com으로 받는다.', '이메일'),
                  ('{{< fig src="/없다.png" alt="a" >}}{{< /fig >}}', '없다'), ('{{< fig src="/images/share-logo.jpg" alt="" >}}{{< /fig >}}', 'alt'), ('```python', '닫지')):
    r = check('a.md', GOOD + '\n' + add + '\n', '2027-01-01'); assert len(r) == 1 and word in r[0][1], (add, r)
assert check('a.md', GOOD + '\n벽이 아니다.\n', '2027-01-01') == []
assert '앞날' in check('a.md', GOOD, '2026-12-31')[0][1] and check('센서.md', GOOD, '2027-01-01') and check('a.md', '안녕')
print('글 규칙 시험 통과')
