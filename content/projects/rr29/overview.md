---
title: "[29th RoboRacer] 자율주행 레이싱의 큰 그림: Perception, Planning, Control"
date: 2026-08-28 18:00:00 +0900
tags: [f1tenth, roboracer, autonomous-driving, ros2, overview]
url: /posts/rr29-overview/
cover: /assets/img/posts/rr29-overview/ov-hero.png
images: [/assets/img/posts/rr29-overview/ov-hero.png]
math: true
authors: [{name: GANGHEE, link: "https://github.com/GangHeeJo"}]
linkTitle: "1. Overview"
short: Overview
description: Perception, Planning, Control
weight: 1
---

RoboRacer(F1TENTH)는 1/10 크기의 차가 사람의 조종 없이 트랙을 달리는 자율주행 레이싱이다. 차에는 LiDAR와 작은 컴퓨터가 실려 있고, 벽과 장애물에 부딪히지 않으면서 가능한 한 빠르게 달려야 한다.

본 포스트에서는 자율주행이 **어떤 단계로 나뉘고, 각 단계가 무슨 질문에 답하는지**를 다룬다. 이어지는 다섯 편에서는 29th RoboRacer 대회에 쓴 알고리즘을 하나씩 풀어 설명한다. 자율주행 레이싱의 정해진 순서가 아니라, 여러 방법 가운데 이 대회에서 고른 조합이다.

{{< vid src="/assets/img/posts/rr29-overview/lobby-run.mp4" poster="/assets/img/posts/rr29-overview/lobby-run.jpg" alt="호텔 로비 트랙을 도는 차" width="340" >}}대회를 앞두고 호텔 로비에 만든 트랙에서 시험 주행하는 모습.{{< /vid >}}

## 1. 세 가지 질문

사람이 운전할 때도 머릿속에서는 세 가지 일이 반복된다. 주변을 보고, 어디로 갈지 정하고, 핸들과 페달을 움직인다. 로봇도 같다.

{{< fig src="/assets/img/posts/rr29-overview/ov-three.png" alt="Perception, Planning, Control" >}}같은 순간을 세 단계로 나눠 본 모습. 파란 선은 LiDAR Beam, 보라색 점은 위치 후보, 주황색 선은 계획한 경로, 초록색 점은 Control Goal Point이다.{{< /fig >}}

| 단계 | 답해야 할 질문 | 입력 | 출력 |
| --- | --- | --- | --- |
| Perception | 나는 어디에 있고, 주변에 무엇이 있는가 | Sensor 값 | 내 위치, 장애물 |
| Planning | 어떤 길로 갈 것인가 | 위치, 장애물, Map | 따라갈 경로 |
| Control | 핸들과 속도를 얼마로 할 것인가 | 위치, 경로 | Steering Angle, 속도 |

앞 단계의 출력이 다음 단계의 입력이 된다. 그래서 위치가 틀리면 경로가 아무리 좋아도 벽으로 갈 수 있고, 경로가 좋아도 Control이 못 따라가면 소용이 없다.

## 2. 전체 흐름

달리기 **전에 한 번** 하는 일과, 달리는 동안 **계속 반복**하는 일로 나누어 보면 이해하기 쉽다.

```mermaid
flowchart TB
  subgraph PRE[달리기 전]
    direction LR
    A[SLAM<br/>Map 만들기] --> B[Raceline<br/>빠른 길 계산]
  end
  subgraph RUN[달리는 동안 반복]
    direction LR
    S[LiDAR<br/>바퀴 회전] --> L[Particle Filter<br/>내 위치]
    L --> P[Local Planner<br/>장애물 회피]
    P --> C[Pure Pursuit<br/>Steering, 속도]
    C --> M[모터<br/>Servo]
  end
  PRE --> RUN
```

트랙의 벽은 경기 중에 움직이지 않는다. 그래서 Map과 기본 경로는 시간을 충분히 들여 미리 계산해 두고, 달리는 동안에는 내 위치를 찾고 갑자기 나타난 장애물에 대응하는 일에 집중한다.

## 3. 단계마다 쓰는 알고리즘

같은 질문에도 답하는 방법은 여러 가지다. 로보틱스에서 흔히 쓰는 방법과 이 대회에 쓴 방법을 함께 놓으면 다음과 같다.

