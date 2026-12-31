"""순서도 그림을 한 틀로 그린다: py tools/figs.py [이름 일부]. 연한 상자 = 부품, 파란 상자 = 그 그림의 핵심, 주황 선 = 전기, 점선 = 필요할 때만."""
import os, pathlib, re, subprocess, sys, tempfile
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


FIG = {
    'build/wiring': (440, line((94, 178), (94, 79), (237, 79), c=ORANGE) + line((94, 260), (94, 322), (497, 322), c=ORANGE) + line((330, 38), (330, 14), (906, 14), (906, 37), c=ORANGE) + line((422, 79), (497, 79), c=ORANGE)
        + line((815, 79), (683, 79)) + line((590, 121), (590, 280), both=True) + line((682, 305), (815, 232)) + line((682, 340), (815, 372))
        + box(4, 180, 180, '배터리', '3S LiPo, 11.1 V') + box(240, 40, 180, '전원 보드', '전압을 맞춰 나눈다') + box(500, 40, 180, 'Jetson Orin NX', '모든 계산', c=BLUE) + box(500, 283, 180, 'VESC', '모터 제어기', c=BLUE) + box(818, 40, 178, 'LiDAR', 'UST-10LX') + box(818, 190, 178, '모터', 'Velineon 3500') + box(818, 335, 178, '조향 서보', '앞바퀴를 꺾는다')
        + text(749, 68, '랜선') + text(604, 206, 'USB', a='start') + text(738, 255, '선 3가닥', a='end') + text(750, 385, '신호') + f'<path d="M4 425H44" stroke="{ORANGE}" stroke-width="3"/><path d="M110 425H150" stroke="{NAVY}" stroke-width="3"/>' + text(52, 431, '전기', a='start', w=400) + text(158, 431, '신호와 명령', a='start', w=400)),
    'build/modes': (150, line((388, 58), (253, 58)) + line((250, 94), (385, 94)) + line((613, 58), (747, 58)) + line((750, 94), (616, 94)) + box(4, 36, 246, '수동', '조이스틱으로 조종') + box(388, 36, 225, '정지', '켜면 여기서 시작') + box(750, 36, 246, '자율', '프로그램이 조종', c=BLUE) + text(319, 45, 'LB 누르기') + text(319, 120, '놓기') + text(681, 45, 'RB 누르기') + text(681, 120, '놓기')),
    's1-actuation/ct-loop': (190, ''.join(line((x, 47), (x + 57, 47)) for x in (207, 471, 735)) + line((897, 89), (897, 150), (367, 150), (367, 90)) + box(4, 8, 200, '목표 각도', 'STN 600 → 18°') + box(267, 8, 202, '비교', '차이가 4°보다 큰가', c=BLUE) + box(531, 8, 202, 'DC 모터', '왼쪽 / 오른쪽 / 끔') + box(795, 8, 201, '바퀴', '실제 각도') + text(632, 177, 'Potentiometer로 잰 각도')),
    's1-decision/sg-node': (344, ''.join(line((392, y + 32), (476, 172 + d), dash=q) + box(4, y, 170, n, h=64) + box(178, y, 212, m, h=64, c='#fff') for n, m, y, d, q in (('lane_trace', '“차선 유지”', 8, -26, False), ('sign_detect', '“빨간불!”', 94, -9, False), ('obs_evade', '“앞에 장애물!”', 180, 9, True), ('park_mission', '“주차 시작!”', 266, 26, True)))
        + line((686, 150), (797, 60)) + line((898, 90), (898, 130)) + line((898, 214), (898, 252)) + box(480, 122, 204, '판단 노드', 'decision_auto', h=100, c=BLUE) + box(800, 133, 196, '아두이노') + box(800, 8, 196, '모드 선택기') + box(800, 255, 196, '바퀴') + text(730, 90, '/cmd_auto')),
    's1-decision/sg-fresh': (180, line((302, 47), (427, 47)) + line((302, 132), (427, 132)) + box(4, 8, 296, '받은 시각: 0.1초 전', '차선 입력') + box(4, 93, 296, '받은 시각: 0.6초 전', '차선 입력') + box(430, 8, 200, 'FRESH', '새 값', c=BLUE) + box(430, 93, 200, 'STALE', '오래된 값', c=RED) + line((632, 47), (757, 47)) + line((632, 132), (757, 132)) + box(760, 8, 236, '차선 입력 사용') + box(760, 93, 236, '정지', 'STALE INPUT')),
    's1-decision/sg-state': (190, line((263, 69), (367, 69)) + line((633, 69), (737, 69)) + line((867, 111), (867, 160), (133, 160), (133, 112)) + box(4, 30, 256, 'wait', '정지선을 기다림') + box(370, 30, 260, 'at_line', '정지선에 정지', c=BLUE) + box(740, 30, 256, 'passing', '지나가는 중') + text(315, 20, '정지선 y ≥ 285') + text(685, 20, '초록불 0.5초 유지') + text(500, 185, '출발 5초 뒤')),
    's1-obstacle-avoidance/av-state': (336, line((130, 118), (130, 52), (352, 52)) + line((648, 52), (870, 52), (870, 118)) + line((870, 216), (870, 284), (650, 284)) + line((352, 284), (130, 284), (130, 217)) + box(355, 4, 290, 'TO_LANE1', '옆 차로로 이동 중', '운전: obs_evade', h=96, c=BLUE) + box(4, 120, 252, 'LANE2', '원래 차로 주행', '운전: lane_trace', h=96) + box(744, 120, 252, 'LANE1', '옆 차로 주행', '운전: lane_trace', h=96) + box(355, 236, 290, 'TO_LANE2', '원래 차로로 복귀 중', '운전: obs_evade', h=96, c=BLUE)
        + text(240, 40, '장애물 발견') + text(760, 40, '세 단계 완료') + text(760, 308, '오른쪽 옆이 빔') + text(240, 308, '세 단계 완료') + text(500, 160, '다음 장애물이 어느 차로일지 모른다', w=400) + text(500, 186, '→ 늘 2차로로 복귀')),
    's1-overview/ov-flow': (176, line((303, 88), (362, 88)) + line((637, 88), (697, 88)) + box(4, 8, 296, '인지', 'lane_trace 차선', 'sign_detect 신호, 횡단보도', 'obs_evade 장애물', 'park_mission 주차 칸', h=160) + box(365, 8, 270, '판단', 'decision_auto가', '하나를 결정', h=160, c=BLUE) + box(700, 8, 296, '제어', '모터로', '바퀴와 핸들 구동', h=160)),
    'race/flow': (130, line((263, 55), (367, 55)) + line((633, 55), (737, 55)) + box(4, 16, 256, '센서', 'LiDAR, 위치, 지도') + box(370, 16, 260, '우리 팀 노드', '여기를 만든다', c=BLUE) + box(740, 16, 256, '차', '모터와 핸들') + text(315, 44, '/scan') + text(315, 80, 'odom') + text(685, 44, '/drive') + text(500, 122, '1초에 40번 되풀이된다', w=400)),
    'race/real': (260, f'<rect x="528" y="2" width="216" height="256" rx="8" fill="#dbe8fb"/>' + text(4, 66, '홈페이지', a='start', w=800, s=19) + text(4, 206, '실차', a='start', w=800, s=19) + text(636, 136, '같은 코드', BLUE, w=800, s=18) + ''.join(line((a, y), (b, y)) for a, b, y in ((482, 541, 59), (732, 781, 59), (290, 312, 199), (482, 541, 199), (732, 781, 199)))
        + box(100, 20, 380, '시뮬레이터', '거리와 내 위치를 알려 준다') + box(100, 160, 188, 'LiDAR', '거리를 잰다') + box(315, 160, 165, '위치 추정', '내 위치를 찾는다') + ''.join(box(544, y, 186, '우리 팀 노드', '판단하고 명령한다', c=BLUE) for y in (20, 160)) + box(784, 20, 212, '시뮬레이터', '차가 움직인다') + box(784, 160, 212, '모터와 핸들', '차가 움직인다')),
}
CSS = 'body{margin:0;background:#fff;font-family:"NanumSquare Neo","NanumSquareNeo","나눔스퀘어 네오","Malgun Gothic"}svg{display:block;width:1000px;margin:20px}'
DEFS = '<defs>' + ''.join(f'<marker id="{i}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="{c}"/></marker>' for i, c in (('n', NAVY), ('o', ORANGE))) + '</defs>'


def draw(name):
    h, body = FIG[name]; out = next((ROOT / 'static/assets/img/posts').glob(name + '.*'))
    edge = next(p for p in (r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', r'C:\Program Files\Microsoft\Edge\Application\msedge.exe') if os.path.exists(p))
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as d:
        d = pathlib.Path(d); (d / 'a.html').write_text(f'<!doctype html><meta charset=utf-8><style>{CSS}</style><svg viewBox="0 0 1000 {h}">{DEFS}{body}</svg>', encoding='utf8')
        subprocess.run([edge, '--headless', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2', f'--user-data-dir={d}/u', f'--window-size=1040,{h + 40}', f'--screenshot={d}/a.png', (d / 'a.html').as_uri()], check=True, timeout=60, capture_output=True)
        im = Image.open(d / 'a.png').convert('RGB'); im.quantize(128).save(out, optimize=True) if out.suffix == '.png' else im.save(out, quality=90); return f'{name} {im.size}'


if __name__ == '__main__':
    with ThreadPoolExecutor(3) as pool: print('\n'.join(pool.map(draw, [n for n in FIG if len(sys.argv) < 2 or sys.argv[1] in n])))
