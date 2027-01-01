"""자세한 Guide PDF 를 만든다: python tools/race_guide.py  ->  static/race/zero_race_guide.pdf
글은 이 파일의 BODY 에 있다. 나눔스퀘어 네오와 Edge(또는 EDGE 환경 변수의 크롬)가 필요하다."""
import json, math, os, pathlib, re, subprocess, tempfile
from figs import DEFS, FIG
ROOT = pathlib.Path(__file__).resolve().parent.parent; WAY = FIG['race/waypoints'][1]
V = json.loads((ROOT / 'static/race/maps/venue.json').read_text())
UNTIL = re.search(r'until: "(.*?)"', (ROOT / 'content/race/_index.md').read_text(encoding='utf8'))[1]
SITE = 'https://zero-snu.github.io/race/'

X = [p[0] for w in V['walls'] for p in w]; Y = [p[1] for w in V['walls'] for p in w]
def track(boxes):
    a, b, w, h = min(X) - .2, -max(Y) - .2, max(X) - min(X) + .4, max(Y) - min(Y) + .4
    d = ' '.join('M' + 'L'.join(f'{x:.2f} {-y:.2f}' for x, y in W) + 'Z' for W in V['walls'])
    (x0, y0), (x1, y1) = V['line'][0], V['line'][3]; t = math.degrees(math.atan2(-(y1 - y0), x1 - x0))
    sq = ''.join(f'<rect x="-.18" y="-.18" width=".36" height=".36" fill="#d9534f" transform="translate({x} {-y}) rotate({-math.degrees(r):.1f})"/>' for x, y, r in boxes)
    return f'<svg viewBox="{a:.2f} {b:.2f} {w:.2f} {h:.2f}"><path d="{d}" fill="#e6edf7" fill-rule="evenodd" stroke="#1b2b4d" stroke-width=".09"/><rect x="-.06" y="-.5" width=".12" height="1" fill="#1d5fc4" transform="translate({x0} {-y0}) rotate({t:.1f})"/>{sq}</svg>'
MAPS = ''.join(f'<figure>{track(b)}<figcaption><b>맵 {i + 1}. {n}</b>상자 {len(b)}개</figcaption></figure>' for i, (n, b) in enumerate(zip(('장애물 없음', '장애물 적음', '장애물 많음'), V['rounds'])))

FLOW = '''<svg viewBox="0 0 720 150" class="wide"><defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#1b2b4d"/></marker></defs>
<g fill="#e6edf7" stroke="#1b2b4d" stroke-width="1.5"><rect x="1" y="35" width="170" height="80" rx="6"/><rect x="549" y="35" width="170" height="80" rx="6"/></g><rect x="265" y="20" width="190" height="110" rx="6" fill="#1d5fc4"/>
<g stroke="#1b2b4d" stroke-width="2" marker-end="url(#a)"><path d="M173 75H262"/><path d="M457 75H546"/></g>
<g text-anchor="middle" font-size="16"><text x="86" y="70" font-weight="800">시뮬레이터</text><text x="86" y="94" font-size="13">LiDAR가 거리를 잰다</text><g fill="#fff"><text x="360" y="68" font-weight="800">drive_node</text><text x="360" y="92" font-size="13">우리가 만드는 노드</text></g><text x="634" y="70" font-weight="800">시뮬레이터</text><text x="634" y="94" font-size="13">차가 움직인다</text><text x="217" y="64" font-size="14" font-weight="700">/scan</text><text x="501" y="64" font-size="14" font-weight="700">/drive</text></g></svg>'''
PIPE = '''<svg viewBox="0 0 720 78" class="wide"><g stroke="#1b2b4d" stroke-width="2" marker-end="url(#a)"><path d="M116 32H147"/><path d="M266 32H297"/><path d="M416 32H447"/><path d="M566 32H597"/></g>''' + ''.join(f'<rect x="{x}" y="8" width="115" height="48" rx="6" fill="{c}" stroke="#1b2b4d"/><text x="{x + 57}" y="37" text-anchor="middle" font-size="15" font-weight="800" fill="{t}">{n}</text><text x="{x + 57}" y="73" text-anchor="middle" font-size="12">{d}</text>' for x, n, d, c, t in ((1, 'look', '완성', '#e6edf7', '#111'), (151, 'avoid', 'TODO 1', '#1d5fc4', '#fff'), (301, 'choose', 'TODO 2', '#1d5fc4', '#fff'), (451, 'steer', 'TODO 3', '#1d5fc4', '#fff'), (601, 'speed', 'TODO 4', '#1d5fc4', '#fff'))) + '</svg>'
AVOID = '''<svg viewBox="0 0 330 190"><path d="M60 95L262 38A210 210 0 0 1 262 152Z" fill="#fbe3e2"/><g stroke="#1b2b4d" stroke-dasharray="5 4" fill="none"><path d="M60 95L262 38"/><path d="M60 95L262 152"/><circle cx="235" cy="95" r="49"/></g><path d="M60 95H222M235 95V46" stroke="#1b2b4d" stroke-width="1.6"/><rect x="224" y="84" width="22" height="22" fill="#d9534f"/><rect x="14" y="83" width="46" height="24" rx="4" fill="#1d5fc4"/><path d="M118 95A58 58 0 0 0 116 79" stroke="#1b2b4d" fill="none" stroke-width="1.6"/><g font-size="14" font-weight="700"><text x="140" y="112">dist[i]</text><text x="240" y="66">margin</text><text x="123" y="87">w</text></g></svg>'''
PP = '''<svg viewBox="0 0 330 190"><path d="M50 165C50 95 105 52 215 42" fill="none" stroke="#1d5fc4" stroke-width="3"/><path d="M50 165L215 42" stroke="#1b2b4d" stroke-dasharray="5 4"/><path d="M50 150V30" stroke="#1b2b4d" stroke-dasharray="2 4"/><rect x="38" y="142" width="24" height="46" rx="4" fill="#1d5fc4"/><circle cx="215" cy="42" r="6" fill="#d9534f"/><path d="M50 105A60 60 0 0 1 98 129" fill="none" stroke="#1b2b4d" stroke-width="1.6"/><g font-size="14" font-weight="700"><text x="72" y="94">α</text><text x="146" y="114">L_d (목표점까지)</text><text x="226" y="40">목표점</text></g></svg>'''

# 같은 노드가 홈페이지와 실차에서 어디에 들어가는지. 웹 Guide 의 real.webp 도 이 그림이다
def _box(x, y, w, a, b, c='#e6edf7', t='#111'): return f'<rect x="{x}" y="{y}" width="{w}" height="66" rx="6" fill="{c}" stroke="#1b2b4d" stroke-width="1.5"/><g text-anchor="middle" fill="{t}"><text x="{x + w / 2}" y="{y + 29}" font-size="15" font-weight="800">{a}</text><text x="{x + w / 2}" y="{y + 50}" font-size="12.5">{b}</text></g>'
REAL = '''<svg viewBox="0 0 720 236" class="wide"><defs><marker id="b" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#1b2b4d"/></marker></defs><rect x="382" y="2" width="156" height="232" rx="8" fill="#dbe8fb"/>
<g font-size="15" font-weight="800"><text x="1" y="68">홈페이지</text><text x="1" y="188">실차</text></g><text x="460" y="126" text-anchor="middle" font-size="14" font-weight="800" fill="#1d5fc4">같은 코드</text>
<g stroke="#1b2b4d" stroke-width="2" marker-end="url(#b)"><path d="M352 63H391"/><path d="M526 63H563"/><path d="M203 183H226"/><path d="M352 183H391"/><path d="M526 183H563"/></g>''' + _box(80, 30, 270, '시뮬레이터', '거리와 내 위치를 알려 준다') + _box(394, 30, 132, '우리 팀 노드', '판단하고 명령한다', '#1d5fc4', '#fff') + _box(566, 30, 153, '시뮬레이터', '차가 움직인다') + _box(80, 150, 121, 'LiDAR', '거리를 잰다') + _box(229, 150, 121, '위치 추정', '내 위치를 찾는다') + _box(394, 150, 132, '우리 팀 노드', '판단하고 명령한다', '#1d5fc4', '#fff') + _box(566, 150, 153, '모터와 핸들', '차가 움직인다') + '</svg>'

