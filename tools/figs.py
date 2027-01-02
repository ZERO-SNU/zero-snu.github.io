"""순서도 그림을 한 틀로 그린다: py tools/figs.py [이름 일부]. 연한 상자 = 부품, 파란 상자 = 그 그림의 핵심, 주황 선 = 전기, 점선 = 필요할 때만."""
import base64, json, math, os, pathlib, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parent.parent
NAVY, BLUE, PALE, RED, ORANGE = '#1b2b4d', '#1d5fc4', '#e6edf7', '#d9534f', '#f26b1d'


def box(x, y, w, a, *b, h=78, c=PALE):
    ink = '#fff' if c in (BLUE, RED, NAVY) else '#111'; top = y + h / 2 - 11 * len(b) + 7
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="{c}" stroke="{c if c == RED else NAVY}" stroke-width="1.5"/><g text-anchor="middle" fill="{ink}"><text x="{x + w / 2}" y="{top}" font-size="19" font-weight="800">{a}</text>' + ''.join(f'<text x="{x + w / 2}" y="{top + 23 * (i + 1)}" font-size="16">{t}</text>' for i, t in enumerate(b)) + '</g>'


def line(*p, c=NAVY, dash=False, both=False):
    m = {NAVY: 'n', ORANGE: 'o'}[c]
    return f'<path d="M{" L".join(f"{x} {y}" for x, y in p)}" fill="none" stroke="{c}" stroke-width="2.2" marker-end="url(#{m})"{" stroke-dasharray=\'7 5\'" if dash else ""}{f" marker-start=\'url(#{m})\'" if both else ""}/>'


def text(x, y, t, c='#111', a='middle', w=700, s=16): return f'<text x="{x}" y="{y}" text-anchor="{a}" font-size="{s}" font-weight="{w}" fill="{c}">{t}</text>'



def row(*t, y=8, x=4, x1=996, gap=52, key=-1, h=78):   # 상자를 한 줄로 놓고 화살표로 잇는다
    w = (x1 - x - gap * (len(t) - 1)) / len(t); at = [x + i * (w + gap) for i in range(len(t))]
    return ''.join(line((a - gap + 3, y + h / 2), (a - 3, y + h / 2)) for a in at[1:]) + ''.join(box(a, y, w, *b, h=h, c=BLUE if i == key else PALE) for i, (a, b) in enumerate(zip(at, t)))


def waypoints():   # 대회장 지도 위에 웨이포인트를 그린다
    V = json.loads((ROOT / 'static/race/maps/venue.json').read_text()); k, ox, oy = 42, 478, 196; at = lambda p: (round(ox + k * p[0], 1), round(oy - k * p[1], 1)); L = V['line']; n = len(L)
    dot = lambda P, r, c: ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>' for x, y in map(at, P)); d = ' '.join('M' + 'L'.join('%s %s' % at(p) for p in w) + 'Z' for w in V['walls']); x, y = at(L[0]); s = ''
    for i in range(100, n, 100):
        (a, b), (c, e) = at(L[i - 3]), at(L[i + 3]); X, Y = at(L[i]); q = math.hypot(c - a, e - b) * (-1 if i in (300, 500) else 1); s += text(X - (e - b) / q * (56 if i > 300 else 46), Y + (c - a) / q * (56 if i > 300 else 46) + 6, i, w=800)
    return f'<path d="{d}" fill="{PALE}" fill-rule="evenodd" stroke="{NAVY}" stroke-width="2.5"/>' + dot(V['short']['line'], 1.6, '#9aa9c2') + dot(L, 1.6, BLUE) + dot([L[i] for i in range(100, n, 100)], 5, BLUE) + f'<path d="M{x - 24} {y}H{x + 24}" stroke="{ORANGE}" stroke-width="5"/>' + line((x + 12, y - 6), (x + 12, y - 44), c=ORANGE) + s + text(x + 36, y + 6, '출발선', a='start', w=800)


def photo(n, x, y, w, h):   # tools/img 의 차 그림. 3D 모델을 잰 치수에 맞춰 옆과 위에서 찍었고 3픽셀이 1 mm 다
    return f'<image href="data:image/webp;base64,{base64.b64encode((ROOT / "tools/img" / (n + ".webp")).read_bytes()).decode()}" x="{x}" y="{y}" width="{w}" height="{h}"/>'


K, X = 1.5, lambda m: round(157.5 + 1.5 * m, 1)   # 치수 그림은 1 mm 를 1.5 로 그리고 뒷바퀴 축을 x = 157.5 에 둔다


def dim(a, b, y, t, c=NAVY, dy=-9): return line((a + 1, y), (b - 1, y), c=c, both=True) + text((a + b) / 2, y + dy, t, w=800, s=18)


