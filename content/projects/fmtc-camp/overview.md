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

{{% cells %}}
**S1**

FMTC 특성화고 자율주행 캠프를 위한 차. 어린이용 전동차를 개조해 만들었다.
||
**하는 일**

차선이 그려진 트랙에서 차로를 지키고, 앞의 장애물을 피하고, 정지선에서 신호를 기다린다.
||
**이 글에서 다루는 것**

**무엇을 보고, 어떤 순서로 판단해서, 어떻게 움직이는지**
{{% /cells %}}

{{< fig src="/assets/img/posts/s1-overview/ov-flow.png" alt="인지, 판단, 제어" >}}{{< /fig >}}

사람이 눈으로 보고, 머리로 정하고, 손발로 운전하는 것과 같다. 달리는 내내 이 세 과정을 반복한다.

## 1. 두 가지 레이스

{{< fig src="/assets/img/posts/s1-overview/ov-races.png" alt="시간 측정 레이스와 장애물 회피 레이스" >}}트랙과 배치를 단순하게 그린 개념도다.{{< /fig >}}

{{% cells %}}
**시간 측정 레이스**

장애물 없이 트랙을 빠르게 돈다. 필요한 기능은 차로 유지 하나다. 커브에서 언제 줄이고 언제 다시 올리는지가 기록을 가른다.
||
**장애물 회피 레이스**

장애물을 피하고 정지선에서 신호를 지킨다. 빠르기보다 **상황에 맞게 행동을 바꾸는 것**이 중요하다. 회피, 정지선과 신호등 인식, 판단이 더해진다.
{{% /cells %}}

| 켜는 기능 | 시간 측정 | 장애물 회피 |
| --- | --- | --- |
| 차로 유지 | O | O |
| 장애물 회피 | X | O |
| 정지선, 신호등 | X | O |
| 속도 | 빠르게 | 느리게 |

{{% cells %}}
**필요 없는 기능은 켜지 않는다**

켜진 기능은 모두 잘못 반응할 수 있다. 회피 기능이 트랙 밖의 물건에 반응하면 손해만 본다.
||
**미리 만든 지도를 쓰지 않는다**

사람이 운전할 때처럼 **지금 보이는 차선**을 기준으로 달린다.
{{% /cells %}}

## 2. 센서와 컴퓨터

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/s1-overview/ov-sensors.png" alt="S1의 센서 구성" >}}센서 배치를 단순하게 그린 모습이다.{{< /fig >}}
||
- **차선 카메라**: 차 위에서 바닥을 내려다본다. 차로 유지와 정지선 찾기에 쓴다.
- **앞 카메라**: 신호등을 본다.
- **LiDAR**: 앞과 옆의 물체까지 거리를 잰다. 원리는 [LiDAR와 SLAM]({{< relref "/projects/rr29/lidar-slam" >}}) 글에 있다.
- **노트북**: 모든 계산을 맡는다.
- **Arduino**: 모터와 조향을 움직인다.
{{% /cells %}}

{{% cells %}}
**차선은 카메라로**

색과 모양을 보므로 차선과 신호등을 읽는다. 거리는 직접 재지 못한다.
||
**장애물은 LiDAR로**

거리를 정확히 잰다. 바닥에 칠한 선은 보지 못한다.
{{% /cells %}}

{{< fig src="/assets/img/posts/s1-overview/ov-hero.png" alt="같은 순간의 카메라 영상, 차선, LiDAR" >}}같은 순간을 카메라와 LiDAR로 본 모습. 장애물 옆을 지나고 있다.{{< /fig >}}

## 3. 명령이 바퀴까지 가는 길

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

{{% cells %}}
**기능마다 의견을 낸다**

각 기능은 독립된 ROS 2 Node이고, 저마다 "이렇게 움직이자"라고 말한다.
||
**판단 Node가 하나만 통과시킨다**

교통정리관과 같다. 피하라는 명령과 차로를 지키라는 명령을 섞으면 장애물로 갈 수 있다.
{{% /cells %}}

## 4. 읽는 순서

{{% cells %}}
**1. Overview**

차선을 보고 달리는 자율주행차의 큰 그림 (이 글)
||
**2. [Neural Network 조향]({{< relref "/projects/fmtc-camp/steer-net" >}})**

Neural Network로 핸들 돌리기
||
**3. [차선 찾기]({{< relref "/projects/fmtc-camp/lane-detection" >}})**