# 파일이 내 컴퓨터에서 GitHub 까지 가는 길
GIT = '<svg viewBox="0 0 720 176" class="wide"><defs><marker id="g" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#1b2b4d"/></marker></defs><rect x="1" y="2" width="528" height="130" rx="8" fill="#f3f6fb" stroke="#9aa9c2"/><text x="14" y="24" font-size="13" font-weight="800">내 컴퓨터</text><g stroke="#1b2b4d" stroke-width="2" fill="none" marker-end="url(#g)"><path d="M147 75H200"/><path d="M333 75H386"/><path d="M519 75H572"/><path d="M646 110V160H80V112"/></g><g font-size="12" font-weight="800" text-anchor="middle" fill="#1d5fc4"><text x="173" y="66">add</text><text x="359" y="66">commit</text><text x="551" y="66">push</text></g><text x="363" y="153" font-size="13" font-weight="800" text-anchor="middle" fill="#1d5fc4">pull</text>' + _box(14, 42, 132, '폴더의 파일', '고치는 곳') + _box(202, 42, 130, '올릴 목록', '골라 담은 것') + _box(388, 42, 130, '내 기록', '설명을 붙여 저장') + _box(574, 42, 145, 'GitHub', '모두가 보는 곳', '#1d5fc4', '#fff') + '</svg>'

