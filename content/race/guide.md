---
title: ZERO Race 지시서
linkTitle: 지시서
description: 처음 켜는 것부터 순위에 오르기까지
type: docs
weight: 5
date: 2026-12-31 21:00:00 +0900
images: [/assets/img/posts/race/screen.webp]
authors: [{name: GANGHEE, link: "https://github.com/GangHeeJo"}]
---

{{% cells %}}
**목표**

차가 대회장을 스스로 세 바퀴 도는 코드를 만든다. 벽에 닿지 않고 빨리 돌수록 순위가 높다.
||
**준비물**

브라우저와 팀 계정. 아무것도 설치하지 않는다. 팀 이름과 비밀번호는 운영진이 알려 준다.
||
**순서**

달려 본다 → 빈칸 네 개를 채운다 → 올린다 → 순위를 본다
{{% /cells %}}

## 1. 차가 달리는 원리

{{< fig src="/assets/img/posts/race/flow.webp" alt="센서 값이 우리 팀 노드로 들어오고, 노드가 속도와 핸들을 차로 보낸다" width="1000" >}}우리가 만드는 것은 가운데 칸이다. ROS 2에서는 이런 프로그램 하나를 노드라고 부른다.{{< /fig >}}

{{% cells %}}
**받는 것: `/scan`**

LiDAR가 잰 거리 1081개. 오른쪽 뒤에서 시작해 정면을 지나 왼쪽 뒤에서 끝난다.
||
**보내는 것: `/drive`**

속도(최대 6 m/s)와 핸들 각도(최대 0.33 rad, 왼쪽이 +).
||
**더 쓰고 싶다면**

내 위치 `/car_state/odom`, 대회장 지도 `/map`도 받을 수 있다.
{{% /cells %}}

## 2. 처음 달려 보기

[Terminal]({{< relref "/race/terminal" >}})에 로그인하면 우분투 화면이 나오고, 우리 팀 코드가 `~/race_ws/src`에 들어 있다.

{{% cells "1fr 1fr" %}}
**세 줄을 차례로 친다**

1. 빌드: 코드를 실행할 수 있게 준비한다
2. source: 빌드한 것을 터미널에 알린다
3. launch: 노드를 켠다. 멈출 때는 `Ctrl+C`
||
```bash
colcon build --symlink-install
source install/setup.bash
ros2 launch my_drive race.launch.py
```
{{% /cells %}}

{{< fig src="/assets/img/posts/race/screen.webp" alt="왼쪽은 터미널, 오른쪽은 차의 위치를 보여 주는 RViz" width="1100" >}}처음 코드는 곧게 가다가 벽에 부딪힌다. 여기서부터 고쳐 나간다.{{< /fig >}}

## 3. 빈칸 채우기

{{% cells "1fr 1fr" %}}
**고칠 파일은 하나다**

`drive_node.py`의 `TODO` 네 곳을 채운다. 각 자리에 힌트가 적혀 있다. 저장한 뒤 다시 launch 하면 바로 반영된다.
||
```bash
gedit src/my_drive/my_drive/drive_node.py
```
{{% /cells %}}

| 빈칸 | 함수 | 할 일 |
|---|---|---|
| 1 | `avoid` | 장애물을 차 폭만큼 넓게 본다 |
| 2 | `choose` | 가장 넓게 열린 쪽을 고른다 |
| 3 | `steer` | 그쪽으로 핸들을 꺾는다 |
| 4 | `speed` | 많이 꺾을수록 천천히 간다 |

{{% cells %}}
**먼저 완주한다**

힌트대로 채우면 느리지만 세 바퀴를 돈다. 속도와 벽까지의 여유는 `config/race.yaml`의 숫자로 조절한다.
||
**그다음 빨라진다**

코너 앞에서 미리 줄이고, 안쪽을 스치듯 돈다. [Raceline]({{< relref "/projects/rr29/raceline" >}})과 [Pure Pursuit]({{< relref "/projects/rr29/pure-pursuit" >}}) 글을 참고한다.
||
**막히면 예제를 본다**

완성된 [예제 코드](https://github.com/ZERO-SNU/zero-snu.github.io/tree/main/examples)가 있다. 터미널에서 `example fast`를 치면 바로 달려 볼 수 있다.
{{% /cells %}}

## 4. 문제 찾기

| 알고 싶은 것 | 명령 |
|---|---|
| 코드가 계산한 값 | `ros2 launch my_drive race.launch.py log_level:=debug` |
| 차로 보낸 명령 | `ros2 topic echo /drive` (`+`로 새 탭을 열어서) |
| 다른 바닥에서도 도는지 | launch 뒤에 `cond:=2` 또는 `cond:=3` |
| 쓸 수 있는 명령 전체 | `help` |

| 오류 | 고치는 법 |
|---|---|
| `Package ... not found` | 빌드와 source를 다시 한다. 새 탭에서는 source를 또 해야 한다 |
| `must be of type 'float'` | 보내는 값을 `float(...)`로 감싼다 |
| `코드가 10초 넘게 답하지 않아` | 끝나지 않는 반복문을 찾는다 |

## 5. 올리기

{{% cells %}}
**① 받는다**

터미널에서 `download`를 치고, 받은 zip의 압축을 푼다.
||
**② 올린다**

GitHub의 [teams 폴더](https://github.com/ZERO-SNU/zero-snu.github.io/tree/main/teams)에서 우리 팀으로 들어가 **Add file → Upload files**를 누르고, 푼 폴더 안의 `my_drive`를 끌어다 놓은 뒤 **Commit changes**를 누른다.
||
**③ 확인한다**

[Query]({{< relref "/race/query" >}})에서 올린 코드를 달려 본다. 채점은 자동이고, 몇 분 뒤 [My Page]({{< relref "/race/mypage" >}})와 [Leaderboard]({{< relref "/race/leaderboard" >}})에 나온다.
{{% /cells %}}

git을 쓸 줄 알면 `teams/team1`처럼 우리 팀 폴더를 고쳐 `git push` 해도 된다. 올린 코드는 누구나 볼 수 있으니 개인정보를 넣지 않는다.

## 6. 순위

{{% cells %}}
**세 조건에서 달린다**

바닥의 미끄러움이 조금씩 다른 세 조건에서 세 바퀴씩 달린다.
||
**순위 기준**

완주한 횟수가 많은 팀, 같으면 평균 기록이 빠른 팀이 위다.
||
**실패하는 경우**

벽에 닿거나, 노드가 꺼지거나, 3분이 지나면 끝난다.
{{% /cells %}}