| 단계 | 하는 일 | 흔히 쓰는 방법 | 29th 대회에 쓴 방법 |
| --- | --- | --- | --- |
| Perception | Map 만들기 | 필터 기반 SLAM, Graph 기반 SLAM | Graph 기반 2D SLAM |
| Perception | Localization | Kalman Filter, Particle Filter, Scan Matching | Particle Filter |
| Planning | Global Path | Centerline, Shortest Path, Minimum Curvature, Minimum Time | Minimum Curvature Raceline |
| Planning | Local Path | A\*, RRT, Lattice, Optimization | Lattice Graph + A\* |
| Control | 경로 추종 | PID, Pure Pursuit, Stanley, MPC | Pure Pursuit |

Map 없이 달리는 방법도 있다. LiDAR에서 가장 넓게 비어 있는 방향으로 가는 Follow the Gap이 대표적이다. 구조가 단순하고 처음 보는 트랙에서도 움직이지만, 코너 너머를 모르기 때문에 미리 속도를 줄이거나 빠른 라인을 고르기는 어렵다. Sensor 입력에서 Steering까지를 Neural Network 하나로 배우는 방식도 있는데, 데이터가 많이 필요하고 잘못됐을 때 원인을 찾기 어렵다.

단계를 나누는 방식의 장점은 **문제가 생겼을 때 어느 단계인지 따로 확인할 수 있다**는 점이다.

## 4. Planner와 Controller를 나누는 이유

처음 보면 "경로를 정했으면 그대로 가면 되지, 왜 Controller가 따로 필요한가"라는 의문이 생긴다. 둘은 푸는 문제가 다르다.

{{< fig src="/assets/img/posts/rr29-overview/ov-planner-controller.png" alt="Planner와 Controller의 역할" >}}Planner는 여러 길 중 하나를 고르고, Controller는 고른 길에서 벗어난 차를 다시 경로 위로 데려온다.{{< /fig >}}

- **Planner**는 Map 위에서 생각한다. 부딪히지 않는지, 너무 급하게 꺾지 않는지를 보고 **어디로** 갈지 정한다. 여러 후보를 비교해야 하므로 계산이 무겁다.
- **Controller**는 차 위에서 생각한다. 바퀴가 미끄러지고 위치가 조금 어긋나도, 지금 상태에서 경로로 돌아가려면 핸들을 **얼마나** 꺾을지 정한다. 계산이 가벼워 자주 실행할 수 있다.

내비게이션과 운전자의 관계와 비슷하다. 내비게이션은 길을 정하고, 운전자는 차선 안에서 핸들을 계속 조금씩 고친다. 둘을 나누면 Planner가 잠깐 늦어져도 Controller가 마지막 경로를 따라가며 버틸 수 있고, 한쪽 알고리즘만 바꿔 끼울 수도 있다.

Controller가 하는 일의 핵심은 **Feedback**이다. 미리 정한 명령을 순서대로 내보내기만 하는 방식을 Open-loop, 결과를 보고 명령을 고치는 방식을 Closed-loop라고 한다. Open-loop는 바퀴가 한 번만 미끄러져도 그 뒤가 전부 어긋난다. Closed-loop는 매번 현재 위치를 다시 보므로, 조금 틀려도 다음 순간에 바로잡는다.

## 5. 서로 다른 속도로 도는 단계들

각 단계는 하나의 큰 반복문이 아니라 **각자의 주기로 도는 독립된 프로그램**이다. ROS 2에서는 이 프로그램을 Node, Node끼리 주고받는 메시지 통로를 Topic이라고 부른다.

Node의 뼈대는 단순하다. 필요한 Topic을 구독하고, 메시지가 올 때마다 계산해서, 결과를 다른 Topic으로 내보낸다.

```python {filename="controller_node.py"}
class Controller(Node):
    def __init__(self):
        super().__init__('controller')
        self.path = None
        # Planner의 결과와 내 위치를 구독한다
        self.create_subscription(Path, '/path', self.on_path, 1)
        self.create_subscription(PoseStamped, '/pose', self.on_pose, 1)
        self.pub = self.create_publisher(AckermannDriveStamped, '/drive', 1)

    def on_path(self, msg):
        self.path = msg            # 새 경로가 오면 바꿔 두기만 한다

    def on_pose(self, msg):
        if self.path is not None:  # 위치가 올 때마다 명령을 계산한다
            self.pub.publish(self.compute_drive(msg, self.path))
```

`on_path`와 `on_pose`가 따로 불리는 점이 중요하다. 새 경로가 늦어져도 위치만 들어오면 마지막 경로로 계속 명령을 낸다. 무거운 계산은 드물게, 가벼운 계산은 자주 실행한다.

여기서 중요한 개념이 **Latency**(지연)이다. LiDAR가 벽을 본 순간부터 핸들이 움직이기까지는 시간이 걸리고, 그동안에도 차는 계속 움직인다. 차가 빨라질수록 정확한 계산만큼 **빠른 계산**이 중요해지는 이유다.

