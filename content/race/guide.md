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

**목표**: 차가 대회장을 스스로 세 바퀴 도는 코드를 만든다. 벽과 장애물에 닿지 않고 빨리 돌수록 순위가 높다.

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

지도를 쓰고 싶다면 내 위치 `/car_state/odom`과 대회장 지도 `/map`도 받을 수 있다.

## 3. 코드 채우기

`my_drive.zip`의 압축을 풀고 `my_drive/my_drive/drive_node.py`를 연다. 틀은 완성되어 있고 `TODO` 네 곳만 비어 있다. 각 자리에 힌트가 있다.

| TODO | 함수 | 할 일 |
|---|---|---|
| 1 | `avoid` | 장애물을 차 폭만큼 넓게 본다 |
| 2 | `choose` | 가장 넓게 열린 쪽을 고른다 |
| 3 | `steer` | 그쪽으로 핸들을 꺾는다 |
| 4 | `speed` | 많이 꺾을수록 천천히 간다 |

힌트대로 채우면 느리지만 세 맵을 모두 완주한다. 그다음은 얼마나 빨리 도는지의 싸움이다. 최고 속도 같은 숫자는 `config/race.yaml`에 있다.

막히면 예제를 참고한다. `example_map`은 [Pure Pursuit]({{< relref "/projects/rr29/pure-pursuit" >}})로 길을 따라간다.

## 4. 올리기

