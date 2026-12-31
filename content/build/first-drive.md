---
title: "[차량 제작] 첫 주행"
linkTitle: "5. 첫 주행"
short: 첫 주행
description: 조이스틱으로 움직이고 차마다 다른 값 재기
date: 2026-12-31 19:05:00 +0900
tags: [build, hardware]
url: /posts/build-first-drive/
cover: /assets/img/posts/build/modes.png
images: [/assets/img/posts/build/modes.png]
math: true
authors: [{name: GANGHEE, link: "https://github.com/GangHeeJo"}]
weight: 5
---

{{% cells %}}
**목표**

조이스틱으로 안전하게 움직이고, 핸들 가운데와 속도를 재서 맞춘다.
||
**먼저 끝낼 것**

- [VESC와 서보 설정]({{< relref "/build/vesc" >}})
- [LiDAR 연결]({{< relref "/build/lidar" >}})
- [소프트웨어 설치]({{< relref "/build/software" >}})
||
**사람은 두 명**

한 명은 조이스틱, 한 명은 노트북. 둘 다 차를 멈출 수 있어야 한다.
{{% /cells %}}

{{< car3d parts="조향 서보,모터,바퀴" show="조향 서보,모터,바퀴" still="/assets/img/posts/build/car-first-drive.webp" >}}이 글에서 맞추는 것은 핸들의 가운데와 바퀴의 속도다.{{< /car3d >}}

## 1. 달리기 전에

{{% cells %}}
**바퀴를 띄운다**

처음 켤 때는 상자 위에서 확인한다.
||
**멈추는 법부터 익힌다**

조이스틱에서 손 떼기, 터미널의 `Ctrl+C`. 두 가지를 먼저 해 본다.
||
**손으로 막지 않는다**

달리는 차 앞을 가로막거나 구동축에 손을 대지 않는다.
{{% /cells %}}

## 2. 세 가지 상태

{{< fig src="/assets/img/posts/build/modes.png" alt="LB는 수동, RB는 자율, 놓으면 정지" width="1000" >}}버튼을 누르고 있는 동안만 움직인다.{{< /fig >}}

{{% cells %}}
**누르고 있는 동안만 움직인다**

손을 떼면 멈춘다. 조이스틱을 떨어뜨려도 차가 선다. 이런 버튼을 데드맨 스위치라고 한다.
||
**LB는 수동**

왼쪽 스틱이 속도, 오른쪽 스틱이 조향이다.
||
**RB는 자율**

내가 만든 프로그램이 `/drive`로 보낸 명령이 바퀴로 간다. 둘 다 누르면 수동이 먼저다.
{{% /cells %}}

## 3. 실제로 움직여 보기

{{% cells "2fr 3fr" %}}
**1단계. 최고 속도를 낮춘다**

공개 코드의 처음 값은 스틱을 끝까지 밀 때 5 m/s다. 첫 주행에는 너무 빠르므로 1로 바꾼다.
||
```yaml {filename="f1tenth_stack/config/joy_teleop.yaml"}
human_control:
  axis_mappings:
    drive-speed:
      scale: 1.0
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**2단계. 바퀴를 띄우고 켠다**

설정을 바꿨으므로 다시 빌드한 다음 켠다.
||
```bash {filename="터미널 1"}
cd ~/f1tenth_ws && colcon build && source install/setup.bash
ros2 launch f1tenth_stack bringup_launch.py
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**3단계. 네 가지를 확인한다**

LB를 누른 채로 스틱을 조금씩 움직인다. Logitech F710은 뒷면 스위치를 D에 둔다.
||
- 스틱을 앞으로 밀면 바퀴가 앞으로 돈다.
- 왼쪽으로 밀면 왼쪽으로 꺾인다.
- LB를 놓으면 멈춘다.
- 다른 버튼에 반응하면 `ros2 topic echo /joy`로 번호를 찾아 고친다.
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**4단계. 바닥에 내려놓고 천천히 달린다**

