---
title: ZERO Race Guide
linkTitle: Guide
description: 코드를 받아 채우고, 올리고, 순위에 오르기까지
type: docs
weight: 4
date: 2026-12-31 21:00:00 +0900
images: [/images/share-race.jpg]
authors: [{name: GANGHEE, link: "https://github.com/GangHeeJo"}]
---

**목표**: 차가 대회장을 스스로 세 바퀴 도는 코드를 만든다. 벽과 장애물에 닿지 않고 빨리 돌수록 순위가 높다.

<strong><a href="/race/zero_race_guide.pdf" download="2027_ZERO_RACE.pdf">자세한 Guide 내려받기 (PDF, 7쪽)</a></strong>: 함수마다 원리와 식, 그림까지 있다. 이 페이지는 요약이다.

**준비물**: 브라우저, GitHub 계정, 팀 이름과 비밀번호(운영진이 알려 준다). 설치할 것은 없다.

## 1. 원리

{{< fig src="/assets/img/posts/race/flow.webp" alt="센서 값이 우리 팀 노드로 들어오고, 노드가 속도와 핸들을 차로 보낸다" width="1000" >}}우리가 만드는 것은 가운데 칸이다. ROS 2에서는 이런 프로그램 하나를 노드라고 부른다.{{< /fig >}}

| | 이름 | 내용 |
|---|---|---|
| 받는 것 | `/scan` | LiDAR가 앞쪽 270°를 잰 거리 1081개 |
| 보내는 것 | `/drive` | 속도(최대 6 m/s)와 핸들 각도(최대 0.33 rad, 왼쪽이 +) |

지도를 쓰고 싶다면 내 위치 `/car_state/odom`과 대회장 지도 `/map`도 받을 수 있다.

## 2. 코드 받기

**[스켈레톤 코드 내려받기 (my_drive.zip)](/race/my_drive.zip)**

압축을 풀고 `my_drive/my_drive/drive_node.py`를 연다. 틀은 완성되어 있고 `TODO` 네 곳만 비어 있다. 각 자리에 힌트가 있다.

| TODO | 함수 | 할 일 |
|---|---|---|
| 1 | `avoid` | 장애물을 차 폭만큼 넓게 본다 |
| 2 | `choose` | 가장 넓게 열린 쪽을 고른다 |
| 3 | `steer` | 그쪽으로 핸들을 꺾는다 |
| 4 | `speed` | 많이 꺾을수록 천천히 간다 |

힌트대로 채우면 느리지만 세 맵을 모두 완주한다. 그다음은 얼마나 빨리 도는지의 싸움이다. 최고 속도 같은 숫자는 `config/race.yaml`에 있다.

막히면 완성된 [예제 코드](https://github.com/ZERO-SNU/zero-snu.github.io/tree/main/examples)를 참고한다. `fast`는 앞이 빈 만큼 빨리 가고, `map`은 지도에서 길을 만들어 [Pure Pursuit]({{< relref "/projects/rr29/pure-pursuit" >}})로 따라간다.

## 3. 올리기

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

## 4. 달리기

{{< fig src="/assets/img/posts/race/screen.webp" alt="Drive 화면. 지도 위에서 차가 달리고 아래에 로그가 나온다" width="1000" >}}[Drive]({{< relref "/race/drive" >}})에 로그인하고 **주행 시작**을 누르면 방금 올린 코드가 달린다.{{< /fig >}}

노드가 갈 길을 `nav_msgs/Path`나 `f110_msgs/WpntArray`로 보내면 **계획한 길**과 **실제로 달린 길**이 지도에 겹쳐 보이고, 차가 몇 cm 벗어났는지도 나온다. 계획한 길이 벽에 닿으면 계획을, 차가 길을 벗어나면 제어를 고친다. 다 달린 뒤 맵 이름을 누르면 다시 볼 수 있다.

아래 검은 칸에는 코드가 남긴 로그가 나온다. 오류도 여기에 보인다.

| 오류 | 고치는 법 |
|---|---|
| `must be of type 'float'` | 보내는 값을 `float(...)`로 감싼다 |
| `No executable ... found` | 새로 만든 노드를 `setup.py`에 적는다 |
| 코드가 답하지 않는다 | 끝나지 않는 반복문을 찾는다 |

## 5. 순위

{{< fig src="/assets/img/posts/race/maps.webp" alt="맵 세 개. 장애물 없음, 상자 3개, 상자 7개" width="1200" >}}2027년 1월 RoboRacer PNU-HYUNSONG Championship의 공식 맵이다. 상자는 ZERO Race에서 놓았고 LiDAR에만 보인다.{{< /fig >}}

트랙은 [대회 규정](https://pnu27.roboracer.or.kr/race-resources.html)에 실린 그림을 크기에 맞춰 옮긴 것이다. 실제 대회장은 조금 다를 수 있다. 왼쪽 위의 갈림길은 어느 쪽으로 가도 한 바퀴로 센다.

같은 코드로 세 맵을 세 바퀴씩 달린다. **완주한 맵이 많은 팀**이 위이고, 같으면 **평균 기록이 빠른 팀**이 위다. 벽이나 상자에 닿거나 3분이 지나면 그 맵은 실패다.

Drive에서 달리면 내 화면에는 순위가 바로 나온다. 다른 팀에게는 코드를 올리고 1~2분 뒤 자동 채점이 끝나면 [Garage]({{< relref "/race/garage" >}})와 [Ranking]({{< relref "/race/ranking" >}})에 보인다.

## 6. 대회 다음, 실차까지

{{< fig src="/assets/img/posts/race/real.webp" alt="홈페이지에서는 시뮬레이터가, 실차에서는 LiDAR와 위치 추정이 우리 팀 노드에 값을 준다" width="1048" >}}여기서 만든 노드는 실제 차에서도 같은 자리에 들어간다. 받고 보내는 토픽의 이름이 같다.{{< /fig >}}

| 단계 | 하는 일 | 새로 배우는 것 |
|---|---|---|
| **1. 홈페이지** (지금) | 브라우저에서 우리 팀 노드를 만들고 달린다 | 장애물 피하기, 코너 속도 |
| **2. 내 노트북** | Ubuntu와 ROS 2를 깔고 위치 추정, 시뮬레이터, 우리 팀 노드를 함께 켠다 | 빌드, RViz, 위치 추정 |
| **3. 실차** | 같은 노드를 차에 올려 낮은 속도부터 달린다 | 비상정지, 센서 점검, 튜닝 |

**가장 큰 차이는 위치다.** 홈페이지는 내 위치를 알려 주지만, 실제 차는 LiDAR와 지도를 맞춰 보고 스스로 찾는다. 이 일은 [Particle Filter]({{< relref "/projects/rr29/particle-filter" >}})가 맡는다.

**기록과 함께 벽까지의 거리를 본다.** 벽에 바짝 붙어 줄인 기록은 실차에서 충돌이 되기 쉽다.

차를 만들고 처음 달리는 과정은 [Build]({{< relref "/build" >}})에 있다.
