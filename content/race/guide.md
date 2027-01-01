---
title: ZERO Race Guide
linkTitle: Guide
description: 코드를 받아 채우고, 올리고, 순위에 오르기까지
type: docs
weight: 4
date: 2026-12-31 21:00:00 +0900
images: [/images/share-race2.jpg]
authors: [{name: GANGHEE, link: "https://github.com/GangHeeJo"}]
---

**목표**: 차가 대회장을 스스로 세 바퀴 도는 코드를 만든다. 벽과 장애물에 닿지 않고 멀리, 그리고 빨리 갈수록 순위가 높다.

**준비물**: 브라우저, GitHub 계정, 팀 이름과 비밀번호(운영진이 알려 준다). 설치할 것은 없다.

## 1. 받을 파일

**[한 번에 모두 받기 (2027_ZERO_RACE.zip)](/race/2027_ZERO_RACE.zip)**

| 파일 | 내용 | 언제 |
|---|---|---|
| <a href="/race/my_drive.zip">my_drive.zip</a> | 스켈레톤 코드. 여기를 채워서 올린다 | 처음에 꼭 |
| <a href="/race/zero_race_guide.pdf" download="2027_ZERO_RACE.pdf">자세한 Guide (PDF)</a> | 함수마다 원리와 식, 그림 | 코드를 채울 때 |
| <a href="/race/example_fast.zip">example_fast.zip</a> | 완성된 예제. 앞이 빈 만큼 빨리 간다 | 막힐 때 |
| <a href="/race/example_map.zip">example_map.zip</a> | 완성된 예제. 지도에서 길을 만들어 따라간다 | 지도를 쓸 때 |
| <a href="/race/venue_map.zip">venue_map.zip</a> | 대회장 지도(`map.png`, `map.yaml`) | 노트북에서 레이스라인을 만들 때 |

## 2. 원리

{{< fig src="/assets/img/posts/race/flow.webp" alt="센서 값이 우리 팀 노드로 들어오고, 노드가 속도와 핸들을 차로 보낸다" width="1000" >}}우리가 만드는 것은 가운데 칸이다. ROS 2에서는 이런 프로그램 하나를 노드라고 부른다.{{< /fig >}}

| | 이름 | 내용 |
|---|---|---|
| 받는 것 | `/scan` | LiDAR가 앞쪽 270°를 잰 거리 1081개 |
| 보내는 것 | `/drive` | 속도(최대 6 m/s)와 핸들 각도(최대 0.33 rad, 왼쪽이 +) |

**처음 보는 말**

| 말 | 뜻 |
|---|---|
| ROS 2 | 로봇 프로그램 여러 개를 이어 주는 도구. 설치하지 않아도 이 홈페이지에서 돈다 |
| 노드 | 한 가지 일을 하는 프로그램 하나. 우리는 `drive_node`를 만든다 |
| 토픽 | 노드끼리 값을 주고받는 통로. 이름이 `/scan`, `/drive`처럼 생겼다 |
| LiDAR | 레이저로 주위까지의 거리를 재는 센서 |
| rad | 각도의 단위. 1 rad은 약 57도이고, 왼쪽이 +다 |
| 파라미터 | 코드를 고치지 않고 바꾸는 숫자. `config/race.yaml`에 있다 |

지도를 쓰고 싶다면 내 위치 `/car_state/odom`과 대회장 지도 `/map`도 받을 수 있다.

## 3. 코드 채우기

`my_drive.zip`의 압축을 풀고 `my_drive/my_drive/drive_node.py`를 연다. 틀은 완성되어 있고 `TODO` 네 곳만 비어 있다. 자리마다 영어 주석으로 이유, 받는 값과 돌려주는 값, 순서, 숫자 예가 적혀 있다.

| TODO | 함수 | 할 일 |
|---|---|---|
| 1 | `avoid` | 장애물을 차 폭만큼 넓게 본다 |
| 2 | `choose` | 가장 넓게 열린 쪽을 고른다 |
| 3 | `steer` | 그쪽으로 핸들을 꺾는다 |
| 4 | `speed` | 많이 꺾을수록 천천히 간다 |

**이 순서로 채우면 쉽다**