def thin(*p): return ''.join(f'<path d="M{a} {b}L{c} {d}" stroke="#7d8eab" stroke-width="1.3" stroke-dasharray="4 4"/>' for a, b, c, d in p)


def size():   # 옆에서 본 치수. 바닥은 y = 325
    g = 325; Z = lambda m: g - K * m; s = photo('car-side', 0, g - 255, 840, 260) + f'<path d="M4 {g}H990" stroke="{NAVY}" stroke-width="2"/>'
    s += thin((X(0), 30, X(0), 212), (X(264), 30, X(264), 88), (X(0), g, X(0), 378), (X(324), g, X(324), 378), (X(-97), 300, X(-97), 436), (X(438), 290, X(438), 436)) + dim(X(0), X(264), 40, '264 mm', ORANGE) + dim(X(0), X(324), 368, '324 mm') + dim(X(-97), X(0), 368, '97') + dim(X(324), X(438), 368, '114') + dim(X(-97), X(438), 426, '535 mm')
    for m, x, t in ((155, 290, 'LiDAR 맨 위'), (140, 290, 'LiDAR 빛'), (88, 320, '상판 윗면'), (50, 375, '바퀴 축'), (21, 300, '차 바닥')): s += thin((X(x), Z(m), 838, Z(m))) + text(846, Z(m) + 6 + (-5 if m == 155 else 3 if m == 140 else 0), f'{t} {m}', a='start', w=800)
    for m, x, t in ((138, 170, '컴퓨터 맨 위 138'), (102, 59, 'VESC 윗면 102')): s += text(X(x), Z(m) - 18 - (8 if m == 138 else 0), t, w=800)
    return s + text(990, 30, '높이는 바닥에서부터, 단위 mm', a='end', w=400)


def size_top():   # 위에서 본 치수. 차의 가운데 줄은 y = 290
    c = 290; Y = lambda m: c - K * m; s = photo('car-top', 0, c - 220, 840, 440)
    s += thin((X(0), 30, X(0), 78), (X(324), 30, X(324), 78), (X(374), Y(140.5), 900, Y(140.5)), (X(374), Y(-140.5), 900, Y(-140.5)), (X(10), Y(-60), X(10), 556), (X(320), Y(-20), X(320), 556)) + dim(X(0), X(324), 40, '축간 324 mm') + dim(X(10), X(320), 546, '상판 310 mm')
    s += line((890, Y(140.5) + 1), (890, Y(-140.5) - 1), both=True) + text(900, c + 6, '폭 281 mm', a='start', w=800, s=18)
    for x, y, t, u in ((59, -2, 'VESC', '75 x 70'), (170, -5, '컴퓨터', '100 x 80'), (264, 0, 'LiDAR', '50 x 50')): s += f'<rect x="{X(x) - 40}" y="{Y(y) - 24}" width="80" height="48" rx="5" fill="#fff" stroke="{NAVY}" stroke-width="1.2"/>' + text(X(x), Y(y) - 4, t, w=800) + text(X(x), Y(y) + 16, u, w=800)
    return s