BODY = f'''
<h1>2027 ZERO RACE</h1><p class="sub">장애물을 피해 세 바퀴를 도는 자율주행 코드</p>

<h2>1. 소개</h2>
<p>ZERO Race는 부원끼리 겨루는 시뮬레이터 대회다. 팀마다 차를 모는 코드를 하나 만들고, 그 코드가 대회장 맵 세 개를 <b>벽과 상자에 닿지 않고 세 바퀴씩</b> 돌면 된다. 필요한 것은 브라우저와 GitHub 계정, 운영진이 알려 주는 팀 이름과 비밀번호뿐이다. ROS 2를 설치하지 않아도 된다.</p>
<p>여기서 쓰는 코드는 실제 차에서 쓰는 ROS 2 Python 노드와 같은 모양이다. 시뮬레이터의 차도 실제 1/10 차(car1)를 달리게 하고 잰 값으로 움직인다. 그래서 바퀴가 미끄러지고, 핸들과 속도가 명령보다 조금 늦게 따라온다.</p>
<p><b>대회가 끝나면 같은 코드를 실차에 올린다.</b> 이번 대회에서는 1번까지 하면 된다. 실차에서 새로 만날 문제는 12장에 있다.</p>
<ol><li><b>시뮬레이터(이번 대회)</b>: 세 맵의 웨이포인트를 모두 통과하는 코드를 만든다.</li>
<li><b>설치</b>: 노트북에 Ubuntu와 ROS 2를 설치한다. 버전은 운영진이 알려 준다.</li>
<li><b>코드 넣기</b>: 만든 <code>my_drive</code> 폴더를 ROS 2 작업 폴더의 <code>src</code> 안에 넣고 <code>colcon build</code>로 빌드한다.</li>
<li><b>실차 주행</b>: 차의 센서, 위치 추정, 모터 노드를 켠 다음 <code>ros2 launch my_drive race.launch.py</code>로 우리 팀 노드를 켠다. 낮은 속도부터 달린다.</li></ol>
<table><tr><th>지금 하려는 일</th><th>볼 곳</th></tr><tr><td>처음이라 무엇부터 할지 모르겠다</td><td>2장을 그대로 따라 한다</td></tr><tr><td>코드를 채운다</td><td>4장에서 구조를 보고 5장의 순서대로 채운다</td></tr><tr><td>git으로 올린다</td><td>6장. 오류가 나오면 6.5, 예전 코드로 돌아가려면 6.7</td></tr><tr><td>차가 부딪히거나 로그에 오류가 나온다</td><td>5.5와 10장</td></tr><tr><td>순위를 정하는 방법이 궁금하다</td><td>8장</td></tr></table>

<h2>2. 처음 한 번 따라 하기</h2>
<p>코드를 고치기 전에 <b>받은 그대로 한 번 올려서</b> 달려 본다. 올리는 길을 먼저 익혀 두면, 나중에 문제가 생겼을 때 코드 탓인지 올리기 탓인지 바로 안다. 10분이면 된다.</p>
<ol><li><b>계정 준비</b>: <a href="https://github.com/signup">GitHub</a>에 가입하고 아이디를 운영진에게 알린다. 저장소 초대 메일이 오면 <b>Accept invitation</b>을 누른다. 초대를 받아야 코드를 올릴 수 있다.</li>
<li><b>파일 받기</b>: <a href="{SITE}my_drive.zip">my_drive.zip</a>을 받아 압축을 푼다.</li>
<li><b>올릴 폴더 찾기</b>: 안에 <code>setup.py</code>가 바로 보이는 <code>my_drive</code> 폴더가 올릴 폴더다. 압축을 풀면 같은 이름의 폴더가 겹쳐 있으니 꼭 확인한다.</li>
<li><b>올리기</b>: GitHub의 우리 팀 폴더(<a href="https://github.com/ZERO-SNU/zero-snu.github.io/upload/main/teams/team1">team1</a>, <a href="https://github.com/ZERO-SNU/zero-snu.github.io/upload/main/teams/team2">team2</a>, <a href="https://github.com/ZERO-SNU/zero-snu.github.io/upload/main/teams/team3">team3</a>)를 열고, 3번에서 찾은 폴더를 끌어다 놓는다. 아래의 <b>Commit changes</b>를 누른다.</li>
<li><b>달리기</b>: <a href="{SITE}drive/">Drive</a>에서 팀 이름과 비밀번호로 로그인하고 <b>주행 시작</b>을 누른다.</li></ol>
<p>차가 곧게 가다가 벽에 닿고 <b>웨이포인트가 맵마다 20개</b>면 성공이다. 처음 받은 파일은 팀 폴더의 파일과 같아서, GitHub에 새로 바뀐 것이 없어 보여도 괜찮다.</p>
<table><tr><th>처음 보는 말</th><th>뜻</th></tr>
<tr><td><b>ROS 2</b></td><td>로봇 프로그램 여러 개를 이어 주는 도구. 이 대회에서는 홈페이지가 대신 돌려 준다</td></tr>
<tr><td><b>노드</b></td><td>한 가지 일을 하는 프로그램 하나. 우리는 <code>drive_node</code>를 만든다</td></tr>
<tr><td><b>토픽</b></td><td>노드끼리 값을 주고받는 통로. 이름이 <code>/scan</code>처럼 생겼다</td></tr>
<tr><td><b>LiDAR</b></td><td>레이저로 주위까지의 거리를 재는 센서. ‘라이다’라고 읽는다</td></tr>
<tr><td><b>rad</b></td><td>각도의 단위. 1 rad은 약 57도다. <code>np.radians(10)</code>은 10도를 rad으로, <code>np.degrees(x)</code>는 rad을 도로 바꾼다</td></tr>
<tr><td><b>파라미터</b></td><td>코드를 고치지 않고 바꾸는 숫자. <code>config/race.yaml</code>에 있다</td></tr></table>

<h2>3. 맵</h2>
<p><b>2027년 1월 RoboRacer PNU-HYUNSONG Championship의 공식 맵</b>이다. <a href="https://pnu27.roboracer.or.kr/race-resources.html">대회 규정</a>(2026.12.28. 개정)에 실린 트랙 그림을 규정의 크기(약 8 × 22 m)에 맞춰 옮겼다. 규정에 적힌 대로 실제 대회장은 조금 다를 수 있다.</p>
<p>한 바퀴는 약 58 m이고 길의 폭은 대부분 1.6 m다. 파란 줄이 출발선이며 차는 시계 반대 방향으로 돈다. 왼쪽 위에서 길이 둘로 갈라진다. <b>어느 쪽으로 가도 한 바퀴로 세며</b>, 안쪽 길은 약 4 m 짧은 대신 좁고 더 꺾인다. 왼쪽 아래의 동그라미는 기둥이다.</p>
<div class="maps">{MAPS}</div>
<p>같은 트랙에 상자만 다르게 놓고 <b>같은 코드</b>로 세 맵을 달린다. 상자는 한 변이 30 cm이고 한쪽 옆이 늘 1 m쯤 비어 있다. 상자 위치는 ZERO Race에서 정했다. 상자는 LiDAR에만 보이고 <code>/map</code>으로 받는 지도에는 없다.</p>

<h2>4. 코드의 구조</h2>
<h3>4.1 노드와 토픽</h3>
<p>ROS 2에서는 프로그램 하나를 <b>노드</b>, 노드끼리 주고받는 통로를 <b>토픽</b>이라고 부른다. 우리 노드는 <code>/scan</code>으로 거리를 받고 <code>/drive</code>로 속도와 핸들 각도를 보낸다. 이 일을 1초에 40번 되풀이한다.</p>
{FLOW}
<table><tr><th>토픽</th><th>자료형</th><th>내용</th></tr>
<tr><td><code>/scan</code></td><td>LaserScan</td><td>앞쪽 270도를 1081개로 나눠 잰 거리(m). 오른쪽에서 왼쪽 순서이고 최대 10 m</td></tr>
<tr><td><code>/drive</code></td><td>AckermannDriveStamped</td><td>보내는 명령. <code>speed</code>는 0~6 m/s, <code>steering_angle</code>은 ±0.33 rad(약 19도)이며 왼쪽이 +</td></tr>
<tr><td><code>/car_state/odom</code></td><td>Odometry</td><td>지도에서 차의 위치와 방향, 속도. 위치에는 몇 cm의 오차가 있다</td></tr>
<tr><td><code>/map</code></td><td>OccupancyGrid</td><td>5 cm 칸으로 나눈 지도. 0은 빈 곳, 100은 벽</td></tr></table>
<p>방향은 늘 <b>왼쪽이 +, 오른쪽이 −, 정면이 0</b>이다. 처음에는 <code>/scan</code>과 <code>/drive</code>만 쓰면 된다. 명령이 0.3초 동안 오지 않으면 차가 선다.</p>
<h3>4.2 폴더</h3>
<p><a href="{SITE}my_drive.zip">스켈레톤 코드(my_drive.zip)</a>를 받아 압축을 풀면 아래와 같다. 보통 앞의 두 파일만 고친다.</p>
<table><tr><th>파일</th><th>하는 일</th></tr>
<tr><td><code>my_drive/drive_node.py</code></td><td><b>TODO 네 곳이 있는 노드.</b> 우리가 채운다</td></tr>
<tr><td><code>config/race.yaml</code></td><td><b>최고 속도 같은 숫자.</b> 코드를 고치지 않고 바꾼다</td></tr>
<tr><td><code>launch/race.launch.py</code></td><td>어떤 노드를 켤지 적는다. 노드를 새로 만들면 여기에 더한다</td></tr>
<tr><td><code>setup.py</code>, <code>package.xml</code></td><td>ROS 2 패키지의 이름과 실행할 노드의 목록</td></tr></table>
<p>편집기는 <a href="https://code.visualstudio.com">VS Code</a>가 편하다. <b>파일 → 폴더 열기</b>로 <code>my_drive</code> 폴더를 열면 모든 파일이 왼쪽에 보인다. Python은 줄 앞의 빈칸으로 묶음을 나누므로, 빈칸은 탭 대신 <b>스페이스 4칸</b>씩 맞춘다.</p>

<h2>5. 코드 채우기 (TODO)</h2>
<p><code>drive_node.py</code>의 <code>on_scan</code>이 거리를 받을 때마다 아래 함수를 차례로 부른다. <code>look</code>은 완성되어 있고 나머지 넷을 채운다.</p>
{PIPE}
<p><code>look</code>은 거리를 1도에 하나씩, 모두 181개로 추려서 준다. <b>0번이 오른쪽 끝(−90도), 90번이 정면, 180번이 왼쪽 끝(+90도)</b>이다.</p>
<p><code># ---- your code here ----</code> 아래에 코드를 쓴다. 자리마다 영어 주석으로 이유, 받는 값과 돌려주는 값, 순서, 숫자 예가 적혀 있다. 처음이라면 <b>TODO 3 → 2 → 1 → 4</b> 순서가 쉽다. 하나 채울 때마다 올려서 아래 표와 비교하면 어디서 틀렸는지 바로 안다.</p>
<table><tr><th>여기까지 채우면</th><th>맵 1·2·3의 웨이포인트</th><th>보이는 모습</th></tr>
<tr><td>아무것도 안 함</td><td>20 · 20 · 20</td><td>곧게 가다가 벽에 닿는다</td></tr>
<tr><td>TODO 3</td><td>20 · 20 · 20</td><td>그대로다. 목표 방향이 아직 늘 0이라서 정상이다</td></tr>
<tr><td>TODO 3, 2</td><td>25 · 25 · 46</td><td>핸들을 돌리기 시작하지만 모서리에 닿는다</td></tr>
<tr><td>TODO 3, 2, 1</td><td>1,749 · 1,749 · 1,749</td><td>세 맵을 모두 돈다. 한 바퀴에 약 52초</td></tr>
<tr><td>네 곳 모두</td><td>1,749 · 1,749 · 1,749</td><td>직선에서 빨라진다. 한 바퀴에 약 39초</td></tr></table>
<p>주석의 힌트대로 채우고 <code>race.yaml</code>의 숫자를 그대로 두었을 때의 결과다. 숫자가 조금 달라도 괜찮다.</p>
<h3>5.1 TODO 1. avoid: 장애물을 차 폭만큼 넓게 보기</h3>
<div class="two"><div><p>LiDAR가 잰 거리에는 차의 폭이 들어 있지 않다. 그대로 쓰면 모서리를 스칠 때 옆구리가 닿는다. 그래서 물체마다 <code>margin</code>만큼 넓게 가려 둔다. 거리가 <code>dist[i]</code>인 물체가 가리는 각도는 다음과 같다.</p><p class="eq">w = arcsin( margin / dist[i] )</p><p>i번째에서 양옆으로 w도 안에 있는 칸은 <code>dist[i]</code>보다 멀 수 없다. 한 칸이 1도다.</p></div>{AVOID}</div>
<table><tr><th>물체까지 거리 (margin 0.3 m)</th><th>0.5 m</th><th>1 m</th><th>2 m</th><th>3 m</th></tr><tr><td>한쪽으로 가리는 칸 수</td><td>36칸</td><td>17칸</td><td>8칸</td><td>5칸</td></tr></table>
<p>가까운 물체일수록 넓게 가린다. 한 구간을 한 번에 줄이는 방법은 다음과 같다.</p>
<pre># 50번에서 60번까지 가운데 2.0보다 큰 값을 모두 2.0으로 줄인다
free[50:61] = np.minimum(free[50:61], 2.0)</pre>
<ul><li><code>margin</code>은 차의 절반 폭 0.155 m보다 커야 한다. 0.3 정도에서 시작한다.</li><li><code>margin</code>이 <code>dist[i]</code>보다 크면 arcsin을 계산할 수 없다. <code>min(1.0, margin / dist[i])</code>처럼 1을 넘지 않게 한다.</li><li>구간의 시작이 0보다 작아지면 엉뚱한 곳을 고친다. <code>max(0, i - n)</code>으로 막는다.</li></ul>
<h3>5.2 TODO 2. choose: 갈 방향 고르기</h3>
<p>가장 멀리 열린 쪽을 찾는다.</p>
<ol><li>3 m보다 먼 거리는 모두 3 m로 본다. 방향이 덜 흔들린다.</li><li>가장 먼 거리의 90%보다 먼 칸을 <b>열린 칸</b>으로 본다.</li><li>열린 칸이 가장 길게 이어진 구간을 찾는다.</li><li>그 구간의 가운데 칸의 각도를 돌려준다.</li></ol>
<p>예를 들어 가장 먼 거리가 3 m면 2.7 m보다 먼 칸이 열린 칸이다. 60번부터 100번까지 열려 있으면 가운데는 80번이고, <code>angle[80]</code>은 오른쪽 10도다.</p>
<p>상자가 많은 맵에서는 이 방법만으로 부족할 수 있다. 좌우로 자주 바뀌면 방금 가던 방향과 가까운 쪽에 점수를 더 주고, 급하게 꺾이면 정면에 가까운 쪽에 점수를 더 준다.</p>
<h3>5.3 TODO 3. steer: 핸들 각도 정하기</h3>
<p>목표 방향에 <code>steer_gain</code>을 곱하는 것으로 시작한다. 한 줄이면 된다. <code>steer_gain</code>이 0.7이고 목표가 왼쪽 10도면 핸들은 7도다. 목표가 30도면 21도지만 차의 한계인 19도까지만 꺾인다.</p>
<div class="two"><div><p>그다음에는 Pure Pursuit를 써 본다. 목표점을 지나는 원을 그리고 그 원을 따라가는 핸들 각도를 구하는 방법이다.</p><p class="eq">δ = arctan( 2 L sin α / L<sub>d</sub> )</p><p>L은 앞바퀴와 뒷바퀴 사이의 거리 0.324 m, α는 목표 방향, L<sub>d</sub>는 목표점까지의 거리다. L<sub>d</sub>가 짧으면 바짝 따라가지만 흔들리고, 길면 부드럽지만 코너를 가로지른다.</p></div>{PP}</div>
<h3>5.4 TODO 4. speed: 속도 정하기</h3>
<p>목표 방향이 10도보다 크면 <code>min_speed</code>, 아니면 <code>max_speed</code>로 시작한다. 왼쪽은 +, 오른쪽은 −이므로 <code>abs(target)</code>으로 크기만 비교하고, 10도는 <code>np.radians(10)</code>으로 쓴다.</p>
<p>더 빨리 달리려면 두 가지를 넘지 않게 정한다.</p>
<table><tr><th>한계</th><th>식</th><th>이 차의 값</th></tr>
<tr><td>멈출 수 있는 속도</td><td class="eq">v = √( 2 · a · 앞의 빈 거리 )</td><td>감속 a는 최대 약 2.2 m/s². 가속보다 훨씬 약하다</td></tr>
<tr><td>코너에서 미끄러지지 않는 속도</td><td class="eq">v = √( a<sub>y</sub> · L / |tan δ| )</td><td>옆으로 버티는 힘 a<sub>y</sub>은 최대 약 5 m/s². 3 정도로 시작한다</td></tr></table>
<p>a를 2로 두면 앞이 1 m 비었을 때 2 m/s, 4 m 비었을 때 4 m/s가 한계다. 핸들은 명령을 보내고 약 0.1초 뒤에 움직인다. 3 m/s면 그동안 30 cm를 간다. 한계에 딱 맞추지 말고 남겨 둔다.</p>
<h3>5.5 숫자 맞추기</h3>
<p>네 곳을 채웠으면 <code>config/race.yaml</code>의 숫자를 바꾼다. <b>한 번에 하나만, 조금씩</b> 바꿔야 무엇 때문에 좋아졌는지 안다.</p>
<table><tr><th>보이는 모습</th><th>바꿀 숫자</th></tr><tr><td>잘 돌지만 느리다</td><td><code>max_speed</code>를 0.5씩 올린다</td></tr><tr><td>코너에서 벽에 닿는다</td><td><code>min_speed</code>를 낮추거나 <code>steer_gain</code>을 높인다</td></tr><tr><td>좌우로 흔들린다</td><td><code>steer_gain</code>을 낮춘다</td></tr><tr><td>상자 모서리에 닿는다</td><td><code>margin</code>을 0.05씩 늘린다</td></tr><tr><td>지나갈 수 있는 틈을 피한다</td><td><code>margin</code>을 줄인다</td></tr></table>

<h2>6. Git으로 코드 올리기</h2>
<p>Git은 파일이 바뀐 기록을 남기는 프로그램이고, GitHub은 그 기록을 인터넷에 올려 여럿이 함께 쓰는 곳이다. 기록이 남아 있어서 <b>코드를 망쳐도 예전으로 돌아갈 수 있다.</b></p>
<table><tr><th>방법</th><th>이럴 때</th></tr><tr><td><b>A. 브라우저로 끌어다 놓기</b></td><td>처음일 때, 급할 때. 설치할 것이 없다</td></tr><tr><td><b>B. git 명령</b></td><td>자주 올릴 때, 팀원과 나눠 만들 때. 실차 코드를 만질 때도 이 방법을 쓴다</td></tr></table>
<h3>6.1 방법 A. 브라우저로 올리기</h3>
<ol><li>GitHub에 로그인하고 <a href="https://github.com/ZERO-SNU/zero-snu.github.io/tree/main/teams">teams 폴더</a>에서 우리 팀을 누른다.</li><li>오른쪽 위의 <b>Add file → Upload files</b>를 누른다.</li><li><code>setup.py</code>가 바로 들어 있는 <code>my_drive</code> 폴더를 통째로 끌어다 놓는다.</li><li>파일 이름이 <code>my_drive/setup.py</code>, <code>my_drive/my_drive/drive_node.py</code>처럼 보이는지 확인한다.</li><li>아래 칸에 무엇을 바꿨는지 한 줄 적고 <b>Commit changes</b>를 누른다.</li></ol>
<p>이름이 같은 파일은 새것으로 바뀐다. 내 컴퓨터에서 지운 파일은 GitHub에 그대로 남으므로, GitHub에서 그 파일을 열고 <b>… → Delete file</b>로 지운다. 숫자 하나만 바꿀 때는 GitHub에서 파일을 열고 연필 모양을 눌러 바로 고쳐도 된다.</p>
<h3>6.2 방법 B. 먼저 알아 둘 것</h3>
<p>git은 파일을 한 번에 보내지 않고 <b>세 단계</b>로 보낸다. 고른다(add), 기록한다(commit), 보낸다(push).</p>
{GIT}
<table><tr><th>말</th><th>하는 일</th><th>비유하면</th></tr>
<tr><td><b>저장소</b> (repository)</td><td>파일과 그동안의 기록이 모두 들어 있는 폴더</td><td>사진첩</td></tr>
<tr><td><b>clone</b></td><td>GitHub의 저장소를 내 컴퓨터로 처음 한 번 복사한다</td><td>사진첩을 복사해 온다</td></tr>
<tr><td><b>add</b></td><td>바뀐 파일 가운데 이번에 올릴 것을 고른다</td><td>상자에 담는다</td></tr>
<tr><td><b>commit</b></td><td>고른 것을 설명과 함께 기록한다. <b>아직 내 컴퓨터에만 있다</b></td><td>상자를 닫고 이름표를 붙인다</td></tr>
<tr><td><b>push</b></td><td>내 컴퓨터의 commit을 GitHub으로 보낸다. <b>이때 비로소 채점이 시작된다</b></td><td>택배를 보낸다</td></tr>
<tr><td><b>pull</b></td><td>그사이 GitHub에 새로 올라온 것을 내 컴퓨터로 가져온다</td><td>택배를 받는다</td></tr>
<tr><td><b>main</b></td><td>모두가 함께 쓰는 기본 줄기(브랜치)의 이름. 대회는 이 줄기의 코드로 채점한다</td><td>함께 쓰는 원본 사진첩</td></tr></table>
<h3>6.3 처음 한 번만 하는 준비</h3>
<p><b>1단계. 설치한다.</b> Windows는 <a href="https://git-scm.com/downloads">git-scm.com</a>에서 받아 설치하고 시작 메뉴에서 <b>Git Bash</b>를 연다. 물어보는 것은 모두 기본값으로 두면 된다. Ubuntu는 터미널에 아래를 친다.</p>
<pre>sudo apt install git gh
gh auth login        # GitHub.com → HTTPS → Login with a web browser 순서로 고른다</pre>
<p><b>2단계. 이름을 알려 준다.</b> commit마다 누가 했는지 남는다. 이 저장소는 공개라서 <b>이름과 메일도 누구나 볼 수 있다.</b> GitHub의 <b>Settings → Emails</b>에서 <b>Keep my email addresses private</b>를 켜고, 거기에 나오는 <code>noreply</code> 주소를 쓴다.</p>
<pre>git --version                                     # 숫자가 나오면 설치가 된 것이다
git config --global user.name "GitHub아이디"
git config --global user.email "숫자+아이디@users.noreply.github.com"</pre>
<p><b>3단계. 저장소를 복사해 온다.</b> 내 컴퓨터에 <code>zero-snu.github.io</code> 폴더가 생긴다.</p>
<pre>cd ~/Desktop                                      # 바탕 화면으로 간다. 다른 곳이어도 된다
git clone https://github.com/ZERO-SNU/zero-snu.github.io
cd zero-snu.github.io                             # 복사한 폴더 안으로 들어간다</pre>
<p>이제부터는 이 안의 <code>teams/우리 팀/my_drive</code>를 VS Code로 열어 <b>바로 고친다.</b> 따로 받은 폴더에서 고쳤다면 이 폴더에 덮어쓴다.</p>
<h3>6.4 올릴 때마다 하는 일</h3>
<p>아래는 team1의 예다. <code>team1</code> 자리에 우리 팀 이름을 쓴다. 명령은 모두 <code>zero-snu.github.io</code> 폴더 안에서 친다.</p>
<pre>git status                                # 1. 무엇이 바뀌었는지 본다
git add teams/team1                       # 2. 우리 팀 폴더만 고른다
git commit -m "team1: 코너 속도를 낮춤"    # 3. 설명을 붙여 기록한다
git pull --rebase                         # 4. 그사이 올라온 것을 먼저 가져온다
git push                                  # 5. GitHub으로 보낸다</pre>
<table><tr><th>명령</th><th>왜 하는가</th><th>잘되면 나오는 말</th></tr>
<tr><td><code>git status</code></td><td>고친 파일이 맞는지 확인한다. 빨간 글씨는 아직 안 고른 것, 초록 글씨는 고른 것이다</td><td><code>modified: teams/team1/...</code></td></tr>
<tr><td><code>git add</code></td><td>다른 팀의 파일이 섞이지 않게 우리 폴더만 고른다</td><td>아무 말도 없다</td></tr>
<tr><td><code>git commit</code></td><td>나중에 찾기 쉽게 <b>무엇을 왜 바꿨는지</b> 적는다. “수정”보다 “margin 0.3 → 0.35”가 좋다</td><td><code>1 file changed</code></td></tr>
<tr><td><code>git pull --rebase</code></td><td>다른 팀의 코드와 자동 채점 결과가 수시로 올라온다. 먼저 가져오고 내 기록을 그 위에 얹는다</td><td><code>Successfully rebased</code> 또는 <code>up to date</code></td></tr>
<tr><td><code>git push</code></td><td>여기까지 해야 GitHub에 올라간다</td><td><code>main -&gt; main</code></td></tr></table>
<p>Windows에서 처음 push하면 로그인 창이 뜬다. <b>Sign in with your browser</b>를 누르고 GitHub에 로그인하면 다음부터는 묻지 않는다. <code>LF will be replaced by CRLF</code>라는 경고는 줄바꿈 표시가 달라서 나오는 것이라 그냥 두면 된다.</p>
<p><b>잘 올라갔는지 보는 곳</b></p>
<ul><li>GitHub의 우리 팀 폴더에 방금 적은 설명과 시각이 보인다.</li><li>Drive에서 <b>주행 시작</b>을 누르면 새 코드로 달린다.</li><li>1~2분 뒤 Ranking과 Garage에 채점 결과가 나온다. <a href="https://github.com/ZERO-SNU/zero-snu.github.io/actions">Actions</a>의 <b>Race 채점</b>이 노란색이면 도는 중, 초록색이면 끝난 것이다.</li></ul>
<h3>6.5 오류가 나올 때</h3>
<table><tr><th>화면에 나온 말</th><th>까닭</th><th>할 일</th></tr>
<tr><td><code>not a git repository</code></td><td>저장소 폴더 밖에서 쳤다</td><td><code>cd</code>로 <code>zero-snu.github.io</code> 안으로 들어간다</td></tr>
<tr><td><code>Author identity unknown</code></td><td>이름과 메일을 안 알려 줬다</td><td>6.3의 2단계를 한 뒤 commit부터 다시 한다</td></tr>
<tr><td><code>nothing to commit</code></td><td>바뀐 것이 없다</td><td>파일을 저장했는지, 저장소 안의 파일을 고쳤는지 본다</td></tr>
<tr><td><code>no changes added to commit</code></td><td>add를 빠뜨렸다</td><td><code>git add teams/team1</code>부터 다시 한다</td></tr>
<tr><td><code>rejected ... fetch first</code></td><td>그사이 다른 것이 올라왔다</td><td><code>git pull --rebase</code> 뒤에 <code>git push</code></td></tr>
<tr><td><code>You have unstaged changes</code></td><td>기록하지 않은 수정이 남아 있다</td><td>add와 commit을 먼저 하고 pull 한다</td></tr>
<tr><td><code>Permission denied</code>, <code>403</code></td><td>올릴 권한이 없다</td><td>저장소 초대를 수락했는지, 내 계정으로 로그인했는지 본다</td></tr>
<tr><td><code>CONFLICT</code></td><td>팀원과 같은 줄을 고쳤다</td><td>6.6을 본다</td></tr></table>
<p>강제로 밀어 넣는 <code>git push --force</code>는 <b>쓰지 않는다.</b> 다른 팀의 코드와 기록이 사라질 수 있다.</p>
<h3>6.6 팀원과 같은 줄을 고쳤을 때 (충돌)</h3>
<p>git은 어느 쪽이 맞는지 모르므로 둘 다 보여 주고 멈춘다. 놀라지 않아도 된다. 파일을 열면 이렇게 되어 있다.</p>
<pre>&lt;&lt;&lt;&lt;&lt;&lt;&lt; HEAD
    max_speed: 3.0      먼저 올라간 팀원의 코드
=======
    max_speed: 4.0      내 코드
&gt;&gt;&gt;&gt;&gt;&gt;&gt; 내 commit</pre>
<ol><li>남길 줄만 두고 <code>&lt;&lt;&lt;&lt;&lt;&lt;&lt;</code>, <code>=======</code>, <code>&gt;&gt;&gt;&gt;&gt;&gt;&gt;</code> 줄까지 지운 뒤 저장한다.</li><li>아래를 차례로 친다. 글을 고치는 화면이 뜨면 <code>:wq</code>를 치고 Enter를 누른다.</li></ol>
<pre>git add teams/team1
git rebase --continue
git push</pre>
<p>헷갈리면 <code>git rebase --abort</code>를 친다. pull 하기 전으로 돌아간다. 충돌을 줄이려면 고치기 전에 <code>git pull --rebase</code>를 먼저 하고, 팀원과 맡을 파일이나 함수를 나눈다.</p>
<h3>6.7 예전 코드로 돌아가기</h3>
<p>새 코드가 더 느리면 잘 달리던 때로 돌아간다. <code>git log</code>에 나온 기록 가운데 돌아갈 것의 앞 글자를 쓴다.</p>
<pre>git log --oneline -- teams/team1          # 우리 팀의 기록을 본다
# a6cbc6b team1: margin 0.3 → 0.35
# 2db2993 team1: 코너 속도를 낮춤            ← 여기로 돌아가고 싶다

git restore --source=2db2993 --staged --worktree teams/team1
git commit -m "team1: 코너 속도를 낮춘 코드로 되돌림"
git pull --rebase
git push</pre>
<p>아직 commit 하지 않은 수정만 버리려면 <code>git restore teams/team1</code>을 친다. 버린 수정은 되찾을 수 없으니 먼저 <code>git status</code>로 확인한다.</p>

<h2>7. Drive에서 달리기</h2>
<h3>7.1 달리고 로그 보기</h3>
<p><a href="{SITE}drive/">Drive 페이지</a>에 로그인하고 <b>주행 시작</b>을 누르면 방금 올린 코드가 맵 세 개를 차례로 달린다. 붉은 점은 LiDAR가 본 곳이다. 아래 검은 칸에는 코드가 남긴 로그와 오류가 나온다. 값을 보고 싶으면 노드에 한 줄을 더한다.</p>
<pre>self.get_logger().info(f'목표 {{target:.2f}}, 속도 {{speed:.1f}}')</pre>
<h3>7.2 계획한 길과 달린 길 비교하기</h3>
<p>노드가 갈 길을 토픽으로 보내면 Drive 지도에 함께 그려진다. 파란 선은 실제로 달린 길, 다른 색은 계획한 길이다. 길마다 차가 평균 몇 cm, 최대 몇 cm 벗어났는지도 나온다. 지도 아래의 체크로 하나씩 끄고 켠다. 다 달린 뒤 맵 이름을 누르면 그때의 길을 다시 본다.</p>
<table><tr><th>보이는 모습</th><th>살펴볼 곳</th></tr><tr><td>계획한 길이 벽이나 상자에 닿는다</td><td>길을 만드는 코드(계획)</td></tr><tr><td>계획한 길은 괜찮은데 차가 벗어난다</td><td>길을 따라가는 코드(제어)나 너무 빠른 속도</td></tr></table>
<p>토픽 이름은 자유이고 자료형은 <code>nav_msgs/Path</code>나 <code>f110_msgs/WpntArray</code>면 된다. <code>frame_id</code>는 지도 기준이면 <code>map</code>, 차 기준이면 <code>base_link</code>로 적는다.</p>
<pre>from geometry_msgs.msg import PoseStamped
from nav_msgs.msg import Path

self.path_pub = self.create_publisher(Path, '/my_path', 1)   # __init__ 안에

path = Path()                                                # 길을 만든 다음
path.header.frame_id = 'map'
for x, y in points:
    p = PoseStamped()
    p.pose.position.x, p.pose.position.y = float(x), float(y)
    path.poses.append(p)
self.path_pub.publish(path)</pre>

<h2>8. 채점</h2>
<h3>8.1 웨이포인트</h3>
<p>트랙 가운데를 따라 10 cm마다 웨이포인트가 있다. 한 바퀴에 <b>583개</b>이고, 맵마다 세 바퀴를 도니 <b>1,749개</b>, 맵 세 개를 더하면 <b>5,247개</b>다. 파란 점이 웨이포인트, 주황 선이 출발선이다.</p>
<svg viewBox="0 0 1000 392" class="wide" style="width:86%;margin-inline:auto">{DEFS}{WAY}</svg>
<h3>8.2 순위를 정하는 순서</h3>
<ol><li>세 맵에서 <b>통과한 웨이포인트를 모두 더한 수</b>가 많은 팀이 위다.</li><li>같으면 <b>시간 합</b>이 짧은 팀이 위다. 맵마다 마지막 웨이포인트를 지난 때까지의 시간을 더한다.</li><li>둘 다 같으면 같은 순위다.</li></ol>
<table><tr><th>예</th><th>맵 1</th><th>맵 2</th><th>맵 3</th><th>웨이포인트 합</th><th>시간 합</th><th>순위</th></tr><tr><td>가</td><td>1,749</td><td>1,749</td><td>1,749</td><td>5,247</td><td>210초</td><td><b>1위</b></td></tr><tr><td>나</td><td>1,749</td><td>1,749</td><td>1,749</td><td>5,247</td><td>236초</td><td><b>2위</b></td></tr><tr><td>다</td><td>1,749</td><td>1,749</td><td>900</td><td>4,398</td><td>150초</td><td><b>3위</b></td></tr></table>
<p>“다”는 시간이 가장 짧지만 맵 3에서 부딪혀 웨이포인트가 적다. 그래서 먼저 끝까지 가고, 그다음에 빨라져야 한다.</p>
<h3>8.3 최종 순위</h3>
<p>위의 맵 세 개는 <b>연습용</b>이다. 마감 뒤에 <b>상자를 새로 놓은 맵 일곱 개</b>(상자 0개 한 번, 3개 세 번, 7개 세 번)를 모든 팀이 똑같이 달리고, 같은 방법으로 순위를 정한다. 만점은 <b>12,243개</b>다. 상자 위치를 외운 코드보다 스스로 보고 피하는 코드가 유리하다.</p>
<ul><li><b>위치</b>: 마감 시각에 공개되는 난수(drand)로 컴퓨터가 놓는다. 마감 전에는 아무도 모르고, 끝난 뒤에는 누구나 확인할 수 있다.</li><li><b>틈</b>: 상자 옆 한쪽에는 늘 1 m쯤 틈이 있고, 상자끼리는 트랙을 따라 4.5 m 넘게 떨어진다.</li><li><b>코드</b>: 마감할 때 팀 폴더에 있던 코드를 쓴다.</li></ul>
<h3>8.4 자세한 기준</h3>
<table class="long"><tr><th>무엇</th><th>기준</th></tr>
<tr><td><b>통과</b></td><td>차의 가운데에서 가장 가까운 웨이포인트까지 통과한 것으로 센다. 점을 밟지 않아도 되고, 상자를 피해 옆으로 지나가도 된다</td></tr>
<tr><td><b>건너뛰기</b></td><td>순서대로만 센다. 한 번에 2.4 m보다 앞에 있는 점은 세지 않는다</td></tr>
<tr><td><b>뒤로 가기</b></td><td>늘지 않는다. 전에 갔던 곳을 다시 넘어야 늘어난다</td></tr>
<tr><td><b>갈림길</b></td><td>왼쪽 위에서 어느 길로 가도 개수는 같다</td></tr>
<tr><td><b>시간</b></td><td>시작하자마자 0초부터 잰다. 늦게 출발하면 그만큼 더해진다. 단위는 0.025초다</td></tr>
<tr><td><b>벽 충돌</b></td><td>차(58 x 31 cm)의 네 모서리나 각 변의 가운데가 벽에 1.25 cm보다 가까워지면 그 맵은 끝난다</td></tr>
<tr><td><b>상자 충돌</b></td><td>차가 상자(30 x 30 cm)에 조금이라도 겹치면 그 맵은 끝난다</td></tr>
<tr><td><b>시간 초과</b></td><td>한 맵에서 180초가 지나면 끝난다</td></tr>
<tr><td><b>코드 오류</b></td><td>코드가 멈추면 그 맵은 끝난다</td></tr>
<tr><td><b>도중에 끝난 맵</b></td><td>그때까지 통과한 웨이포인트는 그대로 센다. 다음 맵은 출발선에서 새로 시작한다</td></tr>
<tr><td><b>명령의 한계</b></td><td>속도는 0~6 m/s, 핸들은 ±0.33 rad으로 잘린다. 후진은 없다</td></tr>
<tr><td><b>여러 번 올리면</b></td><td>마지막에 올린 코드로 정한다. 느려졌다면 전의 코드를 다시 올린다</td></tr>
<tr><td><b>운</b></td><td>같은 맵에서 같은 코드는 늘 같은 결과가 나온다. 센서의 작은 오차도 매번 똑같다</td></tr>
</table>
<p>바퀴마다의 기록, 벽까지 가장 가까웠던 거리, 최고 속도는 참고용이고 순위에 들어가지 않는다. Drive에서 달리면 내 화면에는 순위가 바로 나온다. 다른 팀에게는 코드를 올리고 1~2분 뒤 자동 채점이 끝나면 보인다.</p>

<h2>9. 추가 Tip</h2>
<p>스켈레톤은 간단한 예제다. 함수와 노드의 구조까지 자유롭게 바꿔도 된다. 받는 토픽과 <code>/drive</code>만 지키면 된다. 아래에서 하나씩 골라 더해 본다.</p>
<table><tr><th>단계</th><th>스켈레톤</th><th>더 해 볼 방법</th></tr>
<tr><td><b>장애물 보기</b></td><td>가까운 물체를 넓게 본다</td><td><ul><li><b>클러스터링</b>: 이웃한 점을 묶어 물체 하나로 본다</li><li><b>지도와 비교</b>: <code>/map</code>의 벽을 빼고 남은 점만 장애물로 본다</li></ul></td></tr>
<tr><td><b>레이스라인</b></td><td>없다</td><td><ul><li><b>최소 곡률</b>: 코너를 가장 완만하게 도는 길</li><li><b>최소 시간</b>: 가장 빨리 도는 길</li></ul></td></tr>
<tr><td><b>속도 프로파일</b></td><td>코너와 직선, 두 속도</td><td><ul><li><b>코너 속도</b>: 길의 점마다 미끄러지지 않는 가장 빠른 속도를 구한다</li><li><b>미리 줄이기</b>: 뒤에서부터 거슬러 오며 제동 거리만큼 줄인다</li></ul></td></tr>
<tr><td><b>회피 경로</b></td><td>가장 넓게 열린 쪽</td><td><ul><li><b>Frenet</b>: 레이스라인 옆으로 후보 길을 여러 개 그려 고른다</li><li><b>Lattice</b>: 점을 이어 가장 좋은 길을 찾는다</li><li><b>SQP</b>: 벽과 상자 조건을 지키는 길을 계산으로 찾는다</li></ul></td></tr>
<tr><td><b>조향</b></td><td>목표 방향만큼 꺾는다</td><td><ul><li><b>Pure Pursuit</b>: 앞의 한 점을 향한다</li><li><b>Stanley</b>: 길에서 벗어난 거리도 본다</li><li><b>MAP</b>: 타이어가 미끄러지는 만큼 더 꺾는다</li><li><b>MPC</b>: 조금 앞까지 미리 굴려 보고 핸들과 속도를 함께 정한다</li></ul></td></tr>
</table>
<p>미리 만든 레이스라인은 <code>my_drive/config/raceline.csv</code>로 넣고 노드에서 읽는다.</p>
<pre>from ament_index_python.packages import get_package_share_directory

folder = get_package_share_directory('my_drive')
line = np.loadtxt(folder + '/config/raceline.csv', delimiter=',')   # x, y, 속도</pre>
<p>SQP와 MPC는 <code>scipy.optimize</code>로 만들 수 있다. 레이스라인을 노트북에서 만들 때는 어떤 도구를 써도 되지만, 올린 코드에서는 <code>numpy</code>, <code>scipy</code>, <code>cv2</code>만 쓸 수 있다. 계산이 무거우면 실차에서는 늦을 수 있다.</p>
<p>참고: <a href="https://github.com/TUMFTM/global_racetrajectory_optimization">레이스라인 만들기 (TUM)</a>, <a href="https://github.com/ForzaETH/race_stack">레이스 코드 전체 (ForzaETH)</a>, <a href="https://arxiv.org/abs/2209.04346">MAP 조향 논문</a>, <a href="https://docs.scipy.org/doc/scipy/reference/generated/scipy.optimize.minimize.html">scipy.optimize</a></p>
<p>완성된 <a href="https://github.com/ZERO-SNU/zero-snu.github.io/tree/main/examples">예제 코드</a>가 두 개 있다. 둘 다 세 맵의 웨이포인트를 모두 통과한다.</p>
<table><tr><th>예제</th><th>방법</th></tr><tr><td><code>fast</code></td><td>노드 하나. 스켈레톤과 같은 방법에 5.2의 점수와 5.4의 속도 한계를 더했다</td></tr><tr><td><code>map</code></td><td>노드 두 개. <code>path_planner</code>가 지도에서 길과 속도를 만들고 <code>path_tracker</code>가 따라간다. 상자가 길을 막으면 차에서 시작해 부드럽게 비켜 가는 길을 만든다(Frenet). Drive에서 계획한 길이 보인다. 실제 차의 코드도 이렇게 계획과 제어를 나눈다</td></tr></table>
<p>노드를 둘로 나누려면 <code>setup.py</code>의 <code>console_scripts</code>와 <code>launch/race.launch.py</code>에 새 노드를 더한다.</p>

<h2 class="warn">10. 주의</h2>
<ul><li>Python 노드만 된다. <code>numpy</code>, <code>scipy</code>, <code>cv2</code>를 쓸 수 있고 C++ 노드, 스레드, 서비스는 쓸 수 없다.</li>
<li>팀 폴더에 <code>race.launch.py</code>는 하나만 둔다.</li><li>우리 팀 폴더만 고친다. 저장소가 공개라서 누구나 코드를 볼 수 있다. 개인정보나 비밀번호를 넣지 않는다.</li></ul>
<table><tr><th>로그에 나온 말</th><th>고치는 법</th></tr>
<tr><td><code>must be of type 'float'</code></td><td>보내는 값을 <code>float(...)</code>로 감싼다</td></tr>
<tr><td><code>invalid value encountered in arcsin</code></td><td><code>margin / dist[i]</code>를 <code>min(1.0, ...)</code>으로 감싼다</td></tr>
<tr><td><code>IndentationError</code></td><td>줄 앞의 빈칸을 스페이스 4칸씩 맞춘다</td></tr>
<tr><td><code>race.launch.py 가 여러 개다</code></td><td>폴더를 잘못 올려 두 벌이 생겼다. 팀 폴더에 <code>my_drive</code> 하나만 남긴다</td></tr>
<tr><td><code>No executable ... found</code></td><td>새로 만든 노드를 <code>setup.py</code>에 적는다</td></tr>
<tr><td>코드가 답하지 않는다</td><td>끝나지 않는 반복문을 찾는다</td></tr>
<tr><td>벽 충돌이 코너에서만 난다</td><td><code>min_speed</code>를 낮추거나 더 일찍 줄인다</td></tr>
<tr><td>장애물 충돌이 난다</td><td><code>margin</code>을 늘리고 상자 앞에서 속도를 줄인다</td></tr></table>

<h2>11. 마감</h2>
<p><b class="red">{UNTIL}</b> 24시까지 팀 폴더에 올린 코드로 최종 순위를 정한다. commit만 하고 <b>push 하지 않은 코드는 세지 않는다.</b> 마감 직전에는 문제가 생겨도 고칠 시간이 없으니, 잘 달리는 코드를 미리 올려 두고 더 좋아질 때마다 바꾼다.</p>

<h2 style="break-before:page">12. 대회 다음, 실차까지</h2>
<p>시뮬레이터에서 세 맵을 모두 돌았다면 다음은 실차다. 만든 노드는 실차에서도 같은 자리에 들어가고, 앞으로는 이런 문제를 해결하게 된다.</p>
{REAL}
<ul><li><b>위치 추정</b>: 시뮬레이터는 내 위치를 알려 주지만, 실차는 LiDAR와 지도로 직접 찾아야 하고 가끔 놓친다.</li><li><b>계산 시간</b>: 시뮬레이터는 코드를 기다려 주지만, 실차는 계산하는 동안에도 나아간다.</li><li><b>센서와 바닥</b>: LiDAR 값이 비거나 튀고, 바닥과 배터리에 따라 차가 다르게 움직인다.</li><li><b>안전</b>: 벽을 몇 cm로 스치는 코드는 실차에서 부딪히기 쉽다. 여유를 두고 낮은 속도부터 달린다.</li></ul>
'''
CSS = '''@page{size:A4;margin:20mm 19mm 18mm;@bottom-center{content:counter(page) " / " counter(pages);font:400 9pt "NanumSquare Neo","NanumSquareNeo","나눔스퀘어 네오","Malgun Gothic";color:#444}}*{box-sizing:border-box}body{margin:0;padding:0 .5mm;font:400 10.6pt/1.75 "NanumSquare Neo","NanumSquareNeo","나눔스퀘어 네오","Malgun Gothic";color:#111;word-break:keep-all;overflow-wrap:break-word}
h1{font-size:23pt;text-align:center;margin:4mm 0 0;font-weight:900}.sub{text-align:center;margin:1mm 0 8mm;color:#444}h2{font-size:15pt;font-weight:900;margin:8mm 0 2mm;padding-bottom:1.2mm;border-bottom:1.5px solid #1b2b4d}h3{font-size:12pt;font-weight:800;margin:5mm 0 1mm}h2,h3{break-after:avoid}.warn,.red{color:#c22}
p{margin:0 0 2.4mm}ul,ol{margin:0 0 3mm;padding-left:6mm}b{font-weight:800}a{color:#1d5fc4}code{font:9.6pt Consolas,"Malgun Gothic",monospace;background:#eef2f8;padding:0 .3em;border-radius:3px}
pre{font:9.6pt/1.6 Consolas,"Malgun Gothic",monospace;background:#e8eff8;border:1px solid #1b2b4d;padding:3mm 4mm;margin:0 0 3mm;white-space:pre-wrap;break-inside:avoid}table{width:100%;border-collapse:collapse;margin:1mm 0 4mm;font-size:10pt;line-height:1.55;break-inside:avoid}th,td{border:1px solid #9aa9c2;padding:1.4mm 2.4mm;text-align:left;vertical-align:top}th{background:#e6edf7;font-weight:800;white-space:nowrap}td code{background:none;padding:0}td ul{margin:0;padding-left:4mm}.long{break-inside:auto}tr{break-inside:avoid}
td:first-child{white-space:nowrap}svg{display:block}.wide{width:100%;margin:2mm 0 4mm;break-inside:avoid}.eq{font-weight:700;text-align:center;font-size:11.5pt}td.eq{text-align:left;font-size:10pt;white-space:nowrap}
.two{display:grid;grid-template-columns:1fr 66mm;gap:6mm;align-items:center;break-inside:avoid}.two svg{width:100%}.maps{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm;margin:2mm 0 4mm;break-inside:avoid}figure{margin:0;text-align:center;font-size:9.5pt}figure svg{width:100%}figcaption b{display:block}'''
if __name__ == '__main__':
    out = ROOT / 'static/race/zero_race_guide.pdf'; edge = os.environ.get('EDGE', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as d:
        page = pathlib.Path(d, 'g.html'); page.write_text(f'<!doctype html><html lang="ko"><meta charset="utf-8"><title>2027 ZERO RACE</title><style>{CSS}</style>{BODY}', encoding='utf8')
        subprocess.run([edge, '--headless', '--disable-gpu', '--no-pdf-header-footer', f'--user-data-dir={d}/u', f'--print-to-pdf={out}', page.as_uri()], check=True, timeout=60, capture_output=True)
    print(out, out.stat().st_size)