1. **아무것도 고치지 않고** 먼저 올려서 달려 본다. 곧게 가다가 벽에 닿으면 정상이다(웨이포인트 20개).
2. **TODO 3, 2**: 목표 방향을 고르고 그쪽으로 꺾는다. 이제 차가 열린 쪽으로 핸들을 돌린다.
3. **TODO 1**: 장애물을 넓게 본다. 모서리에 옆구리가 닿던 것이 줄어든다.
4. **TODO 4**: 코너에서는 느리게, 직선에서는 빠르게 간다.

하나 채울 때마다 올려서 달려 보면 어디서 틀렸는지 바로 안다. 힌트대로 네 곳을 채우면 세 맵의 웨이포인트를 모두 통과한다. 한 바퀴에 약 39초다. 그다음은 얼마나 빨리 도는지의 싸움이다. 예제 `example_fast`는 한 바퀴에 약 21초다.

최고 속도 같은 숫자는 `config/race.yaml`에 있다.

막히면 예제를 참고한다. `example_map`은 Pure Pursuit로 길을 따라간다.

## 4. 올리기

GitHub의 **우리 팀 폴더**([team1](https://github.com/ZERO-SNU/zero-snu.github.io/tree/main/teams/team1), [team2](https://github.com/ZERO-SNU/zero-snu.github.io/tree/main/teams/team2), [team3](https://github.com/ZERO-SNU/zero-snu.github.io/tree/main/teams/team3))에 `my_drive` 폴더를 올린다.

**방법 A. 브라우저로 올리기**

처음이라면 이 방법이 쉽다. 팀 폴더 화면에서 **Add file → Upload files**를 누르고 `my_drive` 폴더를 끌어다 놓은 뒤 **Commit changes**를 누른다. 안에 `setup.py`가 바로 보이는 `my_drive`가 올릴 폴더다.

**방법 B. git으로 올리기**

git은 파일을 **고르고(add), 기록하고(commit), 보낸다(push).** push까지 해야 GitHub에 올라가고 채점이 시작된다.

```bash
# 처음 한 번: 이름을 적고 저장소를 내 컴퓨터로 복사한다
git config --global user.name "GitHub아이디"
git config --global user.email "메일주소"      # 공개된다. GitHub의 noreply 주소를 쓴다
git clone https://github.com/ZERO-SNU/zero-snu.github.io
cd zero-snu.github.io

# 올릴 때마다: teams/team1/my_drive를 고친 다음
git add teams/team1                     # 우리 팀 폴더만 고른다
git commit -m "team1: 코너 속도 수정"   # 설명을 붙여 기록한다
git pull --rebase                       # 그사이 올라온 것을 먼저 가져온다
git push                                # GitHub으로 보낸다
```

`team1` 자리에 우리 팀 이름을 쓴다.

`rejected`가 나오면 `git pull --rebase`와 `git push`를 다시 친다. `403`이 나오면 저장소 초대를 수락했는지 본다.

우리 팀 폴더만 고친다. 올린 코드는 누구나 볼 수 있으니 개인정보를 넣지 않는다.

## 5. 달리기

{{< fig src="/assets/img/posts/race/screen.webp" alt="Drive 화면. 지도 위에서 차가 달리고 아래에 로그가 나온다" width="1000" >}}Drive에 로그인하고 **주행 시작**을 누르면 방금 올린 코드가 달린다.{{< /fig >}}

노드가 갈 길을 `nav_msgs/Path`나 `f110_msgs/WpntArray`로 보내면 **계획한 길**과 **실제로 달린 길**이 지도에 겹쳐 보이고, 차가 몇 cm 벗어났는지도 나온다. 계획한 길이 벽에 닿으면 계획을, 차가 길을 벗어나면 제어를 고친다. 다 달린 뒤 맵 이름을 누르면 다시 볼 수 있다.

아래 검은 칸에는 코드가 남긴 로그가 나온다. 오류도 여기에 보인다.

| 오류 | 고치는 법 |
|---|---|
| `must be of type 'float'` | 보내는 값을 `float(...)`로 감싼다 |
| `No executable ... found` | 새로 만든 노드를 `setup.py`에 적는다 |
| `race.launch.py 가 여러 개다` | 팀 폴더에 코드가 두 벌 있다. 예제를 올릴 때도 하나만 남긴다 |
| `cannot convert float NaN to integer` | 계산할 수 없는 값이 나왔다. 나누기와 `arcsin`에 들어가는 값을 본다 |
| `연산 밀림` | 계산이 15 ms를 넘었다. 반복문을 `numpy`로 바꾸거나 후보의 수를 줄인다 |
| 코드가 답하지 않는다 | 끝나지 않는 반복문을 찾는다 |
| `invalid value encountered in arcsin` | `margin / dist[i]`가 1을 넘지 않게 `min(1.0, ...)`로 감싼다 |
| `벽 충돌`이 코너에서 난다 | `min_speed`를 낮추거나 `steer_gain`을 높인다 |
| `장애물 충돌`이 난다 | `margin`을 늘린다 |
| 차가 좌우로 흔들린다 | `steer_gain`을 낮춘다 |

## 6. 순위

{{< fig src="/assets/img/posts/race/maps.webp" alt="맵 세 개. 장애물 없음, 상자 3개, 상자 7개" width="1200" >}}2027년 1월 RoboRacer PNU-HYUNSONG Championship의 공식 맵이다. 상자는 ZERO Race에서 놓았고 LiDAR에만 보인다.{{< /fig >}}

트랙은 [대회 규정](https://pnu27.roboracer.or.kr/race-resources.html)에 실린 그림을 크기에 맞춰 옮긴 것이다. 실제 대회장은 조금 다를 수 있다.

**웨이포인트로 센다**

{{< fig src="/assets/img/posts/race/waypoints.webp" alt="트랙 가운데를 따라 놓인 웨이포인트 583개. 주황 선이 출발선이다" width="1000" >}}파란 점이 웨이포인트, 주황 선이 출발선이다. 숫자는 몇 번째 웨이포인트인지 나타낸다.{{< /fig >}}

트랙 가운데를 따라 10 cm마다 웨이포인트가 있다. 한 바퀴에 **583개**이고, 맵마다 세 바퀴를 도니 **1,749개**, 맵 세 개를 더하면 **5,247개**다.

**순위를 정하는 순서**

1. 세 맵에서 **통과한 웨이포인트를 모두 더한 수**가 많은 팀이 위다.
2. 같으면 **시간 합**이 짧은 팀이 위다. 맵마다 마지막 웨이포인트를 지난 때까지의 시간을 더한다.
3. 둘 다 같으면 같은 순위다.

| 예 | 맵 1 | 맵 2 | 맵 3 | 웨이포인트 합 | 시간 합 | 순위 |
|---|---|---|---|---|---|---|
| 가 | 1,749 | 1,749 | 1,749 | 5,247 | 210초 | **1위** |
| 나 | 1,749 | 1,749 | 1,749 | 5,247 | 236초 | **2위** |
| 다 | 1,749 | 1,749 | 900 | 4,398 | 150초 | **3위** |

"다"는 시간이 가장 짧지만 맵 3에서 부딪혀 웨이포인트가 적다. 그래서 먼저 끝까지 가고, 그다음에 빨라져야 한다.

**최종 순위는 처음 보는 배치로 정한다**

위의 맵 세 개는 연습용이다. 마감 뒤에 상자를 새로 놓고, 모든 팀이 같은 맵 일곱 개를 달린다. 그래서 상자 위치를 외운 코드보다 스스로 보고 피하는 코드가 유리하다.

| 평가 맵 | 상자 | 만점 |
|---|---|---|
| 1개 | 없음 | 1,749 |
| 3개 | 3개씩 | 5,247 |
| 3개 | 7개씩 | 5,247 |
| **모두 7개** | | **12,243** |

- **같은 것**: 트랙, 차, 상자 크기, 웨이포인트를 세는 방법, 순위를 정하는 순서
- **다른 것**: 상자의 위치. 상자 옆 한쪽에는 늘 1 m쯤 틈이 있고, 상자끼리는 트랙을 따라 4.5 m 넘게 떨어진다.
- **쓰는 코드**: 마감할 때 팀 폴더에 있던 코드. 그 뒤에 올린 코드는 세지 않는다.
- **위치를 정하는 법**: 마감 시각에 [drand](https://drand.love)가 공개하는 난수로 컴퓨터가 놓는다. 마감 전에는 운영하는 사람도 모르고, 끝난 뒤에는 누구나 [같은 계산](https://github.com/ZERO-SNU/zero-snu.github.io/blob/main/tools/final.mjs)으로 확인할 수 있다.
- **발표**: 마감 뒤 자동으로 채점해 Ranking에 최종 순위와 쓴 배치를 함께 올린다. 몇 시간 걸릴 수 있다.

**자세한 기준**

| 무엇 | 기준 |
|---|---|
| 통과 | 차의 가운데에서 가장 가까운 웨이포인트까지 통과한 것으로 센다. 점을 밟지 않아도 되고, 상자를 피해 옆으로 지나가도 된다 |
| 건너뛰기 | 순서대로만 센다. 한 번에 2.4 m보다 앞에 있는 점은 세지 않는다 |
| 뒤로 가기 | 늘지 않는다. 전에 갔던 곳을 다시 넘어야 늘어난다 |
| 갈림길 | 왼쪽 위에서 어느 길로 가도 개수는 같다 |
| 시간 | 시작하자마자 0초부터 잰다. 늦게 출발하면 그만큼 더해진다. 단위는 0.025초다 |
| 벽 충돌 | 차(58 x 31 cm)의 네 모서리나 각 변의 가운데가 벽에 1.25 cm보다 가까워지면 그 맵은 끝난다 |
| 상자 충돌 | 차가 상자(30 x 30 cm)에 조금이라도 겹치면 그 맵은 끝난다 |
| 시간 초과 | 한 맵에서 180초가 지나면 끝난다 |
| 계산 시간 | 스캔 한 번에 **평균 15 ms**까지 쓸 수 있다. 넘으면 걸린 시간만큼 속도와 핸들 명령이 늦게 나가고, 그동안 들어온 스캔은 버려진다. 최근 1초의 평균으로 재고, 노드를 나눠도 모두 더한다 |
| 코드 오류 | 코드가 멈추면 그 맵은 끝난다 |
| 도중에 끝난 맵 | 그때까지 통과한 웨이포인트는 그대로 센다. 다음 맵은 출발선에서 새로 시작한다 |
| 명령의 한계 | 속도는 0~6 m/s, 핸들은 ±0.33 rad으로 잘린다. 후진은 없다 |
| 여러 번 올리면 | 마지막에 올린 코드로 정한다. 느려졌다면 전의 코드를 다시 올린다 |
| 운 | 같은 맵에서 같은 코드는 늘 같은 결과가 나온다. 센서의 작은 오차도 매번 똑같다. 계산이 15 ms 근처면 연산 밀림 때문에 조금 달라질 수 있다 |

바퀴마다의 기록, 벽까지 가장 가까웠던 거리, 최고 속도는 참고용이고 순위에 들어가지 않는다.

**계산 시간**

LiDAR는 25 ms마다 거리를 잰다. 실차에서는 위치 추정과 센서도 같은 컴퓨터를 쓰니, 우리 코드가 쓸 수 있는 시간을 **15 ms**로 정했다. 4 m/s로 달릴 때 60 ms가 걸리면 24 cm를 옛 명령으로 달리는 셈이다.

Drive가 끝나면 맵마다 **계산 평균**이 나온다. 노트북마다 빠르기가 달라서, 똑같은 시험 계산을 함께 돌려 **기준 컴퓨터의 시간으로 바꾼 값**이다. 그래도 조금은 다를 수 있으니 10 ms 아래로 맞추면 안전하다. 공식 순위는 채점 컴퓨터에서 정한다.

**언제 보이나**

Drive에서 달리면 내 화면에는 순위가 바로 나온다. 다른 팀에게는 코드를 올리고 1~2분 뒤 자동 채점이 끝나면 Garage와 Ranking에 보인다. 여기까지는 연습 순위다.

순위표의 **기본 코드**는 비교용이라 순위가 없다. 이 코드를 넘는 것을 첫 목표로 삼는다.

마감은 **2027년 1월 10일 24시**다.

## 7. 추가 Tip

스켈레톤은 간단한 예제다. 함수와 노드의 구조까지 자유롭게 바꿔도 된다. 받는 토픽과 `/drive`만 지키면 된다. 아래에서 하나씩 골라 더해 본다.

| 단계 | 스켈레톤 | 더 해 볼 방법 |
|---|---|---|
| **장애물 보기** | 가까운 물체를 넓게 본다 | <ul><li><b>클러스터링</b>: 이웃한 점을 묶어 물체 하나로 본다</li><li><b>지도와 비교</b>: `/map`의 벽을 빼고 남은 점만 장애물로 본다</li></ul> |
| **레이스라인** | 없다 | <ul><li><b>최소 곡률</b>: 코너를 가장 완만하게 도는 길</li><li><b>최소 시간</b>: 가장 빨리 도는 길</li></ul> |
| **속도 프로파일** | 코너와 직선, 두 속도 | <ul><li><b>코너 속도</b>: 길의 점마다 미끄러지지 않는 가장 빠른 속도를 구한다</li><li><b>미리 줄이기</b>: 뒤에서부터 거슬러 오며 제동 거리만큼 줄인다</li></ul> |
| **회피 경로** | 가장 넓게 열린 쪽 | <ul><li><b>Frenet</b>: 레이스라인 옆으로 후보 길을 여러 개 그려 고른다</li><li><b>Lattice</b>: 점을 이어 가장 좋은 길을 찾는다</li><li><b>SQP</b>: 벽과 상자 조건을 지키는 길을 계산으로 찾는다</li></ul> |
| **조향** | 목표 방향만큼 꺾는다 | <ul><li><b>Pure Pursuit</b>: 앞의 한 점을 향한다</li><li><b>Stanley</b>: 길에서 벗어난 거리도 본다</li><li><b>MAP</b>: 타이어가 미끄러지는 만큼 더 꺾는다</li><li><b>MPC</b>: 조금 앞까지 미리 굴려 보고 핸들과 속도를 함께 정한다</li></ul> |

미리 만든 레이스라인은 `my_drive/config/raceline.csv`로 넣고 노드에서 읽는다.

```python
from ament_index_python.packages import get_package_share_directory

folder = get_package_share_directory('my_drive')
line = np.loadtxt(folder + '/config/raceline.csv', delimiter=',')   # x, y, 속도
```

SQP와 MPC는 `scipy.optimize`로 만들 수 있다. 레이스라인을 노트북에서 만들 때는 어떤 도구를 써도 되지만, 올린 코드에서는 `numpy`, `scipy`, `cv2`만 쓸 수 있다. 계산이 15 ms를 넘으면 명령이 밀린다.

참고: [Pure Pursuit]({{< relref "/projects/rr29/pure-pursuit" >}}), [레이스라인]({{< relref "/projects/rr29/raceline" >}}), [Lattice]({{< relref "/projects/rr29/lattice-planner" >}}), [레이스라인 만들기 (TUM)](https://github.com/TUMFTM/global_racetrajectory_optimization), [레이스 코드 전체 (ForzaETH)](https://github.com/ForzaETH/race_stack), [MAP 조향 논문](https://arxiv.org/abs/2209.04346), [scipy.optimize](https://docs.scipy.org/doc/scipy/reference/generated/scipy.optimize.minimize.html)

## 8. 대회 다음, 실차까지

시뮬레이터에서 세 맵을 모두 돌았다면 다음은 실차다. 만든 노드는 실차에서도 같은 자리에 들어가고, 앞으로는 이런 문제를 해결하게 된다.

{{< fig src="/assets/img/posts/race/real.webp" alt="홈페이지에서는 시뮬레이터가, 실차에서는 LiDAR와 위치 추정이 우리 팀 노드에 값을 준다" width="1048" >}}받고 보내는 토픽의 이름이 같아서 같은 코드를 쓴다.{{< /fig >}}

- **위치 추정**: 시뮬레이터는 내 위치를 알려 주지만, 실차는 LiDAR와 지도로 직접 찾아야 하고 가끔 놓친다.
- **계산 시간**: 실차의 젯슨은 기준 컴퓨터와 속도가 달라서, 실차에서 다시 재야 한다.
- **센서와 바닥**: LiDAR 값이 비거나 튀고, 바닥과 배터리에 따라 차가 다르게 움직인다.
- **안전**: 벽을 몇 cm로 스치는 코드는 실차에서 부딪히기 쉽다. 여유를 두고 낮은 속도부터 달린다.