## 6. 연재 순서

설명 중간의 코드는 알고리즘의 핵심만 남겨 짧게 정리한 예시다. 글 뒤쪽의 "실제로" 절에는 직접 치는 명령어와 대회 코드에서 옮긴 부분을 싣는다. 읽기 쉽도록 주석을 고치고 예외 처리는 뺐다.

1. 자율주행 레이싱의 큰 그림 (이 글)
2. [LiDAR와 SLAM: Map은 어떻게 만들어지는가]({{< relref "/projects/rr29/lidar-slam" >}})
3. [Particle Filter: Map 위에서 내 위치 찾기]({{< relref "/projects/rr29/particle-filter" >}})
4. [Raceline: 트랙에서 가장 빠른 길]({{< relref "/projects/rr29/raceline" >}})
5. [Lattice Planner: 장애물을 피하는 길 고르기]({{< relref "/projects/rr29/lattice-planner" >}})
6. [Pure Pursuit: 경로를 따라 핸들 돌리기]({{< relref "/projects/rr29/pure-pursuit" >}})

## 7. 실제로 차를 달리게 하는 순서

프로그램을 한꺼번에 켜지 않고 **앞 단계가 되는지 확인한 뒤 다음 단계**를 켠다. 터미널을 네 개 열고, 터미널마다 먼저 ROS 2와 빌드한 코드를 불러온다.

```bash
source /opt/ros/humble/setup.bash          # ROS 2 (Foxy를 쓰는 차는 foxy)
source ~/f1tenth_ws/install/setup.bash     # 빌드한 우리 코드
```

**1단계. 차의 하드웨어를 켠다.**

```bash {filename="터미널 1"}
ros2 launch f1tenth_stack bringup_launch.py
```

LiDAR, 모터 제어기(VESC), 조이스틱 Node가 함께 켜진다. 다른 터미널에서 Sensor 값이 들어오는지 본다. 숫자가 나오지 않으면 연결 문제이므로 다음으로 넘어가지 않는다.

```bash
ros2 topic hz /scan      # LiDAR가 1초에 몇 번 들어오는지
ros2 topic hz /odom      # 바퀴로 계산한 이동량
```

**2단계. 위치를 찾는다.**

```bash {filename="터미널 2"}
ros2 launch f1tenth_stack localize_launch.py
```

저장해 둔 Map과 Particle Filter, 화면 프로그램 RViz가 켜진다. RViz에서 `2D Pose Estimate`를 누르고 차가 있는 곳을 찍으면 `/pf/pose`에 위치가 나온다. LiDAR 점이 Map의 벽과 겹치면 성공이다.

**3단계. 경로를 만든다.**

```bash {filename="터미널 3"}
ros2 launch lattice_planner lattice.launch.py
```

위치와 LiDAR를 받아 앞으로 갈 길을 `/global_path`로 계속 내보낸다.

**4단계. 달린다.**

```bash {filename="터미널 4"}
ros2 run pure_pursuit pure_pursuit --ros-args -p speed_max:=1.5
```

바로 출발하지 않고 `Press ENTER to start…`에서 기다린다. 주변을 비우고 멈출 사람을 정한 뒤 Enter를 누른다. 처음에는 `speed_max`를 낮게 두고, 한 바퀴를 문제없이 돌면 올린다. 끌 때는 4번 터미널부터 거꾸로 `Ctrl+C`를 누른다.

Node끼리 주고받는 Topic은 다음과 같다. 차가 이상하게 움직이면 이 표의 위에서부터 `ros2 topic echo`로 값을 확인한다.

| Node | 받는 것 | 내보내는 것 |
| --- | --- | --- |
| `particle_filter` | `/scan`, `/odom` | `/pf/pose` |
| `lattice_planner` | `/scan`, 위치 | `/global_path` |
| `pure_pursuit` | `/global_path`, 위치, `/odom` | `/drive` |

## 8. 한계와 문제점

- **오차가 아래로 흐른다.** Localization이 틀리면 Planner와 Controller는 틀린 위치를 믿고 정상적으로 동작한다. 겉으로는 Steering 문제처럼 보여도 원인은 앞 단계에 있을 수 있다.
- **Latency가 쌓인다.** 단계마다 조금씩 걸리는 시간이 더해져, 마지막 명령은 이미 지나간 순간의 정보를 바탕으로 나간다.
- **Map에 의존한다.** 벽이 옮겨지거나 Map이 부정확하면 Localization, 경로, 장애물 판단이 함께 흔들린다.