def deck():   # 상판 구멍 지도. 1 mm 를 2.7 로 그리고 뒷바퀴 축을 x = 60 에 둔다. 외곽과 구멍은 F1TENTH Platform Deck V3 도면 값이다
    k, c = 2.7, 232; X = lambda m: round(60 + k * m, 1); Y = lambda m: round(c - k * m, 1); GRAY = '#7d8eab'
    h = [(-155, 14.7), (-153.3, 19.7), (-134, 43.9), (-130.8, 53.2), (-130.8, 64.5), (-128.5, 70.2), (-122.8, 72.5), (53.2, 72.5), (65.1, 68.6), (100.4, 42.7), (110.5, 36.6), (121.4, 32), (149.5, 22.8), (153.5, 20), (155, 15.2)]
    s = f'<path d="M{" L".join(f"{X(x + 160.5)} {Y(y)}" for x, y in h + [(x, -y) for x, y in h[::-1]])}Z" fill="{PALE}" stroke="{NAVY}" stroke-width="2"/>'
    s += ''.join(f'<rect x="{X(a)}" y="{Y(t)}" width="{k * (b - a):.1f}" height="{k * (t - u):.1f}" rx="6" fill="#fff" stroke="{GRAY}" stroke-width="1.2"/>' for a, b, t, u in ((37.7, 220.4, 61.5, 48.5), (37.7, 220.4, -48.5, -61.5), (136, 206, 32.5, -32.5)))
    s += thin((X(0), Y(0), X(328), Y(0)), (X(0), 20, X(0), 480)) + text(X(0) + 8, 476, '뒷바퀴 축 (0)', a='start') + text(X(328) + 6, Y(0) + 6, '앞', a='start', w=800)
    dot = lambda P, r, f: ''.join(f'<circle cx="{X(x)}" cy="{Y(y)}" r="{r}" fill="{f}" stroke="{NAVY}" stroke-width="1.5"/>' for x, y in P)
    s += f'<rect x="{X(130)}" y="{Y(17)}" width="{k * 86:.1f}" height="{k * 58:.1f}" fill="none" stroke="{NAVY}" stroke-dasharray="6 5" stroke-width="1.5"/>'
    s += dot([(x, y) for x in (75, 104.6, 169.3, 198.9) for y in (66.5, -66.5)], 6, ORANGE) + dot([(x, y) for x in (231, 284) for y in (26.5, -26.5)], 6, BLUE) + dot([(x, y) for x in (237.5, 277.5) for y in (20, -20)], 6, '#fff') + dot([(x, y) for x in (42.5, 82.5) for y in (27.5, -39.5)], 8, GRAY) + dot([(x, y) for x in (130, 216) for y in (17, -41)], 6, NAVY)
    s += ''.join(text(X(x), Y(66.5) - 24, v, w=800) for x, v in ((75, 75), (104.6, 105), (169.3, 169), (198.9, 199))) + ''.join(text(X(x), Y(-26.5) + 26 + d, v, w=800) for x, v, d in ((231, 231, 0), (284, 284, 20))) + text(X(62.5), Y(0) - 10, 'VESC', w=800, s=18) + text(X(173), Y(0) - 10, '컴퓨터', w=800, s=18) + text(X(257.5), Y(0) - 10, 'LiDAR', w=800, s=18)
    for i, (f, t) in enumerate(((ORANGE, '상판 고정'), (GRAY, 'VESC'), (NAVY, '컴퓨터'), (BLUE, 'LiDAR 53 간격'), ('#fff', 'LiDAR 40 간격'))): x = 70 + i * 180; s += f'<circle cx="{x}" cy="510" r="7" fill="{f}" stroke="{NAVY}" stroke-width="1.5"/>' + text(x + 15, 516, t, a='start')
    return s


def tub():   # 밑판 나사 지도. 1 mm 를 2.6 으로 그리고 뒷바퀴 축을 x = 90 에 둔다. 나사 자리는 제조사 분해도(등각 투영)에서 계산했고 윤곽은 대략이다
    k, c = 2.6, 222; X = lambda m: round(90 + k * m, 1); Y = lambda m: round(c - k * m, 1)
    h = [(-4, 21), (34, 62), (52, 73), (225, 71), (240, 61), (272, 28), (322, 16)]
    s = f'<path d="M{" L".join(f"{X(x)} {Y(y)}" for x, y in h + [(x, -y) for x, y in h[::-1]])}Z" fill="{PALE}" stroke="{NAVY}" stroke-width="2" stroke-linejoin="round"/><rect x="{X(54)}" y="{Y(57)}" width="{k * 165:.1f}" height="{k * 50:.1f}" rx="6" fill="#fff" stroke="#7d8eab" stroke-width="1.2"/>'
    s += thin((X(0), Y(0), X(338), Y(0)), (X(0), 16, X(0), 440)) + text(X(0) + 8, 436, '뒷바퀴 축 (0)', a='start') + text(X(338) + 6, Y(0) + 6, '앞', a='start', w=800) + text(X(136), Y(32) + 6, '배터리 칸', w=800, s=18)
    for n, f, P in ((1, ORANGE, [(x, y) for x in (75, 104.6, 169.3, 198.9) for y in (66.5, -66.5)]), (2, BLUE, [(21, 23.5), (21, -23.5), (37, 43.5), (37, -43.5)]), (3, NAVY, [(15.5, 12.5), (15.5, -12.5)]), (4, '#7d8eab', [(43, 29.5), (43, -29.5)]), (5, NAVY, [(302, 12), (302, -12)]), (6, '#7d8eab', [(220, 53), (220, -53)])):
        s += ''.join(f'<circle cx="{X(x)}" cy="{Y(y)}" r="11" fill="{f}" stroke="#fff" stroke-width="1.5"/>' + text(X(x), Y(y) + 5, n, c='#fff', w=800, s=14) for x, y in P)
    return s + ''.join(text(X(x), Y(73) - 8, v, w=800) for x, v in ((75, 75), (104.6, 105), (169.3, 169), (198.9, 199)))


OLD = '#9aa9c2'


