"""Guide 맨 위에서 내려받는 압축 파일을 만든다: python3 tools/pack_race.py  ->  static/race/*.zip (배포할 때 자동 실행)"""
import pathlib, zipfile
R = pathlib.Path(__file__).resolve().parent.parent; OUT = R / 'static/race'
SETS = {'my_drive': 'skeleton', 'example_fast': 'fast', 'example_map': 'map', 'venue_map': 'venue_map'}   # 압축 파일 이름: examples 안의 폴더

def files(name, src):
    base = R / 'examples' / src; top = name if src == 'venue_map' else ''
    return [(p, pathlib.PurePosixPath(top, p.relative_to(base).as_posix())) for p in sorted(base.rglob('*')) if p.is_file() and '__pycache__' not in p.parts]
def pack(name, items):
    with zipfile.ZipFile(OUT / f'{name}.zip', 'w', zipfile.ZIP_DEFLATED) as z:
        for p, a in items: z.write(p, str(a))
    assert items, name

every = [(OUT / 'zero_race_guide.pdf', pathlib.PurePosixPath('2027_ZERO_RACE/Guide.pdf'))]
for n, s in SETS.items():
    f = files(n, s); pack(n, f)
    every += [(p, pathlib.PurePosixPath('2027_ZERO_RACE', n if n.startswith('example') else '', a)) for p, a in f]
pack('2027_ZERO_RACE', every)