카메라로 차선 찾기
||
**4. [정지선, 신호등, 판단]({{< relref "/projects/fmtc-camp/decision" >}})**

여러 의견 중 하나 고르기
{{% /cells %}}

{{% cells %}}
**5. [장애물 회피]({{< relref "/projects/fmtc-camp/obstacle-avoidance" >}})**

장애물을 피해 차로 바꾸기
||
**6. [명령 전달]({{< relref "/projects/fmtc-camp/actuation" >}})**

명령을 바퀴까지 전달하기
||
**7. [튜닝]({{< relref "/projects/fmtc-camp/tuning" >}})**

자율주행차를 내 차에 맞추기
||
**전체 코드**

글의 코드는 핵심만 남긴 것이다. 전체는 [GitHub 저장소](https://github.com/GangHeeJo/FMTC_intern)에 있다.
{{% /cells %}}

## 5. 실제로 S1을 켜는 순서

{{% cells "2fr 3fr" %}}
**1단계. 코드를 받아 빌드한다**

- 처음 한 번만 한다. Ubuntu 22.04와 ROS 2 Humble이 설치된 노트북 기준이다.
- 카메라와 Arduino는 꽂는 순서에 따라 이름이 바뀐다. 저장소의 `udev` 규칙을 등록하면 `/dev/cam_lane`처럼 늘 같은 이름으로 잡힌다.
||
```bash
mkdir -p ~/s1_ws/src && cd ~/s1_ws/src
git clone https://github.com/GangHeeJo/FMTC_intern.git S1
cd ~/s1_ws && source /opt/ros/humble/setup.bash
rosdep install --from-paths src --ignore-src -r -y     # 필요한 ROS 패키지 설치
pip install ultralytics onnxruntime "numpy<2.0"        # 모델 실행에 필요한 것
colcon build
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**2단계. 주행 프로그램을 켠다**

- 핸들이 양쪽 끝까지 돌았다가 가운데로 온다. 조향 센서를 맞추는 과정이므로 손을 대지 않는다.
- 이어서 카메라, LiDAR, 판단 Node가 켜진다.
- `mission`은 장애물 회피와 신호등 인식을 더 켠다.
||
```bash {filename="터미널 1"}
# 옆 차와 섞이지 않게 차마다 다르게
export ROS_DOMAIN_ID=10
~/s1_ws/src/S1/scripts/start_s1.sh time_trial          # 시간 측정 레이스
# 장애물 회피 레이스 (둘 중 하나만)
~/s1_ws/src/S1/scripts/start_s1.sh mission
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**3단계. 다른 터미널에서 출발시킨다**

- `Space`를 누르면 출발하고, **아무 키나 누르면 멈춘다**.
- `time_trial`은 앞에 사람이 있어도 멈추지 않는다. 트랙을 비우고 누른다.
||
```bash {filename="터미널 2"}
source ~/s1_ws/install/setup.bash
export ROS_DOMAIN_ID=10                                  # 터미널 1과 같은 번호
ros2 run s1_stack key_control
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**4단계. 끈다**
||
```bash
~/s1_ws/src/S1/scripts/stop_s1.sh
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**잘 안 될 때**

`~/s1_logs/`에 Node별 기록이 남는다. 오른쪽을 위에서부터 보다가 처음으로 값이 안 나오는 곳이 문제가 있는 곳이다.
||
```bash
ros2 topic echo /cmd_lane     # 차로 유지가 낸 명령
ros2 topic echo /cmd_auto     # 판단 Node가 고른 명령
ros2 topic echo /cmd_out      # Arduino로 나가는 최종 명령
```
{{% /cells %}}

## 6. 한계와 문제점

{{% cells %}}
**보이지 않으면 판단할 수 없다**

선이 가려지면 기준이 사라진다. 잠깐은 마지막 값으로 버티지만 길어지면 멈춰야 한다.
||
**커브 너머를 모른다**

지도가 없어 화면에 들어온 만큼만 보고 속도와 조향을 정한다.
{{% /cells %}}

{{% cells %}}
**카메라 위치에 민감하다**

조금만 돌아가도 화면 속 차선의 위치가 바뀌고, 맞춰 둔 값이 모두 어긋난다.
||
**차마다 값이 다르다**

같은 모델이라도 조향의 중심과 속도가 달라, 맞춘 값을 다른 차에 그대로 쓸 수 없다.
{{% /cells %}}
