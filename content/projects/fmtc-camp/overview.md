---
title: "[FMTC S1] 차선을 보고 달리는 자율주행차의 큰 그림"
date: 2026-12-29 09:00:00 +0900
tags: [fmtc-s1, autonomous-driving, ros2, overview]
url: /posts/s1-overview/
cover: /assets/img/posts/s1-overview/ov-flow.png
images: [/assets/img/posts/s1-overview/ov-flow.png]
math: true
authors: [{name: GANGHEE, link: "https://github.com/GangHeeJo"}]
linkTitle: "1. Overview"
short: Overview
description: 센서와 명령의 흐름
weight: 1
---

S1은 FMTC 특성화고 자율주행 캠프를 위한 차로, 어린이용 전동차를 개조해 만들었다. 차선이 그려진 트랙에서 차로를 지키고, 앞의 장애물을 피하고, 정지선에서 신호를 기다린다.

본 포스트에서는 S1이 **무엇을 보고, 어떤 순서로 판단해서, 어떻게 움직이는지**를 다룬다. 이어지는 글에서 각 부분을 하나씩 설명하고, 마지막 글에서 차를 튜닝하는 순서를 정리한다.

{{< fig src="/assets/img/posts/s1-overview/ov-flow.png" alt="인지, 판단, 제어" >}}{{< /fig >}}

사람이 눈으로 보고, 머리로 정하고, 손발로 운전하는 것과 같다. 달리는 내내 이 세 과정을 반복한다.

## 1. 두 가지 레이스

S1은 같은 트랙에서 두 종류의 레이스를 한다. 무엇을 겨루는지가 다르므로 차가 하는 일도 다르다.

{{< fig src="/assets/img/posts/s1-overview/ov-races.png" alt="시간 측정 레이스와 장애물 회피 레이스" >}}트랙과 배치를 단순하게 그린 개념도다.{{< /fig >}}

### 시간 측정 레이스

장애물 없이 트랙을 빠르게 도는 레이스다. 차로를 벗어나지 않으면서 속도를 얼마나 올릴 수 있는지가 전부다. 필요한 기능은 차로 유지 하나이고, 커브에서 속도를 언제 줄이고 언제 다시 올리는지가 기록을 가른다.

### 장애물 회피 레이스

차로 위의 장애물을 피하고, 정지선에서 신호를 지키며 달리는 레이스다. 빠르기보다 **상황에 맞게 행동을 바꾸는 것**이 중요하다. 차로 유지 위에 장애물 회피, 정지선과 신호등 인식, 그리고 이들 가운데 하나를 고르는 판단이 더해진다.

| 켜는 기능 | 시간 측정 | 장애물 회피 |
| --- | --- | --- |
| 차로 유지 | O | O |
| 장애물 회피 | X | O |
| 정지선, 신호등 | X | O |
| 속도 | 빠르게 | 느리게 |

필요 없는 기능은 아예 켜지 않는다. 켜진 기능은 모두 잘못 반응할 가능성이 있기 때문이다. 장애물이 없는 레이스에서 회피 기능이 트랙 밖의 물건에 반응하면 손해만 본다.

두 레이스 모두 미리 만든 지도를 쓰지 않는다. 사람이 운전할 때처럼 **지금 보이는 차선**을 기준으로 달린다.

## 2. 센서와 컴퓨터

{{< fig src="/assets/img/posts/s1-overview/ov-sensors.png" alt="S1의 센서 구성" >}}센서 배치를 단순하게 그린 모습이다.{{< /fig >}}

- **차선 카메라**는 차 위에서 바닥을 내려다본다. 차로를 지키는 일과 정지선을 찾는 일에 쓴다.
- **앞 카메라**는 신호등을 본다.
- **LiDAR**는 앞과 옆의 물체까지 거리를 잰다. 거리를 재는 원리는 [LiDAR와 SLAM]({{< relref "/projects/rr29/lidar-slam" >}}) 글에 있다.
- **노트북**이 모든 계산을 맡고, **Arduino**가 모터와 조향을 움직인다.

카메라와 LiDAR는 잘하는 일이 다르다. 카메라는 색과 모양을 보므로 차선과 신호등을 읽지만 거리를 직접 재지 못한다. LiDAR는 거리를 정확히 재지만 바닥에 칠한 선은 보지 못한다. 그래서 차선은 카메라로, 장애물은 LiDAR로 본다.

{{< fig src="/assets/img/posts/s1-overview/ov-hero.png" alt="같은 순간의 카메라 영상, 차선, LiDAR" >}}같은 순간을 카메라와 LiDAR로 본 모습. 장애물 옆을 지나고 있다.{{< /fig >}}

## 3. 명령이 바퀴까지 가는 길

각 기능은 독립된 ROS 2 Node이다. 저마다 "이렇게 움직이자"라는 의견을 내고, 판단 Node가 그중 하나를 고른다.