def bar(x, y, w, t, c, h=34, more=0):   # more: 값이 범위일 때 큰 쪽까지 연하게 잇는다
    return (f'<rect x="{x}" y="{y}" width="{w + more:.1f}" height="{h}" rx="4" fill="{c}" opacity=".45"/>' if more else '') + f'<rect x="{x}" y="{y}" width="{w:.1f}" height="{h}" rx="4" fill="{c}"/>' + text(x + w + more + 10, y + h / 2 + 7, t, a='start', w=800, s=18)


def key(y): return f'<rect x="4" y="{y}" width="18" height="18" rx="3" fill="{OLD}"/><rect x="134" y="{y}" width="18" height="18" rx="3" fill="{BLUE}"/>' + text(30, y + 15, '원래 서보', a='start') + text(160, y + 15, 'B251', a='start')


def servo_spec():   # 서보 사양과 반응 시간. 칸마다 자가 다르다
    s = key(4); W = 185
    for i, (t, u, a, A, b, B, m) in enumerate((('힘', '길수록 세다', 9 / 57.6, '9 kg·cm', 1, '57.6 kg·cm', 0), ('60° 도는 시간', '짧을수록 빠르다', 1, '0.17초', .08 / .17, '0.08초', 0), ('명령 뒤 차가 돌기까지', '짧을수록 빠르다', 1, '약 130 ms', 60 / 130, '60~90 ms', 30 / 130))):
        x = 4 + i * 340; s += text(x, 72, t, a='start', w=800, s=20) + text(x, 97, u, a='start', w=400) + bar(x, 114, W * a, A, OLD) + bar(x, 156, W * b, B, BLUE, more=W * m)
    return s


def servo_gap():   # 명령이 듣기 전에 지나가는 거리. 1 cm 를 9 로 그린다
    s = key(4); k, x = 9, 100
    for i, (v, a, b, c) in enumerate(((3, 39, 18, 27), (5, 65, 30, 45), (6, 78, 36, 54))):
        y = 46 + i * 96; s += text(4, y + 42, f'{v} m/s', a='start', w=800, s=20) + bar(x, y, k * a, f'{a} cm', OLD) + bar(x, y + 38, k * b, f'{b}~{c} cm', BLUE, more=k * (c - b))
    return s + f'<path d="M{x} 36V318" stroke="{NAVY}" stroke-width="2"/>'