GitHub의 **우리 팀 폴더**([team1](https://github.com/ZERO-SNU/zero-snu.github.io/tree/main/teams/team1), [team2](https://github.com/ZERO-SNU/zero-snu.github.io/tree/main/teams/team2), [team3](https://github.com/ZERO-SNU/zero-snu.github.io/tree/main/teams/team3))에 `my_drive` 폴더를 올린다.

{{% cells "1fr 1fr" %}}
**git으로**

`team1` 자리에 우리 팀 이름을 쓴다.
||
```bash
git clone https://github.com/ZERO-SNU/zero-snu.github.io
cd zero-snu.github.io
# 고친 my_drive 를 teams/team1 에 덮어쓴다
git add teams/team1
git commit -m "team1: 코너 속도 수정"
git pull --rebase
git push
```
{{% /cells %}}

git이 처음이면 팀 폴더 화면에서 **Add file → Upload files**를 누르고 `my_drive` 폴더를 끌어다 놓은 뒤 **Commit changes**를 누른다.

우리 팀 폴더만 고친다. 올린 코드는 누구나 볼 수 있으니 개인정보를 넣지 않는다.

## 5. 달리기

{{< fig src="/assets/img/posts/race/screen.webp" alt="Drive 화면. 지도 위에서 차가 달리고 아래에 로그가 나온다" width="1000" >}}[Drive]({{< relref "/race/drive" >}})에 로그인하고 **주행 시작**을 누르면 방금 올린 코드가 달린다.{{< /fig >}}

노드가 갈 길을 `nav_msgs/Path`나 `f110_msgs/WpntArray`로 보내면 **계획한 길**과 **실제로 달린 길**이 지도에 겹쳐 보이고, 차가 몇 cm 벗어났는지도 나온다. 계획한 길이 벽에 닿으면 계획을, 차가 길을 벗어나면 제어를 고친다. 다 달린 뒤 맵 이름을 누르면 다시 볼 수 있다.

아래 검은 칸에는 코드가 남긴 로그가 나온다. 오류도 여기에 보인다.

| 오류 | 고치는 법 |
|---|---|
| `must be of type 'float'` | 보내는 값을 `float(...)`로 감싼다 |
| `No executable ... found` | 새로 만든 노드를 `setup.py`에 적는다 |
| 코드가 답하지 않는다 | 끝나지 않는 반복문을 찾는다 |

## 6. 순위

{{< fig src="/assets/img/posts/race/maps.webp" alt="맵 세 개. 장애물 없음, 상자 3개, 상자 7개" width="1200" >}}2027년 1월 RoboRacer PNU-HYUNSONG Championship의 공식 맵이다. 상자는 ZERO Race에서 놓았고 LiDAR에만 보인다.{{< /fig >}}

트랙은 [대회 규정](https://pnu27.roboracer.or.kr/race-resources.html)에 실린 그림을 크기에 맞춰 옮긴 것이다. 실제 대회장은 조금 다를 수 있다. 왼쪽 위의 갈림길은 어느 쪽으로 가도 한 바퀴로 센다.

같은 코드로 세 맵을 세 바퀴씩 달린다. **완주한 맵이 많은 팀**이 위이고, 같으면 **평균 기록이 빠른 팀**이 위다. 벽이나 상자에 닿거나 3분이 지나면 그 맵은 실패다.

Drive에서 달리면 내 화면에는 순위가 바로 나온다. 다른 팀에게는 코드를 올리고 1~2분 뒤 자동 채점이 끝나면 [Garage]({{< relref "/race/garage" >}})와 [Ranking]({{< relref "/race/ranking" >}})에 보인다.

## 7. 추가 Tip

스켈레톤은 간단한 예제다. 함수와 노드의 구조까지 자유롭게 바꿔도 된다. 받는 토픽과 `/drive`만 지키면 된다. 아래에서 하나씩 골라 더해 본다.

| 단계 | 스켈레톤 | 더 해 볼 방법 |
|---|---|---|
| **장애물 보기** | 가까운 물체를 넓게 본다 | **클러스터링**: 이웃한 점을 묶어 물체 하나로 본다<br>**지도와 비교**: `/map`의 벽을 빼고 남은 점만 장애물로 본다 |
| **레이스라인** | 없다 | **최소 곡률**: 코너를 가장 완만하게 도는 길<br>**최소 시간**: 가장 빨리 도는 길<br>노트북에서 미리 만들어 파일로 넣는다 |
| **속도 프로파일** | 코너와 직선, 두 속도 | 길의 점마다 미끄러지지 않는 속도를 구하고, 뒤에서부터 제동 거리만큼 줄인다 |
| **회피 경로** | 가장 넓게 열린 쪽 | **Frenet**: 레이스라인 옆으로 후보 길을 여러 개 그려 고른다<br>**Lattice**: 점을 이어 가장 좋은 길을 찾는다<br>**SQP**: 벽과 상자 조건을 지키는 길을 계산으로 찾는다 |
| **조향** | 목표 방향만큼 꺾는다 | **Pure Pursuit**: 앞의 한 점을 향한다<br>**Stanley**: 길에서 벗어난 거리도 본다<br>**MAP**: 타이어가 미끄러지는 만큼 더 꺾는다<br>**MPC**: 조금 앞까지 미리 굴려 보고 핸들과 속도를 함께 정한다 |

미리 만든 레이스라인은 `my_drive/config/raceline.csv`로 넣고 노드에서 읽는다.

```python
from ament_index_python.packages import get_package_share_directory

folder = get_package_share_directory('my_drive')
line = np.loadtxt(folder + '/config/raceline.csv', delimiter=',')   # x, y, 속도
```

SQP와 MPC는 `scipy.optimize`로 만들 수 있다. 레이스라인을 노트북에서 만들 때는 어떤 도구를 써도 되지만, 올린 코드에서는 `numpy`, `scipy`, `cv2`만 쓸 수 있다. 계산이 무거우면 실차에서는 늦을 수 있다.

참고: [Pure Pursuit]({{< relref "/projects/rr29/pure-pursuit" >}}), [레이스라인]({{< relref "/projects/rr29/raceline" >}}), [Lattice]({{< relref "/projects/rr29/lattice-planner" >}}), [레이스라인 만들기 (TUM)](https://github.com/TUMFTM/global_racetrajectory_optimization), [레이스 코드 전체 (ForzaETH)](https://github.com/ForzaETH/race_stack), [MAP 조향 논문](https://arxiv.org/abs/2209.04346), [scipy.optimize](https://docs.scipy.org/doc/scipy/reference/generated/scipy.optimize.minimize.html)

## 8. 대회 다음, 실차까지

시뮬레이터에서 완주했다면 다음은 실차다. 만든 노드는 실차에서도 같은 자리에 들어가고, 앞으로는 이런 문제를 해결하게 된다.

{{< fig src="/assets/img/posts/race/real.webp" alt="홈페이지에서는 시뮬레이터가, 실차에서는 LiDAR와 위치 추정이 우리 팀 노드에 값을 준다" width="1048" >}}받고 보내는 토픽의 이름이 같아서 같은 코드를 쓴다.{{< /fig >}}

- **위치 추정**: 시뮬레이터는 내 위치를 알려 주지만, 실차는 LiDAR와 지도로 직접 찾아야 하고 가끔 놓친다.
- **계산 시간**: 시뮬레이터는 코드를 기다려 주지만, 실차는 계산하는 동안에도 나아간다.
- **센서와 바닥**: LiDAR 값이 비거나 튀고, 바닥과 배터리에 따라 차가 다르게 움직인다.
- **안전**: 벽을 몇 cm로 스치는 코드는 실차에서 부딪히기 쉽다. 여유를 두고 낮은 속도부터 달린다.