```mermaid
flowchart LR
  C1[차선 카메라] --> SN[steer_net<br/>차로 유지]
  C1 --> LT[lane_trace<br/>차선, 정지선]
  C2[앞 카메라] --> SD[sign_detect<br/>신호등]
  LI[LiDAR] --> OE[obs_evade<br/>장애물 회피]
  LT -. 기준 조향 .-> SN
  SN --> DA{decision_auto<br/>하나를 선택}
  LT --> DA
  SD --> DA
  OE --> DA
  DA --> MX[cmd_mux<br/>수동 / 자동 / 정지]
  MX --> AR[Arduino<br/>모터, 조향]
```

판단 Node는 교통정리관과 같다. 여러 명령을 섞지 않고 **하나만 통과**시킨다. 왼쪽으로 피하라는 명령과 차로를 지키라는 명령을 섞으면 장애물로 갈 수 있기 때문이다.

## 4. 읽는 순서

글의 코드는 핵심만 남겨 짧게 정리한 것이다. 전체 코드는 [GitHub 저장소](https://github.com/GangHeeJo/FMTC_intern)에 있다.

1. 차선을 보고 달리는 자율주행차의 큰 그림 (이 글)
2. [Neural Network로 핸들 돌리기]({{< relref "/projects/fmtc-camp/steer-net" >}})
3. [카메라로 차선 찾기]({{< relref "/projects/fmtc-camp/lane-detection" >}})
4. [정지선과 신호등, 그리고 판단]({{< relref "/projects/fmtc-camp/decision" >}})
5. [장애물을 피해 차로 바꾸기]({{< relref "/projects/fmtc-camp/obstacle-avoidance" >}})
6. [명령을 바퀴까지 전달하기]({{< relref "/projects/fmtc-camp/actuation" >}})
7. [자율주행차를 내 차에 맞추기]({{< relref "/projects/fmtc-camp/tuning" >}})

## 5. 실제로 S1을 켜는 순서

**1단계. 코드를 받아 빌드한다.** 처음 한 번만 한다. Ubuntu 22.04와 ROS 2 Humble이 설치된 노트북 기준이다.

```bash
mkdir -p ~/s1_ws/src && cd ~/s1_ws/src
git clone https://github.com/GangHeeJo/FMTC_intern.git S1
cd ~/s1_ws && source /opt/ros/humble/setup.bash
rosdep install --from-paths src --ignore-src -r -y     # 필요한 ROS 패키지 설치
pip install ultralytics onnxruntime "numpy<2.0"        # 모델 실행에 필요한 것
colcon build
```

카메라와 Arduino는 꽂는 순서에 따라 이름이 바뀐다. 저장소의 `udev` 규칙을 한 번 등록하면 `/dev/cam_lane`처럼 늘 같은 이름으로 잡힌다.

**2단계. 주행 프로그램을 켠다.**

```bash {filename="터미널 1"}
# 옆 차와 섞이지 않게 차마다 다르게
export ROS_DOMAIN_ID=10
~/s1_ws/src/S1/scripts/start_s1.sh time_trial          # 시간 측정 레이스
# 장애물 회피 레이스 (둘 중 하나만)
~/s1_ws/src/S1/scripts/start_s1.sh mission
```

핸들이 양쪽 끝까지 돌았다가 가운데로 온다. 조향 센서를 맞추는 과정이므로 손을 대지 않는다. 이어서 카메라, LiDAR, 판단 Node가 켜진다. `mission`은 여기에 장애물 회피와 신호등 인식을 더 켠다.

**3단계. 다른 터미널에서 출발시킨다.**

```bash {filename="터미널 2"}
source ~/s1_ws/install/setup.bash
export ROS_DOMAIN_ID=10                                  # 터미널 1과 같은 번호
ros2 run s1_stack key_control
```

`Space`를 누르면 출발하고, **아무 키나 누르면 멈춘다**. `time_trial`은 앞에 사람이 있어도 멈추지 않으므로 트랙을 비우고 누른다.

**4단계. 끈다.**

```bash
~/s1_ws/src/S1/scripts/stop_s1.sh
```

잘 안 될 때는 `~/s1_logs/`에 Node별로 남은 기록을 본다. 어느 단계에서 끊겼는지는 Topic으로 확인한다.

```bash
ros2 topic echo /cmd_lane     # 차로 유지가 낸 명령
ros2 topic echo /cmd_auto     # 판단 Node가 고른 명령
ros2 topic echo /cmd_out      # Arduino로 나가는 최종 명령
```

위에서부터 보다가 처음으로 값이 안 나오는 곳이 문제가 있는 곳이다.

## 6. 한계와 문제점

- **보이지 않으면 판단할 수 없다.** 선이 가려지거나 화면 밖으로 나가면 기준이 사라진다. 잠깐은 마지막 값으로 버티지만 길어지면 멈춰야 한다.
- **지도가 없어 커브 너머를 모른다.** 화면에 들어온 만큼만 보고 속도와 조향을 정한다.
- **카메라 위치에 민감하다.** 카메라가 조금만 돌아가도 화면 속 차선의 위치가 바뀌고, 맞춰 둔 값이 모두 어긋난다.
- **차마다 값이 다르다.** 같은 모델의 차라도 조향의 중심과 속도가 조금씩 달라, 한 대에서 맞춘 값을 다른 차에 그대로 쓸 수 없다.
