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

S1은 FMTC 특성화고 자율주행 캠프를 위한 차로, 어린이용 전동차를 개조해 만들었습니다. 차선이 그려진 트랙에서 차로를 지키고, 앞의 장애물을 피하고, 정지선에서 신호를 기다립니다.

본 포스트에서는 S1이 **무엇을 보고, 어떤 순서로 판단해서, 어떻게 움직이는지**를 다룹니다. 이어지는 글에서 각 부분을 하나씩 설명하고, 마지막 글에서 차를 튜닝하는 순서를 정리합니다.

{{< fig src="/assets/img/posts/s1-overview/ov-flow.png" alt="인지, 판단, 제어" >}}{{< /fig >}}

사람이 눈으로 보고, 머리로 정하고, 손발로 운전하는 것과 같습니다. 달리는 내내 이 세 과정을 반복합니다.

## 1. 두 가지 레이스

S1은 같은 트랙에서 두 종류의 레이스를 합니다. 무엇을 겨루는지가 다르므로 차가 하는 일도 다릅니다.

{{< fig src="/assets/img/posts/s1-overview/ov-races.png" alt="시간 측정 레이스와 장애물 회피 레이스" >}}트랙과 배치를 단순하게 그린 개념도입니다.{{< /fig >}}

### 시간 측정 레이스

장애물 없이 트랙을 빠르게 도는 레이스입니다. 차로를 벗어나지 않으면서 속도를 얼마나 올릴 수 있는지가 전부입니다. 필요한 기능은 차로 유지 하나이고, 커브에서 속도를 언제 줄이고 언제 다시 올리는지가 기록을 가릅니다.

### 장애물 회피 레이스

차로 위의 장애물을 피하고, 정지선에서 신호를 지키며 달리는 레이스입니다. 빠르기보다 **상황에 맞게 행동을 바꾸는 것**이 중요합니다. 차로 유지 위에 장애물 회피, 정지선과 신호등 인식, 그리고 이들 가운데 하나를 고르는 판단이 더해집니다.

| 켜는 기능 | 시간 측정 | 장애물 회피 |
| --- | --- | --- |
| 차로 유지 | O | O |
| 장애물 회피 | X | O |
| 정지선, 신호등 | X | O |
| 속도 | 빠르게 | 느리게 |

필요 없는 기능은 아예 켜지 않습니다. 켜진 기능은 모두 잘못 반응할 가능성이 있기 때문입니다. 장애물이 없는 레이스에서 회피 기능이 트랙 밖의 물건에 반응하면 손해만 봅니다.

두 레이스 모두 미리 만든 지도를 쓰지 않습니다. 사람이 운전할 때처럼 **지금 보이는 차선**을 기준으로 달립니다.

## 2. 센서와 컴퓨터

{{< fig src="/assets/img/posts/s1-overview/ov-sensors.png" alt="S1의 센서 구성" >}}센서 배치를 단순하게 그린 모습입니다.{{< /fig >}}

- **차선 카메라**는 차 위에서 바닥을 내려다봅니다. 차로를 지키는 일과 정지선을 찾는 일에 씁니다.
- **앞 카메라**는 신호등을 봅니다.
- **LiDAR**는 앞과 옆의 물체까지 거리를 잽니다. 거리를 재는 원리는 [LiDAR와 SLAM]({{< relref "/projects/rr29/lidar-slam" >}}) 글에 있습니다.
- **노트북**이 모든 계산을 맡고, **Arduino**가 모터와 조향을 움직입니다.

카메라와 LiDAR는 잘하는 일이 다릅니다. 카메라는 색과 모양을 보므로 차선과 신호등을 읽지만 거리를 직접 재지 못합니다. LiDAR는 거리를 정확히 재지만 바닥에 칠한 선은 보지 못합니다. 그래서 차선은 카메라로, 장애물은 LiDAR로 봅니다.

{{< fig src="/assets/img/posts/s1-overview/ov-hero.png" alt="같은 순간의 카메라 영상, 차선, LiDAR" >}}같은 순간을 카메라와 LiDAR로 본 모습. 장애물 옆을 지나고 있습니다.{{< /fig >}}

## 3. 명령이 바퀴까지 가는 길

각 기능은 독립된 ROS 2 Node입니다. 저마다 "이렇게 움직이자"라는 의견을 내고, 판단 Node가 그중 하나를 고릅니다.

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

판단 Node는 교통정리관과 같습니다. 여러 명령을 섞지 않고 **하나만 통과**시킵니다. 왼쪽으로 피하라는 명령과 차로를 지키라는 명령을 섞으면 장애물로 갈 수 있기 때문입니다.

## 4. 읽는 순서

글의 코드는 핵심만 남겨 짧게 정리한 것입니다. 전체 코드는 [GitHub 저장소](https://github.com/GangHeeJo/FMTC_intern)에 있습니다.

1. 차선을 보고 달리는 자율주행차의 큰 그림 (이 글)
2. [Neural Network로 핸들 돌리기]({{< relref "/fmtc/highschool-camp/steer-net" >}})
3. [카메라로 차선 찾기]({{< relref "/fmtc/highschool-camp/lane-detection" >}})
4. [정지선과 신호등, 그리고 판단]({{< relref "/fmtc/highschool-camp/decision" >}})
5. [장애물을 피해 차로 바꾸기]({{< relref "/fmtc/highschool-camp/obstacle-avoidance" >}})
6. [명령을 바퀴까지 전달하기]({{< relref "/fmtc/highschool-camp/actuation" >}})
7. [자율주행차를 내 차에 맞추기]({{< relref "/fmtc/highschool-camp/tuning" >}})

## 5. 한계와 문제점

- **보이지 않으면 판단할 수 없습니다.** 선이 가려지거나 화면 밖으로 나가면 기준이 사라집니다. 잠깐은 마지막 값으로 버티지만 길어지면 멈춰야 합니다.
- **지도가 없어 커브 너머를 모릅니다.** 화면에 들어온 만큼만 보고 속도와 조향을 정합니다.
- **카메라 위치에 민감합니다.** 카메라가 조금만 돌아가도 화면 속 차선의 위치가 바뀌고, 맞춰 둔 값이 모두 어긋납니다.
- **차마다 값이 다릅니다.** 같은 모델의 차라도 조향의 중심과 속도가 조금씩 달라, 한 대에서 맞춘 값을 다른 차에 그대로 쓸 수 없습니다.