앞을 비우고 곧은 길부터 달린다. 조향을 하지 않았는데 한쪽으로 가면 핸들 가운데가 틀린 것이다. 다음 절에서 맞춘다.
||
```bash {filename="터미널 2"}
ros2 topic hz /scan                   # 약 40
ros2 topic echo --no-arr /odom        # 달리면 위치가 변한다
```
{{% /cells %}}

## 4. 차마다 다른 값 재기

{{< fig src="/assets/img/posts/build/calib.png" alt="직진, 줄자 따라 직진, 원 돌기" width="1200" >}}세 번의 짧은 주행으로 세 값을 구한다.{{< /fig >}}

줄자와 테이프, 넓고 평평한 바닥이 필요하다. 값은 모두 `f1tenth_stack/config/vesc.yaml`에 있고, 바꿀 때마다 다시 빌드하고 켠다.

{{% cells "2fr 3fr" %}}
**1단계. 핸들 가운데**

`steering_angle_to_servo_offset`
||
- 조향을 하지 않고 몇 m를 곧게 달린다.
- 한쪽으로 가면 값을 조금씩 바꾸며 반복한다.
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**2단계. 조향 비율**

`steering_angle_to_servo_gain`
||
- 끝까지 꺾은 채 천천히 반원을 돈다. 출발한 곳과 도착한 곳 사이를 줄자로 잰다. 뒷바퀴 축이 기준이다.
- 공식 문서의 예는 축간거리 0.33 m, 최대 조향 0.36 rad에서 1.784 m다. 내 차의 값은 식으로 구한다.

$$ D = \frac{L}{\sin(\arctan(0.5\tan\delta))} $$

- 잰 값이 더 크면 비율의 크기를 키우고, 작으면 줄인다.
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**3단계. 속도 비율**

`speed_to_erpm_gain`
||
- 줄자를 따라 3 m 넘게 곧게 달린다.
- `/odom`의 `x`가 줄자보다 크면 값을 줄이고, 작으면 키운다.
{{% /cells %}}

순서와 그림은 [공식 보정 문서](https://f1tenth.readthedocs.io/en/main/getting_started/driving/drive_calib_odom.html)에 자세히 있다. 서보를 바꾸거나 크게 부딪힌 뒤에는 다시 잰다.

## 5. 스스로 달리기까지

{{% cells "2fr 3fr" %}}
**1단계. 지도를 만든다**

차를 켜 둔 채 `slam_toolbox`를 켜고, 천천히 두 바퀴 돈다. 다 돌면 저장한다.
||
```bash
sudo apt install ros-humble-slam-toolbox ros-humble-nav2-map-server
ros2 launch slam_toolbox online_async_launch.py \
  slam_params_file:=$HOME/f1tenth_ws/src/f1tenth_system/f1tenth_stack/config/f1tenth_online_async.yaml
ros2 run nav2_map_server map_saver_cli -f my_track     # 다른 터미널에서
```
{{% /cells %}}

{{% cells %}}
**2단계. 위치를 찾는다**

지도와 LiDAR를 맞춰 본다. [Particle Filter]({{< relref "/projects/rr29/particle-filter" >}})
||
**3단계. 달릴 길을 정한다**

빠르게 돌 수 있는 선을 그린다. [Raceline]({{< relref "/projects/rr29/raceline" >}})
||
**4단계. 길을 따라간다**

앞의 점을 향해 핸들을 꺾는다. [Pure Pursuit]({{< relref "/projects/rr29/pure-pursuit" >}})
{{% /cells %}}

## 6. 한계와 문제점

{{% cells %}}
**값은 천천히 변한다**

타이어가 닳고 나사가 풀리면 어제의 값이 오늘은 틀린다. 달리기 전에 직진을 한 번 확인한다.
||
**빨라지면 다른 값이 필요하다**

빠르게 돌면 타이어가 옆으로 미끄러져 꺾은 만큼 돌지 않는다. 천천히 잰 값만으로는 맞지 않는다.
{{% /cells %}}