C5 = [4 + i * 207 for i in range(5)]   # 다섯 칸짜리 그림의 칸 시작점. 칸 너비 164, 사이 43
FIG = {
    'build/size': (440, size()),
    'build/size-top': (560, size_top()),
    'build/deck': (530, deck()),
    'build/tub': (450, tub()),
    'build/servo-spec': (196, servo_spec()),
    'build/servo-gap': (326, servo_gap()),
    'build/wiring': (440, line((94, 178), (94, 79), (237, 79), c=ORANGE) + line((94, 260), (94, 322), (497, 322), c=ORANGE) + line((330, 38), (330, 14), (906, 14), (906, 37), c=ORANGE) + line((422, 79), (497, 79), c=ORANGE)
        + line((815, 79), (683, 79)) + line((590, 121), (590, 280), both=True) + line((682, 305), (815, 232)) + line((682, 340), (815, 372))
        + box(4, 180, 180, '배터리', '3S LiPo, 11.1 V') + box(240, 40, 180, '전원 보드', '전압을 맞춰 나눈다') + box(500, 40, 180, 'Jetson Orin NX', '모든 계산', c=BLUE) + box(500, 283, 180, 'VESC', '모터 제어기', c=BLUE) + box(818, 40, 178, 'LiDAR', 'UST-10LX') + box(818, 190, 178, '모터', 'Velineon 3500') + box(818, 335, 178, '조향 서보', '앞바퀴를 꺾는다')
        + text(749, 68, '랜선') + text(604, 206, 'USB', a='start') + text(738, 255, '선 3가닥', a='end') + text(750, 385, '신호') + f'<path d="M4 425H44" stroke="{ORANGE}" stroke-width="3"/><path d="M110 425H150" stroke="{NAVY}" stroke-width="3"/>' + text(52, 431, '전기', a='start', w=400) + text(158, 431, '신호와 명령', a='start', w=400)),
    'build/servo': (400, line((157, 60), (225, 60), c=ORANGE) + line((368, 60), (427, 60), c=ORANGE) + line((157, 150), (427, 150)) + line((623, 60), (797, 60), c=ORANGE) + line((623, 150), (797, 150)) + line((623, 260), (690, 260), (690, 153)) + line((623, 330), (797, 330))
        + line((427, 365), (330, 365), dash=True) + box(4, 20, 150, '배터리', '3S LiPo', h=170) + box(228, 26, 137, '퓨즈', '10 A', h=68) + box(430, 20, 190, 'UBEC', '8.4 V로 낮춘다', h=170, c=BLUE) + box(430, 226, 190, 'VESC', '꺾을 각도를 보낸다', h=166) + box(800, 20, 196, '조향 서보', 'B251', h=340)
        + text(191, 48, '+') + text(290, 140, '− 검정') + text(397, 48, '+') + text(710, 48, '빨강 (+)') + text(710, 138, '검정 (−)') + text(701, 215, '흰색 (GND)', a='start', s=15, w=400) + text(710, 318, '검정 (신호)') + text(318, 360, '빨강 (5 V)', RED, a='end') + text(318, 382, '막아 두고 안 쓴다', RED, a='end', w=400)),
    'pnu27/wiring': (510, line((187, 303), (233, 303), c=ORANGE) + line((389, 303), (542, 303), c=ORANGE) + ''.join(line((430, 303), (430, y), (542, y), c=ORANGE) for y in (47, 175, 431)) + line((738, 431), (815, 431), c=ORANGE)
        + line((640, 89), (640, 133)) + line((640, 217), (640, 261), both=True) + line((738, 303), (815, 303)) + line((738, 330), (850, 389))
        + box(4, 264, 180, '배터리 2개', '4S LiPo, 병렬') + box(236, 264, 150, '메인 스위치', 'XT90-S') + box(545, 8, 190, 'LiDAR', 'UST-10LX') + box(545, 136, 190, 'NUC 14 Pro', '모든 계산', c=BLUE) + box(545, 264, 190, 'VESC', '모터 제어기', c=BLUE) + box(545, 392, 190, 'UBEC', '8.4 V로 낮춘다') + box(818, 264, 178, '모터', 'Xerun 4268SD') + box(818, 392, 178, '조향 서보', 'B251')
        + text(486, 36, '퓨즈 3A') + text(486, 164, '퓨즈 10A') + text(486, 420, '퓨즈 10A') + text(654, 117, '랜선', a='start') + text(654, 245, 'USB', a='start') + text(776, 292, '3가닥') + text(772, 376, '신호', a='end') + text(776, 420, '8.4 V') + f'<path d="M4 495H44" stroke="{ORANGE}" stroke-width="3"/><path d="M110 495H150" stroke="{NAVY}" stroke-width="3"/>' + text(52, 501, '전기', a='start', w=400) + text(158, 501, '신호와 명령', a='start', w=400)),
    'build/modes': (150, line((388, 58), (253, 58)) + line((250, 94), (385, 94)) + line((613, 58), (747, 58)) + line((750, 94), (616, 94)) + box(4, 36, 246, '수동', '조이스틱으로 조종') + box(388, 36, 225, '정지', '켜면 여기서 시작') + box(750, 36, 246, '자율', '프로그램이 조종', c=BLUE) + text(319, 45, 'LB 누르기') + text(319, 120, '놓기') + text(681, 45, 'RB 누르기') + text(681, 120, '놓기')),
    's1-actuation/ct-loop': (190, ''.join(line((x, 47), (x + 57, 47)) for x in (207, 471, 735)) + line((897, 89), (897, 150), (367, 150), (367, 90)) + box(4, 8, 200, '목표 각도', 'STN 600 → 18°') + box(267, 8, 202, '비교', '차이가 4°보다 큰가', c=BLUE) + box(531, 8, 202, 'DC 모터', '왼쪽 / 오른쪽 / 끔') + box(795, 8, 201, '바퀴', '실제 각도') + text(632, 177, 'Potentiometer로 잰 각도')),
    's1-decision/sg-node': (344, ''.join(line((392, y + 32), (476, 172 + d), dash=q) + box(4, y, 170, n, h=64) + box(178, y, 212, m, h=64, c='#fff') for n, m, y, d, q in (('lane_trace', '“차선 유지”', 8, -26, False), ('sign_detect', '“빨간불!”', 94, -9, False), ('obs_evade', '“앞에 장애물!”', 180, 9, True), ('park_mission', '“주차 시작!”', 266, 26, True)))
        + line((686, 150), (797, 60)) + line((898, 90), (898, 130)) + line((898, 214), (898, 252)) + box(480, 122, 204, '판단 노드', 'decision_auto', h=100, c=BLUE) + box(800, 133, 196, '아두이노') + box(800, 8, 196, '모드 선택기') + box(800, 255, 196, '바퀴') + text(722, 84, '/cmd_auto', a='end')),
    's1-decision/sg-fresh': (180, line((302, 47), (427, 47)) + line((302, 132), (427, 132)) + box(4, 8, 296, '받은 시각: 0.1초 전', '차선 입력') + box(4, 93, 296, '받은 시각: 0.6초 전', '차선 입력') + box(430, 8, 200, 'FRESH', '새 값', c=BLUE) + box(430, 93, 200, 'STALE', '오래된 값', c=RED) + line((632, 47), (757, 47)) + line((632, 132), (757, 132)) + box(760, 8, 236, '차선 입력 사용') + box(760, 93, 236, '정지', 'STALE INPUT')),
    's1-decision/sg-state': (190, line((263, 69), (367, 69)) + line((633, 69), (737, 69)) + line((867, 111), (867, 160), (133, 160), (133, 112)) + box(4, 30, 256, 'wait', '정지선을 기다림') + box(370, 30, 260, 'at_line', '정지선에 정지', c=BLUE) + box(740, 30, 256, 'passing', '지나가는 중') + text(315, 20, '정지선 y ≥ 285') + text(685, 20, '초록불 0.5초 유지') + text(500, 185, '출발 5초 뒤')),
    's1-obstacle-avoidance/av-state': (336, line((130, 118), (130, 52), (352, 52)) + line((648, 52), (870, 52), (870, 118)) + line((870, 216), (870, 284), (650, 284)) + line((352, 284), (130, 284), (130, 217)) + box(355, 4, 290, 'TO_LANE1', '옆 차로로 이동 중', '운전: obs_evade', h=96, c=BLUE) + box(4, 120, 252, 'LANE2', '원래 차로 주행', '운전: lane_trace', h=96) + box(744, 120, 252, 'LANE1', '옆 차로 주행', '운전: lane_trace', h=96) + box(355, 236, 290, 'TO_LANE2', '원래 차로로 복귀 중', '운전: obs_evade', h=96, c=BLUE)
        + text(240, 40, '장애물 발견') + text(760, 40, '세 단계 완료') + text(760, 308, '오른쪽 옆이 빔') + text(240, 308, '세 단계 완료') + text(500, 160, '다음 장애물이 어느 차로일지 모른다', w=400) + text(500, 186, '→ 늘 2차로로 복귀')),
    's1-overview/ov-flow': (176, line((303, 88), (362, 88)) + line((637, 88), (697, 88)) + box(4, 8, 296, '인지', 'lane_trace 차선', 'sign_detect 신호, 횡단보도', 'obs_evade 장애물', 'park_mission 주차 칸', h=160) + box(365, 8, 270, '판단', 'decision_auto가', '하나를 결정', h=160, c=BLUE) + box(700, 8, 296, '제어', '모터로', '바퀴와 핸들 구동', h=160)),
    'race/flow': (130, line((263, 55), (367, 55)) + line((633, 55), (737, 55)) + box(4, 16, 256, '센서', 'LiDAR, 위치, 지도') + box(370, 16, 260, '우리 팀 노드', '여기를 만든다', c=BLUE) + box(740, 16, 256, '차', '모터와 핸들') + text(315, 44, '/scan') + text(315, 80, 'odom') + text(685, 44, '/drive') + text(500, 122, '1초에 40번 되풀이된다', w=400)),
    'race/real': (260, f'<rect x="528" y="2" width="216" height="256" rx="8" fill="#dbe8fb"/>' + text(4, 66, '홈페이지', a='start', w=800, s=19) + text(4, 206, '실차', a='start', w=800, s=19) + text(636, 136, '같은 코드', BLUE, w=800, s=18) + ''.join(line((a, y), (b, y)) for a, b, y in ((482, 541, 59), (732, 781, 59), (290, 312, 199), (482, 541, 199), (732, 781, 199)))
        + box(100, 20, 380, '시뮬레이터', '거리와 내 위치를 알려 준다') + box(100, 160, 188, 'LiDAR', '거리를 잰다') + box(315, 160, 165, '위치 추정', '내 위치를 찾는다') + ''.join(box(544, y, 186, '우리 팀 노드', '판단하고 명령한다', c=BLUE) for y in (20, 160)) + box(784, 20, 212, '시뮬레이터', '차가 움직인다') + box(784, 160, 212, '모터와 핸들', '차가 움직인다')),
    'build/stack': (94, row(('JetPack 6', 'Jetson용 묶음'), ('Ubuntu 22.04', '운영체제'), ('ROS 2 Humble', '프로그램 연결'), ('f1tenth_system', '차를 움직이는 기본 코드'), key=3)),
    'dynamic-obstacle-overtake/flow': (94, row(('LiDAR', '거리를 잰다'), ('인식', '움직이는 물체 찾기'), ('추월 Planner', '언제, 어느 쪽으로'), ('Pure Pursuit', '핸들, 속도'), key=2)),
    'rr29-competition/days': (94, row(('1일차', '검차, Map 만들기'), ('2일차', '예선'), ('3일차', '본선 조별 경기'), ('4일차', '본선 토너먼트'), key=3)),
    'welcome/stack': (94, row(('Sensor', 'LiDAR, VESC'), ('Localization', 'Particle Filter'), ('Planning', 'Raceline, 회피'), ('Control', 'Pure Pursuit'), ('모터', '바퀴와 핸들'), gap=43, key=2)),
    's1-actuation/flow': (190, line((171, 47), (208, 82)) + line((171, 142), (208, 108)) + line((378, 95), (415, 95)) + line((585, 95), (622, 95)) + line((792, 82), (829, 47)) + line((792, 108), (829, 142)) + text(603, 84, 'USB')
        + box(C5[0], 8, 164, '자동', 'decision_auto') + box(C5[0], 103, 164, '수동', '키보드 / 조이스틱') + box(C5[1], 56, 164, 'cmd_mux', '하나만 통과', c=BLUE) + box(C5[2], 56, 164, 'serial_sender', '글자로 보낸다') + box(C5[3], 56, 164, 'Arduino', '모터를 켜고 끈다') + box(C5[4], 8, 164, '구동 모터', '바퀴') + box(C5[4], 103, 164, '조향 모터', '핸들')),
    's1-overview/ov-nodes': (392, line((171, 86), (208, 52)) + line((171, 112), (208, 146)) + line((171, 250), (208, 250)) + line((171, 345), (208, 345)) + line((293, 117), (293, 89), dash=True) + text(303, 109, '기준 조향', a='start', w=400)
        + line((378, 47), (411, 162)) + line((378, 159), (414, 184)) + line((378, 250), (414, 212)) + line((378, 345), (411, 234)) + line((585, 198), (622, 198)) + line((792, 198), (829, 198))
        + box(C5[0], 60, 164, '차선 카메라') + box(C5[0], 211, 164, '앞 카메라') + box(C5[0], 306, 164, 'LiDAR') + box(C5[1], 8, 164, 'steer_net', '차로 유지') + box(C5[1], 120, 164, 'lane_trace', '차선, 정지선') + box(C5[1], 211, 164, 'sign_detect', '신호등') + box(C5[1], 306, 164, 'obs_evade', '장애물 회피')
        + box(C5[2], 148, 164, 'decision_auto', '하나를 선택', h=100, c=BLUE) + box(C5[3], 159, 164, 'cmd_mux', '수동 / 자동 / 정지') + box(C5[4], 159, 164, 'Arduino', '모터, 조향')),
    's1-steer-net/layers': (94, row(('영상', '640 x 480'), ('Convolution', '선, 모서리'), ('Pooling', '크기 줄이기'), ('반복', '휘어진 모양'), ('Dense', '종합'), ('Softmax', '확률 3개'), gap=36, key=1)),
    's1-tuning/steps': (146, row(('카메라', '위치 맞추기'), ('조향 센서', '값 재기'), ('기준값', '정하기'), ('시험 주행', '짧게'), ('점수 비교', '나아졌나'), ('저장', '값 남기기'), gap=36, key=4) + line((754, 89), (754, 116), (582, 116), (582, 90)) + text(668, 140, '값 하나만 바꿔 다시')),
    'rr29-lattice-planner/flow': (222, text(4, 53, '달리기 전', a='start', w=800, s=19) + text(4, 181, '달리는 동안', a='start', w=800, s=19) + row(('Raceline', '빠른 길'), ('Node', '점을 놓는다'), ('Edge', '점을 잇는다'), x=120, x1=768, gap=43) + row(('장애물 표시', '지도에 칠한다'), ('막힌 Edge 제외', '부딪히는 길'), ('A*', '경로 선택'), y=136, x=349, x1=997, gap=43, key=2) + line((675, 89), (675, 133))),
    'rr29-lattice-planner/fallback': (310, ''.join(line((443, y), (577, y)) + text(510, y - 11, '예') for y in (47, 155)) + ''.join(line((222, y), (222, y + 27)) + text(236, y + 19, '아니오', a='start') for y in (89, 197)) + box(4, 8, 436, '끝까지 가는 길이 있나') + box(580, 8, 416, '그 길을 사용') + box(4, 119, 436, '충분히 먼 곳까지 가는 길이 있나') + box(580, 116, 416, '갈 수 있는 데까지 사용') + box(4, 227, 436, 'Raceline을 사용', '기본 경로', c=BLUE)),
    'rr29-lidar-slam/egg': (94, line((373, 34), (627, 34)) + line((627, 62), (373, 62)) + box(4, 8, 366, 'Map을 그리려면', '위치가 필요하다') + box(630, 8, 366, '위치를 알려면', 'Map이 필요하다', c=BLUE)),
    'rr29-lidar-slam/loop': (240, line((171, 47), (208, 82)) + line((171, 142), (208, 108)) + line((378, 95), (415, 95)) + line((585, 95), (622, 95)) + line((792, 82), (829, 47)) + line((914, 84), (914, 109)) + line((707, 137), (707, 210), (86, 210), (86, 184)) + text(803, 50, '예') + text(396, 234, '아니오')
        + box(C5[0], 8, 164, 'LiDAR Scan', '거리') + box(C5[0], 103, 164, '바퀴 이동량', '첫 추정') + box(C5[1], 56, 164, 'Scan Matching', '세밀한 위치') + box(C5[2], 56, 164, 'Pose Graph', '추가') + box(C5[3], 56, 164, '아는 장소인가') + box(C5[4], 3, 164, 'Loop Closure', '전체 조정', c=BLUE) + box(C5[4], 112, 164, 'Grid Map', '갱신')),
    'rr29-overview/ov-stack': (222, text(4, 53, '달리기 전', a='start', w=800, s=19) + text(4, 181, '달리는 동안', a='start', w=800, s=19) + row(('SLAM', 'Map 만들기'), ('Raceline', '빠른 길 계산'), x=300, x1=632, gap=36) + row(('LiDAR', '바퀴 회전'), ('Particle Filter', '내 위치'), ('Local Planner', '장애물 회피'), ('Pure Pursuit', 'Steering, 속도'), ('모터', 'Servo'), y=136, x=116, x1=996, gap=36, key=2) + line((374, 89), (374, 133)) + line((556, 89), (556, 133))),
    'rr29-particle-filter/loop': (146, row(('Prediction', 'Odometry로 이동'), ('Update', 'LiDAR로 채점'), ('위치 계산', '점수로 평균'), ('Resampling', '좋은 후보 복제'), key=1) + line((891, 89), (891, 116), (109, 116), (109, 90)) + text(500, 140, 'Scan이 들어올 때마다 반복')),
    'rr29-pure-pursuit/latency': (190, row(('받은 위치', '조금 전 위치'), ('Latency', '만큼 앞으로 이동'), ('Goal Point', '선택'), y=56, x=4, x1=490, gap=36, key=1) + line((493, 82), (523, 52)) + line((493, 108), (523, 138)) + line((664, 47), (694, 47)) + line((835, 52), (865, 82)) + line((835, 138), (865, 108)) + box(526, 8, 138, 'Steering', '핸들 각도 계산') + box(697, 8, 138, 'Understeer', 'Compensation') + box(526, 103, 309, '속도 결정', '앞쪽 Curvature로') + box(868, 56, 128, '명령', '핸들, 속도')),
    'race/waypoints': (392, waypoints()),
}
CSS = 'body{margin:0;background:#fff;font-family:"NanumSquare Neo","NanumSquareNeo","나눔스퀘어 네오","Malgun Gothic"}svg{display:block;width:1000px;margin:20px}'
DEFS = '<defs>' + ''.join(f'<marker id="{i}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="{c}"/></marker>' for i, c in (('n', NAVY), ('o', ORANGE))) + '</defs>'


def draw(name):
    h, body = FIG[name]; base = ROOT / 'static/assets/img/posts'; out = next(base.glob(name + '.*'), base / (name + '.webp')); out.parent.mkdir(exist_ok=True)
    edge = next(p for p in (r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', r'C:\Program Files\Microsoft\Edge\Application\msedge.exe') if os.path.exists(p))
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as d:
        d = pathlib.Path(d); (d / 'a.html').write_text(f'<!doctype html><meta charset=utf-8><style>{CSS}</style><svg viewBox="0 0 1000 {h}">{DEFS}{body}</svg>', encoding='utf8')
        subprocess.run([edge, '--headless', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2', f'--user-data-dir={d}/u', f'--window-size=1040,{h + 40}', f'--screenshot={d}/a.png', (d / 'a.html').as_uri()], check=True, timeout=60, capture_output=True)
        im = Image.open(d / 'a.png').convert('RGB'); im.quantize(128).save(out, optimize=True) if out.suffix == '.png' else im.save(out, quality=90); return f'{name} {im.size}'


if __name__ == '__main__':
    with ThreadPoolExecutor(3) as pool: print('\n'.join(pool.map(draw, [n for n in FIG if len(sys.argv) < 2 or sys.argv[1] in n])))
