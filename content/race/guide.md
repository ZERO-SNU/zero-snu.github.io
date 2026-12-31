---
title: ZERO Race 지시서
linkTitle: 지시서
description: 코드를 만들고, 달려 보고, 올려서 순위에 오르기까지
type: docs
date: 2026-12-31 21:00:00 +0900
images: [/assets/img/posts/race/screen.webp]
authors: [{name: GANGHEE, link: "https://github.com/GangHeeJo"}]
---

{{% cells %}}
**목표**

레이싱카가 대회장을 스스로 세 바퀴 도는 ROS 2 코드를 만든다. 빠를수록, 벽에 닿지 않을수록 순위가 높다.
||
**준비물**

인터넷 브라우저와 GitHub 계정. ROS 2를 설치하지 않아도 된다.
||
**올리는 것**

우리 팀 폴더 하나. 실제 차의 ROS 2 작업 폴더와 모양이 같다.
{{% /cells %}}

## 1. 소개

{{< fig src="/assets/img/posts/race/flow.webp" alt="센서 값이 우리 팀 노드로 들어오고, 노드가 속도와 핸들을 차로 보낸다" width="1000" >}}센서 값을 받아 속도와 핸들을 정하는 가운데 칸이 우리 팀의 몫이다.{{< /fig >}}

{{% cells %}}
**시뮬레이터**

실제 차를 달려서 얻은 기록에 맞췄다. 빠르게 꺾으면 미끄러지고, 핸들과 속도는 명령보다 조금 늦게 따라온다.
||
**맵**

실제 대회장이다. 한 바퀴가 약 46 m이고, 좁은 S자 길이 가장 어렵다.
||
**대결**

혼자 달린 기록으로 순위를 정하고, 다른 팀과 두 대가 함께 달리는 경기도 한다.
{{% /cells %}}

## 2. 알고리즘

완성된 기본 코드 세 개가 있다. 하나를 골라 고치거나, 다음 장의 스켈레톤을 채운다.

{{% cells %}}
**easy: 넓은 쪽으로 간다**

1. LiDAR로 앞쪽 거리를 잰다.
2. 가까운 물체를 차 폭만큼 넓게 본다.
3. 가장 넓게 열린 구간을 찾는다.
4. 그 가운데로 핸들을 꺾는다.

처음 시작하기 좋다.
||
**fast: 멈출 수 있는 만큼 빠르게**

1. 장애물을 차 크기만큼 부풀린다.
2. 멀리 갈 수 있고 덜 꺾는 방향을 고른다.
3. 앞의 빈 거리 안에서 멈출 수 있는 속도를 구한다.
4. 코너에서 미끄러지지 않을 속도로 줄인다.
||
**map: 지도의 길을 따라간다**

1. 지도에서 벽 사이의 가운데 길을 찾는다.
2. 굽은 곳마다 속도를 매긴다.
3. 조금 앞의 점을 향해 꺾는다.

[Raceline]({{< relref "/projects/rr29/raceline" >}})과 [Pure Pursuit]({{< relref "/projects/rr29/pure-pursuit" >}}) 글에 원리가 있다.
{{% /cells %}}

{{% cells %}}
**더 빨라지려면**

가운데 길보다 코너 안쪽을 스치는 길이 빠르다. 코너 앞에서 언제 줄일지도 기록을 가른다.
||
**대결에서 이기려면**

기본 코드는 앞차를 알아보고 추월하지 않는다. 뒤에서 부딪히면 지므로, 앞차를 찾아 피하는 노드가 필요하다.
{{% /cells %}}

## 3. 스켈레톤 코드

틀은 완성되어 있고 `TODO` 네 곳만 비어 있다. 그대로 켜면 곧게 가다가 벽에 닿는다.

{{% cells "1fr 1fr" %}}
**넣기**

