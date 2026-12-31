---
title: "[차량 제작] LiDAR 연결"
linkTitle: "3. LiDAR 연결"
short: LiDAR
description: 센서 데이터 받기
date: 2026-12-31 19:03:00 +0900
tags: [build, hardware]
url: /posts/build-lidar/
cover: /assets/img/posts/build/fov.png
images: [/assets/img/posts/build/fov.png]
math: true
authors: [{name: GANGHEE, link: "https://github.com/GangHeeJo"}]
weight: 3
---

{{% cells %}}
**Hokuyo UST-10LX**

레이저를 돌려 주위까지의 거리를 재는 센서. 랜선으로 컴퓨터에 연결한다.
||
**이 글에서 다루는 것**

컴퓨터와 LiDAR를 같은 네트워크에 두고, 화면에서 점을 확인하기까지
||
**원리가 궁금하면**

[LiDAR와 SLAM]({{< relref "/projects/rr29/lidar-slam" >}}) 글에 있다.
{{% /cells %}}

{{< car3d parts="라이다,라이다 랜선,라이다 전원,컴퓨터" show="라이다,라이다 랜선,컴퓨터" still="/assets/img/posts/build/car-lidar.webp" >}}LiDAR는 차 맨 앞에 있고, 랜선으로 컴퓨터에 이어진다.{{< /car3d >}}

## 1. 무엇이 보이는가

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/build/fov.png" alt="LiDAR가 보는 270도와 보지 못하는 뒤쪽 90도" width="800" >}}위에서 내려다본 모습. 선은 레이저가 나가는 방향이다.{{< /fig >}}
||
**앞쪽 270°**

뒤쪽 90°는 보이지 않는다. 뒤에서 오는 차는 알 수 없다.

**0.25°마다 한 번**

한 바퀴에 1081개의 거리를 잰다.

**1초에 40번**

3 m/s로 달리면 한 번 재는 사이에 7.5 cm를 간다.
{{% /cells %}}

## 2. 왜 네트워크 설정이 필요한가

{{% cells %}}
**LiDAR에도 주소가 있다**

공장에서 나올 때 `192.168.0.10`으로 정해져 있다.
||
**같은 동네여야 말이 통한다**

컴퓨터의 랜 포트에도 `192.168.0.`으로 시작하는 다른 주소를 준다. 여기서는 `192.168.0.15`를 쓴다.
||
**인터넷은 와이파이로**

랜 포트는 LiDAR 전용이다. 게이트웨이를 비워 두어야 인터넷이 랜 쪽으로 새지 않는다.
{{% /cells %}}

## 3. 실제로 LiDAR 연결하기

{{% cells "2fr 3fr" %}}
**1단계. 랜 포트의 이름을 찾는다**

`ethernet`이라고 적힌 줄의 첫 단어다. 컴퓨터마다 다르다.
||
```bash {filename="Jetson"}
nmcli device
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**2단계. 고정 주소를 준다**

`<랜 포트>`를 1단계에서 찾은 이름으로 바꾼다. 한 번만 하면 재부팅해도 남는다.
||
```bash {filename="Jetson"}
sudo nmcli con add type ethernet con-name Hokuyo ifname <랜 포트> \
  ipv4.method manual ipv4.addresses 192.168.0.15/24
sudo nmcli con up Hokuyo
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**3단계. 연결을 확인한다**

답이 돌아오면 성공이다. 답이 없으면 전원, 랜선, 주소 순서로 본다.
||
```bash {filename="Jetson"}
ping 192.168.0.10
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**4단계. ROS 2로 받는다**

`/scan`이 1초에 약 40번 나오면 된다. 드라이버 이름은 `urg_node`다.
||
```bash {filename="터미널 1"}
sudo apt install ros-humble-urg-node
ros2 run urg_node urg_node_driver --ros-args -p ip_address:=192.168.0.10
```

```bash {filename="터미널 2"}
ros2 topic hz /scan
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**5단계. 눈으로 본다**

RViz에서 `Fixed Frame`을 `laser`로 바꾸고 `/scan`을 추가한다. **차 앞에 상자를 놓았을 때 화면에서도 앞에** 점이 생겨야 한다.
||
```bash {filename="터미널 2"}
rviz2
```
{{% /cells %}}

## 4. 차에 달린 위치 알려 주기

{{% cells %}}
**기준은 뒷바퀴 축**

LiDAR가 뒷바퀴 축에서 얼마나 앞에 있는지 알려 줘야 지도와 맞는다.
||
**줄자로 잰다**

뒷바퀴 축에서 LiDAR 가운데까지의 앞뒤 거리와 높이를 잰다. 상판이 다르면 값도 다르다.
||
**실행 파일에 적는다**

`f1tenth_stack`의 `bringup_launch.py`에서 `base_link`와 `laser`를 잇는 `static_transform_publisher`의 숫자를 바꾼다.
{{% /cells %}}

## 5. 한계와 문제점

{{% cells %}}
**낮은 물체는 보지 못한다**

한 높이만 훑으므로 그 아래의 물체는 놓친다.
||
**기울면 바닥이나 허공을 본다**

1~2°만 기울어도 몇 m 앞에서는 몇 cm씩 어긋난다. 수평계로 맞춘다.
||
**차의 부품이 가린다**

안테나나 상자가 시야에 들어오면 늘 벽이 있는 것처럼 보인다. 가리는 각도는 설정에서 잘라 낸다.
{{% /cells %}}