터미널에 치면 지금 코드 대신 스켈레톤이 들어온다. [파일만 보기](https://github.com/ZERO-SNU/zero-snu.github.io/tree/main/static/race/skeleton/my_drive)
||
```bash
skeleton
nano my_drive/my_drive/drive_node.py
```
{{% /cells %}}

| 순서 | 함수 | 하는 일 |
|---|---|---|
| 완성 | `look` | 앞쪽 180도를 1도 간격의 거리로 고른다 |
| **TODO 1** | `avoid` | 장애물을 차 폭만큼 넓게 본다 |
| **TODO 2** | `choose` | 가장 넓게 열린 구간을 찾아 목표 방향을 정한다 |
| **TODO 3** | `steer` | 목표 방향을 핸들 각도로 바꾼다 |
| **TODO 4** | `speed` | 꺾는 정도와 앞의 거리에 맞춰 속도를 정한다 |
| 완성 | `on_scan` | 위 함수를 차례로 부르고 `/drive`로 보낸다 |

{{% cells %}}
**한 칸씩 확인한다**

하나를 채울 때마다 달려 본다. `log_level:=debug`를 붙이면 목표 방향과 속도가 계속 나온다.
||
**먼저 완주, 그다음 속도**

네 칸을 힌트대로 채우면 느리지만 세 바퀴를 돈다. 속도는 그다음에 올린다.
{{% /cells %}}

## 4. 코드 설명

{{% cells "1fr 1fr" %}}
**폴더 모양**

```text
team1/
└── easy_drive/
    ├── package.xml
    ├── setup.py
    ├── launch/race.launch.py
    ├── config/race.yaml
    └── easy_drive/gap_node.py
```
||
**파일이 하는 일**

- `gap_node.py`: 주행 코드. 주로 고칠 파일이다.
- `race.yaml`: 속도 같은 숫자.
- `race.launch.py`: 어떤 노드를 켤지 적는다. **팀에 하나만 둔다.**
- `setup.py`: 노드의 이름을 적는다. 노드를 새로 만들면 한 줄을 더한다.
- `package.xml`: 패키지의 이름과 필요한 것.
{{% /cells %}}

{{% cells "1fr 1fr" %}}
**노드의 뼈대**

```python
class GapNode(Node):

    def __init__(self):
        super().__init__('gap_node')
        self.pub = self.create_publisher(
            AckermannDriveStamped, '/drive', 1)
        self.create_subscription(
            LaserScan, '/scan', self.on_scan, 1)

    def on_scan(self, scan):
        # 여기에서 속도와 핸들을 정한다
        msg = AckermannDriveStamped()
        msg.drive.speed = 2.0
        msg.drive.steering_angle = 0.1
        self.pub.publish(msg)
```
||
**`__init__`**

보낼 토픽과 받을 토픽을 정한다. yaml의 숫자도 여기서 읽는다.

**`on_scan`**

LiDAR 값이 올 때마다, 1초에 40번 불린다. 이 안을 채우는 것이 과제의 핵심이다.

**`scan.ranges`**

거리 1081개(m). 0번이 오른쪽 뒤, 540번이 정면, 1080번이 왼쪽 뒤다.
{{% /cells %}}

| 토픽 | 자료형 | 내용 |
|---|---|---|
| `/scan` | LaserScan | 앞쪽 270°의 거리 1081개, 최대 10 m |
| `/car_state/odom` | Odometry | 지도에서의 위치, 방향, 속도. 실제처럼 몇 cm 틀린다 |
| `/odom` | Odometry | 바퀴로 잰 위치와 속도 |
| `/map` | OccupancyGrid | 대회장 지도, 한 칸 5 cm |
| **`/drive`** | AckermannDriveStamped | **보내는 것.** 속도는 최대 6 m/s, 조향은 최대 0.33 rad(왼쪽이 +) |

{{% cells %}}
**쓸 수 있는 것**

Python, numpy, scipy, opencv, launch, yaml. 노드와 패키지는 여러 개여도 된다.
||
**쓸 수 없는 것**

C++ 노드, 스레드, 서비스, PyTorch. `numba`는 넣어도 되지만 빨라지지 않는다.
{{% /cells %}}

## 5. 실행

{{< fig src="/assets/img/posts/race/screen.webp" alt="왼쪽은 터미널, 오른쪽 위는 지도, 오른쪽 아래는 리더보드" width="1100" >}}[ZERO Race]({{< relref "/race" >}}) 화면. 터미널에 명령을 치면 오른쪽 지도에서 차가 달린다.{{< /fig >}}

{{% cells "1fr 1fr" %}}
**1단계. 기본 코드로 달린다**

처음에는 easy 코드가 들어 있다.
||
```bash
ros2 launch easy_drive race.launch.py
```
{{% /cells %}}

{{% cells "1fr 1fr" %}}
**2단계. 고친다**

터미널에서 바로 고치거나, 내 컴퓨터에서 고친 폴더를 터미널 창에 끌어다 놓는다.
||
```bash
nano easy_drive/config/race.yaml
```
{{% /cells %}}

{{% cells "1fr 1fr" %}}
**3단계. 로그를 본다**

`self.get_logger().debug(...)`로 남긴 글이 계속 나온다.
||
```bash
ros2 launch easy_drive race.launch.py log_level:=debug
```
{{% /cells %}}

{{% cells "1fr 1fr" %}}
**4단계. 토픽을 본다**

`+`를 눌러 새 탭을 연다. 멈출 때는 `Ctrl+C`를 누른다.
||
```bash
ros2 topic echo /drive
ros2 topic hz /scan
```
{{% /cells %}}

{{% cells "1fr 1fr" %}}
**5단계. 채점과 같은 조건으로 본다**

바닥의 미끄러움이 다른 조건 0, 1, 2에서 모두 완주하는지 본다. `rate`는 재생 속도다.
||
```bash
ros2 launch easy_drive race.launch.py cond:=1 rate:=5
ros2 launch easy_drive race.launch.py cond:=2 rate:=5
```
{{% /cells %}}

{{% cells "1fr 1fr" %}}
**6단계. 겨뤄 본다**

올라와 있는 팀을 상대로 부르거나, 두 팀의 경기를 본다.
||
```bash
ros2 launch easy_drive race.launch.py opponent:=fast
query fast map
```
{{% /cells %}}

## 6. 제출

{{% cells %}}
**① 받는다**

터미널에 `download`를 치면 내 코드가 `race_ws.zip`으로 내려온다. 압축을 푼다.
||
**② 이름을 바꾼다**

푼 폴더의 이름을 우리 팀 이름으로 바꾼다. 영어와 숫자만 쓴다(예: `team1`).
||
**③ 올린다**

[코드 올리는 화면](https://github.com/ZERO-SNU/zero-snu.github.io/upload/main/teams)에 폴더를 끌어다 놓고 **Commit changes**를 누른다.
||
**④ 확인한다**

몇 분 뒤 리더보드가 바뀐다. `query team1`을 치면 올린 코드가 달린다.
{{% /cells %}}

{{% cells %}}
**다시 올리기**

몇 번이든 된다. 같은 이름의 파일은 새것으로 바뀌고, 순위는 마지막에 올린 코드로 정한다.
||
**주의**

우리 팀 폴더만 고친다. 올린 코드는 누구나 볼 수 있으니 비밀번호나 개인정보를 넣지 않는다.
||
**올릴 수 없다면**

GitHub에서 권한이 없다고 나오면 운영진에게 계정 이름을 알려 준다.
{{% /cells %}}

## 7. 채점

{{% cells %}}
**순위**

조건 3개에서 세 바퀴씩 달린다.

1. 완주한 횟수가 많은 팀
2. 완주한 기록의 평균이 빠른 팀
||
**끝나는 경우**

- 차가 벽에 닿는다
- 노드가 모두 꺼진다
- 3분이 지난다

`/drive`가 0.3초 끊기면 차가 멈춰 선다.
||
**대결**

두 팀이 트랙의 반대편에서 출발하고, 자리를 바꿔 두 번 한다. 먼저 세 바퀴를 돌면 이긴다.
||
**추돌**

뒤에 있던 차가 진다. 앞지르는 차는 1 m 넘게 앞설 때까지 뒤차로 본다.
{{% /cells %}}

## 8. 자주 막히는 곳

| 화면에 나온 말 | 고치는 법 |
|---|---|
| `must be of type 'float'` | 정수나 numpy 값을 넣었다. `float(...)`로 감싼다 |
| `float 이어야 하는데 int` | yaml의 `3`을 `3.0`으로 쓴다 |
| `No executable ... found` | `setup.py`의 `console_scripts`에 노드를 적는다 |
| `Package ... not found` | `package.xml`의 이름과 launch의 `package`가 같은지 본다 |
| `코드가 10초 넘게 답하지 않아` | 콜백 안에 끝나지 않는 반복문이 있다 |
| 벽 충돌 | 최고 속도를 낮추고, 코너보다 앞에서 줄인다 |

## 9. 실제 차로

{{% cells %}}
**같은 폴더를 쓴다**

작업 폴더의 `src`에 넣고 빌드하면 실제 ROS 2에서도 같은 명령으로 켜진다.
||
**빌드**

```bash
colcon build
source install/setup.bash
```
||
**낮은 속도부터**

시뮬레이터에서 되던 속도로 바로 달리지 않는다. [첫 주행]({{< relref "/build/first-drive" >}}) 글의 순서대로 천천히 올린다.
{{% /cells %}}

